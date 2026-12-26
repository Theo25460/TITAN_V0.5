-- Mission N3 (26 December 2026) — trace version 2. NOT APPLIED: owner's approval required.
--
-- Before: a trace (private.titan_routes.track) holds positions, times and altitudes, {v: 1, t0, segs}; any other version is refused. What a watch
-- measured at each point, its laps and its pauses have no place.
-- Now: {v: 2} is accepted too. The same three keys, at the same place, so the published applications draw it without a change; and optional
-- columns (js/core/trace.js):
--   * hr, pw, cad: one value per point, in the order of the segments put end to end, or null (beats, watts, cadence as the watch writes it);
--   * laps: [{i, j, src}], from point i to point j, src « manuel » or « auto », 1,000 at most;
--   * pauses: [[start, end]] in seconds since t0, 1,000 at most.
-- private.titan_track_points_v2(jsonb) judges both versions and gives the number of points. Version 1: exactly the rules of 20261102120000.
-- Version 2: the same, plus the columns; an unknown key, a column of another length or a value out of bounds is refused (BAD_TRACK), never cut.
-- Same limits: 3,000 points, 256 KB, 200 segments. public.titan_route_save_v1 keeps its signature, its rights, its messages and everything else
-- it did; public.titan_route_save_v2 goes through it, so it takes version 2 without being touched.
-- public.titan_routes_health_v1(p_erase): how many of MY traces carry a heart rate; true erases that column and nothing else. Used when someone
-- withdraws the health consent: the heart rate is a health measure, the trace is not.
--
-- The applications work with and without it: without it the server answers BAD_TRACK to a version 2 trace and the applications send the same
-- trace as version 1. No table, no column, no flag, no row read or changed by the file itself. Idempotent. The caller owns the transaction: never
-- BEGIN/COMMIT here.
--
-- Rollback: run again public.titan_route_save_v1 of 20261102120000_routes.sql, then drop function public.titan_routes_health_v1(boolean),
-- private.titan_track_points_v2(jsonb). The version 2 traces already kept stay as they are and stay readable.

create or replace function private.titan_track_points_v2(p_track jsonb)
returns integer
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_bounds constant jsonb := '{"hr": [25, 250], "pw": [0, 3000], "cad": [0, 254]}';
  v_two boolean := p_track -> 'v' is not distinct from '2'::jsonb;
  v_points integer := 0;
  v_seg jsonb;
  v_pt jsonb;
  v_key text;
  v_col jsonb;
begin
  if jsonb_typeof(p_track) is distinct from 'object' or not (v_two or p_track -> 'v' is not distinct from '1'::jsonb)
     or jsonb_typeof(p_track -> 'segs') is distinct from 'array' then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
  if octet_length(p_track::text) > 262144 then raise exception 'TRACK_TOO_LARGE' using errcode = '22023'; end if;
  if jsonb_array_length(p_track -> 'segs') not between 1 and 200 then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
  if v_two and (jsonb_typeof(p_track -> 't0') is distinct from 'number'
     or p_track - array['v', 't0', 'segs', 'hr', 'pw', 'cad', 'laps', 'pauses'] <> '{}'::jsonb) then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
  for v_seg in select * from jsonb_array_elements(p_track -> 'segs') loop
    if jsonb_typeof(v_seg) is distinct from 'array' then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
    for v_pt in select * from jsonb_array_elements(v_seg) loop
      if jsonb_typeof(v_pt) is distinct from 'array' or jsonb_array_length(v_pt) <> 4
         or jsonb_typeof(v_pt -> 0) is distinct from 'number' or jsonb_typeof(v_pt -> 1) is distinct from 'number' or jsonb_typeof(v_pt -> 2) is distinct from 'number'
         or abs((v_pt ->> 0)::numeric) > 9000000 or abs((v_pt ->> 1)::numeric) > 18000000
         or (v_two and jsonb_typeof(v_pt -> 3) not in ('number', 'null')) then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
      v_points := v_points + 1;
      if v_points > 3000 then raise exception 'TRACK_TOO_LARGE' using errcode = '22023'; end if;
    end loop;
  end loop;
  if v_points < 2 then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
  if not v_two then return v_points; end if;

  for v_key in select jsonb_object_keys(v_bounds) loop
    v_col := p_track -> v_key;
    continue when v_col is null;
    if jsonb_typeof(v_col) <> 'array' then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
    if jsonb_array_length(v_col) <> v_points or exists (
      select 1 from jsonb_array_elements(v_col) e where case jsonb_typeof(e.value) when 'null' then false
        when 'number' then e.value::numeric <> trunc(e.value::numeric) or e.value < v_bounds #> array[v_key, '0'] or e.value > v_bounds #> array[v_key, '1'] else true end) then
      raise exception 'BAD_TRACK' using errcode = '22023';
    end if;
  end loop;

  v_col := p_track -> 'laps';
  if v_col is not null then
    if jsonb_typeof(v_col) <> 'array' then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
    if jsonb_array_length(v_col) > 1000 or exists (
      select 1 from jsonb_array_elements(v_col) e where case
        when jsonb_typeof(e.value) <> 'object' or jsonb_typeof(e.value -> 'i') is distinct from 'number' or jsonb_typeof(e.value -> 'j') is distinct from 'number' then true
        else e.value - array['i', 'j', 'src'] <> '{}'::jsonb or coalesce(e.value ->> 'src', '') not in ('manuel', 'auto')
          or (e.value ->> 'i')::numeric <> trunc((e.value ->> 'i')::numeric) or (e.value ->> 'j')::numeric <> trunc((e.value ->> 'j')::numeric)
          or (e.value ->> 'i')::numeric < 0 or (e.value ->> 'j')::numeric < (e.value ->> 'i')::numeric or (e.value ->> 'j')::numeric >= v_points end) then
      raise exception 'BAD_TRACK' using errcode = '22023';
    end if;
  end if;

  v_col := p_track -> 'pauses';
  if v_col is not null then
    if jsonb_typeof(v_col) <> 'array' then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
    if jsonb_array_length(v_col) > 1000 or exists (
      select 1 from jsonb_array_elements(v_col) e where case
        when jsonb_typeof(e.value) <> 'array' or jsonb_typeof(e.value -> 0) is distinct from 'number' or jsonb_typeof(e.value -> 1) is distinct from 'number' then true
        else jsonb_array_length(e.value) <> 2 or (e.value ->> 0)::numeric <> trunc((e.value ->> 0)::numeric) or (e.value ->> 1)::numeric <> trunc((e.value ->> 1)::numeric)
          or (e.value ->> 0)::numeric < 0 or (e.value ->> 1)::numeric <= (e.value ->> 0)::numeric or (e.value ->> 1)::numeric > 1000000000 end) then
      raise exception 'BAD_TRACK' using errcode = '22023';
    end if;
  end if;
  return v_points;
end;
$function$;
revoke all on function private.titan_track_points_v2(jsonb) from public, anon, authenticated;

create or replace function public.titan_route_save_v1(p_client_route_id text, p_sport text, p_started_at timestamptz, p_distance_m integer, p_duration_s integer, p_ascent_m integer, p_track jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_points integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_client_route_id is null or p_client_route_id !~ '^[A-Za-z0-9_.:-]{8,64}$' then raise exception 'BAD_ROUTE_ID' using errcode = '22023'; end if;
  -- The same route sent again is answered from the first write, before any other check.
  select id into v_id from private.titan_routes where user_id = v_uid and client_route_id = p_client_route_id;
  if found then return jsonb_build_object('id', v_id, 'created', false); end if;
  perform private.titan_rate_limit(v_uid, 'route_save', 60);
  if not exists (select 1 from public.sports s where s.id = p_sport and coalesce(s.is_active, true)) then raise exception 'SPORT_UNKNOWN' using errcode = '22023'; end if;
  if p_started_at is null or p_started_at > now() + interval '1 day' or p_started_at < now() - interval '400 days' then raise exception 'BAD_START' using errcode = '22023'; end if;
  v_points := private.titan_track_points_v2(p_track);
  if (select count(*) from private.titan_routes where user_id = v_uid) >= 200 then raise exception 'ROUTE_LIMIT' using errcode = '22023'; end if;
  insert into private.titan_routes (user_id, client_route_id, sport, started_at, distance_m, duration_s, ascent_m, points, track)
  values (v_uid, p_client_route_id, p_sport, p_started_at, greatest(0, least(coalesce(p_distance_m, 0), 2000000)), greatest(0, least(coalesce(p_duration_s, 0), 172800)),
          case when p_ascent_m is null then null else greatest(0, least(p_ascent_m, 20000)) end, v_points, p_track)
  on conflict (user_id, client_route_id) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from private.titan_routes where user_id = v_uid and client_route_id = p_client_route_id;
    return jsonb_build_object('id', v_id, 'created', false);
  end if;
  return jsonb_build_object('id', v_id, 'created', true);
end;
$function$;

create or replace function public.titan_routes_health_v1(p_erase boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_count integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if coalesce(p_erase, false) then
    update private.titan_routes set track = track - 'hr' where user_id = v_uid and track ? 'hr';
    get diagnostics v_count = row_count;
  else
    select count(*) into v_count from private.titan_routes where user_id = v_uid and track ? 'hr';
  end if;
  return jsonb_build_object('count', v_count);
end;
$function$;
revoke all on function public.titan_routes_health_v1(boolean) from public, anon;
grant execute on function public.titan_routes_health_v1(boolean) to authenticated;
