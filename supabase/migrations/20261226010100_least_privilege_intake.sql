-- Mission R1 (25 December 2026) — least privilege on the intake tables.
--
-- The API roles keep only what an application still uses:
--   1. public.bug_reports and public.contact_messages: no client role inserts any more. Help goes through the « assistance » function
--      (public.titan_support_accept_v300, service role). Reading and sorting the old rows from the administration screen is unchanged,
--      and the bounds of 20261114170000 (bug_reports_intake_bounds_v131) stay as a second line.
--   2. public.titan_moderation_reports: no direct insert. Reports are written by public.titan_report_chat_message (SECURITY DEFINER),
--      which checks the message and the caller.
--   3. public.titan_submit_combat_victory: retired. Its last caller left the web application on 5 October 2026; the native Android
--      application (first commit 21 October 2026) never had one, and the older Android application displays the current web site.
--      The function stays for the service role and for its history.
--   4. public.analytics_events: every statement that adds rows is refused (INTAKE_FULL, HTTP 429) once the table, its indexes and its
--      TOAST take more than 50 MB. The audience measurement then pauses; nothing else does. The client treats a refusal as « not
--      sent » and never retries (js/app/analytics.js).
--
-- The applications work with and without this migration. Idempotent, no row is read, changed or deleted, no right is widened.
-- The caller owns the transaction: never BEGIN/COMMIT here. The trigger is created under a 5 s lock_timeout: on contention the
-- statement fails, nothing is changed and the file can be replayed.
--
-- Reopening the measurement after INTAKE_FULL: delete the rows that caused it, then « vacuum full public.analytics_events; » (a
-- plain DELETE does not shrink the file, so the size stays above the ceiling).
--
-- Rollback:
--   drop trigger if exists titan_intake_size_guard on public.analytics_events;
--   drop function if exists private.titan_intake_size_guard_v1();
--   grant insert on public.bug_reports, public.contact_messages to anon, authenticated;
--   grant insert on public.titan_moderation_reports to authenticated;
--   grant execute on function public.titan_submit_combat_victory(text, text, text, text, integer, numeric, integer, jsonb) to authenticated;
--   notify pgrst, 'reload schema';

-- 1 and 2. Tables nobody writes directly any more.
revoke insert on public.bug_reports, public.contact_messages from public, anon, authenticated;
revoke insert on public.titan_moderation_reports from public, anon, authenticated;

-- 3. Retired combat.
revoke execute on function public.titan_submit_combat_victory(text, text, text, text, integer, numeric, integer, jsonb) from public, anon, authenticated;

-- 4. The ceiling, in bytes, is the trigger's argument. SECURITY INVOKER: reading a table's size needs no privilege.
create or replace function private.titan_intake_size_guard_v1()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if pg_catalog.pg_total_relation_size(tg_relid) > tg_argv[0]::bigint then
    raise exception 'INTAKE_FULL' using errcode = 'PT429';
  end if;
  return null;
end;
$function$;
revoke all on function private.titan_intake_size_guard_v1() from public, anon, authenticated;

do $$
declare v_lock_timeout text := current_setting('lock_timeout');
begin
  perform set_config('lock_timeout', '5s', true);
  drop trigger if exists titan_intake_size_guard on public.analytics_events;
  create trigger titan_intake_size_guard before insert on public.analytics_events
    for each statement execute function private.titan_intake_size_guard_v1('52428800');
  perform set_config('lock_timeout', v_lock_timeout, true);
end $$;

notify pgrst, 'reload schema';
