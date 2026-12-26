-- Mission F4 (26 December 2026) — the nightly analysis starts again where it stopped. NOT APPLIED: owner's approval required.
--
-- Before: private.titan_run_risk_analysis looked once a night at the 200 accounts that had trained last. Beyond 200 active accounts, the others
-- were never looked at, and nothing said so.
-- Now:
--   private.titan_risk_queue    the accounts with a session recorded since their last analysis, the oldest first. Two dates, no result.
--   private.titan_risk_state    one line: until when the sessions were seen, what the last pass did, how many accounts still wait
--   private.titan_run_risk_analysis(hours, accounts)   same name, same signals, never twice the same one. It puts the new sessions in the queue,
--       then takes the accounts from its head. « waiting » in the answer: how many are left. An account whose analysis fails goes to the end,
--       three times at most. With hours above 0 (a call by hand), the accounts already seen that trained within these hours come next.
--   task titan_run_risk_analysis   eighteen short passes a night (every ten minutes from 3:05 to 5:55 UTC, 300 accounts each) instead of one:
--       up to 5,400 accounts, and a pass with nothing to do reads only the last ten minutes.
--   index training_logs_created_idx on the date of recording: the passes and the hourly summary read the new sessions, not the whole table.
--       training_logs_user_date_idx leaves: training_history_page starts with the same two columns. The table takes less room than before.
-- It still changes no account, no session and no reward (20261019220000).
--
-- The applications do not change. Requires 20261019220000 and 20261226040100. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/ten-thousand/rollback.sql (it holds the previous function word for word, and is replayed by the tests).

create table if not exists private.titan_risk_queue (
  user_id uuid primary key references auth.users(id) on delete cascade,
  waiting_since timestamptz not null,
  failures smallint not null default 0
);
create index if not exists titan_risk_queue_since_idx on private.titan_risk_queue (waiting_since);
create table if not exists private.titan_risk_state (
  one boolean primary key default true check (one),
  seen_until timestamptz,              -- sessions recorded until then are in the queue or already analysed
  last_run_at timestamptz,
  accounts integer not null default 0,
  signals integer not null default 0,
  failed integer not null default 0,
  waiting integer not null default 0
);
insert into private.titan_risk_state (one) values (true) on conflict do nothing;
alter table private.titan_risk_queue enable row level security;
alter table private.titan_risk_state enable row level security;
revoke all on table private.titan_risk_queue, private.titan_risk_state from public, anon, authenticated, service_role;

create index if not exists training_logs_created_idx on public.training_logs (created_at);
drop index if exists public.training_logs_user_date_idx;

create or replace function private.titan_run_risk_analysis(p_hours integer default 24, p_max_accounts integer default 200)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_hours integer := greatest(0, least(coalesce(p_hours, 24), 168));
  v_max integer := greatest(1, least(coalesce(p_max_accounts, 200), 1000));
  -- A session being recorded at this instant is not visible yet: it belongs to the next pass.
  v_until timestamptz := now() - interval '2 minutes';
  v_user uuid;
  v_session jsonb;
  v_accounts integer := 0;
  v_signals integer := 0;
  v_failed integer := 0;
  v_waiting integer;
begin
  -- Two overlapping runs (a manual call during the nightly job) must not both insert the same signal.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_run_risk_analysis', 0));
  insert into private.titan_risk_state (one) values (true) on conflict do nothing;
  -- The very first pass goes back fifty hours, as every night did before.
  insert into private.titan_risk_queue (user_id, waiting_since)
    select l.user_id, min(l.created_at) from public.training_logs l
     where l.created_at > (select coalesce(s.seen_until, now() - interval '50 hours') from private.titan_risk_state s) and l.created_at <= v_until
       and l.archived_at is null and l.user_id is not null
     group by l.user_id
    on conflict (user_id) do nothing;
  update private.titan_risk_state set seen_until = greatest(seen_until, v_until);
  for v_user in
    select x.user_id from (
      select q.user_id, 1 as turn, q.waiting_since as since, null::timestamptz as last_at from private.titan_risk_queue q
      union all
      select l.user_id, 2, null, max(l.created_at) from public.training_logs l
       where v_hours > 0 and l.created_at > now() - make_interval(hours => v_hours) and l.archived_at is null and l.user_id is not null
         and not exists (select 1 from private.titan_risk_queue q where q.user_id = l.user_id)
       group by l.user_id) x
    order by x.turn, x.since, x.last_at desc, x.user_id
    limit v_max
  loop
    v_accounts := v_accounts + 1;
    begin
      for v_session in
        select s from jsonb_array_elements(private.titan_session_risk(v_user, 100)) s
        where s ->> 'state' in ('review', 'critical')
      loop
        if not exists (
          select 1 from public.titan_suspicious_actions a
          where a.user_id = v_user and a.action_type = 'session_risk.review'
            and a.payload ->> 'session' = v_session ->> 'id' and a.payload ->> 'state' = v_session ->> 'state'
        ) then
          perform public.titan_log_suspicious_action(v_user, 'session_risk.review',
            case when v_session ->> 'state' = 'critical' then 'critical' else 'high' end,
            'SESSION_RISK_' || upper(v_session ->> 'state'),
            jsonb_build_object('session', v_session ->> 'id', 'score', (v_session ->> 'score')::integer,
              'state', v_session ->> 'state', 'signals', v_session -> 'signals', 'source', 'periodic_analysis'));
          v_signals := v_signals + 1;
        end if;
      end loop;
      delete from private.titan_risk_queue where user_id = v_user;
    exception when others then
      -- One account that cannot be analysed must not stop the others, nor roll back their signals.
      v_failed := v_failed + 1;
      raise warning 'titan_run_risk_analysis: account skipped (%): %', v_user, sqlerrm;
      update private.titan_risk_queue set failures = failures + 1, waiting_since = now() where user_id = v_user;
      delete from private.titan_risk_queue where user_id = v_user and failures >= 3;
    end;
  end loop;
  select count(*)::integer into v_waiting from private.titan_risk_queue;
  update private.titan_risk_state set last_run_at = now(), accounts = v_accounts, signals = v_signals, failed = v_failed, waiting = v_waiting;
  return jsonb_build_object('accounts', v_accounts, 'signals', v_signals, 'failed', v_failed, 'hours', v_hours, 'waiting', v_waiting);
end;
$function$;
revoke all on function private.titan_run_risk_analysis(integer, integer) from public, anon, authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'titan_run_risk_analysis') then perform cron.unschedule('titan_run_risk_analysis'); end if;
    perform cron.schedule('titan_run_risk_analysis', '5-55/10 3-5 * * *', 'select private.titan_run_risk_analysis(0, 300);');
  end if;
exception when others then
  raise notice 'titan_run_risk_analysis not scheduled: %', sqlerrm;
end $$;
