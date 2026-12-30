-- Undoes the package release-v2-21 (mission N4; migration 20270105150100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.carte ».
-- Lost: nothing by default.
-- Kept: the private zones and the followed stretches, found again when the package comes back. Meanwhile no zone is applied: each device cuts
--   both ends of a shared trace by itself, with the same rule, and « Exporter toutes mes données » does not list them: add them by hand to the export of a
--   person who asks. The deletion of the account still removes them.
-- Note: private.titan_zone_key stays, even after ERASE: a hidden circle does not move when the package comes back.
-- Undo first: v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-34, v2-27, v2-22. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-21/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105150100') then raise exception 'NOT_APPLIED: release-v2-21 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_edge_distance_v1(double precision,double precision,double precision,double precision)', '106c0b966be786cf2c9874a84b777836'),
    ('private.titan_export_extras_before_outing_map_v1(uuid)', 'cfe3d62214b9db999c825a33ee8df2e1'),
    ('private.titan_export_extras_v1(uuid)', 'b0c6f94832a66b32b4f396036da31d7e'),
    ('private.titan_place_key_v1(uuid)', 'e8e1a1c631401b6fed11367ec9dfc645'),
    ('private.titan_place_shift_v1(uuid,double precision,double precision)', 'e83e7a739c9d878164baecd47d240b4a'),
    ('private.titan_trace_cut_v1(uuid,jsonb)', '0a8862804f2c0430545cb2608b5926a8'),
    ('private.titan_trace_km_v1(jsonb)', 'c16d5454ebc91ac8c6d73825e31b5228'),
    ('private.titan_trace_lines_v1(uuid,jsonb,boolean)', '95d787db708ad0b0abbc5cb71e75fc93'),
    ('private.titan_trace_shared_v1(uuid,jsonb,boolean)', 'dc3708a78dd1ad627db48657c0e68861'),
    ('public.titan_private_zone_delete_v1(uuid)', '08172ab2c24091133d759f44edb026cc'),
    ('public.titan_private_zone_save_v1(uuid,text,double precision,double precision,integer)', 'f74a707fc01c939ee53ec72062386813'),
    ('public.titan_private_zones_v1()', '71335d25868c820bb93dd69ef236066d'),
    ('public.titan_route_shared_v1(uuid,boolean)', '97fc9a4efdf7a3a7809a57b069aadc1b'),
    ('public.titan_routes_near_v1(integer,integer,integer,integer)', 'f44a6ffa3d42cee2285b16e6db7cb98a'),
    ('public.titan_stretch_delete_v1(uuid)', '9a25e3129061486d4fe559cf149aaa5b'),
    ('public.titan_stretch_save_v1(text,text,text,jsonb)', '247732f40ca44b28041e470dfce2a7ad'),
    ('public.titan_stretches_v1()', 'e9114ce3bd59af1eaf34e6deb828df46')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-21 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_edge_distance_v1|titan_export_extras_before_outing_map_v1|titan_followed_stretches|titan_place_key_v1|titan_place_shift_v1|'
      || 'titan_private_zone_delete_v1|titan_private_zone_save_v1|titan_private_zones|titan_private_zones_v1|titan_route_shared_v1|titan_routes_near_v1|'
      || 'titan_stretch_delete_v1|titan_stretch_save_v1|titan_stretches_v1|titan_trace_cut_v1|titan_trace_km_v1|'
      || 'titan_trace_lines_v1|titan_trace_shared_v1|titan_zone_key)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-21 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_outing_map_v1(uuid) rename to titan_export_extras_v1;

drop function private.titan_edge_distance_v1(double precision,double precision,double precision,double precision), private.titan_trace_shared_v1(uuid,jsonb,boolean),
  private.titan_trace_cut_v1(uuid,jsonb), private.titan_trace_lines_v1(uuid,jsonb,boolean), private.titan_trace_km_v1(jsonb), private.titan_place_shift_v1(uuid,double precision,double precision),
  private.titan_place_key_v1(uuid),
  public.titan_private_zone_delete_v1(uuid), public.titan_private_zone_save_v1(uuid,text,double precision,double precision,integer),
  public.titan_private_zones_v1(), public.titan_route_shared_v1(uuid,boolean), public.titan_routes_near_v1(integer,integer,integer,integer),
  public.titan_stretch_delete_v1(uuid), public.titan_stretch_save_v1(text,text,text,jsonb), public.titan_stretches_v1();

-- Only if the owner accepts, in writing, to lose what the athletes wrote: take away « --ERASE » and the space.
--ERASE drop table private.titan_private_zones, private.titan_followed_stretches;

delete from supabase_migrations.schema_migrations where version in ('20270105150100');
notify pgrst, 'reload schema';
commit;
