-- F4: « Est-ce que tout tient ? ». Five lines for an administrator only, with counts and no account; and the hourly summary, which tells the two first thresholds
-- of the database for two days and the last one as long as it lasts. Synthetic accounts, full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%' escape '\', 'disposable database required'; end $$;
create temp table people as select n, gen_random_uuid() as id from generate_series(1, 5) n;
grant select on people to authenticated, anon;
insert into auth.users (id, raw_user_meta_data, created_at, email_confirmed_at) select id, '{}', now() - interval '60 days', now() - interval '60 days' from people;
insert into public.profiles (id, username) select id, 'Fictif ' || n from people on conflict (id) do nothing;
update public.profiles set is_admin = true, role = 'admin' where id = (select id from people where n = 1);
delete from private.titan_health_hourly;
delete from private.titan_play_notification_inbox; delete from private.titan_apple_notification_inbox;
delete from private.titan_entitlements where source in ('google_play', 'app_store');

create function pg_temp.as_user(p_role text, p_n integer) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from people where n = p_n), 'role', p_role)::text, true); end $$;
create function pg_temp.line(p_key text) returns jsonb language sql as $$ select l from jsonb_array_elements(public.titan_admin_capacity_v1() -> 'lines') l where l ->> 'key' = p_key $$;
-- The database is made « full » by lowering the room allowed, never by filling it.
-- Always the middle of a percent: PostgreSQL may take or give back a few pages between this line and the measure (autovacuum). For the same reason, two
-- measures of the size are compared within half a percent, never to the byte.
create function pg_temp.full_at(p_percent numeric) returns void language sql as $$ update private.titan_capacity set database_limit = floor(pg_database_size(current_database()) * 100.0 / p_percent) $$;

-- Closed: a visitor, a player.
set local role anon;
do $$ begin
  begin perform public.titan_admin_capacity_v1(); assert false, 'a visitor reads the gauge'; exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select pg_temp.as_user('authenticated', 2);
do $$ begin
  begin perform public.titan_admin_capacity_v1(); assert false, 'a player reads the gauge'; exception when insufficient_privilege then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  begin perform 1 from private.titan_capacity; assert false, 'a player reads the limit'; exception when insufficient_privilege then null; end;
end $$;
select pg_temp.as_user('authenticated', 1);
do $$ declare v jsonb := public.titan_admin_capacity_v1(); begin
  assert (select array_agg(l ->> 'key' order by o) from jsonb_array_elements(v -> 'lines') with ordinality x(l, o)) = array['database', 'totals', 'risk', 'sessions', 'tasks'], 'five lines, always the same: ' || v::text;
  assert not exists (select 1 from jsonb_array_elements(v -> 'lines') l where l ->> 'state' not in ('ok', 'watch', 'act') or l ->> 'state' is null), 'each says its state';
  assert not exists (select 1 from people p where v::text like '%' || p.id::text || '%') and v::text not like '%Fictif%', 'no account in the answer';
end $$;
reset role;

do $$
declare l jsonb; me uuid := (select id from people where n = 2);
begin
  -- 1. The room.
  assert (select database_limit from private.titan_capacity) = 524288000, 'the free plan, until the owner writes another one';
  perform pg_temp.full_at(49.5); l := pg_temp.line('database');
  assert l ->> 'state' = 'ok' and (l ->> 'level')::integer = 0 and (l ->> 'percent')::integer = 49 and abs((l ->> 'bytes')::bigint - pg_database_size(current_database())) < pg_database_size(current_database()) / 200, 'under half: ' || l::text;
  perform pg_temp.full_at(50.5); l := pg_temp.line('database'); assert l ->> 'state' = 'watch' and (l ->> 'level')::integer = 50, 'half: ' || l::text;
  perform pg_temp.full_at(70.5); l := pg_temp.line('database'); assert l ->> 'state' = 'watch' and (l ->> 'level')::integer = 70, 'seventy: ' || l::text;
  perform pg_temp.full_at(85.5); l := pg_temp.line('database'); assert l ->> 'state' = 'act' and (l ->> 'level')::integer = 85, 'eighty-five: ' || l::text;
  perform pg_temp.full_at(10);

  -- 2. The totals.
  update private.titan_shared_state set last_run_at = now() - interval '20 minutes', failed = 0; delete from private.titan_shared_totals;
  insert into private.titan_shared_totals values ('faction', 'aube', current_date, 10, 3000, now(), 5), ('expedition', 'essai', current_date, 10, 250, now(), 5), ('expedition', 'ancienne', current_date - 90, 10, 9000, now() - interval '40 days', 5);
  l := pg_temp.line('totals'); assert l ->> 'state' = 'ok' and (l ->> 'groups')::integer = 2 and (l ->> 'members')::integer = 3250, 'totals: ' || l::text;
  update private.titan_shared_state set failed = 1; assert pg_temp.line('totals') ->> 'state' = 'act', 'a group fails';
  update private.titan_shared_state set failed = 0, last_run_at = now() - interval '61 minutes'; assert pg_temp.line('totals') ->> 'state' = 'act', 'no pass for an hour';
  -- The task has stopped for days: the groups are still told, their totals are the ones the players see.
  update private.titan_shared_state set last_run_at = now() - interval '3 days'; update private.titan_shared_totals set computed_at = computed_at - interval '3 days';
  l := pg_temp.line('totals'); assert l ->> 'state' = 'act' and (l ->> 'groups')::integer = 2, 'stopped: ' || l::text;
  delete from private.titan_shared_state; assert pg_temp.line('totals') ->> 'state' = 'act', 'never a silence';
  insert into private.titan_shared_state (last_run_at) values (now());

  -- 3. The analysis.
  update private.titan_risk_state set last_run_at = null, since = now() - interval '2 hours'; l := pg_temp.line('risk'); assert l ->> 'state' = 'ok' and l -> 'lastRunAt' = 'null'::jsonb, 'installed today, the first pass is for tonight: ' || l::text;
  update private.titan_risk_state set since = now() - interval '27 hours'; assert pg_temp.line('risk') ->> 'state' = 'act', 'the first night went by without a pass';
  update private.titan_risk_state set last_run_at = now() - interval '9 hours', waiting = 0; assert pg_temp.line('risk') ->> 'state' = 'ok', 'everybody was looked at';
  update private.titan_risk_state set waiting = 1200; l := pg_temp.line('risk'); assert l ->> 'state' = 'watch' and (l ->> 'waiting')::integer = 1200, 'how many are left: ' || l::text;
  update private.titan_risk_state set waiting = 0, failed = 2; l := pg_temp.line('risk'); assert l ->> 'state' = 'watch' and (l ->> 'failed')::integer = 2, 'an account could not be read: ' || l::text;
  update private.titan_risk_state set last_run_at = now() - interval '27 hours'; assert pg_temp.line('risk') ->> 'state' = 'act', 'no pass last night';

  -- 4. The sessions. Under a thousand, no average is invented.
  perform set_config('titan.shield_allow', 'on', true); set local session_replication_role = replica; delete from public.training_logs; set local session_replication_role = origin;
  l := pg_temp.line('sessions'); assert l ->> 'state' = 'ok' and (l ->> 'sessions')::integer = 0 and l -> 'bytesPerSession' = 'null'::jsonb and l -> 'daysLeft' = 'null'::jsonb, 'nothing to measure: ' || l::text;
  set local session_replication_role = replica;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details, created_at) select me, 'yoga', 30, 'min', 1, now() - g * interval '1 minute', '{"duration":30}', now() - g * interval '1 minute' from generate_series(1, 1500) g;
  set local session_replication_role = origin;
  update private.titan_capacity set database_limit = 500 * 1024 * 1024;
  l := pg_temp.line('sessions');
  assert (l ->> 'sessions')::integer = 1500 and (l ->> 'bytesPerSession')::integer between 100 and 20000 and (l ->> 'receiptsPercent')::integer between 0 and 100 and (l ->> 'sessionsLeft')::bigint > 0, 'measured: ' || l::text;
  assert (l ->> 'daysLeft')::bigint = least(99999, (l ->> 'sessionsLeft')::bigint * 30 / 1500), 'at the pace of the last thirty days: ' || l::text;
  update private.titan_capacity set database_limit = pg_database_size(current_database()) + (l ->> 'bytesPerSession')::bigint * 1000;
  assert pg_temp.line('sessions') ->> 'state' = 'act', 'less than a month';

  -- 5. The tasks.
  assert pg_temp.line('tasks') = '{"key":"tasks","state":"act"}'::jsonb, 'no summary is not a good summary';
  insert into private.titan_health_hourly (hour, signups, confirmations, sessions, jobs_failed, problems, computed_at) values (date_trunc('hour', now()), 0, 0, 0, 0, '{}', now());
  assert pg_temp.line('tasks') ->> 'state' = 'ok', 'normal';
  update private.titan_health_hourly set problems = '{sessions_stopped}'; assert pg_temp.line('tasks') ->> 'state' = 'watch', 'a problem of another kind';
  update private.titan_health_hourly set problems = '{capacity,totals_late}'; assert pg_temp.line('tasks') ->> 'state' = 'ok', 'the room and the totals are not told twice';
  update private.titan_health_hourly set problems = '{jobs_failed}'; assert pg_temp.line('tasks') ->> 'state' = 'act', 'a task failed since yesterday';
  update private.titan_health_hourly set problems = '{}', computed_at = now() - interval '4 hours'; assert pg_temp.line('tasks') ->> 'state' = 'act', 'the summary has stopped';
end $$;

-- The alert, hour after hour.
do $$
declare r private.titan_health_hourly; pub jsonb; h timestamptz := date_trunc('hour', now());
begin
  delete from private.titan_health_hourly; perform pg_temp.full_at(40.5);
  r := private.titan_health_refresh_v1(); assert r.database_percent = 40 and r.problems = '{}', 'far from full: ' || to_jsonb(r)::text;
  -- Half passed this hour; then a day later, then three days later.
  perform pg_temp.full_at(52.5);
  insert into private.titan_health_hourly (hour, signups, confirmations, sessions, database_percent, computed_at) select h - g * interval '1 hour', 0, 0, 0, 49, now() from generate_series(1, 100) g;
  r := private.titan_health_refresh_v1(); assert r.problems = array['capacity'], 'told at the threshold: ' || r.problems::text;
  update private.titan_health_hourly set database_percent = 51 where hour < h and hour >= h - interval '30 hours';
  r := private.titan_health_refresh_v1(); assert r.problems = array['capacity'], 'still told the next day';
  update private.titan_health_hourly set database_percent = 51 where hour < h and hour >= h - interval '60 hours';
  r := private.titan_health_refresh_v1(); assert r.problems = '{}', 'then it stops: ' || r.problems::text;
  -- The next threshold is told again.
  perform pg_temp.full_at(71.5); r := private.titan_health_refresh_v1(); assert r.problems = array['capacity'], 'seventy';
  update private.titan_health_hourly set database_percent = 71 where hour < h; r := private.titan_health_refresh_v1(); assert r.problems = '{}', 'seventy for days: silent';
  perform pg_temp.full_at(86.5); update private.titan_health_hourly set database_percent = 86 where hour < h; r := private.titan_health_refresh_v1(); assert r.problems = array['capacity'], 'the last one does not stop';
  pub := public.titan_health_v1();
  assert pub -> 'problems' = '["capacity"]'::jsonb and (pub - 'computedAt')::text !~ '86|percent' and (pub ->> 'computedAt')::timestamptz = r.computed_at and (select array_agg(k order by k) from jsonb_object_keys(pub) k) = array['computedAt', 'problems', 'state', 'version'], 'no figure in public: ' || pub::text;
  -- Already half full when this file arrives: told for two days, whatever the older lines (which did not measure it).
  perform pg_temp.full_at(60.5); update private.titan_health_hourly set database_percent = null where hour < h; r := private.titan_health_refresh_v1(); assert r.problems = array['capacity'], 'told at the start';
  delete from private.titan_health_hourly; r := private.titan_health_refresh_v1(); assert r.problems = array['capacity'], 'told on the very first line';
  perform pg_temp.full_at(40.5);

  -- The totals, only where a task exists (pg_cron, imitated here).
  update private.titan_shared_state set last_run_at = now() - interval '3 hours';
  r := private.titan_health_refresh_v1(); assert r.problems = '{}', 'no pg_cron, no task to watch';
  create schema cron; create table cron.job_run_details (jobid bigint, status text, start_time timestamptz, end_time timestamptz);
  r := private.titan_health_refresh_v1(); assert r.problems = array['totals_late'], 'three hours without a pass: ' || r.problems::text;
  perform private.titan_shared_totals_refresh_v1();
  r := private.titan_health_refresh_v1(); assert r.problems = '{}', 'the pass clears it';
end $$;
rollback;
