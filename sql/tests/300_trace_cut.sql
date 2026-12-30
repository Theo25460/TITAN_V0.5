-- Coupe des tracés renforcée (migration 20270105150100): private.titan_trace_cut_v1 and what depends on it. Synthetic accounts, invented positions, full rollback.
-- A. The hidden circle: 300 m at least in every direction, the same for every outing, at the start, at the end, at a long stop, at each passage, and around a
--    private zone.
-- B. Several outings from one place. The distance told comes from what is shown.
-- C. The start shown because the athlete asked for it: private zones stay hidden. The secret of an account: its first sign-in identity, or the key of the server; read by no function that answers.
-- D. The reference cases, shared with the devices: tests/coupe-trace.test.mjs and mobile/__tests__/coupeTrace.test.ts read them here.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
set local jit = off;
-- The draws of this file are always the same: the key, the accounts, the noise of the GPS.
update private.titan_zone_key set key = '6f1d3a52-7a10-4a55-9a43-0c1d2e3f4a5b';
do $$ begin perform setseed(0.41); end $$;
create function pg_temp.be(p uuid) returns void language sql as $f$ select set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, true) $f$;
create function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create function pg_temp.player(p_name text, u uuid default gen_random_uuid()) returns uuid language plpgsql as $f$
declare who text := current_setting('request.jwt.claims', true);
begin
  perform pg_temp.be(null); insert into auth.users(id, raw_user_meta_data) values (u, '{}'); update public.profiles set username = p_name where id = u;
  perform set_config('request.jwt.claims', coalesce(who, ''), true); return u;
end $f$;
-- A way made of straight lines: metres (east, north) from a place, one point every p_step metres. Times and altitudes are there, to be looked for later.
create function pg_temp.way(p_lat double precision, p_lon double precision, p_corners double precision[], p_step double precision default 20) returns jsonb language sql as $f$
  with c as (select i, p_corners[2 * i - 1] x, p_corners[2 * i] y from generate_series(1, array_length(p_corners, 1) / 2) i),
       l as (select i, x, y, lead(x) over (order by i) x2, lead(y) over (order by i) y2 from c),
       p as (select l.i, g, x + (x2 - x) * g / k as x, y + (y2 - y) * g / k as y
               from l, lateral (select greatest(1, ceil(sqrt(power(x2 - x, 2) + power(y2 - y, 2)) / p_step)::integer) k) n, lateral generate_series(case when l.i = 1 then 0 else 1 end, k) g where x2 is not null)
  select jsonb_agg(jsonb_build_array(round(p_lat * 1e5 + y / 1.1119508), round(p_lon * 1e5 + x / (1.1119508 * cos(radians(p_lat)))), 7777, 4321) order by i, g) from p
$f$;
create function pg_temp.track(variadic p_ways jsonb[]) returns jsonb language sql as $f$ select jsonb_build_object('v', 2, 't0', 1793600000000, 'hr', '[150]'::jsonb, 'segs', to_jsonb(p_ways)) $f$;
-- The same way with its times: from p_from seconds, at p_kmh; and somebody who stays at one place, noted every p_step seconds within ten metres or so.
create function pg_temp.timed(p_way jsonb, p_from double precision, p_kmh double precision default 10) returns jsonb language sql as $f$
  with q as (select n, v, (v ->> 0)::double precision lat, (v ->> 1)::double precision lon from jsonb_array_elements(p_way) with ordinality q(v, n)),
       d as (select n, v, coalesce(sqrt(power((lat - lag(lat) over (order by n)) * 1.1119508, 2) + power((lon - lag(lon) over (order by n)) * 1.1119508 * cos(radians(lat / 1e5)), 2)), 0) as m from q)
  select jsonb_agg(jsonb_set(v, '{2}', to_jsonb(round(p_from + t))) order by n) from (select n, v, sum(m) over (order by n) / (p_kmh / 3.6) as t from d) x
$f$;
create function pg_temp.rest(p_lat double precision, p_lon double precision, x double precision, y double precision, p_from integer, p_seconds integer, p_step integer default 5) returns jsonb language sql as $f$
  select jsonb_agg(jsonb_build_array(round(p_lat * 1e5 + (y + (random() - 0.5) * 20) / 1.1119508), round(p_lon * 1e5 + (x + (random() - 0.5) * 20) / (1.1119508 * cos(radians(p_lat)))), p_from + t, 4321) order by t) from generate_series(0, p_seconds, p_step) t
$f$;
create function pg_temp.ends(p_way jsonb) returns integer language sql as $f$ select round((p_way -> -1 ->> 2)::numeric)::integer $f$;
-- The nearest point or line of a cut trace, in metres.
create function pg_temp.near(p_segs jsonb, p_lat double precision, p_lon double precision) returns double precision language sql as $f$
  with q as (select s.n sn, q.n, ((q.v ->> 1)::double precision - p_lon * 1e5) * 1.1119508 * cos(radians(p_lat)) x, ((q.v ->> 0)::double precision - p_lat * 1e5) * 1.1119508 y
               from jsonb_array_elements(p_segs) with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality q(v, n)),
       e as (select x, y, lead(x) over (partition by sn order by n) x2, lead(y) over (partition by sn order by n) y2 from q)
  select min(least(sqrt(x * x + y * y), coalesce(private.titan_edge_distance_v1(x, y, x2, y2), 'infinity'))) from e
$f$;
-- The centre of the circle that fits some points best, in metres.
create function pg_temp.centre(p double precision[], out x double precision, out y double precision) language sql as $f$
  with q as (select p[2 * i - 1] px, p[2 * i] py from generate_series(1, array_length(p, 1) / 2) i),
       m as (select avg(px) mx, avg(py) my from q),
       s as (select px - mx u, py - my v from q, m),
       t as (select sum(u * u) suu, sum(v * v) svv, sum(u * v) suv, (sum(u * u * u) + sum(u * v * v)) / 2 a, (sum(v * v * v) + sum(v * u * u)) / 2 b from s)
  select mx + (a * svv - b * suv) / (suu * svv - suv * suv), my + (b * suu - a * suv) / (suu * svv - suv * suv) from t, m
$f$;
-- What p_n outings from one place show together, in metres east and north of it.
create function pg_temp.seen_from(p_user uuid, p_lat double precision, p_lon double precision, p_n integer, out x double precision, out y double precision) language plpgsql as $f$
declare i integer; a double precision; nx double precision; ny double precision; v jsonb; seen double precision[] := '{}';
begin
  for i in 1 .. p_n loop
    a := 2 * pi() * (i + random()) / p_n; nx := (random() + random() - 1) * 15; ny := (random() + random() - 1) * 15;
    v := pg_temp.track(pg_temp.way(p_lat, p_lon, array[nx, ny, 3000 * cos(a), 3000 * sin(a)], 10));
    v := private.titan_trace_cut_v1(p_user, v);
    seen := seen || (((v #>> '{0,0,1}')::double precision - p_lon * 1e5) * 1.1119508 * cos(radians(p_lat))) || (((v #>> '{0,0,0}')::double precision - p_lat * 1e5) * 1.1119508);
  end loop;
  select c.x, c.y into x, y from pg_temp.centre(seen) c;
end $f$;

-- A. The hidden circle.
do $$
declare a uuid := pg_temp.player('A', '41000000-0000-4000-8000-00000000000a'); b uuid := pg_temp.player('B', '41000000-0000-4000-8000-00000000000b'); lat constant double precision := 45.9; lon constant double precision := 6.12; i integer; t double precision; v jsonb; w jsonb;
  e double precision; n double precision; far double precision; sx double precision := 0; sy double precision := 0; close integer := 0; r1 record; r2 record; steps double precision := 0; go jsonb; q record;
begin
  select east_m, north_m into e, n from private.titan_place_shift_v1(a, lat, lon);
  assert sqrt(e * e + n * n) <= 200, 'at most 200 m';
  for i in 0 .. 35 loop
    t := radians(i * 10);
    v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 4000 * sin(t), 4000 * cos(t)])));
    assert jsonb_array_length(v) = 1, 'one line';
    assert pg_temp.near(v, lat, lon) >= 300, format('direction %s: the start is hidden, %s m', i * 10, pg_temp.near(v, lat, lon));
    assert pg_temp.near(v, lat + 4000 * cos(t) / 111195.08, lon + 4000 * sin(t) / (111195.08 * cos(radians(lat)))) >= 298, format('direction %s: so is the end', i * 10);
    -- The edge is that of one circle of 500 m, whose centre is not the start.
    far := sqrt(power(((v #>> '{0,0,1}')::double precision - lon * 1e5) * 1.1119508 * cos(radians(lat)) - e, 2) + power(((v #>> '{0,0,0}')::double precision - lat * 1e5) * 1.1119508 - n, 2));
    assert far between 499 and 521, format('direction %s: the edge is at %s m of the shifted centre', i * 10, round(far));
  end loop;
  assert private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 4000, 0]))) = private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 4000, 0]))), 'the same outing, the same cut';
  assert private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 4000, 0]))) <> private.titan_trace_cut_v1(b, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 4000, 0]))), 'another account, another hole';

  -- The draw: every distance and every direction, and no jump between two neighbouring places.
  for i in 1 .. 400 loop
    select * into r1 from private.titan_place_shift_v1(a, 40 + i * 0.0173, 2 + i * 0.0211); select * into r2 from private.titan_place_shift_v1(a, 40 + i * 0.0173 + 0.00012, 2 + i * 0.0211 + 0.00012);
    far := sqrt(r1.east_m * r1.east_m + r1.north_m * r1.north_m); assert far <= 200, 'at most 200 m';
    sx := sx + r1.east_m; sy := sy + r1.north_m; if far < 100 then close := close + 1; end if;
    steps := greatest(steps, sqrt(power(r1.east_m - r2.east_m, 2) + power(r1.north_m - r2.north_m, 2)));
  end loop;
  assert sqrt(sx * sx + sy * sy) / 400 < 25, 'every direction is drawn';
  assert close between 60 and 140, 'as many as a disc has within half its radius: a quarter, not ' || close;
  assert steps < 45, 'sixteen metres further, almost the same circle: ' || steps;

  -- The outing comes back in front of the home, three times, then goes away: a hole each time, no line over it.
  v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 2500, 0, 2500, 1500, 0, 1500, 0, -2500, 1500, -2500, 1500, 30, -2500, 30, -2500, -4000])));
  assert jsonb_array_length(v) = 3 and pg_temp.near(v, lat, lon) >= 300, 'passing again: ' || jsonb_array_length(v) || ' lines, ' || pg_temp.near(v, lat, lon) || ' m';
  -- One point every 1,800 m: a line over the place is not drawn either.
  v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 0, 3000, -4500, 3000, -4500, 0, 4500, 0, 4500, 6000], 1800)));
  assert pg_temp.near(v, lat, lon) >= 300, 'a line over the start is not drawn';

  -- A stop where the recording was cut off (100 m or more between two parts) is a place too: a lunch at home in the middle of a ride.
  v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[-6000, 0, -150, 0]), pg_temp.way(lat, lon, array[0, 0, 0, 6000])));
  assert jsonb_array_length(v) = 2 and pg_temp.near(v, lat, lon) >= 300 and pg_temp.near(v, lat, lon - 150 / (111195.08 * cos(radians(lat)))) >= 300, 'a long stop is hidden on both sides';
  -- A short pause does not show: one line, and nothing says where the person stopped.
  v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 3000, 0]), pg_temp.way(lat, lon, array[3060, 0, 6000, 0])));
  assert jsonb_array_length(v) = 1, 'a pause is not drawn';

  -- Five minutes in one place are a long stop, however they are noted. Somebody leaves a gym four kilometres away and spends an hour at home before going back.
  go := pg_temp.timed(pg_temp.way(lat, lon, array[-4000, 10, 0, 0]), 0); t := pg_temp.ends(go);
  for q in select * from (values
    ('the button was pressed: two parts, twelve metres apart', pg_temp.track(go, pg_temp.timed(pg_temp.way(lat, lon, array[11, 5, 0, 4000]), t + 3600))),
    ('the recording went on, one point every five seconds', pg_temp.track(go || pg_temp.rest(lat, lon, 0, 0, t::integer + 5, 3600) || pg_temp.timed(pg_temp.way(lat, lon, array[11, 5, 0, 4000]), t + 3610))),
    ('one point every four minutes', pg_temp.track(go || pg_temp.rest(lat, lon, 0, 0, t::integer + 5, 3600, 240) || pg_temp.timed(pg_temp.way(lat, lon, array[11, 5, 0, 4000]), t + 3610))),
    ('no point at all', pg_temp.track(go || pg_temp.timed(pg_temp.way(lat, lon, array[11, 5, 0, 4000]), t + 3600))),
    ('five minutes and a half', pg_temp.track(go || pg_temp.rest(lat, lon, 0, 0, t::integer + 5, 330) || pg_temp.timed(pg_temp.way(lat, lon, array[11, 5, 0, 4000]), t + 340)))) x(how, track) loop
    v := private.titan_trace_cut_v1(a, q.track);
    assert jsonb_array_length(v) = 2 and pg_temp.near(v, lat, lon) >= 280, format('an hour at home, %s: %s lines, %s m', q.how, jsonb_array_length(v), round(pg_temp.near(v, lat, lon)));
  end loop;
  -- Two minutes at a crossing, or a slow climb, are not.
  v := private.titan_trace_cut_v1(a, pg_temp.track(go || pg_temp.rest(lat, lon, 0, 0, t::integer + 5, 120) || pg_temp.timed(pg_temp.way(lat, lon, array[11, 5, 0, 4000]), t + 130)));
  assert jsonb_array_length(v) = 1, 'two minutes are not a stop';
  v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.timed(pg_temp.way(lat, lon, array[0, 0, 4000, 0]), 0, 2)));
  assert v = private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 4000, 0]))), 'two kilometres an hour are not a stop, not even in the first minute';
  -- An imported file whose first or last position is far away, and wrong.
  v := private.titan_trace_cut_v1(a, pg_temp.track(jsonb_build_array(pg_temp.way(lat, lon, array[-900, 900, 0, 0]) -> 0) || pg_temp.way(lat, lon, array[0, 0, 5000, 0])));
  assert pg_temp.near(v, lat, lon) >= 300, 'a false first position does not uncover the start: ' || pg_temp.near(v, lat, lon);
  v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[5000, 0, 0, 0]) || jsonb_build_array(pg_temp.way(lat, lon, array[-900, 900, 0, 0]) -> 0)));
  assert pg_temp.near(v, lat, lon) >= 300, 'nor does a false last one the end: ' || pg_temp.near(v, lat, lon);

  -- Private zones: hidden with their margin, in the middle of an outing too.
  perform pg_temp.be(b); perform public.titan_private_zone_save_v1(null, 'Travail', lat, lon + 0.05, 500);
  w := pg_temp.track(pg_temp.way(lat, lon, array[-4000, 0, 12000, 0]));
  v := private.titan_trace_cut_v1(b, w);
  assert jsonb_array_length(v) = 2 and pg_temp.near(v, lat, lon + 0.05) >= 800, 'a zone is hidden, in the middle of an outing too: ' || pg_temp.near(v, lat, lon + 0.05);
  assert jsonb_array_length(private.titan_trace_cut_v1(a, w)) = 1, 'the zones of somebody else change nothing';
  -- A zone and the start of an outing at one place have one centre; corrected, moved, erased or written again, a zone has that of its place.
  select * into r2 from private.titan_place_shift_v1(b, lat, lon);
  perform public.titan_private_zone_save_v1(null, 'Maison', lat, lon, 200);
  for i in 0 .. 11 loop
    t := radians(i * 30 + 5);
    v := private.titan_trace_cut_v1(b, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, -4000 * abs(sin(t)), 4000 * cos(t)])));
    far := sqrt(power(((v #>> '{0,0,1}')::double precision - lon * 1e5) * 1.1119508 * cos(radians(lat)) - r2.east_m, 2) + power(((v #>> '{0,0,0}')::double precision - lat * 1e5) * 1.1119508 - r2.north_m, 2));
    assert far between 699 and 721 and pg_temp.near(v, lat, lon) >= 500, format('one place, one centre: the edge is at %s m of it', round(far));
  end loop;
  perform public.titan_private_zone_save_v1((select id from private.titan_private_zones where user_id = b and name = 'Maison'), 'Maison', lat + 0.004, lon - 0.003, 200);
  select * into r2 from private.titan_place_shift_v1(b, lat + 0.004, lon - 0.003);
  v := private.titan_trace_cut_v1(b, pg_temp.track(pg_temp.way(lat + 0.004, lon - 0.003, array[0, 0, -4000, 0])));
  far := sqrt(power(((v #>> '{0,0,1}')::double precision - (lon - 0.003) * 1e5) * 1.1119508 * cos(radians(lat + 0.004)) - r2.east_m, 2) + power(((v #>> '{0,0,0}')::double precision - (lat + 0.004) * 1e5) * 1.1119508 - r2.north_m, 2));
  assert far between 699 and 721, 'a zone moved has the centre of its new place: ' || far;
end $$;

-- B. Several outings from one place.
do $$
declare a uuid := pg_temp.player('Comparaison', '41000000-0000-4000-8000-00000000000c'); i integer; g record; h record; d double precision; mine double precision := 0; near_ integer := 0; more double precision := 0;
begin
  -- The measure is a good one: from points on a circle, it finds the centre.
  select c.x, c.y into g from pg_temp.centre((select array_agg(q.v order by s.s, q.k) from generate_series(1, 12) s, lateral (values (1, 120 + 500 * cos(s.s * 0.5)), (2, -90 + 500 * sin(s.s * 0.5))) q(k, v))) c;
  assert abs(g.x - 120) < 0.01 and abs(g.y + 90) < 0.01, 'the measure finds a centre: ' || g::text;
  for i in 1 .. 30 loop
    select * into g from pg_temp.seen_from(a, 44 + i * 0.031, 1 + i * 0.047, 12); d := sqrt(g.x * g.x + g.y * g.y); mine := mine + d / 30; if d < 60 then near_ := near_ + 1; end if;
    if i <= 6 then select * into h from pg_temp.seen_from(a, 44 + i * 0.031, 1 + i * 0.047, 60); more := greatest(more, sqrt(power(g.x - h.x, 2) + power(g.y - h.y, 2))); end if;
  end loop;
  assert mine > 105 and near_ <= 6, 'several outings together: ' || mine || ', ' || near_;
  assert more < 20, 'more outings change nothing: ' || more;
end $$;
-- The distance told is counted from what is shown: two outings that show the same thing tell the same thing.
do $$
declare a uuid := pg_temp.player('Mots', '41000000-0000-4000-8000-00000000000d'); lat constant double precision := 45.9; lon constant double precision := 6.12; v jsonb; w jsonb; i integer; k double precision; far double precision := 0; big integer := 0; x double precision[];
begin
  v := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 5000, 0, 5000, 3000])));
  w := private.titan_trace_cut_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 100, 120, -120, 90, 60, -140, -100, -60, 0, 0, 5000, 0, 5000, 3000])));
  assert v = w, 'eight hundred metres more, all hidden: the same thing is shown';
  assert private.titan_trace_km_v1(v) = private.titan_trace_km_v1(w), 'and the same distance is told';
  assert (select p.provolatile = 'i' and p.pronargs = 1 from pg_proc p where p.oid = 'private.titan_trace_km_v1(jsonb)'::regprocedure), 'it knows what is shown, and nothing else';
  -- Close to the truth all the same: most of the time the kilometre one would have written, sometimes the next one.
  for i in 1 .. 60 loop
    x := array[0.0, 0.0]; for j in 1 .. 4 loop x := x || ((random() - 0.5) * 6000) || ((random() - 0.5) * 6000); end loop;
    w := pg_temp.way(lat, lon, x || array[0.0, 0.0]);
    x := x || array[0.0, 0.0]; k := 0; for j in 2 .. 6 loop k := k + sqrt(power(x[2 * j - 1] - x[2 * j - 3], 2) + power(x[2 * j] - x[2 * j - 2], 2)) / 1000; end loop;
    v := private.titan_trace_cut_v1(a, pg_temp.track(w)); continue when v is null;
    far := greatest(far, abs(private.titan_trace_km_v1(v) - k)); if private.titan_trace_km_v1(v) = round(k) then big := big + 1; end if;
  end loop;
  raise notice 'the distance told: the same whole kilometre % times of 60, % km away at most', big, round(far::numeric, 1);
  assert big >= 35 and far < 2, format('close to the truth: %s of 60, %s km at most', big, far);
end $$;

-- C. The start shown because the athlete asked for it.
do $$
declare a uuid := pg_temp.player('Choix', '41000000-0000-4000-8000-00000000000e'); lat constant double precision := 45.9; lon constant double precision := 6.12; w jsonb; v record; n bigint;
begin
  w := pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 6000, 0]));
  select count(*) into n from jsonb_array_elements(w #> '{segs,0}');
  select * into strict v from private.titan_trace_lines_v1(a, w, false);
  assert v.first = 1 and v.last = n and not v.cut and v.points = (select jsonb_agg(jsonb_build_array(p.v -> 0, p.v -> 1) order by p.n) from jsonb_array_elements(w #> '{segs,0}') with ordinality p(v, n)), 'whole, from the first point to the last';
  select * into strict v from private.titan_trace_lines_v1(a, w, true);
  assert v.first > 1 and v.last < n and v.cut and jsonb_build_array(v.points) = private.titan_trace_cut_v1(a, w), 'otherwise, the common cut';
  -- A short outing can be shown whole; the same one, cut, cannot.
  assert exists (select 1 from private.titan_trace_lines_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 600, 0])), false)) and not exists (select 1 from private.titan_trace_lines_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 600, 0])), true)), 'short';
  -- A private zone stays hidden, with its margin, at the start as in the middle.
  insert into private.titan_private_zones(user_id, name, lat, lon, radius_m) values (a, 'Zone', lat, lon, 200);
  select * into strict v from private.titan_trace_lines_v1(a, w, false);
  assert v.first > 1 and v.last = n and v.cut and pg_temp.near(jsonb_build_array(v.points), lat, lon) >= 500, 'the zone at the start stays hidden, the end is shown';
  assert (select count(*) = 2 and bool_and(l.cut) and min(pg_temp.near(jsonb_build_array(l.points), lat, lon)) >= 500 from private.titan_trace_lines_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[-4000, 0, 4000, 0])), false) l), 'and in the middle';
end $$;

-- What a shared trace says of itself: its own length and its own time.
do $$
declare a uuid := pg_temp.player('Partie', '41000000-0000-4000-8000-00000000000f'); lat constant double precision := 45.9; lon constant double precision := 6.12; w jsonb; v jsonb; l record; r uuid;
begin
  -- 6 km at 10 km/h: 2,160 s.
  w := pg_temp.track(pg_temp.timed(pg_temp.way(lat, lon, array[0, 0, 6000, 0]), 0));
  select * into strict l from private.titan_trace_lines_v1(a, w, true);
  v := private.titan_trace_shared_v1(a, w);
  assert (v ->> 'cut')::boolean and (v ->> 'distanceM')::integer = round(l.metres)::integer and (v ->> 'distanceM')::integer between 4400 and 5400, 'the length of what is shown: ' || (v ->> 'distanceM');
  assert abs((v ->> 'seconds')::integer - l.metres * 0.36) <= 2, 'and its time: ' || (v ->> 'seconds');
  v := private.titan_trace_shared_v1(a, w, false);
  assert not (v ->> 'cut')::boolean and jsonb_array_length(v #> '{segs,0}') = jsonb_array_length(w #> '{segs,0}') and abs((v ->> 'distanceM')::integer - 6000) <= 6 and abs((v ->> 'seconds')::integer - 2160) <= 1, 'whole, on request: ' || (v - 'segs')::text;
  -- A pause does not count, a trace without times has none.
  assert (private.titan_trace_shared_v1(a, w || '{"pauses":[[1000,1100],[5,20]]}') ->> 'seconds')::integer = (private.titan_trace_shared_v1(a, w) ->> 'seconds')::integer - 100, 'the pause of the part shown, and that one only';
  assert private.titan_trace_shared_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 6000, 0]))) -> 'seconds' = 'null', 'no times, no time';
  -- From the application: hidden by default, whole when asked for, and a private zone hidden in every case.
  perform pg_temp.be(a);
  r := (public.titan_route_save_v1('zz-partie-0001', 'running', now() - interval '1 day', 6000, 2160, null, jsonb_set(w - 'hr', '{v}', '1')) ->> 'id')::uuid;
  assert public.titan_route_shared_v1(r) = private.titan_trace_shared_v1(a, w) and public.titan_route_shared_v1(r, null) = public.titan_route_shared_v1(r) and public.titan_route_shared_v1(r, true) = public.titan_route_shared_v1(r), 'hidden by default';
  assert not (public.titan_route_shared_v1(r, false) ->> 'cut')::boolean, 'whole when asked for';
  insert into private.titan_private_zones(user_id, name, lat, lon, radius_m) values (a, 'Zone', lat, lon, 200);
  v := public.titan_route_shared_v1(r, false);
  assert (v ->> 'cut')::boolean and pg_temp.near(v -> 'segs', lat, lon) >= 500 and (v ->> 'distanceM')::integer between 5000 and 5600 and v #> '{segs,0,-1}' = jsonb_build_array(w #> '{segs,0,-1,0}', w #> '{segs,0,-1,1}'), 'the zone stays hidden, the end is shown: ' || (v - 'segs')::text;
end $$;

-- The secret of an account.
do $$
declare a uuid := pg_temp.player('Identite'); b uuid := pg_temp.player('Sans'); c uuid := pg_temp.player('Meme instant'); k uuid := gen_random_uuid(); r record; s record; t text;
begin
  assert private.titan_place_key_v1(b) = '6f1d3a52-7a10-4a55-9a43-0c1d2e3f4a5b' || b::text, 'without an identity, the key of the server and the account';
  insert into auth.identities(id, provider_id, user_id, provider, created_at) values
    ('ffffffff-0000-4000-8000-000000000001', 'x1', a, 'google', '2026-12-02 10:00:00.123999+00'), (k, 'x2', a, 'email', '2026-12-01 10:00:00.5+00'), (gen_random_uuid(), 'x3', a, 'apple', null);
  assert private.titan_place_key_v1(a) = k::text, 'the first identity';
  -- Read once, it stays (20270105360100, tried in 300_friend_traces.sql): the next case is another account.
  k := gen_random_uuid();
  insert into auth.identities(id, provider_id, user_id, provider, created_at) values ('ffffffff-0000-4000-8000-000000000002', 'y1', c, 'google', '2026-12-02 10:00:00.123001+00'), (k, 'y2', c, 'email', '2026-12-02 10:00:00.123999+00');
  assert private.titan_place_key_v1(c) = least(k::text, 'ffffffff-0000-4000-8000-000000000002'), 'two identities in one millisecond, which is all a device can tell: the order of their numbers';
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proname in
      ('titan_place_key_v1', 'titan_place_shift_v1', 'titan_trace_lines_v1', 'titan_trace_cut_v1', 'titan_trace_km_v1', 'titan_trace_shared_v1') loop
    assert not has_function_privilege('authenticated', t, 'execute') and not has_function_privilege('anon', t, 'execute'), 'inside the server only: ' || t;
  end loop;
  assert (select array_agg(p.proname::text) from pg_proc p where p.prosrc like '%titan_zone_key%' or p.prosrc like '%auth.identities%') = array['titan_place_key_v1'], 'one function reads the secret';
  assert (select array_agg(p.proname::text order by p.proname) from pg_proc p where p.prosrc like '%titan_place_key_v1%') = array['titan_my_place_key_v1', 'titan_place_shift_v1'], 'one uses it, and one tells an account its own';
  assert (select array_agg(p.proname::text) from pg_proc p where p.prosrc like '%titan_place_keys%') = array['titan_place_key_v1'], 'and the same one keeps it';
end $$;

-- D. The reference cases. « garde »: the points shown, from … to …, counted from 0 across all the parts; null: nothing leaves.
-- « partie »: its length in metres and its time in seconds, without the « pauses ».
create temp table ref on commit drop as select $cas$
{"cle":"0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915","decalages":[[45.9,6.12,19.8259,42.4678],[45.90001,6.12001,19.7513,42.249],[-17.0,179.99,53.8792,167.9182],[-33.45,-70.66,-135.8826,38.6789],[64.1466,-21.9426,-32.8095,-133.3381],[0.0001,-0.0001,-88.3945,-11.3807],[45.904,6.12,-54.1082,-164.0016],[35.6762,139.6503,16.016,-63.9781]],"cas":[
{"nom":"tout droit","zones":[],"garde":[[10,44]],"partie":[2000,660],"pauses":[[5,30],[300,360]],"segs":[[[4589995,612005,0],[4590021,612071,21],[4590048,612137,42],[4590074,612203,64],[4590101,612268,85],[4590127,612334,106],[4590154,612400,127],[4590180,612466,148],[4590207,612531,169],[4590234,612597,191],[4590260,612663,212],[4590287,612729,233],[4590313,612795,254],[4590340,612860,275],[4590366,612926,297],[4590393,612992,318],[4590420,613058,339],[4590446,613123,360],[4590473,613189,381],[4590499,613255,403],[4590526,613321,424],[4590552,613387,445],[4590579,613452,466],[4590605,613518,487],[4590632,613584,508],[4590659,613650,530],[4590685,613715,551],[4590712,613781,572],[4590738,613847,593],[4590765,613913,614],[4590791,613979,636],[4590818,614044,657],[4590844,614110,678],[4590871,614176,699],[4590898,614242,720],[4590924,614307,741],[4590951,614373,763],[4590977,614439,784],[4591004,614505,805],[4591030,614571,826],[4591057,614636,847],[4591083,614702,869],[4591110,614768,890],[4591137,614834,911],[4591163,614899,932],[4591190,614965,953],[4591216,615031,975],[4591243,615097,996],[4591269,615163,1017],[4591296,615228,1038],[4591322,615294,1059],[4591349,615360,1080]]]},
{"nom":"une boucle qui repasse au départ","zones":[],"garde":[[9,123],[140,170]],"partie":[8571,3088],"segs":[[[4590000,612000,0],[4590000,612078,22],[4590000,612155,43],[4590000,612233,65],[4590000,612310,86],[4590000,612388,108],[4590000,612465,130],[4590000,612543,151],[4590000,612620,173],[4590000,612698,194],[4590000,612775,216],[4590000,612853,238],[4590000,612930,259],[4590000,613008,281],[4590000,613086,302],[4590000,613163,324],[4590000,613241,346],[4590000,613318,367],[4590000,613396,389],[4590000,613473,410],[4590000,613551,432],[4590000,613628,454],[4590000,613706,475],[4590000,613783,497],[4590000,613861,518],[4590000,613938,540],[4590054,613938,562],[4590108,613938,583],[4590162,613938,605],[4590216,613938,626],[4590270,613938,648],[4590324,613938,670],[4590378,613938,691],[4590432,613938,713],[4590486,613938,734],[4590540,613938,756],[4590594,613938,778],[4590648,613938,799],[4590701,613938,821],[4590755,613938,842],[4590809,613938,864],[4590809,613861,886],[4590809,613783,907],[4590809,613706,929],[4590809,613628,950],[4590809,613551,972],[4590809,613473,994],[4590809,613396,1015],[4590809,613318,1037],[4590809,613241,1058],[4590809,613163,1080],[4590809,613086,1102],[4590809,613008,1123],[4590809,612930,1145],[4590809,612853,1166],[4590809,612775,1188],[4590809,612698,1210],[4590809,612620,1231],[4590809,612543,1253],[4590809,612465,1274],[4590809,612388,1296],[4590809,612310,1318],[4590809,612233,1339],[4590809,612155,1361],[4590809,612078,1382],[4590809,612000,1404],[4590809,611922,1426],[4590809,611845,1447],[4590809,611767,1469],[4590809,611690,1490],[4590809,611612,1512],[4590809,611535,1534],[4590809,611457,1555],[4590809,611380,1577],[4590809,611302,1598],[4590809,611225,1620],[4590809,611147,1642],[4590809,611070,1663],[4590809,610992,1685],[4590809,610914,1706],[4590809,610837,1728],[4590809,610759,1750],[4590809,610682,1771],[4590809,610604,1793],[4590809,610527,1814],[4590809,610449,1836],[4590809,610372,1858],[4590809,610294,1879],[4590809,610217,1901],[4590809,610139,1922],[4590809,610062,1944],[4590758,610062,1965],[4590706,610062,1985],[4590654,610062,2006],[4590603,610062,2027],[4590551,610062,2048],[4590499,610062,2068],[4590447,610062,2089],[4590396,610062,2110],[4590344,610062,2130],[4590292,610062,2151],[4590241,610062,2172],[4590189,610062,2192],[4590137,610062,2213],[4590085,610062,2234],[4590034,610062,2254],[4589982,610062,2275],[4589982,610139,2297],[4589982,610216,2318],[4589982,610293,2340],[4589982,610370,2361],[4589982,610447,2382],[4589982,610523,2404],[4589982,610600,2425],[4589982,610677,2447],[4589982,610754,2468],[4589982,610831,2490],[4589982,610908,2511],[4589982,610985,2533],[4589982,611062,2554],[4589982,611139,2575],[4589982,611216,2597],[4589982,611293,2618],[4589982,611370,2640],[4589982,611447,2661],[4589982,611524,2683],[4589982,611601,2704],[4589982,611678,2726],[4589982,611755,2747],[4589982,611832,2768],[4589982,611909,2790],[4589982,611986,2811],[4589982,612063,2833],[4589982,612140,2854],[4589982,612217,2876],[4589982,612294,2897],[4589982,612371,2919],[4589982,612448,2940],[4589982,612525,2961],[4589982,612602,2983],[4589982,612679,3004],[4589982,612756,3026],[4589982,612833,3047],[4589982,612910,3069],[4589982,612987,3090],[4589982,613064,3112],[4589982,613141,3133],[4589982,613218,3155],[4589982,613295,3176],[4589982,613372,3197],[4589982,613449,3219],[4589982,613526,3240],[4589982,613603,3262],[4589982,613680,3283],[4589929,613680,3305],[4589876,613680,3326],[4589822,613680,3347],[4589769,613680,3368],[4589716,613680,3390],[4589663,613680,3411],[4589609,613680,3432],[4589556,613680,3454],[4589503,613680,3475],[4589450,613680,3496],[4589396,613680,3518],[4589343,613680,3539],[4589290,613680,3560],[4589237,613680,3582],[4589183,613680,3603],[4589130,613680,3624],[4589077,613680,3646],[4589024,613680,3667],[4588970,613680,3688],[4588917,613680,3709],[4588864,613680,3731],[4588811,613680,3752],[4588757,613680,3773],[4588704,613680,3795],[4588651,613680,3816]]]},
{"nom":"un arrêt enregistré","zones":[],"garde":[[9,28],[69,91]],"partie":[2423,872],"segs":[[[4590009,609157,0],[4590009,609234,21],[4590009,609311,43],[4590008,609387,64],[4590008,609464,86],[4590008,609541,107],[4590008,609618,128],[4590007,609695,150],[4590007,609772,171],[4590007,609849,193],[4590007,609925,214],[4590006,610002,235],[4590006,610079,257],[4590006,610156,278],[4590006,610233,300],[4590005,610310,321],[4590005,610386,342],[4590005,610463,364],[4590005,610540,385],[4590004,610617,407],[4590004,610694,428],[4590004,610771,450],[4590004,610847,471],[4590003,610924,492],[4590003,611001,514],[4590003,611078,535],[4590003,611155,557],[4590002,611232,578],[4590002,611308,599],[4590002,611385,621],[4590002,611462,642],[4590001,611539,664],[4590001,611616,685],[4590001,611693,706],[4590001,611769,728],[4590000,611846,749],[4590000,611923,771],[4590000,612000,792],[4589998,611993,812],[4589994,612011,857],[4590001,612005,902],[4590001,611997,947],[4590004,612002,992],[4590005,612004,1037],[4590006,611998,1082],[4589994,611991,1127],[4590004,611991,1172],[4590003,612003,1217],[4589992,612007,1262],[4589992,612009,1307],[4590006,611993,1352],[4590004,612006,1397],[4589993,612004,1442],[4589993,612011,1487],[4590003,612012,1532],[4589992,611995,1577],[4590002,612003,1622],[4589994,612010,1667],[4590006,611995,1712],[4590004,612014,1722],[4590057,612014,1743],[4590110,612013,1764],[4590163,612013,1786],[4590216,612013,1807],[4590269,612012,1828],[4590322,612012,1849],[4590375,612012,1870],[4590428,612011,1891],[4590481,612011,1913],[4590534,612011,1934],[4590587,612010,1955],[4590640,612010,1976],[4590692,612009,1997],[4590745,612009,2019],[4590798,612009,2040],[4590851,612008,2061],[4590904,612008,2082],[4590957,612008,2103],[4591010,612007,2125],[4591063,612007,2146],[4591116,612007,2167],[4591169,612006,2188],[4591222,612006,2209],[4591275,612005,2230],[4591328,612005,2252],[4591380,612005,2273],[4591433,612004,2294],[4591486,612004,2315],[4591539,612004,2336],[4591592,612003,2358],[4591645,612003,2379],[4591698,612003,2400],[4591751,612002,2421],[4591804,612002,2442],[4591857,612001,2463],[4591910,612001,2485],[4591963,612001,2506],[4592016,612000,2527],[4592068,612000,2548]]]},
{"nom":"un arrêt sans point","zones":[],"garde":[[9,28],[48,70]],"partie":[2423,872],"segs":[[[4590009,609157,0],[4590009,609234,21],[4590009,609311,43],[4590008,609387,64],[4590008,609464,86],[4590008,609541,107],[4590008,609618,128],[4590007,609695,150],[4590007,609772,171],[4590007,609849,193],[4590007,609925,214],[4590006,610002,235],[4590006,610079,257],[4590006,610156,278],[4590006,610233,300],[4590005,610310,321],[4590005,610386,342],[4590005,610463,364],[4590005,610540,385],[4590004,610617,407],[4590004,610694,428],[4590004,610771,450],[4590004,610847,471],[4590003,610924,492],[4590003,611001,514],[4590003,611078,535],[4590003,611155,557],[4590002,611232,578],[4590002,611308,599],[4590002,611385,621],[4590002,611462,642],[4590001,611539,664],[4590001,611616,685],[4590001,611693,706],[4590001,611769,728],[4590000,611846,749],[4590000,611923,771],[4590000,612000,792],[4590004,612014,2592],[4590057,612014,2613],[4590110,612013,2634],[4590163,612013,2656],[4590216,612013,2677],[4590269,612012,2698],[4590322,612012,2719],[4590375,612012,2740],[4590428,612011,2761],[4590481,612011,2783],[4590534,612011,2804],[4590587,612010,2825],[4590640,612010,2846],[4590692,612009,2867],[4590745,612009,2889],[4590798,612009,2910],[4590851,612008,2931],[4590904,612008,2952],[4590957,612008,2973],[4591010,612007,2995],[4591063,612007,3016],[4591116,612007,3037],[4591169,612006,3058],[4591222,612006,3079],[4591275,612005,3100],[4591328,612005,3122],[4591380,612005,3143],[4591433,612004,3164],[4591486,612004,3185],[4591539,612004,3206],[4591592,612003,3228],[4591645,612003,3249],[4591698,612003,3270],[4591751,612002,3291],[4591804,612002,3312],[4591857,612001,3333],[4591910,612001,3355],[4591963,612001,3376],[4592016,612000,3397],[4592068,612000,3418]]]},
{"nom":"deux parties éloignées","zones":[],"garde":[[8,28],[47,69]],"partie":[2492,897],"segs":[[[4590000,609028,0],[4590000,609105,22],[4590000,609182,43],[4590000,609259,64],[4590000,609336,86],[4590000,609414,108],[4590000,609491,129],[4590000,609568,150],[4590000,609645,172],[4590000,609722,194],[4590000,609800,215],[4590000,609877,236],[4590000,609954,258],[4590000,610031,280],[4590000,610108,301],[4590000,610185,322],[4590000,610263,344],[4590000,610340,366],[4590000,610417,387],[4590000,610494,408],[4590000,610571,430],[4590000,610648,452],[4590000,610726,473],[4590000,610803,494],[4590000,610880,516],[4590000,610957,538],[4590000,611034,559],[4590000,611112,580],[4590000,611189,602],[4590000,611266,624],[4590000,611343,645],[4590000,611420,666],[4590000,611497,688],[4590000,611575,710],[4590000,611652,731],[4590000,611729,752],[4590000,611806,774]],[[4590000,612000,2400],[4590053,612000,2421],[4590106,612000,2442],[4590159,612000,2464],[4590212,612000,2485],[4590265,612000,2506],[4590318,612000,2527],[4590371,612000,2549],[4590424,612000,2570],[4590477,612000,2591],[4590530,612000,2612],[4590583,612000,2634],[4590636,612000,2655],[4590689,612000,2676],[4590743,612000,2697],[4590796,612000,2718],[4590849,612000,2740],[4590902,612000,2761],[4590955,612000,2782],[4591008,612000,2803],[4591061,612000,2825],[4591114,612000,2846],[4591167,612000,2867],[4591220,612000,2888],[4591273,612000,2910],[4591326,612000,2931],[4591379,612000,2952],[4591432,612000,2973],[4591485,612000,2994],[4591538,612000,3016],[4591591,612000,3037],[4591644,612000,3058],[4591697,612000,3079],[4591750,612000,3101],[4591803,612000,3122],[4591856,612000,3143],[4591909,612000,3164],[4591962,612000,3186],[4592015,612000,3207],[4592068,612000,3228]]]},
{"nom":"une pause courte","zones":[],"garde":[[9,44]],"partie":[2100,735],"segs":[[[4590000,612000,0],[4590000,612078,22],[4590000,612155,43],[4590000,612233,65],[4590000,612310,86],[4590000,612388,108],[4590000,612465,130],[4590000,612543,151],[4590000,612620,173],[4590000,612698,194],[4590000,612775,216],[4590000,612853,238],[4590000,612930,259],[4590000,613008,281],[4590000,613086,302],[4590000,613163,324],[4590000,613241,346],[4590000,613318,367],[4590000,613396,389],[4590000,613473,410],[4590000,613551,432],[4590000,613628,454],[4590000,613706,475],[4590000,613783,497],[4590000,613861,518],[4590000,613938,540]],[[4590000,614016,600],[4590000,614094,622],[4590000,614171,643],[4590000,614249,665],[4590000,614326,686],[4590000,614404,708],[4590000,614481,730],[4590000,614559,751],[4590000,614636,773],[4590000,614714,794],[4590000,614791,816],[4590000,614869,838],[4590000,614946,859],[4590000,615024,881],[4590000,615101,902],[4590000,615179,924],[4590000,615257,946],[4590000,615334,967],[4590000,615412,989],[4590000,615489,1010],[4590000,615567,1032],[4590000,615644,1054],[4590000,615722,1075],[4590000,615799,1097],[4590000,615877,1118]]]},
{"nom":"une première position fausse","zones":[],"garde":[[10,36]],"partie":[1537,554],"segs":[[[4590809,610837,0],[4590000,612000,1],[4590000,612076,22],[4590000,612153,44],[4590000,612229,65],[4590000,612305,86],[4590000,612382,107],[4590000,612458,129],[4590000,612535,150],[4590000,612611,171],[4590000,612687,192],[4590000,612764,214],[4590000,612840,235],[4590000,612916,256],[4590000,612993,278],[4590000,613069,299],[4590000,613145,320],[4590000,613222,341],[4590000,613298,363],[4590000,613375,384],[4590000,613451,405],[4590000,613527,426],[4590000,613604,448],[4590000,613680,469],[4590000,613756,490],[4590000,613833,512],[4590000,613909,533],[4590000,613985,554],[4590000,614062,575],[4590000,614138,597],[4590000,614215,618],[4590000,614291,639],[4590000,614367,660],[4590000,614444,682],[4590000,614520,703],[4590000,614596,724],[4590000,614673,746],[4590000,614749,767],[4590000,614825,788],[4590000,614902,809],[4590000,614978,831],[4590000,615055,852],[4590000,615131,873],[4590000,615207,894],[4590000,615284,916],[4590000,615360,937]]]},
{"nom":"une zone privée","zones":[[45.9,6.1395,300]],"garde":[[5,33],[50,73]],"partie":[5036,1813],"segs":[[[4590000,608640,0],[4590001,608768,36],[4590002,608895,71],[4590003,609023,107],[4590005,609150,142],[4590006,609278,178],[4590007,609406,213],[4590008,609533,249],[4590009,609661,284],[4590010,609788,320],[4590011,609916,355],[4590013,610044,391],[4590014,610171,427],[4590015,610299,462],[4590016,610426,498],[4590017,610554,533],[4590018,610682,569],[4590019,610809,604],[4590020,610937,640],[4590022,611064,675],[4590023,611192,711],[4590024,611320,746],[4590025,611447,782],[4590026,611575,818],[4590027,611702,853],[4590028,611830,889],[4590030,611957,924],[4590031,612085,960],[4590032,612213,995],[4590033,612340,1031],[4590034,612468,1066],[4590035,612595,1102],[4590036,612723,1138],[4590038,612851,1173],[4590039,612978,1209],[4590040,613106,1244],[4590041,613233,1280],[4590042,613361,1315],[4590043,613489,1351],[4590044,613616,1386],[4590046,613744,1422],[4590047,613871,1457],[4590048,613999,1493],[4590049,614127,1529],[4590050,614254,1564],[4590051,614382,1600],[4590052,614509,1635],[4590054,614637,1671],[4590055,614765,1706],[4590056,614892,1742],[4590057,615020,1777],[4590058,615147,1813],[4590059,615275,1848],[4590060,615402,1884],[4590061,615530,1920],[4590063,615658,1955],[4590064,615785,1991],[4590065,615913,2026],[4590066,616040,2062],[4590067,616168,2097],[4590068,616296,2133],[4590069,616423,2168],[4590071,616551,2204],[4590072,616678,2239],[4590073,616806,2275],[4590074,616934,2311],[4590075,617061,2346],[4590076,617189,2382],[4590077,617316,2417],[4590079,617444,2453],[4590080,617572,2488],[4590081,617699,2524],[4590082,617827,2559],[4590083,617954,2595],[4590084,618082,2630],[4590085,618210,2666],[4590087,618337,2702],[4590088,618465,2737],[4590089,618592,2773],[4590090,618720,2808]]]},
{"nom":"d'un côté à l'autre du 180e méridien","zones":[],"garde":[[6,45]],"partie":[3112,1121],"segs":[[[-1699730,17997872,0],[-1699739,17997946,29],[-1699747,17998021,57],[-1699756,17998095,86],[-1699764,17998170,115],[-1699773,17998244,144],[-1699781,17998319,172],[-1699790,17998393,201],[-1699798,17998468,230],[-1699807,17998542,259],[-1699815,17998617,287],[-1699824,17998691,316],[-1699832,17998766,345],[-1699840,17998840,373],[-1699849,17998915,402],[-1699857,17998989,431],[-1699866,17999064,460],[-1699874,17999138,488],[-1699883,17999213,517],[-1699891,17999287,546],[-1699900,17999362,575],[-1699908,17999436,603],[-1699917,17999511,632],[-1699925,17999586,661],[-1699934,17999660,690],[-1699942,17999735,718],[-1699951,17999809,747],[-1699959,17999884,776],[-1699968,17999958,804],[-1699976,-17999967,833],[-1699985,-17999893,862],[-1699993,-17999818,891],[-1700002,-17999744,919],[-1700010,-17999669,948],[-1700019,-17999595,977],[-1700027,-17999520,1006],[-1700036,-17999446,1034],[-1700044,-17999371,1063],[-1700053,-17999297,1092],[-1700061,-17999222,1120],[-1700070,-17999148,1149],[-1700078,-17999073,1178],[-1700087,-17998999,1207],[-1700095,-17998924,1235],[-1700104,-17998849,1264],[-1700112,-17998775,1293],[-1700120,-17998700,1322],[-1700129,-17998626,1350],[-1700137,-17998551,1379],[-1700146,-17998477,1408],[-1700154,-17998402,1436],[-1700163,-17998328,1465],[-1700171,-17998253,1494],[-1700180,-17998179,1523]]]},
{"nom":"l'hémisphère sud, à l'ouest","zones":[],"garde":[[8,55]],"partie":[3685,1327],"segs":[[[-3345000,-7066000,0],[-3344951,-7066059,28],[-3344901,-7066118,56],[-3344852,-7066177,84],[-3344803,-7066236,112],[-3344753,-7066296,140],[-3344704,-7066355,168],[-3344655,-7066414,195],[-3344605,-7066473,223],[-3344556,-7066532,251],[-3344507,-7066591,279],[-3344458,-7066650,307],[-3344408,-7066709,335],[-3344359,-7066768,363],[-3344310,-7066828,391],[-3344260,-7066887,419],[-3344211,-7066946,447],[-3344162,-7067005,475],[-3344112,-7067064,503],[-3344063,-7067123,530],[-3344014,-7067182,558],[-3343964,-7067241,586],[-3343915,-7067300,614],[-3343866,-7067359,642],[-3343816,-7067419,670],[-3343767,-7067478,698],[-3343718,-7067537,726],[-3343668,-7067596,754],[-3343619,-7067655,782],[-3343570,-7067714,810],[-3343520,-7067773,838],[-3343471,-7067832,865],[-3343453,-7067750,894],[-3343435,-7067667,923],[-3343417,-7067584,951],[-3343399,-7067502,980],[-3343381,-7067419,1008],[-3343363,-7067337,1037],[-3343345,-7067254,1065],[-3343327,-7067171,1094],[-3343309,-7067089,1122],[-3343291,-7067006,1151],[-3343273,-7066923,1179],[-3343255,-7066841,1208],[-3343237,-7066758,1236],[-3343219,-7066675,1265],[-3343201,-7066593,1293],[-3343183,-7066510,1322],[-3343165,-7066428,1350],[-3343147,-7066345,1379],[-3343129,-7066262,1407],[-3343111,-7066180,1436],[-3343093,-7066097,1464],[-3343075,-7066014,1493],[-3343057,-7065932,1522],[-3343039,-7065849,1550],[-3343021,-7065766,1579],[-3343004,-7065684,1607],[-3342986,-7065601,1636],[-3342968,-7065519,1664],[-3342950,-7065436,1693],[-3342932,-7065353,1721]]]},
{"nom":"trop court","zones":[],"garde":null,"partie":null,"segs":[[[4590000,612000,0],[4590000,612076,21],[4590000,612152,42],[4590000,612227,63],[4590000,612303,84],[4590000,612379,106],[4590000,612455,127],[4590000,612530,148],[4590000,612606,169],[4590000,612682,190],[4590000,612758,211],[4590000,612833,232],[4590000,612909,253],[4590000,612985,274],[4590000,613061,295],[4590000,613136,317],[4590000,613212,338],[4590000,613288,359],[4590000,613364,380],[4590000,613439,401],[4590000,613515,422],[4590000,613591,443],[4590000,613667,464],[4590000,613742,485],[4590000,613818,506],[4590000,613894,528],[4590000,613970,549],[4590000,614045,570],[4590000,614121,591],[4590000,614197,612]]]},
{"nom":"onze arrêts","zones":[],"garde":null,"partie":null,"segs":[[[4590000,612000,0],[4590000,612078,22],[4590000,612155,43],[4590000,612233,65],[4590000,612310,86]],[[4590000,612517,400],[4590000,612594,422],[4590000,612672,443],[4590000,612750,465],[4590000,612827,486]],[[4590000,613034,800],[4590000,613111,822],[4590000,613189,843],[4590000,613266,865],[4590000,613344,886]],[[4590000,613551,1200],[4590000,613628,1222],[4590000,613706,1243],[4590000,613783,1265],[4590000,613861,1286]],[[4590000,614068,1600],[4590000,614145,1622],[4590000,614223,1643],[4590000,614300,1665],[4590000,614378,1686]],[[4590000,614585,2000],[4590000,614662,2022],[4590000,614740,2043],[4590000,614817,2065],[4590000,614895,2086]],[[4590000,615101,2400],[4590000,615179,2422],[4590000,615257,2443],[4590000,615334,2465],[4590000,615412,2486]],[[4590000,615618,2800],[4590000,615696,2822],[4590000,615773,2843],[4590000,615851,2865],[4590000,615929,2886]],[[4590000,616135,3200],[4590000,616213,3222],[4590000,616290,3243],[4590000,616368,3265],[4590000,616445,3286]],[[4590000,616652,3600],[4590000,616730,3622],[4590000,616807,3643],[4590000,616885,3665],[4590000,616962,3686]],[[4590000,617169,4000],[4590000,617247,4022],[4590000,617324,4043],[4590000,617402,4065],[4590000,617479,4086]],[[4590000,617686,4400],[4590000,617764,4422],[4590000,617841,4443],[4590000,617919,4465],[4590000,617996,4486]]]},
{"nom":"des décimales","zones":[],"garde":[[6,23]],"partie":[1486,535],"segs":[[[4590027.25,612039.5,0],[4589963.25,611973.5,31],[4589899.25,611907.5,63],[4589835.25,611841.5,94],[4589772.25,611775.5,126],[4589708.25,611709.5,157],[4589644.25,611643.5,189],[4589580.25,611577.5,220],[4589516.25,611512.5,252],[4589452.25,611446.5,283],[4589388.25,611380.5,315],[4589325.25,611314.5,346],[4589261.25,611248.5,378],[4589197.25,611182.5,409],[4589133.25,611116.5,441],[4589069.25,611050.5,472],[4589005.25,610984.5,504],[4588941.25,610918.5,535],[4588878.25,610852.5,566],[4588814.25,610787.5,598],[4588750.25,610721.5,629],[4588686.25,610655.5,661],[4588622.25,610589.5,692],[4588558.25,610523.5,724],[4588495.25,610457.5,755],[4588431.25,610391.5,787],[4588367.25,610325.5,818],[4588303.25,610259.5,850],[4588239.25,610193.5,881],[4588175.25,610127.5,913],[4588111.25,610062.5,944]]]}
]}
$cas$::jsonb as doc;
do $$
declare a uuid := pg_temp.player('Reference'); r record; c record; v jsonb; w jsonb; n integer := 0;
begin
  insert into auth.identities(id, provider_id, user_id, provider) select (doc ->> 'cle')::uuid, 'ref', a, 'email' from ref;
  for c in select (x ->> 0)::double precision as lat, (x ->> 1)::double precision as lon, (x ->> 2)::double precision as e, (x ->> 3)::double precision as nn from ref, jsonb_array_elements(doc -> 'decalages') x loop
    select * into r from private.titan_place_shift_v1(a, c.lat, c.lon); n := n + 1;
    assert abs(r.east_m - c.e) < 1e-3 and abs(r.north_m - c.nn) < 1e-3, format('the shift at %s, %s: %s', c.lat, c.lon, r);
  end loop;
  assert n = 8, 'eight places';
  for c in select x ->> 'nom' as nom, x -> 'zones' as zones, x -> 'segs' as segs, x -> 'garde' as garde, x -> 'partie' as partie, x -> 'pauses' as pauses from ref, jsonb_array_elements(doc -> 'cas') x loop
    delete from private.titan_private_zones where user_id = a;
    insert into private.titan_private_zones(user_id, name, lat, lon, radius_m) select a, 'Zone', (z ->> 0)::double precision, (z ->> 1)::double precision, (z ->> 2)::integer from jsonb_array_elements(c.zones) z;
    v := private.titan_trace_cut_v1(a, jsonb_build_object('segs', c.segs));
    select jsonb_agg((select jsonb_agg(jsonb_build_array(p.v -> 0, p.v -> 1) order by p.n)
                        from (select x.v, row_number() over (order by s.n, x.n) - 1 as n from jsonb_array_elements(c.segs) with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality x(v, n)) p
                       where p.n between (l.v ->> 0)::integer and (l.v ->> 1)::integer) order by l.n) into w from jsonb_array_elements(case jsonb_typeof(c.garde) when 'array' then c.garde else '[]' end) with ordinality l(v, n);
    n := n + 1;
    assert v is not distinct from w, format('%s: %s', c.nom, v);
    v := private.titan_trace_shared_v1(a, jsonb_build_object('segs', c.segs, 'pauses', c.pauses));
    assert case when v is null then c.partie = 'null' else jsonb_build_array(v -> 'distanceM', v -> 'seconds') = c.partie end, format('%s, its length and its time: %s', c.nom, v - 'segs');
  end loop;
  assert n = 21, 'thirteen tracks';
end $$;
rollback;
