-- F1 (26/12/2026) — the hourly summary watches the purchases. PREPARED, NOT APPLIED: production needs the owner's written consent.
-- The hourly tasks that catch up the purchases of Google Play and the App Store (functions/play-reconcile.mjs, apple-reconcile.mjs) could fail
-- for days without anybody knowing: a person has paid and gets nothing. The summary of R6 (20261226060100) counts sign-ups, sessions and
-- scheduled tasks, not the purchases.
--
--   private.titan_health_hourly.purchases_waiting   how many purchases or subscriptions wait for more than two hours (null: line older
--                                                   than this file). A figure: no account, no token.
--   private.titan_health_refresh_v1()               the same function, which also counts them.
--   new code purchases_waiting                      at least one waits. Read by the probe through public.titan_health_v1(), unchanged.
--
-- To see them, for the owner only, in the SQL editor (docs/URGENCE.md, line 9):
--   select received_at, attempts, outcome from private.titan_play_notification_inbox where processed_at is null order by received_at;
-- Reads the existing tables and changes none of their rows. The caller owns the transaction: never BEGIN/COMMIT here. Idempotent.
-- Rollback: re-apply private.titan_health_refresh_v1() of 20261226060100; alter table private.titan_health_hourly drop column purchases_waiting.

alter table private.titan_health_hourly add column if not exists purchases_waiting integer;

create or replace function private.titan_health_refresh_v1()
returns private.titan_health_hourly
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.now();
  v_day timestamptz := v_now - interval '24 hours';
  v_hour_ago timestamptz := v_now - interval '1 hour';
  v_line private.titan_health_hourly;
  v_waiting integer; v_late timestamptz := v_now - interval '2 hours'; v_confirmed_day integer; v_sessions_day integer; v_sessions_week integer; v_failed_day integer;
begin
  v_line.hour := date_trunc('hour', v_now);
  v_line.computed_at := v_now;
  v_line.problems := '{}';
  -- Accounts made with Google or Apple are confirmed at once: only the e-mail ones say whether the e-mails arrive.
  select count(*) filter (where u.created_at >= v_hour_ago),
         count(*) filter (where u.email_confirmed_at >= v_hour_ago and coalesce(u.raw_app_meta_data->>'provider', 'email') = 'email'),
         count(*) filter (where u.created_at >= v_day and u.created_at < v_hour_ago and coalesce(u.raw_app_meta_data->>'provider', 'email') = 'email'),
         count(*) filter (where u.email_confirmed_at >= v_day and coalesce(u.raw_app_meta_data->>'provider', 'email') = 'email')
    into v_line.signups, v_line.confirmations, v_waiting, v_confirmed_day
    from auth.users u;
  if v_waiting >= 3 and v_confirmed_day = 0 then v_line.problems := v_line.problems || 'confirmations_stopped'::text; end if;

  select count(*) filter (where l.created_at >= v_hour_ago), count(*) filter (where l.created_at >= v_day), count(*) filter (where l.created_at < v_day)
    into v_line.sessions, v_sessions_day, v_sessions_week
    from public.training_logs l where l.created_at >= v_now - interval '8 days';
  if v_sessions_day = 0 and v_sessions_week >= 35 then v_line.problems := v_line.problems || 'sessions_stopped'::text; end if;

  if to_regclass('cron.job_run_details') is not null then
    execute 'select count(*) filter (where end_time >= $1), count(*) from cron.job_run_details where status = ''failed'' and end_time >= $2'
      into v_line.jobs_failed, v_failed_day using v_hour_ago, v_day;
    if v_failed_day > 0 then v_line.problems := v_line.problems || 'jobs_failed'::text; end if;
  end if;

  -- A purchase kept and not settled two hours later, whatever the reason: Google or Apple refuse to answer, the hourly task is stopped,
  -- the billing is switched off while someone paid. Apple's Sandbox is a test shop: nobody paid there.
  select (select count(*) from private.titan_play_notification_inbox i where i.processed_at is null and i.received_at < v_late)
       + (select count(*) from private.titan_apple_notification_inbox i where i.processed_at is null and i.received_at < v_late and i.environment = 'Production')
  -- A subscription the hourly tasks had to read again for two hours and did not: same conditions as titan_play_entitlements_due_v1 and
  -- titan_apple_entitlements_due_v1, two hours later.
       + (select count(*) from private.titan_entitlements e
           where e.source in ('google_play', 'app_store') and e.last_event_at < v_late
             and ((e.is_active and (e.provider_needs_ack or coalesce(e.ends_at, e.last_event_at) < v_late + interval '1 day' or e.last_event_at < v_late - interval '3 days'))
               or (not e.is_active and e.status = any (case e.source when 'google_play' then array['pending', 'on_hold', 'paused'] else array['billing_retry'] end)
                   and e.last_event_at < v_late - interval '6 hours')))
    into v_line.purchases_waiting;
  if v_line.purchases_waiting > 0 then v_line.problems := v_line.problems || 'purchases_waiting'::text; end if;

  insert into private.titan_health_hourly select (v_line).*
    on conflict (hour) do update set signups = excluded.signups, confirmations = excluded.confirmations, sessions = excluded.sessions,
      jobs_failed = excluded.jobs_failed, purchases_waiting = excluded.purchases_waiting, problems = excluded.problems, computed_at = excluded.computed_at;
  delete from private.titan_health_hourly where hour < v_now - interval '90 days';
  -- The error reports of the application (20261226060300) have the same life, announced in the privacy policy.
  if to_regclass('private.titan_app_errors') is not null then
    execute 'delete from private.titan_app_errors where day < current_date - 90';
  end if;
  return v_line;
end;
$function$;
revoke all on function private.titan_health_refresh_v1() from public, anon, authenticated, service_role;

-- A line with the new figure at once, so that the state is known before the next minute 11.
select private.titan_health_refresh_v1();
