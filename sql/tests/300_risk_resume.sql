-- F4: the nightly analysis starts again where the previous pass stopped, and says how many accounts still wait. Synthetic accounts, full rollback.
begin;
-- The cleaning of this test erases sessions of several made-up accounts: the shield must be told (docs/TITAN_SHIELD.md §6).
select set_config('titan.shield_allow', 'on', true);
create temp table people as select n, gen_random_uuid() as id from generate_series(1, 30) n;
create temp table looked (user_id uuid, at integer);
do $$
declare
  base timestamptz := (date_trunc('day', (now() - interval '3 days') at time zone 'utc') + interval '10 hours') at time zone 'utc';
begin
  assert not has_table_privilege('authenticated', 'private.titan_risk_state', 'select'), 'the state is not readable by players';
  set local session_replication_role = replica;
  delete from public.training_logs; update private.titan_risk_state set seen_until = null, last_run_at = null, waiting = 0;
  insert into auth.users (id, raw_user_meta_data) select id, '{}' from people;
  insert into public.profiles (id, username, created_at) select id, 'Fictif ' || n, now() - interval '90 days' from people;
  -- One night of work: account 1 trained first, account 30 last. Two identical sessions each: something to signal.
  insert into public.training_logs (user_id, sport, category, val, unit, xp, date, created_at, details)
    select p.id, 'rowing', 'cardio', 30, 'min', 5, base, now() - interval '20 hours' + p.n * interval '1 minute', '{"duration":60}' from people p cross join generate_series(1, 2);
  -- Their first session of the night came long before: it does not make them pass twice.
  update public.training_logs l set created_at = now() - interval '40 hours' + (select p.n from people p where p.id = l.user_id) * interval '1 second' where l.ctid in (select min(x.ctid) from public.training_logs x group by x.user_id);
  set local session_replication_role = origin;
  -- What each pass looked at, without changing the analysis itself.
  alter function private.titan_session_risk(uuid, integer) rename to titan_session_risk_real;
  create function private.titan_session_risk(p_user uuid, p_limit integer default 30) returns jsonb language plpgsql as $f$
  begin
    insert into pg_temp.looked values (p_user, current_setting('titan.pass')::integer);
    if (select n from pg_temp.people where id = p_user) = 13 then raise exception 'boom'; end if;
    return private.titan_session_risk_real(p_user, p_limit);
  end $f$;
end $$;

do $$
declare r jsonb; s private.titan_risk_state%rowtype; me uuid;
begin
  -- Three passes of twelve: the oldest first, nobody twice, and the count of those who wait.
  perform set_config('titan.pass', '1', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 12 and (r ->> 'waiting')::integer = 18 and (r ->> 'signals')::integer = 24 and (r ->> 'failed')::integer = 0, 'first pass: ' || r::text;
  assert (select array_agg(p.n order by p.n) from looked l join people p on p.id = l.user_id where l.at = 1) = (select array_agg(n) from generate_series(1, 12) n), 'the ones who have waited longest';
  select * into s from private.titan_risk_state;
  assert s.waiting = 18 and s.last_run_at = now() and s.accounts = 12, 'kept for the gauge: ' || to_jsonb(s)::text;
  perform set_config('titan.pass', '2', true);
  r := private.titan_run_risk_analysis(0, 12);
  -- Account 13 fails: it is counted, and the others go on.
  assert (r ->> 'accounts')::integer = 12 and (r ->> 'failed')::integer = 1 and (r ->> 'waiting')::integer = 6 and (r ->> 'signals')::integer = 22, 'second pass: ' || r::text;
  assert (select array_agg(p.n order by p.n) from looked l join people p on p.id = l.user_id where l.at = 2) = (select array_agg(n) from generate_series(14, 24) n), 'where the first one stopped (what the failing account wrote is undone)';
  perform set_config('titan.pass', '3', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 6 and (r ->> 'waiting')::integer = 0 and (r ->> 'signals')::integer = 12, 'third pass: ' || r::text;
  assert (select failed from private.titan_risk_state) = 1, 'the failure of the night is still said at its end';
  perform set_config('titan.pass', '4', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 0 and (r ->> 'waiting')::integer = 0 and not exists (select 1 from looked where at = 4), 'nothing new, nothing read again: ' || r::text;
  assert (select count(*) from public.titan_suspicious_actions a join people p on p.id = a.user_id) = 58, 'two signals for each account but the failing one';

  -- A new session brings its account back, whatever the time spent without a pass (a week here).
  me := (select id from people where n = 4);
  update private.titan_risk_state set seen_until = now() - interval '7 days', last_run_at = now() - interval '7 days';
  delete from public.training_logs where user_id <> me;
  update public.training_logs set created_at = now() - interval '6 days' where user_id = me;
  perform set_config('titan.pass', '5', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 1 and (r ->> 'signals')::integer = 0, 'nights without a pass are caught up, and nothing is signalled twice: ' || r::text;
  select * into s from private.titan_risk_state;
  assert s.failed = 0 and s.seen_until = now() - interval '2 minutes', 'a new night: ' || to_jsonb(s)::text;

  -- A session recorded a few seconds ago may hide another one that is not visible yet: it waits for the next pass.
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details, created_at) values (me, 'yoga', 30, 'min', 5, now() - interval '1 hour', '{"duration":30}', now() - interval '5 seconds');
  r := private.titan_run_risk_analysis(0, 12); assert (r ->> 'accounts')::integer = 0, 'not yet: ' || r::text;

  -- Accounts of the very same instant are never separated: the next pass always goes forward.
  update private.titan_risk_state set seen_until = now() - interval '1 day';
  set local session_replication_role = replica;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details, created_at) select id, 'yoga', 30, 'min', 5, now() - interval '5 hours', '{"duration":30}', now() - interval '5 hours' from people where n between 20 and 25;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details, created_at) select id, 'yoga', 30, 'min', 5, now() - interval '4 hours', '{"duration":30}', now() - interval '4 hours' from people where n = 26;
  set local session_replication_role = origin;
  r := private.titan_run_risk_analysis(0, 2); assert (r ->> 'accounts')::integer = 6 and (r ->> 'waiting')::integer = 1, 'the six of one instant: ' || r::text;
  r := private.titan_run_risk_analysis(0, 2); assert (r ->> 'accounts')::integer = 1 and (r ->> 'waiting')::integer = 0, 'then the last one: ' || r::text;

  -- A call by hand over the last hours looks again at whom it is told to, within the number given, and does not move the instant.
  update private.titan_risk_state set seen_until = now() - interval '3 days', waiting = 9; perform set_config('titan.pass', '9', true);
  r := private.titan_run_risk_analysis(24, 3);
  assert (r ->> 'accounts')::integer = 3 and not r ? 'waiting' and exists (select 1 from looked where at = 9 and user_id = me), 'by hand, the last ones first: ' || r::text;
  select * into s from private.titan_risk_state; assert s.seen_until = now() - interval '3 days' and s.waiting = 9, 'the instant has not moved';
  assert exists (select 1 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()), 'one pass at a time';
end $$;

-- Two nights. On the first one, account 13 cannot be read, the sessions of 2 are in the archives, one session of 3 is not a double yet. All three trained
-- only once: without a second look on the next night, nobody would ever look at them again.
do $$
declare r jsonb; s private.titan_risk_state%rowtype; base timestamptz := date_trunc('hour', now() - interval '3 days');
begin
  delete from public.training_logs; delete from public.titan_suspicious_actions; delete from looked;
  set local session_replication_role = replica;
  insert into public.training_logs (user_id, sport, category, val, unit, xp, date, created_at, details, archived_at)
    select p.id, 'rowing', 'cardio', 30, 'min', 5, base - case when p.n = 3 and k = 2 then interval '9 days' else interval '0' end, now() - interval '30 hours' + p.n * interval '1 minute', '{"duration":60}', case when p.n = 2 then now() end
      from people p cross join generate_series(1, 2) k where p.n in (1, 2, 3, 13);
  set local session_replication_role = origin;
  update private.titan_risk_state set seen_until = now() - interval '45 hours', last_run_at = now() - interval '24 hours', failed = 5; perform set_config('titan.pass', '21', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 3 and (r ->> 'failed')::integer = 1 and (r ->> 'signals')::integer = 2 and (r ->> 'waiting')::integer = 0, 'first night: ' || r::text;
  assert (select failed from private.titan_risk_state) = 1, 'the failures of another night are over';
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 0 and (select failed from private.titan_risk_state) = 1, 'nobody twice in the same night: ' || r::text;

  -- During the day: 2 takes its sessions back, 3 corrects a date, 13 can be read again (its number changes).
  set local session_replication_role = replica;
  update public.training_logs set archived_at = null, date = base;
  set local session_replication_role = origin;
  update people set n = 113 where n = 13;
  -- The next night, seen from here: the pass before was 21 hours ago, and had seen everything until then.
  update private.titan_risk_state set last_run_at = now() - interval '21 hours', seen_until = now() - interval '21 hours'; perform set_config('titan.pass', '22', true);
  -- One new account: it goes first, whatever the number of the others.
  set local session_replication_role = replica;
  insert into public.training_logs (user_id, sport, category, val, unit, xp, date, created_at, details) select id, 'rowing', 'cardio', 30, 'min', 5, base, now() - interval '3 hours', '{"duration":60}' from people cross join generate_series(1, 2) where n = 20;
  set local session_replication_role = origin;
  r := private.titan_run_risk_analysis(0, 3);
  assert (r ->> 'accounts')::integer = 3 and (r ->> 'waiting')::integer = 0 and (r ->> 'signals')::integer = 4, 'second night, first pass: ' || r::text;
  assert (select array_agg(p.n order by p.n) from looked l join people p on p.id = l.user_id where l.at = 22) = array[1, 2, 20], 'the new one, then the second look, the oldest first';
  r := private.titan_run_risk_analysis(0, 3);
  assert (r ->> 'accounts')::integer = 2 and (r ->> 'failed')::integer = 0 and (r ->> 'signals')::integer = 4, 'second night, second pass: ' || r::text;
  r := private.titan_run_risk_analysis(0, 3); assert (r ->> 'accounts')::integer = 0, 'then nobody: ' || r::text;
  assert (select count(*) from public.titan_suspicious_actions a join people p on p.id = a.user_id) = 10 and not exists (select 1 from public.titan_suspicious_actions a group by a.user_id having count(*) <> 2), 'two signals for each of the five, never twice the same';
end $$;
rollback;
