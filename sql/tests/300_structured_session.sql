-- Mission N2 (migration 20270102010100) — structured session, templates and one's own exercises. Synthetic accounts, full rollback.
-- A. The format: the shared cases of tests/fixtures/seance-structuree.json (copied below; tests/seance-structuree-sql.test.mjs compares the
--    copy), then the sizes.
-- B. A session with a structure: kept as sent, refused when it breaks the format, corrected without losing it; without one, as before.
-- C. The library: order, latest change wins, 5 templates or 20, 100 exercises, removal, a plan only.
-- D. Who may do what: visitor, suspended account, another account, no direct access, 1 to 20 changes, the hourly limit.
-- E. The export and the deletion of the account.
begin;
create temporary table qa_cases as select $cases$
{"valides":[
  {"nom":"exemple du dossier","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"ex":"squat","name":"Squat","sets":[{"plan":{"reps":6,"kg":80},"done":{"reps":6,"kg":82.5}}],"rest":150}]}]}},
  {"nom":"modèle, que du prévu","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"ex":"squat","name":"Squat","kind":"weighted","rest":120,"sets":[{"plan":{"reps":8,"kg":60}},{"plan":{"reps":8,"kg":60}},{"plan":{"reps":8,"kg":60,"rir":2}}]}]}]}},
  {"nom":"prévu non fait","s":{"v":1,"from":"7d444840-9dc0-41d1-b245-5ffdce74fad2","parts":[{"sport":"bodyweight","blocks":[{"name":"Gainage (planche)","kind":"hold","sets":[{"plan":{"s":45},"done":{"s":40}},{"plan":{"s":45}}]}]}]}},
  {"nom":"triathlon avec transitions","s":{"v":1,"parts":[{"sport":"swimming","plan":{"m":1500},"done":{"min":31.5,"m":1500}},{"sport":"transition","done":{"min":2}},{"sport":"cycling_road","done":{"min":72,"km":40.2}},{"sport":"transition","done":{"min":1.5}},{"sport":"running","done":{"min":48,"km":10}}]}},
  {"nom":"enchaînement dont deux parties n'ont pas de cible","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","sets":[{"plan":{"reps":8}}]}]},{"sport":"transition"},{"sport":"running"}]}},
  {"nom":"fractionné","s":{"v":1,"parts":[{"sport":"running","plan":{"min":50},"blocks":[{"name":"400 m","kind":"effort","rest":90,"sets":[{"plan":{"m":400}},{"plan":{"m":400}}]}]}]}},
  {"nom":"exercice à soi, remplacé pour ce jour","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"ex":"mine:7d444840-9dc0-41d1-b245-5ffdce74fad2","name":"Presse inclinée du club","variant":"pieds hauts","swap":"Squat","sets":[{"plan":{"reps":10,"kg":0},"done":{"reps":12,"kg":100,"rir":0}}]}]}]}}
],"refuses":[
  {"nom":"version inconnue","s":{"v":2,"parts":[{"sport":"running","plan":{"min":30}}]}},
  {"nom":"sans partie","s":{"v":1,"parts":[]}},
  {"nom":"clé inconnue à la racine","s":{"v":1,"parts":[{"sport":"running","plan":{"min":30}}],"html":"<b>"}},
  {"nom":"clé inconnue dans une partie","s":{"v":1,"parts":[{"sport":"running","plan":{"min":30},"note":"x"}]}},
  {"nom":"sport mal écrit","s":{"v":1,"parts":[{"sport":"Course à pied","plan":{"min":30}}]}},
  {"nom":"un seul sport sans cible, malgré une transition","s":{"v":1,"parts":[{"sport":"running"},{"sport":"transition","plan":{"min":2}}]}},
  {"nom":"partie vide","s":{"v":1,"parts":[{"sport":"running"}]}},
  {"nom":"durée d'un autre monde","s":{"v":1,"parts":[{"sport":"running","plan":{"min":1441}}]}},
  {"nom":"mètres à virgule","s":{"v":1,"parts":[{"sport":"swimming","plan":{"m":1500.5}}]}},
  {"nom":"mesure en texte","s":{"v":1,"parts":[{"sport":"running","plan":{"min":"30"}}]}},
  {"nom":"bloc sans nom","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"ex":"squat","sets":[{"plan":{"reps":6}}]}]}]}},
  {"nom":"bloc sans série","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","sets":[]}]}]}},
  {"nom":"série vide","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","sets":[{}]}]}]}},
  {"nom":"prévu vide","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","sets":[{"plan":{}}]}]}]}},
  {"nom":"charge impossible","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","sets":[{"plan":{"reps":6,"kg":1001}}]}]}]}},
  {"nom":"répétitions à virgule","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","sets":[{"plan":{"reps":6.5}}]}]}]}},
  {"nom":"genre inconnu","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","kind":"magic","sets":[{"plan":{"reps":6}}]}]}]}},
  {"nom":"exercice mal référencé","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"ex":"mine:abc","name":"Squat","sets":[{"plan":{"reps":6}}]}]}]}},
  {"nom":"origine mal écrite","s":{"v":1,"from":"modele-1","parts":[{"sport":"running","plan":{"min":30}}]}},
  {"nom":"repos d'une heure et plus","s":{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","rest":3601,"sets":[{"plan":{"reps":6}}]}]}]}},
  {"nom":"seulement des transitions","s":{"v":1,"parts":[{"sport":"transition","done":{"min":2}}]}},
  {"nom":"une liste","s":[]},
  {"nom":"rien","s":null}
]}
$cases$::jsonb as j;
grant select on qa_cases to authenticated;

-- A. The format.
do $$
declare c jsonb; n integer := 0; big jsonb; wide jsonb;
begin
  for c in select jsonb_array_elements(j -> 'valides') from qa_cases loop
    assert private.titan_structure_ok(c -> 's'), 'A: accepted: ' || (c ->> 'nom'); n := n + 1;
  end loop;
  for c in select jsonb_array_elements(j -> 'refuses') from qa_cases loop
    assert private.titan_structure_ok(c -> 's') is false, 'A: refused: ' || (c ->> 'nom'); n := n + 1;
  end loop;
  assert n = 30, 'A: every shared case was read: ' || n;
  assert private.titan_structure_ok(null) is false, 'A: nothing is not a structure';
  select jsonb_build_object('v', 1, 'parts', jsonb_build_array(jsonb_build_object('sport', 'muscu_gym', 'blocks', (select jsonb_agg(jsonb_build_object('name', 'Exercice ' || b,
    'sets', (select jsonb_agg('{"plan":{"reps":8}}'::jsonb) from generate_series(1, 30)))) from generate_series(1, 10) b)))) into big;
  assert private.titan_structure_ok(big), 'A: 300 sets';
  assert not private.titan_structure_ok(jsonb_set(big, '{parts,1}', '{"sport":"running","blocks":[{"name":"400 m","sets":[{"plan":{"m":400}}]}]}')), 'A: not 301';
  assert not private.titan_structure_ok(jsonb_set(big, '{parts,0,blocks,0,sets,30}', '{"plan":{"reps":8}}')), 'A: not 31 sets in a block';
  assert not private.titan_structure_ok((select jsonb_build_object('v', 1, 'parts', jsonb_agg('{"sport":"running","plan":{"min":5}}'::jsonb)) from generate_series(1, 13))), 'A: not 13 parts';
  assert not private.titan_structure_ok((select jsonb_build_object('v', 1, 'parts', jsonb_build_array(jsonb_build_object('sport', 'muscu_gym', 'blocks',
    jsonb_agg('{"name":"Squat","sets":[{"plan":{"reps":8}}]}'::jsonb)))) from generate_series(1, 31))), 'A: not 31 blocks';
  -- The longest the applications send (24 000 characters once the spaces are out) goes through; much more does not.
  select jsonb_build_object('v', 1, 'parts', jsonb_agg(jsonb_build_object('sport', 'muscu_gym', 'blocks', (select jsonb_agg(jsonb_build_object('name', repeat('é', 70), 'variant', repeat('x', 50),
    'rest', 90, 'sets', '[{"plan":{"reps":8,"kg":60,"rir":2},"done":{"reps":8,"kg":60,"rir":1}}]'::jsonb)) from generate_series(1, 25))))) into wide from generate_series(1, 4);
  assert length(replace(replace(wide::text, ': ', ':'), ', ', ',')) between 22000 and 24000 and length(wide::text) > 24000 and private.titan_structure_ok(wide), 'A: what an application may send: ' || length(wide::text);
  assert not private.titan_structure_ok(jsonb_set(jsonb_set(wide, '{parts,4}', wide #> '{parts,0}'), '{parts,5}', wide #> '{parts,0}')), 'A: too long';
  -- Two sports let a part go without a target; a transition is not a sport, and does not go without one beside a single sport.
  assert not private.titan_structure_ok('{"v":1,"parts":[{"sport":"running","plan":{"min":30}},{"sport":"transition"}]}')
     and private.titan_structure_ok('{"v":1,"parts":[{"sport":"running"},{"sport":"swimming"}]}'), 'A: parts without a target';
  -- What a text comparison would let through.
  assert not private.titan_structure_ok('{"v":1,"parts":[{"sport":12,"plan":{"min":30}}]}') and not private.titan_structure_ok('{"v":"1","parts":[{"sport":"running","plan":{"min":30}}]}')
     and not private.titan_structure_ok('{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","kind":["weighted"],"sets":[{"plan":{"reps":6}}]}]}]}')
     and not private.titan_structure_ok('{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","ex":12,"sets":[{"plan":{"reps":6}}]}]}]}')
     and not private.titan_structure_ok('{"v":1,"parts":{"sport":"running"}}') and not private.titan_structure_ok('{"v":1,"parts":["running"]}')
     and not private.titan_structure_ok('{"v":1,"parts":[{"sport":"muscu_gym","blocks":{"name":"Squat"}}]}')
     and not private.titan_structure_ok(jsonb_build_object('v', 1, 'parts', jsonb_build_array(jsonb_build_object('sport', 'muscu_gym', 'blocks',
       jsonb_build_array(jsonb_build_object('name', chr(160), 'sets', '[{"plan":{"reps":6}}]'::jsonb)))))), 'A: types and blank names';
end $$;

do $$
declare k text;
begin
  foreach k in array array['a', 'b', 'c', 'd'] loop
    perform set_config('titan.ss_' || k, gen_random_uuid()::text, true);
    insert into auth.users(id, raw_user_meta_data) values (current_setting('titan.ss_' || k)::uuid, '{}');
  end loop;
  update public.profiles set is_suspended = true where id = current_setting('titan.ss_c')::uuid;
end $$;

-- B. The sessions.
set local role authenticated;
do $$
declare a uuid := current_setting('titan.ss_a')::uuid; good jsonb; c jsonb; r record; l public.training_logs%rowtype; v jsonb; before integer;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select j #> '{valides,0,s}' into good from qa_cases;
  select * into r from public.titan_submit_training_session('muscu_gym', 'force', 495, 'kg', jsonb_build_object('client_event_id', gen_random_uuid(), 'duration', 45, 'structure', good,
    'exercises', '[{"name":"Squat","kind":"weighted","setRows":[{"weight":82.5,"reps":6,"rir":null}],"sets":1,"volume":495,"totalReps":6}]'::jsonb), now() - interval '3 hours');
  select * into l from public.training_logs where id = r.log_id::uuid;
  assert l.details -> 'structure' = good, 'B: kept as sent';
  perform set_config('titan.ss_log', r.log_id, true);
  select count(*) into before from public.training_logs where user_id = a;
  for c in select jsonb_array_elements(j -> 'refuses') from qa_cases loop
    begin
      perform public.titan_submit_training_session('running', 'cardio', 5, 'km', jsonb_build_object('client_event_id', gen_random_uuid(), 'duration', 30, 'structure', c -> 's'), now() - interval '1 hour');
      assert false, 'B: accepted: ' || (c ->> 'nom');
    exception when others then assert sqlerrm = 'SESSION_STRUCTURE_INVALID' and sqlstate = '22023', 'B: ' || (c ->> 'nom') || ': ' || sqlerrm; end;
  end loop;
  assert (select count(*) from public.training_logs where user_id = a) = before, 'B: nothing written by a refusal';
  select * into r from public.titan_submit_training_session('running', 'cardio', 5, 'km', jsonb_build_object('client_event_id', gen_random_uuid(), 'duration', 30), now() - interval '1 hour');
  assert r.log_id is not null and (select not details ? 'structure' from public.training_logs where id = r.log_id::uuid), 'B: a session without structure, as before';
  -- A correction leaves it where it is: what was done is read from the exercises.
  v := public.titan_update_training_session(l.id, l.revision, '{"note":"plus lourd","exercises":[{"name":"Squat","kind":"weighted","setRows":[{"weight":85,"reps":6,"rir":null}]}]}'::jsonb);
  assert v #> '{details,structure}' = good and (v ->> 'val')::numeric = 510, 'B: corrected, the plan is still there: ' || v::text;

  -- Several sports on one line: a corrected set leaves the minutes, the duration can be corrected although there are sets.
  select * into r from public.titan_submit_training_session('running', 'cardio', 75, 'min', '{"client_event_id":"00000000-0000-4000-8000-0000000002a1","duration":75,"unitOverride":"min","elevation":120,"extras":{"distance_unknown":true},
    "structure":{"v":1,"parts":[{"sport":"running","done":{"min":45,"km":8}},{"sport":"transition"},{"sport":"muscu_gym","done":{"min":30},"blocks":[{"name":"Squat","sets":[{"done":{"reps":6,"kg":80}}]}]}]},
    "exercises":[{"name":"Squat","kind":"weighted","setRows":[{"weight":80,"reps":6,"rir":null}],"sets":1,"volume":480,"totalReps":6}]}'::jsonb, now() - interval '20 hours');
  v := public.titan_update_training_session(r.log_id::uuid, 1, '{"exercises":[{"name":"Squat","kind":"weighted","setRows":[{"weight":85,"reps":6,"rir":null}]}]}'::jsonb);
  assert (v ->> 'val')::numeric = 75 and v ->> 'unit' = 'min' and coalesce(v #>> '{details,unitOverride}', 'min') = 'min' and coalesce((v #>> '{details,val1}')::numeric, 75) = 75
     and (v #>> '{details,exercises,0,volume}')::numeric = 510, 'B: combined: a set corrected, still 75 minutes: ' || v::text;
  v := public.titan_update_training_session(r.log_id::uuid, 2, '{"val":70,"duration":70}'::jsonb);
  assert (v ->> 'val')::numeric = 70 and v ->> 'unit' = 'min' and (v #>> '{details,duration}')::numeric = 70 and (v #>> '{details,exercises,0,volume}')::numeric = 510, 'B: combined: the duration corrected: ' || v::text;
  assert not public.titan_session_gaps_v1(r.log_id::uuid) ?| array['distance', 'elevation'], 'B: combined: no distance of one sport for the whole: ' || public.titan_session_gaps_v1(r.log_id::uuid)::text;
  begin
    perform public.titan_update_training_session(l.id, l.revision + 1, '{"val":400}'::jsonb);
    assert false, 'B: a single sport keeps its rule: the volume comes from the sets';
  exception when others then assert sqlerrm = 'EXERCISE_VOLUME_READ_ONLY', 'B: ' || sqlerrm; end;
  -- A triathlon keeps its kilometres, and can still receive the elevation it lacks. One sport without distance can receive one, as before.
  select * into r from public.titan_submit_training_session('triathlon', 'cardio', 25.75, 'km', '{"client_event_id":"00000000-0000-4000-8000-0000000002a2","duration":82,
    "structure":{"v":1,"parts":[{"sport":"swimming","done":{"min":16,"m":750}},{"sport":"cycling_road","done":{"min":40,"km":20}},{"sport":"running","done":{"min":26,"km":5}}]}}'::jsonb, now() - interval '30 hours');
  v := public.titan_update_training_session(r.log_id::uuid, 1, '{"val":26}'::jsonb);
  assert (v ->> 'val')::numeric = 26 and v ->> 'unit' = 'km', 'B: triathlon: ' || v::text;
  select * into r from public.titan_submit_training_session('running', 'cardio', 40, 'min', '{"client_event_id":"00000000-0000-4000-8000-0000000002a3","duration":40,"unitOverride":"min","extras":{"distance_unknown":true}}'::jsonb, now() - interval '40 hours');
  assert public.titan_session_gaps_v1(r.log_id::uuid) ? 'distance', 'B: one sport: the distance can still be completed';
end $$;
reset role;
do $$
declare v_log uuid := current_setting('titan.ss_log')::uuid; bad jsonb := '{"v":9}';
begin
  begin
    update public.training_logs set details = jsonb_set(details, '{structure}', bad) where id = v_log;
    assert false, 'B: a change of structure is checked, whoever writes';
  exception when others then assert sqlerrm = 'SESSION_STRUCTURE_INVALID', 'B: ' || sqlerrm; end;
  -- A structure written before this migration, whatever it is, does not block the correction of the rest.
  alter table public.training_logs disable trigger titan_training_structure_update;
  update public.training_logs set details = jsonb_set(details, '{structure}', bad) where id = v_log;
  alter table public.training_logs enable trigger titan_training_structure_update;
  update public.training_logs set details = jsonb_set(details, '{note}', '"ailleurs"') where id = v_log;
  assert (select details ->> 'note' = 'ailleurs' from public.training_logs where id = v_log), 'B: the rest can still change';
  update public.training_logs set details = details - 'structure' where id = v_log;
end $$;

-- C. The library.
create function pg_temp.ms(p interval) returns numeric language sql stable as $f$ select floor(extract(epoch from now() + p) * 1000) $f$;
create function pg_temp.tpl(p_id uuid, p_title text, p_at interval, p_structure jsonb default '{"v":1,"parts":[{"sport":"running","plan":{"min":30}}]}') returns jsonb language sql stable as $f$
  select jsonb_build_object('do', 'template', 'id', p_id, 'title', p_title, 'structure', p_structure, 'at', pg_temp.ms(p_at)) $f$;
create function pg_temp.exo(p_id uuid, p_name text, p_at interval, p_more jsonb default '{}') returns jsonb language sql stable as $f$
  select jsonb_build_object('do', 'exercise', 'id', p_id, 'name', p_name, 'muscle', 'jambes', 'equipment', 'machine', 'kind', 'weighted', 'note', '', 'at', pg_temp.ms(p_at)) || p_more $f$;
create function pg_temp.rem(p_do text, p_id uuid, p_at interval) returns jsonb language sql stable as $f$ select jsonb_build_object('do', p_do, 'id', p_id, 'at', pg_temp.ms(p_at)) $f$;
create function pg_temp.save(variadic p_ops jsonb[]) returns jsonb language sql volatile as $f$ select public.titan_session_library_save_v1(to_jsonb(p_ops)) $f$;
create function pg_temp.titles(p jsonb) returns text language sql immutable as $f$ select coalesce(string_agg(t ->> 'title', '|' order by i), '') from jsonb_array_elements(coalesce(p -> 'library', p) -> 'templates') with ordinality x(t, i) $f$;

set local role authenticated;
do $$
declare a uuid := current_setting('titan.ss_a')::uuid; t uuid[]; e uuid := gen_random_uuid(); x uuid := gen_random_uuid(); r jsonb; full_plan jsonb; chain jsonb; one jsonb; i integer; bad jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select array_agg(gen_random_uuid()) into t from generate_series(1, 30);
  assert public.titan_session_library_v1() = '{"v":1,"templates":[],"exercises":[],"limits":{"templates":5,"exercises":100}}'::jsonb, 'C: empty at first: ' || public.titan_session_library_v1()::text;
  select j #> '{valides,1,s}' into full_plan from qa_cases;
  r := pg_temp.save(pg_temp.tpl(t[1], '  Jambes   du lundi ', '-10 minutes', full_plan), pg_temp.tpl(t[2], 'Footing', '-9 minutes'), pg_temp.exo(e, 'Presse inclinée', '-9 minutes', '{"note":"  siège  au cran 4 "}'));
  assert r -> 'refused' = '[]'::jsonb and pg_temp.titles(r) = 'Footing|Jambes du lundi', 'C: the latest first, spaces tidied: ' || r::text;
  assert r #> '{library,templates,1,structure}' = full_plan and r #>> '{library,templates,1,id}' = t[1]::text, 'C: the structure as sent';
  assert (r #> '{library,exercises,0}') - 'updated_at' = jsonb_build_object('id', e, 'name', 'Presse inclinée', 'muscle', 'jambes', 'equipment', 'machine', 'kind', 'weighted', 'note', 'siège au cran 4'), 'C: the exercise: ' || r::text;
  assert r -> 'library' = public.titan_session_library_v1(), 'C: the answer is what a reading gives';

  -- The latest change wins, whatever the order of arrival. Sent twice, the same change is the same.
  r := pg_temp.save(pg_temp.tpl(t[1], 'Ancien nom', '-20 minutes'));
  assert r -> 'refused' = jsonb_build_array(jsonb_build_object('id', t[1], 'code', 'OLDER')) and pg_temp.titles(r) = 'Footing|Jambes du lundi', 'C: an older change is left aside, and it is said: ' || r::text;
  one := pg_temp.tpl(t[1], 'Jambes', '-5 minutes');
  assert pg_temp.titles(pg_temp.save(one)) = 'Footing|Jambes' and pg_temp.titles(pg_temp.save(one)) = 'Footing|Jambes', 'C: a later one replaces it, in its place';
  -- A clock a year ahead counts as now: it does not lock the template.
  r := pg_temp.save(pg_temp.tpl(t[2], 'Demain', '1 year'));
  assert (r #>> '{library,templates,0,updated_at}')::timestamptz <= now(), 'C: never later than now';
  assert pg_temp.titles(pg_temp.save(pg_temp.tpl(t[2], 'Footing', '0'))) = 'Footing|Jambes', 'C: and the next change goes through';

  -- Removed: nothing left to read, not brought back by a device that was offline, brought back by « Annuler ».
  r := pg_temp.save(pg_temp.rem('template_remove', t[1], '-4 minutes'), pg_temp.rem('exercise_remove', e, '-4 minutes'), pg_temp.rem('template_remove', t[9], '0'));
  assert pg_temp.titles(r) = 'Footing' and r #> '{library,exercises}' = '[]'::jsonb and r -> 'refused' = '[]'::jsonb, 'C: removed: ' || r::text;
  r := pg_temp.save(pg_temp.tpl(t[1], 'Jambes', '-6 minutes'), pg_temp.rem('template_remove', t[1], '-6 minutes'));
  assert pg_temp.titles(r) = 'Footing' and r -> 'refused' = jsonb_build_array(jsonb_build_object('id', t[1], 'code', 'OLDER')), 'C: an older change does not bring it back, and it is said once: ' || r::text;
  assert pg_temp.titles(pg_temp.save(pg_temp.tpl(t[1], 'Jambes', '-3 minutes', full_plan))) = 'Footing|Jambes', 'C: « Annuler » does, in its place';
  -- « Strength, then running »: the parts without a target stay in the template.
  select c.v -> 's' into chain from qa_cases, jsonb_array_elements(j -> 'valides') c(v) where jsonb_path_exists(c.v, '$.s.parts[*] ? (@.sport == "transition" && !exists(@.plan) && !exists(@.done))');
  r := pg_temp.save(pg_temp.tpl(t[1], 'Jambes', '-2 minutes', chain));
  assert jsonb_array_length(chain -> 'parts') = 3 and r -> 'refused' = '[]'::jsonb and r #> '{library,templates,1,structure}' = chain, 'C: a part without a target: ' || r::text;
  assert jsonb_array_length(pg_temp.save(pg_temp.exo(e, 'Presse', '-3 minutes')) #> '{library,exercises}') = 1, 'C: the exercise too';

  -- Five templates. The sixth is refused, the rest of the same call goes through; a place made in the call is a place.
  r := pg_temp.save(pg_temp.tpl(t[3], 'T3', '-2 minutes'), pg_temp.tpl(t[4], 'T4', '-2 minutes'), pg_temp.tpl(t[5], 'T5', '-2 minutes'), pg_temp.tpl(t[6], 'T6', '-2 minutes'), pg_temp.tpl(t[5], 'T5 bis', '-1 minute'));
  assert r -> 'refused' = jsonb_build_array(jsonb_build_object('id', t[6], 'code', 'FULL')) and pg_temp.titles(r) = 'T5 bis|T4|T3|Footing|Jambes', 'C: five: ' || r::text;
  r := pg_temp.save(pg_temp.rem('template_remove', t[3], '-1 minute'), pg_temp.tpl(t[6], 'T6', '-1 minute'));
  assert r -> 'refused' = '[]'::jsonb and pg_temp.titles(r) = 'T6|T5 bis|T4|Footing|Jambes', 'C: one leaves, one comes: ' || r::text;
  assert pg_temp.save(pg_temp.tpl(t[3], 'T3', '0')) -> 'refused' = jsonb_build_array(jsonb_build_object('id', t[3], 'code', 'FULL')), 'C: « Annuler » without a place is refused';

  -- One change that is not one does not stop the others.
  foreach bad in array array[
    pg_temp.tpl(t[7], '   ', '0'), pg_temp.tpl(t[7], repeat('x', 61), '0'), pg_temp.tpl(t[7], 'Fait', '0', '{"v":1,"parts":[{"sport":"running","done":{"min":30}}]}'),
    pg_temp.tpl(t[7], 'Fait', '0', '{"v":1,"parts":[{"sport":"muscu_gym","blocks":[{"name":"Squat","sets":[{"plan":{"reps":6},"done":{"reps":6}}]}]}]}'),
    pg_temp.tpl(t[7], 'Vide', '0', '{"v":1,"parts":[]}'), pg_temp.tpl(t[7], 'Rien', '0') - 'structure', pg_temp.tpl(t[7], 'Quand', '0') - 'at', pg_temp.tpl(t[7], 'Quand', '0') || '{"at":"hier"}',
    pg_temp.tpl(t[7], 'Quand', '0') || '{"at":-1}', pg_temp.tpl(t[7], 'Quoi', '0') || '{"do":"templates"}', pg_temp.tpl(t[7], 'Quoi', '0') || '{"title":["Quoi"]}',
    pg_temp.exo(t[7], '', '0'), pg_temp.exo(t[7], repeat('x', 81), '0'), pg_temp.exo(t[7], 'Muscle', '0', '{"muscle":"mollets"}'), pg_temp.exo(t[7], 'Matériel', '0', '{"equipment":"bidon"}'),
    pg_temp.exo(t[7], 'Genre', '0', '{"kind":"effort"}'), pg_temp.exo(t[7], 'Note', '0', jsonb_build_object('note', repeat('x', 201)))] loop
    r := pg_temp.save(bad, pg_temp.exo(e, 'Presse ' || length(bad::text), '0'));
    assert r -> 'refused' = jsonb_build_array(jsonb_build_object('id', t[7], 'code', 'INVALID')) and r #>> '{library,exercises,0,name}' = 'Presse ' || length(bad::text), 'C: invalid: ' || bad::text || ' → ' || r::text;
  end loop;
  assert pg_temp.save('{"do":"template"}', '"x"', '{"do":"exercise","id":"ABC"}') -> 'refused' = '[{"id":null,"code":"INVALID"},{"id":null,"code":"INVALID"},{"id":"ABC","code":"INVALID"}]'::jsonb, 'C: without an identifier';
  assert jsonb_array_length(public.titan_session_library_v1() -> 'templates') = 5 and jsonb_array_length(public.titan_session_library_v1() -> 'exercises') = 1, 'C: nothing of these was kept';

  -- 100 exercises.
  for i in 0..4 loop
    r := public.titan_session_library_save_v1((select jsonb_agg(pg_temp.exo(gen_random_uuid(), 'Exercice ' || (i * 20 + n), '0')) from generate_series(1, 20) n));
  end loop;
  assert jsonb_array_length(r #> '{library,exercises}') = 100 and jsonb_array_length(r -> 'refused') = 1 and r #>> '{refused,0,code}' = 'FULL', 'C: one hundred exercises: ' || (r ->> 'refused');
  perform set_config('titan.ss_t', array_to_string(t, ','), true);
end $$;

-- TITAN+: twenty; ended: the twenty stay and can change, the list does not grow.
reset role;
do $$
declare a uuid := current_setting('titan.ss_a')::uuid; t uuid[] := string_to_array(current_setting('titan.ss_t'), ',')::uuid[]; r jsonb; declared jsonb;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.titan_apply_entitlement_v1(a, 'google_play', 'library-plus-0123456789', true, 'active', 'verify', now() - interval '1 minute', null, 'titan01', null, now() + interval '1 month', now() + interval '1 month');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  r := public.titan_session_library_save_v1((select jsonb_agg(pg_temp.tpl(t[n], 'P' || n, '0')) from generate_series(10, 25) n));
  assert jsonb_array_length(r #> '{library,templates}') = 20 and jsonb_array_length(r -> 'refused') = 1 and r #>> '{library,limits,templates}' = '20', 'C: twenty with TITAN+: ' || (r ->> 'refused');
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.titan_apply_entitlement_v1(a, 'google_play', 'library-plus-0123456789', false, 'expired', 'rtdn:13', now(), null, 'titan01', null, null, now());
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  r := pg_temp.save(pg_temp.tpl(t[10], 'Corrigé', '0'), pg_temp.rem('template_remove', t[11], '0'), pg_temp.tpl(t[12], 'P12', '0'), pg_temp.tpl(t[26], 'De plus', '0'));
  assert jsonb_array_length(r #> '{library,templates}') = 19 and r #>> '{library,limits,templates}' = '5' and pg_temp.titles(r) like '%Corrigé%'
     and r -> 'refused' = jsonb_build_array(jsonb_build_object('id', t[26], 'code', 'FULL')), 'C: TITAN+ ended: ' || (r ->> 'refused') || pg_temp.titles(r);
  -- What is left of a removed one: its identifier and its date, for 90 days (the daily purge).
  assert (select title = '' and structure is null from private.titan_session_templates where user_id = a and id = t[11]), 'C: the content is erased';
  assert (private.titan_purge_expired_data_v1() ->> 'session_templates_removed')::integer = 0, 'C: kept for now';
  update private.titan_session_templates set updated_at = now() - interval '91 days' where user_id = a and id in (t[11], t[13]);
  insert into private.titan_custom_exercises(user_id, id, name, removed, updated_at) values (a, gen_random_uuid(), '', true, now() - interval '91 days');
  declared := private.titan_purge_expired_data_v1();
  assert (declared ->> 'session_templates_removed')::integer = 1 and (declared ->> 'custom_exercises_removed')::integer = 1
     and not exists (select 1 from private.titan_session_templates where user_id = a and id = t[11]), 'C: then nothing: ' || declared::text;
  assert exists (select 1 from private.titan_session_templates where user_id = a and id = t[13]), 'C: a template that is kept has no age';
  insert into private.titan_custom_exercises(user_id, id, name, removed, updated_at) select a, gen_random_uuid(), '', true, now() - make_interval(mins => n) from generate_series(1, 230) n;
  perform pg_temp.save(pg_temp.tpl(t[10], 'Corrigé', '0'));
  assert (select count(*) from private.titan_custom_exercises where user_id = a and removed) = 200, 'C: the last 200 at most';
end $$;

-- D. Who may do what.
do $$
declare a uuid := current_setting('titan.ss_a')::uuid; b uuid := current_setting('titan.ss_b')::uuid; t uuid[] := string_to_array(current_setting('titan.ss_t'), ',')::uuid[]; tab text; who text; r jsonb; mine jsonb; ops jsonb;
begin
  foreach tab in array array['private.titan_session_templates', 'private.titan_custom_exercises'] loop
    assert (select relrowsecurity from pg_class where oid = tab::regclass), 'D: row level security: ' || tab;
    foreach who in array array['anon', 'authenticated'] loop
      assert not has_table_privilege(who, tab, 'select, insert, update, delete, truncate'), 'D: no direct access: ' || who || ' ' || tab;
    end loop;
  end loop;
  assert not has_function_privilege('anon', 'public.titan_session_library_v1()', 'execute') and not has_function_privilege('anon', 'public.titan_session_library_save_v1(jsonb)', 'execute'), 'D: not for a visitor without session';
  -- The same identifiers in another account are other templates.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  mine := public.titan_session_library_v1();
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  r := pg_temp.save(pg_temp.tpl(t[1], 'À moi', '0'), pg_temp.rem('template_remove', t[2], '0'));
  assert pg_temp.titles(r) = 'À moi' and r #> '{library,exercises}' = '[]'::jsonb, 'D: only mine: ' || r::text;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  assert public.titan_session_library_v1() = mine, 'D: the other account did not move';
  -- 1 to 20 changes.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  foreach ops in array array['[]'::jsonb, '{}'::jsonb, 'null'::jsonb, null, (select jsonb_agg(pg_temp.exo(gen_random_uuid(), 'E' || n, '0')) from generate_series(1, 21) n)] loop
    begin perform public.titan_session_library_save_v1(ops); assert false, 'D: accepted: ' || coalesce(left(ops::text, 40), 'null');
    exception when others then assert sqlerrm = 'OPERATIONS_INVALID' and sqlstate = '22023', 'D: ' || sqlerrm; end;
  end loop;
  -- The hourly limit.
  insert into private.titan_rate_events(user_id, bucket) select b, 'session_library' from generate_series(1, 240);
  begin perform pg_temp.save(pg_temp.tpl(t[1], 'Encore', '0')); assert false, 'D: no limit';
  exception when others then assert sqlerrm = 'RATE_LIMITED' and sqlstate = 'PT429', 'D: ' || sqlerrm; end;
  assert pg_temp.titles(public.titan_session_library_v1()) = 'À moi', 'D: reading stays open';
end $$;
set local role authenticated;
do $$
begin
  -- Suspended: reads what it has, writes nothing. No session: nothing at all.
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('titan.ss_c'), 'role', 'authenticated')::text, true);
  assert jsonb_array_length(public.titan_session_library_v1() -> 'templates') = 0, 'D: reading';
  begin perform public.titan_session_library_save_v1('[{"do":"template_remove","id":"7d444840-9dc0-41d1-b245-5ffdce74fad2","at":1}]'); assert false, 'D: a suspended account wrote';
  exception when others then assert sqlerrm = 'PROFILE_UNAVAILABLE' and sqlstate = '42501', 'D: ' || sqlerrm; end;
  perform set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  begin perform public.titan_session_library_v1(); assert false, 'D: read without a session';
  exception when others then assert sqlerrm = 'AUTH_REQUIRED' and sqlstate = '42501', 'D: ' || sqlerrm; end;
  begin perform public.titan_session_library_save_v1('[]'); assert false, 'D: written without a session';
  exception when others then assert sqlerrm = 'AUTH_REQUIRED' and sqlstate = '42501', 'D: ' || sqlerrm; end;
end $$;

-- E. The export and the deletion.
do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('titan.ss_a'), 'role', 'authenticated')::text, true);
  r := public.export_own_data();
  assert jsonb_array_length(r -> 'sessionTemplates') = 19 and jsonb_array_length(r -> 'customExercises') = 100, 'E: everything the account sees is in its export';
  assert (r #> '{sessionTemplates,0}') ?& array['id', 'title', 'structure', 'created_at', 'updated_at'] and not (r #> '{sessionTemplates,0}') ? 'user_id', 'E: ' || (r #>> '{sessionTemplates,0}');
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('titan.ss_d'), 'role', 'authenticated')::text, true);
  r := public.export_own_data();
  assert r -> 'sessionTemplates' = '[]'::jsonb and r -> 'customExercises' = '[]'::jsonb, 'E: nothing of the others';
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('titan.ss_a'), 'role', 'authenticated')::text, true);
  perform public.delete_own_account();
end $$;
reset role;
do $$
declare a uuid := current_setting('titan.ss_a')::uuid;
begin
  assert not exists (select 1 from private.titan_session_templates where user_id = a) and not exists (select 1 from private.titan_custom_exercises where user_id = a), 'E: erased with the account';
  assert exists (select 1 from private.titan_session_templates where user_id = current_setting('titan.ss_b')::uuid), 'E: the other account keeps its own';
end $$;
rollback;
