-- Undoes the package release-v2-16 (mission N3; migration 20270103010100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.traces ».
-- Lost: nothing.
-- Kept: the traces, version 2 included, with their heart rate, cadence and power.
-- Note: the heart rate kept with a trace can no longer be erased from the settings. For each person who withdraws the health consent meanwhile:
--   update private.titan_routes set track = track - 'hr' where user_id = '…';
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-16/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270103010100') then raise exception 'NOT_APPLIED: release-v2-16 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_track_points_v2(jsonb)', '96535dd795f7804c34247278ded559ef'),
    ('public.titan_route_save_v1(text,text,timestamp with time zone,integer,integer,integer,jsonb)', '6cfb95bf91dabd7dff6357176d6256ec'),
    ('public.titan_routes_health_v1(boolean)', '57c6eb145859ada0b9aeb818d8cd4368')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-16 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_routes_health_v1|titan_track_points_v2)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-16 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION public.titan_route_save_v1(p_client_route_id text, p_sport text, p_started_at timestamp with time zone, p_distance_m integer, p_duration_s integer, p_ascent_m integer, p_track jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_points integer := 0;
  v_seg jsonb;
  v_pt jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_client_route_id is null or p_client_route_id !~ '^[A-Za-z0-9_.:-]{8,64}$' then raise exception 'BAD_ROUTE_ID' using errcode = '22023'; end if;
  -- The same route sent again is answered from the first write, before any other check.
  select id into v_id from private.titan_routes where user_id = v_uid and client_route_id = p_client_route_id;
  if found then return jsonb_build_object('id', v_id, 'created', false); end if;
  perform private.titan_rate_limit(v_uid, 'route_save', 60);
  if not exists (select 1 from public.sports s where s.id = p_sport and coalesce(s.is_active, true)) then raise exception 'SPORT_UNKNOWN' using errcode = '22023'; end if;
  if p_started_at is null or p_started_at > now() + interval '1 day' or p_started_at < now() - interval '400 days' then raise exception 'BAD_START' using errcode = '22023'; end if;
  if jsonb_typeof(p_track) is distinct from 'object' or p_track -> 'v' is distinct from '1'::jsonb or jsonb_typeof(p_track -> 'segs') is distinct from 'array' then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
  if octet_length(p_track::text) > 262144 then raise exception 'TRACK_TOO_LARGE' using errcode = '22023'; end if;
  if jsonb_array_length(p_track -> 'segs') not between 1 and 200 then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
  for v_seg in select * from jsonb_array_elements(p_track -> 'segs') loop
    if jsonb_typeof(v_seg) is distinct from 'array' then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
    for v_pt in select * from jsonb_array_elements(v_seg) loop
      if jsonb_typeof(v_pt) is distinct from 'array' or jsonb_array_length(v_pt) <> 4
         or jsonb_typeof(v_pt -> 0) is distinct from 'number' or jsonb_typeof(v_pt -> 1) is distinct from 'number' or jsonb_typeof(v_pt -> 2) is distinct from 'number'
         or abs((v_pt ->> 0)::numeric) > 9000000 or abs((v_pt ->> 1)::numeric) > 18000000 then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
      v_points := v_points + 1;
      if v_points > 3000 then raise exception 'TRACK_TOO_LARGE' using errcode = '22023'; end if;
    end loop;
  end loop;
  if v_points < 2 then raise exception 'BAD_TRACK' using errcode = '22023'; end if;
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

drop function private.titan_track_points_v2(jsonb), public.titan_routes_health_v1(boolean);

delete from supabase_migrations.schema_migrations where version in ('20270103010100');
notify pgrst, 'reload schema';
commit;
