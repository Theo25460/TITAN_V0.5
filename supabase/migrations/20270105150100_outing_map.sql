-- Mission N4 (26 December 2026) — private zones, followed stretches and the trace that may be shared. NOT APPLIED: owner's approval required.
--
-- 1. PRIVATE ZONES. private.titan_private_zones: at most five places of an athlete (home, work…), a centre and a radius of 200 to 1,000 m.
-- 2. THE CUT IS MADE HERE. public.titan_route_shared_v1(route) is the only trace meant to leave the account: private.titan_trace_shared_v1
--    removes every private zone, then the first and the last 300 m of what remains, and gives positions only: no time, no altitude, no
--    name, no measure. Before, each client removed the 300 m by itself.
--    What is removed is not the circle of the athlete but a wider one, drawn around a shifted centre: the shift goes up to 200 m, in any
--    direction, and the radius grows by the same 200 m. So the whole zone is hidden, and the edge of the hole, the same in every outing, points
--    to another place than the door. The shift is computed from the place and from a key drawn by this database when the migration runs
--    (private.titan_zone_key, never in the repository): a zone erased and written again keeps it, because two shifts of one home would narrow
--    the search. Neither the key nor the shift leaves the database: no function and no export gives them.
--    The zones are removed first. The 300 m start from the edge of the zone: counted from the door, their end would circle it.
-- 3. FOLLOWED STRETCHES. private.titan_followed_stretches: at most thirty lines the athlete compares its outings on. public.titan_routes_near_v1
--    says which of its own recorded routes come within 45 m of both ends, so that a client reads those and no other.
-- 4. ACCOUNT EXPORT. « Exporter toutes mes données » carries 'privateZones' and 'followedStretches'.
--
-- PRIVATE BY CONSTRUCTION, like the routes: no API grant on the tables, every function reads and writes the caller's own rows only, and none
-- shows a zone, a stretch or a trace to anyone else. Erased with the account (on delete cascade). No public ranking of any kind.
-- The applications work with and without it: without it there is no zone, and the clients keep removing the 300 m themselves.
-- No flag is created: the owner creates « screens.carte » when the map may open. Existing tables only read. Additive and idempotent.
-- The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: drop function private.titan_export_extras_v1(uuid); alter function private.titan_export_extras_before_outing_map_v1(uuid) rename to
-- titan_export_extras_v1; drop function public.titan_routes_near_v1(integer,integer,integer,integer), public.titan_stretches_v1(),
-- public.titan_stretch_save_v1(text,text,text,jsonb), public.titan_stretch_delete_v1(uuid), public.titan_route_shared_v1(uuid),
-- private.titan_trace_shared_v1(uuid,jsonb), public.titan_private_zones_v1(), public.titan_private_zone_save_v1(uuid,text,double precision,double precision,integer),
-- public.titan_private_zone_delete_v1(uuid), private.titan_edge_distance_v1(double precision,double precision,double precision,double precision); then,
-- only if the owner accepts to lose what the athletes wrote: drop table private.titan_private_zones, private.titan_followed_stretches, private.titan_zone_key.

create table if not exists private.titan_private_zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  lat double precision not null check (lat between -85 and 85),
  lon double precision not null check (lon between -180 and 180),
  radius_m integer not null check (radius_m between 200 and 1000),
  shift_east_m double precision not null,
  shift_north_m double precision not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (shift_east_m * shift_east_m + shift_north_m * shift_north_m <= 40000.001)
);
create index if not exists titan_private_zones_user on private.titan_private_zones(user_id);
alter table private.titan_private_zones enable row level security;
revoke all on private.titan_private_zones from public, anon, authenticated;
comment on column private.titan_private_zones.shift_east_m is 'Never returned by a function nor exported: it would undo the shift.';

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

-- The part of a trace that may leave an account: { segs: [[[lat·1e5, lon·1e5]…]…], distanceM, zone: a private zone was removed }, or null when
-- nothing long enough remains.
create or replace function private.titan_trace_shared_v1(p_uid uuid, p_track jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  c_margin constant double precision := 200;
  c_trim constant double precision := 300;
  c_m constant double precision := 1.1119508;          -- metres in 1e-5 degree of latitude
  z_lat double precision[]; z_lon double precision[]; z_r double precision[];
  p record; i integer; k double precision;
  x double precision; y double precision; px double precision; py double precision; d double precision;
  v_seg bigint := 0; v_prev_lat double precision; v_prev_lon double precision;
  v_out boolean; v_cross boolean; v_zone boolean := false; v_linked boolean;
  v_run integer := 0; v_total double precision := 0;
  a_lat double precision[] := '{}'; a_lon double precision[] := '{}'; a_run integer[] := '{}'; a_m double precision[] := '{}';
  v_segs jsonb; v_kept double precision;
begin
  select array_agg(z.lat * 1e5 + z.shift_north_m / c_m), array_agg(z.lon * 1e5 + z.shift_east_m / (c_m * cos(radians(z.lat)))), array_agg(z.radius_m + c_margin)
    into z_lat, z_lon, z_r from private.titan_private_zones z where z.user_id = p_uid;
  for p in
    select s.n as seg, (q.v ->> 0)::double precision as lat, (q.v ->> 1)::double precision as lon
      from jsonb_array_elements(p_track -> 'segs') with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality q(v, n)
     order by s.n, q.n
  loop
    v_linked := p.seg = v_seg;                          -- a line is drawn from the previous point to this one
    v_out := true; v_cross := false;
    for i in 1 .. coalesce(array_length(z_r, 1), 0) loop
      k := c_m * cos(radians(z_lat[i] / 1e5));
      -- The short way round the globe: a zone on the antimeridian hides both of its sides.
      x := p.lon - z_lon[i]; x := (x - 36000000 * round(x / 36000000)) * k; y := (p.lat - z_lat[i]) * c_m;
      if x * x + y * y < z_r[i] * z_r[i] then v_out := false; v_zone := true; exit; end if;
      -- Two points outside, but the line between them goes through the zone: it is not drawn.
      if v_linked and not v_cross then
        px := v_prev_lon - z_lon[i]; px := (px - 36000000 * round(px / 36000000)) * k; py := (v_prev_lat - z_lat[i]) * c_m;
        if private.titan_edge_distance_v1(px, py, x, y) < z_r[i] then v_cross := true; v_zone := true; end if;
      end if;
    end loop;
    if v_out then
      if v_linked and not v_cross and array_length(a_run, 1) is not null and a_run[array_upper(a_run, 1)] = v_run then
        x := p.lon - v_prev_lon; x := (x - 36000000 * round(x / 36000000)) * c_m * cos(radians(p.lat / 1e5)); y := (p.lat - v_prev_lat) * c_m;
        d := sqrt(x * x + y * y);
        v_total := v_total + d;
      else
        v_run := v_run + 1;
      end if;
      a_lat := a_lat || p.lat; a_lon := a_lon || p.lon; a_run := a_run || v_run; a_m := a_m || v_total;
    else
      v_run := v_run + 1;
    end if;
    v_seg := p.seg; v_prev_lat := p.lat; v_prev_lon := p.lon;
  end loop;
  -- Too short to hide both ends without showing where they are: nothing is shared (the same rule as the clients).
  if v_total < 2 * c_trim + 150 then return null; end if;
  select jsonb_agg(t.points order by t.run), sum(t.length) into v_segs, v_kept
    from (select u.run, jsonb_agg(jsonb_build_array(u.lat::bigint, u.lon::bigint) order by u.n) as points, max(u.m) - min(u.m) as length
            from unnest(a_lat, a_lon, a_run, a_m) with ordinality u(lat, lon, run, m, n)
           where u.m between c_trim and v_total - c_trim
           group by u.run having count(*) >= 2) t;
  if v_segs is null then return null; end if;
  return jsonb_build_object('segs', v_segs, 'distanceM', round(v_kept)::integer, 'zone', v_zone);
end;
$function$;
revoke all on function private.titan_trace_shared_v1(uuid, jsonb) from public, anon, authenticated;

create or replace function public.titan_route_shared_v1(p_id uuid)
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
  return coalesce(private.titan_trace_shared_v1(v_uid, v_track), jsonb_build_object('segs', null));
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

-- p_id null: a new zone. Otherwise the zone is corrected and keeps its shift. A new zone within the same 200 m or so of an erased one has the same.
create or replace function public.titan_private_zone_save_v1(p_id uuid, p_name text, p_lat double precision, p_lon double precision, p_radius_m integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_name text; v_id uuid; v_draw bytea; v_angle double precision; v_far double precision;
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
  select sha256(convert_to(z.key::text || v_uid::text || round(p_lat * 500)::text || ':' || round(p_lon * 500)::text, 'UTF8')) into strict v_draw from private.titan_zone_key z;
  v_angle := 2 * pi() * (get_byte(v_draw, 0) * 256 + get_byte(v_draw, 1)) / 65536;
  v_far := 200 * sqrt((get_byte(v_draw, 2) * 256 + get_byte(v_draw, 3)) / 65536.0);
  insert into private.titan_private_zones (user_id, name, lat, lon, radius_m, shift_east_m, shift_north_m)
  values (v_uid, v_name, p_lat, p_lon, p_radius_m, v_far * cos(v_angle), v_far * sin(v_angle)) returning id into v_id;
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

revoke all on function public.titan_route_shared_v1(uuid), public.titan_private_zones_v1(), public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer),
  public.titan_private_zone_delete_v1(uuid), public.titan_stretches_v1(), public.titan_stretch_save_v1(text, text, text, jsonb), public.titan_stretch_delete_v1(uuid),
  public.titan_routes_near_v1(integer, integer, integer, integer) from public, anon;
grant execute on function public.titan_route_shared_v1(uuid), public.titan_private_zones_v1(), public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer),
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
