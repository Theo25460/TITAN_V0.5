-- Reports: kept twelve months after the decision, and emptied with the account they speak of. PREPARED, NOT APPLIED: owner's approval required.
--
-- Three queues keep a text about a person: private.titan_content_reports (a player or a content), private.titan_guild_message_reports and
-- private.titan_club_reports. They follow from now on what the privacy page says of every report:
--   1. a decided report is deleted twelve months after the decision, by the daily purge. A report nobody has decided is never deleted by age;
--   2. an erased account leaves no id, no name, no copied text, no explanation and no note in them, whether the person was reported or reported
--      somebody. One thing waits: a text of somebody else, reported by the person who leaves and not judged yet, stays readable for the team;
--   3. a report still open when its author leaves can be decided as before. The reports about one person stay together, apart from the others.
-- The reports of a coach message hold no text and go with the message: nothing to add there.
--
-- What changes in existing rows: the same emptying, once, for the reports whose author or reporter had already left. No other row is read or changed.
-- The applications work with and without this file. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-30.sql. What was emptied does not come back.

insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('content_reports',       'private.titan_content_reports',       'coalesce(handled_at, created_at)', interval '12 months', 'status <> ''open''', 'signalements traités d''un joueur ou d''un contenu'),
  ('guild_message_reports', 'private.titan_guild_message_reports', 'coalesce(handled_at, created_at)', interval '12 months', 'status <> ''open''', 'signalements traités d''un message de guilde'),
  ('club_reports',          'private.titan_club_reports',          'coalesce(handled_at, created_at)', interval '12 months', 'status <> ''open''', 'signalements traités d''un club ou d''une annonce')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep,
      extra_where = excluded.extra_where, purpose = excluded.purpose;

-- One open report per person and target. A report whose target has left has no target to compare any more: it is out of the rule.
do $$
declare previous_lock_timeout text := current_setting('lock_timeout');
begin
  perform set_config('lock_timeout', '5s', true);
  drop index if exists private.titan_content_reports_open_uniq;
  create unique index titan_content_reports_open_uniq on private.titan_content_reports (reporter_id, target_key)
    where status = 'open' and reporter_id is not null and (target_id is not null or target_user is not null);
  perform set_config('lock_timeout', previous_lock_timeout, true);
end $$;

-- Body of 20261020030000 unchanged, but for the last step.
create or replace function private.titan_scrub_before_account_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  -- The reports about the name of one person stay together once their id is gone: a number drawn at random takes its place.
  v_group uuid := gen_random_uuid();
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
  -- The reports of a player or a content, of a guild message and of a club (20270105240100). The words of the person who leaves go with them, and so do
  -- the words written about them. A text not judged yet, written by somebody else, stays until the decision. The ids go here, not by the keys: when
  -- several accounts are erased in one statement, a row emptied twice may not name an account already gone.
  begin
    update private.titan_content_reports r
       set target_user = nullif(r.target_user, old.id), reporter_id = nullif(r.reporter_id, old.id), handled_by = nullif(r.handled_by, old.id),
           target_id = case when r.kind = 'profile' and r.target_user = old.id then v_group else r.target_id end,
           snapshot = case when r.target_user = old.id or (r.reporter_id = old.id and r.status <> 'open') then null else r.snapshot end,
           details = case when old.id in (r.target_user, r.reporter_id) then null else r.details end,
           note = case when old.id in (r.target_user, r.reporter_id) then null else r.note end
     where r.target_user = old.id or r.reporter_id = old.id or r.handled_by = old.id;
    update private.titan_guild_message_reports r
       set sender_id = nullif(r.sender_id, old.id), reporter_id = nullif(r.reporter_id, old.id), handled_by = nullif(r.handled_by, old.id),
           content = case when r.sender_id = old.id or (r.reporter_id = old.id and r.status <> 'open') then null else r.content end,
           sender_name = case when r.sender_id = old.id or (r.reporter_id = old.id and r.status <> 'open') then null else r.sender_name end,
           details = case when old.id in (r.sender_id, r.reporter_id) then null else r.details end,
           note = case when old.id in (r.sender_id, r.reporter_id) then null else r.note end
     where r.sender_id = old.id or r.reporter_id = old.id or r.handled_by = old.id;
    update private.titan_club_reports r
       set reporter_id = nullif(r.reporter_id, old.id), handled_by = nullif(r.handled_by, old.id),
           details = case when r.reporter_id = old.id then null else r.details end, note = case when r.reporter_id = old.id then null else r.note end
     where r.reporter_id = old.id or r.handled_by = old.id;
  exception when others then raise warning 'account scrub (reports) skipped: %', sqlerrm; end;
  return old;
end;
$function$;
revoke all on function private.titan_scrub_before_account_delete() from public, anon, authenticated;

-- The accounts erased before this file. A group may have no owner at all: its open report has lost nobody, and the team still has to read it.
update private.titan_content_reports r
   set snapshot = case when r.status <> 'open' or (r.target_user is null and r.kind <> 'guild') then null else r.snapshot end, details = null, note = null,
       target_id = case when r.kind = 'profile' and r.target_user is null then coalesce(r.target_id, gen_random_uuid()) else r.target_id end
 where r.reporter_id is null or (r.target_user is null and (r.kind <> 'guild' or r.status <> 'open'));
update private.titan_guild_message_reports r
   set content = case when r.sender_id is null or r.status <> 'open' then null else r.content end,
       sender_name = case when r.sender_id is null or r.status <> 'open' then null else r.sender_name end, details = null, note = null
 where r.sender_id is null or r.reporter_id is null;
update private.titan_club_reports r set details = null, note = null where r.reporter_id is null;

notify pgrst, 'reload schema';
