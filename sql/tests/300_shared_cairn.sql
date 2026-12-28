-- Mission F15, the chosen measure and the cairn (supabase/migrations/20270105320100_shared_cairn.sql): the same stone for everybody, a figure that never
-- leaves without the person's choice, two to ten people, departures, blocks, sessions sent twice or late, weeks and time zones, export and erasure.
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
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.today() returns date language sql as $f$ select (now() at time zone 'Europe/Paris')::date $f$;
-- A session of that day, on the clock of the person.
create or replace function pg_temp.session(u uuid, p_day date, p_sport text default 'natation', p_zone text default 'Europe/Paris', p_more jsonb default '{}', p_hour integer default 10) returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); at timestamptz := least((p_day::timestamp + make_interval(hours => p_hour)) at time zone p_zone, now() - interval '1 second'); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, created_at)
  values (v, u, p_sport, 30, 'min', 10, at, jsonb_build_object('serverReward', true, 'timezone', p_zone, 'duration', 30, 'effort', jsonb_build_object('minutes', 30, 'effort_minutes', 30)) || p_more, at);
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return v;
end $f$;
create or replace function pg_temp.flag(k text, open boolean) returns void language sql as $f$
  insert into private.titan_feature_flags(key, enabled, rollout, description) values (k, open, 100, 'QA') on conflict (key) do update set enabled = open, rollout = 100 $f$;
create or replace function pg_temp.choose(u uuid, p_sport text default 'natation', p_measure text default 'nage', p_more jsonb default '{}') returns jsonb language plpgsql as $f$
begin perform pg_temp.as_user(u); return public.titan_cairn_act_v1('choose', jsonb_build_object('sport', p_sport, 'measure', p_measure) || p_more); end $f$;
create or replace function pg_temp.act(u uuid, a text, p jsonb default '{}') returns text language plpgsql as $f$
begin perform pg_temp.as_user(u); perform public.titan_cairn_act_v1(a, p); return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.id(u uuid) returns uuid language sql as $f$ select private.titan_cairn_of(u) $f$;
create or replace function pg_temp.note(u uuid, logs uuid[], word text default 'notee', figure jsonb default null, cairn uuid default null) returns jsonb language plpgsql as $f$
begin perform pg_temp.as_user(u); return public.titan_cairn_note_v1(jsonb_build_object('cairn', coalesce(cairn, pg_temp.id(u)), 'logs', to_jsonb(logs), 'word', word) || case when figure is null then '{}'::jsonb else jsonb_build_object('figure', figure) end); end $f$;
create or replace function pg_temp.view(u uuid) returns jsonb language plpgsql as $f$ begin perform pg_temp.as_user(u); return public.titan_cairn_v1(); end $f$;
create or replace function pg_temp.line(v jsonb, u uuid) returns jsonb language sql as $f$ select m from jsonb_array_elements(v #> '{cairn,people}') m where m ->> 'id' = u::text $f$;
create or replace function pg_temp.group_of(variadic p uuid[]) returns uuid language plpgsql as $f$
declare g uuid; i integer;
begin
  perform pg_temp.as_user(p[1]); perform public.titan_create_guild('Cordée ' || left(p[1]::text, 6), ''); select guild_id into g from public.guild_members where user_id = p[1];
  perform pg_temp.as_user(null); for i in 2..cardinality(p) loop insert into public.guild_members(guild_id, user_id, role) values (g, p[i], 'member'); end loop;
  return g;
end $f$;

-- 1. Closed: tables, inner functions, visitors, and everybody while the flag is closed.
do $$
declare u uuid := pg_temp.player('Fermé'); t text;
begin
  foreach t in array array['titan_cairns', 'titan_cairn_members', 'titan_cairn_stones', 'titan_cairn_shares'] loop
    assert (select relrowsecurity from pg_class where oid = ('private.' || t)::regclass), 'row security: ' || t;
    assert not exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r where has_table_privilege(r, 'private.' || t, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')), 'closed: ' || t;
  end loop;
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname ~ '^titan_(cairn_|export_extras_)' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 'inner functions are closed';
  assert not exists (select 1 from unnest(array['public.titan_cairn_v1()', 'public.titan_cairn_act_v1(text, jsonb)', 'public.titan_cairn_note_v1(jsonb)']) f where has_function_privilege('anon', f, 'execute')), 'closed to a visitor';
  assert (select array_agg(distinct pg_temp.err(q)) from unnest(array['select public.titan_cairn_v1()', 'select public.titan_cairn_act_v1(''leave'')', 'select public.titan_cairn_note_v1(''{}'')']) q) = array['AUTH_REQUIRED'], 'nobody without an account';
  perform pg_temp.as_user(u);
  assert (select array_agg(distinct pg_temp.err(q)) from unnest(array['select public.titan_cairn_v1()', 'select public.titan_cairn_act_v1(''leave'')', 'select public.titan_cairn_note_v1(''{}'')']) q) = array['FEATURE_DISABLED'], 'no flag, no cairn';
  perform pg_temp.flag('screens.cairn', true);
end $$;

-- 2. Alone: the first choice begins four weeks; a session lays one stone a day, whatever its result, and a second sending changes nothing.
do $$
declare s uuid := pg_temp.player('Seule'); r jsonb; a uuid; b uuid; c uuid; other uuid; d date := pg_temp.today();
begin
  assert pg_temp.view(s) = '{"crew": null, "cairn": null}', 'nothing yet: ' || pg_temp.view(s)::text;
  assert pg_temp.act(s, 'leave') = 'CAIRN_GONE' and pg_temp.act(s, 'show', jsonb_build_object('person', gen_random_uuid())) = 'CAIRN_PERSON_GONE' and pg_temp.act(s, 'hide') = 'ok', 'nothing to leave, nobody to show to';
  assert (select array_agg(distinct pg_temp.act(s, 'choose', x)) from unnest(array['{}', '{"sport":"natation"}', '{"sport":"Nat ation","measure":"nage"}', '{"sport":"natation","measure":"n;"}', '{"sport":"natation","measure":"nage","exercise":"<b>"}', '{"sport":"natation","measure":"nage","cairn":"x"}']::jsonb[]) x) = array['CAIRN_INVALID'], 'a sport and a measure, nothing else';
  assert pg_temp.act(s, 'autre') = 'CAIRN_INVALID', 'an action of the list';
  r := pg_temp.choose(s);
  assert (r #>> '{cairn,alone}')::boolean and (r #>> '{cairn,startsOn}')::date = d and (r #>> '{cairn,endsOn}')::date = d + 27 and (r #>> '{cairn,stones}')::int = 0 and r #> '{cairn,mine,word}' = 'null', 'four weeks from today: ' || r::text;
  assert (select count(*) from private.titan_cairns where solo_of = s) = 1 and pg_temp.choose(s) = r, 'the same choice twice is one choice'; assert (select count(*) from private.titan_cairns where solo_of = s) = 1, 'the same choice twice is one choice';
  a := pg_temp.session(s, d); b := pg_temp.session(s, d, p_hour => 11); c := pg_temp.session(s, d, 'yoga');
  other := pg_temp.session(pg_temp.player('Autrui'), d);
  r := pg_temp.note(s, array[a, b, c, other, gen_random_uuid()], 'notee');
  assert (r #>> '{cairn,stones}')::int = 1 and r #> '{cairn,mine,days}' = jsonb_build_array(d), 'one stone a day, for this sport and this person only: ' || r::text;
  assert pg_temp.note(s, array[a, b], 'notee') = r, 'sent twice, the same answer';
  -- The three words lay the same stone; an incomplete history changes no word.
  assert pg_temp.note(s, array[a], 'egalee') #>> '{cairn,mine,word}' = 'egalee' and pg_temp.note(s, array[a], 'amelioree') #>> '{cairn,mine,word}' = 'amelioree' and pg_temp.note(s, '{}', null) #>> '{cairn,mine,word}' = 'amelioree', 'the word of the application, kept without one';
  assert (pg_temp.view(s) #>> '{cairn,stones}')::int = 1, 'an improved measure lays no second stone';
  assert (select array_agg(distinct pg_temp.err(format('select pg_temp.note(%L, array[%L]::uuid[], %L)', s, a, w))) from unnest(array['moins bien', 'derniere', '']) w) = array['CAIRN_INVALID'], 'three words, no other';
  assert pg_temp.err(format('select pg_temp.note(%L, (select array_agg(gen_random_uuid()) from generate_series(1, 29)))', s)) = 'CAIRN_INVALID', 'twenty-eight at most';
  -- Alone, there is nobody to show a figure to: sent anyway, it is not kept.
  r := pg_temp.note(s, array[a], 'notee', jsonb_build_object('log', a, 'v', 2.36));
  assert coalesce(r #> '{cairn,mine,figure}', 'null') = 'null' and not exists (select 1 from private.titan_cairn_members where user_id = s and (figure is not null or figure_log is not null or figure_text is not null)), 'no figure without a reader';
  -- A session taken back or removed later leaves its stone.
  perform pg_temp.as_user(null); update public.training_logs set archived_at = now() where id = a; delete from public.training_logs where id = a;
  assert (pg_temp.view(s) #>> '{cairn,stones}')::int = 1, 'no stone falls';
  -- Only confirmed sessions: held back, imported from the past, or removed ones lay nothing.
  delete from private.titan_cairn_stones where user_id = s; perform pg_temp.as_user(null); update public.training_logs set archived_at = now() where id = b;
  r := pg_temp.note(s, array[b, pg_temp.session(s, d, p_more => '{"serverReward": false}'), pg_temp.session(s, d, p_more => '{"historical": "true"}')], 'amelioree');
  assert (r #>> '{cairn,stones}')::int = (select kept_stones from private.titan_cairns where solo_of = s) and r #> '{cairn,mine,word}' = 'null', 'confirmed sessions only, and no word without a stone: ' || r::text;
end $$;

-- 3. A swimmer and a climber: each reads a word of the other. The figure is not in the base, then not in the answer, until the person shows it to that person.
do $$
declare n uuid := pg_temp.player('Nageuse'); g uuid := pg_temp.player('Grimpeur'); z uuid := pg_temp.player('Zoé'); crew uuid; r jsonb; a uuid; b uuid; d date := pg_temp.today(); before jsonb;
begin
  crew := pg_temp.group_of(n, g, z);
  assert pg_temp.view(n) -> 'crew' = 'null', 'groups closed: everybody is alone'; perform pg_temp.flag('screens.cordee_commune', true);
  r := pg_temp.choose(n); assert not (r #>> '{cairn,alone}')::boolean and r #>> '{crew,id}' = crew::text, 'the cairn of the group: ' || r::text;
  r := pg_temp.choose(g, 'escalade', 'cotation'); perform pg_temp.choose(z, 'yoga', 'seance');
  assert (select count(*) from private.titan_cairns where crew_id = crew) = 1 and pg_temp.id(n) = pg_temp.id(g), 'one cairn for the group, whoever begins';
  assert pg_temp.line(r, n) ->> 'measure' = 'nage' and pg_temp.line(r, n) -> 'word' = 'null' and not pg_temp.line(r, n) ? 'figure', 'a measure, no word yet: ' || r::text;
  a := pg_temp.session(n, d); b := pg_temp.session(g, d, 'escalade');
  -- 3a. Sent before any choice: refused silently, nowhere in the base.
  perform pg_temp.note(n, array[a], 'amelioree', jsonb_build_object('log', a, 'v', 98.7654)); r := pg_temp.note(g, array[b], 'notee', jsonb_build_object('log', b, 'v', 14.5, 'text', '6b'));
  assert not exists (select 1 from private.titan_cairn_members m where m.cairn_id = pg_temp.id(n) and (m.figure is not null or m.figure_text is not null or m.figure_log is not null)), 'no figure in the base without a choice';
  assert (r #>> '{cairn,stones}')::int = 2 and pg_temp.line(r, n) ->> 'word' = 'amelioree' and pg_temp.line(r, z) -> 'word' = 'null', 'two stones, two sports: ' || r::text;
  assert r::text !~ '98\.7|14\.5|"6b"|figure": \{', 'no figure in the answer: ' || r::text;
  -- 3b. Shown to one person: that one reads it, the third does not, and does not know.
  before := pg_temp.view(z); assert pg_temp.act(n, 'show', jsonb_build_object('person', g)) = 'ok', 'shown';
  assert not pg_temp.line(pg_temp.view(g), n) ? 'figure', 'nothing before the application sends it';
  perform pg_temp.note(n, '{}', null, jsonb_build_object('log', a, 'v', 98.7654));
  assert pg_temp.line(pg_temp.view(g), n) -> 'figure' = '{"v": 98.7654}', 'read by the chosen person: ' || pg_temp.view(g)::text;
  assert pg_temp.view(z) = before and pg_temp.view(z)::text not like '%98.7%', 'the third person reads exactly what they read before';
  assert pg_temp.view(g) #> '{cairn,mine,shows}' = '[]' and pg_temp.line(pg_temp.view(n), g) ? 'word' and not pg_temp.line(pg_temp.view(n), g) ? 'figure', 'showing asks nothing in return';
  assert pg_temp.view(n) #> '{cairn,mine,figure}' = jsonb_build_object('log', a, 'v', 98.7654) and pg_temp.view(n) #> '{cairn,mine,shows}' = jsonb_build_array(g), 'the person sees what they show, and to whom';
  assert not exists (select 1 from jsonb_array_elements(pg_temp.view(g) #> '{cairn,people}') m, jsonb_object_keys(m) k where k not in ('id', 'name', 'me', 'sport', 'measure', 'word', 'figure', 'resting')), 'nothing else about anybody: no day, no count, no start, no exercise';
  assert not exists (select 1 from jsonb_object_keys(pg_temp.view(g) -> 'cairn') k where k not in ('id', 'alone', 'startsOn', 'endsOn', 'over', 'stones', 'before', 'mine', 'people')) and pg_temp.view(g) #> '{cairn,before}' = '[]', 'one number: the stones of all';
  -- 3c. Taken back while the cairn stands: gone from the answer and from the base.
  assert pg_temp.act(n, 'hide', jsonb_build_object('person', g)) = 'ok' and not pg_temp.line(pg_temp.view(g), n) ? 'figure', 'taken back';
  assert not exists (select 1 from private.titan_cairn_members where user_id = n and figure is not null), 'and forgotten';
  perform pg_temp.note(n, '{}', null, jsonb_build_object('log', a, 'v', 98.7654)); assert not exists (select 1 from private.titan_cairn_members where user_id = n and figure is not null), 'sent late, after the refusal: not kept';
  -- Two readers, one taken back: the other still reads. Then everybody at once.
  perform pg_temp.act(n, 'show', jsonb_build_object('person', x)) from unnest(array[g, z]) x; perform pg_temp.note(n, '{}', null, jsonb_build_object('log', a, 'v', 98.7654));
  perform pg_temp.act(n, 'hide', jsonb_build_object('person', g)); assert pg_temp.line(pg_temp.view(z), n) ? 'figure' and not pg_temp.line(pg_temp.view(g), n) ? 'figure', 'person by person';
  assert pg_temp.act(n, 'hide') = 'ok' and not pg_temp.line(pg_temp.view(z), n) ? 'figure' and pg_temp.view(n) #> '{cairn,mine,shows}' = '[]', 'everybody at once';
  -- A session removed takes its figure off the screens.
  perform pg_temp.act(n, 'show', jsonb_build_object('person', g)); perform pg_temp.note(n, '{}', null, jsonb_build_object('log', a, 'v', 98.7654));
  perform pg_temp.as_user(null); update public.training_logs set archived_at = now() where id = a; assert not pg_temp.line(pg_temp.view(g), n) ? 'figure', 'an archived session shows nothing'; perform pg_temp.as_user(null); update public.training_logs set archived_at = null where id = a;
  -- A figure of somebody else's session, of another sport or out of shape is not kept.
  perform pg_temp.note(n, '{}', null, jsonb_build_object('log', x, 'v', 1)) from unnest(array[b, gen_random_uuid(), pg_temp.session(n, d, 'yoga')]) x; assert pg_temp.line(pg_temp.view(g), n) -> 'figure' = '{"v": 98.7654}', 'one''s own session of this sport';
  assert (select array_agg(distinct pg_temp.err(format('select pg_temp.note(%L, ''{}'', null, %L)', n, f))) from unnest(array[jsonb_build_object('log', a, 'v', -1), jsonb_build_object('log', a, 'v', 1e9), jsonb_build_object('log', a, 'v', 1, 'text', '<script>'), '{"log":"x","v":1}'::jsonb, jsonb_build_object('log', a, 'v', 'NaN')]) f) = array['CAIRN_INVALID'], 'a figure, nothing else';
  perform set_config('titan.n', n::text, true), set_config('titan.g', g::text, true), set_config('titan.z', z::text, true), set_config('titan.crew', crew::text, true), set_config('titan.a', a::text, true);
end $$;

-- 4. No text, no order says who is last: oneself first, then the names, whatever the results.
do $$
declare n uuid := current_setting('titan.n'); g uuid := current_setting('titan.g'); z uuid := current_setting('titan.z'); w text; names text;
begin
  foreach w in array array['notee', 'egalee', 'amelioree'] loop
    update private.titan_cairn_members set word = w where user_id = g; update private.titan_cairn_members set word = case w when 'notee' then 'amelioree' else 'notee' end where user_id = n;
    select string_agg(m ->> 'name', ',' order by i) into names from jsonb_array_elements(pg_temp.view(z) #> '{cairn,people}') with ordinality x(m, i); assert names = 'Zoé,Grimpeur,Nageuse', 'the same order for every result: ' || names;
  end loop;
  select string_agg(m ->> 'name', ',' order by i) into names from jsonb_array_elements(pg_temp.view(n) #> '{cairn,people}') with ordinality x(m, i); assert names = 'Nageuse,Grimpeur,Zoé', 'oneself first: ' || names;
end $$;

-- 5. A rest, a departure, a block, a return: no stone falls, nothing shown survives.
do $$
declare n uuid := current_setting('titan.n'); g uuid := current_setting('titan.g'); z uuid := current_setting('titan.z'); crew uuid := current_setting('titan.crew'); a uuid := current_setting('titan.a'); r jsonb; stones integer; d date := pg_temp.today();
begin
  stones := (pg_temp.view(z) #>> '{cairn,stones}')::int;
  perform pg_temp.as_user(n); perform public.titan_crew_act_v1('start', '{"work":"four"}'); perform pg_temp.as_user(g); perform public.titan_crew_act_v1('pause', '{"weeks":2}');
  assert pg_temp.line(pg_temp.view(n), g) = jsonb_build_object('id', g, 'name', 'Grimpeur', 'me', false, 'sport', 'escalade', 'measure', 'cotation', 'resting', true), 'someone resting: no word: ' || pg_temp.line(pg_temp.view(n), g)::text;
  assert pg_temp.line(pg_temp.view(g), g) ? 'word' and (pg_temp.view(z) #>> '{cairn,stones}')::int = stones, 'they still read theirs, and the cairn does not move';
  perform pg_temp.as_user(g); perform public.titan_crew_act_v1('pause', '{"weeks":0}');
  -- Leaving the cairn.
  perform pg_temp.act(g, 'show', jsonb_build_object('person', n)); perform pg_temp.note(g, '{}', null, jsonb_build_object('log', (select log_id from private.titan_cairn_stones where user_id = g), 'v', 14.5, 'text', '6b'));
  assert pg_temp.line(pg_temp.view(n), g) -> 'figure' = '{"v": 14.5, "text": "6b"}', 'a grade keeps its name';
  assert pg_temp.act(n, 'leave') = 'ok' and pg_temp.view(n) #> '{cairn,mine}' = 'null' and pg_temp.line(pg_temp.view(g), n) is null and (pg_temp.view(g) #>> '{cairn,stones}')::int = stones, 'gone, the stones stay';
  assert not exists (select 1 from private.titan_cairn_shares where n in (user_id, viewer_id)) and not exists (select 1 from private.titan_cairn_members where user_id in (n, g) and figure is not null), 'and what was shown, both ways';
  assert pg_temp.act(n, 'leave') = 'CAIRN_GONE' and pg_temp.err(format('select pg_temp.note(%L, array[%L]::uuid[])', n, a)) = 'CAIRN_GONE' and pg_temp.act(g, 'show', jsonb_build_object('person', n)) = 'CAIRN_PERSON_GONE', 'out is out';
  -- Coming back the same day lays no second stone, with another measure or the same.
  r := pg_temp.choose(n, 'natation', 'allure'); assert r #> '{cairn,mine,word}' = 'null' and (pg_temp.note(n, array[a, pg_temp.session(n, d)], 'notee') #>> '{cairn,stones}')::int = stones, 'back, and not twice';
  -- A block: nobody reads the other, the figures they showed each other are gone, and unblocking brings none back.
  perform pg_temp.act(n, 'show', jsonb_build_object('person', z)); perform pg_temp.note(n, '{}', null, jsonb_build_object('log', a, 'v', 98.7654)); assert pg_temp.line(pg_temp.view(z), n) ? 'figure', 'shown to Zoé';
  perform pg_temp.as_user(z); perform public.titan_block_user(n);
  assert pg_temp.line(pg_temp.view(z), n) is null and pg_temp.line(pg_temp.view(n), z) is null and pg_temp.view(n)::text not like '%' || z || '%', 'a block takes the line away on both sides';
  assert pg_temp.act(n, 'show', jsonb_build_object('person', z)) = 'CAIRN_PERSON_GONE' and not exists (select 1 from private.titan_cairn_members where user_id = n and figure is not null), 'nor shown again, nor kept';
  assert (pg_temp.view(g) #>> '{cairn,stones}')::int = stones, 'the cairn does not move';
  -- Out of the group: out of its cairn, by itself. A new cairn alone begins empty; the group keeps its own.
  perform pg_temp.act(g, 'show', jsonb_build_object('person', n)); perform pg_temp.as_user(null); delete from public.guild_members where user_id = g;
  assert pg_temp.view(g) = '{"crew": null, "cairn": null}' and pg_temp.line(pg_temp.view(n), g) is null and (pg_temp.view(n) #>> '{cairn,stones}')::int = stones, 'left the group: ' || pg_temp.view(g)::text;
  assert not exists (select 1 from private.titan_cairn_shares where user_id = g) and (select left_on is not null and word is null from private.titan_cairn_members where user_id = g), 'nothing shown waits for a return';
  assert pg_temp.err(format('select pg_temp.note(%L, ''{}'', ''notee'', null, (select id from private.titan_cairns where crew_id = %L))', g, crew)) = 'CAIRN_GONE', 'nor by its number';
  assert (pg_temp.choose(g, 'escalade', 'cotation') #>> '{cairn,stones}')::int = 0, 'one''s own cairn begins empty';
  -- In a new group with a cairn alone still standing: the person may begin the common one.
  insert into public.guild_members(guild_id, user_id, role) values (crew, g, 'member'); assert pg_temp.id(g) = (select id from private.titan_cairns where crew_id = crew), 'the common one first';
end $$;

-- 6. Two to ten people. An eleventh, in an older and larger team: no common cairn.
do $$
declare p uuid[] := '{}'; i integer; crew uuid; r jsonb; d date := pg_temp.today();
begin
  for i in 1..10 loop p := p || pg_temp.player('P' || lpad(i::text, 2, '0')); end loop;
  crew := pg_temp.group_of(variadic p);
  for i in 1..10 loop perform pg_temp.choose(p[i], (array['natation', 'escalade', 'yoga', 'course'])[1 + i % 4], 'seance'); end loop;
  for i in 1..9 loop r := pg_temp.note(p[i], array[pg_temp.session(p[i], d, (array['natation', 'escalade', 'yoga', 'course'])[1 + i % 4])]); end loop;
  assert (r #>> '{cairn,stones}')::int = 9 and jsonb_array_length(r #> '{cairn,people}') = 10 and (select count(*) from private.titan_cairns where crew_id = crew) = 1, 'ten people, nine stones: ' || r::text;
  assert pg_temp.line(r, p[10]) -> 'word' = 'null', 'a measure not noted yet is no word, and no reproach';
  perform pg_temp.as_user(null); alter table public.guild_members disable trigger user; insert into public.guild_members(guild_id, user_id, role) values (crew, pg_temp.player('P11'), 'member'); alter table public.guild_members enable trigger user;
  assert pg_temp.view(p[1]) = '{"crew": null, "cairn": null}', 'eleven: none in common';
end $$;

-- 7. Weeks and clocks: the day of the session is the person's own; a late sending counts for a week; the next cairn begins on demand.
do $$
declare t uuid := pg_temp.player('Tokyo'); h uuid := pg_temp.player('Honolulu'); crew uuid; c uuid; r jsonb; d date := pg_temp.today(); s date := pg_temp.today() - 27; x uuid; y uuid;
begin
  crew := pg_temp.group_of(t, h); perform pg_temp.choose(t, 'natation', 'seance'); perform pg_temp.choose(h, 'natation', 'seance'); c := pg_temp.id(t);
  -- The cairn began twenty-seven days ago: today is its last day.
  update private.titan_cairns set starts_on = s, ends_on = s + 27 where id = c; update private.titan_cairn_members set since = s where cairn_id = c;
  x := pg_temp.session(t, s, p_zone => 'Asia/Tokyo', p_hour => 1); y := pg_temp.session(h, s, p_zone => 'Pacific/Honolulu', p_hour => 23);
  r := pg_temp.note(t, array[x]); assert r #> '{cairn,mine,days}' = jsonb_build_array(s), 'one in the morning in Tokyo, the evening before in Paris: ' || r::text;
  r := pg_temp.note(h, array[y]); assert r #> '{cairn,mine,days}' = jsonb_build_array(s), 'eleven at night in Honolulu, the next morning in Paris: ' || r::text;
  assert (pg_temp.note(t, array[pg_temp.session(t, s - 1, p_zone => 'Asia/Tokyo', p_hour => 23)]) #>> '{cairn,stones}')::int = 2, 'the day before does not count';
  assert (pg_temp.note(t, array[pg_temp.session(t, s + 26, p_zone => 'Asia/Tokyo')]) #>> '{cairn,stones}')::int = 3, 'the last days do';
  -- Over: still read, still open to what was done in time, closed to what came after.
  update private.titan_cairns set starts_on = starts_on - 5, ends_on = ends_on - 5 where id = c; r := pg_temp.view(t); assert (r #>> '{cairn,over}')::boolean and (r #>> '{cairn,stones}')::int = 3, 'over, and still there';
  assert (pg_temp.note(h, array[pg_temp.session(h, s + 20)]) #>> '{cairn,stones}')::int = 4 and (pg_temp.note(h, array[pg_temp.session(h, s + 24)]) #>> '{cairn,stones}')::int = 4, 'done in time and sent later: yes; done after: no';
  update private.titan_cairns set starts_on = starts_on - 5, ends_on = ends_on - 5 where id = c; assert pg_temp.err(format('select pg_temp.note(%L, ''{}'')', h)) = 'CAIRN_CLOSED', 'a week later, closed';
  -- The next one: never by surprise from an old screen, and one only for two people.
  assert pg_temp.act(h, 'choose', jsonb_build_object('cairn', c, 'sport', 'natation', 'measure', 'seance')) = 'CAIRN_GONE', 'an old screen begins nothing';
  r := pg_temp.choose(h, 'natation', 'seance'); assert (r #>> '{cairn,stones}')::int = 0 and r #>> '{cairn,id}' <> c::text and pg_temp.choose(t, 'natation', 'seance') #>> '{cairn,id}' = r #>> '{cairn,id}', 'a new cairn, the same for both';
  assert pg_temp.err(format('select pg_temp.note(%L, ''{}'', ''notee'', null, %L)', pg_temp.player('Curieux'), c)) = 'CAIRN_GONE', 'nobody else''s cairn';
end $$;

-- 8. Suspended, bounded, exported, erased, cleaned.
do $$
declare n uuid := current_setting('titan.n'); g uuid := current_setting('titan.g'); a uuid := current_setting('titan.a'); r jsonb; stones integer; c uuid; x text; i integer; q uuid := pg_temp.player('Pressé');
begin
  perform pg_temp.as_user(null); update public.profiles set is_suspended = true where id = n; assert pg_temp.act(n, 'hide') = 'ACCOUNT_SUSPENDED', 'suspended'; perform pg_temp.as_user(null); update public.profiles set is_suspended = false where id = n;
  for i in 1..61 loop x := pg_temp.act(q, 'hide'); end loop; assert x = 'RATE_LIMITED', 'bounded: ' || x;
  perform pg_temp.choose(g, 'escalade', 'cotation'); perform pg_temp.act(n, 'show', jsonb_build_object('person', g)); perform pg_temp.act(g, 'show', jsonb_build_object('person', n)); r := pg_temp.note(n, array[a], 'egalee', jsonb_build_object('log', a, 'v', 98.7654));
  c := pg_temp.id(n); stones := (r #>> '{cairn,stones}')::int; assert pg_temp.line(pg_temp.view(g), n) ? 'figure', 'shown before the departure';
  perform pg_temp.as_user(n); r := public.export_own_data(); assert r ? 'weekCheers' and jsonb_array_length(r -> 'cairns') = 1 and (r #>> '{cairns,0,figure}')::numeric = 98.7654 and (r #>> '{cairns,0,shown_to}')::int = 1 and jsonb_array_length(r #> '{cairns,0,days}') >= 1, 'exported: ' || (r -> 'cairns')::text;
  assert (r -> 'cairns')::text not like '%' || g || '%' and (r -> 'cairns')::text not like '%Grimpeur%', 'nobody else is named';
  perform public.delete_own_account();
  assert not exists (select 1 from private.titan_cairn_members where user_id = n) and not exists (select 1 from private.titan_cairn_stones where user_id = n) and not exists (select 1 from private.titan_cairn_shares where n in (user_id, viewer_id)), 'erased';
  assert (pg_temp.view(g) #>> '{cairn,stones}')::int = stones and pg_temp.view(g)::text not like '%' || n || '%', 'the others keep a number, nobody''s: ' || pg_temp.view(g)::text;
  -- Four weeks later the cairn is still there. The next one begins beside it, and four months later only what people chose is gone: no stone is ever taken back.
  update private.titan_cairns set starts_on = starts_on - 60, ends_on = ends_on - 60 where id = c;
  perform pg_temp.choose(g, 'escalade', 'cotation'); r := pg_temp.view(g);
  assert r #>> '{cairn,id}' <> c::text and (r #>> '{cairn,stones}')::int = 0 and (r #>> '{cairn,before,0,stones}')::int = stones and jsonb_array_length(r #> '{cairn,before}') = 1, 'a new cairn, the old one beside it: ' || (r -> 'cairn')::text;
  assert (select array_agg(k order by k) from jsonb_object_keys(r #> '{cairn,before,0}') k) = array['endsOn', 'stones'], 'a finished cairn names nobody';
  update private.titan_cairn_members set created_at = now() - interval '119 days' where cairn_id = c; perform private.titan_purge_expired_data_v1(); assert exists (select 1 from private.titan_cairn_members where cairn_id = c), 'kept four months';
  update private.titan_cairn_members set created_at = now() - interval '121 days' where cairn_id = c; perform private.titan_purge_expired_data_v1();
  assert not exists (select 1 from private.titan_cairn_members where cairn_id = c) and not exists (select 1 from private.titan_cairn_stones where cairn_id = c) and not exists (select 1 from private.titan_cairn_shares where cairn_id = c), 'then cleaned';
  assert (pg_temp.view(g) #>> '{cairn,before,0,stones}')::int = stones, 'and the cairn keeps every stone: ' || (pg_temp.view(g) -> 'cairn')::text;
  -- Nothing is won: no experience, credit, Élan, item or notice comes from a cairn.
  assert (select bool_and(p.prosrc !~* 'xp|credit|elan|titan_notice|inventory|rank|league') from pg_proc p where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace) and p.proname ~ '^titan_cairn'), 'no gain of any kind';
end $$;
rollback;
