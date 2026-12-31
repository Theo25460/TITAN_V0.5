-- Undoes the package release-v2-18 (mission F1; migration 20270105120100). NEVER without the written approval of the owner, like a migration.
-- Lost: the count of waiting purchases in the hourly figures.
-- Kept: every purchase and every other figure. No alert says any more that a purchase waits.
-- Undo first: v2-45, v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-34, v2-27, v2-23. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-18/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105120100') then raise exception 'NOT_APPLIED: release-v2-18 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_health_refresh_v1()', 'f4d5e781814d56a06dec1abf38717973')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-18 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(purchases_waiting)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-18 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION private.titan_health_refresh_v1()
 RETURNS private.titan_health_hourly
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

alter table private.titan_health_hourly drop column purchases_waiting;

delete from supabase_migrations.schema_migrations where version in ('20270105120100');
notify pgrst, 'reload schema';
commit;
