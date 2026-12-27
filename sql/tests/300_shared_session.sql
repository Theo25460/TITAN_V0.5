-- Mission F18, the same session each in their own sport (supabase/migrations/20270105300100_shared_session.sql): three sports to « 3 sur 3 », somebody
-- late, a silent refusal, what is never said, the limits, blocks, a hidden proposal, the export, the erasure and the cleaning. Closed flags first.
-- Disposable database only; full rollback.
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
-- A session as the server keeps it. together: the shared session it was saved from.
create or replace function pg_temp.session(u uuid, p_sport text, together uuid default null, minutes numeric default 45, at_ timestamptz default null, more jsonb default '{}') returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details)
  values (v, u, p_sport, minutes, 'min', 10, coalesce(at_, now()), jsonb_strip_nulls(jsonb_build_object('serverReward', true, 'timezone', 'Europe/Paris', 'duration', minutes, 'together', together,
    'effort', jsonb_build_object('minutes', minutes, 'effort_minutes', minutes))) || more);
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return v;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.friends(a uuid, b uuid) returns void language plpgsql as $f$
declare who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('titan.friendship_insert', 'invite', true), pg_temp.as_user(a); insert into public.friendships(user_id_1, user_id_2, status) values (a, b, 'accepted'); perform set_config('request.jwt.claims', coalesce(who, ''), true); end $f$;
create or replace function pg_temp.sends(p_friends uuid[], p_min integer default 45, p_times integer default 5, p_seconds integer default 240) returns text language plpgsql as $f$
declare r text := pg_temp.err(format('select public.titan_meme_seance_create_v1(%L)', jsonb_build_object('min', p_min, 'times', p_times, 'seconds', p_seconds, 'friends', p_friends)));
begin
  -- The whole test is one transaction, where now() never moves: the order of the sendings is written down for « newest ».
  update public.titan_challenges set created_at = clock_timestamp() where kind = 'shape' and created_at = now();
  return r;
end $f$;
create or replace function pg_temp.one(c uuid) returns jsonb language sql as $f$ select x from jsonb_array_elements(public.titan_meme_seance_v1()) x where x ->> 'id' = c::text $f$;
-- Read again after what the same line just did: a volatile function takes a fresh look.
create or replace function pg_temp.list() returns jsonb language plpgsql as $f$ begin return public.titan_meme_seance_v1(); end $f$;
create or replace function pg_temp.bell() returns jsonb language plpgsql as $f$ begin return public.titan_waiting_v1(); end $f$;
create or replace function pg_temp.newest(u uuid) returns uuid language sql as $f$ select id from public.titan_challenges where creator_id = u and kind = 'shape' order by created_at desc, id desc limit 1 $f$;
-- A test cannot wait three days: the shape is moved back instead.
create or replace function pg_temp.back(c uuid, d interval) returns void language sql as $f$ update public.titan_challenges set starts_at = starts_at - d, ends_at = ends_at - d where id = c $f$;
create or replace function pg_temp.does(u uuid, c uuid, p_action text) returns text language sql as $f$ select pg_temp.as_user(u); select pg_temp.err(format('select public.titan_challenge_respond(%L, %L)', c, p_action)) $f$;

-- 1. Both flags are needed. Closed, nothing answers and the bell is what it was.
do $$
declare a uuid := pg_temp.player('Fermé');
begin
  perform pg_temp.as_user(a);
  assert not private.titan_flag_on('screens.meme_seance') and not private.titan_flag_on('screens.cordee_commune'), 'the migration opens nothing';
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.meme_seance', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  assert pg_temp.err('select public.titan_meme_seance_v1()') = 'FEATURE_DISABLED', 'without the common Cordée, nothing';
  update private.titan_feature_flags set enabled = false where key = 'screens.meme_seance';
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  assert (select array_agg(distinct pg_temp.err(q)) from unnest(array['select public.titan_meme_seance_v1()', 'select public.titan_meme_seance_create_v1(''{}'')', format('select public.titan_meme_seance_done_v1(%L, %L)', a, a)]) q) = array['FEATURE_DISABLED'], 'every function is closed';
  assert pg_temp.bell() = '{"invites":[],"outings":[],"proposals":[],"defis":[]}', 'the bell is the one of before: ' || pg_temp.bell()::text;
end $$;
update private.titan_feature_flags set enabled = true where key = 'screens.meme_seance';

-- 2. Rights: the table and the inner functions are closed, nobody answers without an account.
do $$
begin
  assert (select relrowsecurity from pg_class where oid = 'private.titan_shared_shapes'::regclass), 'row security';
  assert not has_table_privilege('authenticated', 'private.titan_shared_shapes', 'SELECT, INSERT, UPDATE, DELETE') and not has_table_privilege('anon', 'private.titan_shared_shapes', 'SELECT'), 'the table is closed';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname ~ '^titan_(shape|export_extras_before_shape)' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 'inner functions';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~ '^titan_(meme_seance|waiting)' and has_function_privilege('anon', p.oid, 'execute')), 'closed to a visitor';
  perform set_config('request.jwt.claims', '', true);
  assert pg_temp.err('select public.titan_meme_seance_v1()') = 'AUTH_REQUIRED', 'nobody without an account';
end $$;

-- 3. Three sports, the same shape, to the end. Nothing but a count, a name and a sport.
do $$
declare lina uuid := pg_temp.player('Lina'); marc uuid := pg_temp.player('Marc'); noe uuid := pg_temp.player('Noé'); hors uuid := pg_temp.player('Dehors'); c uuid; r jsonb; before_xp integer; s uuid;
begin
  perform pg_temp.friends(lina, marc), pg_temp.friends(lina, noe), pg_temp.friends(lina, hors);     -- Marc and Noé do not know each other
  perform pg_temp.as_user(lina);
  assert pg_temp.list() = '[]', 'nothing yet';
  r := public.titan_meme_seance_create_v1(jsonb_build_object('min', 45, 'times', 5, 'seconds', 240, 'friends', jsonb_build_array(marc, noe)));
  c := (r #>> '{0,id}')::uuid;
  assert r -> 0 @> '{"min":45,"times":5,"seconds":240,"rest":120,"me":"joined","mine":true,"total":1,"done":0,"people":[],"iDid":null,"linked":false}', 'the shape as sent, the easy time counted by the server: ' || r::text;
  assert (r #>> '{0,endsAt}')::timestamptz - (r #>> '{0,startsAt}')::timestamptz = interval '3 days', 'three days';
  assert (select array_agg(x ->> 'name') from jsonb_array_elements(r #> '{0,sent}') x) = array['Marc', 'Noé'], 'sent to two people';
  assert (select title = 'La même séance' and sport is null from public.titan_challenges where id = c), 'no text and no sport is kept with it';

  perform pg_temp.as_user(hors); assert pg_temp.list() = '[]' and pg_temp.bell() -> 'shapes' = '[]', 'a friend who is not invited sees nothing';
  assert pg_temp.does(hors, c, 'join') = 'CHALLENGE_NOT_FOUND', 'nor joins';
  perform pg_temp.as_user(marc);
  assert pg_temp.bell() -> 'shapes' = jsonb_build_array(jsonb_build_object('id', c, 'who', jsonb_build_object('id', lina, 'name', 'Lina', 'me', false), 'min', 45, 'times', 5, 'seconds', 240)) and pg_temp.bell() -> 'defis' = '[]', 'it waits, once: ' || pg_temp.bell()::text;
  assert pg_temp.one(c) - array['startsAt', 'endsAt'] = jsonb_build_object('id', c, 'min', 45, 'times', 5, 'seconds', 240, 'rest', 120, 'me', 'invited', 'mine', false, 'from', jsonb_build_object('id', lina, 'name', 'Lina', 'me', false)), 'before accepting: the shape and who sends it, nothing about the others: ' || pg_temp.one(c)::text;
  assert pg_temp.does(marc, c, 'join') = 'ok' and pg_temp.bell() -> 'shapes' = '[]' and pg_temp.does(noe, c, 'join') = 'ok', 'accepted with the function of every challenge';

  select xp into before_xp from public.profiles where id = marc;
  perform pg_temp.session(lina, 'running', c); perform pg_temp.session(marc, 'swimming', c, 41.5, null, '{"extras":{"avg_hr":151},"note":"Piscine du centre"}'); perform pg_temp.session(noe, 'cycling', null);
  perform pg_temp.as_user(marc); r := pg_temp.one(c);
  assert (r ->> 'done')::int = 2 and (r ->> 'total')::int = 3 and r ->> 'iDid' = 'swimming' and r -> 'linked' = 'false', 'two of three: an ordinary session is not counted by itself: ' || r::text;
  perform pg_temp.session(noe, 'cycling', c, 30);
  r := pg_temp.one(c);
  assert (r ->> 'done')::int = 3, 'three sports, the same shape, the shorter one too: ' || r::text;
  assert r -> 'people' = jsonb_build_array(jsonb_build_object('id', lina, 'name', 'Lina', 'me', false, 'sport', 'running'), jsonb_build_object('id', marc, 'name', 'Marc', 'me', true, 'sport', 'swimming')), 'by name; somebody Marc does not know is only counted: ' || r::text;
  assert regexp_replace(r::text, '[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|"[0-9T:.+-]{19,}"', '', 'g') !~ '(151|41|Piscine|Noé|minutes|day|date|xp)' and not r ? 'sent', 'never the length, the heart, the words, the day, nor who else was asked: ' || r::text;
  perform pg_temp.as_user(lina); r := pg_temp.one(c);
  assert (select array_agg(x ->> 'name' || ' ' || (x ->> 'sport')) from jsonb_array_elements(r -> 'people') x) = array['Lina running', 'Marc swimming', 'Noé cycling'] and r -> 'sent' = '[]', 'the sender knows everybody: ' || r::text;
  assert (select xp from public.profiles where id = marc) is not distinct from before_xp, 'no XP for doing it together';
  -- Read each time: a session taken away takes its line away.
  perform pg_temp.as_user(noe); update public.training_logs set archived_at = now() where user_id = noe and details ->> 'together' = c::text; perform pg_temp.as_user(lina);
  assert (pg_temp.one(c) ->> 'done')::int = 2, 'the archived session does not count any more';
end $$;

-- 4. A refusal is silent, a departure too; the three days pass; late is possible for a week.
do $$
declare a uuid := pg_temp.player('Alix'); b uuid := pg_temp.player('Bilal'); d uuid := pg_temp.player('Dana'); e uuid := pg_temp.player('Elio'); c uuid; r jsonb; s uuid; old uuid;
begin
  perform pg_temp.friends(a, b), pg_temp.friends(a, d), pg_temp.friends(a, e);
  perform pg_temp.as_user(a); assert pg_temp.sends(array[b, d, e], 30, 0, 999) = 'ok', 'an easy session, without hard moments'; c := pg_temp.newest(a);
  assert pg_temp.one(c) @> '{"times":0,"seconds":0,"rest":0}', 'nothing to keep about moments there are none of';
  r := pg_temp.one(c);
  assert pg_temp.does(b, c, 'decline') = 'ok' and pg_temp.list() = '[]' and pg_temp.bell() -> 'shapes' = '[]', 'declined: gone for that person';
  perform pg_temp.as_user(a); assert pg_temp.one(c) = r, 'and the sender reads exactly the same thing as before: ' || pg_temp.one(c)::text;
  assert pg_temp.does(d, c, 'join') = 'ok' and pg_temp.does(e, c, 'join') = 'ok' and pg_temp.does(e, c, 'leave') = 'ok' and pg_temp.list() = '[]', 'one can leave at any time';
  perform pg_temp.as_user(a); assert (select array_agg(x ->> 'name') from jsonb_array_elements(pg_temp.one(c) -> 'sent') x) = array['Bilal', 'Elio'] and pg_temp.one(c)::text !~ '(declined|left|invited)', 'silent, declined or gone: one list: ' || pg_temp.one(c)::text;

  -- A session of the day before the sending, one of somebody else, an invented one.
  old := pg_temp.session(d, 'yoga', null, 30, now() - interval '30 hours'); s := pg_temp.session(a, 'running');
  perform pg_temp.as_user(d);
  assert (select array_agg(distinct pg_temp.err(format('select public.titan_meme_seance_done_v1(%L, %L)', c, x))) from unnest(array[old, s, gen_random_uuid(), null]) x) = array['SHAPE_LOG_INVALID'], 'only one''s own session, since the day of the sending';
  s := pg_temp.session(d, 'yoga', c, 30, now() - interval '30 hours'); assert pg_temp.one(c) -> 'iDid' = 'null', 'nor one saved from the card with an older date';
  update public.training_logs set archived_at = now() where id = s;
  -- The day of the sending counts whole: « today » without an hour is written noon, and one may have trained in the morning.
  old := pg_temp.session(d, 'rowing', c, 30, date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris');
  assert pg_temp.one(c) ->> 'iDid' = 'rowing', 'the first minute of that day: ' || pg_temp.one(c)::text;
  update public.training_logs set archived_at = now() where id = old;
  -- A session that waits for its check (CHEAT15) counts in no group before its release.
  s := pg_temp.session(d, 'rowing', c, 30); insert into private.titan_reward_holds(log_id, user_id, xp, credits, release_at) values (s, d, 0, 0, now() + interval '1 day') on conflict (log_id) do update set status = 'held', settled_at = null;
  assert pg_temp.one(c) -> 'iDid' = 'null' and pg_temp.err(format('select public.titan_meme_seance_done_v1(%L, %L)', c, s)) = 'SHAPE_LOG_INVALID', 'not before its check';
  update private.titan_reward_holds set status = 'released', settled_at = now() where log_id = s; assert pg_temp.one(c) ->> 'iDid' = 'rowing', 'then it counts';
  update public.training_logs set archived_at = now() where id = s;
  -- Somebody far away: the day is the one of the session, on its own clock.
  s := pg_temp.session(d, 'rowing', c, 30, null, '{"timezone":"Pacific/Auckland"}'); assert pg_temp.one(c) ->> 'iDid' = 'rowing', 'on the other side of the world';
  update public.training_logs set archived_at = now() where id = s;

  -- Four days later: nobody new enters, and the late one still can.
  perform pg_temp.back(c, interval '4 days');
  s := pg_temp.session(d, 'hiking', null, 20, now() - interval '1 minute');
  r := public.titan_meme_seance_done_v1(c, s);
  assert r #>> '{0,iDid}' = 'hiking' and r #> '{0,linked}' = 'true' and (r #>> '{0,done}')::int = 1, 'late, chosen by hand, twenty minutes: it counts the same: ' || r::text;
  r := public.titan_meme_seance_done_v1(c, pg_temp.session(d, 'yoga', null, 20, now() - interval '1 minute'));
  assert r #>> '{0,iDid}' = 'yoga' and (select count(*) from private.titan_common_results where challenge_id = c) = 1, 'choosing again replaces';
  perform pg_temp.as_user(a); assert (pg_temp.one(c) ->> 'done')::int = 1 and pg_temp.one(c)::text ~ 'yoga', 'the sender sees it done, without a word on the day';
  -- Eleven days after the sending it is over; a session done then does not count.
  delete from private.titan_common_results where challenge_id = c; perform pg_temp.back(c, interval '7 days');
  perform pg_temp.session(d, 'yoga', c);
  assert (pg_temp.one(c) ->> 'done')::int = 0, 'a week after the end, it stays as it was';
  perform pg_temp.as_user(d); assert pg_temp.err(format('select public.titan_meme_seance_done_v1(%L, %L)', c, s)) = 'DEFI_CLOSED', 'and nothing more is added';
  perform pg_temp.back(c, interval '7 days'); assert pg_temp.list() = '[]', 'two weeks after the end, no screen shows it';
end $$;
do $$
declare a uuid := pg_temp.player('Tard'); b uuid := pg_temp.player('Invitée'); c uuid;
begin
  perform pg_temp.friends(a, b), pg_temp.as_user(a), pg_temp.sends(array[b]); c := pg_temp.newest(a); perform pg_temp.back(c, interval '73 hours');
  perform pg_temp.as_user(b); assert pg_temp.list() = '[]' and pg_temp.bell() -> 'shapes' = '[]' and pg_temp.does(b, c, 'join') = 'CHALLENGE_TRANSITION_INVALID', 'an invitation never answered goes away by itself';
end $$;

-- 5. The limits, held by the server: the shape, the people, five at once, ten an hour.
do $$
declare a uuid := pg_temp.player('Borne'); f uuid[] := '{}'; u uuid; inconnu uuid := pg_temp.player('Inconnu'); q jsonb; i integer; n integer;
begin
  for i in 1..11 loop u := pg_temp.player('Ami' || i); perform pg_temp.friends(a, u); f := f || u; end loop;
  perform pg_temp.as_user(a);
  delete from private.titan_rate_events;
  foreach q in array array['{"min":9,"times":0,"seconds":0}', '{"min":181,"times":0,"seconds":0}', '{"min":45,"times":21,"seconds":60}', '{"min":45,"times":-1,"seconds":60}', '{"min":45,"times":5,"seconds":29}', '{"min":45,"times":5,"seconds":300}'] loop
    delete from private.titan_rate_events; assert pg_temp.err(format('select public.titan_meme_seance_create_v1(%L)', q || jsonb_build_object('friends', array[f[1]]))) = 'DEFI_INVALID', 'refused: ' || q::text; end loop;
  foreach q in array array['null', '[]', '{}', '{"min":45}', '{"min":"x","times":5,"seconds":240}', '{"min":45.5,"times":0,"seconds":0}', '{"min":45,"times":0,"seconds":0}', '{"min":45,"times":0,"seconds":0,"friends":"moi"}', '{"min":45,"times":0,"seconds":0,"friends":["x"]}', '{"min":45,"times":0,"seconds":0,"friends":[]}']::jsonb[] loop
    delete from private.titan_rate_events; assert pg_temp.err(format('select public.titan_meme_seance_create_v1(%L)', q)) = 'DEFI_INVALID', 'refused: ' || q::text; end loop;
  delete from private.titan_rate_events;
  -- One refusal for every reason: it says nothing about a person.
  assert pg_temp.sends(array[a]) = 'DEFI_INVALID' and pg_temp.sends(array[inconnu]) = 'DEFI_INVALID' and pg_temp.sends(array[gen_random_uuid()]) = 'DEFI_INVALID' and pg_temp.sends(array[f[1], inconnu]) = 'DEFI_INVALID', 'friends only';
  assert pg_temp.sends(f) = 'DEFI_INVALID' and pg_temp.sends(f[1:10] || f[1:10]) = 'ok', 'ten people, each once';
  assert (select count(*) from public.titan_challenge_members where challenge_id = pg_temp.newest(a)) = 11, 'the sender and ten people';
  for i in 1..4 loop delete from private.titan_rate_events; assert pg_temp.sends(array[f[i]], 20, 3, 60) = 'ok', 'five at once: ' || i; end loop;
  assert pg_temp.sends(array[f[9]]) = 'DEFI_LIMIT', 'not six';
  perform pg_temp.does(a, pg_temp.newest(a), 'leave'); assert pg_temp.sends(array[f[9]]) = 'DEFI_LIMIT', 'leaving one''s own does not give a place back';
  select count(*) into n from public.titan_challenges where creator_id = a;
  delete from private.titan_rate_events; insert into private.titan_rate_events(user_id, bucket) select a, 'shape_create' from generate_series(1, 10);
  assert pg_temp.sends(array[f[1]]) = 'RATE_LIMITED' and n = (select count(*) from public.titan_challenges where creator_id = a), 'ten an hour';
  -- The friends' challenges keep their own places, and neither list shows the other.
  delete from private.titan_rate_events;
  assert jsonb_array_length(public.titan_defi_create_v1(jsonb_build_object('format', 'jours', 'weeks', 1, 'days', 2, 'friends', jsonb_build_array(f[1])))) = 1 and jsonb_array_length(pg_temp.list()) = 4, 'two lists';
  assert (public.titan_social_overview() -> 'challenges')::text !~ 'La même séance' and pg_temp.err(format('select public.titan_defi_result_v1(%L, %L)', (select id from public.titan_challenges where creator_id = a and kind = 'shape' limit 1), '{}')) = 'DEFI_NOT_FOUND', 'nor the older ones';
  -- What the table itself refuses.
  assert pg_temp.err(format('update private.titan_shared_shapes set seconds = 400 where challenge_id = (select id from public.titan_challenges where creator_id = %L and kind = ''shape'' and exists (select 1 from private.titan_shared_shapes s where s.challenge_id = id and s.minutes = 45))', a)) ~ 'violates check', 'ten easy minutes at least';
end $$;

-- 6. Suspended, blocked, unfriended, resting, hidden by the moderation.
do $$
declare a uuid := pg_temp.player('Hôte'); b uuid := pg_temp.player('Bloquée'); d uuid := pg_temp.player('Deux'); e uuid := pg_temp.player('Troisième'); m uuid := pg_temp.player('Modération'); c uuid; g uuid; r jsonb; k uuid;
begin
  foreach k in array array[b, d, e] loop perform pg_temp.friends(a, k); end loop; perform pg_temp.friends(b, d);
  perform pg_temp.as_user(a), pg_temp.sends(array[b, d, e]); c := pg_temp.newest(a);
  foreach k in array array[b, d] loop perform pg_temp.does(k, c, 'join'), pg_temp.session(k, 'running', c); end loop;
  -- Two guests who block each other stay, nameless to each other.
  perform pg_temp.as_user(b); assert pg_temp.one(c)::text ~ 'Deux', 'friends read each other''s name';
  perform public.titan_block_user(d); r := pg_temp.one(c); assert (r ->> 'done')::int = 2 and r::text !~ 'Deux', 'blocked: counted, never named: ' || r::text;
  -- Blocking the sender: out of it, and the sender reads no reason.
  perform public.titan_block_user(a); assert pg_temp.list() = '[]', 'out of the shape of somebody blocked';
  perform pg_temp.as_user(a); r := pg_temp.one(c); assert (r ->> 'total')::int = 2 and r::text !~ 'Bloquée', 'neither counted nor named: ' || r::text;
  -- An invitation from somebody who is no longer a friend, or suspended, is not shown.
  perform pg_temp.as_user(e); assert pg_temp.list() <> '[]', 'the invitation is there';
  perform set_config('request.jwt.claims', '', true); update public.profiles set is_suspended = true where id = a;
  perform pg_temp.as_user(e); assert pg_temp.list() = '[]' and pg_temp.bell() -> 'shapes' = '[]', 'nothing from a suspended account';
  perform pg_temp.as_user(a); assert pg_temp.sends(array[e]) = 'ACCOUNT_SUSPENDED' and pg_temp.err(format('select public.titan_meme_seance_done_v1(%L, %L)', c, c)) = 'ACCOUNT_SUSPENDED' and pg_temp.err('select public.titan_meme_seance_v1()') = 'ok', 'a suspended account reads, and sends nothing';
  perform pg_temp.as_user(d); assert (pg_temp.one(c) ->> 'total')::int = 1, 'nor is it counted';
  perform set_config('request.jwt.claims', '', true); update public.profiles set is_suspended = false where id = a;
  -- In pause: the others read nothing of their days.
  perform pg_temp.as_user(d); g := (public.titan_create_guild('Refuge', '') ->> 'id')::uuid; insert into public.guild_members(guild_id, user_id, role) values (g, e, 'member'); perform public.titan_crew_act_v1('start', '{"work":"four"}'); perform public.titan_crew_act_v1('pause', '{"weeks":1}');
  if private.titan_crew_resting(d) then
    assert (pg_temp.one(c) ->> 'done')::int = 1, 'one''s own session stays readable to oneself';
    perform pg_temp.as_user(a); assert (pg_temp.one(c) ->> 'done')::int = 0 and pg_temp.one(c) -> 'people' = '[]', 'nothing of somebody who rests: ' || pg_temp.one(c)::text;
  else assert false, 'the pause did not start'; end if;
  -- Reported, then hidden: it leaves every screen.
  perform pg_temp.as_user(e); assert pg_temp.err(format('select public.titan_content_report_v1(''challenge'', %L, %L, ''harassment'')', a, c)) = 'ok', 'reported like every challenge';
  perform set_config('request.jwt.claims', '', true); update public.profiles set role = 'admin' where id = m;
  perform pg_temp.as_user(m), public.titan_content_report_resolve_v1((select id from private.titan_content_reports where target_id = c), 'hide');
  foreach k in array array[a, d, e] loop perform pg_temp.as_user(k); assert pg_temp.one(c) is null, 'hidden for everybody'; end loop;
  perform pg_temp.as_user(d); assert pg_temp.err(format('select public.titan_meme_seance_done_v1(%L, %L)', c, c)) = 'DEFI_NOT_FOUND', 'and closed';
end $$;

-- 7. One waiting notice for the phone, whatever the number of sendings.
do $$
declare a uuid := pg_temp.player('Avis'); b uuid := pg_temp.player('Téléphone');
begin
  perform pg_temp.friends(a, b), pg_temp.as_user(b), public.titan_device_v1('ExponentPushToken[f18abcdefghijkl]', 'android');
  perform pg_temp.as_user(a), public.titan_device_v1('ExponentPushToken[f18lkjihgfedcba]', 'ios'), pg_temp.sends(array[b]), pg_temp.sends(array[b], 20, 0, 0);
  assert (select array_agg(kind) from private.titan_notices where user_id = b) = array['invitation'], 'one, never a reminder';
  -- The sender has a phone too: a refusal sends nothing there.
  assert pg_temp.does(b, pg_temp.newest(a), 'decline') = 'ok';
  assert not exists (select 1 from private.titan_notices where user_id = a), 'a refusal is told to nobody';
end $$;

-- 8. The export, the cleaning after thirty days, the erasure of each side.
do $$
declare a uuid := pg_temp.player('Exportée'); b uuid := pg_temp.player('Voisin'); c uuid; old uuid; s uuid; ex jsonb;
begin
  perform pg_temp.friends(a, b), pg_temp.as_user(a), pg_temp.sends(array[b]); c := pg_temp.newest(a); perform pg_temp.does(b, c, 'join');
  s := pg_temp.session(b, 'swimming'); perform public.titan_meme_seance_done_v1(c, s);
  ex := private.titan_export_extras_v1(b);
  assert ex #> '{sharedSessions,0}' @> '{"sent_by_me":false,"minutes":45,"times":5,"seconds":240,"rest":120,"answer":"joined"}' and jsonb_array_length(ex -> 'sharedSessions') = 1 and (ex -> 'sharedSessions')::text !~ 'Exportée', 'one''s own part, without the name of the other: ' || (ex -> 'sharedSessions')::text;
  assert ex #>> '{community,challengeResults,0,log_id}' = s::text and ex ? 'weekCheers' and private.titan_export_extras_v1(a) #> '{sharedSessions,0,sent_by_me}' = 'true', 'and every earlier section is still there';
  perform pg_temp.as_user(a), pg_temp.sends(array[b]); old := pg_temp.newest(a); perform pg_temp.back(old, interval '34 days');
  perform pg_temp.as_user(a), public.titan_defi_create_v1(jsonb_build_object('format', 'jours', 'weeks', 1, 'days', 2, 'friends', jsonb_build_array(b)));
  update public.titan_challenges set starts_at = starts_at - interval '60 days', ends_at = ends_at - interval '60 days' where creator_id = a and kind = 'commun';
  perform set_config('request.jwt.claims', '', true);
  perform private.titan_purge_expired_data_v1();
  assert not exists (select 1 from public.titan_challenges where id = old) and exists (select 1 from public.titan_challenges where id = c) and exists (select 1 from public.titan_challenges where creator_id = a and kind = 'commun') and exists (select 1 from public.training_logs where id = s), 'thirty days after the end the shape goes; the sessions and the other challenges stay';
  delete from auth.users where id = b;
  assert not exists (select 1 from public.titan_challenge_members where user_id = b) and not exists (select 1 from private.titan_common_results where user_id = b), 'the guest leaves no line';
  perform pg_temp.as_user(a); assert pg_temp.one(c) -> 'sent' = '[]' and (pg_temp.one(c) ->> 'total')::int = 1, 'and the sender keeps the shape';
  perform set_config('request.jwt.claims', '', true); delete from auth.users where id = a;
  assert not exists (select 1 from public.titan_challenges where id = c) and not exists (select 1 from private.titan_shared_shapes where challenge_id = c), 'with the sender, all of it';
end $$;
rollback;
