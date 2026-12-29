-- Undoes the package release-v2-42 (mission F41; migration 20270105360100). NEVER without the written approval of the owner, like a migration.
-- Before: close the flag « screens.traces_amis ». The traces then leave the feed, and the box leaves the sharing sheet.
-- Lost: nothing. The routes a private zone took back from an outing or a common challenge do not come back.
-- Kept: the drawings shown in the last ninety days, which nobody can read any more. The usual cleaning still deletes them after ninety days; the share, the
--   session, the route or the account erased takes them away. The account export does not list them meanwhile, and a share written meanwhile keeps its own
--   figures. A private zone added in that time takes back what it should when the package is applied again, before anybody can read it. Kept too: the secret
--   each account cuts with (titan_place_keys). Meanwhile it is read from the first way of signing in, as before; applied again, everybody has their own back.
-- Undo first: v2-44, v2-43. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-42/00-check-before.sql says ok = true once every later package is undone too.
-- The lines that start with --ERASE also delete these drawings and these secrets. Only the owner decides that.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105360100') then raise exception 'NOT_APPLIED: release-v2-42 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_export_extras_before_traces_v1(uuid)', '5bda6b55ed52547e4b0c67ef2e4ea876'),
    ('private.titan_export_extras_v1(uuid)', 'bf2c45b6b9f4a0603398910e65f7a604'),
    ('private.titan_line_meets_zone_v1(uuid,jsonb,double precision,double precision,integer)', '338741449f60fb39b56e48375bb5a64c'),
    ('private.titan_place_key_v1(uuid)', '8a46b055428fd671d6d137a6e70e2ebb'),
    ('private.titan_private_zone_save_before_traces_v1(uuid,text,double precision,double precision,integer)', 'f74a707fc01c939ee53ec72062386813'),
    ('private.titan_session_trace_v1(uuid,boolean)', '68f8695aa049cda198afad4af1b51d14'),
    ('private.titan_trace_age_v1(uuid)', '702a920b84ac47834dd02bea01eaeef2'),
    ('private.titan_trace_cut_v1(uuid,jsonb)', '882013def0c508b1bb85cf4278b29a7b'),
    ('private.titan_trace_elsewhere_v1(uuid,uuid)', '02b475ce26e2d1fde883bfbd3e748389'),
    ('private.titan_trace_friends_v1(uuid,jsonb,boolean)', '8a419c2a9bf7e4ef62c7add0693ec6b8'),
    ('private.titan_trace_retell_v1(text,private.titan_moment_traces,boolean,text,text)', '064f1fb23906d78761e2a87815f0cee6'),
    ('private.titan_trace_same_v1(uuid,text,timestamp with time zone,uuid,text,timestamp with time zone)', 'a1c08a0afe2b4d31ba12decb42f98340'),
    ('private.titan_trace_shape_v1(jsonb)', '70c44cad285c2b0d68997e77e0a6e22c'),
    ('private.titan_trace_text_v1(text,numeric[],numeric[],numeric,integer,boolean)', '600d9b1cfb8573dde37bb11f3872d256'),
    ('private.titan_trace_words()', '8938b7dee5d29635b3f10c5601fefa51'),
    ('private.titan_trace_zone_changed()', '3d0a11466cfeead7dd81188b4f46f025'),
    ('private.titan_zone_takes_routes_v1(uuid,double precision,double precision,integer)', 'a63dcac7e55b5b30a7d2cf9ae603e02e'),
    ('public.titan_moment_share_trace_v1(text,text,text,uuid,boolean)', '7663f2bde3a5307a59f482f9c587a6a1'),
    ('public.titan_moment_trace_preview_v1(uuid)', '5e784d60c5ad861e776b41c4206fb0f9'),
    ('public.titan_moment_trace_remove_v1(uuid)', '393d52be381cc6d0c6a22ce5532da487'),
    ('public.titan_moment_traces_v1(uuid[])', '0ca7ace8ecb1f7cc5a56916d9c59c119'),
    ('public.titan_my_place_key_v1()', '6723e4a5eaad95d6dc2b1c81201da70a'),
    ('public.titan_private_zone_save_v1(uuid,text,double precision,double precision,integer)', '09c8e581899ec347e8dc5a0b09b33a8c')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-42 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_moment_traces|titan_trace_age_v1|titan_trace_shape_v1|titan_trace_friends_v1|titan_trace_text_v1|titan_trace_same_v1|titan_trace_retell_v1|titan_session_trace_v1|titan_trace_elsewhere_v1|titan_moment_traces_v1|titan_moment_trace_preview_v1|titan_moment_share_trace_v1|titan_moment_trace_remove_v1|titan_export_extras_before_traces_v1|titan_line_meets_zone_v1|titan_zone_takes_routes_v1|titan_private_zone_save_before_traces_v1|titan_my_place_key_v1|titan_place_keys)\M'
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-42 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_moment_trace_preview_v1(uuid), public.titan_moment_share_trace_v1(text, text, text, uuid, boolean), public.titan_moment_traces_v1(uuid[]), public.titan_moment_trace_remove_v1(uuid);
-- As release-v2-21 left them.
create or replace function private.titan_place_key_v1(p_uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select i.id::text from auth.identities i where i.user_id = p_uid order by date_trunc('milliseconds', i.created_at), i.id limit 1),
                  (select k.key::text || p_uid::text from private.titan_zone_key k));
$$;
create or replace function private.titan_trace_cut_v1(p_uid uuid, p_track jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_agg(l.points order by l.first) from private.titan_trace_lines_v1(p_uid, p_track, true) l;
$$;
drop function public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer), public.titan_my_place_key_v1();
alter function private.titan_private_zone_save_before_traces_v1(uuid, text, double precision, double precision, integer) set schema public;
alter function public.titan_private_zone_save_before_traces_v1(uuid, text, double precision, double precision, integer) rename to titan_private_zone_save_v1;
revoke all on function public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer) from public, anon;
grant execute on function public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer) to authenticated;
drop trigger titan_trace_zone_changed on private.titan_private_zones;
drop trigger titan_trace_words on public.titan_moments;
drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_traces_v1(uuid) rename to titan_export_extras_v1;
drop function private.titan_trace_zone_changed(), private.titan_zone_takes_routes_v1(uuid, double precision, double precision, integer), private.titan_line_meets_zone_v1(uuid, jsonb, double precision, double precision, integer), private.titan_session_trace_v1(uuid, boolean), private.titan_trace_elsewhere_v1(uuid, uuid), private.titan_trace_friends_v1(uuid, jsonb, boolean), private.titan_trace_shape_v1(jsonb), private.titan_trace_words(),
  private.titan_trace_same_v1(uuid, text, timestamptz, uuid, text, timestamptz), private.titan_trace_retell_v1(text, private.titan_moment_traces, boolean, text, text),
  private.titan_trace_text_v1(text, numeric[], numeric[], numeric, integer, boolean), private.titan_trace_age_v1(uuid);

-- This rule reads a function that is gone; the ninety days stay.
delete from private.titan_retention_rules where id = 'moment_traces_age';
--ERASE delete from private.titan_retention_rules where id = 'moment_traces';
--ERASE drop table private.titan_moment_traces, private.titan_place_keys;

delete from supabase_migrations.schema_migrations where version in ('20270105360100');
notify pgrst, 'reload schema';
commit;
