-- Undoes the package release-v2-24 (mission F9; migration 20270105180100). NEVER without the written approval of the owner, like a migration.
-- Lost: who had opened the felt effort to a coach. Applied again, the package closes it for everybody: each athlete opens it again.
-- Kept: every follow-up, message and session. The felt effort no longer leaves the server.
-- Undo first: v2-28. Refused as long as it is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-24/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105180100') then raise exception 'NOT_APPLIED: release-v2-24 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_coach_portal(text,jsonb)', 'f52cb5aa33fa44ea449a9db11ae8be56'),
    ('private.titan_coach_portal_before_effort_v1(text,jsonb)', '858cbde3d530818d352b546ecba1959f'),
    ('private.titan_export_extras_v131_before_coach_effort_v1(uuid)', '26ae6a7ccd9377cd8b0bba9c37af9c7b'),
    ('private.titan_export_extras_v131_v1(uuid)', 'e73c8fd439358955d4c5e3db9831727e')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-24 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(share_effort|titan_coach_portal_before_effort_v1|titan_export_extras_v131_before_coach_effort_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-24 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function private.titan_coach_portal(text,jsonb);
alter function private.titan_coach_portal_before_effort_v1(text,jsonb) rename to titan_coach_portal;
drop function private.titan_export_extras_v131_v1(uuid);
alter function private.titan_export_extras_v131_before_coach_effort_v1(uuid) rename to titan_export_extras_v131_v1;

grant execute on function private.titan_coach_portal(text, jsonb) to authenticated;
alter table public.coach_links drop column share_effort;

delete from supabase_migrations.schema_migrations where version in ('20270105180100');
notify pgrst, 'reload schema';
commit;
