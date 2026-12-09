-- E3 (8 December 2026) — PROPOSED, NOT APPLIED. Rewarded advertising on iOS (owner decision of 8 December 2026: AdMob unit
-- TITAN_iOS_Rewarded_RPG, reward « Bonus RPG », quantity 1), chosen by a free player, never imposed.
-- The reward is granted by the SERVER only, from Google's signed server-side verification callback (functions/admob-ssv.mjs verifies the
-- signature with Google's published keys): the app never grants anything, and closing or clicking an ad grants nothing.
--   * One completed view = one « Bonus RPG » = c_bonus_credits credits (the Atelier's cosmetic currency). Never XP, never a rank, never
--     a sport value: titan_apply_progression_reward is called with 0 XP, and the credits are counted INSIDE the existing weekly credit
--     ceiling (titan_apply_weekly_reward_cap): a rewarded view can never take a player above what sport alone allows in a week.
--   * Idempotent on Google's transaction_id (a replayed or duplicated callback answers 'duplicate' and grants nothing more).
--   * At most c_daily_max rewards per account and UTC day; an account with TITAN+ (own plan or coach seat) sees no advertising and is
--     never granted one; an unknown, anonymous or deleted account is refused.
-- The two constants are deliberately small and are the owner's to tune (a new version of the function): 25 credits is 1.4 % of the
-- free weekly credit ceiling (1 800) and an eighth of the starting balance (200).
-- Additive and idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: drop function public.titan_ad_reward_status_v1(), public.titan_ad_reward_grant_v1(uuid, text, text, text, integer);
--   drop table private.titan_ad_rewards. Credits already granted stay granted.

create table if not exists private.titan_ad_rewards (
  transaction_id text primary key check (transaction_id ~ '^[A-Za-z0-9._:-]{8,128}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  ad_unit text check (ad_unit is null or ad_unit ~ '^[0-9]{6,20}$'),
  reward_item text check (reward_item is null or char_length(reward_item) <= 60),
  reward_amount integer check (reward_amount is null or reward_amount between 0 and 1000),
  credits_granted integer not null default 0 check (credits_granted >= 0),
  outcome text not null check (outcome in ('granted', 'daily_limit', 'not_eligible')),
  created_at timestamptz not null default now()
);
create index if not exists titan_ad_rewards_user_idx on private.titan_ad_rewards (user_id, created_at desc);
alter table private.titan_ad_rewards enable row level security;
revoke all on private.titan_ad_rewards from public, anon, authenticated;

-- Called by the verification function only (service role). Returns 'granted', 'duplicate', 'daily_limit' or 'not_eligible'.
create or replace function public.titan_ad_reward_grant_v1(p_user_id uuid, p_transaction_id text, p_ad_unit text, p_reward_item text, p_reward_amount integer)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  c_bonus_credits constant integer := 25;
  c_daily_max constant integer := 3;
  v_elite boolean;
  v_today integer;
  v_awarded integer := 0;
  v_outcome text;
begin
  if p_transaction_id is null or p_transaction_id !~ '^[A-Za-z0-9._:-]{8,128}$' then raise exception 'AD_TRANSACTION_INVALID' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id and u.is_anonymous is false and u.deleted_at is null) then return 'not_eligible'; end if;

  -- One writer per account: two callbacks of the same view, or two views at once, are counted one after the other.
  perform pg_advisory_xact_lock(hashtextextended('titan_ad_reward:' || p_user_id::text, 0));
  if exists (select 1 from private.titan_ad_rewards where transaction_id = p_transaction_id) then return 'duplicate'; end if;

  select coalesce(p.is_elite, false) into v_elite from public.profiles p where p.id = p_user_id;
  if not found then return 'not_eligible'; end if;
  select count(*) into v_today from private.titan_ad_rewards r
   where r.user_id = p_user_id and r.outcome = 'granted' and r.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc';

  if v_elite then
    v_outcome := 'not_eligible';
  elsif v_today >= c_daily_max then
    v_outcome := 'daily_limit';
  else
    -- Inside the weekly ceiling: what the ceiling leaves is what is granted (possibly 0 at the very end of a full week).
    select c.credits_awarded into v_awarded from public.titan_apply_weekly_reward_cap(p_user_id, 0, c_bonus_credits) c;
    v_awarded := greatest(0, coalesce(v_awarded, 0));
    if v_awarded > 0 then perform public.titan_apply_progression_reward(p_user_id, 0, v_awarded); end if;
    v_outcome := 'granted';
  end if;

  insert into private.titan_ad_rewards (transaction_id, user_id, ad_unit, reward_item, reward_amount, credits_granted, outcome)
  values (p_transaction_id, p_user_id, nullif(p_ad_unit, ''), left(nullif(p_reward_item, ''), 60), least(greatest(coalesce(p_reward_amount, 0), 0), 1000), v_awarded, v_outcome);
  return v_outcome;
end;
$function$;
revoke all on function public.titan_ad_reward_grant_v1(uuid, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.titan_ad_reward_grant_v1(uuid, text, text, text, integer) to service_role;

-- The player's own view: how many rewards today, how many are left, and the last one (so the app can say honestly that it arrived).
create or replace function public.titan_ad_reward_status_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  c_bonus_credits constant integer := 25; -- same value as in titan_ad_reward_grant_v1: change both together
  c_daily_max constant integer := 3;
  v_uid uuid := auth.uid();
  v_today integer;
  v_last record;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select count(*) into v_today from private.titan_ad_rewards r
   where r.user_id = v_uid and r.outcome = 'granted' and r.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  select r.created_at, r.credits_granted, r.outcome into v_last from private.titan_ad_rewards r where r.user_id = v_uid order by r.created_at desc limit 1;
  return jsonb_build_object('today', v_today, 'dailyMax', c_daily_max, 'left', greatest(0, c_daily_max - v_today), 'bonusCredits', c_bonus_credits,
    'lastAt', v_last.created_at, 'lastCredits', v_last.credits_granted, 'lastOutcome', v_last.outcome);
end;
$function$;
revoke all on function public.titan_ad_reward_status_v1() from public, anon;
grant execute on function public.titan_ad_reward_status_v1() to authenticated;

notify pgrst, 'reload schema';
