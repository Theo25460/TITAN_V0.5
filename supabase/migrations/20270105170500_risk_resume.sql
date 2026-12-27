-- Mission F4 (26 December 2026) — the nightly analysis starts again where it stopped. NOT APPLIED: owner's approval required.
--
-- Before: private.titan_run_risk_analysis looked once a night at the 200 accounts that had trained last. Beyond 200 active accounts, the others
-- were never looked at, and nothing said so.
-- Now:
--   private.titan_risk_state    one line: the instant until which everybody was looked at, what the last pass did, how many accounts wait.
--                               No account is written down.
--   private.titan_run_risk_analysis(hours, accounts)   same name, same signals, never twice the same one. « waiting » in the answer: how many are left.
--       hours = 0 (the task)       the accounts with a session recorded after that instant, in the order of their last session; then the instant moves
--                                  forward to the last account looked at. In this order nobody is read twice, however many sessions they recorded.
--                                  An account whose analysis fails is counted and never stops the others.
--                                  The places left in a pass go to a second look: once a night, the accounts already seen that trained in the last
--                                  fifty hours, as every night did before. It catches a failed analysis, a session corrected or restored since.
--       hours above 0 (by hand)    as before: the accounts that trained last within these hours. The instant does not move.
--   task titan_run_risk_analysis   eighteen short passes a night (every ten minutes from 3:05 to 5:55 UTC, 300 accounts each) instead of one:
--       up to 5,400 accounts, those never looked at first.
--   index training_logs_created_idx on the date of recording: the passes and the hourly summary read the new sessions, not the whole table.
--       training_logs_user_date_idx leaves: training_history_page starts with the same two columns. The table takes less room than before.
-- It still changes no account, no session and no reward (20261019220000).
--
-- The applications do not change. Requires 20261019220000 and 20261226040100. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-23.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

create table if not exists private.titan_risk_state (
  one boolean primary key default true check (one),
  seen_until timestamptz,              -- the accounts whose last session was recorded until then were looked at; null: no pass yet
  last_run_at timestamptz,
  accounts integer not null default 0,
  signals integer not null default 0,
  failed integer not null default 0,   -- since the beginning of the night
  night_from timestamptz,              -- where seen_until was at the beginning of the night: the second look goes no further
  again_until timestamptz,             -- the second look of the night has reached this instant
  since timestamptz not null default now(),   -- when the task was installed: before the first pass, nothing is late
  waiting integer not null default 0
);
insert into private.titan_risk_state (one) values (true) on conflict do nothing;
alter table private.titan_risk_state enable row level security;
revoke all on table private.titan_risk_state from public, anon, authenticated, service_role;

-- The strongest lock first: asked for after the one of « create index », it could wait for a player who waits for us.
do $$
begin
  perform set_config('lock_timeout', '5s', true);
  lock table public.training_logs in access exclusive mode;
  create index if not exists training_logs_created_idx on public.training_logs (created_at);
  drop index if exists public.training_logs_user_date_idx;
end $$;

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
  v_state private.titan_risk_state%rowtype;
  v_from timestamptz;
  v_last timestamptz;
  v_again timestamptz;
  v_users uuid[];
  v_more uuid[];
  v_user uuid;
  v_session jsonb;
  v_accounts integer := 0;
  v_signals integer := 0;
  v_failed integer := 0;
  v_waiting integer := 0;
begin
  -- Two overlapping runs (a manual call during the nightly job) must not both insert the same signal.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_run_risk_analysis', 0));
  if v_hours > 0 then
    select array_agg(x.user_id order by x.last_at desc, x.user_id) into v_users from (
      select l.user_id, max(l.created_at) as last_at from public.training_logs l
       where l.created_at > now() - make_interval(hours => v_hours) and l.archived_at is null and l.user_id is not null
       group by l.user_id order by max(l.created_at) desc, l.user_id limit v_max) x;
  else
    insert into private.titan_risk_state (one) values (true) on conflict do nothing;
    -- The very first pass goes back fifty hours, as every night did before.
    select * into v_state from private.titan_risk_state;
    v_from := coalesce(v_state.seen_until, now() - interval '50 hours');
    -- The first pass of a night.
    if coalesce(v_state.last_run_at <= now() - interval '12 hours', true) then
      v_state.failed := 0; v_state.night_from := v_from; v_state.again_until := now() - interval '50 hours';
    end if;
    -- « with ties »: two accounts of the same instant are never separated, so the instant always moves forward.
    select array_agg(x.user_id order by x.last_at, x.user_id), max(x.last_at) into v_users, v_last from (
      select l.user_id, max(l.created_at) as last_at from public.training_logs l
       where l.created_at > v_from and l.created_at <= v_until and l.archived_at is null and l.user_id is not null
       group by l.user_id order by max(l.created_at) fetch first v_max rows with ties) x;
    -- The second look, with the places left.
    if v_max > coalesce(cardinality(v_users), 0) then
      select array_agg(x.user_id order by x.last_at, x.user_id), max(x.last_at) into v_more, v_again from (
        select l.user_id, max(l.created_at) as last_at from public.training_logs l
         where l.created_at > v_state.again_until and l.created_at <= v_until and l.archived_at is null and l.user_id is not null
         group by l.user_id having max(l.created_at) <= v_state.night_from
         order by max(l.created_at) fetch first (v_max - coalesce(cardinality(v_users), 0)) rows with ties) x;
      v_users := coalesce(v_users, '{}') || coalesce(v_more, '{}');
    end if;
  end if;
  foreach v_user in array coalesce(v_users, '{}') loop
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
    exception when others then
      -- One account that cannot be analysed must not stop the others, nor roll back their signals.
      v_failed := v_failed + 1;
      raise warning 'titan_run_risk_analysis: account skipped (%): %', v_user, sqlerrm;
    end;
  end loop;
  if v_hours = 0 then
    select count(distinct l.user_id)::integer into v_waiting from public.training_logs l
     where l.created_at > coalesce(v_last, v_until) and l.created_at <= v_until and l.archived_at is null and l.user_id is not null;
    -- Nobody left: everything is seen.
    if v_waiting = 0 then v_last := v_until; end if;
    update private.titan_risk_state s set seen_until = greatest(s.seen_until, v_last), last_run_at = now(), accounts = v_accounts, signals = v_signals,
      failed = v_state.failed + v_failed, waiting = v_waiting, night_from = v_state.night_from, again_until = coalesce(v_again, v_state.again_until);
  end if;
  return jsonb_build_object('accounts', v_accounts, 'signals', v_signals, 'failed', v_failed, 'hours', v_hours) || case when v_hours = 0 then jsonb_build_object('waiting', v_waiting) else '{}' end;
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
