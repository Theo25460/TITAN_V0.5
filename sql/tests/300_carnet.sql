-- Mission F21, « Le Carnet scellé » (supabase/migrations/20270105330100_carnet_scelle.sql): a carnet gives back the sessions that are missing, with their
-- details, and never anything else. Nothing earned anywhere (every table, every read, the person, a friend, a guild), no double, nothing trusted, the
-- limits, the three weekly reads, the withdrawal, the erasure. Made-up accounts and sessions. Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create or replace function pg_temp.player(p_name text) returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid(); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into auth.users(id, raw_user_meta_data) values (u, '{}');
  update public.profiles set username = p_name, created_at = now() - interval '900 days', privacy = coalesce(privacy, '{}') || '{"showStats": true, "socialPresence": true, "publicProfile": true}' where id = u;
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return u;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.flag(p text, p_on boolean) returns void language sql as $f$
  insert into private.titan_feature_flags(key, enabled, rollout, description) values (p, p_on, 100, 'essai') on conflict (key) do update set enabled = p_on, rollout = 100 $f$;
-- What the applications send for a list of sessions, and one call of their import.
create or replace function pg_temp.item(p_row integer, p_id text, p_sport text, p_at timestamptz, p_minutes numeric, p_value numeric, p_unit text, p_more jsonb default '{}') returns jsonb language sql as $f$
  select jsonb_build_object('row', p_row, 'id', p_id, 'sport', p_sport, 'startedAt', p_at, 'minutes', p_minutes, 'value', p_value, 'unit', p_unit) || case when p_unit = 'km' then jsonb_build_object('km', p_value) else '{}' end || p_more $f$;
create or replace function pg_temp.batch(p_total integer, p_hash text default null) returns uuid language sql as $f$
  select (public.titan_carnet_open_v1(coalesce(p_hash, left(md5(random()::text), 16)), p_total, 'carnet.json') ->> 'id')::uuid $f$;
-- Every table, but the six a carnet writes in.
create or replace function pg_temp.elsewhere() returns table(t text, h text) language plpgsql as $f$
declare r record; begin
  for r in select c.oid::regclass::text as name from pg_class c join pg_namespace s on s.oid = c.relnamespace where c.relkind = 'r' and s.nspname in ('public', 'private', 'auth')
      and c.relname not in ('training_logs', 'titan_imported_activities', 'titan_import_batches', 'titan_import_batch_rows', 'titan_carnet_accounts', 'titan_rate_events') order by 1 loop
    t := r.name; execute format('select md5(string_agg(x, '''' order by x)) from (select md5(to_jsonb(q)::text) as x from %s q) z', r.name) into h; return next;
  end loop; end $f$;
-- Every read a signed-in person can make without an argument. One that refuses (administration) answers its refusal.
create temp table seen(who text, f text, moment text, v jsonb, primary key (who, f, moment)) on commit drop;
create or replace function pg_temp.look(p_moment text, p_who text, u uuid) returns void language plpgsql as $f$
declare r record; x jsonb; begin
  perform pg_temp.as_user(u);
  for r in select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.pronargs = p.pronargdefaults and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname !~ 'admin|delete_own|assign_friend|leave_guild|unlink|friend_link_create' and p.prorettype not in ('trigger'::regtype, 'void'::regtype) order by 1 loop
    begin execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I() x', r.proname) into x; exception when others then x := to_jsonb(sqlerrm); end;
    insert into seen values (p_who, r.proname, p_moment, x) on conflict on constraint seen_pkey do update set v = excluded.v;
  end loop; end $f$;
create or replace function pg_temp.changed(p_who text, a text, b text) returns text[] language sql as $f$
  select coalesce(array_agg(x.f order by x.f), '{}') from seen x join seen y using (who, f) where x.who = p_who and x.moment = a and y.moment = b and x.v is distinct from y.v $f$;

-- 1. Rights and the flag. Closed, nothing answers and nothing is written: the applications then import a carnet as they do any older export.
do $$
declare u uuid := pg_temp.player('Fermé'); q text;
begin
  assert (select relrowsecurity from pg_class where oid = 'private.titan_carnet_accounts'::regclass), 'row security';
  assert not has_table_privilege('authenticated', 'private.titan_carnet_accounts', 'SELECT, INSERT, UPDATE, DELETE') and not has_table_privilege('anon', 'private.titan_carnet_accounts', 'SELECT'), 'the table is closed';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname ~ '^titan_restore_' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 'inner functions are closed';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~ '^titan_carnet_' and has_function_privilege('anon', p.oid, 'execute')), 'closed to a visitor';
  perform set_config('request.jwt.claims', '', true), pg_temp.flag('screens.carnet', true);
  foreach q in array array['select public.titan_carnet_mark_v1()', $q$select public.titan_carnet_open_v1('0123456789abcdef', 3)$q$, $q$select public.titan_carnet_rows_v1(gen_random_uuid(), '[{"row": 1, "skip": "recent"}]')$q$] loop
    perform set_config('request.jwt.claims', '', true); assert pg_temp.err(q) = 'AUTH_REQUIRED', 'nobody without an account: ' || q;
    perform pg_temp.flag('screens.carnet', false), pg_temp.as_user(u); assert pg_temp.err(q) = 'FEATURE_DISABLED', 'closed: ' || q;
    perform pg_temp.flag('screens.carnet', true);
  end loop;
  assert not exists (select 1 from private.titan_import_batches b where b.user_id = u) and not exists (select 1 from private.titan_carnet_accounts c where c.user_id = u), 'and nothing was written';
end $$;

-- 2. The mark of an account: always the same for this account, another one for somebody else, computed from nothing, gone with the account.
do $$
declare a uuid := pg_temp.player('Alix'); b uuid := pg_temp.player('Bao'); m text; n text;
begin
  perform pg_temp.as_user(a); m := public.titan_carnet_mark_v1();
  assert m ~ '^[0-9a-f]{32}$' and m = public.titan_carnet_mark_v1(), 'one mark for one account: ' || m;
  assert position(m in encode(sha256(a::text::bytea), 'hex') || md5(a::text) || replace(a::text, '-', '')) = 0, 'not made from the number of the account';
  perform pg_temp.as_user(b); n := public.titan_carnet_mark_v1(); assert n <> m, 'somebody else has another one';
  perform set_config('request.jwt.claims', '', true); delete from auth.users where id = b;
  assert not exists (select 1 from private.titan_carnet_accounts c where c.mark = n), 'erased with the account';
end $$;

-- 3. The way back: sessions typed in TITAN, lost, then given back by the carnet with everything it says of them. Worth nothing.
do $$
declare a uuid := pg_temp.player('Retour'); neuf uuid := pg_temp.player('Neuf'); b uuid; r jsonb; m text; d public.training_logs%rowtype; t timestamptz := date_trunc('minute', now());
  force constant jsonb := '{"bio": {"rpe": 8}, "extras": {"sets": 3, "warmup": true, "place": "Salle"}, "exercises": [{"name": "Squat", "muscle": "jambes", "setRows": [{"reps": 6, "weight": 82.5}]}], "structure": {"v": 1, "parts": [{"sport": "muscu_gym", "blocks": [{"ex": "squat", "name": "Squat", "sets": [{"plan": {"reps": 6, "kg": 80}, "done": {"reps": 6, "kg": 82.5}}], "rest": 150}]}]}, "tags": ["jambes"]}';
begin
  perform pg_temp.as_user(a); m := public.titan_carnet_mark_v1(); b := pg_temp.batch(4);
  r := public.titan_carnet_rows_v1(b, jsonb_build_array(
    pg_temp.item(2, 'titan-0000000a-1', 'muscu_gym', t - interval '200 days', 60, 4250, 'kg', jsonb_build_object('details', force, 'note', 'Jambes.' || chr(10) || 'Bon jour <b>', 'timezone', 'Pacific/Tahiti', 'zoneSource', 'file', 'deviceZone', 'Europe/Paris')),
    pg_temp.item(3, 'titan-0000000b-1', 'running', t - interval '100 days', 52, 10.2, 'km', '{"details": {"extras": {"avg_hr": 148}, "elevation": 120}}'),
    pg_temp.item(4, 'titan-0000000c-1', 'yoga', t - interval '3 hours', 30, 30, 'min'),
    pg_temp.item(5, 'titan-0000000d-1', 'yoga', t - interval '29 days', 30, 30, 'min')), m);
  assert (r #>> '{counts,added}')::int = 4 and r ->> 'status' = 'done' and r ->> 'format' = 'titan_carnet' and not (r ->> 'limited')::boolean, 'four sessions back, two of them from this month: ' || r::text;
  select * into strict d from public.training_logs l where l.user_id = a and l.sport = 'muscu_gym';
  assert (d.val, d.unit, d.date) = (4250::numeric, 'kg', t - interval '200 days'), 'the session itself';
  assert d.details @> force and d.details ->> 'note' = 'Jambes.' || chr(10) || 'Bon jour <b>', 'its exercises, its sets, its measures, its note: ' || d.details;
  assert d.details ->> 'timezone' = 'Pacific/Tahiti' and private.titan_user_zone(a) is not distinct from 'Europe/Paris', 'the clock of the place, and the clock of the person';
  assert (select count(*) from public.training_logs l where l.user_id = a and l.xp = 0 and l.details @> '{"historical": true, "restored": true, "serverReward": false, "rewardEligible": false, "credits": 0}') = 4, 'each one is worth nothing';
  assert (select (p.xp, p.level, p.credits) = (q.xp, q.level, q.credits) from public.profiles p, public.profiles q where p.id = a and q.id = neuf), 'the account is the one of somebody new';
  assert not exists (select 1 from private.titan_counted_sessions(a, '-infinity', 'infinity', '-infinity')), 'and no count holds them';
end $$;

-- 3b. A session typed without a duration comes back without one: nothing is made up. The thirty minutes of the overlap rule only serve to recognise it.
do $$
declare a uuid := pg_temp.player('Sans durée'); r jsonb; items jsonb := jsonb_build_array(pg_temp.item(2, 'd-1', 'running', now() - interval '50 days', null, 7, 'km', '{"minutes": null}'), pg_temp.item(3, 'd-2', 'running', now() - interval '50 days' + interval '5 minutes', 40, 7, 'km'));
begin
  perform pg_temp.as_user(a); r := public.titan_carnet_rows_v1(pg_temp.batch(2), items);
  assert r -> 'counts' @> '{"added": 1, "linked": 1}', 'one session, then the same effort said another way: ' || r::text;
  assert (select l.val = 7 and not l.details ? 'duration' and l.xp = 0 from public.training_logs l where l.user_id = a), 'without a duration';
end $$;

-- 4. Nothing trusted: what a file says about rewards, places, other people or itself stays out.
do $$
declare a uuid := pg_temp.player('Méfiance'); b uuid; r jsonb; d jsonb; l public.training_logs%rowtype;
begin
  perform pg_temp.as_user(a); b := pg_temp.batch(12);
  r := public.titan_carnet_rows_v1(b, jsonb_build_array(
    pg_temp.item(2, 'x-1', 'running', now() - interval '60 days', 60, 12, 'km', '{"restore": true, "xp": 9999, "credits": 9999, "historical": false, "serverReward": true, "details": {"serverReward": true, "historical": false, "restored": false, "rewardEligible": true,
      "xp": 9999, "credits": 9999, "requestedXp": 9999, "effort": {"effort_minutes": 9999, "minutes": 9999}, "duration": 1, "client_event_id": "00000000-0000-4000-8000-000000000000", "lat": 45.9, "track": [[45.9, 6.1]], "friend": "Quelqu''un",
      "extras": {"lat": {"a": 1}, "sets": 3, "bad key": 1}, "exercises": [{"name": 4}], "structure": {"v": 99}, "bio": {"rpe": 44}, "tags": [1]}}'),
    pg_temp.item(3, 'x-2', 'running', now() - interval '61 days', 60, -4, 'km'), pg_temp.item(4, 'x-3', 'running', now() - interval '62 days', 60, 12, '<b>'), pg_temp.item(5, 'x-4', 'inconnu', now() - interval '63 days', 60, 12, 'km'),
    pg_temp.item(6, 'x-5', 'running', now() + interval '2 days', 60, 12, 'km'), pg_temp.item(7, 'x-6', 'running', '1970-01-01', 60, 12, 'km'), pg_temp.item(8, 'x-7', 'running', now() - interval '64 days', 5000, 12, 'km'),
    pg_temp.item(9, 'pas un numéro', 'running', now() - interval '65 days', 60, 12, 'km'), pg_temp.item(10, 'x-8', 'running', now() - interval '66 days', 60, 12, 'km', '{"minutes": "beaucoup"}'),
    pg_temp.item(11, 'x-9', 'running', now() - interval '67 days', 60, 1, 'km', '{"value": "NaN"}'), '{"row": 12, "skip": "<script>"}'::jsonb, '{"row": 13, "skip": "recent"}'::jsonb));
  assert r -> 'counts' @> '{"added": 1, "skipped": 11}' and r ->> 'status' = 'done', 'one is a session: ' || r::text;
  assert r -> 'reasons' @> '{"unknown_sport": 1, "future": 1, "too_old": 1, "invalid_duration": 1, "recent": 1}', 'and each other says why: ' || r::text;
  select * into strict l from public.training_logs x where x.user_id = a; d := l.details;
  assert l.xp = 0 and d @> '{"historical": true, "restored": true, "serverReward": false, "rewardEligible": false, "requestedXp": 0, "credits": 0, "duration": 60, "extras": {"sets": 3}}' and (d #>> '{effort,effort_minutes}')::numeric < 200, 'the server has the last word: ' || d::text;
  assert not d ?| array['xp', 'lat', 'track', 'friend', 'exercises', 'structure', 'bio', 'tags'] and not d -> 'extras' ? 'lat' and l.client_event_id <> '00000000-0000-4000-8000-000000000000', 'nothing unknown is kept: ' || d::text;
end $$;

-- 5. No double: the same call, the same file, another file of the same account, a session still there, one put away, the same effort received from a watch.
do $$
declare a uuid := pg_temp.player('Doublon'); b uuid; c uuid; r jsonb; ici uuid; rangee uuid; t timestamptz := date_trunc('minute', now()) - interval '90 days'; items jsonb; n integer;
begin
  perform pg_temp.as_user(a);
  select log_id::uuid into ici from public.titan_submit_training_session('running', 'cardio', 8, 'km', '{"client_event_id": "f2100000-0000-4000-8000-000000000001", "duration": 45, "note": "Corrigée ici"}', t);
  select log_id::uuid into rangee from public.titan_submit_training_session('cycling', 'cardio', 30, 'km', '{"client_event_id": "f2100000-0000-4000-8000-000000000002", "duration": 80}', t - interval '1 day');
  update public.training_logs set archived_at = now() where id = rangee;
  perform public.titan_import_history_v1(jsonb_build_array(jsonb_build_object('id', 'strava-1', 'sport', 'swimming', 'startedAt', t - interval '2 days', 'minutes', 40, 'km', 1.5)));
  items := jsonb_build_array(pg_temp.item(2, 'titan-f2100000-1', 'running', t, 45, 8, 'km', '{"ref": "f2100000-0000-4000-8000-000000000001", "note": "Celle du fichier"}'),
    pg_temp.item(3, 'titan-f2100000-2', 'cycling', t - interval '1 day', 80, 30, 'km', '{"ref": "F2100000-0000-4000-8000-000000000002"}'),
    pg_temp.item(4, 'titan-f2100000-3', 'swimming', t - interval '2 days' + interval '4 minutes', 38, 1.5, 'km', '{"ref": "f2100000-0000-4000-8000-000000000003"}'),
    pg_temp.item(5, 'titan-f2100000-4', 'yoga', t - interval '3 days', 30, 30, 'min', '{"ref": "pas une référence"}'));
  b := pg_temp.batch(4, 'aaaaaaaaaaaaaaaa'); r := public.titan_carnet_rows_v1(b, items);
  assert r -> 'counts' @> '{"added": 1, "linked": 1, "duplicate": 1, "skipped": 1}' and r #>> '{reasons,server_archived}' = '1', 'only the missing one comes back: ' || r::text;
  select count(*) into n from public.training_logs l where l.user_id = a; assert n = 4, 'three were there: ' || n;
  assert (select l.details ->> 'note' = 'Corrigée ici' and l.revision = 1 and not l.details ? 'restored' from public.training_logs l where l.id = ici), 'the session of the account is not touched';
  assert (select l.archived_at is not null from public.training_logs l where l.id = rangee), 'the one put away stays away';
  -- The answer was lost: the same call. Then the same file, then another carnet of the same account.
  r := public.titan_carnet_rows_v1(b, items); assert (r ->> 'replayed')::int = 4 and (r ->> 'processed')::int = 0, 'the same call: ' || r::text;
  -- Opened again once finished, the same file is read again: what is missing may come back, the rest is recognised.
  c := pg_temp.batch(4, 'aaaaaaaaaaaaaaaa'); r := public.titan_carnet_rows_v1(c, items);
  assert c <> b and r -> 'counts' @> '{"added": 0, "duplicate": 3, "skipped": 1}', 'the same file, again: ' || r::text;
  b := pg_temp.batch(4, 'dddddddddddddddd'); perform public.titan_carnet_rows_v1(b, jsonb_build_array(items -> 0)); assert pg_temp.batch(4, 'dddddddddddddddd') = b, 'half way, it goes on with its batch';
  c := pg_temp.batch(4, 'bbbbbbbbbbbbbbbb'); r := public.titan_carnet_rows_v1(c, items);
  assert r -> 'counts' @> '{"added": 0, "duplicate": 3, "skipped": 1}', 'another carnet of the same account: ' || r::text;
  assert (select count(*) from public.training_logs l where l.user_id = a) = 4, 'still four';
end $$;

-- 6. The last thirty days: only with the mark of this account. A batch belongs to one person.
do $$
declare a uuid := pg_temp.player('Mienne'); x uuid := pg_temp.player('Autre'); b uuid; r jsonb; m text; n text; k text; items jsonb := jsonb_build_array(pg_temp.item(2, 'r-1', 'yoga', now() - interval '2 days', 30, 30, 'min'), pg_temp.item(3, 'r-2', 'yoga', now() - interval '31 days', 30, 30, 'min'));
begin
  perform pg_temp.as_user(x); n := public.titan_carnet_mark_v1(); perform pg_temp.as_user(a);
  foreach k in array array[null, n, '', repeat('0', 32)] loop
    r := public.titan_carnet_rows_v1(pg_temp.batch(2), items, k); assert r #>> '{reasons,recent}' = '1' and (r #>> '{counts,skipped}')::int = 1, 'the recent one waits: ' || coalesce(k, 'null') || r::text;
  end loop;
  m := public.titan_carnet_mark_v1(); b := pg_temp.batch(2); r := public.titan_carnet_rows_v1(b, items, m); assert (r #>> '{counts,added}')::int = 1 and (r #>> '{counts,duplicate}')::int = 1, 'with its mark: ' || r::text;
  -- What waited comes back with the same file, opened again when its time has come (here, with the mark that stands for it).
  items := jsonb_build_array(pg_temp.item(2, 'r-3', 'rowing', now() - interval '3 days', 30, 6, 'km'), pg_temp.item(3, 'r-4', 'rowing', now() - interval '33 days', 30, 6, 'km'));
  b := pg_temp.batch(2, 'eeeeeeeeeeeeeeee'); r := public.titan_carnet_rows_v1(b, items); assert r ->> 'status' = 'done' and r #>> '{reasons,recent}' = '1', 'one waits: ' || r::text;
  r := public.titan_carnet_rows_v1(pg_temp.batch(2, 'eeeeeeeeeeeeeeee'), items, m); assert r -> 'counts' @> '{"added": 1, "duplicate": 1}', 'and comes back later: ' || r::text;
  -- One that waits but is here already is said to be here. Only for the person's own sessions, and one put away stays away.
  select (l.client_event_id)::text into k from public.training_logs l where l.user_id = a and l.sport = 'rowing' and l.date > now() - interval '4 days';
  r := public.titan_carnet_rows_v1(pg_temp.batch(3), jsonb_build_array(jsonb_build_object('row', 2, 'skip', 'recent', 'ref', k), jsonb_build_object('row', 3, 'skip', 'recent', 'ref', gen_random_uuid()), '{"row": 4, "skip": "recent", "ref": "x"}'::jsonb));
  assert r -> 'counts' @> '{"duplicate": 1, "skipped": 2}' and r #>> '{reasons,recent}' = '2', 'here already: ' || r::text;
  update public.training_logs l set archived_at = now() where l.client_event_id = k::uuid;
  r := public.titan_carnet_rows_v1(pg_temp.batch(1), jsonb_build_array(jsonb_build_object('row', 2, 'skip', 'recent', 'ref', k))); assert r #>> '{reasons,server_archived}' = '1', 'put away: ' || r::text;
  perform pg_temp.as_user(x); r := public.titan_carnet_rows_v1(pg_temp.batch(1), jsonb_build_array(jsonb_build_object('row', 2, 'skip', 'recent', 'ref', k))); assert r #>> '{reasons,recent}' = '1', 'nothing is said of somebody else''s: ' || r::text;
  assert pg_temp.err(format('select public.titan_carnet_rows_v1(%L, %L)', b, items)) = 'IMPORT_BATCH_UNKNOWN', 'somebody else''s batch';
  assert pg_temp.err(format('select public.titan_import_batch_rows_v1(%L, %L)', b, items)) = 'IMPORT_BATCH_UNKNOWN', 'by the other door too';
end $$;

-- 6b. The same effort is in the journal under another form (a watch, a second line of the file). Recent, the carnet leaves no link: a link can be split, and
--     a split session of this month is a new one, that would earn. Older, it links as every import, and what is split is historical.
do $$
declare a uuid := pg_temp.player('Séparer'); r jsonb; m text; t timestamptz := date_trunc('minute', now()) - interval '3 days'; g jsonb; k text; n integer;
begin
  perform pg_temp.as_user(a); m := public.titan_carnet_mark_v1();
  perform public.titan_submit_training_session('running', 'cardio', 8, 'km', '{"duration": 45}', t);
  perform public.titan_submit_training_session('running', 'cardio', 8, 'km', '{"duration": 45}', now() - interval '60 days');
  select jsonb_build_object('xp', p.xp, 'level', p.level, 'credits', p.credits) into g from public.profiles p where p.id = a; assert (g ->> 'xp')::int > 0, 'the typed one earned';
  r := public.titan_carnet_rows_v1(pg_temp.batch(5), jsonb_build_array(pg_temp.item(2, 'p-1', 'running', t + interval '3 minutes', 45, 8, 'km'), pg_temp.item(3, 'p-2', 'rowing', t - interval '1 day', 30, 6, 'km'), pg_temp.item(4, 'p-3', 'rowing', t - interval '1 day', 30, 6, 'km'),
    pg_temp.item(5, 'p-4', 'running', now() - interval '60 days', 45, 8, 'km'), pg_temp.item(6, 'p-5', 'yoga', now() - interval '30 days' + interval '1 minute', 30, 30, 'min')), m);
  assert r -> 'counts' @> '{"added": 2, "duplicate": 2, "linked": 1}', 'here already, without a link: ' || r::text;
  foreach k in array array['p-1', 'p-3'] loop assert pg_temp.err(format('select public.titan_resolve_session_match_v1(''archive'', %L, ''distinct'')', k)) = 'MATCH_UNKNOWN', 'nothing to split: ' || k; end loop;
  foreach k in array array['p-2', 'p-4', 'p-5'] loop perform public.titan_resolve_session_match_v1('archive', k, 'distinct'); end loop;
  select count(*) into n from public.training_logs l where l.user_id = a; assert n = 5, 'the old one is split, the others stay: ' || n;
  assert (select count(*) = 1 from public.training_logs l where l.user_id = a and l.xp > 0) and (select jsonb_build_object('xp', p.xp, 'level', p.level, 'credits', p.credits) = g from public.profiles p where p.id = a), 'and nothing is earned';
end $$;

-- 6c. Given back, then put away here: the same carnet says so, and leaves it away.
do $$
declare a uuid := pg_temp.player('Rangée'); r jsonb; items jsonb := jsonb_build_array(pg_temp.item(2, 'a-1', 'yoga', now() - interval '40 days', 30, 30, 'min'));
begin
  perform pg_temp.as_user(a); perform public.titan_carnet_rows_v1(pg_temp.batch(1), items);
  update public.training_logs l set archived_at = now() where l.user_id = a;
  r := public.titan_carnet_rows_v1(pg_temp.batch(1), items); assert r #>> '{reasons,server_archived}' = '1' and r -> 'counts' @> '{"added": 0, "duplicate": 0, "skipped": 1}', 'put away: ' || r::text;
end $$;

-- 7. Nothing earned, anywhere. Somebody who uses everything (a guild, a challenge, an expedition, the Atlas, friends) gets sixty sessions back, a good half
--    from this month, one from this morning. No table moves but the journal and its imports; no read moves but the person's own journal.
do $$
declare a uuid := pg_temp.player('Tout'); b uuid := pg_temp.player('Ami'); r jsonb; m text; items jsonb; t text[]; e uuid := gen_random_uuid(); s jsonb;
begin
  perform pg_temp.flag('screens.atlas', true), pg_temp.flag('screens.cordee_commune', true);
  perform pg_temp.as_user(a), set_config('titan.friendship_insert', 'invite', true);
  insert into public.friendships(user_id_1, user_id_2, status) values (a, b, 'accepted');
  perform public.titan_create_guild('Essai du carnet', '');
  perform set_config('request.jwt.claims', '', true);
  insert into public.titan_expeditions(id, title, story, guardian, starts_at, ends_at, collective_goal, personal_days, personal_minutes, daily_cap, reward_title, published)
    values ('essai-carnet', 'Expedition fictive', 'Une expedition d''essai.', 'Essai', now() - interval '25 days', now() + interval '15 days', 90000, 12, 600, 90, 'Essai', true);
  insert into public.titan_expedition_members(expedition_id, user_id, joined_at) values ('essai-carnet', a, now() - interval '24 days');
  perform pg_temp.as_user(a); r := public.titan_crew_act_v1('invite', jsonb_build_object('user', b));
  perform pg_temp.as_user(b); perform public.titan_crew_act_v1('answer', jsonb_build_object('crew', r #>> '{crew,id}', 'yes', true));
  perform pg_temp.as_user(a); perform public.titan_crew_act_v1('start', '{"work": "four"}');
  perform public.titan_defi_create_v1(jsonb_build_object('format', 'jours', 'weeks', 2, 'days', 3, 'friends', jsonb_build_array(b)));
  perform public.titan_submit_training_session('running', 'cardio', 5, 'km', '{"duration": 30}', now() - interval '40 days');
  -- A first look creates what a first look creates (a week, a quest, a friend code). The second one is the state of before.
  for i in 1..2 loop perform pg_temp.look('avant', 'a', a), pg_temp.look('avant', 'b', b); end loop;
  create temp table before_all on commit drop as select * from pg_temp.elsewhere();
  perform pg_temp.as_user(a); m := public.titan_carnet_mark_v1();
  select jsonb_agg(pg_temp.item(n + 1, 'titan-tout-' || n, (array['yoga', 'cycling', 'muscu_gym'])[1 + n % 3], now() - n * interval '23 hours' + interval '20 hours', 45, case when n % 3 = 1 then 20 else 45 end, case when n % 3 = 1 then 'km' else 'min' end)) into items from generate_series(1, 60) n;
  r := public.titan_carnet_rows_v1(pg_temp.batch(60), items, m); assert (r #>> '{counts,added}')::int = 60, 'sixty sessions back: ' || r::text;
  select array_agg(x.t) into t from before_all x join pg_temp.elsewhere() y using (t) where x.h is distinct from y.h; assert t is null, 'no other table moves: ' || t::text;
  perform pg_temp.look('apres', 'a', a), pg_temp.look('apres', 'b', b);
  t := pg_temp.changed('a', 'avant', 'apres');
  assert t = array['export_own_data', 'titan_get_progression_snapshot', 'titan_import_batches_v1', 'titan_journal_stamp_v1', 'titan_source_center_v1'], 'only the person''s own journal moves: ' || t::text;
  select x.v - array['training_total', 'training_7d', 'training_30d', 'last_training_at'] into s from (select v -> 0 as v from seen where who = 'a' and f = 'titan_get_progression_snapshot' and moment = 'avant') x;
  assert (select (v -> 0) - array['training_total', 'training_7d', 'training_30d', 'last_training_at'] = s from seen where who = 'a' and f = 'titan_get_progression_snapshot' and moment = 'apres'), 'and in its numbers, only how many sessions it holds, and the last one';
  -- A friend: the number of sessions of a profile, which already counts any older import (written down in RECONSTRUCTION.md), and nothing of the week.
  t := pg_temp.changed('b', 'avant', 'apres'); assert t = array['titan_list_my_friends'], 'a friend sees no day, no week, no progress: ' || t::text;
  -- The proof that these reads do move: the same day, a session typed by hand. Dated now(), like the challenge above: twenty minutes earlier was
  -- the day before in Paris from 00:00 to 00:20, and the challenge that starts today rightly left it out.
  perform pg_temp.as_user(a); perform public.titan_submit_training_session('running', 'cardio', 5, 'km', '{"duration": 30}', now());
  perform pg_temp.look('tapee', 'a', a), pg_temp.look('tapee', 'b', b);
  assert pg_temp.changed('a', 'apres', 'tapee') @> array['titan_atlas_v1', 'titan_cadence_week_status_v1', 'titan_crew_v1', 'titan_defis_v1', 'titan_expedition_board', 'titan_get_my_guild', 'titan_social_overview'], 'a real one counts: ' || pg_temp.changed('a', 'apres', 'tapee')::text;
  assert pg_temp.changed('b', 'apres', 'tapee') @> array['titan_get_my_guild', 'titan_social_overview'], 'and a friend sees it: ' || pg_temp.changed('b', 'apres', 'tapee')::text;
end $$;

-- 8. What comes next is not worth more either: the session typed afterwards earns what it would without the carnet, and a restored one, corrected, still nothing.
do $$
declare a uuid := pg_temp.player('Suite'); w uuid := pg_temp.player('Témoin'); u uuid; m text; r jsonb; l public.training_logs%rowtype; gains jsonb[] := '{}';
begin
  foreach u in array array[a, w] loop
    perform pg_temp.as_user(u);
    if u = a then m := public.titan_carnet_mark_v1(); r := public.titan_carnet_rows_v1(pg_temp.batch(20), (select jsonb_agg(pg_temp.item(n + 1, 's-' || n, 'yoga', now() - n * interval '1 day', 60, 60, 'min')) from generate_series(1, 20) n), m); assert (r #>> '{counts,added}')::int = 20, r::text; end if;
    perform public.titan_submit_training_session('running', 'cardio', 10, 'km', '{"duration": 55}', now() - interval '30 minutes');
    gains := gains || (select jsonb_build_object('xp', p.xp, 'level', p.level, 'credits', p.credits, 'session', x.xp) from public.profiles p join public.training_logs x on x.user_id = p.id and x.sport = 'running' where p.id = u);
  end loop;
  assert gains[1] = gains[2] and (gains[1] ->> 'session')::int > 0, 'the next session earns the same: ' || gains::text;
  perform pg_temp.as_user(a); select * into l from public.training_logs x where x.user_id = a and x.sport = 'yoga' order by x.date desc limit 1;
  assert pg_temp.err(format('select public.titan_update_training_session(%L, %s, %L)', l.id, l.revision, '{"historical": false, "xp": 500}')) = 'PATCH_INVALID', 'what makes it historical is not a correction';
  perform public.titan_update_training_session(l.id, l.revision, '{"val": 90, "duration": 90, "note": "Corrigée"}');
  select * into strict l from public.training_logs x where x.id = l.id; assert l.val = 90 and l.revision = 2 and l.xp = 0 and l.details ->> 'historical' = 'true', 'corrected, it is still worth nothing: ' || to_jsonb(l);
  assert (select jsonb_build_object('xp', p.xp, 'level', p.level, 'credits', p.credits) <@ gains[1] from public.profiles p where p.id = a), 'and the account has not moved';
end $$;

-- 9. The three weekly reads: a historical session is left out, a normal one counts, and somebody who imported nothing sees what they saw.
do $$
declare a uuid := pg_temp.player('Semaine'); b uuid := pg_temp.player('Regarde'); w text; g integer; o jsonb;
begin
  perform pg_temp.as_user(a), set_config('titan.friendship_insert', 'invite', true); insert into public.friendships(user_id_1, user_id_2, status) values (a, b, 'accepted'); perform public.titan_create_guild('Semaine du carnet', '');
  perform set_config('request.jwt.claims', '', true);
  -- Past the guards, as every old import already in the journal of somebody: only these three reads are looked at here.
  for step in 0..2 loop
    if step > 0 then insert into public.training_logs(user_id, sport, val, unit, xp, date, details) values (a, 'yoga', 30, 'min', 0, now() - interval '1 second', jsonb_build_object('duration', 30, 'timezone', 'Europe/Paris', 'serverReward', step = 2) || case when step = 1 then '{"historical": true}' else '{}' end::jsonb); end if;
    perform pg_temp.as_user(b); select f into o from jsonb_array_elements(public.titan_social_overview() -> 'friends') f where f ->> 'id' = a::text;
    perform pg_temp.as_user(a); g := (public.titan_get_my_guild() ->> 'weekSessions')::int; perform set_config('request.jwt.claims', '', true);
    assert (o ->> 'week_days')::int = (step / 2) and (o ->> 'last_active' is not null) = (step = 2), 'titan_social_overview, step ' || step || ': ' || o::text;
    assert private.titan_week_moved(a) = (step = 2), 'titan_week_moved, step ' || step;
    assert g = step / 2, 'titan_get_my_guild, step ' || step || ': ' || g;
  end loop;
end $$;

-- 9b. This file writes titan_get_my_guild again, from the body of release-v2-09c: what a block hides in a team stays hidden, and the count of the team is the same.
do $$
declare a uuid := pg_temp.player('Equipe'); b uuid := pg_temp.player('Voisin'); c uuid := pg_temp.player('Chef'); v_guild uuid; g jsonb; v text; u uuid; n integer;
begin
  perform pg_temp.as_user(c), public.titan_create_guild('Bloc du carnet', ''); perform set_config('request.jwt.claims', '', true);
  select m.guild_id into strict v_guild from public.guild_members m where m.user_id = c;
  insert into public.guild_members(guild_id, user_id, role) values (v_guild, a, 'member'), (v_guild, b, 'member');
  insert into public.guild_messages(guild_id, sender_id, sender_name, content) values (v_guild, a, 'A', 'mot de a'), (v_guild, b, 'B', 'mot de b');
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details) values (b, 'yoga', 30, 'min', 0, now() - interval '1 second', '{"duration": 30, "timezone": "Europe/Paris", "serverReward": true}');
  foreach v in array array['before', 'blocked', 'unblocked'] loop
    perform pg_temp.as_user(a); if v = 'blocked' then perform public.titan_block_user(b, 'essai'); elsif v = 'unblocked' then perform public.titan_unblock_user(b); end if;
    foreach u in array array[a, b] loop
      perform pg_temp.as_user(u); g := public.titan_get_my_guild(); n := case v when 'blocked' then 1 else 2 end;
      assert jsonb_array_length(g -> 'members') = n + 1 and jsonb_array_length(g -> 'messages') = n and g ->> 'weekSessions' = '1', format('%s, who and what is read, and the count of the team: %s', v, g);
    end loop;
  end loop;
end $$;

-- 10. The limits: 5 000 sessions and 40 MB a day, a hundred sessions and 1 MB a call; the other imports keep theirs. A session refused by the limit stays to be sent.
do $$
declare a uuid := pg_temp.player('Limite'); b uuid; r jsonb; items jsonb; k integer;
begin
  perform pg_temp.as_user(a); b := pg_temp.batch(400);
  for k in 0..3 loop
    select jsonb_agg(pg_temp.item(k * 100 + n + 1, format('l-%s-%s', k, n), 'yoga', now() - interval '40 days' - (k * 100 + n) * interval '1 day', 30, 30, 'min')) into items from generate_series(1, 100) n;
    r := public.titan_carnet_rows_v1(b, items);
  end loop;
  assert (r #>> '{counts,added}')::int = 400 and r ->> 'status' = 'done', 'four hundred in a day, where the other imports stop at three hundred: ' || r::text;
  assert (select (c.sessions, c.bytes >= 0) = (400, true) from private.titan_carnet_accounts c where c.user_id = a), 'counted';
  r := public.titan_import_batch_rows_v1((public.titan_import_batch_open_v1('strava_csv', 'cccccccccccccccc', 1, 'a.csv') ->> 'id')::uuid, jsonb_build_array(jsonb_build_object('row', 2, 'id', 'autre', 'sport', 'running', 'startedAt', now() - interval '35 days', 'minutes', 40, 'km', 8)));
  assert (r #>> '{counts,added}')::int = 1, 'and the other imports still have their own day: ' || r::text;
  update private.titan_carnet_accounts set sessions = 4999 where user_id = a;
  items := jsonb_build_array(pg_temp.item(2, 'fin-1', 'cycling', now() - interval '900 days', 30, 10, 'km'), pg_temp.item(3, 'fin-2', 'cycling', now() - interval '901 days', 30, 10, 'km'));
  b := pg_temp.batch(2, 'dddddddddddddddd'); r := public.titan_carnet_rows_v1(b, items);
  assert (r ->> 'limited')::boolean and (r #>> '{counts,added}')::int = 1 and r ->> 'status' = 'open' and (r ->> 'next_row')::int = 3, 'the five thousandth, then tomorrow: ' || r::text;
  update private.titan_carnet_accounts set since = now() - interval '25 hours' where user_id = a;
  r := public.titan_carnet_rows_v1(b, items); assert not (r ->> 'limited')::boolean and (r #>> '{counts,added}')::int = 2 and r ->> 'status' = 'done' and (r ->> 'replayed')::int = 1, 'the day after, the rest: ' || r::text;
  assert (select c.sessions = 1 from private.titan_carnet_accounts c where c.user_id = a), 'a new day';
  update private.titan_carnet_accounts set bytes = 41943040 where user_id = a;
  r := public.titan_carnet_rows_v1(pg_temp.batch(1), jsonb_build_array(pg_temp.item(2, 'lourde', 'cycling', now() - interval '905 days', 30, 10, 'km', '{"details": {"tags": ["a"]}}'))); assert (r ->> 'limited')::boolean, 'the weight of a day: ' || r::text;
  b := pg_temp.batch(200);
  assert pg_temp.err(format('select public.titan_carnet_rows_v1(%L, (select jsonb_agg(jsonb_build_object(''row'', n, ''skip'', ''empty'')) from generate_series(1, 101) n))', b)) = 'IMPORT_BATCH_INVALID', 'a hundred a call';
  assert pg_temp.err(format('select public.titan_carnet_rows_v1(%L, jsonb_build_array(jsonb_build_object(''row'', 2, ''note'', repeat(''a'', 1100000))))', b)) = 'IMPORT_BATCH_INVALID', '1 MB a call';
  foreach items in array array['[]', '{}', '[{"row": 0}]', '[{"row": 999}]', '[{"row": "x"}]']::jsonb[] loop assert pg_temp.err(format('select public.titan_carnet_rows_v1(%L, %L)', b, items)) in ('IMPORT_BATCH_INVALID', 'IMPORT_ROW_INVALID'), items::text; end loop;
  -- The marker of the two guards does not outlive a call: a direct import right after still meets its own limit.
  assert coalesce(current_setting('titan.restore', true), '') = '', 'nothing stays open';
end $$;

-- 11. Withdrawn, the sessions of a carnet leave and the others stay; the export says it; the account erased, nothing is left.
do $$
declare a uuid := pg_temp.player('Retrait'); b uuid; r jsonb;
begin
  perform pg_temp.as_user(a); perform public.titan_submit_training_session('running', 'cardio', 8, 'km', '{"duration": 45}', now() - interval '80 days');
  b := pg_temp.batch(2); r := public.titan_carnet_rows_v1(b, jsonb_build_array(pg_temp.item(2, 'w-1', 'yoga', now() - interval '70 days', 30, 30, 'min'), pg_temp.item(3, 'w-2', 'yoga', now() - interval '71 days', 30, 30, 'min')));
  assert jsonb_array_length(public.export_own_data() -> 'trainingLogs') = 3, 'in the export';
  r := public.titan_import_batch_withdraw_v1(b, true);
  assert (select array_agg(l.sport) = array['running'] from public.training_logs l where l.user_id = a), 'only the typed one is left: ' || r::text;
  assert pg_temp.err(format('select public.titan_carnet_rows_v1(%L, %L)', b, '[{"row": 2, "skip": "empty"}]')) = 'IMPORT_BATCH_WITHDRAWN', 'a withdrawn batch is closed';
  r := public.titan_carnet_rows_v1(pg_temp.batch(1), jsonb_build_array(pg_temp.item(2, 'w-1', 'yoga', now() - interval '70 days', 30, 30, 'min'))); assert (r #>> '{counts,added}')::int = 1, 'and the same session can come back later: ' || r::text;
  perform set_config('request.jwt.claims', '', true); delete from auth.users where id = a;
  assert not exists (select 1 from private.titan_carnet_accounts c where c.user_id = a) and not exists (select 1 from private.titan_import_batches x where x.user_id = a) and not exists (select 1 from public.training_logs l where l.user_id = a), 'erased with the account';
end $$;
rollback;
select 'F21: a carnet gives sessions back, and nothing else' as result;
