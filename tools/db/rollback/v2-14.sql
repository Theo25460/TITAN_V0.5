-- Undoes the package release-v2-14 (mission R9; migration 20261226090100). NEVER without the written approval of the owner, like a migration.
-- Lost: nothing.
-- Kept: the sessions already completed keep their values and stay readable. Undoing an import no longer gives a completed session its former values
--   back.
-- Undo first: v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-35, v2-34, v2-31, v2-27, v2-22, v2-21, v2-17, v2-15. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-14/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20261226090100') then raise exception 'NOT_APPLIED: release-v2-14 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_complete_session(uuid,integer,jsonb,text)', '4dd09020f9560dee238cde1ad78bc6e3'),
    ('private.titan_imported_activity_split()', '425daa073e60c7c3a7c1165dd07637c3'),
    ('private.titan_session_gaps(public.training_logs)', 'bf58177c13230191d98db595c5934eb6'),
    ('private.titan_session_uncomplete(uuid,uuid,text,text)', '29bc4f1a1442cced0255725f6434137f'),
    ('public.titan_complete_session_v1(uuid,integer,jsonb,text)', '61898c95d85504b3532ad95b504b4a64'),
    ('public.titan_session_gaps_v1(uuid)', 'c90a1060acac193602507c31a96a4426')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-14 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_complete_session|titan_complete_session_v1|titan_imported_activity_split|titan_session_gaps|titan_session_gaps_v1|'
      || 'titan_session_uncomplete)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-14 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop trigger titan_imported_activities_split on private.titan_imported_activities;

drop function private.titan_complete_session(uuid,integer,jsonb,text), private.titan_imported_activity_split(), private.titan_session_gaps(public.training_logs),
  private.titan_session_uncomplete(uuid,uuid,text,text), public.titan_complete_session_v1(uuid,integer,jsonb,text), public.titan_session_gaps_v1(uuid);

delete from supabase_migrations.schema_migrations where version in ('20261226090100');
notify pgrst, 'reload schema';
commit;
