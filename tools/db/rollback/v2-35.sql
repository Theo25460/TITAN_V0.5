-- Undoes the package release-v2-35 (mission F24; migration 20270105290100). NEVER without the written approval of the owner, like a migration.
-- Before: nothing to close. The applications keep the village on the device by themselves as soon as the server stops saying it keeps it.
-- Lost: nothing. From then on, a village arranged on one device does not reach another one.
-- Kept: the name and the decorations already written, in the state and the journal of the Atlas. They are found again when the package comes back.
-- Note: while the package is out, private.titan_atlas_rebuild (a tool of repair, called by no application) refuses an account that arranged its village.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-35/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105290100') then raise exception 'NOT_APPLIED: release-v2-35 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_atlas_apply(jsonb,jsonb,jsonb)', 'a4737da7dfdcc5615fd04ceb55f81438'),
    ('private.titan_atlas_apply_before_hameau_v1(jsonb,jsonb,jsonb)', '1d994d2a78e7f22deef67c4ba13e07ac'),
    ('private.titan_atlas_view(uuid)', 'b3b9e31c36d8d0c8f7e7769345187039'),
    ('private.titan_atlas_view_before_hameau_v1(uuid)', 'e63d69743571f8c9979712fcbb40d0b6')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-35 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_atlas_apply_before_hameau_v1|titan_atlas_view_before_hameau_v1)\M' and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-35 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before, as they were.
drop function private.titan_atlas_apply(jsonb,jsonb,jsonb), private.titan_atlas_view(uuid);
alter function private.titan_atlas_apply_before_hameau_v1(jsonb,jsonb,jsonb) rename to titan_atlas_apply;
alter function private.titan_atlas_view_before_hameau_v1(uuid) rename to titan_atlas_view;

delete from supabase_migrations.schema_migrations where version in ('20270105290100');
notify pgrst, 'reload schema';
commit;
