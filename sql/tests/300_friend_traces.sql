-- Mission F41 (migration 20270105360100): the trace of a friend's outing in the feed. Synthetic accounts, invented positions, full rollback.
-- The common cut itself is tried in 300_trace_cut.sql.
-- A. The figures next to a drawing: those of what is drawn, whatever was walked where nothing is shown. The start shown on request; a private zone never.
-- C. A loop too short, a trace in pieces, a pause: what is shown, what is not.
-- D. What leaves is a drawing: no place, no scale, no time, no altitude, a bounded number of points and bytes.
-- E. Sharing: closed flag, age, somebody else's session, no route, the words next to the drawing. The old way of sharing carries no trace.
-- F. Reading, straight from the server: a visitor, a stranger, a request not accepted, a former friend, a block either way, a suspended author, an author
--    under 15, a hidden or private share, a session put away, ninety days, a closed flag. Refused and unknown answer the same: nothing.
-- G. Taking back: the author at any time, the share erased, the session, the route, the account.
-- H. A private zone added, widened or moved after the share, for a drawing as for the route of an outing or of a common challenge. A challenge under way and
--    a figure of the cairn change nothing to a trace.
-- I. Export, retention. J. Every function that reads a trace is known. K. The secret of an account does not follow its ways of signing in.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
set local jit = off;
-- The draws of this file are always the same: the key, the noise of the GPS.
update private.titan_zone_key set key = '6f1d3a52-7a10-4a55-9a43-0c1d2e3f4a5b';
do $$ begin perform setseed(0.41); end $$;
create function pg_temp.be(p uuid) returns void language sql as $f$ select set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, true) $f$;
create function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create function pg_temp.player(p_name text, u uuid default gen_random_uuid()) returns uuid language plpgsql as $f$
declare who text := current_setting('request.jwt.claims', true);
begin
  perform pg_temp.be(null); insert into auth.users(id, raw_user_meta_data) values (u, '{"age_band": "15+", "age_declared_at": "2026-12-01T08:00:00.000Z"}'); update public.profiles set username = p_name where id = u;
  perform set_config('request.jwt.claims', coalesce(who, ''), true); return u;
end $f$;
create function pg_temp.friends(a uuid, b uuid, p_status text default 'accepted') returns void language plpgsql as $f$
declare who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('titan.friendship_insert', 'invite', true), pg_temp.be(a);
  insert into public.friendships(user_id_1, user_id_2, status) values (a, b, p_status);
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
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
-- A session saved with its route, as the applications do. Answers the session.
create function pg_temp.outing(p_user uuid, p_track jsonb, p_km numeric default 10.42, p_unit text default 'km', p_origin text default 'recorded') returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); e uuid := gen_random_uuid(); who text := current_setting('request.jwt.claims', true);
begin
  perform pg_temp.be(null);
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, client_event_id) values (v, p_user, 'running', p_km, p_unit, 10, now() - interval '2 hours', '{"serverReward": true, "duration": 52}', e);
  if p_track is not null then
    insert into private.titan_routes(user_id, client_route_id, sport, started_at, distance_m, duration_s, points, track, event_id, origin)
      values (p_user, 'qa-' || e, 'running', now() - interval '2 hours', 10420, 3120, (select sum(jsonb_array_length(s)) from jsonb_array_elements(p_track -> 'segs') s), p_track, e::text, p_origin);
  end if;
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return v;
end $f$;

-- A. The figures next to a drawing.
do $$
declare a uuid := pg_temp.player('Mots', '41000000-0000-4000-8000-00000000000d'); lat constant double precision := 45.9; lon constant double precision := 6.12; v record; w record; x record; t jsonb; d double precision;
  main jsonb := pg_temp.timed(pg_temp.way(lat, lon, array[0, 0, 5000, 0, 5000, 3000]), 1000, 10); more jsonb := pg_temp.way(lat, lon, array[0, 0, 100, 120, -120, 90, 60, -140, -100, -60, 0, 0]);
begin
  -- Eight hundred metres and ten minutes more around the start, none of it drawn: the same drawing, the same distance, the same time.
  select * into v from private.titan_trace_friends_v1(a, pg_temp.track(main), true);
  select * into w from private.titan_trace_friends_v1(a, pg_temp.track(pg_temp.timed(more, 0, 6) || main), true);
  assert v.shape is not null and v = w, format('what is told knows what is shown, and nothing else: %s, %s', v, w);
  d := (select sum(l.metres) from private.titan_trace_lines_v1(a, pg_temp.track(main), true) l);
  assert v.km = round((d / 1000)::numeric, 1) and v.km between 6.6 and 7.4 and abs(v.seconds - d / 10 * 3.6) < 3, 'the length of the lines, and the time they took at 10 km/h: ' || v;
  -- A pause in the middle is not counted, recorded or cut; a pause where nothing is drawn changes nothing.
  t := pg_temp.track(main) || '{"pauses": [[1900, 2000]]}'; select * into w from private.titan_trace_friends_v1(a, t, true); assert w.km = v.km and w.seconds = v.seconds - 100, 'a pause: ' || w;
  t := pg_temp.track(main) || '{"pauses": [[1000, 1060]]}'; select * into w from private.titan_trace_friends_v1(a, t, true); assert w = v, 'a pause that is not shown says nothing: ' || w;
  t := pg_temp.track(pg_temp.timed(pg_temp.way(lat, lon, array[0, 0, 3000, 0]), 0, 10), pg_temp.timed(pg_temp.way(lat, lon, array[3040, 0, 6000, 0]), 1200, 10)); select * into w from private.titan_trace_friends_v1(a, t, true);
  assert jsonb_array_length(w.shape -> 'lines') = 1 and abs(w.seconds - (w.km - 0.04) * 360) < 20, 'nor is the time between two parts: ' || w;
  -- No time recorded: no time told.
  select * into w from private.titan_trace_friends_v1(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 5000, 0, 5000, 3000])), true); assert w.shape = v.shape and w.km = v.km and w.seconds is null, 'without times: ' || w;
  -- The start shown because the author asked: the whole way, and no figure to change.
  select * into w from private.titan_trace_friends_v1(a, pg_temp.track(main), false);
  assert w.km is null and w.seconds is null and w.shape = private.titan_trace_shape_v1(jsonb_build_array(main)), 'whole: ' || w;
  -- A private zone stays hidden all the same, and the figures follow what is shown.
  perform pg_temp.be(a); perform public.titan_private_zone_save_v1(null, 'Maison', lat, lon, 200); perform pg_temp.be(null);
  select * into x from private.titan_trace_friends_v1(a, pg_temp.track(main), false);
  assert x.shape <> w.shape and x.km < 7.7 and x.seconds is not null and (select min(pg_temp.near(jsonb_build_array(l.points), lat, lon)) from private.titan_trace_lines_v1(a, pg_temp.track(main), false) l) >= 500, 'the zone: ' || x;
  assert pg_temp.near((select jsonb_agg(l.points) from private.titan_trace_lines_v1(a, pg_temp.track(main), false) l), lat + 3000 / 111195.08, lon + 5000 / (111195.08 * cos(radians(lat)))) < 1, 'and the other end is shown';
end $$;

create function pg_temp.drawn(p_user uuid, p_track jsonb, p_hide boolean default true) returns jsonb language sql as $f$ select shape from private.titan_trace_friends_v1(p_user, p_track, p_hide) $f$;
-- C, D. What is shown.
do $$
declare a uuid := pg_temp.player('C'); lat constant double precision := 45.9; lon constant double precision := 6.12; v jsonb; w jsonb; t text; i integer; big double precision[] := '{}'; segs jsonb[] := '{}';
begin
  assert pg_temp.drawn(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 400, 0, 400, 400, 0, 400, 0, 0]))) is null, 'a loop of 1.6 km around the home: nothing';
  assert pg_temp.drawn(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 0, 1500]))) is null, 'less than a kilometre left: nothing';
  assert pg_temp.drawn(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 0, 2500]))) is not null, 'more: a trace';
  assert pg_temp.drawn(a, '{"segs": []}') is null and pg_temp.drawn(a, '{"segs": [[[4590000, 612000, 0, null]]]}') is null, 'nothing recorded';
  for i in 0 .. 11 loop segs := segs || pg_temp.way(lat, lon, array[i * 2600, 0, i * 2600 + 2400, 0]); end loop;
  assert pg_temp.drawn(a, pg_temp.track(variadic segs)) is null, 'eleven holes: a trace in pieces is not shown';

  v := pg_temp.drawn(a, pg_temp.track(pg_temp.way(lat, lon, array[0, 0, 3000, 0, 3000, 1500, 0, 1500, 0, 0])));
  assert (select array_agg(k order by k) from jsonb_object_keys(v) k) = array['h', 'lines', 'v', 'w'] and v -> 'v' = '1', 'a drawing and nothing else: ' || v::text;
  assert greatest((v ->> 'w')::integer, (v ->> 'h')::integer) = 1000, 'its longer side is always 1,000: the scale is not told';
  assert not exists (select 1 from jsonb_array_elements(v -> 'lines') l, jsonb_array_elements(l) with ordinality c(x, n) where (x)::text !~ '^\d{1,4}$' or (x)::integer > case when n % 2 = 1 then (v ->> 'w')::integer else (v ->> 'h')::integer end), 'whole numbers inside the drawing';
  assert not exists (select 1 from jsonb_array_elements(v -> 'lines') l where jsonb_array_length(l) % 2 = 1 or jsonb_array_length(l) < 4), 'lines of two points at least';
  assert v::text not like '%7777%' and v::text not like '%4321%' and v::text not like '%4590%' and v::text not like '%6120%', 'no time, no altitude, no place';
  -- North is up: the first corner of this outing is its east, the way back goes west above it.
  assert (select max((x)::integer) from jsonb_array_elements(v #> '{lines,0}') with ordinality c(x, n) where n % 2 = 1) = (v ->> 'w')::integer, 'east is right';
  -- The same way, elsewhere and twice as long, gives the same drawing.
  w := private.titan_trace_shape_v1(jsonb_build_array(pg_temp.way(45, 6, array[0, 0, 3000, 0, 3000, 1500, 500, 1500])));
  assert w = private.titan_trace_shape_v1(jsonb_build_array(pg_temp.way(45, -120, array[0, 0, 3000, 0, 3000, 1500, 500, 1500]))) and w = private.titan_trace_shape_v1(jsonb_build_array(pg_temp.way(45, 6, array[0, 0, 6000, 0, 6000, 3000, 1000, 3000]))), 'the drawing says neither where nor how long: ' || w::text;
  assert w = '{"v": 1, "w": 1000, "h": 500, "lines": [[0, 500, 1000, 500, 1000, 0, 167, 0]]}', 'four corners, four points: ' || w::text;
  assert private.titan_trace_shape_v1(jsonb_build_array(pg_temp.way(-17, 179.99, array[0, 0, 3000, 0, 3000, 1500, 500, 1500]))) = w, 'over the antimeridian too';

  -- 3,000 points that never stop turning: the heaviest trace the server keeps.
  for i in 0 .. 1499 loop big := big || (i * 20.0 + 600 * sin(i / 3.0)) || (900 * cos(i / 2.0)); end loop;
  w := pg_temp.track(pg_temp.way(lat, lon, big, 100000));
  assert jsonb_array_length(w #> '{segs,0}') = 1500;
  v := pg_temp.drawn(a, w);
  assert (select sum(jsonb_array_length(l)) / 2 from jsonb_array_elements(v -> 'lines') l) <= 120 and octet_length(v::text) <= 2048, 'bounded: ' || octet_length(v::text) || ' bytes';
  -- Forty passages in front of the home: forty holes in the line, twenty pieces at most.
  big := '{}'; for i in 1 .. 40 loop big := big || array[3000.0, i * 50.0, -3000.0, i * 5.0]; end loop;
  v := pg_temp.drawn(a, pg_temp.track(pg_temp.way(lat, lon, array[0.0, 0.0] || big, 100)));
  assert jsonb_array_length(v -> 'lines') <= 20 and (select sum(jsonb_array_length(l)) / 2 from jsonb_array_elements(v -> 'lines') l) <= 120, 'pieces are counted too';
end $$;

-- E. The words of an outing of 10.42 km in 52 minutes 13 whose drawing shows 9.6 km in 50 minutes. The other figures are somebody's own words, and stay.
do $$
declare q record; k constant numeric[] := array[10.42]; n constant numeric[] := array[52, 52.22];
begin
  for q in select * from (values
    ('Course à pied, 10,42 km, 52:13, 5:01 /km', 'Course à pied, 9,6 km, 50:00, 5:13 /km'), ('10,4 km en 52 min', '9,6 km en 50 min'), ('Vélo, 10.42 km, 0:52:13, 12.0 km/h, +310 m', 'Vélo, 9.6 km, 50:00, 11.5 km/h, +310 m'),
    ('10,42 km en 52 min, dénivelé 120 m', '9,6 km en 50 min, dénivelé 120 m'), (E'10,42\u00a0km en 50 min', E'9,6\u00a0km en 50 min'), (E'10,4\u202fkm', E'9,6\u202fkm'), ('10 km', '9,6 km'), ('11 km', '9,6 km'), ('9,6 km', '9,6 km'),
    ('62 km en 2 h 41, 1 180 m de dénivelé', '62 km en 2 h 41, 1 180 m de dénivelé'), ('5:01 /km, 10.4 km', '5:13 /km, 9.6 km'), ('10,4 km puis 3,6 km', '9,6 km puis 3,6 km'), ('5''01"/km', '5:13/km'), ('Sortie du matin', 'Sortie du matin'),
    ('10.42km', '9.6km'), ('12,1 km / h', '11,5 km / h'), ('avant : 5:02 /km', 'avant : 5:13 /km'), ('le 5 km à 4:40 /km', 'le 5 km à 4:40 /km'), ('le 5 km en 25 min', 'le 5 km en 25 min'), ('1.10 km', '1.10 km'), ('8.10.42 km', '8.10.42 km'), ('10,42 km,5:01 /km', '9,6 km,5:13 /km'),
    ('De 9,5 km à 19,5 km', 'De 9,5 km à 19,5 km'), ('10,5 km', '9,6 km'), ('avant : 9,8 km', 'avant : 9,8 km'), ('110,42 km', '110,42 km'), ('0,4 km puis 10,4 km', '0,4 km puis 9,6 km'), ('0 h 52', '50 min'), ('1 h 52', '1 h 52'), ('120:52:13', '120:52:13'), (null, null)) x(t, w) loop
    assert private.titan_trace_text_v1(q.t, k, n, 9.6, 3000, true) is not distinct from q.w, format('« %s » gives « %s »', q.t, private.titan_trace_text_v1(q.t, k, n, 9.6, 3000, true));
    assert private.titan_trace_text_v1(q.w, k, n, 9.6, 3000, true) is not distinct from q.w, 'twice, the same: ' || q.w;
  end loop;
  -- A trace without times: neither the time nor the pace of the session is told next to it.
  for q in select * from (values ('Course à pied, 10,42 km, 52:13, 5:01 /km', 'Course à pied, 9,6 km'), ('10,42 km en 52 min, dénivelé 120 m', '9,6 km, dénivelé 120 m'), ('12,1 km/h', ''), ('Vélo, 10,4 km, 52 min', 'Vélo, 9,6 km'), ('62 km en 2 h 41', '62 km en 2 h 41')) y(t, w) loop
    assert private.titan_trace_text_v1(q.t, k, n, 9.6, null, true) = q.w and private.titan_trace_text_v1(q.w, k, n, 9.6, null, true) = q.w, format('without times, « %s » gives « %s »', q.t, private.titan_trace_text_v1(q.t, k, n, 9.6, null, true));
  end loop;
  -- More than an hour, and more than a hundred kilometres.
  assert private.titan_trace_text_v1('Vélo, 120 km, 4 h 00, 30 km/h, 4:00:12', array[120.4], array[240.2], 119, 14280, true) = 'Vélo, 119 km, 3 h 58, 30 km/h, 3:58:00', private.titan_trace_text_v1('Vélo, 120 km, 4 h 00, 30 km/h, 4:00:12', array[120.4], array[240.2], 119, 14280, true);
  assert private.titan_trace_text_v1('1 h 02', array[10.42], array[62], 9.6, 3600, true) = '1 h', 'a whole hour';
  -- The share of another outing: only the very figure of this one goes, and its own pace stays.
  assert private.titan_trace_text_v1('Course à pied : plus longue distance 11,2 km, 5:01 /km', k, n, 9.6, 3000, false) = 'Course à pied : plus longue distance 11,2 km, 5:01 /km', 'another outing';
  assert private.titan_trace_text_v1('avant : 10,4 km', k, n, 9.6, 3000, false) = 'avant : 9,6 km' and private.titan_trace_text_v1('avant : 10,42 km', k, n, 9.6, 3000, false) = 'avant : 9,6 km', 'the figure of this one';
end $$;

-- E to I. People.
create temporary table qa (n text primary key, id uuid not null);
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa where n = p $f$;
create function pg_temp.sees(p text, q text) returns boolean language plpgsql as $f$ begin perform pg_temp.be(pg_temp.w(p)); return public.titan_moment_traces_v1(array[pg_temp.w(q)]) ? pg_temp.w(q)::text; end $f$;
create function pg_temp.loop_(p_east double precision default 0) returns jsonb language sql as $f$ select pg_temp.track(pg_temp.timed(pg_temp.way(45.9, 6.12, array[p_east, 0, p_east + 3000, 0, p_east + 3000, 2000, p_east, 2000, p_east, 0]), 0, 11.5)) $f$;
insert into qa select n, pg_temp.player(n) from unnest(array['auteur', 'ami', 'inconnu', 'demande', 'ancien', 'bloque', 'bloqueur']) n;
do $$ begin
  perform pg_temp.friends(pg_temp.w('auteur'), pg_temp.w(n)) from unnest(array['ami', 'ancien', 'bloque', 'bloqueur']) n;
  perform pg_temp.friends(pg_temp.w('demande'), pg_temp.w('auteur'), 'pending');
  insert into qa values ('sortie', pg_temp.outing(pg_temp.w('auteur'), pg_temp.loop_()));
end $$;
do $$
declare u uuid := pg_temp.w('auteur'); s uuid := pg_temp.w('sortie'); v jsonb; old uuid; m uuid; n integer; f regprocedure; q text; i integer; c record; km text; mn text; al text;
begin
  -- The flag is not opened by the file, and the server decides: closed, nothing is prepared, shared or read.
  perform pg_temp.be(u);
  assert pg_temp.err(format('select public.titan_moment_trace_preview_v1(%L)', s)) = 'FEATURE_DISABLED' and pg_temp.err(format('select public.titan_moment_share_trace_v1(%L, null, %L, %L)', 'x', 'running', s)) = 'FEATURE_DISABLED', 'closed';
  assert public.titan_moment_traces_v1(array[s]) = '{}', 'closed, nothing to read';
  old := (public.titan_moment_share('session', 'Course à pied', '10,4 km en 52 min', 'running', s) ->> 'id')::uuid;
  perform public.titan_moment_share('record', 'Course à pied : plus longue distance 10,4 km', 'avant : 9,8 km', 'running', s);
  perform public.titan_moment_share('record', 'Course à pied : meilleure allure 5:01 /km', 'avant : 5:12 /km', 'running');
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.traces_amis', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  assert public.titan_moment_traces_v1(array[old]) = '{}', 'an older share has no trace, and gets none';

  -- What the author sees before sending is what the friends receive, start hidden or not, with what the words will tell.
  select * into c from private.titan_trace_friends_v1(u, pg_temp.loop_(), true);
  km := replace(trim_scale(c.km)::text, '.', ','); mn := round(c.seconds / 60.0)::text; al := (round(c.seconds / c.km)::integer / 60) || ':' || lpad((round(c.seconds / c.km)::integer % 60)::text, 2, '0');
  v := public.titan_moment_trace_preview_v1(s);
  assert v -> 'cut' = c.shape || jsonb_build_object('km', c.km, 's', c.seconds) and c.km between 8.3 and 9.4 and v -> 'whole' = pg_temp.drawn(u, pg_temp.loop_(), false) || '{"km": null, "s": null}'
     and v -> 'km' = '[10.42]' and v -> 'min' = '[52.00]' and (select array_agg(k order by k) from jsonb_object_keys(v) k) = array['cut', 'elsewhere', 'km', 'min', 'whole'] and v -> 'elsewhere' = 'false', 'the preview: ' || (v #- '{cut,lines}' #- '{whole,lines}')::text;
  assert public.titan_moment_trace_preview_v1(gen_random_uuid()) is null and public.titan_moment_trace_preview_v1(pg_temp.outing(u, null)) is null, 'no session, no route: no trace';
  assert public.titan_moment_trace_preview_v1(pg_temp.outing(u, pg_temp.loop_(), 10, 'km', 'planned')) is null, 'a planned route is not an outing';
  assert public.titan_moment_trace_preview_v1(pg_temp.outing(u, pg_temp.loop_(), 10420, 'm')) is null, 'a session counted in metres would tell its exact length';
  perform pg_temp.be(pg_temp.w('ami'));
  assert public.titan_moment_trace_preview_v1(s) is null and pg_temp.err(format('select public.titan_moment_share_trace_v1(%L, null, %L, %L)', 'x', 'running', s)) = 'TRACE_UNAVAILABLE', 'the session of somebody else';

  -- Shared, with its words, and the earlier share of the same session no longer tells the exact length.
  perform pg_temp.be(u); select count(*) into n from public.titan_moments where user_id = u;
  assert pg_temp.err(format('select public.titan_moment_share_trace_v1(%L, null, %L, %L)', 'x', 'running', pg_temp.outing(u, pg_temp.track(pg_temp.way(45.9, 6.12, array[0, 0, 0, 1000]))))) = 'TRACE_UNAVAILABLE'
     and (select count(*) from public.titan_moments where user_id = u) = n, 'too short: refused, and nothing is shared without the person knowing';
  v := public.titan_moment_share_trace_v1('Course à pied', '10,42 km en 52 min, 5:01 /km', 'running', s); m := (v ->> 'id')::uuid; insert into qa values ('partage', m);
  assert v ->> 'user_id' = u::text and v ->> 'kind' = 'session' and v ->> 'visibility' = 'friends' and v ->> 'detail' = format('%s km en %s min, %s /km', km, mn, al) and v ->> 'log_id' = s::text, 'the share, start hidden unless told otherwise: ' || v::text;
  assert (select hide_start from private.titan_moment_traces where moment_id = m) and (select detail from public.titan_moments where id = old) = format('%s km en %s min', km, mn), 'the earlier share of this session says no more';
  -- A record is not the length of what is shown: it goes without its figure.
  assert (select string_agg(title || '|' || coalesce(detail, ''), ' ; ' order by created_at, title) from public.titan_moments where user_id = u and kind = 'record') = 'Course à pied : meilleure allure|avant : 5:12 /km ; Course à pied : plus longue distance|avant : 9,8 km', 'nor does its record: '
    || (select string_agg(title || '|' || coalesce(detail, ''), ' ; ' order by created_at, title) from public.titan_moments where user_id = u and kind = 'record');
  -- What is shared later: the record of this outing, with or without its session (the applications do not name one the server has not confirmed), and the next
  -- record, which says what it beats.
  assert public.titan_moment_share('record', 'Course à pied : plus longue distance 10,4 km', '10,42 km, 5:01 /km', 'running', s) ->> 'title' = 'Course à pied : plus longue distance', 'a record after the drawing';
  assert (public.titan_moment_share('record', 'Course à pied : plus longue distance 10,4 km', '10,42 km, 5:01 /km', 'running') -> 'detail') = 'null', 'the same without its session';
  assert (public.titan_moment_share('record', 'Course à pied : plus longue distance 14,1 km', 'avant : 10,4 km', 'running', pg_temp.outing(u, null, 14.1)) - array['id', 'created_at', 'user_id', 'log_id', 'hidden', 'visibility', 'sport', 'kind'])
    = jsonb_build_object('title', 'Course à pied : plus longue distance 14,1 km', 'detail', format('avant : %s km', km)), 'the record that beats it';
  -- The same drawing for a session whose journal says 11.9 km: the words do not follow the journal.
  assert public.titan_moment_share_trace_v1('Course à pied, 11,9 km', '10,42 km à la montre', 'running', pg_temp.outing(u, pg_temp.loop_(), 11.9)) - array['id', 'created_at', 'user_id', 'log_id', 'hidden', 'visibility', 'sport', 'kind']
    = jsonb_build_object('title', format('Course à pied, %s km', km), 'detail', format('%s km à la montre', km)), 'what is told comes from the drawing';
  assert public.titan_moment_traces_v1(array[m, old]) = jsonb_build_object(m, pg_temp.drawn(u, pg_temp.loop_())), 'the author reads the trace of the new share only';
  assert public.titan_social_overview()::text not like '%"lines"%', 'the feed of the older applications does not change';

  -- F. Rights.
  foreach q in array array['select', 'insert', 'update', 'delete'] loop
    assert not has_table_privilege('authenticated', 'private.titan_moment_traces', q) and not has_table_privilege('anon', 'private.titan_moment_traces', q), 'no direct access';
  end loop;
  assert (select relrowsecurity from pg_class where oid = 'private.titan_moment_traces'::regclass), 'row level security';
  n := 0;
  for f in select p.oid from pg_proc p join pg_namespace x on x.oid = p.pronamespace where x.nspname in ('public', 'private') and (p.proname like 'titan\_moment\_trace%' or p.proname like 'titan\_trace\_%' or p.proname in ('titan_moment_share_trace_v1', 'titan_session_trace_v1')) loop
    assert not has_function_privilege('anon', f, 'execute'), 'not a visitor: ' || f;
    assert has_function_privilege('authenticated', f, 'execute') = (f::text !~ '^private\.'), 'an account calls the public ones only: ' || f; n := n + 1;
  end loop;
  assert n >= 9, 'functions looked at: ' || n;
  perform pg_temp.be(null);
  assert (select array_agg(distinct pg_temp.err(x)) from unnest(array['select public.titan_moment_traces_v1(array[gen_random_uuid()])', 'select public.titan_moment_trace_preview_v1(gen_random_uuid())',
    'select public.titan_moment_share_trace_v1(''x'', null, null, gen_random_uuid())', 'select public.titan_moment_trace_remove_v1(gen_random_uuid())']) x) = array['AUTH_REQUIRED'], 'a visitor gets nothing';
  assert pg_temp.sees('auteur', 'partage') and pg_temp.sees('ami', 'partage'), 'the author and a friend';
  assert not pg_temp.sees('inconnu', 'partage') and not pg_temp.sees('demande', 'partage'), 'neither a stranger nor somebody who asked';
  assert public.titan_moment_traces_v1(array[pg_temp.w('partage'), gen_random_uuid()]) = '{}' and public.titan_moment_traces_v1('{}') = '{}' and public.titan_moment_traces_v1(null) = '{}', 'refused and unknown answer the same';
  assert pg_temp.err('select public.titan_moment_traces_v1(array(select gen_random_uuid() from generate_series(1, 21)))') = 'TOO_MANY' and pg_temp.err('select public.titan_moment_traces_v1(array(select gen_random_uuid() from generate_series(1, 20)))') = 'ok', 'twenty at a time';
  -- The older functions still refuse what they refused: nothing here opens a share to somebody else.
  assert not pg_temp.sees('inconnu', 'partage') and pg_temp.err(format('select public.titan_moment_cheer(%L)', pg_temp.w('partage'))) <> 'ok', 'nor can a stranger cheer';

  -- No share goes to a group today: being in the author's group opens nothing, and leaving it closes nothing more.
  perform pg_temp.be(u); perform public.titan_create_guild('Groupe QA', ''); perform pg_temp.be(null);
  insert into public.guild_members(guild_id, user_id, role) select guild_id, pg_temp.w(x), 'member' from public.guild_members, unnest(array['inconnu', 'ami']) x where user_id = u;
  assert not pg_temp.sees('inconnu', 'partage') and pg_temp.sees('ami', 'partage'), 'in the same group, without being friends: nothing';
  perform pg_temp.be(null); delete from public.guild_members where user_id = pg_temp.w('ami'); assert pg_temp.sees('ami', 'partage'), 'a friend who left the group is still a friend';

  -- A friend no more, a block either way.
  assert pg_temp.sees('ancien', 'partage') and pg_temp.sees('bloque', 'partage') and pg_temp.sees('bloqueur', 'partage');
  perform pg_temp.be(u); perform public.titan_social_remove(pg_temp.w('ancien'));
  perform public.titan_block_user(pg_temp.w('bloque'), 'web'); perform pg_temp.be(pg_temp.w('bloqueur')); perform public.titan_block_user(u, 'web');
  assert not pg_temp.sees('ancien', 'partage') and not pg_temp.sees('bloque', 'partage') and not pg_temp.sees('bloqueur', 'partage'), 'nothing after a departure or a block';
  assert pg_temp.sees('ami', 'partage'), 'the others as before';
end $$;

do $$
declare u uuid := pg_temp.player('Entier'); v jsonb;
begin
  perform pg_temp.be(u);
  -- The author took the option off, for this share only: the whole way, with the figures of the session.
  v := public.titan_moment_share_trace_v1('Course à pied', '10,42 km en 52 min, 5:01 /km', 'running', pg_temp.outing(u, pg_temp.loop_(60000)), false);
  assert v ->> 'detail' = '10,42 km en 52 min, 5:01 /km' and (select not t.hide_start and t.km is null and t.seconds is null and t.shape = private.titan_trace_shape_v1(pg_temp.loop_(60000) -> 'segs') from private.titan_moment_traces t where t.moment_id = (v ->> 'id')::uuid), 'whole: ' || v::text;
  v := public.titan_moment_share_trace_v1('Course à pied', null, 'running', pg_temp.outing(u, pg_temp.loop_(70000)), null); assert (select hide_start from private.titan_moment_traces where moment_id = (v ->> 'id')::uuid), 'no answer: hidden';
end $$;

-- What makes a trace silent, one thing at a time; each is put back.
do $$
declare q record; u uuid := pg_temp.w('auteur'); s uuid := pg_temp.w('sortie'); m uuid := pg_temp.w('partage');
begin
  for q in select * from (values
    ('the share is hidden by the moderation', format('update public.titan_moments set hidden = true where id = %L', m), format('update public.titan_moments set hidden = false where id = %L', m), true),
    ('the share is private', format('update public.titan_moments set visibility = ''private'' where id = %L', m), format('update public.titan_moments set visibility = ''friends'' where id = %L', m), false),
    ('the author is suspended', format('update public.profiles set is_suspended = true where id = %L', u), format('update public.profiles set is_suspended = false where id = %L', u), false),
    ('the session is put away', format('update public.training_logs set archived_at = now() where id = %L', s), format('update public.training_logs set archived_at = null where id = %L', s), true),
    ('ninety days are over', format('update public.titan_moments set created_at = now() - interval ''91 days'' where id = %L', m), format('update public.titan_moments set created_at = now() where id = %L', m), true),
    ('the flag is closed', 'update private.titan_feature_flags set enabled = false where key = ''screens.traces_amis''', 'update private.titan_feature_flags set enabled = true where key = ''screens.traces_amis''', true)) x(why, off_, on_, author_too) loop
    perform pg_temp.be(null); execute q.off_;
    assert not pg_temp.sees('ami', 'partage'), q.why || ': a friend reads nothing';
    assert pg_temp.sees('auteur', 'partage') = not q.author_too, q.why || ': the author';
    perform pg_temp.be(null); execute q.on_;
    assert pg_temp.sees('ami', 'partage'), q.why || ': put back';
  end loop;
end $$;

-- The age, put back: a trace never comes back by itself. Its author shows it again, session by session.
do $$
declare u uuid := pg_temp.player('Retour'); s uuid[]; m uuid[] := '{}'; n uuid; q record; i integer := 0; kept uuid;
begin
  perform pg_temp.friends(u, pg_temp.w('ami'));
  s := array[pg_temp.outing(u, pg_temp.loop_()), pg_temp.outing(u, pg_temp.loop_(20000))]; insert into qa values ('retour', u);
  for q in select * from (values ('13 to 14', '{"age_band": "13-14", "age_declared_at": "2026-12-02T08:00:00.000Z"}'::jsonb), ('no answer', '{}'), ('the moment only', '{"age_band": "13-14", "age_declared_at": null}')) x(why, meta) loop
    i := i + 1; perform pg_temp.be(u); m := '{}';
    m := m || (public.titan_moment_share_trace_v1('Une', null, 'running', s[1]) ->> 'id')::uuid; m := m || (public.titan_moment_share_trace_v1('Deux', null, 'running', s[2]) ->> 'id')::uuid;
    insert into qa values ('retour1-' || i, m[1]), ('retour2-' || i, m[2]);
    -- Another word written in the account is not a new declaration.
    perform pg_temp.be(null); update auth.users set raw_user_meta_data = raw_user_meta_data || '{"terms_version": "x"}' where id = u;
    assert pg_temp.sees('ami', 'retour1-' || i) and pg_temp.sees('retour', 'retour2-' || i), q.why || ': shown';
    perform pg_temp.be(null); update auth.users set raw_user_meta_data = q.meta where id = u;
    assert not pg_temp.sees('ami', 'retour1-' || i) and not pg_temp.sees('retour', 'retour1-' || i), q.why || ': nobody reads it, its author neither';
    perform pg_temp.be(null); update auth.users set raw_user_meta_data = jsonb_build_object('age_band', '15+', 'age_declared_at', '2026-12-0' || (2 + i) || 'T09:00:00.000Z') where id = u;
    assert not pg_temp.sees('ami', 'retour1-' || i) and not pg_temp.sees('ami', 'retour2-' || i) and not pg_temp.sees('retour', 'retour1-' || i), q.why || ': 15 again, and still nothing';
    perform pg_temp.be(u); n := (public.titan_moment_share_trace_v1('Encore', null, 'running', s[1]) ->> 'id')::uuid; insert into qa values ('encore-' || i, n);
    assert pg_temp.sees('ami', 'encore-' || i) and not pg_temp.sees('ami', 'retour1-' || i) and not pg_temp.sees('ami', 'retour2-' || i), q.why || ': shown again, this one only';
    perform pg_temp.be(null); delete from public.titan_moments where user_id = u and id <> all (m || n);
  end loop;
  -- Nobody will read these drawings again: the night takes them, and leaves the one shown since.
  update private.titan_moment_traces set created_at = now() - interval '2 days' where user_id = u; perform private.titan_purge_expired_data_v1();
  assert (select array_agg(moment_id) from private.titan_moment_traces where user_id = u) = array[n] and exists (select 1 from public.titan_moments where id = m[1]), 'the night takes the silent ones, and leaves their shares';
end $$;

-- Where others read the real figures of a session whatever its drawing says, the preview says so: a group, a challenge counted in kilometres or in minutes, a
-- public card with its totals.
do $$
declare u uuid := pg_temp.player('Ailleurs', '41000000-0000-4000-8000-0000000000e1'); o uuid := pg_temp.player('Autre'); s uuid := pg_temp.outing(u, pg_temp.loop_()); g uuid; c uuid; q record;
begin
  perform pg_temp.be(u); assert public.titan_moment_trace_preview_v1(s) -> 'elsewhere' = 'false', 'nobody else counts it';
  perform pg_temp.be(null); insert into public.guilds(owner_id, name, code) values (o, 'Groupe F41', 'QAF41') returning id into g; insert into public.guild_members(guild_id, user_id) values (g, u);
  perform pg_temp.be(u); assert public.titan_moment_trace_preview_v1(s) -> 'elsewhere' = 'true', 'a group reads the minutes of its week';
  perform pg_temp.be(null); delete from public.guild_members where user_id = u; perform pg_temp.be(u); assert public.titan_moment_trace_preview_v1(s) -> 'elsewhere' = 'false', 'the group is left';
  for q in select * from (values ('individual', 'distance_km', 'joined', 5, true, 'running'), ('individual', 'distance_km', 'joined', 5, false, 'cycling'), ('individual', 'effort_minutes', 'joined', 5, true, null), ('commun', 'route', 'joined', 5, true, null), ('commun', 'trial', 'joined', 5, true, null),
      ('individual', 'active_days', 'joined', 5, false, null), ('individual', 'sessions', 'joined', 5, false, null), ('individual', 'distance_km', 'invited', 5, false, 'running'), ('individual', 'distance_km', 'left', 5, false, 'running'), ('individual', 'distance_km', 'joined', -1, false, 'running')) x(kind, metric, status, ends, yes, sport) loop
    perform pg_temp.be(null);
    insert into public.titan_challenges(creator_id, title, metric, sport, target, starts_at, ends_at, kind) values (o, 'Défi F41', q.metric, q.sport, 10, now() - interval '9 days', now() + make_interval(days => q.ends), q.kind) returning id into c;
    insert into public.titan_challenge_members(challenge_id, user_id, status) values (c, u, q.status);
    perform pg_temp.be(u); assert public.titan_moment_trace_preview_v1(s) -> 'elsewhere' = to_jsonb(q.yes), format('%s %s, %s, %s day(s): %s', q.metric, q.sport, q.status, q.ends, q.yes);
    perform pg_temp.be(null); delete from public.titan_challenges where id = c;
  end loop;
  -- The public card: its totals, all sports together or one by one.
  for q in select * from (values (true, true, true, true), (true, true, false, true), (true, false, true, true), (true, false, false, false), (false, true, true, false)) x(open, totals, sports, yes) loop
    perform pg_temp.be(null); delete from public.titan_public_cards where user_id = u;
    insert into public.titan_public_cards(user_id, slug, enabled, show_totals, show_sports) values (u, 'qaf41carte', q.open, q.totals, q.sports);
    perform pg_temp.be(u); assert public.titan_moment_trace_preview_v1(s) -> 'elsewhere' = to_jsonb(q.yes), format('card open %s, totals %s, sports %s: %s', q.open, q.totals, q.sports, q.yes);
  end loop;
end $$;

-- The age: 15 or over, as declared; unknown is no. Nothing is offered, nothing is shared, whatever the application sends. The ordinary share stays.
do $$
declare q record; u uuid := gen_random_uuid(); s uuid; n integer;
begin
  perform pg_temp.player('Jeune', u); s := pg_temp.outing(u, pg_temp.loop_());
  for q in select * from (values ('{"age_band": "13-14"}'::jsonb, false), ('{}', false), (null, false), ('{"age_band": null}', false), ('{"age_band": "15"}', false), ('{"age_band": ["15+"]}', false), ('{"age_band": "15+"}', true)) x(meta, yes) loop
    perform pg_temp.be(null); update auth.users set raw_user_meta_data = q.meta where id = u; perform pg_temp.be(u); select count(*) into n from public.titan_moments where user_id = u;
    assert (public.titan_moment_trace_preview_v1(s) is not null) = q.yes, 'offered: ' || coalesce(q.meta::text, 'null');
    assert pg_temp.err(format('select public.titan_moment_share_trace_v1(%L, null, %L, %L)', 'x', 'running', s)) = case when q.yes then 'ok' else 'TRACE_AGE' end
       and pg_temp.err(format('select public.titan_moment_share_trace_v1(%L, null, %L, %L, false)', 'x', 'running', s)) = case when q.yes then 'ok' else 'TRACE_AGE' end, 'shared: ' || coalesce(q.meta::text, 'null');
    assert q.yes or (select count(*) from public.titan_moments where user_id = u) = n, 'and nothing half way';
    assert pg_temp.err(format('select public.titan_moment_share(%L, %L, null, %L, %L)', 'session', 'x', 'running', s)) = 'ok', 'without a trace, as before';
  end loop;
end $$;

-- G. Taking back.
do $$
declare u uuid := pg_temp.w('auteur'); m uuid; s uuid; r uuid; k text;
begin
  perform pg_temp.be(pg_temp.w('ami'));
  assert not public.titan_moment_trace_remove_v1(pg_temp.w('partage')) and pg_temp.sees('ami', 'partage'), 'only the author takes a trace back';
  -- Even with the flag closed: one can always take back what one showed.
  perform pg_temp.be(null); update private.titan_feature_flags set enabled = false where key = 'screens.traces_amis'; perform pg_temp.be(u);
  assert public.titan_moment_trace_remove_v1(pg_temp.w('partage')) and not public.titan_moment_trace_remove_v1(pg_temp.w('partage')), 'taken back, once';
  perform pg_temp.be(null); update private.titan_feature_flags set enabled = true where key = 'screens.traces_amis';
  assert not pg_temp.sees('ami', 'partage') and not pg_temp.sees('auteur', 'partage') and exists (select 1 from public.titan_moments where id = pg_temp.w('partage')), 'the share stays, without its trace';
  foreach k in array array['share', 'session', 'route', 'replaced'] loop
    s := pg_temp.outing(u, pg_temp.loop_()); perform pg_temp.be(u); m := (public.titan_moment_share_trace_v1('Sortie', null, 'running', s) ->> 'id')::uuid;
    select route_id into r from private.titan_moment_traces where moment_id = m; assert r is not null;
    if k = 'share' then perform public.titan_moment_delete(m);
    elsif k = 'session' then perform pg_temp.be(null); delete from public.training_logs where id = s;
    elsif k = 'route' then perform pg_temp.be(null); delete from private.titan_routes where id = r;
    else perform pg_temp.be(null); update private.titan_routes set track = pg_temp.loop_(9000) where id = r; end if;
    if k = 'replaced' then assert (select shape from private.titan_moment_traces where moment_id = m) = pg_temp.drawn(u, pg_temp.loop_()), 'what was shown does not follow the session: it is frozen';
    else assert not exists (select 1 from private.titan_moment_traces where moment_id = m), 'nothing is left without its ' || k; end if;
  end loop;
end $$;

-- H. A private zone that comes after the share.
do $$
declare u uuid := pg_temp.player('Zones'); m uuid[] := '{}'; i integer; z uuid; left_ integer; o uuid := pg_temp.player('Autre');
begin
  perform pg_temp.be(u);
  for i in 0 .. 4 loop m := m || (public.titan_moment_share_trace_v1('Sortie', null, 'running', pg_temp.outing(u, pg_temp.loop_(i * 20000.0))) ->> 'id')::uuid; end loop;
  -- Somebody else's zone, a zone where nobody passes: nothing changes. One around a start hides more than the start alone: the trace goes.
  perform pg_temp.be(o); perform public.titan_private_zone_save_v1(null, 'Chez moi', 45.9 + 2000 / 111195.0, 6.12 + 1500 / (111195.0 * cos(radians(45.9))), 400);
  perform pg_temp.be(u); z := (public.titan_private_zone_save_v1(null, 'Ailleurs', 47, 6.12, 400) ->> 'id')::uuid;
  assert (select count(*) from private.titan_moment_traces where user_id = u) = 5, 'nothing to take back';
  perform public.titan_private_zone_save_v1(null, 'Maison', 45.9, 6.12 + 80000 / (111195.0 * cos(radians(45.9))), 200);
  assert (select array_agg(moment_id order by moment_id) from private.titan_moment_traces where user_id = u) = (select array_agg(x order by x) from unnest(m[1:4]) x), 'the fifth one only';
  -- Moved on the way of the first outing: its trace is taken back whole. Cut again, the two versions side by side would show the zone.
  perform public.titan_private_zone_save_v1(z, 'Chez Lou', 45.9 + 2000 / 111195.0, 6.12 + 1500 / (111195.0 * cos(radians(45.9))), 400);
  assert (select array_agg(moment_id order by moment_id) from private.titan_moment_traces where user_id = u) = (select array_agg(x order by x) from unnest(m[2:4]) x), 'the first one only';
  -- A new zone on the second one.
  perform public.titan_private_zone_save_v1(null, 'Travail', 45.9, 6.12 + 21500 / (111195.0 * cos(radians(45.9))), 200);
  assert (select count(*) from private.titan_moment_traces where user_id = u) = 2, 'then the second';
  -- Far enough from the third one, then wide enough to reach it; renamed or narrowed, it takes nothing back.
  z := (public.titan_private_zone_save_v1(null, 'Large', 45.9 - 900 / 111195.0, 6.12 + 41500 / (111195.0 * cos(radians(45.9))), 200) ->> 'id')::uuid;
  assert (select count(*) from private.titan_moment_traces where user_id = u) = 2, 'far enough';
  perform public.titan_private_zone_save_v1(z, 'Large', 45.9 - 900 / 111195.0, 6.12 + 41500 / (111195.0 * cos(radians(45.9))), 1000);
  assert (select count(*) from private.titan_moment_traces where user_id = u) = 1, 'widened: the third';
  perform public.titan_private_zone_save_v1(z, 'Large encore', 45.9 - 900 / 111195.0, 6.12 + 41500 / (111195.0 * cos(radians(45.9))), 300); perform public.titan_private_zone_delete_v1(z);
  assert (select count(*) from private.titan_moment_traces where user_id = u) = 1, 'the last one stays';
  -- And the next share of the same way is cut around the zone.
  assert jsonb_array_length(public.titan_moment_trace_preview_v1(pg_temp.outing(u, pg_temp.loop_())) #> '{cut,lines}') = 2, 'cut around the zone from now on';
  -- Shown whole, the outing never hid its start: a zone put there afterwards takes the trace back, and a zone elsewhere does not.
  m := array[(public.titan_moment_share_trace_v1('Sortie', null, 'running', pg_temp.outing(u, pg_temp.loop_(120000)), false) ->> 'id')::uuid]; perform public.titan_private_zone_save_v1(null, 'Loin', 48, 6.12, 200);
  assert exists (select 1 from private.titan_moment_traces where moment_id = m[1]), 'elsewhere';
  perform public.titan_private_zone_save_v1(null, 'Depart', 45.9, 6.12 + 120000 / (111195.0 * cos(radians(45.9))), 200); assert not exists (select 1 from private.titan_moment_traces where moment_id = m[1]), 'at its start';
end $$;

-- The route of an outing or of a common challenge, cut before the zone existed: a zone it goes through takes it back. The outing, the challenge, the distance
-- told, the people and the results stay. Whoever put the route there is told how many.
do $$
declare u uuid := pg_temp.player('Hote'); a uuid := pg_temp.player('Invitee'); h uuid := pg_temp.player('Autre hote'); base jsonb; near uuid; far uuid; o uuid; o2 uuid; old uuid; gone uuid; off_ uuid; mine uuid; d uuid; d2 uuid; days uuid; r jsonb; v jsonb; z uuid; km integer; east constant double precision := 111195.0 * cos(radians(45.9)); q record;
begin
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  perform pg_temp.friends(u, a), pg_temp.friends(h, a);
  insert into private.titan_push_devices(user_id, token, platform) values (a, 'ExponentPushToken[qaf41invitee]', 'android');
  perform pg_temp.outing(u, pg_temp.loop_()); select id into near from private.titan_routes where user_id = u;
  perform pg_temp.outing(u, pg_temp.loop_(60000)); select id into far from private.titan_routes where user_id = u and id <> near;
  base := jsonb_build_object('sport', 'running', 'area', 'Le lac', 'place', 'Au port', 'minutes', 60, 'pace', 'libre', 'seats', 3, 'guests', jsonb_build_array(a), 'startsAt', now() + interval '2 days');
  perform pg_temp.be(u);
  o := (select (x ->> 'id')::uuid from jsonb_array_elements(public.titan_outing_save_v1(base || jsonb_build_object('route', near))) x);
  o2 := (select (x ->> 'id')::uuid from jsonb_array_elements(public.titan_outing_save_v1(base || jsonb_build_object('route', far))) x where x ->> 'id' <> o::text);
  -- A zone saved at the same moment waits for this outing, and finds it: both take the same lock.
  assert exists (select 1 from pg_locks l where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted
    and (l.classid::bigint << 32) + l.objid::bigint = hashtextextended('titan_zone:' || u::text, 0)), 'the lock of the zones';
  -- Under way, over for long, cancelled: written as they were left.
  insert into private.titan_outings(host_id, sport, area, place, starts_at, minutes, pace, seats, line, distance_m, cancelled_at)
    select u, 'running', 'Le lac', 'Au port', now() + x.at, 60, 'libre', 3, line, distance_m, case when x.at = interval '3 days' then now() end from private.titan_outings, unnest(array[interval '-10 minutes', interval '-40 days', interval '3 days']) x(at) where id = o;
  select id into mine from private.titan_outings where host_id = u and starts_at between now() - interval '1 hour' and now(); select id into old from private.titan_outings where host_id = u and starts_at < now() - interval '39 days';
  select id into gone from private.titan_outings where host_id = u and cancelled_at is not null;
  insert into private.titan_outings(host_id, sport, area, place, starts_at, minutes, pace, seats, line, distance_m) select h, 'running', 'Le lac', 'Au port', now() + interval '1 day', 60, 'libre', 3, line, distance_m from private.titan_outings where id = o returning id into off_;
  r := public.titan_defi_create_v1(jsonb_build_object('format', 'parcours', 'weeks', 1, 'route', near, 'friends', jsonb_build_array(a))); d := (r #>> '{0,id}')::uuid;
  select (x ->> 'id')::uuid into d2 from jsonb_array_elements(public.titan_defi_create_v1(jsonb_build_object('format', 'parcours', 'weeks', 1, 'route', far, 'friends', jsonb_build_array(a)))) x where x ->> 'id' <> d::text;
  select (x ->> 'id')::uuid into days from jsonb_array_elements(public.titan_defi_create_v1(jsonb_build_object('format', 'jours', 'weeks', 1, 'days', 3, 'friends', jsonb_build_array(a)))) x where x ->> 'format' = 'jours';
  perform pg_temp.be(a); perform public.titan_outing_act_v1(o, 'going'); perform public.titan_outing_act_v1(o2, 'going'); perform public.titan_challenge_respond(d, 'join'); perform public.titan_challenge_respond(d2, 'join');
  perform pg_temp.be(null); update public.titan_challenges set starts_at = starts_at - interval '1 day' where id in (d, d2);
  insert into private.titan_common_results(challenge_id, user_id, day, minutes, show_time) values (d, a, current_date, 41, true);
  delete from private.titan_notices; select distance_m into km from private.titan_outings where id = o;

  -- Where nobody passes, then renamed: nothing moves, and nothing is said.
  perform pg_temp.be(u); v := public.titan_private_zone_save_v1(null, 'Ailleurs', 47, 6.12, 300); z := (v ->> 'id')::uuid;
  assert (v ->> 'created')::boolean and v -> 'outings' = '0' and v -> 'challenges' = '0', 'nothing taken: ' || v::text;
  -- Somebody else's zone on the way: nothing either.
  perform pg_temp.be(h); v := public.titan_private_zone_save_v1(null, 'Chez moi', 47, 6.12, 300); assert (select count(*) from private.titan_outings where line is not null) = 6, 'six routes';
  -- Moved onto the way.
  perform pg_temp.be(u); v := public.titan_private_zone_save_v1(z, 'Chez Lou', 45.9 + 2000 / 111195.0, 6.12 + 1500 / east, 300);
  assert not (v ->> 'created')::boolean and (v ->> 'id')::uuid = z, 'the answer of before: ' || v::text;
  assert v -> 'outings' = '3' and v -> 'challenges' = '1', 'the outings TITAN still shows, and the challenge: ' || v::text;
  assert (select array_agg(id order by id) from private.titan_outings where host_id = u and line is not null) = array[o2], 'only the far one keeps its route, the old ones included';
  assert (select line is not null from private.titan_outings where id = off_), 'another host is not concerned';
  assert (select distance_m = km and changed = array['parcours'] and changed_at = now() and cancelled_at is null and place = 'Au port' from private.titan_outings where id = o), 'the outing stays, with the distance told, and says what moved';
  assert (select bool_and(changed = '{}') from private.titan_outings where id in (mine, old, gone)), 'nothing to announce for the others';
  assert (select count(*) from private.titan_notices where user_id = a and kind = 'sortie') = 1, 'whoever comes is told, as for any change';
  assert (select line is null and distance_m = km from private.titan_common_challenges where challenge_id = d) and (select line is not null from private.titan_common_challenges where challenge_id = d2), 'the challenge keeps its distance, the other one its route';
  perform pg_temp.be(a); v := public.titan_outings_v1();
  assert (select x -> 'line' = 'null' and x -> 'hasRoute' = 'false' and x -> 'changed' = '["parcours"]' and (x ->> 'distanceM')::integer = km from jsonb_array_elements(v) x where x ->> 'id' = o::text), 'read by who comes: ' || v::text;
  assert (select x -> 'line' = 'null' and (x ->> 'distanceM')::integer = km and x ->> 'me' = 'joined' and jsonb_array_length(x -> 'members') = 2 and exists (select 1 from jsonb_array_elements(x -> 'members') m where m ->> 'id' = a::text and (m ->> 'minutes')::integer = 41 and (m ->> 'progress')::integer = 1)
    from jsonb_array_elements(public.titan_defis_v1()) x where x ->> 'id' = d::text), 'the challenge and its results stay';
  assert exists (select 1 from jsonb_array_elements(public.titan_defis_v1()) x where x ->> 'id' = days::text), 'a challenge without a route does not move';
  -- The same zone saved again, or narrower: nothing left to take.
  perform pg_temp.be(u); v := public.titan_private_zone_save_v1(z, 'Chez Lou', 45.9 + 2000 / 111195.0, 6.12 + 1500 / east, 200); assert v -> 'outings' = '0' and v -> 'challenges' = '0', 'once: ' || v::text;
  -- The route put back is cut around the zone.
  perform public.titan_outing_save_v1(base || jsonb_build_object('id', o, 'route', near));
  assert (select jsonb_array_length(line -> 'segs') = 2 from private.titan_outings where id = o), 'cut around the zone from now on';
  -- Further than a zone hides, then wide enough to reach the way: the start of this one was already hidden.
  z := (public.titan_private_zone_save_v1(null, 'Large', 45.9 - 1000 / 111195.0, 6.12 + 61500 / east, 200) ->> 'id')::uuid; assert (select line is not null from private.titan_outings where id = o2), 'far enough';
  v := public.titan_private_zone_save_v1(z, 'Large', 45.9 - 1000 / 111195.0, 6.12 + 61500 / east, 1000); assert v -> 'outings' = '1' and v -> 'challenges' = '1', 'widened: ' || v::text;
  -- A visitor saves nothing, and the refusals stay the same.
  assert pg_temp.err('select public.titan_private_zone_save_v1(null, ''x'', 1, 1, 100)') = 'BAD_RADIUS' and pg_temp.err(format('select public.titan_private_zone_save_v1(%L, ''x'', 1, 1, 300)', gen_random_uuid())) = 'ZONE_NOT_FOUND', 'refused as before';
  perform pg_temp.be(null); assert pg_temp.err('select public.titan_private_zone_save_v1(null, ''x'', 1, 1, 300)') = 'AUTH_REQUIRED', 'an account';
  -- With the flag of the feed closed, a zone protects all the same.
  update private.titan_feature_flags set enabled = false where key = 'screens.traces_amis'; perform pg_temp.be(u); v := public.titan_private_zone_save_v1(null, 'Retour', 45.9, 6.12 + 3000 / east, 200);
  assert v -> 'outings' = '1', 'whatever the flag says: ' || v::text; perform pg_temp.be(null); update private.titan_feature_flags set enabled = true where key = 'screens.traces_amis';
end $$;

-- Whatever was put in outings before: three hundred routes of 1,500 points, and saving a zone stays quick.
do $$
declare u uuid := pg_temp.player('Longue liste'); l jsonb; t0 timestamptz; ms double precision; v jsonb;
begin
  l := jsonb_build_object('segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4590000 + g, 612000 + (g % 40) * 3) order by g) from generate_series(1, 1500) g)));
  insert into private.titan_outings(host_id, sport, area, place, starts_at, minutes, pace, seats, line, distance_m) select u, 'running', 'Le lac', 'Au port', now() - make_interval(days => g), 60, 'libre', 3, l, 5000 from generate_series(1, 300) g;
  perform pg_temp.be(u); t0 := clock_timestamp(); v := public.titan_private_zone_save_v1(null, 'Ailleurs', 47, 6.12, 200); ms := extract(epoch from clock_timestamp() - t0) * 1000;
  assert (select count(*) from private.titan_outings where host_id = u and line is not null) = 300, 'nobody passes there';
  v := public.titan_private_zone_save_v1(null, 'Maison', 45.9, 6.12, 200); ms := greatest(ms, extract(epoch from clock_timestamp() - t0) * 1000 - ms); raise notice 'a zone against 300 routes of outings: % ms', round(ms);
  assert v -> 'outings' = '13' and not exists (select 1 from private.titan_outings where host_id = u and line is not null), 'all of them go: ' || v::text;
  assert ms < 4000, 'bounded work: ' || ms;
end $$;

-- More than 75,000 recorded points behind the drawings: those near a new zone go without being drawn again, and saving the zone stays quick.
do $$
declare u uuid := pg_temp.player('Beaucoup'); s uuid := pg_temp.outing(u, pg_temp.loop_()); far uuid := pg_temp.outing(u, pg_temp.loop_(50000)); v jsonb; m uuid;
begin
  perform pg_temp.be(u); v := public.titan_moment_share_trace_v1('Loin', null, 'running', far); v := public.titan_moment_share_trace_v1('Sortie', null, 'running', s); perform pg_temp.be(null);
  for i in 1 .. 160 loop
    insert into public.titan_moments(user_id, kind, title, log_id, visibility) values (u, 'session', 'Sortie', s, 'friends') returning id into m;
    insert into private.titan_moment_traces(moment_id, user_id, log_id, route_id, shape, age_said) select m, user_id, log_id, route_id, shape, age_said from private.titan_moment_traces where moment_id = (v ->> 'id')::uuid;
  end loop;
  perform pg_temp.be(u); perform public.titan_private_zone_save_v1(null, 'Maison', 45.9, 6.12, 200);
  assert (select array_agg(m2.title) from private.titan_moment_traces t join public.titan_moments m2 on m2.id = t.moment_id where t.user_id = u) = array['Loin'], 'those near go, the others stay';
end $$;

-- A challenge of distance under way, a figure of the cairn shown to somebody: the trace stays possible (the owner's choice).
do $$
declare u uuid := pg_temp.player('Defi'); f uuid := pg_temp.player('Rival'); s uuid := pg_temp.outing(u, pg_temp.loop_()); m uuid; c uuid; k uuid := gen_random_uuid();
begin
  perform pg_temp.friends(u, f); insert into qa values ('rival', f);
  insert into public.titan_challenges(creator_id, title, metric, sport, target, starts_at, ends_at) values (f, 'Cent kilomètres', 'distance_km', 'running', 100, now() - interval '3 days', now() + interval '3 days') returning id into c;
  insert into public.titan_challenge_members(challenge_id, user_id, status, joined_at) values (c, u, 'joined', now());
  insert into private.titan_cairns(id, solo_of, starts_on, ends_on) values (k, u, current_date - 3, current_date + 24);
  insert into private.titan_cairn_members(cairn_id, user_id, sport, measure, since) select k, x, 'running', 'distance', current_date - 3 from unnest(array[u, f]) x;
  insert into private.titan_cairn_shares(cairn_id, user_id, viewer_id) values (k, u, f);
  perform pg_temp.be(u); assert public.titan_moment_trace_preview_v1(s) is not null, 'offered'; m := (public.titan_moment_share_trace_v1('Sortie', null, 'running', s) ->> 'id')::uuid; insert into qa values ('defi', m);
  assert pg_temp.sees('rival', 'defi'), 'and read';
end $$;

-- A share that is refused costs as little as another: a trace in two hundred parts is put aside before anything is compared, and long words are cut first.
do $$
declare u uuid := pg_temp.player('Lourd'); parts jsonb[] := '{}'; i integer; t0 timestamptz; s uuid; ms double precision;
begin
  for i in 1 .. 200 loop parts := parts || pg_temp.way(45.9 + i * 0.01, 6.12, array[0, 0, 280, 0]); end loop;
  s := pg_temp.outing(u, pg_temp.track(variadic parts)); assert (select points from private.titan_routes where user_id = u) = 3000, 'the heaviest trace the server keeps';
  perform pg_temp.be(u); t0 := clock_timestamp();
  assert pg_temp.err(format('select public.titan_moment_share_trace_v1(%L, %L, %L, %L)', repeat('10,42 km ', 20000), repeat('9,1 km ', 20000), 'running', s)) = 'TRACE_UNAVAILABLE', 'refused';
  s := pg_temp.outing(u, pg_temp.loop_()); assert public.titan_moment_share_trace_v1(repeat('10,42 km ', 20000), (select string_agg(z || ',42 km', ' ') from generate_series(1, 20000) z), 'running', s) ->> 'title' ~ '^(8,\d|9(,\d)?) km (8,\d|9(,\d)?) km ', 'very long words';
  ms := extract(epoch from clock_timestamp() - t0) * 1000; raise notice 'a refused trace of 200 parts and very long words: % ms', round(ms);
  assert ms < 3000, 'bounded work: ' || ms;
end $$;

-- I. The account: export, erasure, retention.
do $$
declare u uuid := pg_temp.player('Fin'); m uuid; v jsonb; s uuid := pg_temp.outing(u, pg_temp.loop_());
begin
  perform pg_temp.be(u); m := (public.titan_moment_share_trace_v1('Sortie', null, 'running', s) ->> 'id')::uuid;
  v := private.titan_export_extras_v1(u) -> 'sharedTraces';
  assert jsonb_array_length(v) = 1 and (select array_agg(k order by k) from jsonb_object_keys(v -> 0) k) = array['shape', 'shared_at', 'sport', 'start_hidden'] and v #> '{0,shape}' = (public.titan_moment_trace_preview_v1(s) -> 'cut') - array['km', 's'] and v #> '{0,start_hidden}' = 'true', 'the export: ' || v::text;
  assert private.titan_export_extras_v1(pg_temp.w('ami')) -> 'sharedTraces' = '[]', 'nobody else''s export';
  assert (select keep = interval '90 days' and time_column = 'created_at' from private.titan_retention_rules where id = 'moment_traces'), 'ninety days';
  perform pg_temp.be(null); update private.titan_moment_traces set created_at = now() - interval '91 days' where moment_id = m; perform private.titan_purge_expired_data_v1();
  assert not exists (select 1 from private.titan_moment_traces where moment_id = m) and exists (select 1 from public.titan_moments where id = m), 'the night takes the trace, the share stays';
  perform pg_temp.be(u); perform public.titan_moment_share_trace_v1('Sortie', null, 'running', s); perform pg_temp.be(null);
  delete from auth.users where id = u; assert not exists (select 1 from private.titan_moment_traces where user_id = u), 'erased with the account';
end $$;

-- J. Reviewed: a new function that reads the traces shown, or prepares one, comes here before it exists.
do $$
declare found text[];
begin
  select array_agg(distinct n.nspname || '.' || p.proname order by n.nspname || '.' || p.proname) into found from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_moment_traces|titan_trace_friends_v1|titan_session_trace_v1)\M';
  assert found = array['private.titan_export_extras_before_village_v1', 'private.titan_session_trace_v1', 'private.titan_trace_words', 'private.titan_trace_zone_changed', 'public.titan_moment_share_trace_v1', 'public.titan_moment_trace_preview_v1',
    'public.titan_moment_trace_remove_v1', 'public.titan_moment_traces_v1'], 'not reviewed: ' || found::text;
end $$;

-- K. The secret of an account, and with it every hidden circle, stays what it was: another way of signing in, added or taken off, changes nothing.
do $$
declare u uuid := pg_temp.player('Connexions', '41000000-0000-4000-8000-0000000000c1'); x uuid := pg_temp.player('Sans connexion', '41000000-0000-4000-8000-0000000000c2'); k1 constant uuid := 'c1000000-0000-4000-8000-000000000001'; k2 constant uuid := 'c1000000-0000-4000-8000-000000000002'; cut_ jsonb; r uuid; f text;
begin
  insert into auth.identities(id, provider_id, user_id, provider, created_at) values (k1, 'qa1', u, 'email', now() - interval '9 days'), (k2, 'qa2', u, 'google', now() - interval '1 day');
  cut_ := private.titan_trace_cut_v1(u, pg_temp.loop_()); assert jsonb_array_length(cut_) = 1, 'a cut trace';
  assert private.titan_place_key_v1(u) = k1::text, 'the first way of signing in, as before';
  delete from auth.identities where id = k1;
  assert private.titan_place_key_v1(u) = k1::text and private.titan_trace_cut_v1(u, pg_temp.loop_()) = cut_, 'taken off: the same circle';
  insert into auth.identities(id, provider_id, user_id, provider, created_at) values (gen_random_uuid(), 'qa3', u, 'apple', now() - interval '99 days'); delete from auth.identities where id = k2;
  assert private.titan_place_key_v1(u) = k1::text, 'and whatever comes next';
  -- Its own devices ask for it, for a route the server does not have yet. Nobody else's is given, and the key of the server never is.
  perform pg_temp.be(u); assert public.titan_my_place_key_v1() = k1::text, 'one''s own';
  assert private.titan_place_key_v1(x) = '6f1d3a52-7a10-4a55-9a43-0c1d2e3f4a5b' || x::text, 'without a way of signing in, the key of the server and the account';
  insert into auth.identities(id, provider_id, user_id, provider) values (gen_random_uuid(), 'qa4', x, 'email');
  assert private.titan_place_key_v1(x) = '6f1d3a52-7a10-4a55-9a43-0c1d2e3f4a5b' || x::text, 'which does not move either';
  perform pg_temp.be(x); assert public.titan_my_place_key_v1() is null, 'that one is told to nobody';
  perform pg_temp.be(null); assert pg_temp.err('select public.titan_my_place_key_v1()') = 'AUTH_REQUIRED' and not has_function_privilege('anon', 'public.titan_my_place_key_v1()', 'execute'), 'an account';
  assert private.titan_place_key_v1(gen_random_uuid()) is not null, 'an unknown account breaks nothing';
  -- Out of reach, out of the export, gone with the account.
  assert (select relrowsecurity from pg_class where oid = 'private.titan_place_keys'::regclass) and not has_table_privilege('authenticated', 'private.titan_place_keys', 'select') and not has_table_privilege('service_role', 'private.titan_place_keys', 'select'), 'closed';
  assert private.titan_export_extras_v1(u)::text not like '%' || k1 || '%', 'no export carries it';
  delete from auth.users where id = u; assert not exists (select 1 from private.titan_place_keys where user_id = u), 'erased with the account';
end $$;
rollback;
