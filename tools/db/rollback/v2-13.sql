-- Undoes the package release-v2-13 (mission R8; migrations 20261226080100, 20261226080200). NEVER without the written approval of the owner, like a
--   migration.
-- Lost: nothing.
-- Kept: every row of the audience measurement, the ones of the first week included. The new events are refused again, and the clients never send
--   them twice.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-13/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20261226080200') then raise exception 'NOT_APPLIED: release-v2-13 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_admin_first_weeks_v1()', 'bb25e923ece13ba908c4b1daf173ec94'),
    ('private.titan_analytics_payload_valid_v300(text,text,text,text,jsonb)', '0871d0d85a7bfb7ed74cf0f26767eefd'),
    ('public.titan_admin_first_weeks_v1()', '1c9ff770adfaa39513e783c49f2a9153')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-13 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_admin_first_weeks_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-13 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION private.titan_analytics_payload_valid_v300(p_name text, p_page text, p_source text, p_referrer text, p_metadata jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
declare property text; value jsonb; pattern text; scalar text;
begin
  if p_name is null or p_name not in (
    'signup','onboarding_completed','first_session','second_session','goal_created','record_unlocked',
    'campaign_started','campaign_progress','challenge_joined','weekly_recap_viewed',
    'premium_checkout_started','premium_activated','sport_navigation_searched','sport_navigation_filtered',
    'analysis_comparison_viewed','analysis_report_viewed','analysis_report_exported',
    'analysis_view_created','analysis_view_renamed','analysis_view_deleted','analysis_view_opened','dynamic_page_opened',
    'support_opened','support_category_selected','support_submission_result',
    'share_preview_opened','share_export_succeeded','share_export_failed','share_sheet_opened'
  ) then return false; end if;
  if p_page is null or p_page not like '/%' or char_length(p_page)>80 or p_page ~ '[?#[:cntrl:]]'
    or p_referrer is not null or (p_source is not null and char_length(p_source)>40)
    or jsonb_typeof(p_metadata) is distinct from 'object'
    or p_metadata->'v' is distinct from '300'::jsonb
    or jsonb_typeof(p_metadata->'consent') is distinct from 'string'
    or p_metadata->>'consent' not in ('granted','anonymous') then return false; end if;

  -- New support counters require explicit permission and only closed aggregate dimensions.
  if p_name in ('support_opened','support_category_selected','support_submission_result') then
    if p_page not in ('/service','/social') or p_source is not null
      or p_metadata->>'consent'<>'granted' then return false; end if;
    if p_name<>'support_opened' and (jsonb_typeof(p_metadata->'category') is distinct from 'string'
      or p_metadata->>'category' not in ('bug','compte','titanplus','donnees','communaute','autre')) then return false; end if;
    if p_name='support_submission_result' and (jsonb_typeof(p_metadata->'result') is distinct from 'string'
      or p_metadata->>'result' not in ('received','rejected','uncertain','unavailable','offline')) then return false; end if;
    for property,value in select key,val from jsonb_each(p_metadata-'v'-'consent') as props(key,val) loop
      if p_name<>'support_opened' and property='category' then continue; end if;
      if p_name='support_submission_result' and property='result' then continue; end if;
      return false;
    end loop;
    return true;
  end if;

  -- « Partager » (before V2): the story-card flow carries one closed dimension, the kind of card. No sport, value, name or
  -- campaign attribution: an export or an opened share sheet is not a publication nor an install.
  if p_name in ('share_preview_opened','share_export_succeeded','share_export_failed','share_sheet_opened') then
    if p_source is not null then return false; end if;
    for property,value in select key,val from jsonb_each(p_metadata-'v'-'consent') as props(key,val) loop
      if property='kind' and jsonb_typeof(value)='string' and value#>>'{}' in ('session','achievement') then continue; end if;
      return false;
    end loop;
    return true;
  end if;

  if p_source is not null and (p_metadata->>'consent'='anonymous'
    or p_name like 'analysis_%' or p_name='dynamic_page_opened') then return false; end if;
  for property,value in select key,val from jsonb_each(p_metadata-'v'-'consent') as props(key,val) loop
    if p_name like 'analysis_%' or p_name='dynamic_page_opened' then
      if p_name in ('analysis_view_created','analysis_view_renamed','analysis_view_deleted','analysis_view_opened')
        and property='kind' and jsonb_typeof(value)='string' and value#>>'{}' in ('report','comparison')
      then continue; end if;
      return false;
    end if;
    pattern:=case property
      when 'family' then '^[a-z]{2,20}$'
      when 'sport' then '^[a-z0-9_]{2,40}$'
      when 'step' then '^[a-z0-9_-]{1,30}$'
      when 'source' then '^[a-z0-9_-]{1,30}$'
      when 'plan' then '^[a-z0-9_-]{1,30}$'
      when 'world' then '^[a-z0-9_-]{1,30}$'
      when 'chapter' then '^[0-9]{1,2}$'
      when 'kind' then '^[a-z_]{1,20}$'
      when 'count' then '^[0-9]{1,4}$'
      else null end;
    -- JSON numeric 12 and 12.0 represent the same integer; normalize scale without rounding fractions.
    scalar:=case when jsonb_typeof(value)='number' then trim_scale((value#>>'{}')::numeric)::text
      else value#>>'{}' end;
    if pattern is null or jsonb_typeof(value) not in ('string','number')
      or (property in ('family','sport','kind') and jsonb_typeof(value)<>'string')
      or (property in ('chapter','count') and jsonb_typeof(value)<>'number')
      or scalar collate "C" !~ pattern then return false; end if;
  end loop;
  return true;
end
$function$;

drop function private.titan_admin_first_weeks_v1(), public.titan_admin_first_weeks_v1();

delete from supabase_migrations.schema_migrations where version in ('20261226080100', '20261226080200');
notify pgrst, 'reload schema';
commit;
