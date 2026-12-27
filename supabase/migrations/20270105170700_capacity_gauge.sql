-- Mission F4 (26 December 2026) — « Est-ce que tout tient ? »: five lines for the owner, and an alert before the database is full.
-- NOT APPLIED: owner's approval required.
--
-- Nothing said how full the database was, whether the shared totals were fresh, or how many accounts the nightly analysis had left aside.
--   private.titan_capacity                 one line: the size of the database that the plan allows (500 MB on the free plan of Supabase). After a change
--                                          of plan, the owner writes the new one: update private.titan_capacity set database_limit = 8::bigint * 1024 ^ 3;
--   public.titan_admin_capacity_v1()       administrators only (private.titan_admin_assert(), like the other administration functions). Five lines:
--       database   size, limit, percentage, threshold passed (50, 70 or 85)
--       totals     last pass, large groups and members counted, groups that failed
--       risk       accounts that still wait for the analysis, accounts it could not read, last pass
--       sessions   room of a session and share of its receipt, how many sessions still fit, how many days that makes at the pace of the last 30 days
--       tasks      scheduled tasks that failed, problems of the last hourly summary
--     Each line has its state: ok, watch, act. Only counts and sizes: no account, no name.
--   private.titan_health_hourly.database_percent, private.titan_health_refresh_v1()
--                                          the hourly summary of R6 and F1, which also watches the room and the totals. New codes « capacity » and
--                                          « totals_late », read by the probe through public.titan_health_v1() (unchanged). No figure is public.
--
-- Changes no existing row. The administration screen works without this file and says that the figures are not there yet. Idempotent.
-- Requires 20270105120100, 20270105170200, 20270105170500. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-23.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

create table if not exists private.titan_capacity (
  one boolean primary key default true check (one),
  database_limit bigint not null default 500 * 1024 * 1024 check (database_limit >= 1024 * 1024)
);
insert into private.titan_capacity (one) values (true) on conflict do nothing;
alter table private.titan_capacity enable row level security;
revoke all on table private.titan_capacity from public, anon, authenticated, service_role;

alter table private.titan_health_hourly add column if not exists database_percent integer;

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
  v_level smallint; v_since timestamptz;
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

  -- The room of the database (F4): a first and a second threshold are told for two days after they are passed, the last one as long as it lasts.
  -- One code for the three: the public answer does not say how full the database is.
  select floor(100.0 * pg_catalog.pg_database_size(pg_catalog.current_database()) / c.database_limit)::integer into v_line.database_percent from private.titan_capacity c;
  v_level := case when v_line.database_percent >= 85 then 85 when v_line.database_percent >= 70 then 70 when v_line.database_percent >= 50 then 50 end;
  if v_level is not null then
    select coalesce(min(h.hour), v_line.hour) into v_since from private.titan_health_hourly h
     where h.hour < v_line.hour and h.hour > coalesce((select max(b.hour) from private.titan_health_hourly b where b.hour < v_line.hour and coalesce(b.database_percent, 0) < v_level), '-infinity');
    if v_level = 85 or v_since > v_now - interval '2 days' then v_line.problems := v_line.problems || 'capacity'::text; end if;
  end if;
  -- The shared totals are recomputed every 15 minutes: an hour without a pass, or a group that fails, is told. Without pg_cron, there is no task to watch.
  if to_regclass('cron.job_run_details') is not null
     and exists (select 1 from private.titan_shared_state s where s.failed > 0 or coalesce(s.last_run_at < v_now - interval '1 hour', true)) then
    v_line.problems := v_line.problems || 'totals_late'::text;
  end if;

  insert into private.titan_health_hourly select (v_line).*
    on conflict (hour) do update set signups = excluded.signups, confirmations = excluded.confirmations, sessions = excluded.sessions,
      jobs_failed = excluded.jobs_failed, purchases_waiting = excluded.purchases_waiting, database_percent = excluded.database_percent, problems = excluded.problems, computed_at = excluded.computed_at;
  delete from private.titan_health_hourly where hour < v_now - interval '90 days';
  -- The error reports of the application (20261226060300) have the same life, announced in the privacy policy.
  if to_regclass('private.titan_app_errors') is not null then
    execute 'delete from private.titan_app_errors where day < current_date - 90';
  end if;
  return v_line;
end;
$function$;
revoke all on function private.titan_health_refresh_v1() from public, anon, authenticated, service_role;

create or replace function private.titan_admin_capacity_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set statement_timeout = '5s'
as $function$
declare
  v_size bigint := pg_catalog.pg_database_size(pg_catalog.current_database());
  v_limit bigint; v_percent integer; v_level integer; v_database jsonb;
  v_totals jsonb; v_risk jsonb; v_tasks jsonb;
  v_count bigint; v_month bigint; v_bytes bigint; v_receipts bigint; v_left bigint; v_days integer;
begin
  perform private.titan_admin_assert();
  select c.database_limit into v_limit from private.titan_capacity c;
  v_percent := floor(100.0 * v_size / v_limit);
  v_level := case when v_percent >= 85 then 85 when v_percent >= 70 then 70 when v_percent >= 50 then 50 else 0 end;
  v_database := jsonb_build_object('key', 'database', 'state', case when v_level = 85 then 'act' when v_level > 0 then 'watch' else 'ok' end,
    'bytes', v_size, 'limit', v_limit, 'percent', v_percent, 'level', v_level);

  select jsonb_build_object('key', 'totals', 'state', case when s.failed > 0 or coalesce(s.last_run_at < now() - interval '1 hour', true) then 'act' else 'ok' end,
      'lastRunAt', s.last_run_at, 'failed', s.failed, 'tookMs', s.took_ms,
      -- The groups of the last pass, even when it is old: these totals are the ones the players see.
      'groups', (select count(*) from private.titan_shared_totals t where t.computed_at > s.last_run_at - interval '26 hours'),
      'members', (select coalesce(sum(t.members), 0) from private.titan_shared_totals t where t.computed_at > s.last_run_at - interval '26 hours'))
    into v_totals from private.titan_shared_state s;

  select jsonb_build_object('key', 'risk', 'state', case when coalesce(r.last_run_at, r.since) < now() - interval '26 hours' then 'act' when r.waiting > 0 or r.failed > 0 then 'watch' else 'ok' end,
      'lastRunAt', r.last_run_at, 'waiting', r.waiting, 'failed', r.failed)
    into v_risk from private.titan_risk_state r;

  select count(*), count(*) filter (where l.created_at > now() - interval '30 days') into v_count, v_month from public.training_logs l;
  v_receipts := pg_catalog.pg_total_relation_size('public.training_receipts');
  -- Under a thousand sessions, the empty pages of the tables would weigh more than the sessions.
  if v_count >= 1000 then
    v_bytes := (pg_catalog.pg_total_relation_size('public.training_logs') + v_receipts) / v_count;
    v_left := greatest(0, v_limit - v_size) / v_bytes;
    if v_month > 0 then v_days := least(99999, v_left * 30 / v_month); end if;
  end if;

  select jsonb_build_object('key', 'tasks', 'state', case when h.computed_at < now() - interval '3 hours' or coalesce(h.jobs_failed, 0) > 0 or 'jobs_failed' = any (h.problems) then 'act'
        -- The room and the totals have their own line.
        when not h.problems <@ array['capacity', 'totals_late'] then 'watch' else 'ok' end, 'summaryAt', h.computed_at, 'problems', to_jsonb(h.problems))
    into v_tasks from private.titan_health_hourly h order by h.hour desc limit 1;

  return jsonb_build_object('version', 1, 'computedAt', now(), 'lines', jsonb_build_array(
    v_database,
    coalesce(v_totals, '{"key":"totals","state":"act"}'::jsonb),
    coalesce(v_risk, '{"key":"risk","state":"act"}'::jsonb),
    jsonb_build_object('key', 'sessions', 'state', case when v_days < 30 then 'act' when v_days < 180 then 'watch' else 'ok' end,
      'sessions', v_count, 'bytesPerSession', v_bytes,
      'receiptsPercent', case when v_bytes is not null then round(100.0 * v_receipts / (v_bytes * v_count)) end, 'sessionsLeft', v_left, 'daysLeft', v_days),
    coalesce(v_tasks, '{"key":"tasks","state":"act"}'::jsonb)));
end;
$function$;

create or replace function public.titan_admin_capacity_v1()
returns jsonb
language sql
stable
set search_path = ''
as $function$
  select private.titan_admin_capacity_v1();
$function$;
revoke all on function private.titan_admin_capacity_v1(), public.titan_admin_capacity_v1() from public, anon, authenticated, service_role;
grant execute on function private.titan_admin_capacity_v1(), public.titan_admin_capacity_v1() to authenticated;
notify pgrst, 'reload schema';

-- A line with the new figure at once, so that the state is known before the next hour.
select private.titan_health_refresh_v1();
