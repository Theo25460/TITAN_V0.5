-- Undoes the package release-v2-31 (mission N6; migration 20270105250100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.atlas ». The applications then show the previous adventure, where each person left it: nothing in it was ever changed.
-- Lost: nothing. While the package is out, the applications keep the previous adventure on screen, even if the flag is opened by mistake.
-- Kept: everything done in the Atlas, with the beacons taken over and the line of the journal that says so. When the package comes back, that line is
--   already there: nothing is carried twice. In the previous adventure, a day counts again in several worlds, as before.
-- Undo first: v2-35. Refused as long as it is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-31/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105250100') then raise exception 'NOT_APPLIED: release-v2-31 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_adventure_days_elsewhere(text)', 'cfb6b861cbedb9c5865c2af95aa33139'),
    ('private.titan_atlas_apply(jsonb,jsonb,jsonb)', '1d994d2a78e7f22deef67c4ba13e07ac'),
    ('private.titan_atlas_apply_before_passage_v1(jsonb,jsonb,jsonb)', 'cca39b8bc491863eda752d26c6ec4278'),
    ('private.titan_atlas_carried(uuid)', '2557c26eacd7baaf0e9ccfc162e8c983'),
    ('private.titan_atlas_carry(jsonb,jsonb,jsonb,integer)', '64f9dac4348c5b3e1d627ad371af9dd1'),
    ('private.titan_atlas_carry_line(uuid,jsonb,integer)', '64b8970d9a76f26f53cc23b6862be594'),
    ('private.titan_atlas_carry_most(integer)', 'ea6111fdc6ec698c4cf534a0f35484dc'),
    ('private.titan_atlas_carry_rule()', '34d8eed0f6808ea88d0abcb81f98c580'),
    ('private.titan_atlas_open(uuid,date)', '86e19f085705cc671396b821c746cc47'),
    ('private.titan_atlas_open_before_passage_v1(uuid,date)', 'd21d4734fec280bb73d8169edf7ba298'),
    ('private.titan_atlas_previous(uuid,boolean)', '9a6f55da97ce96ebb7a898b651d9b262'),
    ('private.titan_atlas_rebuild(uuid)', '6fa7499fe8b6057846304c88cb520ad0'),
    ('private.titan_atlas_view(uuid)', 'e63d69743571f8c9979712fcbb40d0b6'),
    ('private.titan_atlas_view_before_passage_v1(uuid)', '1b113e1e243ebbf0998cff090d4024e7'),
    ('public.titan_adventure_evidence(text)', '50d452095d63cc001c8b9d59e65a75f7'),
    ('public.titan_atlas_passage_v1(jsonb)', '963d7808d678b9fc480782dec2e64412')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-31 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_adventure_days_elsewhere|titan_atlas_apply_before_passage_v1|titan_atlas_carried|titan_atlas_carry|titan_atlas_carry_line|'
      || 'titan_atlas_carry_most|titan_atlas_carry_rule|titan_atlas_open_before_passage_v1|titan_atlas_passage_v1|titan_atlas_previous|titan_atlas_view_before_passage_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-31 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop index private.atlas_events_passage_idx;

-- The functions of before, as they were.
drop function private.titan_atlas_open(uuid,date), private.titan_atlas_apply(jsonb,jsonb,jsonb), private.titan_atlas_view(uuid);
alter function private.titan_atlas_open_before_passage_v1(uuid,date) rename to titan_atlas_open;
alter function private.titan_atlas_apply_before_passage_v1(jsonb,jsonb,jsonb) rename to titan_atlas_apply;
alter function private.titan_atlas_view_before_passage_v1(uuid) rename to titan_atlas_view;
CREATE OR REPLACE FUNCTION private.titan_atlas_rebuild(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v jsonb;
  e private.atlas_events;
  v_pack jsonb;
begin
  for e in select * from private.atlas_events where user_id = p_user order by id loop
    if e.region is not null then select pack into strict v_pack from private.atlas_packs where region = split_part(e.region, '#', 1) and version = e.version; end if;
    if e.kind = 'start' then v := private.titan_atlas_new(v_pack);
    elsif e.kind = 'elan' then v := jsonb_set(v, '{elan}', to_jsonb((v ->> 'elan')::integer + e.delta));
    else v := private.titan_atlas_apply(v_pack, v, e.action) -> 'state';
    end if;
  end loop;
  return v;
end;
$function$

;
CREATE OR REPLACE FUNCTION public.titan_adventure_evidence(p_world text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
  with eligible as (
    select l.id, private.titan_session_day(l.date, l.details) as day, l.created_at,
      private.titan_session_minutes(l.sport, l.unit, l.val, l.details) as minutes,
      coalesce(
        public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'),
        public.titan_numeric_from_json(public.titan_effort_v300(l.sport, l.unit, l.val, l.details), 'effort_minutes'),
        0) as effort
    from public.adventure_progress a join public.training_logs l on l.user_id = a.user_id
    where a.user_id = (select auth.uid()) and a.world_id = p_world and a.chapter <= 9
      and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
      and l.created_at >= a.started_at and l.date <= now()
      and private.titan_session_day(l.date, l.details) >= private.titan_session_day(a.started_at, l.details)
      and l.val > 0 and l.details ->> 'serverReward' = 'true'
      and coalesce(l.details ->> 'historical', 'false') <> 'true'
      and (a.route = 'rhythm' or length(trim(coalesce(l.details ->> 'note', l.details ->> 'notes', ''))) >= 10)
  ), days as (
    select day, private.titan_day_is_active(sum(minutes)) as active, least(90, sum(effort)) as effort, (array_agg(id order by created_at, id))[1] as id
    from eligible group by day
  )
  select jsonb_build_object(
    'days', count(*) filter (where active),
    'effort', coalesce(round(sum(effort)), 0),
    'source_ids', coalesce(jsonb_agg(id order by day) filter (where active), '[]'::jsonb))
  from days;
$function$

;

drop function private.titan_atlas_carry_rule(), private.titan_atlas_carry_most(integer), private.titan_atlas_carry(jsonb,jsonb,jsonb,integer),
  private.titan_atlas_previous(uuid,boolean), private.titan_atlas_carried(uuid), private.titan_atlas_carry_line(uuid,jsonb,integer),
  private.titan_adventure_days_elsewhere(text), public.titan_atlas_passage_v1(jsonb);

delete from supabase_migrations.schema_migrations where version in ('20270105250100');
notify pgrst, 'reload schema';
commit;
