-- Undoes the package release-v2-28 (mission N9; migration 20270105220100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.coach_series », « screens.coach_reports », « screens.coach_invites » and « screens.coach_board ».
-- Lost: nothing. Meanwhile a series already sent can no longer be undone in one gesture: each session is changed one by one. An account without a Coach
--   offer can follow 3 athletes again, 20 with TITAN+: more than the website and the applications say, never less.
-- Kept: every session, message, programme, invitation and follow-up a series left; the journal of the series, « C'est vu » and the ready replies, found
--   again when the package comes back. Meanwhile « Exporter toutes mes données » does not list them: add them by hand to the export of a person who
--   asks. The deletion of the account still removes them. The daily cleaning stops with the package: the journal holds messages and is promised for
--   180 days, so ask the owner to open the last lines before that if the package is not coming back.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-28/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105220100') then raise exception 'NOT_APPLIED: release-v2-28 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_coach_capacity(uuid)', '8018604274d8990aa3a806488653257d'),
    ('private.titan_coach_series_apply(uuid,coach_links,jsonb,text)', 'fa80b1a02679f4901c38fa09951cc441'),
    ('private.titan_coach_series_effects(coach_links,text,jsonb,jsonb,text)', 'c083d877833f16d1586403baa7c8cee2'),
    ('private.titan_coach_series_params(text,jsonb)', '5d987fb66216758d3d97e521acfeb6e0'),
    ('private.titan_coach_series_undo(private.titan_coach_series)', '64d769967bcd584521211970002225e8'),
    ('private.titan_coach_shared_duration(jsonb)', '9558f776de851d9e5e03eb81086b4e91'),
    ('private.titan_coach_text(text,integer)', '12976d483107537736dcd23c3204cd62'),
    ('private.titan_coach_ultra_purge()', '9066e94132d4477214b35949e8c22a54'),
    ('private.titan_export_extras_v131_before_coach_ultra_v1(uuid)', 'e73c8fd439358955d4c5e3db9831727e'),
    ('private.titan_export_extras_v131_v1(uuid)', 'c0394316a96bc4057715afb314cf8103'),
    ('public.titan_coach_board_seen_v1(uuid,text,boolean)', 'cd634657d3c80b228cc5612925b87d55'),
    ('public.titan_coach_board_v1(jsonb)', 'f7f52b4444536cbe961639643a96c552'),
    ('public.titan_coach_invites_v1(integer)', '1fde50c3cdbf736b2bed379a612e6caf'),
    ('public.titan_coach_replies_v1(text,jsonb)', '1fccfeb32727aa70cbaa18192cff7cc8'),
    ('public.titan_coach_series_v1(text,jsonb)', '25f25862428e75000270e06b69b9eddc')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-28 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_coach_board_seen|titan_coach_board_seen_v1|titan_coach_board_v1|titan_coach_invites_v1|titan_coach_replies|'
      || 'titan_coach_replies_v1|titan_coach_series|titan_coach_series_apply|titan_coach_series_effects|titan_coach_series_items|titan_coach_series_params|titan_coach_series_undo|'
      || 'titan_coach_series_v1|titan_coach_shared_duration|titan_coach_text|titan_coach_ultra_purge|titan_export_extras_v131_before_coach_ultra_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-28 brought: undo its package first', r.f; end if;
end $titan_guard$;

do $titan_cron$ begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(j.jobname) from cron.job j where j.jobname = 'titan_coach_ultra_purge';
  end if;
end $titan_cron$;

drop function private.titan_export_extras_v131_v1(uuid);
alter function private.titan_export_extras_v131_before_coach_ultra_v1(uuid) rename to titan_export_extras_v131_v1;

-- The places of before: 3 without an offer, 20 with a personal TITAN+.
CREATE OR REPLACE FUNCTION private.titan_coach_capacity(p_uid uuid)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_seats integer;
begin
  select p.seats into v_seats from private.titan_coach_plan(p_uid) p;
  if v_seats is not null then return v_seats; end if;
  -- Legacy capacity of the published V1: only a personal paid Titan+ counts, never a seat included by another coach.
  return case when exists (select 1 from private.titan_entitlements e
                            where e.user_id = p_uid and e.source <> 'coach' and e.is_active and e.refunded_at is null and (e.ends_at is null or e.ends_at > now()))
              then 20 else 3 end;
end;
$function$;

drop function public.titan_coach_board_v1(jsonb), public.titan_coach_board_seen_v1(uuid,text,boolean), public.titan_coach_series_v1(text,jsonb),
  public.titan_coach_replies_v1(text,jsonb), public.titan_coach_invites_v1(integer);
drop function private.titan_coach_ultra_purge(), private.titan_coach_series_undo(private.titan_coach_series),
  private.titan_coach_series_apply(uuid,public.coach_links,jsonb,text), private.titan_coach_series_effects(public.coach_links,text,jsonb,jsonb,text),
  private.titan_coach_series_params(text,jsonb), private.titan_coach_shared_duration(jsonb), private.titan_coach_text(text,integer);

-- Only if the owner accepts, in writing, to lose what the coaches wrote and the journal of their series: take away « --ERASE » and the space.
--ERASE drop table private.titan_coach_series_items;
--ERASE drop table private.titan_coach_series;
--ERASE drop table private.titan_coach_replies;
--ERASE drop table private.titan_coach_board_seen;

delete from supabase_migrations.schema_migrations where version in ('20270105220100');
notify pgrst, 'reload schema';
commit;
