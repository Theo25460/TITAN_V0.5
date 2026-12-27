-- Mission N7 (migration 20270105160100) — performance laboratory. Synthetic accounts, invented positions, full rollback.
-- A. A summary: the shared cases of tests/fixtures/resume-trace.json (copied below; tests/labo-sql.test.mjs compares the copy).
-- B. The layout: empty at first, saved with its revision, never over another device's; the compositions and the report belong to TITAN+.
-- C. The summaries: only one's own traces, no heart rate the trace does not carry; they follow the trace.
-- D. The sleep given to a coach is read back to the athlete only.
-- E. Who may do what; the export and the deletion of the account.
begin;
create temporary table qa_cases as select $cases$
{"valides": [
    {"nom": "complet", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {"1": 260, "5": 1010, "60": 10150}, "puissance": {"5": 310}, "pente": [[-4, 900, 260], [0, 6000, 2000], [4, 800, 330]], "coeur": {"fc": 148.2, "vit": 2.9, "sxx": 812.5, "sxy": 14.2, "n": 44, "part": 0.98}}},
    {"nom": "sans capteur", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": null}},
    {"nom": "cœur non gardé, faute d'accord", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {"1": 260}, "puissance": null, "pente": []}},
    {"nom": "cœur entendu, trop court pour une minute", "r": {"v": 1, "secondes": 700, "metres": 2000, "efforts": {"1": 260}, "puissance": null, "pente": null, "coeur": {"fc": null, "vit": null, "sxx": 0, "sxy": 0, "n": 0, "part": 0.4}}},
    {"nom": "les bornes", "r": {"v": 1, "secondes": 1, "metres": 0, "efforts": {"90": 0}, "puissance": {"90": 3000}, "pente": [[-40, 0, 0], [40, 0, 0]], "coeur": {"fc": 25, "vit": 60, "sxx": 0, "sxy": -5, "n": 1, "part": 1}}}
],
"refuses": [
    {"nom": "version inconnue", "r": {"v": 2, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": null}},
    {"nom": "clé de plus", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": null, "lieu": [4500000, 600000]}},
    {"nom": "clé absente", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null}},
    {"nom": "sans durée", "r": {"v": 1, "secondes": 0, "metres": 10200, "efforts": {}, "puissance": null, "pente": null}},
    {"nom": "durée en texte", "r": {"v": 1, "secondes": "3600", "metres": 10200, "efforts": {}, "puissance": null, "pente": null}},
    {"nom": "effort nul", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": null, "puissance": null, "pente": null}},
    {"nom": "durée d'effort inconnue", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {"7": 900}, "puissance": null, "pente": null}},
    {"nom": "effort négatif", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {"5": -1}, "puissance": null, "pente": null}},
    {"nom": "puissance hors bornes", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": {"5": 3001}, "pente": null}},
    {"nom": "pente hors bornes", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": [[42, 100, 50]]}},
    {"nom": "pente à deux nombres", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": [[4, 100]]}},
    {"nom": "pente en texte", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": [["4", 100, 50]]}},
    {"nom": "pente qui n'est pas une liste", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": {"4": 100}}},
    {"nom": "cœur hors bornes", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": {"fc": 251, "vit": 2.9, "sxx": 1, "sxy": 1, "n": 4, "part": 1}}},
    {"nom": "cœur sans minute, avec une moyenne", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": {"fc": 140, "vit": 2.9, "sxx": 0, "sxy": 0, "n": 0, "part": 1}}},
    {"nom": "cœur avec une clé de plus", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": {"fc": 140, "vit": 2.9, "sxx": 1, "sxy": 1, "n": 4, "part": 1, "max": 190}}},
    {"nom": "cœur en liste", "r": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": [140]}},
    {"nom": "une liste", "r": []},
    {"nom": "rien", "r": null}
]}
$cases$::jsonb as c;
create function pg_temp.zz_as(p_user uuid) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true) $$;
create function pg_temp.zz_code(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return ''; exception when others then return sqlerrm; end $$;
create function pg_temp.zz_track(p_hr boolean) returns jsonb language sql as $$
  select jsonb_build_object('v', 2, 't0', 1793600000000, 'segs', '[[[4500000, 600000, 0, 1000], [4500100, 600100, 10, 1000], [4500200, 600200, 20, 1000]]]'::jsonb)
    || case when p_hr then '{"hr": [120, 121, 122]}'::jsonb else '{}'::jsonb end $$;
create function pg_temp.zz_layout(p jsonb default '{}') returns jsonb language sql as $$ select '{"v": 1, "sports": {}, "compositions": [], "bilan": null, "oubliees": []}'::jsonb || p $$;

-- A
do $$
declare v jsonb; n integer := 0;
begin
  for v in select e from qa_cases, jsonb_array_elements(c -> 'valides') e loop
    n := n + 1; assert private.titan_lab_summary_ok(v -> 'r'), 'A: accepted: ' || (v ->> 'nom');
  end loop;
  for v in select e from qa_cases, jsonb_array_elements(c -> 'refuses') e loop
    n := n + 1; assert private.titan_lab_summary_ok(v -> 'r') is false, 'A: refused: ' || (v ->> 'nom');
  end loop;
  assert n = 24, 'A: every shared case was read';
  assert private.titan_lab_summary_ok(null) is false, 'A: nothing';
end $$;

-- B to E
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r jsonb; ex jsonb; who text; tab text;
  full_ jsonb := (select c #> '{valides,0,r}' from qa_cases); bare jsonb := (select c #> '{valides,1,r}' from qa_cases);
  c1 jsonb := '{"id": "7d444840-9dc0-41d1-b245-5ffdce74fad1", "nom": "Une", "def": {"x": "jour", "y": "duree"}}'; c2 jsonb := '{"id": "7d444840-9dc0-41d1-b245-5ffdce74fad2", "nom": "Deux", "def": {"x": "mois", "y": "duree"}}';
  ra uuid; rb uuid; rc uuid; link uuid; link2 uuid; week date := date_trunc('week', now())::date;
begin
  insert into auth.users(id, raw_user_meta_data) values (a, '{}'), (b, '{}');

  -- B
  perform pg_temp.zz_as(a);
  assert public.titan_lab_state_v1() = '{"layout": null, "revision": 0, "points": []}'::jsonb, 'B: empty at first: ' || public.titan_lab_state_v1()::text;
  r := public.titan_lab_layout_save_v1(pg_temp.zz_layout('{"sports": {"running": {"ordre": ["charge"], "semaines": 12, "quand": 5}}}'), 0);
  assert r = '{"saved": true, "revision": 1}'::jsonb, 'B: saved: ' || r::text;
  assert public.titan_lab_state_v1() #>> '{layout,sports,running,semaines}' = '12' and public.titan_lab_state_v1() -> 'revision' = '1'::jsonb, 'B: read back';
  r := public.titan_lab_layout_save_v1(pg_temp.zz_layout(), 0);
  assert r = '{"saved": false, "revision": 1}'::jsonb and public.titan_lab_state_v1() #>> '{layout,sports,running,semaines}' = '12', 'B: an old revision writes nothing';
  assert public.titan_lab_layout_save_v1(pg_temp.zz_layout(), null) = '{"saved": false, "revision": 1}'::jsonb, 'B: no revision writes nothing';
  -- Without TITAN+: the order is kept, a composition and a report are not.
  r := public.titan_lab_layout_save_v1(pg_temp.zz_layout(jsonb_build_object('sports', '{"tous": {"ordre": ["jours"], "semaines": 52}}'::jsonb, 'compositions', jsonb_build_array(c1), 'bilan', '{"question": "charge", "sport": "tous", "commentaire": "Mot"}'::jsonb)), 1);
  assert r = '{"saved": true, "revision": 2}'::jsonb and public.titan_lab_state_v1() #> '{layout,compositions}' = '[]'::jsonb and public.titan_lab_state_v1() #> '{layout,bilan}' = 'null'::jsonb
     and public.titan_lab_state_v1() #>> '{layout,sports,tous,semaines}' = '52', 'B: without TITAN+';
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.titan_apply_entitlement_v1(a, 'google_play', 'labo-plus-0123456789', true, 'active', 'verify', now() - interval '1 minute', null, 'titan01', null, now() + interval '1 month', now() + interval '1 month');
  perform pg_temp.zz_as(a);
  assert (select is_elite from public.profiles where id = a), 'B: the test account has TITAN+';
  r := public.titan_lab_layout_save_v1(pg_temp.zz_layout(jsonb_build_object('compositions', jsonb_build_array(c1, c2), 'bilan', '{"question": "charge", "sport": "tous", "commentaire": "Mot"}'::jsonb)), 2);
  assert public.titan_lab_state_v1() #> '{layout,compositions}' = jsonb_build_array(c1, c2) and public.titan_lab_state_v1() #>> '{layout,bilan,commentaire}' = 'Mot', 'B: with TITAN+';
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.titan_apply_entitlement_v1(a, 'google_play', 'labo-plus-0123456789', false, 'expired', 'rtdn:13', now(), null, 'titan01', null, null, now());
  perform pg_temp.zz_as(a);
  r := public.titan_lab_layout_save_v1(pg_temp.zz_layout(jsonb_build_object('compositions', jsonb_build_array(c2 || '{"nom": "Changée"}'::jsonb, c1 || '{"id": "7d444840-9dc0-41d1-b245-5ffdce74fad3"}'::jsonb))), 3);
  assert (r ->> 'saved')::boolean and public.titan_lab_state_v1() #> '{layout,compositions}' = jsonb_build_array(c2) and public.titan_lab_state_v1() #>> '{layout,bilan,commentaire}' = 'Mot',
    'B: TITAN+ ended: one removed, none changed, none added: ' || (public.titan_lab_state_v1() -> 'layout')::text;
  for r in select value from jsonb_array_elements(jsonb_build_array('null'::jsonb, '[]'::jsonb, '{}'::jsonb, pg_temp.zz_layout('{"v": 2}'), pg_temp.zz_layout('{"plus": 1}'), pg_temp.zz_layout('{"sports": []}'), pg_temp.zz_layout('{"bilan": "x"}'),
      pg_temp.zz_layout() - 'bilan', pg_temp.zz_layout() - 'compositions', pg_temp.zz_layout(jsonb_build_object('compositions', (select jsonb_agg(c1) from generate_series(1, 11)))),
      pg_temp.zz_layout(jsonb_build_object('oubliees', (select jsonb_agg('x'::text) from generate_series(1, 41)))), pg_temp.zz_layout(jsonb_build_object('sports', (select jsonb_object_agg('s' || i, '{}'::jsonb) from generate_series(1, 41) i))),
      pg_temp.zz_layout(jsonb_build_object('bilan', jsonb_build_object('commentaire', repeat('x', 601)))), pg_temp.zz_layout(jsonb_build_object('sports', jsonb_build_object('running', repeat('x', 70000)))))) loop
    assert pg_temp.zz_code(format('select public.titan_lab_layout_save_v1(%L::jsonb, 4)', r)) = 'LAYOUT_INVALID', 'B: refused: ' || left(r::text, 90);
  end loop;
  assert pg_temp.zz_code('select public.titan_lab_layout_save_v1(null, 4)') = 'LAYOUT_INVALID' and public.titan_lab_state_v1() -> 'revision' = '4'::jsonb, 'B: and writes nothing';

  -- C
  ra := (public.titan_route_save_v1('labo-aaaa-0001', 'running', now() - interval '2 days', 100, 20, null, pg_temp.zz_track(true)) ->> 'id')::uuid;
  rb := (public.titan_route_save_v1('labo-aaaa-0002', 'running', now() - interval '9 days', 100, 20, null, pg_temp.zz_track(false)) ->> 'id')::uuid;
  rc := (public.titan_route_save_v1('labo-aaaa-0003', 'running', now() - interval '3 days', 100, 20, null, pg_temp.zz_track(true)) ->> 'id')::uuid;
  update private.titan_routes set event_id = 'seance-aaaa-0001' where id in (ra, rc);
  update private.titan_routes set event_id = 'seance-aaaa-0002' where id = rb;
  r := public.titan_lab_summaries_save_v1(jsonb_build_array(jsonb_build_object('event', 'seance-aaaa-0001', 'resume', full_), jsonb_build_object('event', 'seance-aaaa-0002', 'resume', full_), jsonb_build_object('event', 'seance-aaaa-0009', 'resume', bare)));
  assert r = '{"saved": 2}'::jsonb, 'C: a session without a trace is left aside: ' || r::text;
  assert (select array_agg(route_id order by route_id) from private.titan_lab_summaries where user_id = a) = (select array_agg(x order by x) from unnest(array[ra, rb]) x), 'C: the last trace of the session';
  assert public.titan_lab_summaries_v1() = jsonb_build_object('seance-aaaa-0001', full_, 'seance-aaaa-0002', full_ - 'coeur'), 'C: no heart rate the trace does not carry';
  assert public.titan_lab_summaries_v1(now() - interval '5 days') = jsonb_build_object('seance-aaaa-0001', full_), 'C: from a date';
  perform public.titan_lab_summaries_save_v1(jsonb_build_array(jsonb_build_object('event', 'seance-aaaa-0002', 'resume', full_), jsonb_build_object('event', 'seance-aaaa-0002', 'resume', bare)));
  assert public.titan_lab_summaries_v1() -> 'seance-aaaa-0002' = bare, 'C: sent twice, the last one; and « no heart rate » is said';
  -- Another account neither reads nor writes them.
  perform pg_temp.zz_as(b);
  assert public.titan_lab_summaries_v1() = '{}'::jsonb and public.titan_lab_state_v1() -> 'layout' = 'null'::jsonb, 'C: nothing of a';
  assert public.titan_lab_summaries_save_v1(jsonb_build_array(jsonb_build_object('event', 'seance-aaaa-0001', 'resume', bare))) = '{"saved": 0}'::jsonb, 'C: not the trace of someone else';
  perform pg_temp.zz_as(a);
  assert public.titan_lab_summaries_v1() -> 'seance-aaaa-0001' = full_, 'C: unchanged';
  for r in select value from jsonb_array_elements(jsonb_build_array('{}'::jsonb, '[]'::jsonb, '[1]'::jsonb, '[{"event": "seance-aaaa-0001"}]'::jsonb, jsonb_build_array(jsonb_build_object('event', 1, 'resume', bare)),
      jsonb_build_array(jsonb_build_object('event', 'seance-aaaa-0001', 'resume', bare || '{"v": 2}'::jsonb)), (select jsonb_agg(jsonb_build_object('event', 'seance-aaaa-0001', 'resume', bare)) from generate_series(1, 41)))) loop
    assert pg_temp.zz_code(format('select public.titan_lab_summaries_save_v1(%L::jsonb)', r)) = 'SUMMARIES_INVALID', 'C: refused: ' || left(r::text, 90);
  end loop;
  assert pg_temp.zz_code('select public.titan_lab_summaries_save_v1(null)') = 'SUMMARIES_INVALID', 'C: nothing';
  -- The consent is withdrawn: the traces lose their heart rate, the summaries too, and a late save does not bring it back.
  perform public.titan_routes_health_v1(true);
  assert public.titan_lab_summaries_v1() = jsonb_build_object('seance-aaaa-0001', full_ - 'coeur', 'seance-aaaa-0002', bare - 'coeur') or public.titan_lab_summaries_v1() = jsonb_build_object('seance-aaaa-0001', full_ - 'coeur', 'seance-aaaa-0002', bare),
    'C: withdrawn: ' || public.titan_lab_summaries_v1()::text;
  perform public.titan_lab_summaries_save_v1(jsonb_build_array(jsonb_build_object('event', 'seance-aaaa-0001', 'resume', full_)));
  assert not public.titan_lab_summaries_v1() -> 'seance-aaaa-0001' ? 'coeur', 'C: nor by a late save';
  -- A name does not touch the summary; another track makes it false; a removed trace takes it away.
  perform public.titan_route_rename_v1(ra, 'Le lac');
  assert public.titan_lab_summaries_v1() ? 'seance-aaaa-0001', 'C: a name changes nothing';
  update private.titan_routes set track = jsonb_set(track, '{segs,0,1,2}', '12') where id = ra;
  assert not public.titan_lab_summaries_v1() ? 'seance-aaaa-0001', 'C: another track';
  perform public.titan_route_delete_v1(rb);
  assert not exists (select 1 from private.titan_lab_summaries where user_id = a), 'C: a removed trace';
  perform public.titan_lab_summaries_save_v1(jsonb_build_array(jsonb_build_object('event', 'seance-aaaa-0001', 'resume', bare)));

  -- D. Two coaches the same week: the last answer. b is one of the coaches, and reads nothing here.
  insert into public.coach_links(coach_id, athlete_id, since_date) values (b, a, current_date - 900) returning id into link;
  insert into private.titan_coach_checkins(link_id, week_start, scores, shared) values (link, week, '{"sleep": 4, "energy": 2}', false), (link, week - 7, '{"energy": 2}', true), (link, week - 14, '{"sleep": 2}', true), (link, week - 700, '{"sleep": 1}', true);
  assert public.titan_lab_state_v1() -> 'points' = jsonb_build_array(jsonb_build_object('week', week - 14, 'sleep', 2), jsonb_build_object('week', week, 'sleep', 4)), 'D: ' || (public.titan_lab_state_v1() -> 'points')::text;
  perform pg_temp.zz_as(b);
  assert public.titan_lab_state_v1() -> 'points' = '[]'::jsonb, 'D: not to the coach';

  -- E
  foreach tab in array array['private.titan_lab_layouts', 'private.titan_lab_summaries'] loop
    assert (select relrowsecurity from pg_class where oid = tab::regclass), 'E: row level security: ' || tab;
    foreach who in array array['anon', 'authenticated'] loop
      assert not has_table_privilege(who, tab, 'select') and not has_table_privilege(who, tab, 'insert') and not has_table_privilege(who, tab, 'update') and not has_table_privilege(who, tab, 'delete'), 'E: no direct access: ' || tab;
    end loop;
  end loop;
  foreach tab in array array['public.titan_lab_state_v1()', 'public.titan_lab_layout_save_v1(jsonb,integer)', 'public.titan_lab_summaries_v1(timestamptz)', 'public.titan_lab_summaries_save_v1(jsonb)'] loop
    assert has_function_privilege('authenticated', tab, 'execute') and not has_function_privilege('anon', tab, 'execute'), 'E: ' || tab;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  foreach tab in array array['titan_lab_state_v1()', 'titan_lab_layout_save_v1(''{}'', 0)', 'titan_lab_summaries_v1()', 'titan_lab_summaries_save_v1(''[]'')'] loop
    assert pg_temp.zz_code('select public.' || tab) = 'AUTH_REQUIRED', 'E: a visitor: ' || tab;
  end loop;
  ex := private.titan_export_extras_v1(a);
  assert ex #> '{labLayout,layout,compositions}' = jsonb_build_array(c2) and ex #> '{labSummaries,0,resume}' = bare and ex #>> '{labSummaries,0,event_id}' = 'seance-aaaa-0001' and ex ? 'routes' and ex ? 'sessionTemplates', 'E: the export';
  assert private.titan_export_extras_v1(b) -> 'labLayout' = 'null'::jsonb and private.titan_export_extras_v1(b) -> 'labSummaries' = '[]'::jsonb, 'E: an empty export';
  update public.profiles set is_suspended = true where id = a;
  perform pg_temp.zz_as(a);
  assert public.titan_lab_state_v1() -> 'revision' = '4'::jsonb and pg_temp.zz_code('select public.titan_lab_layout_save_v1(''{}'', 4)') = 'PROFILE_UNAVAILABLE'
     and pg_temp.zz_code('select public.titan_lab_summaries_save_v1(''[]'')') = 'PROFILE_UNAVAILABLE', 'E: a suspended account reads and does not write';
  delete from auth.users where id = a;
  assert not exists (select 1 from private.titan_lab_layouts where user_id = a) and not exists (select 1 from private.titan_lab_summaries where user_id = a), 'E: gone with the account';
end $$;
rollback;
