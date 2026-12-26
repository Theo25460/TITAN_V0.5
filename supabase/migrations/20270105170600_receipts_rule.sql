-- Mission F4 (26 December 2026) — receipts older than ninety days: the rule is ready, SWITCHED OFF. NOT APPLIED: owner's approval required.
--
-- A receipt (public.training_receipts) is what makes sending a session twice harmless: it keeps the request received and the answer given, for ever.
-- It takes almost as much room as the session itself, which already holds the same content.
-- The rule does NOT erase a receipt: the credits of each answer count for the trophies « richesse », and a phone that was off for months must still
-- get its first answer. Ninety days later it replaces the request by its fingerprint (sha256): the same content is still recognised, another one is
-- still refused, the answer does not move. About four tenths of the room of the receipt come back.
--   private.titan_receipt_rule          one line: enabled (FALSE), after how long (ninety days at least)
--   private.titan_receipts_compact(n)   off: says how many receipts wait and how many bytes would come back, and changes nothing.
--                                       On: treats the oldest n (5,000)
--   public.titan_submit_training_session   the same function, which also recognises a fingerprint (one condition)
-- No task is scheduled. This file changes no receipt.
--
-- To switch it on, ONLY with the written consent of the owner (a request replaced by its fingerprint does not come back):
--   update private.titan_receipt_rule set enabled = true;
--   select cron.schedule('titan_receipts_compact', '40 5 * * *', 'select private.titan_receipts_compact();');
-- To switch it off again: update private.titan_receipt_rule set enabled = false; select cron.unschedule('titan_receipts_compact');
--
-- Requires 20261120100000. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/ten-thousand/rollback.sql, as long as the rule was never switched on; afterwards, keep titan_submit_training_session of this file.

create table if not exists private.titan_receipt_rule (
  one boolean primary key default true check (one),
  enabled boolean not null default false,
  keep interval not null default interval '90 days' check (keep >= interval '90 days')
);
insert into private.titan_receipt_rule (one) values (true) on conflict do nothing;
alter table private.titan_receipt_rule enable row level security;
revoke all on table private.titan_receipt_rule from public, anon, authenticated, service_role;

create or replace function private.titan_receipt_digest(p_request jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $function$
  select jsonb_build_object('sha256', encode(sha256(convert_to(p_request::text, 'UTF8')), 'base64'));
$function$;
revoke all on function private.titan_receipt_digest(jsonb) from public, anon, authenticated, service_role;

create or replace function private.titan_receipts_compact(p_limit integer default 5000)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rule private.titan_receipt_rule%rowtype;
  v_done integer := 0;
  v_waiting bigint;
  v_bytes bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_receipts_compact', 0));
  select * into v_rule from private.titan_receipt_rule;
  if coalesce(v_rule.enabled, false) then
    update public.training_receipts r set request = private.titan_receipt_digest(r.request)
      from (select x.user_id, x.client_event_id from public.training_receipts x
             where x.created_at < now() - v_rule.keep and not x.request ? 'sha256'
             order by x.created_at limit greatest(1, least(coalesce(p_limit, 5000), 50000))) o
     where r.user_id = o.user_id and r.client_event_id = o.client_event_id;
    get diagnostics v_done = row_count;
  end if;
  -- What waits, and the room it would give back.
  select count(*), coalesce(sum(greatest(0, pg_column_size(r.request) - 70)), 0) into v_waiting, v_bytes
    from public.training_receipts r where r.created_at < now() - coalesce(v_rule.keep, interval '90 days') and not r.request ? 'sha256';
  return jsonb_build_object('enabled', coalesce(v_rule.enabled, false), 'compacted', v_done, 'waiting', v_waiting, 'bytes', v_bytes);
end;
$function$;
revoke all on function private.titan_receipts_compact(integer) from public, anon, authenticated, service_role;

create or replace function public.titan_submit_training_session(p_sport text, p_category text, p_val numeric, p_unit text DEFAULT ''::text, p_details jsonb DEFAULT '{}'::jsonb, p_date timestamp with time zone DEFAULT now())
returns TABLE(log_id text, xp integer, credits integer, credits_after integer, xp_after integer, level_after integer, level_bonus integer, leveled_up integer, requested_xp integer, requested_credits integer, weekly_xp_remaining integer, weekly_credits_remaining integer, server_version text, reward_held boolean, held_xp integer, held_credits integer, release_at timestamp with time zone)
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_sport text := left(regexp_replace(trim(coalesce(p_sport, 'unknown')), '[[:cntrl:]]', '', 'g'), 80);
  v_category text := lower(left(regexp_replace(trim(coalesce(p_category, 'training')), '[[:cntrl:]]', '', 'g'), 80));
  v_unit text := lower(left(regexp_replace(trim(coalesce(p_unit, '')), '[[:cntrl:]]', '', 'g'), 24));
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_val numeric := coalesce(p_val, 0);
  v_effort jsonb;
  v_historical boolean;
  v_raw_xp integer := 0;
  v_daily_xp integer := 0;
  v_day_used integer := 0;
  v_xp integer := 0;
  v_credits integer := 0;
  v_log_id text;
  v_progress record;
  v_cap record;
  v_event uuid := coalesce(nullif(v_details ->> 'client_event_id', '')::uuid, gen_random_uuid());
  v_request jsonb := jsonb_build_object('sport', p_sport, 'category', p_category, 'val', p_val, 'unit', p_unit, 'details', p_details, 'date', p_date);
  v_receipt public.training_receipts%rowtype;
  v_response jsonb;
  v_version constant text := 'sport-effort-v300';
  v_held boolean := false;
  v_release_at timestamptz;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = v_user_id and not coalesce(is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;

  select * into v_receipt from public.training_receipts where user_id = v_user_id and client_event_id = v_event;
  if found then
    -- A receipt lightened after ninety days (private.titan_receipts_compact) keeps the fingerprint of the request.
    if v_receipt.request <> v_request and v_receipt.request <> private.titan_receipt_digest(v_request) then raise exception 'EVENT_CONTENT_CONFLICT' using errcode = '23505'; end if;
    return query select r.* from jsonb_to_record(v_receipt.response) as r(log_id text, xp integer, credits integer,
      credits_after integer, xp_after integer, level_after integer, level_bonus integer, leveled_up integer,
      requested_xp integer, requested_credits integer, weekly_xp_remaining integer, weekly_credits_remaining integer,
      server_version text, reward_held boolean, held_xp integer, held_credits integer, release_at timestamptz);
    return;
  end if;

  if jsonb_typeof(v_details) <> 'object' or octet_length(v_details::text) > 100000 then
    raise exception 'TRAINING_DETAILS_INVALID' using errcode = '22023';
  end if;
  if p_date is null then raise exception 'TRAINING_DATE_REQUIRED' using errcode = '22023'; end if;
  if v_val <= 0 or v_val > 300000 then raise exception 'TRAINING_VALUE_OUT_OF_RANGE' using errcode = '22023'; end if;
  if p_date > now() + interval '10 minutes' or p_date < timestamptz '1990-01-01' then
    raise exception 'TRAINING_DATE_OUT_OF_RANGE' using errcode = '22023';
  end if;
  if coalesce(public.titan_numeric_from_json(v_details, 'duration'), 0) > 1440
     or coalesce(public.titan_numeric_from_json(v_details, 'val2'), 0) > 1440
     or (v_unit = 'min' and v_val > 1440) then
    raise exception 'TRAINING_DURATION_OUT_OF_RANGE' using errcode = '22023';
  end if;

  v_historical := p_date < now() - interval '30 days';
  v_effort := public.titan_effort_v300(v_sport, v_unit, v_val, v_details);
  v_raw_xp := case when v_historical then 0 else (v_effort ->> 'xp')::integer end;

  if not v_historical then
    select coalesce(sum(l.xp), 0)::integer into v_day_used
      from public.training_logs l
     where l.user_id = v_user_id
       and l.created_at >= (date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris');
    v_daily_xp := least(v_raw_xp, greatest(0, 1800 - v_day_used));
  end if;

  select * into v_cap from public.titan_apply_weekly_reward_cap(v_user_id, v_daily_xp, floor(v_daily_xp * 0.1)::integer);
  v_xp := coalesce(v_cap.xp_awarded, 0);
  v_credits := coalesce(v_cap.credits_awarded, 0);

  insert into public.training_logs(client_event_id, user_id, sport, category, val, unit, xp, date, details)
  values (v_event, v_user_id, v_sport, v_category, v_val, v_unit, v_xp, p_date,
    v_details || jsonb_build_object(
      'serverReward', not v_historical,
      'serverVersion', v_version,
      'historical', v_historical,
      'rewardEligible', not v_historical,
      'balanceProfile', v_effort ->> 'profile',
      'effort', v_effort,
      'requestedXp', v_raw_xp,
      'requestedCredits', floor(v_raw_xp * 0.1)::integer,
      'credits', v_credits,
      'creditRatio', 0.1,
      'dailyXpCap', 1800,
      'dailyCapped', v_daily_xp < v_raw_xp,
      'weeklyXpCap', v_cap.xp_cap,
      'weeklyCreditCap', v_cap.credit_cap,
      'weeklyXpRemaining', greatest(0, coalesce(v_cap.xp_cap, 0) - coalesce(v_cap.xp_used, 0)),
      'weeklyCreditsRemaining', greatest(0, coalesce(v_cap.credit_cap, 0) - coalesce(v_cap.credits_used, 0)),
      'weeklyCapped', coalesce(v_cap.is_capped, false)))
  returning id::text into v_log_id;
  if v_log_id is null then raise exception 'TRAINING_REJECTED' using errcode = '23514'; end if;

  -- CHEAT15: a session whose risk at recording reaches "review" (score >= 8) has its reward held for at most 24 hours
  -- (released by private.titan_release_due_reward_holds, cancelled by an exclusion, granted by a restoration).
  -- Nothing already granted is ever taken back; the weekly allowance stays consumed.
  -- Every non-historical session is scored, whatever it earned: a session past the daily or weekly cap (0 XP, 0 credit) is held
  -- too, with zero amounts, so that it stays out of every collective count (private.titan_confirmed_sessions) until it is released.
  if not v_historical then
    -- A session missing from the 100 most recent scored ones (a back-dated entry among many newer sessions) cannot be
    -- scored: it is held out of caution rather than rewarded unchecked.
    v_held := coalesce((select max(case when e ->> 'id' = v_log_id then (e ->> 'score')::integer end) >= 8
                          from jsonb_array_elements(private.titan_session_risk(v_user_id, 100)) e), true);
  end if;
  if v_held then
    v_release_at := now() + interval '24 hours';
    insert into private.titan_reward_holds(log_id, user_id, xp, credits, release_at)
    values (v_log_id::uuid, v_user_id, v_xp, v_credits, v_release_at);
    select greatest(0, coalesce(p.credits, 0)) as credits_after, greatest(0, coalesce(p.xp, 0)) as xp_after,
           greatest(1, coalesce(p.level, 1)) as level_after, 0 as level_bonus, 0 as leveled_up
      into v_progress from public.profiles p where p.id = v_user_id;
  else
    select * into v_progress from public.titan_apply_progression_reward(v_user_id, v_xp, v_credits);
  end if;

  v_response := jsonb_build_object('log_id', v_log_id, 'xp', case when v_held then 0 else v_xp end,
    'credits', case when v_held then 0 else v_credits end,
    'credits_after', v_progress.credits_after, 'xp_after', v_progress.xp_after, 'level_after', v_progress.level_after,
    'level_bonus', v_progress.level_bonus, 'leveled_up', v_progress.leveled_up,
    'requested_xp', v_raw_xp, 'requested_credits', floor(v_raw_xp * 0.1)::integer,
    'weekly_xp_remaining', greatest(0, coalesce(v_cap.xp_cap, 0) - coalesce(v_cap.xp_used, 0)),
    'weekly_credits_remaining', greatest(0, coalesce(v_cap.credit_cap, 0) - coalesce(v_cap.credits_used, 0)),
    'server_version', v_version,
    'reward_held', v_held, 'held_xp', case when v_held then v_xp else 0 end,
    'held_credits', case when v_held then v_credits else 0 end, 'release_at', v_release_at);
  insert into public.training_receipts(user_id, client_event_id, request, response) values (v_user_id, v_event, v_request, v_response);

  return query select v_log_id, case when v_held then 0 else v_xp end, case when v_held then 0 else v_credits end,
    v_progress.credits_after::integer, v_progress.xp_after::integer,
    v_progress.level_after::integer, v_progress.level_bonus::integer, v_progress.leveled_up::integer,
    v_raw_xp, floor(v_raw_xp * 0.1)::integer,
    greatest(0, coalesce(v_cap.xp_cap, 0) - coalesce(v_cap.xp_used, 0))::integer,
    greatest(0, coalesce(v_cap.credit_cap, 0) - coalesce(v_cap.credits_used, 0))::integer,
    v_version, v_held, case when v_held then v_xp else 0 end, case when v_held then v_credits else 0 end, v_release_at;
end;
$function$;
