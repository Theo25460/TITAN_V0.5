-- Undoes the package release-v2-34 (mission F11; migration 20270105280100). NEVER without the written approval of the owner, like a migration.
-- Before: nothing to close. « Encourager » leaves the head of the feed by itself; the applications still show who moved this week.
-- Lost: nothing.
-- Kept: the encouragements of the last two weeks, which no application reads any more. The usual cleaning still deletes them after two weeks, and an
--   erased account takes them away. The account export does not list them meanwhile.
-- Undo first: v2-44, v2-43, v2-42, v2-39, v2-38, v2-36. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-34/00-check-before.sql says ok = true once every later package is undone too.
-- The lines that start with --ERASE also delete these encouragements. Only the owner decides that.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105280100') then raise exception 'NOT_APPLIED: release-v2-34 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_export_extras_before_week_v1(uuid)', '53928e424870498cf9f117a11bf9b6e4'),
    ('private.titan_export_extras_v1(uuid)', 'ab9f7e247e6ccc5ddee9d6a454d36a21'),
    ('private.titan_week_monday(uuid)', '53c4771b63276b2a53bd4b31b9abaf94'),
    ('private.titan_week_moved(uuid)', 'fa4deee1a75df6d855007059bb054a3a'),
    ('public.titan_week_cheer_v1(uuid,boolean)', '7b8b010ad8c0916c9955800b7f5779ac'),
    ('public.titan_week_cheers_v1()', '8054bfb68c1b6b8f2a3426fb6c4a8b94')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-34 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_week_cheers|titan_week_cheers_v1|titan_week_cheer_v1|titan_week_monday|titan_week_moved|titan_export_extras_before_week_v1)\M'
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-34 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_week_cheer_v1(uuid, boolean), public.titan_week_cheers_v1();
drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_week_v1(uuid) rename to titan_export_extras_v1;
drop function private.titan_week_moved(uuid), private.titan_week_monday(uuid);

--ERASE delete from private.titan_retention_rules where id = 'week_cheers';
--ERASE drop table private.titan_week_cheers;

delete from supabase_migrations.schema_migrations where version in ('20270105280100');
notify pgrst, 'reload schema';
commit;
