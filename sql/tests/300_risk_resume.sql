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
  assert not has_table_privilege('authenticated', 'private.titan_risk_queue', 'select') and not has_table_privilege('authenticated', 'private.titan_risk_state', 'select'), 'the queue is not readable by players';
  set local session_replication_role = replica;
  delete from public.training_logs; delete from private.titan_risk_queue; update private.titan_risk_state set seen_until = null, last_run_at = null, waiting = 0;
  insert into auth.users (id, raw_user_meta_data) select id, '{}' from people;
  insert into public.profiles (id, username, created_at) select id, 'Fictif ' || n, now() - interval '90 days' from people;
  -- One night of work: account 1 trained first, account 30 last. Two identical sessions each: something to signal.
  insert into public.training_logs (user_id, sport, category, val, unit, xp, date, created_at, details)
    select p.id, 'rowing', 'cardio', 30, 'min', 5, base, now() - interval '20 hours' + p.n * interval '1 minute', '{"duration":60}' from people p cross join generate_series(1, 2);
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
  -- Account 13 fails: it goes to the end of the queue, the others go on.
  assert (r ->> 'accounts')::integer = 12 and (r ->> 'failed')::integer = 1 and (r ->> 'waiting')::integer = 7 and (r ->> 'signals')::integer = 22, 'second pass: ' || r::text;
  assert (select array_agg(p.n order by p.n) from looked l join people p on p.id = l.user_id where l.at = 2) = (select array_agg(n) from generate_series(14, 24) n), 'where the first one stopped (what the failing account wrote is undone)';
  perform set_config('titan.pass', '3', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 7 and (r ->> 'waiting')::integer = 1 and (r ->> 'signals')::integer = 12, 'third pass, the failing account comes last: ' || r::text;
  perform set_config('titan.pass', '4', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 1 and (r ->> 'failed')::integer = 1 and (r ->> 'waiting')::integer = 0, 'after three failures an account no longer holds a place: ' || r::text;
  perform set_config('titan.pass', '5', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 0 and (r ->> 'waiting')::integer = 0 and not exists (select 1 from looked where at = 5), 'nothing new, nothing read again: ' || r::text;
  assert (select count(*) from public.titan_suspicious_actions a join people p on p.id = a.user_id) = 58, 'two signals for each account but the failing one';

  -- A new session puts its account back in the queue, whatever the time spent without a pass (a week here).
  me := (select id from people where n = 4);
  update private.titan_risk_state set seen_until = now() - interval '7 days';
  delete from public.training_logs where user_id <> me;
  update public.training_logs set created_at = now() - interval '6 days' where user_id = me;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details, created_at) values (me, 'yoga', 30, 'min', 5, now() - interval '6 days', '{"duration":30}', now() - interval '6 days');
  perform set_config('titan.pass', '6', true);
  r := private.titan_run_risk_analysis(0, 12);
  assert (r ->> 'accounts')::integer = 1 and (r ->> 'signals')::integer = 0, 'nights without a pass are caught up, and nothing is signalled twice: ' || r::text;

  -- A call by hand over the last hours still looks at the accounts already seen, after the ones who wait.
  perform set_config('titan.pass', '7', true);
  r := private.titan_run_risk_analysis(168, 12);
  assert (r ->> 'accounts')::integer = 1 and (select count(*) from looked where at = 7 and user_id = me) = 1, 'by hand: ' || r::text;

  -- An erased account leaves the queue.
  insert into private.titan_risk_queue (user_id, waiting_since) values (me, now());
  delete from auth.users where id = me;
  assert not exists (select 1 from private.titan_risk_queue), 'erased with the account';
  assert exists (select 1 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()), 'one pass at a time';
end $$;
rollback;
