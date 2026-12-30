-- Mission N8 — the Cordée of two to ten people, tested with 2, 4 and 10 accounts: stones, goal, pause, departure, late sessions, roles, the limit
-- of ten, blocks, outings and their exact place, proposals, replies, the feed by pages, the three formats of challenge, the sport profile,
-- regularity, cairns, notifications, reports, export and erasure. Closed flag first. Disposable database only; full rollback.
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
create or replace function pg_temp.work() returns jsonb language sql as $f$ select public.titan_crew_v1() #> '{crew,work}' $f$;
create or replace function pg_temp.member(p jsonb, u uuid) returns jsonb language sql as $f$ select m from jsonb_array_elements(p #> '{crew,members}') m where m ->> 'id' = u::text $f$;
create or replace function pg_temp.friend(p jsonb, u uuid) returns jsonb language sql as $f$ select m from jsonb_array_elements(p -> 'friends') m where m ->> 'id' = u::text $f$;
create or replace function pg_temp.part(p jsonb, c uuid, u uuid) returns jsonb language sql as $f$ select m from jsonb_array_elements(p) x, jsonb_array_elements(x -> 'members') m where x ->> 'id' = c::text and coalesce(m ->> 'id', m ->> 'user_id') = u::text $f$;
-- The clock of a running work, moved back: a test cannot wait for weeks.
create or replace function pg_temp.back(p_work uuid, d integer) returns void language sql as $f$
  update private.atlas_works set starts_on = starts_on - d, ends_on = ends_on - d where id = p_work; update private.titan_crew_workers set from_day = from_day - d where work_id = p_work $f$;

-- 1. Closed: nothing answers, and the old team works as before, beyond ten people too.
do $$
declare a uuid := pg_temp.player('Fermé'); g uuid; i integer; x uuid;
begin
  perform pg_temp.as_user(a);
  assert not private.titan_flag_on('screens.cordee_commune'), 'the migration opens nothing';
  assert (select array_agg(distinct pg_temp.err(q)) from unnest(array['select public.titan_crew_v1()', 'select public.titan_crew_act_v1(''start'', ''{"work":"salle"}'')', 'select public.titan_outings_v1()',
    'select public.titan_outing_save_v1(''{}'')', 'select public.titan_proposals_v1()', 'select public.titan_feed_v1()', 'select public.titan_defis_v1()', 'select public.titan_defi_create_v1(''{}'')',
    'select public.titan_sport_profile_v1()', 'select public.titan_regularity_v1()', 'select public.titan_notice_prefs_v1()', 'select public.titan_friend_cairns_v1(''aube'')', 'select public.titan_waiting_v1()',
    'select public.titan_device_v1(''ExponentPushToken[abcdefghijkl]'', ''android'')']) q) = array['FEATURE_DISABLED'], 'every function is closed';
  g := (public.titan_create_guild('Grande équipe', '') ->> 'id')::uuid;
  for i in 1..11 loop x := pg_temp.player('Q' || i); insert into public.guild_members(guild_id, user_id, role) values (g, x, 'member'); end loop;
  assert (select count(*) from public.guild_members where guild_id = g) = 12, 'with the flag closed, a team has no new limit';
  perform set_config('titan.big', a::text, true);
end $$;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'QA'), ('screens.atlas', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;

-- 2. Rights: no table, no inner function.
do $$
declare t text;
begin
  for t in select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'private' and c.relkind = 'r'
      and relname ~ '^titan_(crew_|outing|session_proposals|moment_replies|common_|sport_profiles|push_devices|notice)' loop
    assert (select relrowsecurity from pg_class where oid = ('private.' || t)::regclass), 'row security on ' || t;
    assert not has_table_privilege('authenticated', 'private.' || t, 'SELECT, INSERT, UPDATE, DELETE') and not has_table_privilege('anon', 'private.' || t, 'SELECT'), t || ' is closed';
  end loop;
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname ~ '^titan_(crew|outing|defi|notice|blocked_between|moment_open|replies)'
    and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))), 'the inner functions are closed';
  assert not has_function_privilege('authenticated', 'public.titan_notices_due_v1(integer)', 'EXECUTE') and not has_function_privilege('authenticated', 'public.titan_notices_sent_v1(uuid[],text[])', 'EXECUTE'), 'nobody reads the queue';
  perform set_config('request.jwt.claims', '', true);
  assert pg_temp.err('select public.titan_crew_v1()') = 'AUTH_REQUIRED', 'nobody without an account';
end $$;

-- 3. Alone, then two people: invitation, work, stones, three a week at most, the goal of twelve for three weeks… here two weeks, eight.
do $$
declare a uuid := pg_temp.player('Lina'); b uuid := pg_temp.player('Marc'); s uuid := pg_temp.player('Inconnu'); r jsonb; w uuid; m date := pg_temp.monday(1); i integer;
begin
  perform pg_temp.friends(a, b);
  perform pg_temp.as_user(a);
  r := public.titan_crew_v1();
  assert not r ? 'crew' and r -> 'built' = '[]' and r -> 'invites' = '[]' and r -> 'duo' = 'null', 'without a group the answer is short, never an error: ' || (r)::text;
  assert pg_temp.err('select public.titan_crew_act_v1(''start'', ''{"work":"four"}'')') = 'CREW_NONE', 'no group, no work';
  perform public.titan_create_guild('Les Lève-tôt', '');
  assert pg_temp.err('select public.titan_crew_act_v1(''start'', ''{"work":"four"}'')') = 'WORK_ALONE', 'a common work asks for two people';
  assert pg_temp.err(format('select public.titan_crew_act_v1(''invite'', ''{"user":"%s"}'')', s)) = 'CREW_INVITE', 'relations only';
  r := public.titan_crew_act_v1('invite', jsonb_build_object('user', b));
  perform pg_temp.as_user(b); assert public.titan_waiting_v1() #>> '{invites,0,crew}' = r #>> '{crew,id}', 'an invitation waits'; perform pg_temp.as_user(a);
  assert r #>> '{crew,invited,0,name}' = 'Marc', 'the pending invitation is shown';
  perform pg_temp.as_user(b);
  r := public.titan_crew_v1();
  assert r #>> '{invites,0,name}' = 'Les Lève-tôt' and r #>> '{invites,0,from,name}' = 'Lina', 'the invitation says who and what';
  r := public.titan_crew_act_v1('answer', jsonb_build_object('crew', r #>> '{invites,0,crew}', 'yes', true));
  assert (r #>> '{crew,count}')::int = 2 and r -> 'invites' = '[]', 'two people';
  assert pg_temp.err('select public.titan_crew_act_v1(''start'', ''{"work":"tour"}'')') = 'WORK_INVALID', 'a work of the list';
  r := public.titan_crew_act_v1('start', '{"work":"four"}');
  assert (r #>> '{crew,work,goal}')::int = 8 and (r #>> '{crew,work,stones}')::int = 0, 'two people, two weeks, two stones: eight';
  assert pg_temp.err('select public.titan_crew_act_v1(''start'', ''{"work":"salle"}'')') = 'WORK_RUNNING', 'one work at a time';
  w := (r #>> '{crew,work,id}')::uuid;
  perform pg_temp.back(w, (pg_temp.today() - m));
  perform pg_temp.session(b, m - 1);                                   -- before the first day: nothing
  for i in 0..5 loop perform pg_temp.session(b, m + i); end loop;       -- six days in one week: three stones
  perform pg_temp.session(a, m, 6);                                    -- six minutes: not an active day
  perform pg_temp.session(a, m + 2, 25), pg_temp.session(a, m + 2, 25); -- two sessions, one day
  r := public.titan_crew_v1();
  assert (r #>> '{crew,work,stones}')::int = 4, 'three stones for six days, one for a double day, none for six minutes: ' || ((r #> '{crew,work}'))::text;
  assert (r #>> '{crew,work,mine,stones}')::int = 3 and r #>> '{crew,work,finishedAt}' is null, 'one''s own stones';
  assert r #> '{crew,work,names}' @> '[{"name":"Lina"},{"name":"Marc"}]' and (r #>> '{crew,work,others}')::int = 0, 'everybody engraved in the same way';
  assert not (r #> '{crew,members}')::text ~ 'minutes|stones|distance', 'no duration, no distance, no count beside a person';
  -- A session done on time and received later counts for its own day.
  perform pg_temp.session(a, m + 3, 30, now());
  assert (pg_temp.work() ->> 'stones')::int = 5, 'the day of the session, not of its arrival';
  -- Ends when the goal is reached, whatever the date, and stays readable.
  update private.titan_crew_workers set from_day = from_day - 7 where work_id = w;
  perform pg_temp.session(b, m - 5), pg_temp.session(b, m - 6), pg_temp.session(a, m - 7);
  r := public.titan_crew_v1();
  assert r #> '{crew,work}' = 'null' and r #>> '{built,0,work}' = 'four' and (r #>> '{built,0,stones}')::int = 8, 'built, shown among the built ones: ' || (r)::text;
  r := public.titan_crew_act_v1('start', '{"work":"passerelle"}');
  assert (r #>> '{crew,work,goal}')::int = 16, 'and another can begin';
  -- The last person gone, the unfinished work goes; the finished one stays with the people who built it.
  perform public.titan_leave_guild(); perform pg_temp.as_user(a); perform public.titan_leave_guild();
  r := public.titan_crew_v1();
  assert not r ? 'crew' and jsonb_array_length(r -> 'built') = 1 and r #>> '{built,0,names,1,name}' = 'Marc', 'the finished work outlives the group: ' || (r)::text;
  assert not exists (select 1 from private.atlas_works where work = 'passerelle'), 'an unfinished work without a group is not kept';
end $$;

-- 4. Four people, six weeks, forty-eight stones: a pause, a role, a departure, an arrival, a block.
do $$
declare p uuid[]; g uuid; w uuid; r jsonb; i integer; n uuid; c uuid; d uuid; t date := pg_temp.today();
begin
  for i in 1..4 loop p[i] := pg_temp.player('Q' || i); end loop;
  for i in 2..4 loop perform pg_temp.friends(p[1], p[i]); end loop;
  perform pg_temp.as_user(p[1]);
  g := (public.titan_create_guild('Quatre', '') ->> 'id')::uuid;
  for i in 2..4 loop perform pg_temp.as_user(p[i]); perform public.titan_join_guild((select code from public.guilds where id = g)); end loop;
  r := public.titan_crew_act_v1('start', '{"work":"salle"}');
  assert (r #>> '{crew,work,goal}')::int = 48, 'four people over six weeks: forty-eight, as in the brief';
  w := (r #>> '{crew,work,id}')::uuid;
  -- A pause of two weeks takes four stones away and shows neither days nor reason.
  r := public.titan_crew_act_v1('pause', '{"weeks":2}');
  assert (r #>> '{crew,work,goal}')::int = 44 and r #>> '{crew,work,mine,pausedUntil}' = (t + 14)::text, 'the paused weeks leave the goal';
  perform pg_temp.as_user(p[1]); r := public.titan_crew_v1();
  assert pg_temp.member(r, p[4]) -> 'days' = 'null' and pg_temp.member(r, p[4]) -> 'resting' = 'true' and jsonb_array_length(pg_temp.member(r, p[2]) -> 'days') = 7, 'the others read a rest, not a gap';
  assert not (r #> '{crew,work}')::text ~ 'pause_weeks', 'and never how long';
  -- The same person, everywhere a count of days exists: relations, ranking, regularity, both kinds of challenge. And one's own stay readable.
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set privacy = coalesce(privacy, '{}') || '{"showStats":true,"socialPresence":true}' where id = any(p);
  insert into private.titan_sport_profiles(user_id, regularity) values (p[1], true), (p[4], true), (p[2], true) on conflict (user_id) do update set regularity = true;
  insert into private.titan_ranking_optin(user_id) values (p[1]), (p[2]), (p[4]) on conflict do nothing;
  perform pg_temp.session(p[2], t), pg_temp.session(p[4], t);
  insert into public.titan_challenges(creator_id, title, metric, target, starts_at, ends_at, kind) values (p[1], 'Avant', 'active_days', 5, now() - interval '1 day', now() + interval '5 days', 'individual') returning id into c;
  insert into public.titan_challenge_members(challenge_id, user_id, status) values (c, p[1], 'joined'), (c, p[2], 'joined'), (c, p[4], 'joined') on conflict (challenge_id, user_id) do update set status = 'joined';
  perform pg_temp.as_user(p[1]);
  d := (public.titan_defi_create_v1(jsonb_build_object('format', 'jours', 'weeks', 1, 'days', 3, 'friends', jsonb_build_array(p[2], p[4]))) #>> '{0,id}')::uuid;
  update public.titan_challenge_members set status = 'joined' where challenge_id = d;
  r := public.titan_social_overview();
  assert (pg_temp.friend(r, p[2]) ->> 'week_days')::int = 1 and pg_temp.friend(r, p[2]) -> 'last_active' <> 'null', 'a relation who shares is read: ' || (pg_temp.friend(r, p[2]))::text;
  assert pg_temp.friend(r, p[4]) -> 'week_days' = 'null' and pg_temp.friend(r, p[4]) -> 'last_active' = 'null', 'resting: no count and no last day among the relations';
  assert pg_temp.part(r -> 'challenges', c, p[2]) -> 'progress' <> 'null' and pg_temp.part(r -> 'challenges', c, p[4]) -> 'progress' = 'null', 'nor in a challenge of the older kind: ' || (r -> 'challenges')::text;
  assert pg_temp.part(public.titan_defis_v1(), d, p[2]) ? 'progress' and not pg_temp.part(public.titan_defis_v1(), d, p[4]) ? 'progress' and pg_temp.part(public.titan_defis_v1(), d, p[4]) -> 'resting' = 'true', 'nor in a common one: ' || (public.titan_defis_v1())::text;
  assert public.titan_ranking_v1()::text ~ 'Q2' and not public.titan_ranking_v1()::text ~ 'Q4', 'out of the ranking: ' || public.titan_ranking_v1()::text;
  assert public.titan_regularity_v1()::text ~ 'Q2' and not public.titan_regularity_v1()::text ~ 'Q4', 'out of the regularity: ' || public.titan_regularity_v1()::text;
  -- The older duo and the older cordée, while they finish.
  insert into private.titan_buddies(inviter_id, invitee_id, status, accepted_at, starts_on, ends_on) values (p[1], p[4], 'active', now(), t, t + 13);
  assert (public.titan_buddy_v1() ->> 'myDays') is not null and public.titan_buddy_v1() -> 'partnerDays' = 'null', 'nor in a duo: ' || (public.titan_buddy_v1())::text;
  delete from private.titan_buddies where inviter_id = p[1];
  insert into public.titan_challenges(creator_id, title, metric, target, starts_at, ends_at, kind, route, pace) values (p[1], 'Route', 'pitches', 6, now() - interval '1 day', now() + interval '13 days', 'cordee', 'aube', 'reguliere') returning id into n;
  insert into public.titan_challenge_members(challenge_id, user_id, status) values (n, p[1], 'joined'), (n, p[2], 'joined'), (n, p[4], 'joined') on conflict (challenge_id, user_id) do update set status = 'joined';
  assert pg_temp.part(jsonb_build_array(private.titan_cordee_state(n, p[1])), n, p[2]) ? 'pitches' and not pg_temp.part(jsonb_build_array(private.titan_cordee_state(n, p[1])), n, p[4]) ?| array['pitches', 'strand', 'families']
     and pg_temp.part(jsonb_build_array(private.titan_cordee_state(n, p[4])), n, p[4]) ? 'pitches', 'nor in a cordée of the older kind: ' || private.titan_cordee_state(n, p[1])::text;
  delete from public.titan_challenges where id = n;
  -- One count, read in two places.
  assert (select count(*) from jsonb_array_elements(pg_temp.member(public.titan_crew_v1(), p[2]) -> 'days') x where x = 'true')::int = (pg_temp.friend(r, p[2]) ->> 'week_days')::int, 'the Cordée and the relations count the same days';
  perform pg_temp.as_user(p[4]);
  assert (pg_temp.part(public.titan_defis_v1(), d, p[4]) ->> 'progress')::int = 1 and public.titan_regularity_v1()::text ~ 'Q4', 'one''s own days stay readable to oneself';
  assert public.titan_crew_v1() #>> '{crew,pausedUntil}' = (t + 14)::text, 'and one''s own date';
  delete from public.titan_challenges where id in (c, d); delete from public.training_logs where user_id in (p[2], p[4]);
  assert (public.titan_crew_act_v1('pause', '{"weeks":2}') #>> '{crew,work,goal}')::int = 44, 'the same pause asked twice counts once';
  assert (public.titan_crew_act_v1('pause', '{"weeks":0}') #>> '{crew,work,goal}')::int = 44, 'coming back never raises the goal';
  assert pg_temp.err('select public.titan_crew_act_v1(''pause'', ''{"weeks":9}'')') = 'PAUSE_INVALID', 'four weeks at most';
  -- A person who cannot train is credited like the others.
  r := public.titan_crew_act_v1('inscription', '{"text":"Ici, on se repose  ensemble"}');
  assert r #>> '{crew,work,inscription}' = 'Ici, on se repose ensemble' and r #> '{crew,work,names}' @> '[{"name":"Q4"}]', 'the inscription engraves its author';
  assert pg_temp.err('select public.titan_crew_act_v1(''inscription'', ''{"text":"viens sur www.exemple.com"}'')') = 'TEXT_INVALID', 'no address in stone';
  perform public.titan_crew_act_v1('decor', '{"decor":"fanions"}'); r := public.titan_crew_act_v1('feu');
  assert r #>> '{crew,work,decor}' = 'fanions' and r #> '{crew,work,fire}' = 'true', 'the decor and the fire';
  -- Someone arrives: the goal does not move. Someone leaves with two stones: their share stops there.
  n := pg_temp.player('Q5'); perform pg_temp.as_user(n); perform public.titan_join_guild((select code from public.guilds where id = g));
  assert (pg_temp.work() ->> 'goal')::int = 44, 'an arrival never raises the goal';
  perform public.titan_leave_guild(); perform pg_temp.as_user(p[2]);
  assert (pg_temp.work() ->> 'goal')::int = 44, 'nor lowers it when that person goes';
  perform pg_temp.back(w, t - pg_temp.monday(1));
  perform pg_temp.session(p[3], pg_temp.monday(1)), pg_temp.session(p[3], pg_temp.monday(1) + 1);
  perform pg_temp.as_user(p[3]); perform public.titan_leave_guild(); perform pg_temp.as_user(p[2]);
  assert (pg_temp.work() ->> 'goal')::int = 34 and (pg_temp.work() ->> 'stones')::int = 2, 'twelve asked, two laid: ten fewer, and the two stay: ' || (pg_temp.work())::text;
  assert pg_temp.work() -> 'names' @> '[]' and (pg_temp.work() ->> 'others')::int >= 1, 'a person who left stays engraved, without a name for those they do not know';
  -- Blocked: no name and no message for each other, in a group that remains. The code of the group is drawn at random: it may spell « Q4 » by itself.
  perform public.titan_send_guild_message('Bonjour à tous');
  perform pg_temp.as_user(p[4]); perform public.titan_block_user(p[2]); r := public.titan_crew_v1();
  assert pg_temp.member(r, p[2]) is null and jsonb_array_length(r #> '{crew,members}') = 2 and not (r #> '{crew,members}')::text ~ 'null, "name"|"name": null' and r #> '{crew,messages}' = '[]', 'a block takes the line, the days and the words away: ' || (r #> '{crew,members}')::text;
  assert r #>> '{crew,work,inscription}' is not null, 'one''s own inscription stays';
  perform pg_temp.as_user(p[2]); r := public.titan_crew_v1();
  -- A whole word: the invitation code of the group is in the answer, drawn at random, and may hold « Q4 » (seen: G-KQ4KW6).
  assert pg_temp.member(r, p[4]) is null and jsonb_array_length(r #> '{crew,members}') = 2 and r #>> '{crew,work,inscription}' is null and not r::text ~ '\mQ4\M', 'on both sides, the inscription of a blocked person too: ' || (r)::text;
  perform pg_temp.as_user(p[4]);
  -- Only the person who opened the group removes somebody; the old code then opens nothing.
  assert pg_temp.err(format('select public.titan_crew_act_v1(''remove'', ''{"user":"%s"}'')', p[2])) = 'CREW_OWNER_REQUIRED', 'owner only';
  perform pg_temp.as_user(p[1]); perform set_config('titan.code', public.titan_crew_v1() #>> '{crew,code}', true);
  r := public.titan_crew_act_v1('remove', jsonb_build_object('user', p[2]));
  assert (r #>> '{crew,count}')::int = 2 and r #>> '{crew,code}' <> current_setting('titan.code'), 'removed, and the code changed';
  -- A pause belongs to the person, not to the work: it follows them into the next one, which asks less, and it can end between two works.
  perform pg_temp.as_user(p[4]); perform public.titan_crew_act_v1('pause', '{"weeks":2}');
  perform pg_temp.as_user(p[1]);
  assert public.titan_crew_act_v1('close') #> '{crew,work}' = 'null', 'a work can be left as it is';
  assert pg_temp.member(public.titan_crew_v1(), p[4]) -> 'days' = 'null' and pg_temp.member(public.titan_crew_v1(), p[4]) -> 'resting' = 'true', 'between two works too';
  r := public.titan_crew_act_v1('start', '{"work":"passerelle"}');
  assert (r #>> '{crew,work,goal}')::int = 12 and pg_temp.member(r, p[4]) -> 'resting' = 'true', 'sixteen for two people, four fewer for two weeks of rest: ' || (r #> '{crew,work}')::text;
  perform public.titan_crew_act_v1('close');
  perform pg_temp.as_user(p[4]);
  assert public.titan_crew_v1() #>> '{crew,pausedUntil}' = (t + 14)::text and pg_temp.err('select public.titan_crew_act_v1(''pause'', ''{"weeks":1}'')') = 'WORK_NONE', 'readable between two works';
  assert public.titan_crew_act_v1('pause', '{"weeks":0}') #> '{crew,pausedUntil}' = 'null', 'and ended when one wants';
  perform pg_temp.as_user(p[1]); assert jsonb_array_length(pg_temp.member(public.titan_crew_v1(), p[4]) -> 'days') = 7, 'back: the week is read again';
  -- Erasure: the stones stay, nothing says whose they were.
  perform public.titan_crew_act_v1('start', '{"work":"four"}');
  perform pg_temp.session(p[4], t); perform pg_temp.as_user(p[4]); perform public.titan_crew_act_v1('inscription', '{"text":"Pour toi"}'); perform public.delete_own_account();
  perform pg_temp.as_user(p[1]);
  assert (pg_temp.work() ->> 'stones')::int = 1 and pg_temp.work() ->> 'inscription' is null and (pg_temp.work() ->> 'others')::int = 1, 'one stone without a name, no text left: ' || (pg_temp.work())::text;
  assert not exists (select 1 from private.titan_crew_workers where user_id = p[4]), 'nothing points to the erased account';
end $$;

-- 4 bis (F37). While somebody rests, no total lets the others read their days; back, everything they did counts. An invitation lasts as long as the
-- person who wrote it is in the group.
do $$
declare a uuid := pg_temp.player('Ada'); b uuid := pg_temp.player('Ben'); c uuid := pg_temp.player('Cleo'); x uuid := pg_temp.player('Xia'); y uuid := pg_temp.player('Yan'); z uuid := pg_temp.player('Zoe');
  g uuid; r jsonb; t date := pg_temp.today(); v_code text;
begin
  perform pg_temp.friends(a, b), pg_temp.friends(a, c), pg_temp.friends(b, x), pg_temp.friends(a, y), pg_temp.friends(c, z);
  perform pg_temp.as_user(a); g := (public.titan_create_guild('Repos', '') ->> 'id')::uuid; select code into v_code from public.guilds where id = g;
  perform pg_temp.as_user(b); perform public.titan_join_guild(v_code);
  perform pg_temp.as_user(c); perform public.titan_join_guild(v_code);
  perform public.titan_crew_act_v1('start', '{"work":"passerelle"}'), public.titan_crew_act_v1('pause', '{"weeks":1}');
  perform pg_temp.session(b, t), pg_temp.session(c, t);
  insert into private.titan_buddies(inviter_id, invitee_id, status, accepted_at, starts_on, ends_on) values (a, c, 'active', now() - interval '1 day', t, t + 13);

  perform pg_temp.as_user(a); r := pg_temp.work();
  assert (r ->> 'week')::int = 1 and (r ->> 'stones')::int = 1, 'the stones of the others only: ' || r::text;
  r := public.titan_guild_week();
  assert (r ->> 'minutes')::numeric = 30 and r #> '{members,2}' @> jsonb_build_object('id', c, 'minutes', null, 'days', null, 'resting', true), 'nor in the week of the team: ' || r::text;
  r := public.titan_buddy_v1();
  assert r ->> 'together' = r ->> 'myDays' and r -> 'partnerDays' = 'null', 'nor in the total of a duo: ' || r::text;
  assert public.titan_social_digest_v1() #>> '{duo,together}' = '0', 'nor in the summary: ' || public.titan_social_digest_v1()::text;

  perform pg_temp.as_user(c);
  assert (pg_temp.work() ->> 'week')::int = 2 and (pg_temp.work() #>> '{mine,week}')::int = 1 and (public.titan_guild_week() ->> 'minutes')::numeric = 60 and public.titan_buddy_v1() ->> 'myDays' = '1', 'one''s own days stay readable to oneself';
  perform public.titan_crew_act_v1('pause', '{"weeks":0}'), pg_temp.as_user(a);
  assert (pg_temp.work() ->> 'stones')::int = 2 and (pg_temp.work() ->> 'week')::int = 2 and (public.titan_guild_week() ->> 'minutes')::numeric = 60 and public.titan_buddy_v1() ->> 'together' = '1', 'back: nothing was lost';

  perform public.titan_crew_act_v1('invite', jsonb_build_object('user', y));
  perform pg_temp.as_user(b); perform public.titan_crew_act_v1('invite', jsonb_build_object('user', x));
  perform pg_temp.as_user(c); perform public.titan_crew_act_v1('invite', jsonb_build_object('user', z));
  perform public.titan_leave_guild();
  perform pg_temp.as_user(z); assert public.titan_crew_v1() -> 'invites' = '[]', 'gone with the person who left';
  perform pg_temp.as_user(a); perform public.titan_crew_act_v1('remove', jsonb_build_object('user', b));
  perform pg_temp.as_user(x); assert public.titan_crew_v1() -> 'invites' = '[]' and pg_temp.err(format('select public.titan_crew_act_v1(''answer'', ''{"crew":"%s","yes":true}'')', g)) = 'CREW_UNAVAILABLE', 'gone with the person who was removed';
  assert (select array_agg(i.user_id) from private.titan_crew_invites i where i.crew_id = g) = array[y], 'their places are free again';
  insert into private.titan_crew_invites(crew_id, user_id, invited_by) values (g, x, b); -- as when the package was out while Ben left
  assert pg_temp.err(format('select public.titan_crew_act_v1(''answer'', ''{"crew":"%s","yes":true}'')', g)) = 'CREW_UNAVAILABLE', 'an older one opens nothing';
  perform pg_temp.as_user(y); assert public.titan_crew_act_v1('answer', jsonb_build_object('crew', g, 'yes', true)) #>> '{crew,count}' = '2', 'the others still open the group';
end $$;

-- 5. Ten people: the eleventh waits outside; a team larger than ten keeps its people and does not build.
do $$
declare a uuid := pg_temp.player('Dix'); g uuid; i integer; x uuid; r jsonb;
begin
  perform pg_temp.as_user(a); g := (public.titan_create_guild('Dix', '') ->> 'id')::uuid;
  for i in 2..10 loop x := pg_temp.player('D' || i); perform pg_temp.as_user(x); perform public.titan_join_guild((select code from public.guilds where id = g)); end loop;
  r := public.titan_crew_act_v1('start', '{"work":"salle"}');
  assert (r #>> '{crew,work,goal}')::int = 120 and jsonb_array_length(r #> '{crew,members}') = 10, 'ten people over six weeks';
  x := pg_temp.player('D11'); perform pg_temp.as_user(x);
  assert pg_temp.err(format('select public.titan_join_guild(%L)', (select code from public.guilds where id = g))) = 'CREW_FULL', 'the eleventh is refused';
  assert (select count(*) from public.guild_members where guild_id = g) = 10 and private.titan_crew_of(x) is null, 'and nothing changed';
  perform pg_temp.as_user(current_setting('titan.big')::uuid); r := public.titan_crew_v1();
  assert (r #>> '{crew,count}')::int = 12 and r #> '{crew,big}' = 'true' and r #> '{crew,members,0,days}' = 'null', 'a larger team keeps everybody, without days';
  assert pg_temp.err('select public.titan_crew_act_v1(''start'', ''{"work":"salle"}'')') = 'CREW_TOO_BIG', 'and no work';
end $$;

-- 6. An outing: the exact place after « j'y vais », the seats, a change told, a session linked, a block.
do $$
declare h uuid := pg_temp.player('Hôte'); a uuid := pg_temp.player('Ana'); b uuid := pg_temp.player('Bo'); s uuid := pg_temp.player('Étranger'); r jsonb; o uuid; base jsonb; rt uuid; l uuid; cut jsonb;
begin
  perform pg_temp.friends(h, a), pg_temp.friends(h, b);
  insert into private.titan_routes(client_route_id, user_id, sport, started_at, distance_m, duration_s, points, track) select gen_random_uuid(), h, 'course', now() - interval '2 days', 5437, 1800, 60, jsonb_build_object('segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4500000 + i * 80, 600000 + i * 10)) from generate_series(1, 60) i))) returning id into rt;
  perform pg_temp.as_user(h);
  base := jsonb_build_object('sport', 'course', 'area', 'Lac d''Aiguebelette', 'place', 'Parking du port, 9 h', 'startsAt', now() + interval '2 days', 'minutes', 90, 'pace', 'tranquille', 'seats', 1, 'note', 'Prends de l''eau', 'guests', jsonb_build_array(a, b, s), 'route', rt);
  assert pg_temp.err(format('select public.titan_outing_save_v1(%L)', base || jsonb_build_object('startsAt', now() + interval '90 days'))) = 'OUTING_INVALID', 'sixty days ahead at most';
  assert pg_temp.err(format('select public.titan_outing_save_v1(%L)', base || jsonb_build_object('guests', jsonb_build_array(s)))) = 'OUTING_GUESTS', 'relations only';
  assert pg_temp.err(format('select public.titan_outing_save_v1(%L)', base || jsonb_build_object('route', gen_random_uuid()))) = 'ROUTE_NOT_FOUND', 'one''s own route';
  r := public.titan_outing_save_v1(base); o := (r #>> '{0,id}')::uuid;
  assert jsonb_array_length(r #> '{0,guests}') = 2 and r #>> '{0,me}' = 'host' and jsonb_typeof(r #> '{0,line,segs}') = 'array', 'the stranger is not on the list: ' || (r)::text;
  perform pg_temp.as_user(s); assert public.titan_outings_v1() = '[]' and pg_temp.err(format('select public.titan_outing_act_v1(%L, ''going'')', o)) = 'OUTING_NOT_FOUND', 'unknown to others';
  perform pg_temp.as_user(a); r := public.titan_outings_v1();
  assert not r -> 0 ? 'place' and not r -> 0 ? 'line' and not r -> 0 ? 'note' and not r::text ~ 'Parking' and r #>> '{0,area}' ~ 'Lac' and r #> '{0,hasRoute}' = 'true', 'before the answer, the area only: ' || (r)::text;
  assert public.titan_waiting_v1() #>> '{outings,0,id}' = o::text and not (public.titan_waiting_v1())::text ~ 'Parking', 'the outing waits, without its exact place';
  r := public.titan_outing_act_v1(o, 'going'); assert public.titan_waiting_v1() -> 'outings' = '[]', 'answered';
  assert r #>> '{0,place}' = 'Parking du port, 9 h' and (r #>> '{0,left}')::int = 0, 'after, the exact place';
  -- The route: what the common cut shows, and a distance counted from that.
  select private.titan_trace_cut_v1(h, track) into cut from private.titan_routes where id = rt;
  assert jsonb_array_length(cut) = 1 and r #> '{0,line}' = jsonb_build_object('segs', cut), 'the line of the outing is the cut one, and nothing else: ' || (r #> '{0,line}')::text;
  assert (r #>> '{0,distanceM}')::int = 1000 * private.titan_trace_km_v1(cut) and not (r)::text ~ '5437', 'and its distance is that of what is shown: ' || (r #>> '{0,distanceM}');
  perform pg_temp.as_user(b); assert pg_temp.err(format('select public.titan_outing_act_v1(%L, ''going'')', o)) = 'OUTING_FULL' and public.titan_waiting_v1() -> 'outings' = '[]', 'one seat, one person: a full outing asks nothing';
  perform pg_temp.as_user(h); r := public.titan_outing_save_v1(base || jsonb_build_object('id', o, 'place', 'Plage du Sougey', 'seats', 3));
  assert r #> '{0,line}' = jsonb_build_object('segs', cut) and (r #>> '{0,distanceM}')::int = 1000 * private.titan_trace_km_v1(cut), 'changed, the outing carries the same route';
  assert r #> '{0,changed}' = '["lieu"]', 'what moved is said: ' || ((r -> 0))::text;
  perform pg_temp.as_user(b); r := public.titan_outing_act_v1(o, 'going'); assert r #> '{0,people}' = '[]', 'two guests who do not know each other are not named to each other';
  perform public.titan_outing_act_v1(o, 'declined'); assert public.titan_outings_v1() = '[]', 'declined, it leaves the list';
  -- Afterwards: one's own session of that day, and only that.
  update private.titan_outings set starts_at = now() - interval '3 hours' where id = o;
  perform pg_temp.as_user(a); l := pg_temp.session(a, pg_temp.today(), 60, null, now() - interval '2 hours');
  assert pg_temp.err(format('select public.titan_outing_act_v1(%L, ''link'', %L)', o, pg_temp.session(a, pg_temp.today() - 5))) = 'LOG_NOT_ELIGIBLE', 'another day';
  assert pg_temp.err(format('select public.titan_outing_act_v1(%L, ''link'', %L)', o, pg_temp.session(h, pg_temp.today(), 60, null, now() - interval '2 hours'))) = 'LOG_NOT_ELIGIBLE', 'somebody else''s';
  r := public.titan_outing_act_v1(o, 'link', l); assert r #> '{0,linked}' = 'true' and (r #>> '{0,linkedCount}')::int = 1, 'linked';
  perform public.titan_block_user(h); assert public.titan_outings_v1() = '[]', 'a block ends the outing between two people';
end $$;

-- 6 bis. Nobody outside one's accepted relations receives an outing: no group, no club, no link. A block or the end of a relation takes it back at once.
do $$
declare h uuid := pg_temp.player('Mina'); a uuid := pg_temp.player('Ami'); s uuid := pg_temp.player('Seulement du groupe'); q uuid := pg_temp.player('Demande'); g uuid; o uuid; r jsonb; base jsonb;
begin
  perform pg_temp.friends(h, a);
  perform set_config('titan.friendship_insert', 'invite', true), pg_temp.as_user(q); insert into public.friendships(user_id_1, user_id_2, status) values (q, h, 'pending');
  perform pg_temp.as_user(h); g := (public.titan_create_guild('Trois', '') ->> 'id')::uuid;
  perform pg_temp.as_user(a); perform public.titan_join_guild((select code from public.guilds where id = g));
  perform pg_temp.as_user(s); perform public.titan_join_guild((select code from public.guilds where id = g));
  perform pg_temp.as_user(h);
  base := jsonb_build_object('sport', 'course', 'area', 'Lac', 'place', 'Le ponton', 'startsAt', now() + interval '2 days', 'minutes', 60, 'pace', 'libre', 'seats', 1);
  assert pg_temp.err(format('select public.titan_outing_save_v1(%L)', base || jsonb_build_object('crew', true, 'club', g, 'public', true))) = 'OUTING_GUESTS', 'a group is not a guest';
  assert pg_temp.err(format('select public.titan_outing_save_v1(%L)', base || jsonb_build_object('guests', jsonb_build_array(s, q)))) = 'OUTING_GUESTS', 'someone of the same Cordée, or whose request is not accepted, is not a relation';
  o := (public.titan_outing_save_v1(base || jsonb_build_object('crew', true, 'guests', jsonb_build_array(a, s, q))) #>> '{0,id}')::uuid;
  assert (select array_agg(user_id) from private.titan_outing_guests where outing_id = o and user_id <> h) = array[a], 'the accepted relation, alone';
  perform pg_temp.as_user(s);
  assert public.titan_outings_v1() = '[]' and pg_temp.err(format('select public.titan_outing_act_v1(%L, ''going'')', o)) = 'OUTING_NOT_FOUND', 'the number of an outing opens nothing: there is no link';
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname ~ '^titan_outing' and has_function_privilege('anon', p.oid, 'execute')), 'nothing without an account';
  perform pg_temp.as_user(a); perform public.titan_outing_act_v1(o, 'going');
  -- The end of the relation: gone at once, and the seat is free.
  perform set_config('titan.friendship_delete', 'unfriend', true); delete from public.friendships where user_id_1 = h and user_id_2 = a; perform set_config('titan.friendship_delete', '', true);
  assert public.titan_outings_v1() = '[]', 'no longer relations, no longer invited';
  perform pg_temp.as_user(h); assert (public.titan_outings_v1() #>> '{0,left}')::int = 1 and public.titan_outings_v1() #> '{0,guests}' = '[]', 'the seat is free again';
  -- A block, from the person who opened the group: outings, group, and the code changes.
  perform pg_temp.friends(h, a); o := (select (x ->> 'id')::uuid from jsonb_array_elements(public.titan_outing_save_v1(base || jsonb_build_object('guests', jsonb_build_array(a)))) x where x -> 'guests' <> '[]');
  perform pg_temp.as_user(a); perform public.titan_outing_act_v1(o, 'going');
  perform pg_temp.as_user(h); r := public.titan_crew_v1(); perform public.titan_block_user(a);
  assert not exists (select 1 from private.titan_outing_guests x where x.user_id = a) and private.titan_crew_of(a) is null, 'out of the outings and out of the Cordée at once';
  assert (public.titan_crew_v1() #>> '{crew,count}')::int = 2 and public.titan_crew_v1() #>> '{crew,code}' <> r #>> '{crew,code}', 'and the old code opens nothing';
  perform pg_temp.as_user(a); assert public.titan_outings_v1() = '[]' and not public.titan_crew_v1() ? 'crew' and (select guild_id is null from public.profiles where id = a), 'the other side reads nothing any more';
  -- A group of two: the person who blocks is no longer in it.
  perform pg_temp.as_user(s); perform public.titan_block_user(h);
  assert private.titan_crew_of(s) is null and private.titan_crew_of(h) = g, 'a group of two ends with the block';
end $$;

-- 6 ter. A block older than the opening of the flag (or made while the package was taken out): nobody parted the two people then. The first reading does,
-- whoever reads first, with the same rule; a larger group opened by somebody else stays whole.
do $$
declare o uuid := pg_temp.player('Ouvre'); x uuid := pg_temp.player('Bloqué'); s uuid := pg_temp.player('Reste'); t uuid := pg_temp.player('Bloque aussi'); d uuid := pg_temp.player('Duo un'); e uuid := pg_temp.player('Duo deux'); g uuid; h uuid; v text; r jsonb;
begin
  perform pg_temp.as_user(o); g := (public.titan_create_guild('Quatre', '') ->> 'id')::uuid; v := (select code from public.guilds where id = g);
  perform pg_temp.as_user(x); perform public.titan_join_guild(v); perform pg_temp.as_user(s); perform public.titan_join_guild(v); perform pg_temp.as_user(t); perform public.titan_join_guild(v);
  perform pg_temp.as_user(d); h := (public.titan_create_guild('Deux', '') ->> 'id')::uuid;
  perform pg_temp.as_user(e); perform public.titan_join_guild((select code from public.guilds where id = h));
  update private.titan_feature_flags set enabled = false where key = 'screens.cordee_commune';
  perform pg_temp.as_user(o); perform public.titan_block_user(x); perform pg_temp.as_user(t); perform public.titan_block_user(s); perform pg_temp.as_user(e); perform public.titan_block_user(d);
  assert private.titan_crew_of(x) = g and private.titan_crew_of(e) = h, 'the flag closed, the previous screen is as it was';
  update private.titan_feature_flags set enabled = true where key = 'screens.cordee_commune';
  -- The blocked person reads first: neither the name of the group, nor its stones, nor its code.
  perform pg_temp.as_user(x); r := public.titan_crew_v1();
  assert not r ? 'crew' and private.titan_crew_of(x) is null and (select guild_id is null from public.profiles where id = x) and not r::text ~ 'Quatre', 'out of the group of the person who blocked: ' || r::text;
  perform pg_temp.as_user(o); r := public.titan_crew_v1();
  assert (r #>> '{crew,count}')::int = 3 and r #>> '{crew,code}' <> v, 'and the old code opens nothing';
  perform pg_temp.as_user(t); r := public.titan_crew_v1();
  assert (r #>> '{crew,count}')::int = 3 and private.titan_crew_of(s) = g and pg_temp.member(r, s) is null, 'two people of a larger group stay, unseen by each other';
  -- Here the person who blocked reads first.
  perform pg_temp.as_user(e); assert not public.titan_crew_v1() ? 'crew', 'who blocked is no longer in a group of two';
  perform pg_temp.as_user(d); r := public.titan_crew_v1();
  assert (r #>> '{crew,count}')::int = 1 and private.titan_crew_of(d) = h and private.titan_crew_of(e) is null, 'a group of two is parted, the person who opened it keeps it: ' || r::text;
end $$;

-- 7. Proposals, replies, the feed page by page.
do $$
declare a uuid := pg_temp.player('Alix'); b uuid := pg_temp.player('Bea'); c uuid := pg_temp.player('Cleo'); s uuid := pg_temp.player('Loin'); r jsonb; m uuid; i integer; t date := pg_temp.today(); seen text[] := '{}'; nx timestamptz; v text;
begin
  perform pg_temp.friends(a, b), pg_temp.friends(a, c);
  perform pg_temp.as_user(a);
  assert pg_temp.err(format('select public.titan_proposal_v1(''send'', %L)', jsonb_build_object('to', s, 'sport', 'course', 'day', t + 1, 'minutes', 40))) = 'PROPOSAL_INVALID', 'relations only';
  r := public.titan_proposal_v1('send', jsonb_build_object('to', b, 'sport', 'course', 'day', t + 1, 'minutes', 40));
  assert r #> '{0,mine}' = 'true' and r #>> '{0,who,name}' = 'Bea', 'sent';
  perform pg_temp.as_user(b); r := public.titan_proposals_v1();
  assert r #>> '{0,who,name}' = 'Alix' and r #>> '{0,status}' = 'pending', 'received';
  assert public.titan_waiting_v1() #>> '{proposals,0,who,name}' = 'Alix' and public.titan_waiting_v1() - 'proposals' = '{"invites":[],"outings":[],"defis":[]}', 'what waits for an answer, and nothing else';
  assert public.titan_proposal_v1('accepted', jsonb_build_object('id', r #>> '{0,id}')) = '[]', 'accepted: nothing waits any more';
  assert public.titan_waiting_v1() -> 'proposals' = '[]', 'answered: the bell is quiet';
  perform pg_temp.as_user(a); assert public.titan_proposals_v1() #>> '{0,status}' = 'accepted', 'the sender reads the answer';
  for i in 1..23 loop
    insert into public.titan_moments(user_id, kind, title, visibility, created_at) values (case when i % 2 = 0 then a else b end, 'session', 'M' || i, 'friends', now() - make_interval(hours => i)) returning id into m;
  end loop;
  loop
    r := public.titan_feed_v1(nx);
    seen := seen || array(select x ->> 'title' from jsonb_array_elements(r -> 'moments') x); nx := (r ->> 'next')::timestamptz; exit when nx is null;
  end loop;
  assert seen = array(select 'M' || z from generate_series(1, 23) z), 'three pages, each session once, in order, and an end: ' || seen::text;
  -- M22 belongs to Alix: Bea and Cleo reply; they do not know each other.
  select id into m from public.titan_moments where title = 'M22' and user_id = a;
  perform pg_temp.as_user(b); perform public.titan_reply_v1(m, 'Belle sortie !');
  assert pg_temp.err(format('select public.titan_reply_v1(%L, %L)', m, 'http://exemple.fr')) = 'TEXT_INVALID', 'no address';
  perform pg_temp.as_user(c); r := public.titan_reply_v1(m, 'Bravo'); assert jsonb_array_length(r) = 1, 'a reply of someone unknown is not shown: ' || (r)::text;
  perform pg_temp.as_user(s); assert pg_temp.err(format('select public.titan_reply_v1(%L, ''Salut'')', m)) = 'REPLY_NOT_FOUND', 'nobody outside';
  perform pg_temp.as_user(a); r := private.titan_replies_view(m, a); assert jsonb_array_length(r) = 2, 'the author reads both';
  -- Report, then hidden by the team; the author of a session removes any reply under it.
  assert public.titan_content_report_v1('reply', null, (select (x ->> 'id')::uuid from jsonb_array_elements(r) x where x ->> 'text' = 'Belle sortie !'), 'harassment', null), 'a reply can be reported';
  assert (select kind = 'reply' and target_user = b and snapshot = 'Belle sortie !' from private.titan_content_reports where reporter_id = a), 'with the text and its author';
  perform set_config('request.jwt.claims', '', true); update public.profiles set role = 'admin' where id = s;
  perform pg_temp.as_user(s); perform public.titan_content_report_resolve_v1((select id from private.titan_content_reports where reporter_id = a), 'hide', null);
  perform pg_temp.as_user(a); assert jsonb_array_length(private.titan_replies_view(m, a)) = 1, 'hidden for everybody';
  assert public.titan_reply_v1(m, null, (select (x ->> 'id')::uuid from jsonb_array_elements(r) x where x ->> 'text' = 'Bravo')) = '[]', 'removed by the author of the session';
end $$;

-- 8. Challenges: five days a week at most, the same route each on their day, the same trial with paths compared afterwards.
do $$
declare a uuid := pg_temp.player('Ève'); b uuid := pg_temp.player('Fred'); r jsonb; d uuid; i integer; t date := pg_temp.today(); rt uuid; l uuid; pack jsonb; good jsonb; try jsonb; k integer;
begin
  perform pg_temp.friends(a, b); perform pg_temp.as_user(a);
  assert pg_temp.err(format('select public.titan_defi_create_v1(%L)', jsonb_build_object('format', 'jours', 'weeks', 2, 'days', 6, 'friends', jsonb_build_array(b)))) = 'DEFI_INVALID', 'never six days a week';
  assert pg_temp.err(format('select public.titan_defi_create_v1(%L)', jsonb_build_object('format', 'jours', 'weeks', 5, 'days', 3, 'friends', jsonb_build_array(b)))) = 'DEFI_INVALID', 'four weeks at most';
  r := public.titan_defi_create_v1(jsonb_build_object('format', 'jours', 'weeks', 2, 'days', 4, 'friends', jsonb_build_array(b))); d := (r #>> '{0,id}')::uuid;
  assert (r #>> '{0,target}')::int = 8 and r #>> '{0,members,1,status}' = 'invited', 'eight days, one invitation';
  update public.titan_challenges set starts_at = starts_at - interval '9 days', ends_at = ends_at - interval '9 days' where id = d;
  for i in 0..6 loop perform pg_temp.session(a, t - 9 + i); end loop;
  assert (public.titan_defis_v1() #>> '{0,members,0,progress}')::int = 5, 'seven days in a week count five: ' || (public.titan_defis_v1())::text;
  perform pg_temp.as_user(b); assert public.titan_waiting_v1() #>> '{defis,0,format}' = 'jours', 'a challenge waits for its answer';
  perform public.titan_challenge_respond(d, 'join'); assert public.titan_waiting_v1() -> 'defis' = '[]' and public.titan_defis_v1() #>> '{0,me}' = 'joined', 'accepted with the function of every challenge';
  assert not (public.titan_social_overview() -> 'challenges')::text ~ d::text, 'an older application never receives a format it does not know';
  perform public.titan_challenge_respond(d, 'leave');
  -- The same route.
  insert into private.titan_routes(client_route_id, user_id, sport, started_at, distance_m, duration_s, points, track) select gen_random_uuid(), a, 'course', now() - interval '2 days', 5437, 1800, 60, jsonb_build_object('segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4500000 + q * 80, 600000 + q * 10)) from generate_series(1, 60) q))) returning id into rt;
  perform pg_temp.as_user(a); r := public.titan_defi_create_v1(jsonb_build_object('format', 'parcours', 'weeks', 1, 'route', rt, 'friends', jsonb_build_array(b)));
  select (x ->> 'id')::uuid into d from jsonb_array_elements(r) x where x ->> 'format' = 'parcours';
  perform pg_temp.as_user(b); assert (select x -> 'line' = 'null' and (x ->> 'distanceM')::int = (select 1000 * private.titan_trace_km_v1(private.titan_trace_cut_v1(a, t.track)) from private.titan_routes t where t.id = rt) from jsonb_array_elements(public.titan_defis_v1()) x where x ->> 'id' = d::text), 'the route after accepting';
  assert pg_temp.err(format('select public.titan_defi_result_v1(%L, ''{}'')', d)) = 'DEFI_NOT_FOUND', 'members only';
  perform public.titan_challenge_respond(d, 'join'); update public.titan_challenges set starts_at = starts_at - interval '1 day' where id = d;
  assert (select x -> 'line' = jsonb_build_object('segs', private.titan_trace_cut_v1(a, (select t.track from private.titan_routes t where t.id = rt))) from jsonb_array_elements(public.titan_defis_v1()) x where x ->> 'id' = d::text), 'the line is the cut one, and nothing else';
  l := pg_temp.session(b, t, 41, null, now() - interval '1 hour'); perform public.titan_defi_result_v1(d, jsonb_build_object('log', l));
  perform pg_temp.as_user(a);
  assert (select m -> 'minutes' = 'null' and (m ->> 'progress')::int = 1 from jsonb_array_elements(public.titan_defis_v1()) x, jsonb_array_elements(x -> 'members') m where x ->> 'id' = d::text and m ->> 'id' = b::text), 'the time stays private unless its owner shows it';
  perform pg_temp.as_user(b); perform public.titan_defi_result_v1(d, jsonb_build_object('log', l, 'showTime', true)); perform pg_temp.as_user(a);
  assert (select (m ->> 'minutes')::int = 41 from jsonb_array_elements(public.titan_defis_v1()) x, jsonb_array_elements(x -> 'members') m where x ->> 'id' = d::text and m ->> 'id' = b::text), 'shown once chosen';
  -- The same trial: a winning path is searched with the rules of the server.
  select k2.pack -> 'epreuves' -> 'renard' into pack from private.atlas_packs k2 where region = 'aube' order by version desc limit 1;
  -- One path among the shorter ones, tried like a person would: forward when it is calm, still under the look, breathe otherwise.
  for k in 0 .. 3 ^ 6 - 1 loop
    try := '[]'; i := k;
    for q in 1 .. (pack ->> 'tours')::int loop
      try := try || to_jsonb((array['avancer', 'tenir', 'souffler'])[case when q <= 6 then i % 3 + 1 when pack -> 'suite' ->> ((q - 1) % jsonb_array_length(pack -> 'suite')) = 'calme' then 1 else 3 end]); i := i / 3;
      if pg_temp.err(format('select private.titan_atlas_trial(%L, %L, null)', pack, try)) = 'ok' then good := try; exit; end if;
    end loop;
    exit when good is not null;
  end loop;
  assert good is not null, 'a path exists';
  r := public.titan_defi_create_v1(jsonb_build_object('format', 'epreuve', 'weeks', 1, 'trial', 'renard', 'friends', jsonb_build_array(b))); select (x ->> 'id')::uuid into d from jsonb_array_elements(r) x where x ->> 'format' = 'epreuve';
  perform public.titan_defi_result_v1(d, jsonb_build_object('moves', good));
  perform pg_temp.as_user(b); perform public.titan_challenge_respond(d, 'join');
  assert (select m -> 'moves' = 'null' and (m ->> 'progress')::int = 1 from jsonb_array_elements(public.titan_defis_v1()) x, jsonb_array_elements(x -> 'members') m where x ->> 'id' = d::text and m ->> 'id' = a::text), 'the path is not given before trying';
  assert pg_temp.err(format('select public.titan_defi_result_v1(%L, ''{"moves":["voler"]}'')', d)) = 'ATLAS_EPREUVE', 'the server plays the gestures again';
  perform public.titan_defi_result_v1(d, jsonb_build_object('moves', good));
  assert (select m -> 'moves' = good from jsonb_array_elements(public.titan_defis_v1()) x, jsonb_array_elements(x -> 'members') m where x ->> 'id' = d::text and m ->> 'id' = a::text), 'compared afterwards';
end $$;

-- 9. Sport profile, regularity, cairns.
do $$
declare a uuid := pg_temp.player('Gaï'); b uuid := pg_temp.player('Hugo'); r jsonb; i integer; m date := pg_temp.monday(1);
begin
  perform pg_temp.friends(a, b); perform pg_temp.as_user(a);
  assert public.titan_sport_profile_v1() is null, 'nothing by default';
  r := public.titan_sport_profile_save_v1('{"sports":["course","yoga"],"level":"regulier","seeks":"compagnie","area":"Savoie"}');
  assert r -> 'visible' = 'false' and r -> 'regularity' = 'false', 'private unless chosen';
  assert pg_temp.err('select public.titan_sport_profile_save_v1(''{"level":"champion"}'')') = 'PROFILE_INVALID', 'a declared level of the list';
  perform pg_temp.as_user(b); assert public.titan_sport_profile_v1(a) is null, 'invisible to a relation';
  perform pg_temp.as_user(a); perform public.titan_sport_profile_save_v1('{"sports":["course"],"visible":true,"regularity":true}');
  perform pg_temp.as_user(b); r := public.titan_sport_profile_v1(a); assert r -> 'sports' = '["course"]' and not r ? 'regularity', 'visible once chosen';
  for i in 0..6 loop perform pg_temp.session(b, m + i); end loop;
  r := public.titan_regularity_v1(); assert (r #>> '{mine,now}')::int = 5 and r -> 'list' = 'null', 'five days a week at most, and no list without choosing it: ' || (r)::text;
  perform public.titan_sport_profile_save_v1('{"regularity":true}'); r := public.titan_regularity_v1();
  assert jsonb_array_length(r -> 'list') = 2 and r #>> '{list,0,name}' = 'Hugo', 'between people who chose it';
  insert into private.atlas_marks(user_id, region, place, kind) values (a, 'aube', 'pont', 'cairn');
  assert public.titan_friend_cairns_v1('aube') = '[]', 'a cairn without a word is not shown';
  perform pg_temp.as_user(a); assert pg_temp.err('select public.titan_cairn_word_v1(''aube'', ''pont'', ''insulte'')') = 'CAIRN_NOT_FOUND' and public.titan_cairn_word_v1('aube', 'pont', 'courage'), 'a word of the list';
  assert public.titan_friend_cairns_v1('aube') #>> '{0,who,me}' = 'true', 'one reads the word left on one''s own cairn';
  perform pg_temp.as_user(b); assert public.titan_friend_cairns_v1('aube#2') #>> '{0,word}' = 'courage', 'seen by a relation';
end $$;

-- 10. Notifications: chosen, one a day, silence at night, no name in what leaves, no phone after signing out.
do $$
declare a uuid := pg_temp.player('Iris'); b uuid := pg_temp.player('Jo'); r jsonb; tok text := 'ExponentPushToken[abcdefghijkl123]'; h integer; zone text; id1 uuid;
begin
  delete from private.titan_notices; perform pg_temp.friends(a, b);
  perform pg_temp.as_user(b); perform public.titan_create_guild('Avis', ''); perform public.titan_crew_act_v1('invite', jsonb_build_object('user', a));
  assert not exists (select 1 from private.titan_notices), 'no phone, nothing kept';
  perform pg_temp.as_user(a); assert pg_temp.err('select public.titan_device_v1(''pas-un-jeton'', ''android'')') = 'DEVICE_INVALID', 'a real token';
  perform public.titan_device_v1(tok, 'android', 'de'); assert (public.titan_notice_prefs_v1() ->> 'devices')::int = 1 and (public.titan_notice_prefs_v1() ->> 'perDay')::int = 1, 'one a day by default';
  perform pg_temp.as_user(b); perform public.titan_proposal_v1('send', jsonb_build_object('to', a, 'sport', 'yoga', 'day', pg_temp.today() + 1, 'minutes', 30));
  perform public.titan_proposal_v1('send', jsonb_build_object('to', a, 'sport', 'yoga', 'day', pg_temp.today() + 2, 'minutes', 30));
  assert (select count(*) from private.titan_notices where user_id = a and kind = 'invitation') = 1, 'two reasons of one kind, one notice';
  insert into private.titan_notices(user_id, kind) values (a, 'ouvrage');
  -- The person's zone is the one of their last session: chosen so that it is noon there, then midnight.
  select name into zone from pg_timezone_names where name like 'Etc/GMT%' and extract(hour from now() at time zone name) = 12 limit 1;
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details, created_at) values (a, 'yoga', 20, 'min', 1, now() - interval '1 hour', jsonb_build_object('timezone', zone), now());
  assert private.titan_user_zone(a) = zone, 'zone ' || zone;
  r := public.titan_notices_due_v1(10);
  assert jsonb_array_length(r) = 1 and r #>> '{0,kind}' = 'invitation' and r #>> '{0,to,0,lang}' = 'de' and not r::text ~ 'Jo|Iris', 'one, the oldest, without a name: ' || (r)::text;
  assert public.titan_notices_due_v1(10) = '[]', 'a second run does not take it again';
  assert public.titan_notices_sent_v1(array[(r #>> '{0,id}')::uuid]) = 1 and public.titan_notices_due_v1(10) = '[]', 'one a day: the other waits';
  update private.titan_notice_prefs set per_day = 2 where user_id = a; insert into private.titan_notice_prefs(user_id, per_day) values (a, 2) on conflict (user_id) do update set per_day = 2;
  select name into zone from pg_timezone_names where name like 'Etc/GMT%' and extract(hour from now() at time zone name) = 23 limit 1;
  update public.training_logs set details = jsonb_build_object('timezone', zone) where user_id = a;
  assert public.titan_notices_due_v1(10) = '[]', 'nothing between nine in the evening and eight in the morning';
  select name into zone from pg_timezone_names where name like 'Etc/GMT%' and extract(hour from now() at time zone name) = 12 limit 1;
  update public.training_logs set details = jsonb_build_object('timezone', zone) where user_id = a;
  perform pg_temp.as_user(a); perform public.titan_notice_prefs_v1('{"ouvrage":false,"perDay":3}');
  perform set_config('request.jwt.claims', '', true);
  assert public.titan_notices_due_v1(10) = '[]', 'a refused reason leaves the queue';
  perform public.titan_notices_sent_v1('{}', array[tok]); assert not exists (select 1 from private.titan_push_devices where user_id = a), 'a phone that no longer exists is forgotten';
  perform pg_temp.as_user(a); perform public.titan_device_v1(tok, 'ios'); perform public.titan_device_v1(tok); assert not exists (select 1 from private.titan_push_devices where user_id = a), 'signing out forgets the phone';
  -- The daily purge keeps the stated periods, whether or not anything is sent.
  insert into private.titan_notices(user_id, kind, created_at, sent_at) values (a, 'coach', now() - interval '31 days', now() - interval '31 days'), (a, 'sortie', now() - interval '29 days', now() - interval '29 days'),
    (a, 'reponse', now() - interval '3 days', null), (a, 'invitation', now() - interval '1 day', null) on conflict do nothing;
  perform private.titan_purge_expired_data_v1();
  assert (select array_agg(kind order by kind) from private.titan_notices where user_id = a and created_at < now() - interval '1 hour') = array['invitation', 'sortie'], 'thirty days once sent, two days otherwise';
  -- The export carries the section, and an erased account leaves nothing in the new tables.
  perform public.titan_sport_profile_save_v1('{"sports":["yoga"]}'); r := private.titan_export_extras_v1(a);
  assert r #>> '{community,sportProfile,sports,0}' = 'yoga' and jsonb_array_length(r #> '{community,proposals}') = 2 and r ? 'atlas' and not r::text ~ 'ExponentPushToken', 'export: ' || ((r -> 'community'))::text;
  perform public.delete_own_account();
  assert not exists (select 1 from private.titan_sport_profiles where user_id = a) and not exists (select 1 from private.titan_session_proposals where a in (from_id, to_id)) and not exists (select 1 from private.titan_notices where user_id = a)
    and not exists (select 1 from private.titan_crew_invites where user_id = a), 'erased';
end $$;
rollback;
