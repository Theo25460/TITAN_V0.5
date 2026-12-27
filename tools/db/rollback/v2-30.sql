-- Undoes the package release-v2-30 (migration 20270105240100). NEVER without the written approval of the owner, like a migration.
-- Lost: nothing. What the package had emptied or deleted does not come back.
-- Kept: every report, with its decision.
-- Note: from then on the reports follow the previous rules again, which do less than the privacy page says. Close « content_report_v1 » and
--   « guild_report_v1 » first, and apply the package again as soon as possible.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-30/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105240100') then raise exception 'NOT_APPLIED: release-v2-30 is not in the registry'; end if;
  for r in select v.f, v.body, md5(p.prosrc) as now from (values
    ('private.titan_scrub_before_account_delete()', 'f3040f740cd3572beee75a16413c7867')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-30 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
  end loop;
end $titan_guard$;

delete from private.titan_retention_rules where id in ('content_reports', 'guild_message_reports', 'club_reports');
-- The previous index compares the reports whose target has left too: each keeps a number of its own.
update private.titan_content_reports set target_id = gen_random_uuid() where kind = 'profile' and target_user is null and target_id is null;
drop index private.titan_content_reports_open_uniq;
create unique index titan_content_reports_open_uniq on private.titan_content_reports (reporter_id, target_key) where status = 'open' and reporter_id is not null;

-- The function of before, word for word, as PostgreSQL wrote it down just before the package.
CREATE OR REPLACE FUNCTION private.titan_scrub_before_account_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform set_config('titan.retention', 'on', true);
  -- Each step is isolated: a failure is reported but never blocks the deletion of the account; the retention rules
  -- remove what such a step leaves within their durations.
  begin
    if to_regclass('public.bug_reports') is not null then delete from public.bug_reports where user_id = old.id; end if;
    if to_regclass('public.contact_messages') is not null then delete from public.contact_messages where user_id = old.id; end if;
  exception when others then raise warning 'account scrub (support tables) skipped: %', sqlerrm; end;
  begin
    if to_regclass('public.messages') is not null then delete from public.messages where sender_id = old.id; end if;
  exception when others then raise warning 'account scrub (messages) skipped: %', sqlerrm; end;
  begin
    if to_regclass('public.titan_suspicious_actions') is not null then delete from public.titan_suspicious_actions where user_id = old.id; end if;
    if to_regclass('public.titan_billing_events') is not null then update public.titan_billing_events set payload = '{}'::jsonb where user_id = old.id and payload <> '{}'::jsonb; end if;
    if to_regclass('public.titan_admin_audit') is not null then update public.titan_admin_audit set payload = '{}'::jsonb where target_user_id = old.id and payload <> '{}'::jsonb; end if;
    if to_regclass('private.titan_moderation_decisions') is not null then update private.titan_moderation_decisions set snapshot = '{}'::jsonb where user_id = old.id and snapshot <> '{}'::jsonb; end if;
    if to_regclass('public.titan_moderation_reports') is not null then update public.titan_moderation_reports set details = null, resolution_note = null where (reporter_id = old.id or target_user_id = old.id) and (details is not null or resolution_note is not null); end if;
  exception when others then raise warning 'account scrub (payloads) skipped: %', sqlerrm; end;
  -- These two tables hold the account's id without a foreign key, so nothing detaches it on its own.
  begin
    if to_regclass('public.reports') is not null then
      update public.reports set reporter_id = null, description = null where reporter_id = old.id;
      update public.reports set reported_id = null, reported_user_id = null where reported_id = old.id or reported_user_id = old.id;
    end if;
    if to_regclass('public.admin_logs') is not null then
      update public.admin_logs set target_id = null, old_value = null, new_value = null, details = null where target_id = old.id::text;
    end if;
  exception when others then raise warning 'account scrub (legacy journals) skipped: %', sqlerrm; end;
  return old;
end;
$function$;

delete from supabase_migrations.schema_migrations where version in ('20270105240100');
notify pgrst, 'reload schema';
commit;
