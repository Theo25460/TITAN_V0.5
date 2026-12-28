-- Mission N6 — from the previous adventure to the Atlas, on the server. Nobody loses anything, nothing counts twice, the previous tables never move.
-- The rule itself is compared with the shared module in sql/tests/300_atlas_passage_parity.sql. Synthetic accounts, full rollback.
begin;
create temp table people (who text primary key, id uuid default gen_random_uuid());
create function pg_temp.player(p_who text) returns uuid language plpgsql as $f$
declare u uuid;
begin
  insert into people(who) values (p_who) returning id into u;
  insert into auth.users(id, raw_user_meta_data) values (u, '{}');
  return u;
end $f$;
create function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create function pg_temp.session(u uuid, at timestamptz, minutes numeric default 30, saved timestamptz default null) returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, created_at)
  values (v, u, 'yoga', minutes, 'min', 10, at, jsonb_build_object('serverReward', true, 'timezone', 'Europe/Paris', 'duration', minutes,
    'effort', jsonb_build_object('minutes', minutes, 'effort_minutes', minutes)), coalesce(saved, at));
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return v;
end $f$;
-- A world of the previous adventure: the chapter being played, since when, and what it asks. The chapters before it are won, one every other day.
create function pg_temp.world(u uuid, w text, p_chapter integer, since timestamptz default now() - interval '10 days', days integer default 3, effort integer default 0) returns void language plpgsql as $f$
begin
  set local session_replication_role = replica;
  insert into public.adventure_profiles(user_id) values (u) on conflict do nothing;
  insert into public.adventure_progress(user_id, world_id, chapter, route, timezone, started_at, main_objective, completed_at)
    values (u, w, p_chapter, 'rhythm', 'Europe/Paris', since, jsonb_build_object('days', days, 'effort', effort), case when p_chapter = 10 then since end);
  insert into public.adventure_rewards(user_id, world_id, chapter, earned_at, source_ids)
    select u, w, n, date_trunc('day', now()) - (60 - 2 * n) * interval '1 day' + interval '12 hours', '{}' from generate_series(1, least(p_chapter - 1, 9)) n;
  set local session_replication_role = origin;
end $f$;
create function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create function pg_temp.lit(r jsonb) returns text language sql as $f$
  select coalesce(string_agg(substr(k, 8), ',' order by k), '') from jsonb_object_keys(r #> '{state,regions,aube,faits}') k where left(k, 7) = 'balise.' $f$;
create function pg_temp.elan(r jsonb) returns integer language sql as $f$ select (r #>> '{state,elan}')::integer $f$;
-- Everything the previous adventure and the account hold, for one person or for all: compared before and after.
create function pg_temp.before_atlas(u uuid default null) returns text language plpgsql as $f$
declare t text; one text; every text := '';
begin
  foreach t in array array['public.adventure_progress', 'public.adventure_rewards', 'public.adventure_profiles', 'public.adventure_quest_rewards', 'public.profiles', 'public.training_logs',
    'private.adventure_journeys', 'private.adventure_quests', 'private.adventure_guardian_encounters', 'private.adventure_consequences', 'private.titan_live_wallets', 'private.titan_live_buildings'] loop
    execute format('select coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from (select to_jsonb(t) as x from %s t %s) s', '|', '-', t,
      case when u is not null then format('where %I = %L', case t when 'public.profiles' then 'id' else 'user_id' end, u) else '' end) into one;
    every := every || t || ' ' || one || E'\n';
  end loop;
  return every;
end $f$;

-- 1. Closed flag: nothing answers, nothing is written, and the previous adventure counts as before.
do $$
declare u uuid := pg_temp.player('closed');
begin
  perform pg_temp.world(u, 'aube', 5);
  perform pg_temp.as_user(u);
  assert not private.titan_flag_on('screens.atlas'), 'the migration opens nothing';
  assert pg_temp.err('select public.titan_atlas_v1()') = 'FEATURE_DISABLED' and pg_temp.err($q$select public.titan_atlas_passage_v1('{"aube":{"n":3}}')$q$) = 'FEATURE_DISABLED', 'closed for both';
  assert not exists (select 1 from private.atlas_events where user_id = u), 'nothing is written';
end $$;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.atlas', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;

-- 2. Rights: a player calls one more function and nothing else.
do $$
begin
  assert has_function_privilege('authenticated', 'public.titan_atlas_passage_v1(jsonb)', 'EXECUTE') and not has_function_privilege('anon', 'public.titan_atlas_passage_v1(jsonb)', 'EXECUTE'), 'one open function';
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname like 'titan_atlas%'
    and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))), 'the inner functions are closed';
  perform set_config('request.jwt.claims', '', true);
  assert pg_temp.err($q$select public.titan_atlas_passage_v1('{}')$q$) = 'AUTH_REQUIRED', 'nobody without an account';
end $$;

-- 3. Each profile, account by account: the same beacons, the Élan of the chapters under way, the previous tables untouched, the state rebuilt from the journal.
do $$
declare
  p record; r jsonb; again jsonb; before text; v_day date := (now() at time zone 'Europe/Paris')::date; k integer;
begin
  perform pg_temp.player('never'), pg_temp.player('opened'), pg_temp.player('first'), pg_temp.player('first day'), pg_temp.player('middle'), pg_temp.player('ready'), pg_temp.player('last'),
    pg_temp.player('nine'), pg_temp.player('all'), pg_temp.player('several'), pg_temp.player('other world'), pg_temp.player('erased sessions');
  perform pg_temp.world((select id from people where who = 'opened'), 'aube', 1, now() - interval '1 day', 1);
  perform pg_temp.world((select id from people where who = 'first'), 'aube', 2);
  perform pg_temp.world((select id from people where who = 'first day'), 'aube', 1, now() - interval '40 days', 2);
  perform pg_temp.world((select id from people where who = 'middle'), 'aube', 5);
  perform pg_temp.world((select id from people where who = 'ready'), 'aube', 5, now() - interval '50 days', 2);
  perform pg_temp.world((select id from people where who = 'last'), 'aube', 9, now() - interval '50 days', 2, 90);
  perform pg_temp.world((select id from people where who = 'nine'), 'aube', 10);
  perform pg_temp.world((select id from people where who = 'all'), w, 10) from unnest(array['aube', 'marees', 'forge', 'aurores']) w;
  perform pg_temp.world((select id from people where who = 'several'), 'aube', 5, now() - interval '50 days', 5), pg_temp.world((select id from people where who = 'several'), 'marees', 3, now() - interval '50 days', 5),
    pg_temp.world((select id from people where who = 'several'), 'forge', 1, now() - interval '1 hour', 1);
  perform pg_temp.world((select id from people where who = 'other world'), 'aurores', 4);
  perform pg_temp.world((select id from people where who = 'erased sessions'), 'aube', 4);
  -- Sessions older than thirty days: the previous chapter counts them, the welcome of the Atlas does not. What is read below is the passage alone.
  perform pg_temp.session(id, now() - interval '38 days', 30, now() - interval '35 days') from people where who = 'first day';
  perform pg_temp.session(id, now() - q.ago * interval '1 day', 30, now() - q.ago * interval '1 day') from people, unnest(array[45, 47]) q(ago) where who in ('ready', 'last');
  perform pg_temp.session(id, now() - interval '45 days', 30, now() - interval '45 days') from people where who = 'several';
  for p in select x.*, people.id from (values
    ('never', '', 0, true), ('opened', '', 0, true), ('first', 'hameau', 0, false), ('first day', '', 6, false), ('middle', 'halte,hameau,pont,refuge', 0, false),
    ('ready', 'halte,hameau,ilot,pont,refuge', 0, false), ('last', 'atelier,cercle,halte,hameau,ilot,montee,pont,refuge', 6, false),
    ('nine', 'atelier,cercle,halte,hameau,ilot,montee,pont,porte,refuge', 0, false), ('all', 'atelier,cercle,halte,hameau,ilot,montee,pont,porte,refuge', 0, false),
    ('several', 'halte,hameau,pont,refuge', 12, false), ('other world', '', 0, false), ('erased sessions', 'halte,hameau,pont', 0, false)) x(who, beacons, elan, nothing) join people using (who) loop
    before := pg_temp.before_atlas();
    perform pg_temp.as_user(p.id);
    r := public.titan_atlas_v1();
    assert pg_temp.lit(r) = p.beacons, p.who || ': ' || pg_temp.lit(r);
    assert pg_temp.elan(r) = p.elan, p.who || ': ' || pg_temp.elan(r) || ' Élan';
    assert r ? 'passage' and (r -> 'passage' = 'null'::jsonb) = p.nothing, p.who || ': what the screen says, ' || coalesce(r ->> 'passage', 'no key');
    assert r -> 'journal' = '[]'::jsonb and r #>> '{state,regions,aube,lieu}' = 'hameau', p.who || ': an empty chronicle, at the hamlet';
    for k in 1..3 loop again := public.titan_atlas_v1(); end loop;
    assert again = r, p.who || ': visiting again changes nothing: ' || again::text;
    assert (select count(*) from private.atlas_events where user_id = p.id and action ? 'passage') = 1, p.who || ': one line in the journal';
    assert pg_temp.before_atlas() = before, p.who || ': the previous adventure, the sessions, the XP and the credits did not move';
    assert private.titan_atlas_rebuild(p.id) = (select state from private.atlas_state where user_id = p.id), p.who || ': the journal gives the state back';
  end loop;
  r := public.titan_atlas_v1() from (select pg_temp.as_user(id) from people where who = 'all') x;
  assert (select sum((m.value ->> 'n')::integer) from jsonb_each(r #> '{passage,mondes}') m) = 36, 'the thirty-six beacons are named: ' || (r ->> 'passage');
  assert jsonb_array_length(r #> '{passage,mondes,marees,dates}') = 9 and r #>> '{passage,mondes,marees,dates,0}' = (date_trunc('day', now()) - interval '58 days')::date::text, 'with their days: ' || (r #>> '{passage,mondes,marees}');
  assert r #>> '{passage,le}' = v_day::text and (r #>> '{passage,elan}')::integer = 0 and r #> '{passage,vu}' = 'false'::jsonb;
  r := public.titan_atlas_v1() from (select pg_temp.as_user(id) from people where who = 'ready') x;
  assert jsonb_array_length(r #> '{passage,mondes,aube,dates}') = 4 and r #>> '{passage,mondes,aube,n}' = '5', 'a beacon won and not lit yet has no day: ' || (r ->> 'passage');
  r := public.titan_atlas_v1() from (select pg_temp.as_user(id) from people where who = 'several') x;
  assert r #> '{passage,mondes,aube,commence}' = 'true'::jsonb and r #> '{passage,mondes,marees,commence}' = 'true'::jsonb and not (r #> '{passage,mondes}') ? 'forge' and (r #>> '{passage,elan}')::integer = 12, 'two chapters under way: ' || (r ->> 'passage');
end $$;

-- 4. Sessions corrected or erased afterwards, sessions added afterwards: the beacons stay, the chapter gives nothing twice.
do $$
declare u uuid; r jsonb; n integer;
begin
  select id into u from people where who = 'several';
  perform pg_temp.as_user(u);
  r := public.titan_atlas_v1();
  update public.training_logs set archived_at = now() where user_id = u;
  assert public.titan_atlas_v1() - 'today' = r - 'today', 'erased: nothing goes out, nothing is taken back';
  for n in 0..4 loop perform pg_temp.session(u, now() - n * interval '1 minute', 30); end loop;
  assert pg_temp.elan(public.titan_atlas_v1()) = pg_temp.elan(r) + 6, 'a day of today gives its 6 Élan and no second passage';
  assert pg_temp.lit(public.titan_atlas_v1()) = pg_temp.lit(r), 'the previous chapter does not move by itself any more';
  -- Opened by the application before the first session, then the first session arrives in the Atlas: the previous chapter does not wake up.
  select id into u from people where who = 'opened';
  perform pg_temp.as_user(u);
  perform pg_temp.session(u, now() - interval '1 minute', 30);
  r := public.titan_atlas_v1();
  assert pg_temp.elan(r) = 6 and pg_temp.lit(r) = '' and r -> 'passage' = 'null'::jsonb, 'one day, 6 Élan, nothing to say: ' || r::text;
end $$;

-- 5. An older application goes on with the previous adventure: what it lights is added at the next visit, without Élan. Two worlds do not share a day any more.
do $$
declare u uuid := pg_temp.player('old app'); r jsonb; s jsonb; a uuid; b uuid; v_elan integer; rev integer;
begin
  perform pg_temp.world(u, 'aube', 2, now() - interval '20 days', 1), pg_temp.world(u, 'marees', 1, now() - interval '20 days', 1);
  perform pg_temp.session(u, now() - interval '19 days', 30, now() - interval '19 days');
  perform pg_temp.as_user(u);
  s := public.titan_adventure_snapshot();
  assert (select bool_and((c #>> '{evidence,days}')::integer = 1) from jsonb_array_elements(s -> 'campaigns') c where c ->> 'id' in ('aube', 'marees')), 'before the passage, one session counts in both worlds';
  r := public.titan_atlas_v1();
  assert pg_temp.lit(r) = 'hameau,pont' and r #>> '{passage,mondes,marees,n}' = '1', 'both beacons were won: ' || (r ->> 'passage');
  v_elan := pg_temp.elan(r);
  -- What was won before the passage is claimed in each world, as the older application promised.
  s := public.titan_adventure_action('claim', 'aube', null, null, (public.titan_adventure_snapshot() ->> 'revision')::integer, 2, null);
  s := public.titan_adventure_action('claim', 'marees', null, null, (s ->> 'revision')::integer, 1, null);
  assert public.titan_atlas_v1() = r, 'lit in the older application too: already there';
  -- A session of after the passage: it shows in both worlds until one of them uses it.
  update public.adventure_progress set main_objective = '{"days":1,"effort":0}' where user_id = u;
  perform pg_sleep(0.01);
  a := pg_temp.session(u, now(), 30, clock_timestamp());
  assert (public.titan_adventure_evidence('aube') ->> 'days')::integer = 1 and (public.titan_adventure_evidence('marees') ->> 'days')::integer = 1;
  s := public.titan_adventure_action('claim', 'aube', null, null, (public.titan_adventure_snapshot() ->> 'revision')::integer, 3, null);
  assert (public.titan_adventure_evidence('marees') ->> 'days')::integer = 0, 'used in the valley: it does not count again in the tides';
  assert pg_temp.err(format('select public.titan_adventure_action(''claim'', ''marees'', null, null, %s, 2, null)', s ->> 'revision')) = 'QUEST_INCOMPLETE';
  b := pg_temp.session(u, now(), 45, clock_timestamp());
  assert (public.titan_adventure_evidence('marees') ->> 'days')::integer = 0, 'nor does another session of the same day';
  r := public.titan_atlas_v1();
  assert pg_temp.lit(r) = 'halte,hameau,pont' and r #>> '{passage,mondes,aube,n}' = '3', 'the beacon of the older application is added: ' || pg_temp.lit(r);
  assert pg_temp.elan(r) = v_elan + 6, 'the active day of today, and nothing for the beacon: ' || pg_temp.elan(r);
  assert private.titan_atlas_rebuild(u) = (select state from private.atlas_state where user_id = u), 'the journal gives the state back';
  -- The flag closes: the previous rule is back, whole.
  update private.titan_feature_flags set enabled = false where key = 'screens.atlas';
  assert (public.titan_adventure_evidence('marees') ->> 'days')::integer = 1, 'closed flag: the previous rule';
  update private.titan_feature_flags set enabled = true where key = 'screens.atlas';
end $$;

-- 6. An Atlas begun before this file: it keeps every choice, and receives what is missing.
do $$
declare u uuid := pg_temp.player('atlas first'); r jsonb; act jsonb;
begin
  perform pg_temp.world(u, 'aube', 5, now(), 3);
  perform pg_temp.as_user(u);
  perform private.titan_atlas_open_before_passage_v1(u, null);
  update private.atlas_state set state = jsonb_set(state, '{elan}', '30') where user_id = u;
  insert into private.atlas_events(user_id, kind, action, delta, day) values (u, 'elan', '{}', 30, current_date);
  for act in select * from jsonb_array_elements('[{"v":"allumer"},{"v":"voyager","chemin":"hameau~pont"},{"v":"construire","ouvrage":"pont","choix":"pierre"},{"v":"voyager","chemin":"hameau~pont"},{"v":"equiper","nom":"Lou"}]') loop
    declare v jsonb := private.titan_atlas_apply_before_passage_v1((select pack from private.atlas_packs where region = 'aube' and version = 1), (select state from private.atlas_state where user_id = u), act);
    begin
      insert into private.atlas_events(user_id, action_id, kind, action, note, delta, region, version, day) values (u, gen_random_uuid(), 'act', act, nullif(v -> 'note', 'null'), -(v ->> 'cost')::integer, 'aube', 1, current_date);
      update private.atlas_state set state = v -> 'state' where user_id = u;
    end;
  end loop;
  r := public.titan_atlas_v1();
  assert pg_temp.lit(r) = 'halte,hameau,pont,refuge' and r #>> '{state,regions,aube,faits,ouvrage.pont}' = 'pierre' and r #>> '{state,perso,nom}' = 'Lou' and pg_temp.elan(r) = 20, 'choices kept, beacons added: ' || (r ->> 'state');
  assert r #>> '{state,regions,aube,faits,balise.hameau}' = '1' and r #>> '{state,regions,aube,faits,balise.halte}' = 'ancien', 'each fact says where it comes from';
  assert r #> '{passage,vu}' = 'false'::jsonb, 'the actions of before the passage did not read its screen';
  r := public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"equiper","nom":"Ada"}');
  assert r #> '{passage,vu}' = 'true'::jsonb, 'an action after it: seen on another device';
  assert private.titan_atlas_rebuild(u) = (select state from private.atlas_state where user_id = u), 'the journal gives the state back, in its order';
end $$;

-- 7. The bridge « the old way »: its manner is chosen once, for nothing, through the public function; the same answer sent twice counts once.
do $$
declare u uuid; r jsonb; v_act uuid := gen_random_uuid();
begin
  select id into u from people where who = 'middle';
  perform pg_temp.as_user(u);
  r := public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"voyager","chemin":"hameau~pont"}');
  assert r #>> '{state,regions,aube,lieu}' = 'pont' and pg_temp.elan(r) = 0, 'the path is open, and free';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', gen_random_uuid(), '{"v":"construire","ouvrage":"pont","choix":"bois"}')) = 'ATLAS_CHOIX', 'wood still asks for a rank';
  r := public.titan_atlas_act_v1(v_act, '{"v":"construire","ouvrage":"pont","choix":"cordes"}');
  assert r #>> '{state,regions,aube,faits,ouvrage.pont}' = 'cordes' and pg_temp.elan(r) = 0 and (r #> '{state,objets}') ? 'corde' and not (r #> '{state,regions,aube,faits}') ? 'refait', 'chosen, not paid: ' || (r ->> 'state');
  assert public.titan_atlas_act_v1(v_act, '{"v":"construire","ouvrage":"pont","choix":"cordes"}') -> 'replayed' = 'true'::jsonb, 'sent twice, counted once';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', gen_random_uuid(), '{"v":"construire","ouvrage":"pont","choix":"pierre"}')) = 'ATLAS_DEJA', 'once';
  assert (public.titan_atlas_v1() #>> '{journal,0,choix}') = 'cordes', 'the chronicle keeps the choice';
  assert private.titan_atlas_rebuild(u) = (select state from private.atlas_state where user_id = u);
end $$;

-- 8. A guardian overcome and the endings of the previous stories.
do $$
declare u uuid := pg_temp.player('stories'); r jsonb; s jsonb;
begin
  perform pg_temp.world(u, 'aube', 4, now(), 3);
  set local session_replication_role = replica;
  insert into private.adventure_journeys(user_id, world_id, timezone, target, baseline_rpe, profile) values (u, 'aube', 'Europe/Paris', 30, 5, '{}'), (u, 'forge', 'Europe/Paris', 30, 5, '{}');
  insert into private.adventure_guardian_encounters(user_id, world_id, guardian, version, route, prepared_at, outcome, resolved_at)
    values (u, 'aube', 'veilleur', 1, 'ruines', now() - interval '9 days', 'serment_restitue', now() - interval '8 days'), (u, 'forge', 'artisan', 1, 'soufflet', now() - interval '4 days', null, null);
  insert into private.adventure_quests(user_id, chain, version, clue, source_world, linked_at, manner, chosen_at, outcome, resolved_at)
    values (u, 'atelier-oublie', 1, 'symbole-cerf', 'aube', now(), 'cle', now(), 'cle_forgee', now() - interval '2 days'), (u, 'feux-cote', 1, 'feu-chenal', 'forge', now(), 'lanterne', now(), null, null);
  set local session_replication_role = origin;
  perform pg_temp.as_user(u);
  r := public.titan_atlas_v1();
  assert r #> '{state,regions,aube,faits}' ? 'epreuve.porte' and not (r #> '{state,regions,aube,faits}') ? 'balise.porte', 'the guardian is not to be faced again; its beacon waits';
  -- The day of the player, not the one of UTC: between midnight and one in Paris (two in summer) they differ.
  assert r #> '{passage,gardiens}' = jsonb_build_array(jsonb_build_object('monde', 'aube', 'issue', 'serment_restitue', 'le', ((now() - interval '8 days') at time zone 'Europe/Paris')::date)), 'one ending, not the encounter under way: ' || (r #>> '{passage,gardiens}');
  assert jsonb_array_length(r #> '{passage,quetes}') = 1 and r #>> '{passage,quetes,0,id}' = 'atelier-oublie' and r #>> '{passage,quetes,0,issue}' = 'cle_forgee', 'one quest finished: ' || (r #>> '{passage,quetes}');
  -- A story finished later joins the others, and the state does not move.
  update private.adventure_quests set outcome = 'feu_rallume', resolved_at = now() where user_id = u and chain = 'feux-cote';
  s := public.titan_atlas_v1();
  assert jsonb_array_length(s #> '{passage,quetes}') = 2 and s -> 'state' = r -> 'state' and public.titan_atlas_v1() = s, 'finished later: ' || (s #>> '{passage,quetes}');
  assert private.titan_atlas_rebuild(u) = (select state from private.atlas_state where user_id = u);
end $$;

-- 9. An account born after a game without an account: what the device had lit follows, never more than the active days of the account allow.
do $$
declare u uuid := pg_temp.player('from device'); v uuid := pg_temp.player('one day'); w uuid := pg_temp.player('late claim'); r jsonb; k integer;
begin
  for k in 1..8 loop perform pg_temp.session(u, now() - (40 + k) * interval '1 day', 30, now()); end loop;
  perform pg_temp.as_user(u);
  r := public.titan_atlas_v1();
  assert r -> 'passage' = 'null'::jsonb and pg_temp.lit(r) = '';
  r := public.titan_atlas_passage_v1('{"aube":{"n":4,"commence":true},"marees":{"n":2},"atlantide":{"n":9}}');
  assert pg_temp.lit(r) = 'halte,hameau,pont,refuge' and pg_temp.elan(r) = 6, 'eight days: four beacons ask for seven, the eighth is the chapter under way: ' || r::text;
  assert r #>> '{passage,mondes,marees,n}' = '2' and not (r #> '{passage,mondes}') ? 'atlantide' and r #>> '{passage,elan}' = '6';
  assert public.titan_atlas_passage_v1('{"aube":{"n":4,"commence":true},"marees":{"n":2}}') = r and public.titan_atlas_v1() = r, 'sent twice, counted once';
  assert private.titan_atlas_rebuild(u) = (select state from private.atlas_state where user_id = u);
  perform pg_temp.session(v, now() - interval '40 days', 30, now());
  perform pg_temp.as_user(v);
  r := public.titan_atlas_passage_v1('{"aube":{"n":9,"commence":true},"forge":{"n":0,"commence":true}}');
  assert pg_temp.lit(r) = 'hameau' and pg_temp.elan(r) = 6, 'one day: one beacon, or one chapter begun: ' || r::text;
  -- Refused forms, and an account that has already played in the Atlas keeps its own game.
  perform pg_temp.as_user(w);
  foreach k in array array[1] loop perform pg_temp.session(w, now() - interval '1 minute', 30); end loop;
  assert pg_temp.err($q$select public.titan_atlas_passage_v1('[]')$q$) = 'ATLAS_INCONNU' and pg_temp.err('select public.titan_atlas_passage_v1(null)') = 'ATLAS_INCONNU'
    and pg_temp.err($q$select public.titan_atlas_passage_v1('{"aube":3}')$q$) = 'ATLAS_INCONNU' and pg_temp.err($q$select public.titan_atlas_passage_v1('{"aube":{"n":"tout"}}')$q$) = 'ATLAS_INCONNU'
    and pg_temp.err($q$select public.titan_atlas_passage_v1('{"aube":{"n":-1}}')$q$) = 'ATLAS_INCONNU' and pg_temp.err($q$select public.titan_atlas_passage_v1('{"aube":{"n":1.5}}')$q$) = 'ATLAS_INCONNU', 'refused forms';
  perform public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"allumer"}');
  r := public.titan_atlas_v1();
  assert public.titan_atlas_passage_v1('{"aube":{"n":1,"commence":true}}') = r, 'the game of the account stays as it is';
end $$;

-- 10. Cut in the middle: all or nothing. Then the export and the deletion of the account.
do $$
declare u uuid := pg_temp.player('cut'); r jsonb;
begin
  perform pg_temp.world(u, 'aube', 6, now(), 3);
  perform pg_temp.as_user(u);
  begin
    r := public.titan_atlas_v1();
    raise exception 'the network went away';
  exception when others then null;
  end;
  assert not exists (select 1 from private.atlas_state where user_id = u) and not exists (select 1 from private.atlas_events where user_id = u), 'nothing is left half done';
  assert pg_temp.lit(public.titan_atlas_v1()) = pg_temp.lit(r) and pg_temp.lit(r) = 'halte,hameau,ilot,pont,refuge', 'the next visit does it whole';
  assert (select count(*) from jsonb_array_elements(private.titan_export_extras_v1(u) #> '{atlas,events}') e where e #> '{action,passage,mondes,aube,n}' = '5') = 1, 'the export tells it';
  perform set_config('request.jwt.claims', '', true);
  delete from auth.users where id = u;
  assert not exists (select 1 from private.atlas_events where user_id = u), 'gone with the account';
end $$;

-- Opened by the service, not by the person: the passage waits for their own visit, whole.
do $$
declare u uuid := pg_temp.player('by the service'); r jsonb;
begin
  perform pg_temp.world(u, 'aube', 3, now(), 3);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform private.titan_atlas_open(u);
  assert not exists (select 1 from private.atlas_events where user_id = u and action ? 'passage'), 'nothing is frozen without its proofs';
  perform pg_temp.as_user(u);
  r := public.titan_atlas_v1();
  assert pg_temp.lit(r) = 'hameau,pont' and r #>> '{passage,mondes,aube,n}' = '2', 'then the person comes: ' || (r ->> 'passage');
end $$;

-- 11. The crew flag open: the passage and the crew ignore each other.
do $$
declare u uuid := pg_temp.player('crew'); r jsonb;
begin
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  perform pg_temp.world(u, 'aube', 10);
  perform pg_temp.as_user(u);
  r := public.titan_atlas_v1();
  assert pg_temp.lit(r) = 'atelier,cercle,halte,hameau,ilot,montee,pont,porte,refuge';
  perform public.titan_crew_v1();
  assert not exists (select 1 from private.atlas_marks where user_id = u) and public.titan_atlas_v1() = r, 'no cairn is laid in the name of the player';
end $$;

-- 12. Thirty-six beacons, two months away, then two devices: the previous application on one, the new one on the other. Whichever comes first, nothing goes out, nothing counts twice.
do $$
declare u uuid; r jsonb; seen jsonb; old jsonb; refused text; before text; n integer; w text;
begin
  foreach w in array array['new first', 'old first'] loop
    u := pg_temp.player('back, ' || w);
    perform pg_temp.world(u, x, 10, now() - interval '61 days') from unnest(array['aube', 'marees', 'forge', 'aurores']) x;
    perform pg_temp.session(u, now() - ago * interval '1 day', 30, now() - ago * interval '1 day') from unnest(array[61, 63, 66]) ago;
    perform pg_temp.as_user(u);
    old := public.titan_adventure_snapshot() -> 'campaigns';
    refused := pg_temp.err(format('select public.titan_adventure_action(''claim'', ''aube'', null, null, %s, 9, null)', public.titan_adventure_snapshot() ->> 'revision'));
    assert refused <> 'ok', 'everything was already claimed';
    before := pg_temp.before_atlas(u);
    if w = 'new first' then
      -- The passage was read two months ago on the new device: the rows of that day are set back in time.
      perform public.titan_atlas_v1();
      set local session_replication_role = replica;
      update private.atlas_events set day = day - 61, at = at - interval '61 days' where user_id = u;
      update private.atlas_state set opened = opened - 61, started_at = started_at - interval '61 days' where user_id = u;
      set local session_replication_role = origin;
      r := public.titan_atlas_v1();
      assert r #>> '{passage,le}' = (private.titan_user_today(u) - 61)::text and pg_temp.lit(r) = 'atelier,cercle,halte,hameau,ilot,montee,pont,porte,refuge', 'two months later: the same valley, the same day of passage: ' || (r ->> 'passage');
    end if;
    -- The device left on the previous application: the same adventure, the same answer, and today's session.
    assert public.titan_adventure_snapshot() -> 'campaigns' = old, w || ': the previous application still reads its four worlds';
    assert pg_temp.err(format('select public.titan_adventure_action(''claim'', ''aube'', null, null, %s, 9, null)', public.titan_adventure_snapshot() ->> 'revision')) = refused, w || ': the same refusal as before';
    assert pg_temp.before_atlas(u) = before, w || ': the previous adventure did not move';
    n := coalesce((select (state ->> 'elan')::integer from private.atlas_state where user_id = u), 0);
    perform pg_temp.session(u, now(), 30, clock_timestamp());
    before := pg_temp.before_atlas(u);
    -- The new application, twice, with the previous one in between.
    seen := public.titan_atlas_v1();
    assert public.titan_adventure_snapshot() -> 'campaigns' -> 0 ->> 'chapter' is not distinct from old -> 0 ->> 'chapter';
    r := public.titan_atlas_v1();
    assert r = seen, w || ': a second visit changes nothing';
    assert pg_temp.lit(r) = 'atelier,cercle,halte,hameau,ilot,montee,pont,porte,refuge', w || ': the nine of the valley: ' || pg_temp.lit(r);
    assert (select sum((m.value ->> 'n')::integer) from jsonb_each(r #> '{passage,mondes}') m) = 36, w || ': the thirty-six are kept: ' || (r ->> 'passage');
    assert pg_temp.elan(r) = n + 6, w || ': the active day of today, once: ' || pg_temp.elan(r) || ' after ' || n;
    assert (select count(*) from private.atlas_events where user_id = u and action ? 'passage') = 1, w || ': one passage';
    assert pg_temp.before_atlas(u) = before, w || ': the previous tables did not move';
    assert private.titan_atlas_rebuild(u) = (select state from private.atlas_state where user_id = u), w || ': the journal gives the state back';
  end loop;
end $$;
rollback;
