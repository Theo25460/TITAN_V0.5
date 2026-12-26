-- Hourly health summary (supabase/migrations/20261226060100_health_summary.sql): counts without any personal data, codes for what
-- looks broken, and a public answer that holds neither count nor account. Synthetic accounts, full rollback.
begin;
do $$
declare
  ids uuid[] := array(select gen_random_uuid() from generate_series(1, 5)); r private.titan_health_hourly; pub jsonb;
begin
  -- Nothing computed yet: the answer says so instead of « ok ».
  delete from private.titan_health_hourly;
  pub := public.titan_health_v1();
  assert pub->>'state' = 'alert' and pub->'problems' ? 'summary_stale' and pub->'computedAt' = 'null'::jsonb, 'never computed: ' || pub::text;

  -- A quiet hour is a healthy hour: few people is not a failure.
  r := private.titan_health_refresh_v1();
  assert r.problems = '{}', 'an empty base raises nothing: ' || r.problems::text;
  assert r.hour = date_trunc('hour', now()) and r.computed_at is not null and r.jobs_failed is null, 'no pg_cron here: jobs unknown, not zero';
  pub := public.titan_health_v1();
  assert pub->>'state' = 'ok' and pub->'problems' = '[]'::jsonb, 'healthy: ' || pub::text;
  assert (select array_agg(k order by k) from jsonb_object_keys(pub) k) = array['computedAt', 'problems', 'state', 'version'], 'no count in the public answer: ' || pub::text;

  -- Four e-mail sign-ups, nobody confirms: the e-mails no longer leave. A Google account is confirmed at once and proves nothing.
  insert into auth.users (id, raw_app_meta_data, created_at, email_confirmed_at)
    select ids[g], '{"provider":"email"}', now() - interval '3 hours', null from generate_series(1, 4) g;
  insert into auth.users (id, raw_app_meta_data, created_at, email_confirmed_at) values (ids[5], '{"provider":"google"}', now() - interval '20 minutes', now() - interval '20 minutes');
  r := private.titan_health_refresh_v1();
  assert r.problems = array['confirmations_stopped'], 'confirmations: ' || r.problems::text;
  assert (r.signups, r.confirmations) = (1, 0), 'the last hour: one sign-up (Google), no e-mail confirmed';
  assert public.titan_health_v1()->>'state' = 'alert', 'told';
  update auth.users set email_confirmed_at = now() - interval '10 minutes' where id = ids[1];
  r := private.titan_health_refresh_v1();
  assert r.problems = '{}' and r.confirmations = 1, 'one confirmation is enough: the e-mails leave';
  assert (select count(*) from private.titan_health_hourly) = 1, 'one line an hour, computed again in place';

  -- Sessions came every day, then none for a day.
  set local session_replication_role = replica;
  insert into public.training_logs (user_id, sport, val, xp, created_at)
    select ids[1], 'course', 5, 10, now() - make_interval(days => 1 + g % 7, hours => 2) from generate_series(1, 70) g;
  set local session_replication_role = origin;
  r := private.titan_health_refresh_v1();
  assert r.problems = array['sessions_stopped'] and r.sessions = 0, 'sessions: ' || r.problems::text;
  set local session_replication_role = replica;
  insert into public.training_logs (user_id, sport, val, xp, created_at) values (ids[1], 'course', 5, 10, now() - interval '5 minutes');
  set local session_replication_role = origin;
  r := private.titan_health_refresh_v1();
  assert r.problems = '{}' and r.sessions = 1, 'one session received: ' || r.problems::text;

  -- A scheduled task that failed during the last day (pg_cron, imitated here).
  create schema cron;
  create table cron.job_run_details (jobid bigint, status text, start_time timestamptz, end_time timestamptz);
  insert into cron.job_run_details values (1, 'succeeded', now() - interval '5 minutes', now()), (2, 'failed', now() - interval '20 hours', now() - interval '20 hours'),
    (2, 'failed', now() - interval '3 days', now() - interval '3 days');
  r := private.titan_health_refresh_v1();
  assert r.problems = array['jobs_failed'] and r.jobs_failed = 0, 'one failure in the day, none in the hour: ' || r.problems::text || ' ' || r.jobs_failed;

  -- A summary nobody computes any more is an alert by itself; old lines go.
  insert into private.titan_health_hourly (hour, computed_at, signups, confirmations, sessions, problems) values (date_trunc('hour', now()) - interval '91 days', now() - interval '91 days', 0, 0, 0, '{}');
  delete from cron.job_run_details;
  perform private.titan_health_refresh_v1();
  assert (select min(hour) from private.titan_health_hourly) > now() - interval '91 days', 'kept 90 days';
  update private.titan_health_hourly set computed_at = now() - interval '4 hours', hour = hour - interval '4 hours';
  pub := public.titan_health_v1();
  assert pub->>'state' = 'alert' and pub->'problems' = '["summary_stale"]'::jsonb, 'stale: ' || pub::text;

  -- Visitors read the state, nobody reads the figures nor starts the computation.
  assert has_function_privilege('anon', 'public.titan_health_v1()', 'execute');
  assert not has_function_privilege('authenticated', 'private.titan_health_refresh_v1()', 'execute');
  assert not has_table_privilege('anon', 'private.titan_health_hourly', 'select') and not has_table_privilege('authenticated', 'private.titan_health_hourly', 'select');
  assert not exists (select 1 from pg_attribute where attrelid = 'private.titan_health_hourly'::regclass and attnum > 0 and not attisdropped
    and atttypid in ('uuid'::regtype, 'text'::regtype)), 'no column can hold an account or a name';
end $$;
rollback;
