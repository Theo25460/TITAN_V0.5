-- Mission N4 (26 December 2026) — private zones, followed stretches and the trace that may be shared. NOT APPLIED: owner's approval required.
--
-- 1. PRIVATE ZONES. private.titan_private_zones: at most five places of an athlete (home, work…), a centre and a radius of 200 to 1,000 m.
-- 2. THE CUT IS MADE HERE. public.titan_route_shared_v1(route) is the only trace meant to leave the account: private.titan_trace_shared_v1 removes
--    the private zones, then a wide circle around the start, the end and every stop of five minutes, each time the outing passes there, and gives
--    positions only, with the length and the time of that part: no hour, no altitude, no name. Where nothing long enough remains, nothing is shared.
--    The athlete may ask for the whole trace (p_hide_start false); the private zones stay hidden all the same.
--    A circle is never centred on the place it hides: its centre is up to 200 m away, always the same for one place and one account
--    (private.titan_place_shift_v1). Its radius counts those 200 m, so that 300 m at least are hidden in every direction. A zone hides its own radius
--    and 300 m more. The secret of an account (private.titan_place_key_v1) is known to this server and to the account's own devices, so that both
--    cut the same way (js/core/coupe-trace.js) and one place keeps one circle. No function gives it, nor the shift, and no export carries them.
-- 3. FOLLOWED STRETCHES. private.titan_followed_stretches: at most thirty lines the athlete compares its outings on. public.titan_routes_near_v1
--    says which of its own recorded routes come within 45 m of both ends, so that a client reads those and no other.
-- 4. ACCOUNT EXPORT. « Exporter toutes mes données » carries 'privateZones' and 'followedStretches'.
--
-- PRIVATE BY CONSTRUCTION, like the routes: no API grant on the tables, every function reads and writes the caller's own rows only, and none
-- shows a zone, a stretch or a trace to anyone else. Erased with the account (on delete cascade). No public ranking of any kind.
-- The applications work with and without it: without it there is no zone, and the clients cut by themselves, with the same rule.
-- No flag is created: the owner creates « screens.carte » when the map may open. Existing tables only read. Additive and idempotent.
-- The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: tools/db/rollback/v2-21.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

create table if not exists private.titan_private_zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  lat double precision not null check (lat between -85 and 85),
  lon double precision not null check (lon between -180 and 180),
  radius_m integer not null check (radius_m between 200 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists titan_private_zones_user on private.titan_private_zones(user_id);
alter table private.titan_private_zones enable row level security;
revoke all on private.titan_private_zones from public, anon, authenticated;

-- For an account without a sign-in identity only: private.titan_place_key_v1.
create table if not exists private.titan_zone_key (one boolean primary key default true check (one), key uuid not null default gen_random_uuid());
insert into private.titan_zone_key default values on conflict (one) do nothing;
alter table private.titan_zone_key enable row level security;
revoke all on private.titan_zone_key from public, anon, authenticated;

create table if not exists private.titan_followed_stretches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null check (client_id ~ '^[A-Za-z0-9_.:-]{8,64}$'),
  name text not null check (char_length(name) between 1 and 60),
  sport text not null check (sport ~ '^[a-z0-9_]{2,40}$'),
  line jsonb not null check (jsonb_typeof(line) = 'array' and octet_length(line::text) <= 16384),
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
alter table private.titan_followed_stretches enable row level security;
revoke all on private.titan_followed_stretches from public, anon, authenticated;

-- Distance in metres from the origin to the segment (x1,y1)-(x2,y2), all in metres.
create or replace function private.titan_edge_distance_v1(x1 double precision, y1 double precision, x2 double precision, y2 double precision)
returns double precision
language sql
immutable
set search_path = ''
as $function$
  select sqrt(power(x1 + t * (x2 - x1), 2) + power(y1 + t * (y2 - y1), 2))
    from (select case when x1 = x2 and y1 = y2 then 0::double precision
                      else greatest(0, least(1, -(x1 * (x2 - x1) + y1 * (y2 - y1)) / (power(x2 - x1, 2) + power(y2 - y1, 2)))) end as t) s;
$function$;
revoke all on function private.titan_edge_distance_v1(double precision, double precision, double precision, double precision) from public, anon, authenticated;

-- The secret of an account: its first sign-in identity, drawn at random when the account was made and shown to nobody else. The account's devices
-- know it too: they cut alone where this server cannot (a route not sent yet, a server without this file), and must cut the same way.
create or replace function private.titan_place_key_v1(p_uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select i.id::text from auth.identities i where i.user_id = p_uid order by date_trunc('milliseconds', i.created_at), i.id limit 1),
                  (select k.key::text || p_uid::text from private.titan_zone_key k));
$$;

-- How far the centre of a hidden circle is from the place, 200 m at most, without a jump from one place to the next. Each corner of a grid of
-- 0.004 degree draws two numbers of a bell curve; a place mixes its four corners, with weights whose squares add up to one, so that the mix
-- follows the same curve everywhere; the curve is then folded on a disc of 200 m, every part of it as likely as another.
create or replace function private.titan_place_shift_v1(p_uid uuid, p_lat double precision, p_lon double precision, out east_m double precision, out north_m double precision)
language sql stable security definer set search_path = '' as $$
  with at as (select p_lat / 0.004 as y, p_lon / 0.004 as x),
  corner as (
    select case when i = 0 then cos(pi() / 2 * (y - floor(y))) else sin(pi() / 2 * (y - floor(y))) end * case when j = 0 then cos(pi() / 2 * (x - floor(x))) else sin(pi() / 2 * (x - floor(x))) end as w,
           -- 90,000 columns go round the globe.
           sha256(convert_to(k.key || 'place:' || (floor(y) + i)::bigint || ':' || (((floor(x) + j)::bigint % 90000) + 90000) % 90000, 'UTF8')) as h
      from at, (select private.titan_place_key_v1(p_uid) as key) k, generate_series(0, 1) i, generate_series(0, 1) j),
  bell as (
    select w, sqrt(-2 * ln((get_byte(h, 0) * 65536.0 + get_byte(h, 1) * 256 + get_byte(h, 2) + 0.5) / 16777216)) as far,
           2 * pi() * (get_byte(h, 3) * 65536.0 + get_byte(h, 4) * 256 + get_byte(h, 5)) / 16777216 as angle from corner),
  mix as (select sum(w * far * cos(angle)) as e, sum(w * far * sin(angle)) as n from bell)
  select e * f, n * f from (select e, n, 200 * sqrt(1 - exp(-(e * e + n * n) / 2)) / greatest(sqrt(e * e + n * n), 1e-9) as f from mix) m;
$$;

-- The lines of a trace that may be shown: from which of its points to which, their positions [[lat·1e5, lon·1e5]…], their length, and whether anything
-- is hidden. p_ends: hide the start, the end and the long stops; false only when the athlete asks for it, and the private zones stay hidden all the
-- same. No line when too little remains. It stays inside the server.
-- jit = off: compiling this request takes a second, running it on the 3,000 points of the longest trace takes thirty milliseconds.
create or replace function private.titan_trace_lines_v1(p_uid uuid, p_track jsonb, p_ends boolean)
returns table (first bigint, last bigint, points jsonb, metres double precision, cut boolean) language sql stable security definer set search_path = '' set jit = off as $$
  -- m: metres in 1e-5 degree of latitude; stop, far, hole, margin, still: metres; wait: seconds. js/core/coupe-trace.js holds the same numbers.
  with c as (select 1.1119508::double precision as m, 100::double precision as stop, 300::double precision as wait, 80::double precision as still, 300::double precision as far,
                    500::double precision as hole, 500::double precision as margin),
  p as materialized (
    select row_number() over w as n, count(*) over () as total, q.seg, q.lat, q.lon, q.t, lag(q.seg) over w as seg0, lag(q.lat) over w as lat0, lag(q.lon) over w as lon0, lag(q.t) over w as t0, first_value(q.lon) over w as lon1
      from (select s.n as seg, x.n as i, (x.v ->> 0)::double precision as lat, (x.v ->> 1)::double precision as lon, coalesce((x.v ->> 2)::double precision, 0) as t
              from jsonb_array_elements(p_track -> 'segs') with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality x(v, n)) q
    window w as (order by q.seg, q.i)),
  -- The step from the point before, the short way round the globe; dx: how far east of the first point, in the same unit as lon.
  e as materialized (
    select p.*, coalesce(sqrt(power((p.lon - p.lon0 - 36000000 * round((p.lon - p.lon0) / 36000000)) * c.m * cos(radians(p.lat / 1e5)), 2) + power((p.lat - p.lat0) * c.m, 2)), 0) as step,
           p.lon - p.lon1 - 36000000 * round((p.lon - p.lon1) / 36000000) as dx from p, c),
  -- Between two points: a part cut off, or five minutes without a position. Both sides are places, like the start.
  f as materialized (select e.*, e.seg <> e.seg0 and e.step >= c.stop or e.t - e.t0 >= c.wait as away, lead(e.step) over w as step1, lag(e.dx) over w as dx0 from e, c window w as (order by e.n)),
  -- Four minutes in a row within 80 m: a stop too, though it was recorded. Five minutes in one place always hold four such minutes; under three, never.
  quarter as (
    select min(q.t0) over w as t0, max(q.t1) over w as t1, min(q.s) over w as s, max(q.n) over w as n, min(q.w) over w as w, max(q.e) over w as e, q.b
      from (select floor(f.t / 60) as b, min(least(f.t, f.t0)) as t0, max(f.t) as t1, min(least(f.lat, f.lat0)) as s, max(greatest(f.lat, f.lat0)) as n, min(least(f.dx, f.dx0)) as w, max(greatest(f.dx, f.dx0)) as e from f group by 1) q
    window w as (order by q.b range between 3 preceding and current row)),
  still as (select distinct q.b - k as b from quarter q, c, generate_series(0, 3) k where q.t1 - q.t0 >= 180 and sqrt(power((q.n - q.s) * c.m, 2) + power((q.e - q.w) * c.m * cos(radians(q.s / 1e5)), 2)) <= c.still),
  rest as materialized (select avg(f.lat) as lat, min(f.lon1) + avg(f.dx) as lon from f join still on still.b = floor(f.t / 60) group by round(f.lat / 200), round(f.dx / 200)),
  -- A first or a last step of 300 m or more: that position may be wrong, the next one is a place too.
  place as (
    select lat, lon from f, c where p_ends and (n in (1, total) or away or (n = 2 and step >= c.far) or (n = total - 1 and step1 >= c.far))
    union select lat0, lon0 from f where p_ends and away union select lat, lon from rest where p_ends),
  -- More than ten stops: a trace in pieces, put aside before anything is compared.
  few as materialized (select not p_ends or (select count(*) from f where away) <= 10 and (select count(*) from rest) <= 20 as ok),
  -- What to hide: those places, and the private zones of the account.
  hide as (select lat, lon, c.hole as r from place, c union all select z.lat * 1e5, z.lon * 1e5, z.radius_m + c.margin from private.titan_private_zones z, c where z.user_id = p_uid),
  hole as materialized (
    select h.lat + s.north_m / c.m as lat, h.lon + s.east_m / (c.m * cos(radians(h.lat / 1e5))) as lon, h.r, c.m * cos(radians(h.lat / 1e5)) as mx
      from hide h cross join c cross join lateral private.titan_place_shift_v1(p_uid, h.lat / 1e5, h.lon / 1e5) s where (select ok from few)),
  -- For each point: is it in a hole, and does the line that comes to it go through one?
  g as (
    select f.n, f.seg, f.lat, f.lon, f.step, f.away, coalesce(bool_or(x * x + y * y < h.r * h.r), false) as gone,
           coalesce(bool_or(case when least(x, x0) < h.r and greatest(x, x0) > -h.r and least(y, y0) < h.r and greatest(y, y0) > -h.r then private.titan_edge_distance_v1(x0, y0, x, y) < h.r else false end), false) as over_
      from f cross join c left join hole h on true
      cross join lateral (select (f.lon - h.lon - 36000000 * round((f.lon - h.lon) / 36000000)) * h.mx as x, (f.lat - h.lat) * c.m as y,
                                 (f.lon0 - h.lon - 36000000 * round((f.lon0 - h.lon) / 36000000)) * h.mx as x0, (f.lat0 - h.lat) * c.m as y0) d
     where (select ok from few)
     group by f.n, f.seg, f.lat, f.lon, f.step, f.away),
  -- A line goes on from the point before when both are shown and nothing hidden lies between them.
  l as (select g.*, g.n > 1 and not g.gone and not lag(g.gone) over (order by g.n) and not g.over_ and not g.away as linked from g),
  r as (select l.*, sum(case when l.linked then 0 else 1 end) over (order by l.n) as run from l),
  line as (
    select min(r.n) as n0, max(r.n) as n1, jsonb_agg(jsonb_build_array(r.lat, r.lon) order by r.n) as v, sum(r.step) filter (where r.linked) as long from r where not r.gone
     group by r.run having sum(r.step) filter (where r.linked) >= 200),
  hidden as (select bool_or(g.gone or g.over_) as any_ from g)
  -- Something hidden and under a kilometre left: nothing worth showing.
  select line.n0, line.n1, line.v, line.long, hidden.any_ from line, hidden where not hidden.any_ or (select sum(x.long) from line x) >= 1000 order by line.n0;
$$;

-- The part of a trace that may be shown: [[[lat·1e5, lon·1e5]…]…], or null.
create or replace function private.titan_trace_cut_v1(p_uid uuid, p_track jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_agg(l.points order by l.first) from private.titan_trace_lines_v1(p_uid, p_track, true) l;
$$;

-- The distance told to others with a cut trace, in whole kilometres: what is shown, straight on between two lines, and 500 m for each end. It reads the cut
-- trace only.
create or replace function private.titan_trace_km_v1(p_cut jsonb)
returns integer language sql immutable set search_path = '' as $$
  select greatest(1, round((1000 + coalesce(sum(sqrt(power((q.lon - q.lon0 - 36000000 * round((q.lon - q.lon0) / 36000000)) * 1.1119508 * cos(radians(q.lat / 1e5)), 2) + power((q.lat - q.lat0) * 1.1119508, 2))), 0)) / 1000))::integer
    from (select p.lat, p.lon, lag(p.lat) over w as lat0, lag(p.lon) over w as lon0
            from (select s.n as seg, x.n as i, (x.v ->> 0)::double precision as lat, (x.v ->> 1)::double precision as lon from jsonb_array_elements(p_cut) with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality x(v, n)) p
          window w as (order by p.seg, p.i)) q;
$$;

-- What leaves the account: { segs, distanceM, seconds, cut }, or null when nothing long enough remains. The length and the time are those of what is shown:
-- a shared trace is told with its own figures. seconds: without the pauses, null for a trace without times. cut: something is hidden.
create or replace function private.titan_trace_shared_v1(p_uid uuid, p_track jsonb, p_ends boolean default true)
returns jsonb language sql stable security definer set search_path = '' set jit = off as $$
  with l as materialized (select * from private.titan_trace_lines_v1(p_uid, p_track, p_ends)),
  q as (select row_number() over w as n, o.seg, o.t, lag(o.seg) over w as seg0, lag(o.t) over w as t0
          from (select s.n as seg, x.n as i, (x.v ->> 2)::double precision as t from jsonb_array_elements(p_track -> 'segs') with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality x(v, n)) o window w as (order by o.seg, o.i)),
  off as (select (p.v ->> 0)::double precision as a, (p.v ->> 1)::double precision as b from jsonb_array_elements(case when jsonb_typeof(p_track -> 'pauses') = 'array' then p_track -> 'pauses' else '[]' end) p(v)),
  moved as (
    select sum(greatest(0, q.t - q.t0 - coalesce((select sum(greatest(0, least(off.b, q.t) - greatest(off.a, q.t0))) from off where off.a < q.t and off.b > q.t0), 0))) as s
      from l join q on q.n > l.first and q.n <= l.last where q.seg = q.seg0 and q.t > q.t0)
  select jsonb_build_object('segs', a.lines, 'distanceM', round(a.metres)::integer, 'seconds', nullif(round(moved.s)::integer, 0), 'cut', a.cut)
    from (select jsonb_agg(l.points order by l.first) as lines, sum(l.metres) as metres, bool_or(l.cut) as cut from l) a, moved where a.lines is not null;
$$;
revoke all on function private.titan_place_key_v1(uuid), private.titan_place_shift_v1(uuid, double precision, double precision), private.titan_trace_lines_v1(uuid, jsonb, boolean),
  private.titan_trace_cut_v1(uuid, jsonb), private.titan_trace_km_v1(jsonb), private.titan_trace_shared_v1(uuid, jsonb, boolean) from public, anon, authenticated;

-- p_hide_start: hide the start, the end and the long stops, unless the athlete asks for the whole trace. The private zones are hidden in every case.
create or replace function public.titan_route_shared_v1(p_id uuid, p_hide_start boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_track jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select track into v_track from private.titan_routes where id = p_id and user_id = v_uid;
  if not found then raise exception 'ROUTE_NOT_FOUND' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'route_shared', 240);
  return coalesce(private.titan_trace_shared_v1(v_uid, v_track, coalesce(p_hide_start, true)), jsonb_build_object('segs', null));
end;
$function$;

create or replace function public.titan_private_zones_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', z.id, 'name', z.name, 'lat', z.lat, 'lon', z.lon, 'radiusM', z.radius_m) order by z.created_at, z.id)
                     from private.titan_private_zones z where z.user_id = auth.uid()), '[]'::jsonb);
end;
$function$;

-- p_id null: a new zone. Otherwise the zone is corrected.
create or replace function public.titan_private_zone_save_v1(p_id uuid, p_name text, p_lat double precision, p_lon double precision, p_radius_m integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_name text; v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if char_length(coalesce(p_name, '')) > 200 then raise exception 'BAD_NAME' using errcode = '22023'; end if;
  v_name := private.titan_clean_label_v1(p_name, 40);
  if v_name = '' then raise exception 'BAD_NAME' using errcode = '22023'; end if;
  -- NaN and the infinities compare above every number: « between » refuses them with the rest.
  if p_lat is null or p_lon is null or not (p_lat between -85 and 85) or not (p_lon between -180 and 180) then raise exception 'BAD_POSITION' using errcode = '22023'; end if;
  if p_radius_m is null or p_radius_m not between 200 and 1000 then raise exception 'BAD_RADIUS' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'zone_save', 60);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_zone:' || v_uid::text, 0));
  if p_id is not null then
    update private.titan_private_zones set name = v_name, lat = p_lat, lon = p_lon, radius_m = p_radius_m, updated_at = now() where id = p_id and user_id = v_uid;
    if not found then raise exception 'ZONE_NOT_FOUND' using errcode = '22023'; end if;
    return jsonb_build_object('id', p_id, 'created', false);
  end if;
  if (select count(*) from private.titan_private_zones where user_id = v_uid) >= 5 then raise exception 'ZONE_LIMIT' using errcode = '22023'; end if;
  insert into private.titan_private_zones (user_id, name, lat, lon, radius_m) values (v_uid, v_name, p_lat, p_lon, p_radius_m) returning id into v_id;
  return jsonb_build_object('id', v_id, 'created', true);
end;
$function$;

create or replace function public.titan_private_zone_delete_v1(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  delete from private.titan_private_zones where id = p_id and user_id = auth.uid();
  return found;
end;
$function$;

create or replace function public.titan_stretches_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'sport', s.sport, 'line', s.line, 'createdAt', s.created_at) order by s.created_at desc, s.id)
                     from private.titan_followed_stretches s where s.user_id = auth.uid()), '[]'::jsonb);
end;
$function$;

-- The same client id sent again (a double tap, a lost answer) renames the stretch instead of adding one.
create or replace function public.titan_stretch_save_v1(p_client_id text, p_name text, p_sport text, p_line jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_name text; v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_client_id is null or p_client_id !~ '^[A-Za-z0-9_.:-]{8,64}$' then raise exception 'BAD_STRETCH_ID' using errcode = '22023'; end if;
  if p_sport is null or p_sport !~ '^[a-z0-9_]{2,40}$' then raise exception 'BAD_SPORT' using errcode = '22023'; end if;
  if char_length(coalesce(p_name, '')) > 200 then raise exception 'BAD_NAME' using errcode = '22023'; end if;
  v_name := private.titan_clean_label_v1(p_name, 60);
  if v_name = '' then raise exception 'BAD_NAME' using errcode = '22023'; end if;
  if p_line is null or jsonb_typeof(p_line) <> 'array' or octet_length(p_line::text) > 16384 or jsonb_array_length(p_line) not between 2 and 300
     or exists (select 1 from jsonb_array_elements(p_line) e where case when jsonb_typeof(e.value) <> 'array' or jsonb_array_length(e.value) <> 2
          or jsonb_typeof(e.value -> 0) <> 'number' or jsonb_typeof(e.value -> 1) <> 'number' then true
          else not ((e.value ->> 0)::numeric between -9000000 and 9000000 and (e.value ->> 1)::numeric between -18000000 and 18000000) end)
  then raise exception 'BAD_LINE' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'stretch_save', 120);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_stretch:' || v_uid::text, 0));
  update private.titan_followed_stretches set name = v_name where user_id = v_uid and client_id = p_client_id returning id into v_id;
  if found then return jsonb_build_object('id', v_id, 'created', false); end if;
  if (select count(*) from private.titan_followed_stretches where user_id = v_uid) >= 30 then raise exception 'STRETCH_LIMIT' using errcode = '22023'; end if;
  insert into private.titan_followed_stretches (user_id, client_id, name, sport, line) values (v_uid, p_client_id, v_name, p_sport, p_line) returning id into v_id;
  return jsonb_build_object('id', v_id, 'created', true);
end;
$function$;

create or replace function public.titan_stretch_delete_v1(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  delete from private.titan_followed_stretches where id = p_id and user_id = auth.uid();
  return found;
end;
$function$;

-- The caller's recorded routes that come within 45 m of both ends of a stretch, the latest first: [{ id, sport, startedAt }], forty at most.
create or replace function public.titan_routes_near_v1(p_from_lat integer, p_from_lon integer, p_to_lat integer, p_to_lon integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); c_m constant double precision := 1.1119508; v_k double precision; v_lat double precision; v_lon double precision; v_out jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_from_lat is null or p_from_lon is null or p_to_lat is null or p_to_lon is null or abs(p_from_lat) > 8900000 or abs(p_to_lat) > 8900000
     or abs(p_from_lon) > 18000000 or abs(p_to_lon) > 18000000 then raise exception 'BAD_POSITION' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'routes_near', 240);
  v_k := c_m * cos(radians(p_from_lat / 1e5));
  v_lat := 45 / c_m; v_lon := 45 / v_k;
  -- The exact distance is computed only for the lines whose box touches the 45 m around an end: a full account (200 routes of 3,000 points)
  -- answers in 0.1 s here instead of 1.5 s.
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'sport', n.sport, 'startedAt', n.started_at) order by n.started_at desc), '[]'::jsonb) into v_out
    from (select r.id, r.sport, r.started_at
            from private.titan_routes r
            cross join lateral (
              select bool_or(case when least(e.lat, e.lat2) > p_from_lat + v_lat or greatest(e.lat, e.lat2) < p_from_lat - v_lat or least(e.lon, e.lon2) > p_from_lon + v_lon or greatest(e.lon, e.lon2) < p_from_lon - v_lon then false
                       else private.titan_edge_distance_v1((e.lon - p_from_lon) * v_k, (e.lat - p_from_lat) * c_m, (e.lon2 - p_from_lon) * v_k, (e.lat2 - p_from_lat) * c_m) <= 45 end) as a,
                     bool_or(case when least(e.lat, e.lat2) > p_to_lat + v_lat or greatest(e.lat, e.lat2) < p_to_lat - v_lat or least(e.lon, e.lon2) > p_to_lon + v_lon or greatest(e.lon, e.lon2) < p_to_lon - v_lon then false
                       else private.titan_edge_distance_v1((e.lon - p_to_lon) * v_k, (e.lat - p_to_lat) * c_m, (e.lon2 - p_to_lon) * v_k, (e.lat2 - p_to_lat) * c_m) <= 45 end) as b
                from (select q.lat, q.lon, lead(q.lat) over w as lat2, lead(q.lon) over w as lon2
                        from (select s.n as sn, p.n, (p.v ->> 0)::double precision as lat, (p.v ->> 1)::double precision as lon
                                from jsonb_array_elements(r.track -> 'segs') with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality p(v, n) offset 0) q
                      window w as (partition by q.sn order by q.n)) e
               where e.lat2 is not null) near
           where r.user_id = v_uid and r.origin = 'recorded' and near.a and near.b
           order by r.started_at desc limit 40) n;
  return v_out;
end;
$function$;

revoke all on function public.titan_route_shared_v1(uuid, boolean), public.titan_private_zones_v1(), public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer),
  public.titan_private_zone_delete_v1(uuid), public.titan_stretches_v1(), public.titan_stretch_save_v1(text, text, text, jsonb), public.titan_stretch_delete_v1(uuid),
  public.titan_routes_near_v1(integer, integer, integer, integer) from public, anon;
grant execute on function public.titan_route_shared_v1(uuid, boolean), public.titan_private_zones_v1(), public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer),
  public.titan_private_zone_delete_v1(uuid), public.titan_stretches_v1(), public.titan_stretch_save_v1(text, text, text, jsonb), public.titan_stretch_delete_v1(uuid),
  public.titan_routes_near_v1(integer, integer, integer, integer) to authenticated;

-- One more layer around the export, like every package before: nothing of the inner layers is lost.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_outing_map_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_outing_map_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_outing_map_v1(p_uid) || jsonb_build_object(
    'privateZones', coalesce((
      select jsonb_agg(jsonb_build_object('name', z.name, 'lat', z.lat, 'lon', z.lon, 'radius_m', z.radius_m, 'created_at', z.created_at, 'updated_at', z.updated_at) order by z.created_at)
      from private.titan_private_zones z where z.user_id = p_uid), '[]'::jsonb),
    'followedStretches', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.name, 'sport', s.sport, 'line', s.line, 'created_at', s.created_at) order by s.created_at)
      from private.titan_followed_stretches s where s.user_id = p_uid), '[]'::jsonb));
$$;
revoke all on function private.titan_export_extras_before_outing_map_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
