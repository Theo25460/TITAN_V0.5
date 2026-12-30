-- Undoes the package release-v2-17 (mission N5; migration 20270105010100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.atlas ».
-- Lost: nothing by default.
-- Kept: the journey of each player (six tables), found again when the package comes back. Meanwhile the previous Adventure is shown and « Exporter
--   toutes mes données » does not list the new one: add it by hand to the export of a person who asks. The deletion of the account still removes
--   it.
-- Undo first: v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-35, v2-34, v2-31, v2-27, v2-22, v2-21. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-17/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105010100') then raise exception 'NOT_APPLIED: release-v2-17 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_atlas_all(jsonb,jsonb,jsonb)', '6b3786727b0ddb9f4a584e200bc48682'),
    ('private.titan_atlas_apply(jsonb,jsonb,jsonb)', 'cca39b8bc491863eda752d26c6ec4278'),
    ('private.titan_atlas_chapters(jsonb,jsonb)', '5c7a860ca73341d07d39208547eb688e'),
    ('private.titan_atlas_event_guard()', '228f655b0c24b7d970626e05e3256e8a'),
    ('private.titan_atlas_give(jsonb,jsonb,jsonb)', '9455bcd34469d3c7d26d54b1fad89ac5'),
    ('private.titan_atlas_key(jsonb,jsonb)', '3b20632d134774322da0e38a7c4bcadd'),
    ('private.titan_atlas_new(jsonb)', '3f35bea8605f45740cc6de5b9d158657'),
    ('private.titan_atlas_open(uuid,date)', 'd21d4734fec280bb73d8169edf7ba298'),
    ('private.titan_atlas_rebuild(uuid)', 'db06d1776cb0ee86d631cf3619f51a31'),
    ('private.titan_atlas_sync(uuid)', '59547ee6369cf65e568684b0a8a26be6'),
    ('private.titan_atlas_trial(jsonb,jsonb,text)', '168d45f6e78ea3f396b99596aff6695b'),
    ('private.titan_atlas_true(jsonb,jsonb,jsonb)', '87c6cfd3b38266097f26e712594aaabc'),
    ('private.titan_atlas_view(uuid)', '1b113e1e243ebbf0998cff090d4024e7'),
    ('private.titan_atlas_week(date)', 'a8ea80e9f46a80e6e9ab6b7aaafec501'),
    ('private.titan_atlas_week_elan(integer)', 'b380a7af6f251e557cf9297fcf5f685c'),
    ('private.titan_export_extras_before_atlas_v1(uuid)', '7a81298a6dbb7bd45fe02cded3487cce'),
    ('private.titan_export_extras_v1(uuid)', 'cfe3d62214b9db999c825a33ee8df2e1'),
    ('public.titan_atlas_act_v1(uuid,jsonb)', 'f12bd11d6977789e1c85e5087f0a7126'),
    ('public.titan_atlas_v1(date)', 'f4b94221c7cc15fb08ece888c8fe7d82')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-17 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(atlas_elan|atlas_events|atlas_marks|atlas_packs|atlas_state|atlas_works|titan_atlas_act_v1|titan_atlas_all|titan_atlas_apply|'
      || 'titan_atlas_chapters|titan_atlas_event_guard|titan_atlas_give|titan_atlas_key|titan_atlas_new|titan_atlas_open|titan_atlas_rebuild|'
      || 'titan_atlas_sync|titan_atlas_trial|titan_atlas_true|titan_atlas_v1|titan_atlas_view|titan_atlas_week|titan_atlas_week_elan|'
      || 'titan_export_extras_before_atlas_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-17 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop trigger atlas_events_final on private.atlas_events;

drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_atlas_v1(uuid) rename to titan_export_extras_v1;

drop function private.titan_atlas_all(jsonb,jsonb,jsonb), private.titan_atlas_apply(jsonb,jsonb,jsonb), private.titan_atlas_chapters(jsonb,jsonb),
  private.titan_atlas_event_guard(), private.titan_atlas_give(jsonb,jsonb,jsonb), private.titan_atlas_key(jsonb,jsonb), private.titan_atlas_new(jsonb),
  private.titan_atlas_open(uuid,date), private.titan_atlas_rebuild(uuid), private.titan_atlas_sync(uuid), private.titan_atlas_trial(jsonb,jsonb,text),
  private.titan_atlas_true(jsonb,jsonb,jsonb), private.titan_atlas_view(uuid), private.titan_atlas_week(date), private.titan_atlas_week_elan(integer),
  public.titan_atlas_act_v1(uuid,jsonb), public.titan_atlas_v1(date);

-- Only if the owner accepts, in writing, to lose the journeys: take away « --ERASE » and the space.
--ERASE drop table private.atlas_marks, private.atlas_works, private.atlas_elan, private.atlas_events, private.atlas_state, private.atlas_packs;

delete from supabase_migrations.schema_migrations where version in ('20270105010100');
notify pgrst, 'reload schema';
commit;
