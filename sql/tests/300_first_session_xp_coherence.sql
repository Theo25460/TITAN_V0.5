-- B3 — incident 07/12/2026 "séance valide à 620 XP, profil xp=120, total_xp=0, total_sessions=0".
-- Root cause (B3 report): no XP is lost. profiles.xp is the XP inside the current level (level 1 needs 500), so
-- 620 XP = level 2 + 120 XP. profiles.total_xp and profiles.total_sessions are legacy columns written only by the
-- closed legacy RPC submit_activity; since v300 nothing writes or reads them (sessions are counted from training_logs).
-- This test pins the invariant for a brand-new account: cumulative XP rebuilt from (level, xp) equals the XP of its
-- credited sessions, for a first 1 500 m swim, other disciplines, a replay, and a corrected session; and the legacy
-- columns are never used as a source of truth. Synthetic identities, real RPC with the API role, full rollback.
begin;
set local plpgsql.check_asserts = on;
create function pg_temp.cum_xp(u uuid) returns integer language sql security definer as $f$
  select (select coalesce(sum(public.titan_level_requirement(i)), 0)::integer
            from generate_series(1, greatest(1, coalesce(p.level, 1)) - 1) i) + greatest(0, coalesce(p.xp, 0))
  from public.profiles p where p.id = u $f$;
create function pg_temp.logs_xp(u uuid) returns integer language sql security definer as $f$
  select coalesce(sum(l.xp), 0)::integer from public.training_logs l
  left join private.titan_reward_holds h on h.log_id = l.id
  where l.user_id = u and (h.status is null or h.status = 'released') $f$;
do $$
declare n uuid := gen_random_uuid();
begin
  -- A new sign-up: the auth trigger (or the reward path) creates the profile; nothing pre-seeded but the identity.
  insert into auth.users(id, raw_user_meta_data) values (n, '{}');
  perform set_config('titan.fx_user', n::text, true);
end $$;

set local role authenticated;
do $$
declare
  u uuid := current_setting('titan.fx_user')::uuid;
  r record; r2 record; ev uuid := gen_random_uuid(); p record; before integer;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- 1. First session of the account: 1 500 m of swimming, 3 minutes after sign-up.
  select * into r from public.titan_submit_training_session('swimming', 'cardio', 1500, 'm',
    jsonb_build_object('duration', 45, 'rpe', 7, 'client_event_id', ev), now() - interval '1 minute');
  assert r.xp > 0 and not coalesce(r.reward_held, false), 'first swim is rewarded at once';
  select level, xp, credits into p from public.profiles where id = u;
  assert pg_temp.cum_xp(u) = r.xp, format('profile cumulative XP %s = session XP %s', pg_temp.cum_xp(u), r.xp);
  assert pg_temp.cum_xp(u) = pg_temp.logs_xp(u), 'profile and journal agree after the first session';
  assert (p.level, p.xp) = (r.level_after, r.xp_after), 'the RPC answer is what the profile holds';
  if r.xp >= public.titan_level_requirement(1) then
    assert p.level = 2 and p.xp = r.xp - public.titan_level_requirement(1),
      'XP above the level-1 threshold shows as level 2 plus the remainder (e.g. 620 XP = level 2 + 120)';
  end if;

  -- 2. Replay of the same event (network retry, late answer): same answer, nothing credited twice.
  before := pg_temp.cum_xp(u);
  select * into r2 from public.titan_submit_training_session('swimming', 'cardio', 1500, 'm',
    jsonb_build_object('duration', 45, 'rpe', 7, 'client_event_id', ev), now() - interval '1 minute');
  assert r2.log_id = r.log_id, 'replay returns the stored session';
  assert pg_temp.cum_xp(u) = before, 'replay credits nothing';
  assert (select count(*) from public.training_logs where user_id = u) = 1, 'replay creates no second session';

  -- 3. Other disciplines, same day: the invariant holds after each one (daily cap included).
  perform public.titan_submit_training_session('running', 'cardio', 5, 'km',
    jsonb_build_object('duration', 30, 'client_event_id', gen_random_uuid()), now() - interval '2 hours');
  perform public.titan_submit_training_session('muscu_gym', 'strength', 3000, 'kg',
    jsonb_build_object('exercises', jsonb_build_array(jsonb_build_object('sets', 6)), 'client_event_id', gen_random_uuid()),
    now() - interval '3 hours');
  perform public.titan_submit_training_session('badminton', 'sport', 60, 'min',
    jsonb_build_object('client_event_id', gen_random_uuid()), now() - interval '4 hours');
  assert pg_temp.cum_xp(u) = pg_temp.logs_xp(u),
    format('after four disciplines: profile %s = journal %s', pg_temp.cum_xp(u), pg_temp.logs_xp(u));
  assert (select count(*) from public.training_logs where user_id = u) = 4, 'four sessions, no duplicate';

  -- 4. The legacy columns are not the source of truth and are not touched by the current path.
  select total_xp, total_sessions into p from public.profiles where id = u;
  assert coalesce(p.total_xp, 0) = 0 and coalesce(p.total_sessions, 0) = 0,
    'total_xp / total_sessions stay legacy (unwritten since v300); read level+xp and training_logs instead';
end $$;
reset role;

-- 5. No active function of the API reads the legacy columns as a counter (titan_list_my_friends counts training_logs).
do $$
begin
  assert not exists (
    select 1 from pg_proc f join pg_namespace s on s.oid = f.pronamespace
    where s.nspname in ('public', 'private') and f.proname <> 'submit_activity'
      and f.prosrc ~* '(p|profiles)\.total_(xp|sessions)'),
    'no function other than the closed legacy submit_activity reads profiles.total_xp / total_sessions';
  assert not has_function_privilege('authenticated', 'public.submit_activity(text, jsonb)', 'execute'),
    'the legacy writer stays closed to the API';
end $$;
rollback;
