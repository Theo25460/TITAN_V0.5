-- Mission N3 (migration 20270103010100) — trace version 2. Synthetic accounts, invented positions, full rollback.
-- A. The format: the shared cases of tests/fixtures/trace-v2.json (copied below; tests/trace-sql.test.mjs compares the copy), then the sizes.
-- B. A version 2 trace is kept as sent, by both save functions, and read back; a version 1 trace is judged as before.
-- C. The heart rate of the traces: counted, then erased, for the caller only, without losing the trace.
-- D. Who may do what: visitor, another account, no direct access to the check.
-- E. The export carries the columns, the deletion of the account takes them away.
begin;
create temporary table qa_cases as select $cases$
{"valides":[
    {"nom": "version 1, comme avant", "n": 3, "t": {"v": 1, "t0": 1790000000000, "segs": [[[4500000, 600000, 0, 5000], [4500100, 600100, 10, null]], [[4500200, 600200, 30, 5010]]]}},
    {"nom": "version 2 sans rien de plus", "n": 2, "t": {"v": 2, "t0": 1790000000000, "segs": [[[4500000, 600000, 0, 5000], [4500100, 600100, 10, 5005]]]}},
    {"nom": "version 2 complète", "n": 4, "t": {"v": 2, "t0": 1790000000000, "segs": [[[4500000, 600000, 0, 5000], [4500100, 600100, 10, 5005]], [[4500200, 600200, 70, 5010], [4500300, 600300, 80, 5012]]], "hr": [120, 125, null, 131], "pw": [0, 210, 205, null], "cad": [0, 84, 85, 86], "laps": [{"i": 0, "j": 1, "src": "manuel"}, {"i": 1, "j": 3, "src": "auto"}], "pauses": [[10, 70]]}},
    {"nom": "une colonne vide de mesures", "n": 2, "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 0, null]]], "hr": [null, null]}},
    {"nom": "les bornes", "n": 2, "t": {"v": 2, "t0": 1, "segs": [[[9000000, 18000000, 0, null], [-9000000, -18000000, 1, null]]], "hr": [25, 250], "pw": [0, 3000], "cad": [0, 254], "laps": [], "pauses": []}}
],"refuses":[
    {"nom": "version inconnue", "t": {"v": 3, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]]}},
    {"nom": "clé inconnue", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "note": "x"}},
    {"nom": "colonne trop courte", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "hr": [120]}},
    {"nom": "colonne trop longue", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "pw": [120, 121, 122]}},
    {"nom": "cardio hors bornes", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "hr": [120, 251]}},
    {"nom": "puissance négative", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "pw": [120, -1]}},
    {"nom": "cadence à virgule", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "cad": [80, 80.5]}},
    {"nom": "cardio écrit en texte", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "hr": ["120", 121]}},
    {"nom": "colonne qui n'est pas une liste", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "hr": {"0": 120}}},
    {"nom": "tour hors de la trace", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "laps": [{"i": 0, "j": 2, "src": "auto"}]}},
    {"nom": "tour à l'envers", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "laps": [{"i": 1, "j": 0, "src": "auto"}]}},
    {"nom": "tour sans source connue", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "laps": [{"i": 0, "j": 1, "src": "montre"}]}},
    {"nom": "tour avec une clé de plus", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "laps": [{"i": 0, "j": 1, "src": "auto", "nom": "x"}]}},
    {"nom": "pause à l'envers", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "pauses": [[20, 10]]}},
    {"nom": "pause à trois nombres", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "pauses": [[10, 20, 30]]}},
    {"nom": "position hors de la Terre", "t": {"v": 2, "t0": 0, "segs": [[[9000001, 600000, 0, null], [4500100, 600100, 1, null]]]}},
    {"nom": "un point seul", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null]]]}},
    {"nom": "version 2 sans instant zéro", "t": {"v": 2, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]]}},
    {"nom": "altitude en texte", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, "5000"], [4500100, 600100, 1, null]]]}},
    {"nom": "colonne nulle", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "hr": null}},
    {"nom": "tours nuls", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null], [4500100, 600100, 1, null]]], "laps": null}},
    {"nom": "point à cinq valeurs", "t": {"v": 2, "t0": 0, "segs": [[[4500000, 600000, 0, null, 120], [4500100, 600100, 1, null, 121]]]}}
]}
$cases$::jsonb as c;
create function public.zz_as(p_user uuid) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true) $$;
create function public.zz_v2(p_n integer, p_hr boolean default true) returns jsonb language sql as $$
  select jsonb_build_object('v', 2, 't0', 1793600000000, 'segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4500000 + i * 4, 600000, i, 1000)) from generate_series(0, p_n - 1) i)),
    'pw', (select jsonb_agg(200 + i % 100) from generate_series(0, p_n - 1) i), 'laps', jsonb_build_array(jsonb_build_object('i', 0, 'j', p_n - 1, 'src', 'manuel')), 'pauses', '[[1, 2]]'::jsonb)
    || case when p_hr then jsonb_build_object('hr', (select jsonb_agg(120 + i % 60) from generate_series(0, p_n - 1) i)) else '{}'::jsonb end
$$;
create function public.zz_code(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return '';
exception when others then
  return sqlerrm;
end $$;

-- A
do $$
declare v jsonb; n integer := 0; k text;
begin
  for v in select e from qa_cases, jsonb_array_elements(c -> 'valides') e loop
    n := n + 1;
    assert private.titan_track_points_v2(v -> 't') = (v ->> 'n')::integer, 'accepted: ' || (v ->> 'nom');
  end loop;
  for v in select e from qa_cases, jsonb_array_elements(c -> 'refuses') e loop
    n := n + 1;
    k := public.zz_code(format('select private.titan_track_points_v2(%L::jsonb)', v -> 't'));
    assert k = 'BAD_TRACK', 'refused: ' || (v ->> 'nom') || ' / ' || k;
  end loop;
  assert n = 27, 'every shared case was read';
  assert private.titan_track_points_v2(public.zz_v2(3000)) = 3000, '3,000 points with their columns';
  assert public.zz_code('select private.titan_track_points_v2(public.zz_v2(3001))') = 'TRACK_TOO_LARGE', 'one point too many';
  assert public.zz_code($q$select private.titan_track_points_v2(public.zz_v2(10) || jsonb_build_object('laps', (select jsonb_agg(jsonb_build_object('i', 0, 'j', 1, 'src', 'auto')) from generate_series(1, 1001))))$q$) = 'BAD_TRACK', 'too many laps';
  assert public.zz_code($q$select private.titan_track_points_v2(public.zz_v2(10) || jsonb_build_object('pauses', (select jsonb_agg('[1, 2]'::jsonb) from generate_series(1, 1001))))$q$) = 'BAD_TRACK', 'too many pauses';
  assert public.zz_code('select private.titan_track_points_v2(null)') = 'BAD_TRACK', 'nothing';
end $$;

-- B to E
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r jsonb; got jsonb; ex jsonb; v1 jsonb;
begin
  insert into auth.users(id, raw_user_meta_data) values (a, '{}'), (b, '{}');
  perform public.zz_as(a);
  r := public.titan_route_save_v1('trace-aaaa-0001', 'running', now() - interval '1 hour', 5000, 1800, 42, public.zz_v2(60));
  assert (r ->> 'created')::boolean, 'a version 2 trace is saved';
  got := public.titan_route_get_v1((r ->> 'id')::uuid);
  assert got -> 'track' = public.zz_v2(60) and (got ->> 'points')::integer = 60, 'and read back exactly as sent';
  assert not (public.titan_route_save_v1('trace-aaaa-0001', 'running', now() - interval '1 hour', 5000, 1800, 42, public.zz_v2(60)) ->> 'created')::boolean, 'sent again, nothing is written twice';
  r := public.titan_route_save_v2('trace-aaaa-0002', 'cycling_road', now() - interval '2 hours', 30000, 3600, 200, public.zz_v2(80, false), 'Le tour du lac', 'recorded', null);
  assert public.titan_route_get_v2((r ->> 'id')::uuid) -> 'track' -> 'pw' = public.zz_v2(80, false) -> 'pw', 'the second save function takes it too';
  v1 := (public.zz_v2(40) - 'pw' - 'hr' - 'laps' - 'pauses') || '{"v":1}'::jsonb;
  r := public.titan_route_save_v1('trace-aaaa-0003', 'running', now(), 100, 40, null, v1);
  assert public.titan_route_get_v1((r ->> 'id')::uuid) -> 'track' = v1, 'version 1 as before';
  assert public.zz_code($q$select public.titan_route_save_v1('trace-aaaa-0004', 'running', now(), 1, 1, 1, public.zz_v2(5) || '{"hr":[1,2,3,4,5]}')$q$) = 'BAD_TRACK', 'a bad column is refused by the save';
  assert (select count(*) from private.titan_routes where user_id = a) = 3, 'and writes nothing';

  -- C. b has a heart rate too: it must not move.
  perform public.zz_as(b);
  perform public.titan_route_save_v1('trace-bbbb-0001', 'running', now(), 100, 40, null, public.zz_v2(20));
  perform public.zz_as(a);
  assert public.titan_routes_health_v1() = '{"count": 1}'::jsonb, 'counted';
  assert public.titan_routes_health_v1(false) = '{"count": 1}'::jsonb, 'counting erases nothing';
  assert public.titan_routes_health_v1(true) = '{"count": 1}'::jsonb, 'erased';
  assert public.titan_routes_health_v1() = '{"count": 0}'::jsonb, 'none left';
  got := (select track from private.titan_routes where user_id = a and client_route_id = 'trace-aaaa-0001');
  assert got = public.zz_v2(60) - 'hr' and private.titan_track_points_v2(got) = 60, 'the trace, the power, the laps and the pauses stay';
  assert (select track ? 'hr' from private.titan_routes where user_id = b), 'the other account keeps its own';
  assert public.titan_routes_health_v1(null) = '{"count": 0}'::jsonb, 'no answer is not a yes';

  -- D
  perform set_config('request.jwt.claims', '', true);
  assert public.zz_code('select public.titan_routes_health_v1(true)') = 'AUTH_REQUIRED', 'a visitor';
  assert not has_function_privilege('anon', 'public.titan_routes_health_v1(boolean)', 'execute'), 'closed to visitors';
  assert has_function_privilege('authenticated', 'public.titan_routes_health_v1(boolean)', 'execute'), 'open to accounts';
  assert not has_function_privilege('authenticated', 'private.titan_track_points_v2(jsonb)', 'execute'), 'the check has no direct access';
  assert not has_function_privilege('anon', 'public.titan_route_save_v1(text,text,timestamptz,integer,integer,integer,jsonb)', 'execute')
     and has_function_privilege('authenticated', 'public.titan_route_save_v1(text,text,timestamptz,integer,integer,integer,jsonb)', 'execute'), 'the save keeps its rights';

  -- E
  ex := private.titan_export_extras_v1(b);
  assert ex -> 'routes' -> 0 -> 'track' = public.zz_v2(20), 'the export carries every column';
  delete from auth.users where id = b;
  assert not exists (select 1 from private.titan_routes where user_id = b), 'gone with the account';
end $$;
rollback;
