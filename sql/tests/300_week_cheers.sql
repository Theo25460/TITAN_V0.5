-- Mission F11, the week of friends (supabase/migrations/20270105280100_week_cheers.sql): who can be encouraged, by whom, for which week; private, friend,
-- blocked, resting, suspended and lonely accounts; the export and the erasure. Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create or replace function pg_temp.player(p_name text) returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid(); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into auth.users(id, raw_user_meta_data) values (u, '{}'); update public.profiles set username = p_name where id = u;
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return u;
end $f$;
create or replace function pg_temp.today() returns date language sql as $f$ select (now() at time zone 'Europe/Paris')::date $f$;
create or replace function pg_temp.monday(weeks integer default 0) returns date language sql as $f$ select pg_temp.today() - (extract(isodow from pg_temp.today())::int - 1) - 7 * weeks $f$;
create or replace function pg_temp.session(u uuid, day date, minutes numeric default 30, saved timestamptz default null, at_ timestamptz default null) returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); at timestamptz := coalesce(at_, least((day::timestamp + interval '10 hours') at time zone 'Europe/Paris', now() - interval '1 second')); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, created_at)
  values (v, u, 'yoga', minutes, 'min', 10, at, jsonb_build_object('serverReward', true, 'timezone', 'Europe/Paris', 'duration', minutes, 'effort', jsonb_build_object('minutes', minutes, 'effort_minutes', minutes)), coalesce(saved, at));
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return v;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.friends(a uuid, b uuid) returns void language plpgsql as $f$
declare who text := current_setting('request.jwt.claims', true);
begin
  -- Every existing caller owns the row it writes (guard of 20261120090000).
  perform set_config('titan.friendship_insert', 'invite', true), pg_temp.as_user(a); insert into public.friendships(user_id_1, user_id_2, status) values (a, b, 'accepted'); perform set_config('request.jwt.claims', coalesce(who, ''), true); end $f$;
-- A choice of the person, or of the moderation: written by nobody signed in.
create or replace function pg_temp.sets(u uuid, stats boolean default null, suspended boolean default null) returns void language plpgsql as $f$
declare who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set privacy = case when stats is null then privacy else coalesce(privacy, '{}') || jsonb_build_object('showStats', stats) end, is_suspended = coalesce(suspended, is_suspended) where id = u;
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
end $f$;
create or replace function pg_temp.shows(u uuid, stats boolean) returns void language sql as $f$ select pg_temp.sets(u, stats) $f$;
create or replace function pg_temp.cheer(u uuid, on_ boolean default true) returns text language sql as $f$ select pg_temp.err(format('select public.titan_week_cheer_v1(%L, %L)', u, on_)) $f$;
create or replace function pg_temp.seen(u uuid) returns integer language sql as $f$
  select (f ->> 'week_days')::int from jsonb_array_elements(public.titan_social_overview() -> 'friends') f where f ->> 'id' = u::text $f$;

-- 1. Rights: the table and the inner functions are closed, nobody answers without an account.
do $$
begin
  assert (select relrowsecurity from pg_class where oid = 'private.titan_week_cheers'::regclass), 'row security';
  assert not has_table_privilege('authenticated', 'private.titan_week_cheers', 'SELECT, INSERT, UPDATE, DELETE') and not has_table_privilege('anon', 'private.titan_week_cheers', 'SELECT'), 'the table is closed';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname ~ '^titan_(week_|export_extras_before_week)' and has_function_privilege('authenticated', p.oid, 'execute')), 'inner functions are closed';
  assert not has_function_privilege('anon', 'public.titan_week_cheers_v1()', 'execute') and not has_function_privilege('anon', 'public.titan_week_cheer_v1(uuid, boolean)', 'execute'), 'closed to a visitor';
  assert pg_temp.err('select public.titan_week_cheers_v1()') = 'AUTH_REQUIRED' and pg_temp.cheer(gen_random_uuid()) = 'AUTH_REQUIRED', 'nobody without an account';
end $$;

-- 2. Who can be encouraged: exactly the friends whose week the overview shows moving.
do $$
declare me uuid := pg_temp.player('Moi'); ami uuid := pg_temp.player('Zoé'); autre uuid := pg_temp.player('Adam'); prive uuid := pg_temp.player('Privé'); calme uuid := pg_temp.player('Calme'); loin uuid := pg_temp.player('Inconnu'); u uuid; r jsonb;
begin
  foreach u in array array[ami, autre, prive, calme] loop perform pg_temp.friends(me, u); end loop;
  foreach u in array array[me, ami, autre, calme, loin] loop perform pg_temp.shows(u, true); end loop;
  perform pg_temp.shows(prive, false);
  foreach u in array array[me, ami, autre, prive, loin] loop perform pg_temp.session(u, pg_temp.today()); end loop;
  perform pg_temp.session(calme, pg_temp.monday(1));                  -- last week only
  perform pg_temp.as_user(me);
  assert pg_temp.seen(ami) = 1 and pg_temp.seen(autre) = 1 and pg_temp.seen(prive) is null and pg_temp.seen(calme) = 0, 'the overview: ' || public.titan_social_overview()::text;
  foreach u in array array[ami, autre, prive, calme] loop
    assert private.titan_week_moved(u) = (coalesce(pg_temp.seen(u), 0) > 0), 'the same days as the overview for ' || u;
    assert pg_temp.cheer(u) = case when u in (ami, autre) then 'ok' else 'WEEK_CHEER_GONE' end, 'cheer ' || u;
  end loop;
  -- One answer, whatever the reason: not a friend, oneself, nobody.
  assert (select array_agg(distinct pg_temp.cheer(x)) from unnest(array[prive, calme, loin, me, gen_random_uuid(), null]) x) = array['WEEK_CHEER_GONE'], 'one refusal for every reason';
  r := public.titan_week_cheer_v1(ami);
  assert r = public.titan_week_cheers_v1() and jsonb_array_length(r -> 'given') = 2 and r -> 'received' = '[]', 'twice is once, and the state comes back: ' || r;
  assert (select count(*) from private.titan_week_cheers where from_user = me) = 2, 'one line each';
  -- The person encouraged reads a name, and nothing that counts or ranks.
  perform pg_temp.as_user(ami); assert public.titan_week_cheers_v1() = jsonb_build_object('given', '[]'::jsonb, 'received', jsonb_build_array(jsonb_build_object('id', me, 'name', 'Moi'))), 'received: ' || public.titan_week_cheers_v1();
  -- Taken back.
  perform pg_temp.as_user(me); assert public.titan_week_cheer_v1(ami, false) -> 'given' = jsonb_build_array(autre), 'taken back';
  perform pg_temp.as_user(ami); assert public.titan_week_cheers_v1() -> 'received' = '[]', 'and gone on the other side';
  -- Several people, by name.
  perform pg_temp.friends(ami, autre);
  perform pg_temp.as_user(me); perform public.titan_week_cheer_v1(ami); perform pg_temp.as_user(autre); perform public.titan_week_cheer_v1(ami);
  perform pg_temp.as_user(ami); assert (select string_agg(x ->> 'name', ',') from jsonb_array_elements(public.titan_week_cheers_v1() -> 'received') x) = 'Adam,Moi', 'by name';
  perform set_config('titan.me', me::text, true), set_config('titan.ami', ami::text, true), set_config('titan.autre', autre::text, true);
end $$;

-- 3. The choice of each person holds at once: hidden days, rest, suspension, block, end of the relation, another week.
do $$
declare me uuid := current_setting('titan.me'); ami uuid := current_setting('titan.ami'); autre uuid := current_setting('titan.autre'); v uuid;
begin
  perform pg_temp.as_user(autre);
  assert pg_temp.cheer(me) = 'ok', 'encouraged while the days are shown';
  -- Hidden days: refused, and what was sent leaves both screens at once; shown again, it is back.
  perform pg_temp.shows(me, false); assert pg_temp.cheer(me) = 'WEEK_CHEER_GONE' and public.titan_week_cheers_v1() ->> 'given' not like '%' || me || '%', 'hidden days';
  perform pg_temp.as_user(me); assert public.titan_week_cheers_v1() -> 'received' = '[]', 'hidden days, seen by the person';
  perform pg_temp.shows(me, true); assert public.titan_week_cheers_v1() ->> 'received' like '%' || autre || '%', 'shown again';
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  perform pg_temp.as_user(me); perform public.titan_create_guild('Cordée du soir', ''); select guild_id into v from public.guild_members where user_id = me;
  insert into public.guild_members(guild_id, user_id, role) values (v, ami, 'member');
  perform public.titan_crew_act_v1('start', '{"work":"four"}'); perform public.titan_crew_act_v1('pause', '{"weeks":1}');
  perform pg_temp.as_user(autre); assert pg_temp.seen(me) is null and pg_temp.cheer(me) = 'WEEK_CHEER_GONE', 'someone resting is left alone'; assert public.titan_week_cheers_v1() ->> 'given' not like '%' || me || '%', 'resting: gone for the friend';
  perform pg_temp.as_user(me); assert public.titan_week_cheers_v1() -> 'received' = '[]', 'resting: gone for the person'; perform public.titan_crew_act_v1('pause', '{"weeks":0}');
  perform pg_temp.as_user(autre); assert pg_temp.cheer(me) = 'ok', 'back';
  -- Suspended: neither shown nor able to encourage.
  perform pg_temp.sets(autre, suspended => true);
  assert pg_temp.cheer(ami) = 'ACCOUNT_SUSPENDED', 'suspended'; perform pg_temp.as_user(me);
  assert public.titan_week_cheers_v1() -> 'received' = '[]' and pg_temp.cheer(autre) = 'WEEK_CHEER_GONE', 'nor named, nor encouraged'; perform pg_temp.sets(autre, suspended => false);
  -- Another week: nothing of it is shown, and the same person can be encouraged again.
  update private.titan_week_cheers set week = week - 7 where to_user = me;
  perform pg_temp.as_user(me); assert public.titan_week_cheers_v1() -> 'received' = '[]', 'last week is over';
  perform pg_temp.as_user(autre); assert public.titan_week_cheers_v1() #>> '{given}' not like '%' || me || '%' and pg_temp.cheer(me) = 'ok', 'a new week';
  -- Two weeks later, the usual cleaning takes the line away.
  update private.titan_week_cheers set created_at = now() - interval '15 days' where to_user = me and week < pg_temp.monday();
  perform private.titan_purge_expired_data_v1();
  assert (select count(*) from private.titan_week_cheers where to_user = me) = 1, 'kept two weeks';
  -- A block hides both ways and refuses both ways. Taking back stays possible.
  perform pg_temp.as_user(me); perform public.titan_block_user(autre);
  assert public.titan_week_cheers_v1()::text not like '%' || autre || '%' and pg_temp.cheer(autre) = 'WEEK_CHEER_GONE', 'blocked';
  perform pg_temp.as_user(autre); assert public.titan_week_cheers_v1()::text not like '%' || me || '%' and pg_temp.cheer(me) = 'WEEK_CHEER_GONE' and pg_temp.cheer(me, false) = 'ok', 'blocked, seen from the other side';
  assert not exists (select 1 from private.titan_week_cheers where from_user = autre and to_user = me), 'taken back';
end $$;

-- 4. Alone, bounded, exported, erased.
do $$
declare me uuid := current_setting('titan.me'); ami uuid := current_setting('titan.ami'); seul uuid := pg_temp.player('Seul'); r jsonb; i integer; x text;
begin
  perform pg_temp.as_user(seul); assert public.titan_week_cheers_v1() = '{"given": [], "received": []}', 'without a friend';
  for i in 1..121 loop x := pg_temp.cheer(null, false); end loop;
  assert x = 'RATE_LIMITED', 'bounded: ' || x;
  perform pg_temp.as_user(me); assert pg_temp.cheer(ami) = 'ok'; r := public.export_own_data() -> 'weekCheers';
  assert (select bool_or((c ->> 'sent_by_me')::boolean) from jsonb_array_elements(r) c) and r::text not like '%' || ami || '%', 'exported, and nobody else is named: ' || r;
  perform public.delete_own_account();
  assert not exists (select 1 from private.titan_week_cheers where me in (from_user, to_user)), 'erased';
  -- The person who stays reads the rest.
  perform pg_temp.as_user(ami); assert public.titan_week_cheers_v1() -> 'received' = '[]' or public.titan_week_cheers_v1()::text not like '%' || me || '%', 'nobody named any more';
end $$;
rollback;
