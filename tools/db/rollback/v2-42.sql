-- Undoes the package release-v2-42 (mission F41; migration 20270105360100). NEVER without the written approval of the owner, like a migration.
-- Before: close the flag « screens.traces_amis ». The traces then leave the feed, and the box leaves the sharing sheet.
-- Lost: nothing.
-- Kept: the drawings shown in the last ninety days, which nobody can read any more. The usual cleaning still deletes them after ninety days; the share, the
--   session, the route or the account erased takes them away. The account export does not list them meanwhile, and a share written meanwhile keeps its own
--   figures. A private zone added in that time takes back what it should when the package is applied again, before anybody can read it.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-42/00-check-before.sql says ok = true once every later package is undone too.
-- The lines that start with --ERASE also delete these drawings. Only the owner decides that.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105360100') then raise exception 'NOT_APPLIED: release-v2-42 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_export_extras_before_traces_v1(uuid)', '5bda6b55ed52547e4b0c67ef2e4ea876'),
    ('private.titan_export_extras_v1(uuid)', 'bf2c45b6b9f4a0603398910e65f7a604'),
    ('private.titan_session_trace_v1(uuid,boolean)', '1eb4f8acff75b6150414d239657e2670'),
    ('private.titan_trace_age_v1(uuid)', 'dae16400069a02a1325467a6b58a0797'),
    ('private.titan_trace_elsewhere_v1(uuid,uuid)', '1e3cea3c4d9255544f208ec7765d62c4'),
    ('private.titan_trace_friends_v1(uuid,jsonb,boolean)', '8a419c2a9bf7e4ef62c7add0693ec6b8'),
    ('private.titan_trace_retell_v1(text,private.titan_moment_traces,boolean,text,text)', '064f1fb23906d78761e2a87815f0cee6'),
    ('private.titan_trace_same_v1(uuid,text,timestamp with time zone,uuid,text,timestamp with time zone)', 'a1c08a0afe2b4d31ba12decb42f98340'),
    ('private.titan_trace_shape_v1(jsonb)', '70c44cad285c2b0d68997e77e0a6e22c'),
    ('private.titan_trace_text_v1(text,numeric[],numeric[],numeric,integer,boolean)', '600d9b1cfb8573dde37bb11f3872d256'),
    ('private.titan_trace_words()', '8938b7dee5d29635b3f10c5601fefa51'),
    ('private.titan_trace_zone_changed()', '50e15a2331c90c8880bd2ef7f8a7ece7'),
    ('public.titan_moment_share_trace_v1(text,text,text,uuid,boolean)', 'f97d9561b5aeee499cca03f1f98e59e4'),
    ('public.titan_moment_trace_preview_v1(uuid)', '5e784d60c5ad861e776b41c4206fb0f9'),
    ('public.titan_moment_trace_remove_v1(uuid)', '393d52be381cc6d0c6a22ce5532da487'),
    ('public.titan_moment_traces_v1(uuid[])', '01e4baed251311482addd0922084606e')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-42 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_moment_traces|titan_trace_age_v1|titan_trace_shape_v1|titan_trace_friends_v1|titan_trace_text_v1|titan_trace_same_v1|titan_trace_retell_v1|titan_session_trace_v1|titan_trace_elsewhere_v1|titan_moment_traces_v1|titan_moment_trace_preview_v1|titan_moment_share_trace_v1|titan_moment_trace_remove_v1|titan_export_extras_before_traces_v1)\M'
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-42 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_moment_trace_preview_v1(uuid), public.titan_moment_share_trace_v1(text, text, text, uuid, boolean), public.titan_moment_traces_v1(uuid[]), public.titan_moment_trace_remove_v1(uuid);
drop trigger titan_trace_zone_changed on private.titan_private_zones;
drop trigger titan_trace_words on public.titan_moments;
drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_traces_v1(uuid) rename to titan_export_extras_v1;
drop function private.titan_trace_zone_changed(), private.titan_session_trace_v1(uuid, boolean), private.titan_trace_elsewhere_v1(uuid, uuid), private.titan_trace_friends_v1(uuid, jsonb, boolean), private.titan_trace_shape_v1(jsonb), private.titan_trace_words(),
  private.titan_trace_same_v1(uuid, text, timestamptz, uuid, text, timestamptz), private.titan_trace_retell_v1(text, private.titan_moment_traces, boolean, text, text),
  private.titan_trace_text_v1(text, numeric[], numeric[], numeric, integer, boolean), private.titan_trace_age_v1(uuid);

--ERASE delete from private.titan_retention_rules where id = 'moment_traces';
--ERASE drop table private.titan_moment_traces;

delete from supabase_migrations.schema_migrations where version in ('20270105360100');
notify pgrst, 'reload schema';
commit;
