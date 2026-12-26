-- R6 (26/12/2026) — hourly health summary. PREPARED, NOT APPLIED: production needs the owner's written consent.
-- Nothing tells today that sign-up is impossible, that the confirmation e-mails no longer leave, that sessions no longer arrive or that
-- a scheduled task fails: the owner learns it from a user (audit 05, F3). Every hour this file counts, without any personal data:
-- sign-ups, e-mail confirmations, sessions received and scheduled tasks in error, with the time of the computation.
--
--   private.titan_health_hourly        one line an hour, 90 days. Figures: for the owner only, in the SQL editor
--                                      (select * from private.titan_health_hourly order by hour desc limit 48).
--   private.titan_health_refresh_v1()  computes the current line (pg_cron, minute 11).
--   public.titan_health_v1()           what the probe and an outside watch read: « ok » or « alert », the codes, the time. No figure:
--                                      the probe's log is public.
--
-- Codes, set so that a quiet day is not an alarm:
--   confirmations_stopped  at least three people signed up by e-mail between 24 h and 1 h ago and nobody confirmed for 24 h
--   sessions_stopped       no session received for 24 h, while the seven days before brought five a day or more
--   jobs_failed            a scheduled task failed during the last 24 h
--   summary_stale          (at reading time) no computation for three hours: the scheduled tasks themselves have stopped
-- Reads the existing tables and changes none of them. The caller owns the transaction: never BEGIN/COMMIT here. Idempotent.
-- Rollback: select cron.unschedule('titan_health_refresh'); drop function public.titan_health_v1(), private.titan_health_refresh_v1();
-- drop table private.titan_health_hourly.

create table if not exists private.titan_health_hourly (
  hour timestamptz primary key,
  signups integer not null,
  confirmations integer not null,
  sessions integer not null,
  jobs_failed integer,                      -- null where pg_cron is absent: unknown is not zero
  problems text[] not null default '{}',
  computed_at timestamptz not null
);
alter table private.titan_health_hourly enable row level security;
revoke all on table private.titan_health_hourly from public, anon, authenticated, service_role;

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
  v_waiting integer; v_confirmed_day integer; v_sessions_day integer; v_sessions_week integer; v_failed_day integer;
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

  insert into private.titan_health_hourly select (v_line).*
    on conflict (hour) do update set signups = excluded.signups, confirmations = excluded.confirmations, sessions = excluded.sessions,
      jobs_failed = excluded.jobs_failed, problems = excluded.problems, computed_at = excluded.computed_at;
  delete from private.titan_health_hourly where hour < v_now - interval '90 days';
  -- The error reports of the application (20261226060300) have the same life, announced in the privacy policy.
  if to_regclass('private.titan_app_errors') is not null then
    execute 'delete from private.titan_app_errors where day < current_date - 90';
  end if;
  return v_line;
end;
$function$;
revoke all on function private.titan_health_refresh_v1() from public, anon, authenticated, service_role;

create or replace function public.titan_health_v1()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  with last as (select h.computed_at, h.problems from private.titan_health_hourly h order by h.hour desc limit 1),
  seen as (select (select l.computed_at from last l) as computed_at,
      coalesce((select l.problems from last l), '{}'::text[])
        || case when coalesce((select l.computed_at from last l) < pg_catalog.now() - interval '3 hours', true) then array['summary_stale'] else '{}'::text[] end as problems)
  select pg_catalog.jsonb_build_object('version', 1, 'state', case when problems = '{}' then 'ok' else 'alert' end,
    'problems', pg_catalog.to_jsonb(problems), 'computedAt', computed_at) from seen
$function$;
revoke all on function public.titan_health_v1() from public;
grant execute on function public.titan_health_v1() to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'titan_health_refresh') then
      perform cron.schedule('titan_health_refresh', '11 * * * *', 'select private.titan_health_refresh_v1();');
    end if;
  end if;
exception when others then
  raise notice 'titan_health_refresh not scheduled: %', sqlerrm;
end $$;
-- A first line at once, so that the state is known before the next minute 11.
select private.titan_health_refresh_v1();
