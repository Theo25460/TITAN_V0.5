-- Mission R8 (26 December 2026): two product events join the collector contract.
--   * progress_opened replaces weekly_recap_viewed, which was sent at every load of « Progrès » and told nothing. The client sends it once
--     a day and by account (js/app/analytics.js), without any property;
--   * guest_first_session is the first session of a visitor without account, until now mixed with the first sessions of the accounts.
-- Additive: every earlier name and rule is kept, weekly_recap_viewed included (its rows stay valid history). No row is read or changed, no
-- right is widened: same signature, same grants as 20261130105100.
-- The applications work with and without it: until it runs, the two names are refused and the client drops them silently.
--
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-13.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).
create or replace function private.titan_analytics_payload_valid_v300(
  p_name text, p_page text, p_source text, p_referrer text, p_metadata jsonb
) returns boolean
language plpgsql immutable security invoker
set search_path = pg_catalog
as $function$
declare property text; value jsonb; pattern text; scalar text;
begin
  if p_name is null or p_name not in (
    'signup','onboarding_completed','first_session','second_session','goal_created','record_unlocked',
    'campaign_started','campaign_progress','challenge_joined','weekly_recap_viewed',
    'premium_checkout_started','premium_activated','sport_navigation_searched','sport_navigation_filtered',
    'analysis_comparison_viewed','analysis_report_viewed','analysis_report_exported',
    'analysis_view_created','analysis_view_renamed','analysis_view_deleted','analysis_view_opened','dynamic_page_opened',
    'support_opened','support_category_selected','support_submission_result',
    'share_preview_opened','share_export_succeeded','share_export_failed','share_sheet_opened',
    'progress_opened','guest_first_session'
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

  -- R8: an opening of « Progrès » (once a day, counted by the client) says nothing more; the first session of a visitor without account
  -- carries its family of sport at most. No campaign attribution.
  if p_name in ('progress_opened','guest_first_session') then
    if p_source is not null then return false; end if;
    for property,value in select key,val from jsonb_each(p_metadata-'v'-'consent') as props(key,val) loop
      if p_name='guest_first_session' and property='family' and jsonb_typeof(value)='string'
        and (value#>>'{}') collate "C" ~ '^[a-z]{2,20}$' then continue; end if;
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
revoke all on function private.titan_analytics_payload_valid_v300(text,text,text,text,jsonb) from public;
grant execute on function private.titan_analytics_payload_valid_v300(text,text,text,text,jsonb) to anon, authenticated;
