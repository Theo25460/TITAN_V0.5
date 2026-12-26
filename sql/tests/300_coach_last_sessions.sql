-- F3 (« Le coach voit juste »): the last shared session of every athlete, in one read. The coach learns nothing the « sessions » action of the
-- portal does not already say: same link (not ended, not paused), same sport, same start, never an archived session nor one of tomorrow.
-- Thirty athletes, two of them silent for a long time. Full rollback.
begin;
do $$
declare c uuid := gen_random_uuid(); s uuid := gen_random_uuid(); a uuid; link uuid; i integer; ids jsonb := '{}'::jsonb;
begin
  insert into auth.users(id, raw_user_meta_data) values (c, '{}'), (s, '{}');
  perform set_config('titan.f3_c', c::text, true); perform set_config('titan.f3_s', s::text, true);
  for i in 1..30 loop
    a := gen_random_uuid();
    insert into auth.users(id, raw_user_meta_data) values (a, '{}');
    insert into public.coach_links(coach_id, athlete_id, since_date, accepted_at) values (c, a, current_date - 60, now() - make_interval(days => 60, mins => i)) returning id into link;
    ids := ids || jsonb_build_object(i::text, jsonb_build_object('link', link, 'athlete', a));
    -- Everyone trained two days ago; 11 and 27 stopped 22 and 30 days ago; 30 never shared a session.
    if i < 30 then
      insert into public.training_logs(user_id, sport, val, unit, xp, date, details)
      values (a, 'running', 5, 'km', 0, now() - make_interval(days => case i when 11 then 22 when 27 then 30 else 2 end), '{"duration":30}');
    end if;
  end loop;
  perform set_config('titan.f3_ids', ids::text, true);
end $$;
-- The capacity of an offer is not what this file tries: thirty places, for this transaction only.
create or replace function private.titan_coach_capacity(p_uid uuid) returns integer language sql stable security definer set search_path = '' as $$ select 30 $$;
create function public.zz_f3_as(p_user uuid) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true) $$;
create function public.zz_f3_link(i integer) returns text language sql as $$ select current_setting('titan.f3_ids')::jsonb #>> array[i::text, 'link'] $$;
create function public.zz_f3_athlete(i integer) returns uuid language sql as $$ select (current_setting('titan.f3_ids')::jsonb #>> array[i::text, 'athlete'])::uuid $$;
create function public.zz_f3_days(r jsonb, i integer) returns integer language sql as $$ select (extract(epoch from now() - (r ->> public.zz_f3_link(i))::timestamptz) / 86400)::integer $$;

set local role authenticated;
do $$
declare r jsonb; first text[];
begin
  perform public.zz_f3_as(current_setting('titan.f3_c')::uuid);
  r := public.titan_coach_last_sessions_v1();
  assert (select count(*) from jsonb_object_keys(r)) = 30, 'every active follow answers: ' || r::text;
  assert public.zz_f3_days(r, 11) = 22 and public.zz_f3_days(r, 27) = 30 and public.zz_f3_days(r, 1) = 2, 'the day of the last session: ' || r::text;
  assert r ? public.zz_f3_link(30) and r ->> public.zz_f3_link(30) is null, 'no shared session: the follow is there, without a date';
  select array_agg(k order by v nulls first, k) into first from jsonb_each_text(r) x(k, v);
  assert first[1:3] = array[public.zz_f3_link(30), public.zz_f3_link(27), public.zz_f3_link(11)], 'the absent ones come first';
  assert not exists (select 1 from jsonb_each(r) x where jsonb_typeof(x.value) not in ('string', 'null')), 'a date and nothing else';
  -- The athlete and a stranger read nothing here: the athlete has their own journal.
  perform public.zz_f3_as(public.zz_f3_athlete(1));
  assert public.titan_coach_last_sessions_v1() = '{}'::jsonb, 'an athlete is nobody''s coach';
  perform public.zz_f3_as(current_setting('titan.f3_s')::uuid);
  assert public.titan_coach_last_sessions_v1() = '{}'::jsonb, 'a stranger has no follow';
end $$;
reset role;

-- The sharing contract, case by case, on athletes who trained two days ago.
select set_config('request.jwt.claims', '', true);
insert into public.training_logs(user_id, sport, val, unit, xp, date, details, archived_at) values (public.zz_f3_athlete(1), 'running', 5, 'km', 0, now() - interval '1 hour', '{"duration":30}', now());
insert into public.training_logs(user_id, sport, val, unit, xp, date, details) values (public.zz_f3_athlete(2), 'cycling', 20, 'km', 0, now() - interval '1 hour', '{"duration":60}');
update public.coach_links set sport = 'running' where id = public.zz_f3_link(2)::uuid;
update public.coach_links set since_date = current_date where id = public.zz_f3_link(3)::uuid;
update public.coach_links set revoked_at = now() where id = public.zz_f3_link(4)::uuid;
do $$
declare r jsonb; page jsonb; i integer;
begin
  perform public.zz_f3_as(current_setting('titan.f3_c')::uuid);
  r := public.titan_coach_last_sessions_v1();
  assert public.zz_f3_days(r, 1) = 2, 'an archived session does not count';
  assert public.zz_f3_days(r, 2) = 2, 'a sport that is not shared is not told';
  assert r ? public.zz_f3_link(3) and r ->> public.zz_f3_link(3) is null, 'before the start of the sharing, nothing is told';
  assert not r ? public.zz_f3_link(4), 'an ended follow is gone';
  -- Exactly what the coach already reads, link by link.
  for i in 1..30 loop
    if i = 4 then continue; end if;
    page := public.titan_coach_portal('sessions', jsonb_build_object('link_id', public.zz_f3_link(i), 'from_date', current_date - 60, 'to_date', current_date));
    assert (page #>> '{rows,0,date}')::timestamptz is not distinct from (r ->> public.zz_f3_link(i))::timestamptz, 'the same last session as the portal: ' || i;
  end loop;
end $$;

-- An offer that ends: the paused follows say nothing. The five oldest stay.
create or replace function private.titan_coach_capacity(p_uid uuid) returns integer language sql stable security definer set search_path = '' as $$ select 5 $$;
do $$
declare r jsonb;
begin
  perform public.zz_f3_as(current_setting('titan.f3_c')::uuid);
  r := public.titan_coach_last_sessions_v1();
  assert (select count(*) from jsonb_object_keys(r)) = 5 and r ? public.zz_f3_link(30) and not r ? public.zz_f3_link(1), 'only the active follows: ' || r::text;
end $$;

-- No account, or a suspended one.
do $$
declare ok boolean := false;
begin
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_suspended = true where id = current_setting('titan.f3_c')::uuid;
  assert (select is_suspended from public.profiles where id = current_setting('titan.f3_c')::uuid), 'the account of this try is suspended';
  perform public.zz_f3_as(current_setting('titan.f3_c')::uuid);
  begin perform public.titan_coach_last_sessions_v1(); exception when others then ok := sqlerrm = 'AUTH_REQUIRED'; end;
  assert ok, 'a suspended coach reads nothing';
  ok := false;
  perform set_config('request.jwt.claims', '{}', true);
  begin perform public.titan_coach_last_sessions_v1(); exception when others then ok := sqlerrm = 'AUTH_REQUIRED'; end;
  assert ok, 'an account is required';
  assert not has_function_privilege('anon', 'public.titan_coach_last_sessions_v1()', 'execute') and has_function_privilege('authenticated', 'public.titan_coach_last_sessions_v1()', 'execute'), 'signed-in accounts only';
end $$;
rollback;
