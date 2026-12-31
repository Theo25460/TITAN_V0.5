-- The coins of TITAN from the day of the village (package release-v2-44). PREPARED, NOT APPLIED: owner's approval required.
--
-- Until that day (any day: private.village_settings.paid_from, empty today) every amount stays what it is: this file changes nothing that anyone can see.
-- From that day, for each person at midnight where they live:
--   * a session gives its XP and no credit any more: the village pays the active days (160, 40, 40, 20, 20 a week). A session saved from that day on gives
--     no credit whatever its own date, a session saved before keeps what it gave: never both. Whoever opens the village later finds these days there (v2-43);
--   * a new level gives half of what it gave; a held week gives 25, the weeks begun before that day keep their 50;
--   * once a day, 12 coins: by an optional ad watched to its end, or without any ad for TITAN+ (Coach and Coach Ultra included). Once in all, whatever
--     the device and even when the plan changes that day. A day missed is not caught up and nothing says so;
--   * the achievements stay, and give no coin;
--   * an ad pays an account that has declared its age, as the applications show it: 15 or more, or 13 and 14 with the agreement of a parent once the switch « ads.teens » is open;
--   * while the village rests (convalescence, or a rest one asked for), nothing gives a coin. The XP, the levels and the held weeks go on.
--     Who comes back the day of a session is paid for that day: a level it gave waits (private.coins_held) until the village wakes, or is forgotten.
-- Balances already earned never move. Nothing is sold: no function here takes money, and TITAN+ gives the same 12 coins as the ad, never more.
--
-- Every amount lives in one place, private.titan_gains_v1. private.titan_village_replaces_credits_v1() tells the guard of v2-43 that the date may be written.
-- New for the applications: public.titan_day_coins_claim_v1(), and four keys in public.titan_ad_reward_status_v1() (« coins », « direct », « ready », « week »).
-- The applications work with and without this file. Needs 20270105370100 (the village). Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-44.sql, refused while that day is written: sessions and village would both pay.

-- 1. The amounts, before and from that day. Everything below reads them here.
create or replace function private.titan_gains_v1(p_on boolean)
returns table (session_ratio numeric, level_share numeric, week integer, day_coins integer, day_times integer)
language sql immutable set search_path = ''
as $function$
  select x.session_ratio, x.level_share, x.week, x.day_coins, x.day_times from (values (false, 0.1, 1.0, 50, 25, 3), (true, 0.0, 0.5, 25, 12, 1)) x(since, session_ratio, level_share, week, day_coins, day_times)
   where x.since = coalesce(p_on, false);
$function$;
-- Has that day come for this person?
create or replace function private.titan_coins_on_v1(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$ select coalesce((select private.titan_user_today(p_user) >= s.paid_from from private.village_settings s), false); $function$;
-- Does the village of this person rest that day (today when none is given)? Then no coin, from anything: a level, the ad, TITAN+, the days of a held week.
create or replace function private.titan_coins_rest_v1(p_user uuid, p_day date default null)
returns boolean language sql stable security definer set search_path = ''
as $function$ select private.titan_coins_on_v1(p_user) and coalesce((select private.titan_village_unpaid(v.state, coalesce(p_day, private.titan_user_today(p_user))) from private.village_state v where v.user_id = p_user), false); $function$;
-- May an ad be shown to this person, and so pay them? The rule of js/core/accords.js (publicitePermise). An account without a declared age: never.
-- At 13 and 14 the account also holds the agreement of a parent (« parent_ads »): what was answered on the phone, nobody checks who answered.
-- Google calls without the person: a switch opened for a part of the accounts pays all those of that age. Who was not shown an ad has none to be paid for.
create or replace function private.titan_ad_age_v1(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$ select coalesce((select case u.raw_user_meta_data ->> 'age_band' when '15+' then true when '13-14' then exists (select 1 from private.titan_feature_flags f where f.key = 'ads.teens' and f.enabled and f.rollout > 0) and u.raw_user_meta_data -> 'parent_ads' @> '{"granted": true, "version": 1}' end from auth.users u where u.id = p_user), false); $function$;
create or replace function private.titan_village_replaces_credits_v1()
returns boolean language sql immutable set search_path = '' as $function$ select true; $function$;
revoke all on function private.titan_gains_v1(boolean), private.titan_coins_on_v1(uuid), private.titan_coins_rest_v1(uuid, date), private.titan_ad_age_v1(uuid), private.titan_village_replaces_credits_v1() from public, anon, authenticated;

-- What a level gave while the village rests, for one day at most. The village wakes: that day is paid (the rest ends on it) or it is not, and the row goes.
create table if not exists private.coins_held (
  user_id uuid primary key references auth.users (id) on delete cascade,
  day date not null,
  coins integer not null check (coins > 0)
);
alter table private.coins_held enable row level security;
revoke all on private.coins_held from public, anon, authenticated;
create or replace function private.titan_coins_wake()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare
  v_held private.coins_held;
begin
  -- The balance first, as when a level is given: two calls at once wait for each other in the same order.
  perform 1 from public.profiles where id = new.user_id for update;
  delete from private.coins_held where user_id = new.user_id returning * into v_held;
  if v_held.coins > 0 and not private.titan_village_unpaid(new.state, v_held.day) then
    update public.profiles set credits = coalesce(credits, 0) + v_held.coins where id = new.user_id;
  end if;
  return null;
end;
$function$;
revoke all on function private.titan_coins_wake() from public, anon, authenticated;
drop trigger if exists titan_coins_wake on private.village_state;
create trigger titan_coins_wake after update of state on private.village_state for each row
  when (old.state ->> 'pause' is not null and new.state ->> 'pause' is null) execute function private.titan_coins_wake();

-- 2. The coins of the day: the person's own day is written, and the base itself refuses a second gain for it.
alter table private.titan_ad_rewards add column if not exists day date;
create unique index if not exists titan_ad_rewards_one_a_day_idx on private.titan_ad_rewards (user_id, day) where day is not null and outcome = 'granted';

create or replace function public.titan_ad_reward_grant_v1(p_user_id uuid, p_transaction_id text, p_ad_unit text, p_reward_item text, p_reward_amount integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_on boolean := private.titan_coins_on_v1(p_user_id);
  g record;
  v_day date;
  v_elite boolean;
  v_today integer;
  v_awarded integer := 0;
  v_outcome text;
begin
  select * into g from private.titan_gains_v1(v_on);
  if p_transaction_id is null or p_transaction_id !~ '^[A-Za-z0-9._:-]{8,128}$' then raise exception 'AD_TRANSACTION_INVALID' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id and u.is_anonymous is false and u.deleted_at is null) then return 'not_eligible'; end if;

  -- One writer per account: two callbacks of the same view, or two views at once, are counted one after the other.
  perform pg_advisory_xact_lock(hashtextextended('titan_ad_reward:' || p_user_id::text, 0));
  if exists (select 1 from private.titan_ad_rewards where transaction_id = p_transaction_id) then return 'duplicate'; end if;

  if v_on then v_day := private.titan_user_today(p_user_id); end if;
  select coalesce(p.is_elite, false) into v_elite from public.profiles p where p.id = p_user_id;
  if not found then return 'not_eligible'; end if;
  select count(*) into v_today from private.titan_ad_rewards r
   where r.user_id = p_user_id and r.outcome = 'granted'
     and case when v_on then r.day = v_day else r.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc' end;

  if v_elite or private.titan_coins_rest_v1(p_user_id) or not private.titan_ad_age_v1(p_user_id) then
    v_outcome := 'not_eligible';
  elsif v_today >= g.day_times then
    v_outcome := 'daily_limit';
  else
    -- Inside the weekly ceiling: what the ceiling leaves is what is granted (possibly 0 at the very end of a full week).
    select c.credits_awarded into v_awarded from public.titan_apply_weekly_reward_cap(p_user_id, 0, g.day_coins) c;
    v_awarded := greatest(0, coalesce(v_awarded, 0));
    if v_awarded > 0 then perform public.titan_apply_progression_reward(p_user_id, 0, v_awarded); end if;
    v_outcome := 'granted';
  end if;

  insert into private.titan_ad_rewards (transaction_id, user_id, ad_unit, reward_item, reward_amount, credits_granted, outcome, day)
  values (p_transaction_id, p_user_id, nullif(p_ad_unit, ''), left(nullif(p_reward_item, ''), 60), least(greatest(coalesce(p_reward_amount, 0), 0), 1000), v_awarded, v_outcome, v_day);
  return v_outcome;
end;
$function$;

create or replace function public.titan_ad_reward_status_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_on boolean;
  v_plus boolean;
  v_rest boolean;
  g record;
  v_today integer;
  v_last record;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  v_on := private.titan_coins_on_v1(v_uid);
  v_rest := private.titan_coins_rest_v1(v_uid);
  select * into g from private.titan_gains_v1(v_on);
  select p.is_elite is true and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at > now()) into v_plus from public.profiles p where p.id = v_uid;
  select count(*) into v_today from private.titan_ad_rewards r
   where r.user_id = v_uid and r.outcome = 'granted'
     and case when v_on then r.day = private.titan_user_today(v_uid) else r.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc' end;
  select r.created_at, r.credits_granted, r.outcome into v_last from private.titan_ad_rewards r where r.user_id = v_uid order by r.created_at desc limit 1;
  return jsonb_build_object('today', v_today, 'dailyMax', g.day_times, 'left', case when v_rest then 0 else greatest(0, g.day_times - v_today) end, 'bonusCredits', g.day_coins,
    'lastAt', v_last.created_at, 'lastCredits', v_last.credits_granted, 'lastOutcome', v_last.outcome,
    -- « coins »: that day has come. « direct »: this account takes them without an ad. « ready »: those of today are still there, and the village does not rest. « week »: what a held week gives.
    'coins', v_on, 'direct', v_on and coalesce(v_plus, false), 'ready', v_on and not v_rest and v_today < g.day_times, 'week', g.week);
end;
$function$;

-- TITAN+ takes the same coins without an ad. Asked twice, or after an ad seen the same day: nothing more, and no error.
create or replace function public.titan_day_coins_claim_v1()
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  u uuid := auth.uid();
  g record;
  v_day date;
  v_plus boolean;
  v_coins integer := 0;
  v_balance integer;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(u, 'day_coins', 30);
  if not private.titan_coins_on_v1(u) then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  -- The same lock as the ad: the two never pass each other.
  perform pg_advisory_xact_lock(hashtextextended('titan_ad_reward:' || u::text, 0));
  select p.is_elite is true and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at > now()), greatest(0, coalesce(p.credits, 0)) into v_plus, v_balance from public.profiles p where p.id = u and not coalesce(p.is_suspended, false);
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  if not v_plus then raise exception 'PLUS_REQUIRED' using errcode = '42501'; end if;
  select * into g from private.titan_gains_v1(true);
  v_day := private.titan_user_today(u);
  -- The village rests: no coin, and the day is not spent.
  if not private.titan_coins_rest_v1(u) and (select count(*) from private.titan_ad_rewards r where r.user_id = u and r.outcome = 'granted' and r.day = v_day) < g.day_times then
    select c.credits_awarded into v_coins from public.titan_apply_weekly_reward_cap(u, 0, g.day_coins) c;
    v_coins := greatest(0, coalesce(v_coins, 0));
    insert into private.titan_ad_rewards (transaction_id, user_id, reward_item, credits_granted, outcome, day)
    values ('plus:' || u::text || ':' || v_day::text, u, 'TITAN+', v_coins, 'granted', v_day);
    if v_coins > 0 then select p.credits_after into v_balance from public.titan_apply_progression_reward(u, 0, v_coins) p; end if;
  end if;
  return jsonb_build_object('coins', v_coins, 'balance', v_balance, 'day', v_day);
end;
$function$;
revoke all on function public.titan_day_coins_claim_v1() from public, anon;
grant execute on function public.titan_day_coins_claim_v1() to authenticated;

-- 3. The levels.
create or replace function public.titan_apply_progression_reward(p_user_id uuid, p_reward_xp integer, p_reward_credits integer)
 RETURNS TABLE(credits_after integer, xp_after integer, level_after integer, level_bonus integer, leveled_up integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := p_user_id;
  v_reward_xp integer := greatest(0, least(coalesce(p_reward_xp, 0), 25000));
  v_reward_credits integer := greatest(0, least(coalesce(p_reward_credits, 0), 25000));
  v_xp integer;
  v_level integer;
  v_credits integer;
  v_req integer;
  v_level_bonus integer := 0;
  v_leveled_up integer := 0;
  v_state jsonb;
  v_share numeric;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  insert into public.profiles(id, username, game_state, credits, level, xp, updated_at)
  values (v_uid, 'Agent', '{}'::jsonb, 0, 1, 0, now())
  on conflict (id) do nothing;

  select
    greatest(0, coalesce(p.xp, 0)),
    greatest(1, coalesce(p.level, 1)),
    greatest(0, coalesce(p.credits, 0)),
    coalesce(p.game_state, '{}'::jsonb)
  into v_xp, v_level, v_credits, v_state
  from public.profiles as p
  where p.id = v_uid
  for update;

  if not found then
    raise exception 'PROFILE_MISSING' using errcode = '42501';
  end if;

  v_xp := v_xp + v_reward_xp;
  v_credits := v_credits + v_reward_credits;

  select g.level_share into v_share from private.titan_gains_v1(private.titan_coins_on_v1(v_uid)) g;
  while v_leveled_up < 20 loop
    v_req := public.titan_level_requirement(v_level);
    exit when v_xp < v_req;

    v_xp := v_xp - v_req;
    v_level := v_level + 1;
    v_level_bonus := v_level_bonus + floor(greatest(150, floor(180 + (v_level * 35))) * v_share)::integer;
    v_leveled_up := v_leveled_up + 1;
  end loop;

  if v_level_bonus > 0 and private.titan_coins_rest_v1(v_uid) then
    insert into private.coins_held as h (user_id, day, coins) values (v_uid, private.titan_user_today(v_uid), v_level_bonus)
      on conflict (user_id) do update set coins = excluded.coins + case when h.day = excluded.day then h.coins else 0 end, day = excluded.day;
    v_level_bonus := 0;
  end if;
  v_credits := v_credits + v_level_bonus;

  v_state := coalesce(v_state, '{}'::jsonb);
  v_state := jsonb_set(
    v_state,
    '{user}',
    case when jsonb_typeof(v_state -> 'user') = 'object' then v_state -> 'user' else '{}'::jsonb end,
    true
  );
  v_state := jsonb_set(
    v_state,
    '{meta}',
    case when jsonb_typeof(v_state -> 'meta') = 'object' then v_state -> 'meta' else '{}'::jsonb end,
    true
  );
  v_state := jsonb_set(v_state, '{user,xp}', to_jsonb(v_xp), true);
  v_state := jsonb_set(v_state, '{user,level}', to_jsonb(v_level), true);
  v_state := jsonb_set(v_state, '{user,credits}', to_jsonb(v_credits), true);
  v_state := jsonb_set(v_state, '{meta,updatedAt}', to_jsonb(now()), true);

  update public.profiles as p
  set xp = v_xp,
      level = v_level,
      credits = v_credits,
      game_state = v_state,
      updated_at = now()
  where p.id = v_uid;

  credits_after := v_credits;
  xp_after := v_xp;
  level_after := v_level;
  level_bonus := v_level_bonus;
  leveled_up := v_leveled_up;
  return next;
end;
$function$;

-- 4. The held weeks.
create or replace function private.titan_cadence_week(p_user uuid, p_week date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_target integer;
  v_days integer;
  v_paid integer;
begin
  select least(7, greatest(1, coalesce(nullif(p.game_state -> 'user' ->> 'weeklyGoalSessions', '')::integer, 3))) into v_target
    from public.profiles p where p.id = p_user;
  select count(*)::integer, (count(*) filter (where not private.titan_coins_rest_v1(p_user, d.day)))::integer into v_days, v_paid from private.titan_day_totals(p_user, p_week, p_week + 7) d where d.active;
  return jsonb_build_object('week', p_week, 'days', least(7, coalesce(v_days, 0)), 'target', coalesce(v_target, 3),
    'held', coalesce(v_days, 0) >= coalesce(v_target, 3),
    'claimed', exists (select 1 from private.titan_cadence_claims c where c.user_id = p_user and c.week_start = p_week),
    -- The week decides, not the day it is claimed: a week begun before that day is one promise and keeps its amount. The days of a rest hold the
    -- week, for the sport, and do not pay it.
    'reward', case when v_paid < v_days and v_paid < coalesce(v_target, 3) then 0 else (select g.week from private.titan_gains_v1(coalesce(p_week >= (select s.paid_from from private.village_settings s), false)) g) end);
end;
$function$;

create or replace function public.titan_cadence_week_claim_v1(p_week date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_monday date := date_trunc('week', private.titan_user_today(v_uid))::date;
  v_state jsonb;
  v_credits integer;
  v_reward integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles p where p.id = v_uid and coalesce(p.is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if p_week is null or p_week not in (v_monday, v_monday - 7) then raise exception 'WEEK_NOT_CLAIMABLE' using errcode = '22023'; end if;
  -- One claim per account and week, even under two simultaneous taps.
  perform pg_advisory_xact_lock(hashtext('titan_cadence_claim:' || v_uid::text));
  v_state := private.titan_cadence_week(v_uid, p_week);
  if (v_state ->> 'claimed')::boolean then raise exception 'WEEK_ALREADY_CLAIMED' using errcode = '22023'; end if;
  if not (v_state ->> 'held')::boolean then raise exception 'WEEK_NOT_HELD' using errcode = '22023'; end if;
  v_reward := (v_state ->> 'reward')::integer;
  insert into private.titan_cadence_claims (user_id, week_start, days, target, credits)
  values (v_uid, p_week, greatest(1, (v_state ->> 'days')::integer), (v_state ->> 'target')::integer, v_reward);
  update public.profiles set credits = coalesce(credits, 0) + v_reward where id = v_uid returning credits into v_credits;
  return jsonb_build_object('week', p_week, 'credits', v_reward, 'balance', v_credits);
end;
$function$;

-- 5. The achievements: kept, without a coin from that day.
create or replace function public.titan_claim_achievement(p_achievement_id text)
 RETURNS TABLE(achievement_id text, unlocked boolean, reward_credits integer, credits_after integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 u uuid:=auth.uid(); a public.achievements_config%rowtype; p public.profiles%rowtype;
 progress numeric:=0; reward integer:=0; inserted boolean:=false;
begin
 if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 select * into p from public.profiles where id=u for update;
 if not found or p.is_suspended then raise exception 'PROFILE_UNAVAILABLE' using errcode='42501'; end if;
 select * into a from public.achievements_config where id=p_achievement_id;
 if not found then raise exception 'ACHIEVEMENT_NOT_FOUND' using errcode='22023'; end if;
 if exists(select 1 from public.user_achievements ua where ua.user_id=u and ua.achievement_id=a.id) then
  return query select a.id,false,0,coalesce(p.credits,0); return;
 end if;
 case
 when a.id like 'lvl_%' then progress:=p.level;
 when a.id like 'sess_%' or a.id like 'sessions_%' then
   select count(*) into progress from private.titan_achievement_sessions(u);
 when a.id like 'str_%' then
   select coalesce(sum(val),0) into progress from private.titan_achievement_sessions(u) where unit='kg';
 when a.id like 'run_%' then
   select coalesce(sum(val),0) into progress from private.titan_achievement_sessions(u) where unit='km';
 when a.id like 'xp_%' then
   select coalesce(sum(xp),0) into progress from private.titan_achievement_sessions(u);
 when a.id like 'rich_%' then
   select coalesce(sum((response->>'credits')::integer),0) into progress from public.training_receipts where user_id=u;
 when a.id like 'multi_sport_%' then
   select count(distinct sport) into progress from private.titan_achievement_sessions(u);
 when a.id='profile_set' then progress:=case when p.avatar is not null and p.avatar<>'avatar_1.png' then 1 else 0 end;
 when a.id='support_elite' then progress:=case when p.is_elite then 1 else 0 end;
 when a.id in ('night_owl','early_bird','weekend_warrior') then
   select count(*) into progress from private.titan_achievement_sessions(u) l where true
   and case a.id when 'night_owl' then extract(hour from l.date at time zone private.titan_session_zone(l.details))>=23
    when 'early_bird' then extract(hour from l.date at time zone private.titan_session_zone(l.details))<7
    else extract(isodow from private.titan_session_day(l.date,l.details))=7 end;
 when a.id like 'streak_%' then
   select coalesce(max(n),0) into progress from (
    select count(*) n from (
      select d,d-(row_number() over(order by d))::integer grp from (
       select private.titan_session_day(l.date,l.details) d from private.titan_achievement_sessions(u) l
       group by 1 having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport,l.unit,l.val,l.details)))
      ) days
    ) islands group by grp
   ) runs;
 else raise exception 'ACHIEVEMENT_CRITERION_UNVERIFIED' using errcode='22023';
 end case;
 if progress<coalesce(a.target_value,1) then raise exception 'ACHIEVEMENT_NOT_EARNED' using errcode='23514'; end if;
 -- Paying for TITAN+ never yields progression currency.
 reward:=case when a.id='support_elite' or private.titan_coins_on_v1(u) then 0 else least(5000,greatest(0,coalesce(a.reward_credits,0))) end;
 insert into public.user_achievements(user_id,achievement_id,unlocked_at) values(u,a.id,now())
 on conflict do nothing returning true into inserted;
 if coalesce(inserted,false) then
  update public.profiles set credits=coalesce(credits,0)+reward where id=u returning * into p;
 else reward:=0;
 end if;
 return query select a.id,coalesce(inserted,false),reward,coalesce(p.credits,0);
end $function$;

-- 6. The sessions.
create or replace function public.titan_submit_training_session(p_sport text, p_category text, p_val numeric, p_unit text DEFAULT ''::text, p_details jsonb DEFAULT '{}'::jsonb, p_date timestamp with time zone DEFAULT now())
 RETURNS TABLE(log_id text, xp integer, credits integer, credits_after integer, xp_after integer, level_after integer, level_bonus integer, leveled_up integer, requested_xp integer, requested_credits integer, weekly_xp_remaining integer, weekly_credits_remaining integer, server_version text, reward_held boolean, held_xp integer, held_credits integer, release_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  v_ratio numeric;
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

  select g.session_ratio into v_ratio from private.titan_gains_v1(private.titan_coins_on_v1(v_user_id)) g;
  select * into v_cap from public.titan_apply_weekly_reward_cap(v_user_id, v_daily_xp, floor(v_daily_xp * v_ratio)::integer);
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
      'requestedCredits', floor(v_raw_xp * v_ratio)::integer,
      'credits', v_credits,
      'creditRatio', v_ratio,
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
    'requested_xp', v_raw_xp, 'requested_credits', floor(v_raw_xp * v_ratio)::integer,
    'weekly_xp_remaining', greatest(0, coalesce(v_cap.xp_cap, 0) - coalesce(v_cap.xp_used, 0)),
    'weekly_credits_remaining', greatest(0, coalesce(v_cap.credit_cap, 0) - coalesce(v_cap.credits_used, 0)),
    'server_version', v_version,
    'reward_held', v_held, 'held_xp', case when v_held then v_xp else 0 end,
    'held_credits', case when v_held then v_credits else 0 end, 'release_at', v_release_at);
  insert into public.training_receipts(user_id, client_event_id, request, response) values (v_user_id, v_event, v_request, v_response);

  return query select v_log_id, case when v_held then 0 else v_xp end, case when v_held then 0 else v_credits end,
    v_progress.credits_after::integer, v_progress.xp_after::integer,
    v_progress.level_after::integer, v_progress.level_bonus::integer, v_progress.leveled_up::integer,
    v_raw_xp, floor(v_raw_xp * v_ratio)::integer,
    greatest(0, coalesce(v_cap.xp_cap, 0) - coalesce(v_cap.xp_used, 0))::integer,
    greatest(0, coalesce(v_cap.credit_cap, 0) - coalesce(v_cap.credits_used, 0))::integer,
    v_version, v_held, case when v_held then v_xp else 0 end, case when v_held then v_credits else 0 end, v_release_at;
end;
$function$;
