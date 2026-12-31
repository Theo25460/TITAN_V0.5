-- Undoes the package release-v2-22 (mission N7; migration 20270105160100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.laboratoire ».
-- Lost: the summaries of the traces: the devices compute them again from the traces. Kept without their trigger, they would hold a heart rate its
--   owner erased.
-- Kept: the order of the analyses, the compositions and the words written by the athletes, found again when the package comes back. Meanwhile
--   « Exporter toutes mes données » does not list them: add them by hand to the export of a person who asks. The deletion of the account still
--   removes them.
-- Undo first: v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-34, v2-27. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-22/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105160100') then raise exception 'NOT_APPLIED: release-v2-22 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_export_extras_before_lab_v1(uuid)', 'b0c6f94832a66b32b4f396036da31d7e'),
    ('private.titan_export_extras_v1(uuid)', '374ca7813299bea2429203b50f9b9785'),
    ('private.titan_lab_summary_follows_track()', '1a81bc58dec81bfc116fe99bbff276c5'),
    ('private.titan_lab_summary_ok(jsonb)', '776647f7a8c6e3fbdb816adfbf58d80b'),
    ('public.titan_lab_layout_save_v1(jsonb,integer)', '980537dbf30d13ccf7977edf22f759e0'),
    ('public.titan_lab_state_v1()', '4f559cbc9c91ae7eef8fedf560ed0428'),
    ('public.titan_lab_summaries_save_v1(jsonb)', '91f11a97219b885e5aa388dc9d37dddd'),
    ('public.titan_lab_summaries_v1(timestamp with time zone)', 'f3ef26b765267f08b7c51c1d20a2d179')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-22 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_export_extras_before_lab_v1|titan_lab_layout_save_v1|titan_lab_layouts|titan_lab_state_v1|titan_lab_summaries|'
      || 'titan_lab_summaries_save_v1|titan_lab_summaries_v1|titan_lab_summary_follows_track|titan_lab_summary_ok)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-22 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop trigger titan_lab_summary_follows_track on private.titan_routes;

drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_lab_v1(uuid) rename to titan_export_extras_v1;

drop function private.titan_lab_summary_follows_track(), private.titan_lab_summary_ok(jsonb), public.titan_lab_layout_save_v1(jsonb,integer),
  public.titan_lab_state_v1(), public.titan_lab_summaries_save_v1(jsonb), public.titan_lab_summaries_v1(timestamp with time zone);

drop table private.titan_lab_summaries;

-- Only if the owner accepts, in writing, to lose what the athletes arranged: take away « --ERASE » and the space.
--ERASE drop table private.titan_lab_layouts;

delete from supabase_migrations.schema_migrations where version in ('20270105160100');
notify pgrst, 'reload schema';
commit;
