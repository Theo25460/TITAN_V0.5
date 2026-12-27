-- Undoes the package release-v2-19 (mission F3; migration 20270105130100). NEVER without the written approval of the owner, like a migration.
-- Lost: nothing.
-- Kept: everything. The board of the coach goes back to its previous order.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-19/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105130100') then raise exception 'NOT_APPLIED: release-v2-19 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('public.titan_coach_last_sessions_v1()', '4d8f4000b934593bacf63d82a61ec745')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-19 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_coach_last_sessions_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-19 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_coach_last_sessions_v1();

delete from supabase_migrations.schema_migrations where version in ('20270105130100');
notify pgrst, 'reload schema';
commit;
