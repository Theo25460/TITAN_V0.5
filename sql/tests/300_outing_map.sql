-- Mission N4 (migration 20270105150100) — private zones, followed stretches, shared trace. Synthetic accounts, invented positions, full rollback.
-- A. No position of a private zone leaves the server: outings from home in 36 directions, through the zone, over it without a point in it.
-- B. The hole is that of its place, the same in every outing, kept when the zone is corrected, erased and written again (more in 300_trace_cut.sql).
-- C. An account without a zone; a trace too short is not shared.
-- D. Positions only: no time, no altitude, no measure, no name.
-- E. Who may do what: visitor, another account, no direct access; the shift is shown nowhere.
-- F. Limits, corrections, repeats. G. Routes near a stretch. H. Export and deletion of the account.
-- I. Every function that reads a trace or a zone is known: a new one is reviewed here before it exists. titan_trace_zone_changed (F41) reads the traces of the owner of
--    the zone just saved, to take drawings back, and answers nothing (300_friend_traces.sql).
begin;
create function public.zz_as(p_user uuid) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true) $$;
create function public.zz_code(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return '';
exception when others then return sqlerrm;
end $$;
-- A straight line of p_n points every p_step metres, from p_from metres, in the direction p_deg, around a place.
create function public.zz_line(p_lat double precision, p_lon double precision, p_deg double precision, p_from double precision, p_n integer, p_step double precision default 20) returns jsonb language sql as $$
  select jsonb_build_object('v', 2, 't0', 1793600000000, 'hr', (select jsonb_agg(150) from generate_series(1, p_n)), 'segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(
    round(p_lat * 1e5 + (p_from + i * p_step) * cos(radians(p_deg)) / 1.1119508), round(p_lon * 1e5 + (p_from + i * p_step) * sin(radians(p_deg)) / (1.1119508 * cos(radians(p_lat)))), i * 7, 4500) order by i) from generate_series(0, p_n - 1) i)))
$$;
-- The distance in metres from a place to the nearest point AND line of a shared trace.
create function public.zz_near(p_segs jsonb, p_lat double precision, p_lon double precision) returns double precision language sql as $$
  with q as (select s.n sn, q.n, ((q.v ->> 1)::double precision - p_lon * 1e5) * 1.1119508 * cos(radians(p_lat)) x, ((q.v ->> 0)::double precision - p_lat * 1e5) * 1.1119508 y
               from jsonb_array_elements(p_segs) with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality q(v, n)),
       e as (select x, y, lead(x) over (partition by sn order by n) x2, lead(y) over (partition by sn order by n) y2 from q)
  select min(least(sqrt(x * x + y * y), coalesce(private.titan_edge_distance_v1(x, y, x2, y2), 'infinity'))) from e
$$;
do $$ begin
  perform set_config('titan.a', gen_random_uuid()::text, true), set_config('titan.b', gen_random_uuid()::text, true);
  insert into auth.users(id, raw_user_meta_data) values (current_setting('titan.a')::uuid, '{}'), (current_setting('titan.b')::uuid, '{}');
end $$;

-- A, B
do $$
declare a uuid := current_setting('titan.a')::uuid; z uuid; v jsonb; w jsonb; deg integer; far double precision; near double precision; c record;
  n integer := 0; home_lat constant double precision := 45.9; home_lon constant double precision := 6.12; s record;
begin
  perform public.zz_as(a);
  z := (public.titan_private_zone_save_v1(null, 'Maison', home_lat, home_lon, 200) ->> 'id')::uuid;
  select * into c from private.titan_place_shift_v1(a, home_lat, home_lon);
  for deg in select generate_series(0, 350, 10) loop
    v := private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, deg, 0, 200));
    assert jsonb_array_length(v -> 'segs') = 1, 'the way out is shared, without its start';
    near := public.zz_near(v -> 'segs', home_lat, home_lon);
    assert near >= 500, format('direction %s: the zone and 300 m more are hidden, nearest point at %s m', deg, round(near));
    -- The first point shown is on the edge of the hole, which circles the shifted centre.
    select ((q ->> 1)::double precision - home_lon * 1e5) * 1.1119508 * cos(radians(home_lat)) x, ((q ->> 0)::double precision - home_lat * 1e5) * 1.1119508 y into s from (select v #> '{segs,0,0}' q) t;
    far := sqrt(power(s.x - c.east_m, 2) + power(s.y - c.north_m, 2));
    assert far between 699 and 721, format('direction %s: the edge is at %s m of the shifted centre', deg, round(far));
    n := n + 1;
  end loop;
  assert n = 36;
  assert private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 40, 0, 200)) = private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 40, 0, 200)), 'the same outing is always cut at the same place';

  -- Coming home, then a passage in the middle of an outing: cut in two, no line joins the two sides.
  v := private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 75, -3000, 151));
  assert jsonb_array_length(v -> 'segs') = 1 and public.zz_near(v -> 'segs', home_lat, home_lon) >= 500, 'the way back home stops before the zone';
  v := private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 75, -2400, 241));
  assert jsonb_array_length(v -> 'segs') = 2 and public.zz_near(v -> 'segs', home_lat, home_lon) >= 500, 'a passage near home is a hole, not a line';
  -- Points every 1,500 m: none in the zone, and still the line that crosses it is not drawn.
  v := private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 75, -8250, 12, 1500));
  assert jsonb_array_length(v -> 'segs') = 2 and public.zz_near(v -> 'segs', home_lat, home_lon) >= 500, 'a line over the zone is not drawn';
  -- An outing that never leaves the zone has nothing to share.
  assert private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 10, -190, 20)) is null, 'nothing is left';
  -- Several zones, one of them on the antimeridian.
  perform public.titan_private_zone_save_v1(null, 'Travail', -17.0, 179.999, 500);
  w := jsonb_build_object('v', 1, 't0', 0, 'segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(-1700000, case when i < 160 then 17996800 + i * 20 else -18000000 + (i - 160) * 20 end, 0, null) order by i) from generate_series(0, 319) i)));
  v := private.titan_trace_shared_v1(a, w);
  assert public.zz_near(v -> 'segs', -17.0, 179.999) >= 500 and public.zz_near(v -> 'segs', -17.0, -180.001) >= 500, 'both sides of the antimeridian';

  -- B. Corrected, a zone keeps its centre; the radius asked is hidden entirely, and 300 m more.
  w := private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 200, 0, 300));
  perform public.titan_private_zone_save_v1(z, 'Chez moi', home_lat, home_lon, 200);
  assert w = private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 200, 0, 300)), 'renamed, it hides the same thing';
  perform public.titan_private_zone_save_v1(z, 'Chez moi', home_lat, home_lon, 1000);
  assert (select radius_m = 1000 and name = 'Chez moi' from private.titan_private_zones where id = z), 'corrected';
  v := private.titan_trace_shared_v1(a, public.zz_line(home_lat, home_lon, 200, 0, 300));
  assert public.zz_near(v -> 'segs', home_lat, home_lon) >= 1300, 'a wider zone hides more';
  for n in 1 .. 60 loop
    delete from private.titan_private_zones where user_id = a;
    delete from private.titan_rate_events where user_id = a;
    perform public.titan_private_zone_save_v1(null, 'Maison', home_lat + n / 100.0, home_lon, 200);
    v := private.titan_trace_shared_v1(a, public.zz_line(home_lat + n / 100.0, home_lon, n * 6, 0, 200));
    assert public.zz_near(v -> 'segs', home_lat + n / 100.0, home_lon) >= 500, 'whatever the place';
  end loop;
  -- Erased and written again, a zone hides the same thing; the same home of another account has another hole.
  delete from private.titan_private_zones where user_id = a;
  perform public.titan_private_zone_save_v1(null, 'Encore la maison', home_lat + 0.6, home_lon, 200);
  assert v = private.titan_trace_shared_v1(a, public.zz_line(home_lat + 0.6, home_lon, 360, 0, 200)), 'erased, written again: the same hole';
  perform public.zz_as(current_setting('titan.b')::uuid);
  perform public.titan_private_zone_save_v1(null, 'Maison', home_lat + 0.6, home_lon, 200);
  assert v <> private.titan_trace_shared_v1(current_setting('titan.b')::uuid, public.zz_line(home_lat + 0.6, home_lon, 360, 0, 200)), 'another account, another hole';
  delete from private.titan_private_zones where user_id = current_setting('titan.b')::uuid;
  perform public.zz_as(a);
  delete from private.titan_private_zones where user_id = a;
end $$;

-- C, D
do $$
declare a uuid := current_setting('titan.a')::uuid; v jsonb;
begin
  v := private.titan_trace_shared_v1(a, public.zz_line(45.9, 6.12, 0, 0, 201));
  assert public.zz_near(v -> 'segs', 45.9, 6.12) >= 300 and public.zz_near(v -> 'segs', 45.9 + 4000 / 111195.08, 6.12) >= 298, 'without a zone, 300 m at least at each end';
  assert abs((v ->> 'distanceM')::integer - 20 * (jsonb_array_length(v #> '{segs,0}') - 1)) <= 3 and jsonb_array_length(v -> 'segs') = 1, 'the distance is that of what is shared';
  assert private.titan_trace_shared_v1(a, public.zz_line(45.9, 6.12, 0, 0, 76)) is null, '1,500 m: too short, whatever the place';
  assert private.titan_trace_shared_v1(a, public.zz_line(45.9, 6.12, 0, 0, 126)) is not null, '2,500 m: long enough, whatever the place';
  assert (select array_agg(k order by k) from jsonb_object_keys(v) k) = array['cut', 'distanceM', 'seconds', 'segs'] and jsonb_typeof(v -> 'cut') = 'boolean' and jsonb_typeof(v -> 'distanceM') = 'number' and jsonb_typeof(v -> 'seconds') in ('number', 'null'), 'nothing else';
  assert not exists (select 1 from jsonb_array_elements(v -> 'segs') s, jsonb_array_elements(s) p where jsonb_array_length(p) <> 2), 'a latitude and a longitude';
  -- Two stretches of a paused outing are never joined, and the distance between them is not counted.
  v := private.titan_trace_shared_v1(a, jsonb_build_object('segs', jsonb_build_array(public.zz_line(45.9, 6.12, 0, 0, 151) #> '{segs,0}', public.zz_line(45.9, 6.12, 0, 6000, 151) #> '{segs,0}')));
  assert jsonb_array_length(v -> 'segs') = 2 and abs((v ->> 'distanceM')::integer - 20 * (jsonb_array_length(v #> '{segs,0}') + jsonb_array_length(v #> '{segs,1}') - 2)) <= 3, 'two stretches';
end $$;

-- E, F, G
do $$
declare a uuid := current_setting('titan.a')::uuid; b uuid := current_setting('titan.b')::uuid; t text; f regprocedure; r1 uuid; r2 uuid; v jsonb; z uuid; i integer; line jsonb := '[[4590000,612000],[4591000,612000]]';
begin
  foreach t in array array['private.titan_private_zones', 'private.titan_followed_stretches', 'private.titan_zone_key'] loop
    for i in 1 .. 4 loop
      assert not has_table_privilege('authenticated', t, (array['select','insert','update','delete'])[i]) and not has_table_privilege('anon', t, (array['select','insert','update','delete'])[i]), 'no API grant: ' || t;
    end loop;
    assert (select relrowsecurity from pg_class where oid = t::regclass), 'row level security: ' || t;
  end loop;
  for f in select p.oid::regprocedure from pg_proc p where p.proname in ('titan_route_shared_v1', 'titan_private_zones_v1', 'titan_private_zone_save_v1', 'titan_private_zone_delete_v1', 'titan_stretches_v1', 'titan_stretch_save_v1', 'titan_stretch_delete_v1', 'titan_routes_near_v1') loop
    assert not has_function_privilege('anon', f, 'execute') and has_function_privilege('authenticated', f, 'execute'), 'accounts only: ' || f;
  end loop;
  assert not has_function_privilege('authenticated', 'private.titan_trace_shared_v1(uuid,jsonb,boolean)', 'execute'), 'the cut is not called for somebody else';
  perform set_config('request.jwt.claims', '{}', true);
  assert public.zz_code($q$select public.titan_private_zones_v1()$q$) = 'AUTH_REQUIRED' and public.zz_code($q$select public.titan_route_shared_v1(gen_random_uuid())$q$) = 'AUTH_REQUIRED'
     and public.zz_code($q$select public.titan_stretches_v1()$q$) = 'AUTH_REQUIRED' and public.zz_code($q$select public.titan_routes_near_v1(0, 0, 0, 0)$q$) = 'AUTH_REQUIRED', 'a visitor gets nothing';

  perform public.zz_as(a);
  r1 := (public.titan_route_save_v1('zz-n4-route-1', 'running', now() - interval '2 days', 4000, 1400, null, public.zz_line(45.9, 6.12, 0, -500, 200)) ->> 'id')::uuid;
  r2 := (public.titan_route_save_v1('zz-n4-route-2', 'running', now() - interval '1 day', 4000, 1400, null, public.zz_line(45.9, 6.12, 90, -500, 200)) ->> 'id')::uuid;
  z := (public.titan_private_zone_save_v1(null, E'  Mai\nson ', 45.9, 6.12, 200) ->> 'id')::uuid;
  v := public.titan_private_zones_v1();
  assert jsonb_array_length(v) = 1 and (select array_agg(k order by k) from jsonb_object_keys(v -> 0) k) = array['id', 'lat', 'lon', 'name', 'radiusM'] and v #>> '{0,name}' = 'Mai son', 'the zone as it was written: ' || v::text;
  v := public.titan_route_shared_v1(r1);
  assert public.zz_near(v -> 'segs', 45.9, 6.12) >= 500, 'the shared trace of a kept route';
  assert public.zz_code(format('select public.titan_private_zone_save_v1(null, %L, 45, 6, 199)', 'x')) = 'BAD_RADIUS' and public.zz_code($q$select public.titan_private_zone_save_v1(null, 'x', 45, 6, 1001)$q$) = 'BAD_RADIUS', '200 to 1,000 m';
  assert public.zz_code($q$select public.titan_private_zone_save_v1(null, ' ', 45, 6, 300)$q$) = 'BAD_NAME' and public.zz_code($q$select public.titan_private_zone_save_v1(null, 'x', 'NaN', 6, 300)$q$) = 'BAD_POSITION' and public.zz_code($q$select public.titan_private_zone_save_v1(null, 'x', 86, 6, 300)$q$) = 'BAD_POSITION', 'refused';
  for i in 2 .. 5 loop perform public.titan_private_zone_save_v1(null, 'Zone ' || i, 40 + i, 6, 300); end loop;
  assert public.zz_code($q$select public.titan_private_zone_save_v1(null, 'Six', 45, 6, 300)$q$) = 'ZONE_LIMIT', 'five at most';

  assert (public.titan_stretch_save_v1('zz-stretch-01', 'La côte', 'running', line) ->> 'created')::boolean and not (public.titan_stretch_save_v1('zz-stretch-01', 'La grande côte', 'running', line) ->> 'created')::boolean, 'sent twice, kept once';
  v := public.titan_stretches_v1();
  assert jsonb_array_length(v) = 1 and v #>> '{0,name}' = 'La grande côte' and v #> '{0,line}' = line, 'the stretch reads back';
  foreach t in array array['null', '{}', '[]', '[[4590000,612000]]', '[[4590000,612000],[4590000]]', '[[4590000,612000],["4590000",612000]]', '[[4590000,612000],[9000001,0]]', '[[4590000,612000],5]'] loop
    assert public.zz_code(format('select public.titan_stretch_save_v1(%L, %L, %L, %L::jsonb)', 'zz-stretch-02', 'x', 'running', t)) = 'BAD_LINE', 'refused line: ' || t;
  end loop;
  assert public.zz_code(format('select public.titan_stretch_save_v1(%L, %L, %L, %L::jsonb)', 'zz-stretch-02', 'x', 'Course à pied', line::text)) = 'BAD_SPORT', 'a sport of the catalogue';
  for i in 2 .. 30 loop perform public.titan_stretch_save_v1('zz-stretch-n' || i, 'n' || i, 'running', line); end loop;
  assert public.zz_code(format('select public.titan_stretch_save_v1(%L, %L, %L, %L::jsonb)', 'zz-stretch-n31', 'x', 'running', line::text)) = 'STRETCH_LIMIT', 'thirty at most';

  -- G. Only the outing that passes near both ends, whichever the way; a line between two far points counts.
  v := public.titan_routes_near_v1(4590000, 612000, 4591000, 612000);
  assert jsonb_array_length(v) = 1 and (v #>> '{0,id}')::uuid = r1 and (select array_agg(k order by k) from jsonb_object_keys(v -> 0) k) = array['id', 'sport', 'startedAt'], 'one route near: ' || v::text;
  assert jsonb_array_length(public.titan_routes_near_v1(4590000, 612000, 4590000, 612000)) = 2 and public.titan_routes_near_v1(4500000, 612000, 4591000, 612000) = '[]'::jsonb, 'both, then none';

  -- A trace of the first version may carry decimals: it is read all the same.
  perform public.titan_route_save_v1('zz-n4-route-3', 'running', now() - interval '3 days', 4000, 1400, null, '{"v":1,"t0":0,"segs":[[[4589000.5,612000.25,0,null],[4592000.5,612000.25,900,null]]]}');
  assert jsonb_array_length(public.titan_routes_near_v1(4590000, 612000, 4591000, 612000)) = 2, 'decimals, and a line between two far points';
  -- Another account sees, changes and erases nothing.
  perform public.zz_as(b);
  assert public.titan_private_zones_v1() = '[]'::jsonb and public.titan_stretches_v1() = '[]'::jsonb and public.titan_routes_near_v1(4590000, 612000, 4591000, 612000) = '[]'::jsonb, 'another account reads nothing';
  assert public.zz_code(format('select public.titan_route_shared_v1(%L)', r1)) = 'ROUTE_NOT_FOUND' and public.zz_code(format('select public.titan_private_zone_save_v1(%L, %L, 1, 1, 300)', z, 'x')) = 'ZONE_NOT_FOUND', 'another account changes nothing';
  assert not public.titan_private_zone_delete_v1(z) and not public.titan_stretch_delete_v1((select id from private.titan_followed_stretches where client_id = 'zz-stretch-01')), 'another account erases nothing';

  -- H.
  perform public.zz_as(a);
  insert into auth.identities(provider_id, user_id, provider) values ('zz', a, 'email');
  v := private.titan_export_extras_v1(a);
  assert jsonb_array_length(v -> 'privateZones') = 5 and jsonb_array_length(v -> 'followedStretches') = 30 and jsonb_array_length(v -> 'routes') = 3, 'the export carries them, and keeps the rest';
  assert v::text not like '%shift%' and v::text not like '%' || (select key from private.titan_zone_key)::text || '%' and v::text not like '%' || private.titan_place_key_v1(a) || '%', 'the export carries neither a shift nor a key';
  assert public.titan_private_zone_delete_v1(z) and public.titan_stretch_delete_v1((select id from private.titan_followed_stretches where client_id = 'zz-stretch-01')), 'the athlete erases';
  delete from auth.users where id = a;
  assert not exists (select 1 from private.titan_private_zones where user_id = a) and not exists (select 1 from private.titan_followed_stretches where user_id = a), 'erased with the account';
end $$;

-- I. The export layer of N4 has been called titan_export_extras_before_lab_v1 since N7 (20270105160100) put its own around it, and the function that saves a zone
--    titan_private_zone_save_before_traces_v1 since F41 (20270105360100) did the same.
do $$
declare known text[] := array['private.titan_export_extras_before_lab_v1', 'private.titan_private_zone_save_before_traces_v1', 'private.titan_trace_lines_v1', 'public.titan_private_zone_delete_v1', 'public.titan_private_zones_v1']; found text[];
begin
  select array_agg(distinct n.nspname || '.' || p.proname order by n.nspname || '.' || p.proname) into found from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosrc like '%titan_private_zones%' and p.proname not like 'zz\_%';
  assert found = known, 'a function reads the private zones and is not reviewed: ' || found::text;
  assert (select array_agg(p.proname::text) from pg_proc p where p.prosrc like '%titan_zone_key%') = array['titan_place_key_v1'], 'one function reads the key';
  select array_agg(distinct p.oid::regprocedure::text) into found from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosrc like '%titan_routes%' and p.prosrc not like '%auth.uid()%'
     and p.proname not in ('titan_trace_zone_changed', 'titan_export_extras_v1', 'titan_export_extras_before_gps_v1', 'titan_export_extras_before_rpg_v1') and p.proname not like 'titan\_export\_extras\_before\_%' and p.proname not like 'zz\_%';
  assert found is null, 'a function reads traces without asking whose they are: ' || found::text;
end $$;
rollback;
