-- Mission R4 (25 December 2026) — one active day and one week, on the clock of the session.
--
-- Until here the server had six ideas of a « day »: Paris for the weekly reward, the guild and the challenges, the zone of the first
-- departure for the adventure, UTC for the encounters, the weekly XP ceiling and the risk note, the reader's zone for the TITAN+
-- report. A player in Martinique who trains on Tuesday, Thursday and Sunday at 21:30 kept three days on the screen and two here.
-- From this migration on:
--   * the day of a session is read on its own clock: details.timezone, Europe/Paris when that zone is missing or unknown;
--   * an active day is a day with ten minutes of practice, all sports together, in one or several times;
--   * a week is Monday to Sunday of those days. What a player reads for themselves (cadence, quests) turns on their own clock, the
--     zone of their last session; what several players share turns on Paris time, each session on its own day.
-- The same rule runs in the website and the applications (js/training-store.js). One table of cases is replayed on both sides:
-- sql/tests/300_session_day.sql and tests/jour-actif.test.mjs.
--
-- What does not move: the XP formula, the levels, every reward, claim, title and frozen result already given. The « longueurs » of a
-- cordée stay a measure of effort (12 and 35 effort minutes), not active days. An expedition opened before this migration keeps the
-- rule it was announced with (titan_expeditions.day_rule = 1), so a title already earned can never be taken back.
--
-- Changes a reader can notice: a day under ten minutes no longer counts as active, including in a challenge, a season or a meeting
-- between clubs under way; in the clubs the threshold was twelve minutes of effort, it is ten minutes of practice.
--
-- The applications work with and without this migration. Idempotent. No session, reward or balance is read, changed or deleted.
-- The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: put back the previous definition of each function below (supabase/migrations, latest file before this one that defines
-- it), then:
--   alter table public.titan_expeditions drop column if exists day_rule;
--   drop function if exists private.titan_active_day_count(uuid[]), private.titan_expedition_member(text, uuid),
--     private.titan_day_totals(uuid, date, date, timestamptz, numeric), private.titan_day_facts(uuid, timestamptz, timestamptz, timestamptz, numeric),
--     private.titan_counted_sessions(uuid, timestamptz, timestamptz, timestamptz), private.titan_day_over(date, uuid),
--     private.titan_user_today(uuid), private.titan_user_zone(uuid), private.titan_day_is_active(numeric),
--     private.titan_session_minutes(text, text, numeric, jsonb), private.titan_session_effort(text, text, numeric, jsonb),
--     private.titan_declared_minutes(jsonb), private.titan_session_day(timestamptz, jsonb), private.titan_session_zone(jsonb);


-- 1. The rule. Pure reads of their arguments, callable by a signed-in player because the reports run with the player's rights.
create or replace function private.titan_session_zone(p_details jsonb)
returns text
language plpgsql
stable
set search_path = ''
as $function$
declare
  v_zone text;
begin
  if jsonb_typeof(p_details -> 'timezone') is distinct from 'string' then return 'Europe/Paris'; end if;
  v_zone := p_details ->> 'timezone';
  if v_zone = 'Europe/Paris' then return v_zone; end if;
  -- Region names only. PostgreSQL would read « UTC+5 » or « Mars/Olympus5 » as a hand-made offset, the applications never do.
  if v_zone !~ '^(UTC|GMT|[A-Za-z_]+(/[A-Za-z_-]+){1,2}|Etc/GMT(\+([0-9]|1[0-2])|-([0-9]|1[0-4])))$' then return 'Europe/Paris'; end if;
  perform timestamptz '2026-01-01 00:00:00+00' at time zone v_zone;
  return v_zone;
exception when invalid_parameter_value then
  return 'Europe/Paris';
end;
$function$;

create or replace function private.titan_session_day(p_date timestamptz, p_details jsonb)
returns date
language sql
stable
set search_path = ''
as $function$
  select (p_date at time zone private.titan_session_zone(p_details))::date;
$function$;

-- The duration a player gave or corrected: it always comes before the one of a file.
create or replace function private.titan_declared_minutes(p_details jsonb)
returns numeric
language sql
immutable
set search_path = ''
as $function$
  select coalesce(
    nullif(greatest(public.titan_numeric_from_json(p_details, 'duration'), 0), 0),
    nullif(greatest(public.titan_numeric_from_json(p_details, 'val2'), 0), 0));
$function$;

-- The effort of a session as the journal shows it. public.titan_effort_v300 (formula, XP) is untouched: only the duration it reads is.
create or replace function private.titan_session_effort(p_sport text, p_unit text, p_val numeric, p_details jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $function$
  select public.titan_effort_v300(p_sport, p_unit, p_val,
    case when private.titan_declared_minutes(p_details) is null then p_details
         else (p_details - 'gpxStats') || jsonb_build_object('val2', private.titan_declared_minutes(p_details)) end);
$function$;

-- Minutes of practice, in the order of the journal (TitanTraining.duration, then TitanProgress.minutesOf).
create or replace function private.titan_session_minutes(p_sport text, p_unit text, p_val numeric, p_details jsonb)
returns numeric
language sql
stable
set search_path = ''
as $function$
  select least(1440, coalesce(
    private.titan_declared_minutes(p_details),
    nullif(greatest(public.titan_numeric_from_json(p_details -> 'gpxStats', 'movingMinutes'), 0), 0),
    case p_unit when 'min' then nullif(greatest(p_val, 0), 0) when 'h' then nullif(greatest(p_val, 0), 0) * 60 end,
    nullif(greatest(public.titan_numeric_from_json(p_details -> 'effort', 'minutes'), 0), 0),
    nullif(greatest(public.titan_numeric_from_json(p_details -> 'effort', 'effort_minutes'), 0), 0),
    (private.titan_session_effort(p_sport, p_unit, p_val, p_details) ->> 'minutes')::numeric,
    0));
$function$;

create or replace function private.titan_day_is_active(p_minutes numeric)
returns boolean
language sql
immutable
set search_path = ''
as $function$
  select round(coalesce(p_minutes, 0), 1) >= 10;
$function$;

revoke all on function private.titan_session_zone(jsonb), private.titan_session_day(timestamptz, jsonb), private.titan_declared_minutes(jsonb),
  private.titan_session_effort(text, text, numeric, jsonb), private.titan_session_minutes(text, text, numeric, jsonb),
  private.titan_day_is_active(numeric) from public, anon;
grant execute on function private.titan_session_zone(jsonb), private.titan_session_day(timestamptz, jsonb), private.titan_declared_minutes(jsonb),
  private.titan_session_effort(text, text, numeric, jsonb), private.titan_session_minutes(text, text, numeric, jsonb),
  private.titan_day_is_active(numeric) to authenticated;


-- 2. The clock of a player: the zone of their last session that recorded one. « Today », « this week » and « this month » of what they read
-- for themselves; and whether a day is over for them, before a shared result is frozen.
create or replace function private.titan_user_zone(p_user uuid)
returns text
language sql
stable security definer
set search_path = ''
as $function$
  select private.titan_session_zone((
    select l.details from public.training_logs l
     where l.user_id = p_user and l.archived_at is null and l.details ->> 'timezone' is not null
     order by l.created_at desc, l.id desc limit 1));
$function$;

create or replace function private.titan_user_today(p_user uuid)
returns date
language sql
stable security definer
set search_path = ''
as $function$
  select (now() at time zone private.titan_user_zone(p_user))::date;
$function$;

create or replace function private.titan_day_over(p_day date, p_user uuid)
returns boolean
language sql
stable security definer
set search_path = ''
as $function$
  select p_day < private.titan_user_today(p_user);
$function$;


-- 3. What the counters read. Same filters as before (confirmed by the server, valid, not held, not historical, not archived).
create or replace function private.titan_counted_sessions(p_user uuid, p_from timestamptz, p_to timestamptz, p_created_after timestamptz)
returns table(log_id uuid, at timestamptz, day date, sport text, minutes numeric, effort_minutes numeric, unit text, val numeric)
language sql
stable security definer
set search_path = ''
as $function$
  select l.id, l.date, private.titan_session_day(l.date, l.details), l.sport,
         private.titan_session_minutes(l.sport, l.unit, l.val, l.details),
         coalesce(public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'), 0), l.unit, l.val
  from public.training_logs l
  where l.user_id = p_user
    and l.archived_at is null
    and l.is_suspicious is not true
    and coalesce(l.status, 'valid') = 'valid'
    and l.details ->> 'serverReward' = 'true'
    and coalesce(l.details ->> 'historical', 'false') <> 'true'
    and not exists (select 1 from private.titan_reward_holds h where h.log_id = l.id and h.status in ('held', 'cancelled'))
    and l.date >= p_from and l.date < p_to and l.date <= now()
    and l.created_at >= p_created_after;
$function$;

create or replace function private.titan_confirmed_sessions(p_user uuid, p_from timestamptz, p_to timestamptz, p_created_after timestamptz)
returns table(log_id uuid, day date, sport text, effort_minutes numeric, unit text, val numeric)
language sql
stable security definer
set search_path = ''
as $function$
  select s.log_id, s.day, s.sport, s.effort_minutes, s.unit, s.val
  from private.titan_counted_sessions(p_user, p_from, p_to, p_created_after) s;
$function$;

-- One row per day of a window bounded by two instants (a challenge, an expedition, a match): the window is shared, the day is the session's.
create or replace function private.titan_day_facts(p_user uuid, p_from timestamptz, p_to timestamptz, p_created_after timestamptz default '-infinity', p_cap numeric default 90)
returns table(day date, active boolean, practice_minutes numeric, minutes numeric, sessions integer, distance_km numeric)
language sql
stable security definer
set search_path = ''
as $function$
  select s.day, private.titan_day_is_active(sum(s.minutes)), sum(s.minutes), least(p_cap, sum(s.effort_minutes)), least(2, count(*))::integer,
         sum(case when s.unit = 'km' then least(s.val, 300) else 0 end)
  from private.titan_counted_sessions(p_user, p_from, p_to, p_created_after) s
  group by s.day;
$function$;

-- One row per day of a calendar window, p_to excluded: a week, a season, a chapter. A zone is at most fourteen hours away from UTC, so
-- one day more on each side holds every session of those days.
create or replace function private.titan_day_totals(p_user uuid, p_from date, p_to date, p_created_after timestamptz default '-infinity', p_cap numeric default 90)
returns table(day date, active boolean, practice_minutes numeric, minutes numeric, sessions integer, distance_km numeric)
language sql
stable security definer
set search_path = ''
as $function$
  select f.day, f.active, f.practice_minutes, f.minutes, f.sessions, f.distance_km
  from private.titan_day_facts(p_user, (p_from::timestamp at time zone 'UTC') - interval '1 day', (p_to::timestamp at time zone 'UTC') + interval '1 day', p_created_after, p_cap) f
  where f.day >= p_from and f.day < p_to;
$function$;

create or replace function private.titan_effort_days(p_user uuid, p_from timestamptz, p_to timestamptz, p_created_after timestamptz, p_cap numeric default 90)
returns table(day date, minutes numeric, sessions integer, distance_km numeric)
language sql
stable security definer
set search_path = ''
as $function$
  select f.day, f.minutes, f.sessions, f.distance_km from private.titan_day_facts(p_user, p_from, p_to, p_created_after, p_cap) f;
$function$;

-- The active days among sessions the caller has already chosen (a match, an encounter, a quest).
create or replace function private.titan_active_day_count(p_logs uuid[])
returns integer
language sql
stable security definer
set search_path = ''
as $function$
  select count(*)::integer from (
    select 1 from public.training_logs l where l.id = any(p_logs)
     group by private.titan_session_day(l.date, l.details)
    having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details)))) d;
$function$;

create or replace function private.titan_eligible_sessions(p_uid uuid, p_from timestamptz, p_to timestamptz)
returns table(log_id uuid, sport text, day date, minutes numeric)
language sql
stable security definer
set search_path = ''
as $function$
  select l.id, l.sport, private.titan_session_day(l.date, l.details),
         private.titan_session_minutes(l.sport, l.unit, l.val, l.details)
  from public.training_logs l
  where l.user_id = p_uid and l.date >= p_from and l.date < p_to and l.val > 0
    and l.archived_at is null and l.is_suspicious is not true
    and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
    and l.details ->> 'serverReward' = 'true' and coalesce(l.details ->> 'historical', 'false') <> 'true'
    and not exists (select 1 from private.titan_reward_holds h where h.log_id = l.id and h.status in ('held', 'cancelled'));
$function$;

revoke all on function private.titan_user_zone(uuid), private.titan_user_today(uuid), private.titan_day_over(date, uuid),
  private.titan_counted_sessions(uuid, timestamptz, timestamptz, timestamptz), private.titan_day_facts(uuid, timestamptz, timestamptz, timestamptz, numeric),
  private.titan_day_totals(uuid, date, date, timestamptz, numeric), private.titan_active_day_count(uuid[]) from public, anon, authenticated;


-- 4. What a player reads for themselves: cadence, quests, chapters, pace, achievements.
create or replace function private.titan_cadence_week(p_user uuid, p_week date)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  v_target integer;
  v_days integer;
begin
  select least(7, greatest(1, coalesce(nullif(p.game_state -> 'user' ->> 'weeklyGoalSessions', '')::integer, 3))) into v_target
    from public.profiles p where p.id = p_user;
  select count(*)::integer into v_days from private.titan_day_totals(p_user, p_week, p_week + 7) d where d.active;
  return jsonb_build_object('week', p_week, 'days', least(7, coalesce(v_days, 0)), 'target', coalesce(v_target, 3),
    'held', coalesce(v_days, 0) >= coalesce(v_target, 3),
    'claimed', exists (select 1 from private.titan_cadence_claims c where c.user_id = p_user and c.week_start = p_week),
    'reward', 50);
end;
$function$;

create or replace function public.titan_cadence_week_status_v1()
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_monday date := date_trunc('week', private.titan_user_today(v_uid))::date;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return jsonb_build_object('current', private.titan_cadence_week(v_uid, v_monday), 'previous', private.titan_cadence_week(v_uid, v_monday - 7));
end;
$function$;

create or replace function public.titan_cadence_week_claim_v1(p_week date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_monday date := date_trunc('week', private.titan_user_today(v_uid))::date;
  v_state jsonb;
  v_credits integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles p where p.id = v_uid and coalesce(p.is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if p_week is null or p_week not in (v_monday, v_monday - 7) then raise exception 'WEEK_NOT_CLAIMABLE' using errcode = '22023'; end if;
  -- One claim per account and week, even under two simultaneous taps.
  perform pg_advisory_xact_lock(hashtext('titan_cadence_claim:' || v_uid::text));
  v_state := private.titan_cadence_week(v_uid, p_week);
  if (v_state ->> 'claimed')::boolean then raise exception 'WEEK_ALREADY_CLAIMED' using errcode = '22023'; end if;
  if not (v_state ->> 'held')::boolean then raise exception 'WEEK_NOT_HELD' using errcode = '22023'; end if;
  insert into private.titan_cadence_claims (user_id, week_start, days, target, credits)
  values (v_uid, p_week, greatest(1, (v_state ->> 'days')::integer), (v_state ->> 'target')::integer, 50);
  update public.profiles set credits = coalesce(credits, 0) + 50 where id = v_uid returning credits into v_credits;
  return jsonb_build_object('week', p_week, 'credits', 50, 'balance', v_credits);
end;
$function$;

create or replace function private.titan_periodic_quests(p_uid uuid, p_now timestamptz)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  v_today date := (p_now at time zone private.titan_user_zone(p_uid))::date;
  v_week date := date_trunc('week', v_today)::date;
  v_month date := date_trunc('month', v_today)::date;
  v_next_month date := (date_trunc('month', v_today) + interval '1 month')::date;
  v_from timestamptz := ((least(v_week - 56, (v_month - interval '3 months')::date, v_today - 90))::timestamp at time zone 'UTC') - interval '1 day';
  v_to timestamptz := ((greatest(v_week + 7, v_next_month))::timestamp at time zone 'UTC') + interval '1 day';
  v_s jsonb;   -- admissible sessions of the window, read once; « on »: their day is an active one
  v_wk jsonb;  -- eight complete weeks before this one
  v_mo jsonb;  -- three complete months before this one
  v_sessions8 integer; v_active_weeks integer; v_recent2 integer; v_med_days numeric; v_med_min numeric; v_base_days integer; v_stable boolean;
  v_kind text; v_target jsonb; v_progress jsonb; v_complete boolean; v_focus jsonb;
  v_w_days integer; v_w_minutes numeric; v_w_long integer;
  v_week_q jsonb; v_month_q jsonb;
  v_m_sports integer; v_m_days integer; v_m_med_sports numeric; v_m_med_days numeric; v_sports90 integer; v_m_ok boolean; v_m_target integer; v_m_active boolean;
  v_weeks_claimed integer; v_months_claimed integer;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', log_id, 'sport', sport, 'day', day, 'min', minutes, 'on', active)), '[]'::jsonb) into v_s
    from (select e.*, private.titan_day_is_active(sum(e.minutes) over (partition by e.day)) as active from private.titan_eligible_sessions(p_uid, v_from, v_to) e) e;

  select coalesce(jsonb_agg(jsonb_build_object('k', g.k, 'days', w.days, 'minutes', w.minutes, 'sessions', w.sessions) order by g.k), '[]'::jsonb) into v_wk
    from generate_series(1, 8) g(k)
    cross join lateral (
      select count(distinct s.day) filter (where s."on")::integer as days, coalesce(sum(s.min), 0) as minutes, count(s.id)::integer as sessions
      from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric, "on" boolean)
      where s.day >= v_week - 7 * g.k and s.day < v_week - 7 * g.k + 7) w;

  select coalesce(sum(w.sessions), 0), count(*) filter (where w.k <= 4 and w.days > 0)
    into v_sessions8, v_active_weeks from jsonb_to_recordset(v_wk) w(k integer, days integer, minutes numeric, sessions integer);
  select coalesce(sum(w.sessions), 0) into v_recent2 from jsonb_to_recordset(v_wk) w(k integer, days integer, minutes numeric, sessions integer) where w.k <= 2;
  select percentile_cont(0.5) within group (order by w.days), percentile_cont(0.5) within group (order by w.minutes) into v_med_days, v_med_min
    from jsonb_to_recordset(v_wk) w(k integer, days integer, minutes numeric, sessions integer) where w.k <= 4;
  select coalesce(jsonb_agg(f.sport order by f.m desc), '[]'::jsonb) into v_focus from (
    select s.sport, sum(s.min) as m from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric)
    where s.day >= v_week - 56 and s.day < v_week + 7 group by s.sport having count(*) >= 2 order by sum(s.min) desc limit 3) f;
  select count(distinct s.day) filter (where s."on")::integer, coalesce(sum(s.min), 0) into v_w_days, v_w_minutes
    from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric, "on" boolean) where s.day >= v_week and s.day < v_week + 7;

  if v_sessions8 < 2 or v_active_weeks < 2 then
    v_kind := 'starter';
    v_target := jsonb_build_object('sessions', 1, 'minSessionMinutes', 15);
    select count(*)::integer into v_w_long from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric) where s.day >= v_week and s.day < v_week + 7 and s.min >= 15;
    v_progress := jsonb_build_object('sessions', v_w_long); v_complete := v_w_long >= 1;
  elsif v_recent2 = 0 then
    v_kind := 'return';
    v_target := jsonb_build_object('sessions', 1, 'minSessionMinutes', 20);
    select count(*)::integer into v_w_long from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric) where s.day >= v_week and s.day < v_week + 7 and s.min >= 20;
    v_progress := jsonb_build_object('sessions', v_w_long); v_complete := v_w_long >= 1;
  else
    v_base_days := greatest(1, least(5, round(coalesce(v_med_days, 1))::integer));
    select coalesce(bool_and(w.days >= v_base_days), false) into v_stable
      from jsonb_to_recordset(v_wk) w(k integer, days integer, minutes numeric, sessions integer) where w.k <= 3;
    if v_base_days >= 2 and v_stable and extract(week from v_week)::integer % 3 = 0 and coalesce(v_med_min, 0) > 0 then
      v_kind := 'progress';
      v_target := jsonb_build_object('minutes', greatest(30, (ceil(least(v_med_min * 1.10, v_med_min + 60) / 5) * 5)::integer));
      v_progress := jsonb_build_object('minutes', round(v_w_minutes)::integer); v_complete := v_w_minutes >= (v_target ->> 'minutes')::numeric;
    else
      v_kind := 'constancy';
      v_target := jsonb_build_object('days', v_base_days);
      v_progress := jsonb_build_object('days', v_w_days); v_complete := v_w_days >= v_base_days;
    end if;
  end if;
  v_week_q := jsonb_build_object('scope', 'week', 'period_start', v_week, 'period_end', v_week + 6, 'kind', v_kind, 'target', v_target, 'progress', v_progress,
    'complete', v_complete, 'focus', v_focus,
    'claimed', exists (select 1 from private.titan_periodic_quest_claims c where c.user_id = p_uid and c.scope = 'week' and c.period_start = v_week));

  -- Month: variety already practised, or regularity for a single-sport player.
  select count(distinct s.sport)::integer, count(distinct s.day) filter (where s."on")::integer into v_m_sports, v_m_days
    from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric, "on" boolean) where s.day >= v_month and s.day < v_next_month;
  select count(distinct s.sport)::integer into v_sports90 from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric) where s.day > v_today - 90 and s.day <= v_today;
  select coalesce(jsonb_agg(jsonb_build_object('k', g.k, 'sports', m.sports, 'days', m.days) order by g.k), '[]'::jsonb) into v_mo
    from generate_series(1, 3) g(k)
    cross join lateral (
      select count(distinct s.sport)::integer as sports, count(distinct s.day) filter (where s."on")::integer as days
      from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric, "on" boolean)
      where s.day >= (v_month - make_interval(months => g.k))::date and s.day < (v_month - make_interval(months => g.k - 1))::date) m;
  select percentile_cont(0.5) within group (order by m.sports), percentile_cont(0.5) within group (order by m.days) into v_m_med_sports, v_m_med_days
    from jsonb_to_recordset(v_mo) m(k integer, sports integer, days integer);
  select coalesce(bool_and(m.sports >= 2), false), coalesce(bool_or(m.days > 0), false) into v_m_ok, v_m_active
    from jsonb_to_recordset(v_mo) m(k integer, sports integer, days integer) where m.days > 0;
  if v_sports90 >= 2 and v_m_ok and v_m_active then
    v_m_target := least(3, greatest(2, round(v_m_med_sports)::integer), v_sports90);
    v_month_q := jsonb_build_object('scope', 'month', 'period_start', v_month, 'period_end', v_next_month - 1, 'kind', 'multisport',
      'target', jsonb_build_object('sports', v_m_target), 'progress', jsonb_build_object('sports', v_m_sports), 'complete', v_m_sports >= v_m_target);
  else
    v_m_target := greatest(4, least(12, round(coalesce(v_m_med_days, 0))::integer));
    v_month_q := jsonb_build_object('scope', 'month', 'period_start', v_month, 'period_end', v_next_month - 1, 'kind', 'regularity',
      'target', jsonb_build_object('days', v_m_target), 'progress', jsonb_build_object('days', v_m_days), 'complete', v_m_days >= v_m_target);
  end if;
  v_month_q := v_month_q || jsonb_build_object('claimed', exists (select 1 from private.titan_periodic_quest_claims c where c.user_id = p_uid and c.scope = 'month' and c.period_start = v_month));

  select count(*) filter (where scope = 'week'), count(*) filter (where scope = 'month') into v_weeks_claimed, v_months_claimed
    from private.titan_periodic_quest_claims where user_id = p_uid;
  return jsonb_build_object('version', 1, 'week', v_week_q, 'month', v_month_q, 'souvenirs', jsonb_build_object('weeks', v_weeks_claimed, 'months', v_months_claimed));
end;
$function$;

create or replace function public.titan_chapters_v1()
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'startsOn', c.starts_on, 'endsOn', c.ends_on, 'open', c.ends_on is null,
        'days', s.days, 'minutes', s.minutes, 'sessions', s.sessions) order by c.starts_on desc)
    from private.titan_life_chapters c
    cross join lateral (
      select count(*) filter (where d.active)::integer as days, coalesce(round(sum(d.minutes)), 0)::integer as minutes, coalesce(sum(d.sessions), 0)::integer as sessions
      from private.titan_day_totals(v_uid, c.starts_on, coalesce(c.ends_on + 1, 'infinity'::date), '-infinity'::timestamptz, 1440) d
    ) s
    where c.user_id = v_uid), '[]'::jsonb);
end;
$function$;

create or replace function private.titan_practice_30d(p_user uuid)
returns jsonb
language sql
stable security definer
set search_path = ''
as $function$
  select jsonb_build_object('minutes', coalesce(round(sum(d.minutes))::integer, 0), 'days', count(*) filter (where d.active)::integer)
  from private.titan_day_facts(p_user, now() - interval '30 days', now()) d;
$function$;

create or replace function private.titan_fair_score(p_user uuid, p_sport text default null::text)
returns table(score integer, active_days integer, recent_minutes integer, previous_minutes integer, progress_pct integer)
language sql
stable security definer
set search_path = public, pg_temp
as $function$
  with t as materialized (select private.titan_user_today(p_user) as today), per_day as (
    select s.day, private.titan_day_is_active(sum(s.minutes)) as active, least(90, sum(s.effort_minutes)) as minutes
      from t, private.titan_counted_sessions(p_user, ((t.today - 27)::timestamp at time zone 'UTC') - interval '1 day', 'infinity'::timestamptz, '-infinity'::timestamptz) s
     where s.day >= t.today - 27 and (p_sport is null or s.sport = p_sport)
     group by 1
  ), agg as (
    select count(*) filter (where active)::integer as days,
           coalesce(sum(minutes) filter (where day > (select today from t) - 14), 0) as recent,
           coalesce(sum(minutes) filter (where day <= (select today from t) - 14), 0) as previous
      from per_day
  )
  select round(100 * (0.6 * least(1, a.days / 12.0) + 0.4 * greatest(0, least(1, (a.recent - a.previous) / greatest(a.previous, 60)))))::integer,
         a.days, round(a.recent)::integer, round(a.previous)::integer,
         round(100 * greatest(0, least(1, (a.recent - a.previous) / greatest(a.previous, 60))))::integer
    from agg a where a.days > 0;
$function$;

create or replace function public.titan_claim_achievement(p_achievement_id text)
returns table(achievement_id text, unlocked boolean, reward_credits integer, credits_after integer)
language plpgsql
security definer
set search_path = ''
as $function$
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
 reward:=case when a.id='support_elite' then 0 else least(5000,greatest(0,coalesce(a.reward_credits,0))) end;
 insert into public.user_achievements(user_id,achievement_id,unlocked_at) values(u,a.id,now())
 on conflict do nothing returning true into inserted;
 if coalesce(inserted,false) then
  update public.profiles set credits=coalesce(credits,0)+reward where id=u returning * into p;
 else reward:=0;
 end if;
 return query select a.id,coalesce(inserted,false),reward,coalesce(p.credits,0);
end $function$;


-- 5. What several players share. The week of a guild, a club, a faction or a common goal turns at midnight in Paris for everybody; a session
-- counts on its own day. « Created since » leaves one day more, for the zones ahead of Paris.
create or replace function public.titan_guild_week()
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_from timestamptz := v_monday::timestamp at time zone 'Europe/Paris';
  v_members jsonb;
  v_total numeric;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select g.* into v_guild from public.guild_members gm join public.guilds g on g.id = gm.guild_id where gm.user_id = v_uid limit 1;
  if v_guild.id is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'name', x.name, 'role', x.role, 'minutes', round(x.minutes), 'days', x.days) order by x.minutes desc), '[]'::jsonb),
         coalesce(sum(x.minutes), 0)
    into v_members, v_total
    from (
      select gm.user_id, gm.role, coalesce(p.username, 'Athlète') as name,
             coalesce(sum(d.minutes), 0) as minutes, count(*) filter (where d.active)::integer as days
      from public.guild_members gm
      left join public.profiles p on p.id = gm.user_id
      left join lateral private.titan_day_totals(gm.user_id, v_monday, v_monday + 7, v_from - interval '1 day') d on true
      where gm.guild_id = v_guild.id
      group by gm.user_id, gm.role, p.username
    ) x;
  return jsonb_build_object('guild_id', v_guild.id, 'week_start', v_from, 'target', v_guild.weekly_effort_target,
    'minutes', round(v_total), 'members', v_members);
end;
$function$;

create or replace function public.titan_guild_history_v1(p_weeks integer default 12)
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_weeks integer := least(greatest(coalesce(p_weeks, 12), 1), 26);
  v_monday date := (date_trunc('week', now() at time zone 'Europe/Paris'))::date;
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select g.* into v_guild from public.guild_members gm join public.guilds g on g.id = gm.guild_id where gm.user_id = v_uid limit 1;
  if v_guild.id is null then return null; end if;
  with days as (
    select (d.day - ((extract(isodow from d.day)::integer) - 1))::date as week, d.minutes
    from public.guild_members gm
    cross join lateral private.titan_day_totals(gm.user_id, v_monday - 7 * v_weeks, v_monday) d
    where gm.guild_id = v_guild.id
  ), weeks as (
    select (v_monday - 7 * k)::date as week from generate_series(1, v_weeks) k
  )
  select coalesce(jsonb_agg(jsonb_build_object('week', w.week, 'minutes', round(coalesce(t.minutes, 0)), 'held', coalesce(t.minutes, 0) >= v_guild.weekly_effort_target) order by w.week), '[]'::jsonb)
    into v_rows
    from weeks w left join (select week, sum(minutes) as minutes from days group by week) t on t.week = w.week;
  return jsonb_build_object('target', v_guild.weekly_effort_target, 'weeks', v_rows,
    'held', (select count(*) from jsonb_array_elements(v_rows) e where (e ->> 'held')::boolean),
    'bestStreak', (select coalesce(max(n), 0) from (
        select count(*) as n from (
          select (e ->> 'held')::boolean as held, ord - row_number() over (partition by (e ->> 'held')::boolean order by ord) as grp
          from jsonb_array_elements(v_rows) with ordinality as x(e, ord)) s
        where held group by grp) r));
end;
$function$;

create or replace function public.titan_get_my_guild()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_members jsonb := '[]'::jsonb;
  v_messages jsonb := '[]'::jsonb;
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_week_sessions integer := 0;
  v_progress integer := 0;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  select g.* into v_guild
  from public.guild_members gm
  join public.guilds g on g.id = gm.guild_id
  where gm.user_id = v_uid
  order by gm.joined_at asc
  limit 1;

  if v_guild.id is null then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', gm.user_id,
    'name', coalesce(p.username, 'Agent'),
    'role', gm.role,
    'level', coalesce(p.level, 1),
    'avatar', p.avatar,
    'joined_at', gm.joined_at
  ) order by case gm.role when 'owner' then 0 when 'officer' then 1 else 2 end, gm.joined_at), '[]'::jsonb)
  into v_members
  from public.guild_members gm
  left join public.profiles p on p.id = gm.user_id
  where gm.guild_id = v_guild.id;

  select count(*)::integer into v_week_sessions
  from public.training_logs tl
  where tl.user_id in (
    select gm.user_id from public.guild_members gm where gm.guild_id = v_guild.id
  )
  and tl.date >= (v_monday::timestamp at time zone 'UTC') - interval '1 day' and private.titan_session_day(tl.date, tl.details) >= v_monday;

  v_progress := least(100, round((v_week_sessions::numeric / greatest(1, coalesce(v_guild.weekly_target, 5))) * 100)::integer);

  select coalesce(jsonb_agg(row_to_json(msg)::jsonb order by msg.created_at asc), '[]'::jsonb)
  into v_messages
  from (
    select id, guild_id, sender_id, sender_name, content, 'guild'::text as channel, created_at
    from public.guild_messages
    where guild_id = v_guild.id
      and hidden is false
    order by created_at desc
    limit 80
  ) msg;

  return jsonb_build_object(
    'id', v_guild.id,
    'code', v_guild.code,
    'name', v_guild.name,
    'motto', coalesce(v_guild.motto, ''),
    'owner_id', v_guild.owner_id,
    'level', coalesce(v_guild.level, 1),
    'xp', coalesce(v_guild.xp, 0),
    'weeklyTarget', coalesce(v_guild.weekly_target, 5),
    'weekSessions', v_week_sessions,
    'progress', v_progress,
    'members', v_members,
    'messages', v_messages,
    'logs', coalesce(v_guild.chat_history, '[]'::jsonb)
  );
end;
$function$;

create or replace function public.titan_club_week_v1(p_club uuid)
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_c private.titan_clubs%rowtype;
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_from timestamptz := v_monday::timestamp at time zone 'Europe/Paris';
  v_minutes numeric := 0;
  v_active integer := 0;
  v_members integer := 0;
  v_role text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select m.role into v_role from private.titan_club_members m join private.titan_clubs c on c.id = m.club_id
   where m.club_id = p_club and m.user_id = v_uid and c.archived_at is null;
  if v_role is null then raise exception 'CLUB_NOT_FOUND' using errcode = 'P0002'; end if;
  select * into v_c from private.titan_clubs where id = p_club;
  select count(*)::integer, coalesce(sum(x.minutes), 0), count(*) filter (where x.active)::integer into v_members, v_minutes, v_active
    from (select t.minutes, t.active from private.titan_club_members m
            cross join lateral (select coalesce(sum(d.minutes), 0) as minutes, coalesce(bool_or(d.active), false) as active
              from private.titan_day_totals(m.user_id, v_monday, v_monday + 7, greatest(v_from - interval '1 day', m.joined_at)) d) t
           where m.club_id = p_club) x;
  -- Totals from 3 members only (header, point 4): below, they would give away another member's minutes.
  return jsonb_build_object('club', p_club, 'weekStart', v_from, 'goal', v_c.weekly_goal, 'minutes', case when v_members >= 3 then round(v_minutes) end,
    'members', v_members, 'active', case when v_members >= 3 then v_active end, 'canSet', v_role = 'admin');
end;
$function$;

create or replace function public.titan_faction_v1()
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_from timestamptz := v_monday::timestamp at time zone 'Europe/Paris';
  v_me private.titan_faction_members%rowtype;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_me from private.titan_faction_members where user_id = v_uid;
  return jsonb_build_object(
    'mine', v_me.faction_key,
    'joinedAt', case when v_me.faction_key is null then null else v_me.joined_at end,
    'canChangeAt', case when v_me.user_id is null or v_me.changed_at is null then null else greatest(v_me.changed_at + interval '30 days', now()) end,
    'factions', (select jsonb_agg(jsonb_build_object('key', f.key, 'name', f.name, 'motto', f.motto, 'emblem', f.emblem,
        'members', case when s.n >= 5 then s.n else null end,
        'minutes', case when s.n >= 5 then s.minutes else null end) order by f.sort_order)
      from private.titan_factions f
      cross join lateral (
        select (select count(*) from private.titan_faction_members m where m.faction_key = f.key)::integer as n,
               (select coalesce(sum(c.minutes), 0)::integer
                  from (select m.user_id, m.joined_at from private.titan_faction_members m where m.faction_key = f.key order by m.joined_at limit 5000) m
                  cross join lateral (select coalesce(sum(d.minutes), 0) as minutes from private.titan_day_totals(m.user_id, v_monday, v_monday + 7, greatest(m.joined_at, v_from - interval '1 day')) d) c) as minutes) s));
end;
$function$;

create or replace function public.titan_common_quest_v1()
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_week date := (date_trunc('week', now() at time zone 'Europe/Paris'))::date;
  v_q private.titan_common_quests%rowtype;
  v_to timestamptz;
  v_total numeric := 0;
  v_mine numeric := 0;
  v_members integer;
  v_joined boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_q from private.titan_common_quests where week_start between v_week - 7 and v_week order by week_start desc limit 1;
  if not found then return null; end if;
  v_to := (v_q.week_start + 7)::timestamp at time zone 'Europe/Paris';
  select count(*)::integer into v_members from private.titan_common_quest_members m where m.quest_id = v_q.id;
  select exists (select 1 from private.titan_common_quest_members m where m.quest_id = v_q.id and m.user_id = v_uid) into v_joined;
  select coalesce(sum(c.minutes), 0), coalesce(sum(c.minutes) filter (where c.user_id = v_uid), 0) into v_total, v_mine
    from (select m.user_id, (select coalesce(sum(d.minutes), 0) from private.titan_day_totals(m.user_id, v_q.week_start, v_q.week_start + 7, m.joined_at) d) as minutes
            from (select * from private.titan_common_quest_members where quest_id = v_q.id order by joined_at limit 5000) m) c;
  return jsonb_build_object('id', v_q.id, 'title', v_q.title, 'detail', v_q.detail, 'weekStart', v_q.week_start, 'endsAt', v_to,
    'target', v_q.target_minutes, 'minutes', round(v_total), 'members', v_members, 'joined', v_joined, 'mine', round(v_mine),
    'state', case when v_total >= v_q.target_minutes then 'done' when now() >= v_to then 'closed' else 'open' end);
end;
$function$;

create or replace function public.titan_world_goal_v1()
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_g private.titan_world_goals%rowtype;
  v_to timestamptz;
  v_total numeric := 0;
  v_mine numeric := 0;
  v_members integer;
  v_joined boolean;
  v_level integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_g from private.titan_world_goals where starts_on <= v_today and ends_on + 7 >= v_today order by starts_on desc limit 1;
  if not found then return null; end if;
  v_to := (v_g.ends_on + 1)::timestamp at time zone 'Europe/Paris';
  select count(*)::integer into v_members from private.titan_world_goal_members m where m.goal_id = v_g.id;
  select exists (select 1 from private.titan_world_goal_members m where m.goal_id = v_g.id and m.user_id = v_uid) into v_joined;
  select coalesce(sum(c.minutes), 0), coalesce(sum(c.minutes) filter (where c.user_id = v_uid), 0) into v_total, v_mine
    from (select m.user_id, (select coalesce(sum(d.minutes), 0) from private.titan_day_totals(m.user_id, v_g.starts_on, v_g.ends_on + 1, m.joined_at) d) as minutes
            from (select * from private.titan_world_goal_members where goal_id = v_g.id order by joined_at limit 5000) m) c;
  v_level := case when v_total >= v_g.level3 then 3 when v_total >= v_g.level2 then 2 when v_total >= v_g.level1 then 1 else 0 end;
  return jsonb_build_object('id', v_g.id, 'title', v_g.title, 'detail', v_g.detail, 'startsOn', v_g.starts_on, 'endsOn', v_g.ends_on,
    'levels', jsonb_build_array(v_g.level1, v_g.level2, v_g.level3), 'minutes', round(v_total), 'members', v_members, 'joined', v_joined, 'mine', round(v_mine),
    'level', v_level, 'state', case when now() >= v_to then 'closed' when v_today < v_g.starts_on then 'upcoming' else 'open' end);
end;
$function$;

create or replace function public.titan_social_overview()
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_code text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_me from public.profiles where id = v_uid;
  v_code := v_me.friend_code;
  if v_code is null or v_code !~ '^TN-[A-Z2-9]{4,8}$' then
    v_code := public.titan_generate_friend_code();
    update public.profiles set friend_code = v_code where id = v_uid;
  end if;
  return jsonb_build_object(
    'me', jsonb_build_object('id', v_uid, 'friend_code', v_code, 'findable', coalesce((v_me.privacy ->> 'publicProfile')::boolean, false)),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name', coalesce(p.username, 'Athlète'),
        'avatar', coalesce(ap.avatar, 'scout'),
        'level', case when coalesce((p.privacy ->> 'showStats')::boolean, false) then p.level end,
        'week_days', case when coalesce((p.privacy ->> 'showStats')::boolean, false) then (
          -- Their own week, on their own clock: the days their cadence shows.
          select count(*) from (
            select 1 from (select date_trunc('week', private.titan_user_today(p.id))::date as monday) w
            join public.training_logs l on l.user_id = p.id and l.archived_at is null and l.is_suspicious is not true
              and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
              and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
            where private.titan_session_day(l.date, l.details) >= w.monday
            group by private.titan_session_day(l.date, l.details)
            having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details)))) d) end,
        'last_active', case when coalesce((p.privacy ->> 'socialPresence')::boolean, false) then (
          select private.titan_session_day(l.date, l.details) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and l.date <= now() order by l.date desc limit 1) end
      ) order by p.username)
      from public.friendships f
      join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
      left join public.adventure_profiles ap on ap.user_id = p.id
      where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and coalesce(f.status, 'accepted') = 'accepted'
        and not coalesce(p.is_suspended, false)
        and private.titan_are_friends(v_uid, p.id)), '[]'::jsonb),
    'requests_in', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_1
      left join public.adventure_profiles ap on ap.user_id = p.id
      where f.user_id_2 = v_uid and f.status = 'pending' and not coalesce(p.is_suspended, false)
        and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'requests_out', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_2
      where f.user_id_1 = v_uid and f.status = 'pending' and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'moments', coalesce((
      select jsonb_agg(m.j order by m.created_at desc) from (
        select mo.created_at, jsonb_build_object(
          'id', mo.id, 'kind', mo.kind, 'title', mo.title, 'detail', mo.detail, 'sport', mo.sport,
          'created_at', mo.created_at, 'mine', mo.user_id = v_uid, 'visibility', mo.visibility,
          'author', jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout')),
          'cheers', (select count(*) from public.titan_moment_cheers c where c.moment_id = mo.id),
          'cheered', exists (select 1 from public.titan_moment_cheers c where c.moment_id = mo.id and c.user_id = v_uid)) as j
        from public.titan_moments mo
        join public.profiles p on p.id = mo.user_id
        left join public.adventure_profiles ap on ap.user_id = p.id
        where not mo.hidden and mo.created_at > now() - interval '30 days'
          and (mo.user_id = v_uid or (mo.visibility = 'friends' and private.titan_are_friends(v_uid, mo.user_id)))
        order by mo.created_at desc limit 40) m), '[]'::jsonb),
    'challenges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'metric', c.metric, 'sport', c.sport, 'target', c.target,
        'starts_at', c.starts_at, 'ends_at', c.ends_at, 'mine', c.creator_id = v_uid, 'my_status', me.status,
        'status', case when now() > c.ends_at then 'ended' else 'active' end,
        -- A member is named (id, name, progress) only for themselves, for their accepted, unblocked friends, and for the two players
        -- of an invitation link (the one who created it and the one who used it both agreed to that duel, unless one has since
        -- blocked the other); everyone else is a nameless participant: same keys, no id, no progress.
        'members', (select coalesce(jsonb_agg(
            case when v.shown then jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'status', mm.status,
                   'progress', case when mm.status = 'joined' then private.titan_challenge_progress(c.id, mm.user_id) end)
                 else jsonb_build_object('id', null, 'name', 'Participant', 'status', mm.status, 'progress', null) end
            order by v.shown desc, case when v.shown then p.username end, mm.status), '[]'::jsonb)
          from public.titan_challenge_members mm join public.profiles p on p.id = mm.user_id
          cross join lateral (select (mm.user_id = v_uid or private.titan_are_friends(v_uid, mm.user_id) or (
              exists (select 1 from private.titan_challenge_invites i
                       where i.challenge_id = c.id and i.used_at is not null
                         and ((i.created_by = v_uid and i.used_by = mm.user_id) or (i.created_by = mm.user_id and i.used_by = v_uid)))
              and not exists (select 1 from public.titan_user_blocks k
                               where (k.blocker_id = v_uid and k.blocked_id = mm.user_id) or (k.blocker_id = mm.user_id and k.blocked_id = v_uid)))) as shown) v
          where mm.challenge_id = c.id and mm.status in ('joined', 'invited'))
      ) order by c.ends_at desc)
      from public.titan_challenges c
      join public.titan_challenge_members me on me.challenge_id = c.id and me.user_id = v_uid and me.status in ('joined', 'invited')
      where c.ends_at > now() - interval '14 days' and c.kind = 'individual'), '[]'::jsonb),
    'expedition', public.titan_expedition_board(null),
    'guild', public.titan_guild_week()
  );
end;
$function$;

create or replace function public.titan_social_digest_v1(p_since timestamptz default NULL::timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_since timestamptz;
  v_cordees jsonb;
  v_duo jsonb;
  v_friends integer;
  v_active28 integer;
  v_running integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  v_since := least(now() - interval '1 hour', greatest(now() - interval '30 days', coalesce(p_since, now() - interval '7 days')));
  -- Cordées first (this settles a summit that is due), then the Duo (this closes a lapsed pairing and keeps its result).
  v_cordees := coalesce(public.titan_cordees_v1() -> 'cordees', '[]'::jsonb);
  v_duo := case when to_regprocedure('public.titan_buddy_v1()') is not null then public.titan_buddy_v1() else null end;
  select count(*)::integer into v_friends
    from public.friendships f
   where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and f.status = 'accepted'
     and private.titan_are_friends(f.user_id_1, f.user_id_2);
  select count(*)::integer into v_active28 from private.titan_day_facts(v_uid, now() - interval '28 days', now() + interval '1 minute') d where d.active;
  select count(*)::integer into v_running from jsonb_array_elements(v_cordees) c where c->>'status' = 'active' and c->>'myStatus' = 'joined';
  return jsonb_build_object(
    'since', v_since,
    'requestsIn', (select count(*) from public.friendships f where f.user_id_2 = v_uid and f.status = 'pending'
                     and f.created_at > now() - interval '30 days' and f.created_at > v_since),
    'cheersReceived', (select count(*) from public.titan_moment_cheers c join public.titan_moments m on m.id = c.moment_id
                         where m.user_id = v_uid and c.created_at > v_since and private.titan_are_friends(v_uid, c.user_id)),
    'friendMoments', jsonb_build_object(
      'count', (select count(*) from public.titan_moments m
                 where m.user_id <> v_uid and m.visibility = 'friends' and not m.hidden and m.created_at > v_since and private.titan_are_friends(v_uid, m.user_id)),
      'latest', coalesce((select jsonb_agg(x.j order by x.at desc) from (
          select m.created_at as at, jsonb_build_object('id', m.id, 'kind', m.kind, 'title', m.title, 'at', m.created_at,
                   'author', coalesce(nullif(p.username, ''), 'Athlète')) as j
            from public.titan_moments m join public.profiles p on p.id = m.user_id
           where m.user_id <> v_uid and m.visibility = 'friends' and not m.hidden and m.created_at > v_since and private.titan_are_friends(v_uid, m.user_id)
           order by m.created_at desc limit 3) x), '[]'::jsonb)),
    -- Only friends who allow it (privacy.socialPresence) and only that they were active, never what, where or how much.
    'friendsActive', coalesce((select jsonb_agg(x.name order by x.name) from (
        select distinct coalesce(nullif(p.username, ''), 'Athlète') as name
          from public.friendships f
          join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
         where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and f.status = 'accepted' and private.titan_are_friends(v_uid, p.id)
           and not coalesce(p.is_suspended, false) and coalesce((p.privacy ->> 'socialPresence')::boolean, false)
           and exists (select 1 from private.titan_confirmed_sessions(p.id, v_since, now() + interval '1 minute', '-infinity'::timestamptz))
         limit 8) x), '[]'::jsonb),
    'cordees', coalesce((select jsonb_agg(jsonb_build_object('id', c->>'id', 'route', c->>'route', 'status', c->>'status', 'myStatus', c->>'myStatus',
                 'percent', (c->>'percent')::integer, 'camps', (c->>'camps')::integer, 'total', (c->>'total')::integer, 'target', (c->>'target')::integer,
                 'mine', (c->'me'->>'counted')::integer, 'earned', (c->>'earned')::boolean,
                 'summitedSince', c->>'status' = 'summited' and (c->>'summitedAt')::timestamptz > v_since, 'endsAt', c->>'endsAt',
                 -- V1.8.3: the finished cordée a new one follows (its route only).
                 'follows', case when jsonb_typeof(c->'follows') = 'object' then c->'follows'->>'route' end))
               from jsonb_array_elements(v_cordees) c where c->>'myStatus' in ('joined', 'invited')), '[]'::jsonb),
    -- V1.8.3: finished cordées whose group is setting off again, only when one proposal waits for my answer or I proposed one.
    'suites', coalesce((select jsonb_agg(jsonb_build_object('id', c->>'id', 'route', c->>'route',
                 'waiting', (c->'suite'->>'waiting')::integer, 'choice', (c->'suite'->>'choice')::boolean,
                 'proposals', (select coalesce(jsonb_agg(jsonb_build_object('id', p->>'id', 'route', p->>'route', 'pace', p->>'pace', 'days', (p->>'days')::integer,
                                  'status', p->>'status', 'mine', (p->>'mine')::boolean, 'by', p->'by'->>'name', 'myAnswer', p->>'myAnswer',
                                  'yes', (p->>'yes')::integer, 'eligible', (p->>'eligible')::integer, 'turn', p->'turn')), '[]'::jsonb)
                                 from jsonb_array_elements(c->'suite'->'proposals') p where p->>'status' in ('open', 'started') and jsonb_array_length(p->'turn') > 0)))
               from jsonb_array_elements(v_cordees) c
              where jsonb_typeof(c->'suite') = 'object'
                and exists (select 1 from jsonb_array_elements(c->'suite'->'proposals') p where p->>'status' in ('open', 'started') and jsonb_array_length(p->'turn') > 0)), '[]'::jsonb),
    'duo', case
      when v_duo is null then null
      when v_duo->>'status' = 'active' then jsonb_build_object('status', 'active', 'partner', v_duo->'partner'->>'name', 'together', (v_duo->>'together')::integer,
             'target', (v_duo->>'target')::integer, 'daysLeft', (v_duo->>'daysLeft')::integer)
      when v_duo->>'status' = 'pending' and v_duo->>'role' = 'invitee' then jsonb_build_object('status', 'invited', 'partner', v_duo->'partner'->>'name')
      when v_duo->'last' is not null and v_duo->'last' <> 'null'::jsonb and ((v_duo->'last'->>'endsOn')::date + 1)::timestamp at time zone 'Europe/Paris' > v_since
        then jsonb_build_object('status', 'finished', 'partner', v_duo->'last'->'partner'->>'name', 'together', (v_duo->'last'->>'together')::integer,
             'target', (v_duo->'last'->>'target')::integer, 'reached', (v_duo->'last'->>'reached')::boolean)
      else null end,
    'challengesEnded', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'reached', r.reached) order by c.ends_at desc)
        from public.titan_challenges c
        join public.titan_challenge_members m on m.challenge_id = c.id and m.user_id = v_uid and m.status = 'joined'
        left join private.titan_challenge_results r on r.challenge_id = c.id and r.user_id = v_uid
       where c.kind = 'individual' and c.ends_at > v_since and c.ends_at <= now()), '[]'::jsonb),
    -- Shared memories: the last summits one took part in, more than a week ago.
    'memories', coalesce((select jsonb_agg(x.j order by x.at desc) from (
        select c.summited_at as at, jsonb_build_object('id', c.id, 'route', c.route, 'summitedAt', c.summited_at,
                 'members', (select count(*) from private.titan_challenge_results y where y.challenge_id = c.id)) as j
          from public.titan_challenges c join private.titan_challenge_results r on r.challenge_id = c.id and r.user_id = v_uid and r.reached
         where c.kind = 'cordee' and c.summited_at is not null and c.summited_at < now() - interval '7 days'
         order by c.summited_at desc limit 3) x), '[]'::jsonb),
    -- V1.8.6: the club meetings that ask for an answer (closed flag: none).
    'agenda', private.titan_club_agenda_digest(v_uid, v_since),
    -- One suggestion, only when it can help: a pace that fits the last 28 days (never more than what was done), solo or with friends.
    'suggestion', case when v_running = 0 then jsonb_build_object('kind', 'cordee', 'activeDays28', v_active28,
        'pace', case when v_active28 >= 16 then 'soutenue' when v_active28 >= 8 then 'reguliere' else 'douce' end, 'friends', v_friends)
      else null end
  );
end;
$function$;


-- 6. Pairs and seasons, whose last day is a calendar day. Their result is frozen once that day is over for everybody in it, never while a
-- player further west can still train: a few hours after midnight in Paris at most (the last zone ends its day at 13:00 or 14:00 there).
create or replace function private.titan_buddy_days(p_user uuid, p_from date, p_to date, p_since timestamptz)
returns integer
language sql
stable security definer
set search_path = public, pg_temp
as $function$
  select count(*)::integer from private.titan_day_totals(p_user, p_from, p_to + 1, p_since) d where d.active;
$function$;

create or replace function private.titan_buddy_live(p_id uuid)
returns boolean
language sql
stable security definer
set search_path = public, pg_temp
as $function$
  select exists (
    select 1 from private.titan_buddies b
     where b.id = p_id and b.status in ('pending', 'active')
       and (b.ends_on is null or not (private.titan_day_over(b.ends_on, b.inviter_id) and private.titan_day_over(b.ends_on, b.invitee_id)))
       and private.titan_are_friends(b.inviter_id, b.invitee_id)
       and not exists (select 1 from public.profiles p where p.id in (b.inviter_id, b.invitee_id) and coalesce(p.is_suspended, false)));
$function$;

create or replace function private.titan_buddy_close(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_b private.titan_buddies%rowtype;
  v_a integer; v_i integer;
begin
  select * into v_b from private.titan_buddies where id = p_id and status in ('pending', 'active') for update;
  if not found then return; end if;
  if v_b.status = 'active' and private.titan_day_over(v_b.ends_on, v_b.inviter_id) and private.titan_day_over(v_b.ends_on, v_b.invitee_id)
     and private.titan_are_friends(v_b.inviter_id, v_b.invitee_id) then
    v_a := private.titan_buddy_days(v_b.inviter_id, v_b.starts_on, v_b.ends_on, v_b.accepted_at);
    v_i := private.titan_buddy_days(v_b.invitee_id, v_b.starts_on, v_b.ends_on, v_b.accepted_at);
    update private.titan_buddies set status = 'ended', ended_at = coalesce(ended_at, now()),
      final_inviter_days = v_a, final_invitee_days = v_i, reached = (v_a + v_i) >= target_days
     where id = p_id;
  else
    update private.titan_buddies set status = 'ended', ended_at = coalesce(ended_at, now()) where id = p_id;
  end if;
end;
$function$;

create or replace function public.titan_buddy_v1()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_b private.titan_buddies%rowtype;
  v_partner uuid;
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_mine integer := 0;
  v_theirs integer := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_b from private.titan_buddies b where (b.inviter_id = v_uid or b.invitee_id = v_uid) and b.status in ('pending', 'active') limit 1;
  if found and not private.titan_buddy_live(v_b.id) then
    -- The relationship has lapsed (period over, friendship gone, a block, a suspension): it ends here; a completed period is frozen.
    perform private.titan_buddy_close(v_b.id);
    v_b := null;
  end if;
  if v_b.id is null then
    return jsonb_build_object('status', 'none', 'last', private.titan_buddy_last(v_uid), 'friends', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Ami')) order by p.username)
        from public.friendships f join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
       where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and coalesce(f.status, 'accepted') = 'accepted' and not coalesce(p.is_suspended, false)
         and private.titan_are_friends(v_uid, p.id)
         and not exists (select 1 from private.titan_buddies x where x.status in ('pending', 'active') and p.id in (x.inviter_id, x.invitee_id))), '[]'::jsonb));
  end if;
  v_partner := case when v_b.inviter_id = v_uid then v_b.invitee_id else v_b.inviter_id end;
  if v_b.status = 'pending' then
    return jsonb_build_object('status', 'pending', 'id', v_b.id, 'role', case when v_b.inviter_id = v_uid then 'inviter' else 'invitee' end,
      'partner', jsonb_build_object('id', v_partner, 'name', coalesce((select p.username from public.profiles p where p.id = v_partner), 'Ami')));
  end if;
  v_mine := private.titan_buddy_days(v_uid, v_b.starts_on, v_b.ends_on, v_b.accepted_at);
  v_theirs := private.titan_buddy_days(v_partner, v_b.starts_on, v_b.ends_on, v_b.accepted_at);
  return jsonb_build_object('status', 'active', 'id', v_b.id, 'role', case when v_b.inviter_id = v_uid then 'inviter' else 'invitee' end,
    'partner', jsonb_build_object('id', v_partner, 'name', coalesce((select p.username from public.profiles p where p.id = v_partner), 'Ami')),
    'startsOn', v_b.starts_on, 'endsOn', v_b.ends_on, 'daysLeft', greatest(0, v_b.ends_on - v_today + 1), 'target', v_b.target_days,
    'myDays', v_mine, 'partnerDays', v_theirs, 'together', v_mine + v_theirs,
    'nudgedToday', exists (select 1 from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_uid and n.day = v_today),
    'nudgesReceived', (select count(*) from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_partner));
end;
$function$;

create or replace function private.titan_season_freeze(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '30s'
as $function$
declare
  v_s private.titan_seasons%rowtype;
  v_to timestamptz;
  v_total integer;
  v_members integer;
begin
  select * into v_s from private.titan_seasons where id = p_id for update;
  if not found or v_s.closed_at is not null then return false; end if;
  v_to := (v_s.ends_on + 1)::timestamp at time zone 'Europe/Paris';
  if now() < v_to then return false; end if;
  if now() < v_to + interval '14 hours' and exists (
    select 1 from private.titan_season_members m where m.season_id = p_id and not private.titan_day_over(v_s.ends_on, m.user_id)) then return false; end if;
  update private.titan_season_members m set
    final_minutes = coalesce((select round(sum(d.minutes))::integer from private.titan_day_totals(m.user_id, v_s.starts_on, v_s.ends_on + 1, m.joined_at) d), 0),
    final_days = coalesce((select count(*)::integer from private.titan_day_totals(m.user_id, v_s.starts_on, v_s.ends_on + 1, m.joined_at) d where d.active), 0)
   where m.season_id = p_id;
  select coalesce(sum(final_minutes), 0), count(*) into v_total, v_members from private.titan_season_members where season_id = p_id;
  update private.titan_seasons set closed_at = now(),
    result = jsonb_build_object('participants', v_members, 'minutes', v_total, 'rulesVersion', v_s.rules_version, 'frozenAt', now())
   where id = p_id;
  return true;
end;
$function$;

create or replace function public.titan_season_v1()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_s private.titan_seasons%rowtype;
  v_mine_min integer := 0;
  v_mine_days integer := 0;
  v_current jsonb := null;
  v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- Seasons that ended are frozen on first read (idempotent); until the last day is over for every member, the season stays readable.
  for v_id in select id from private.titan_seasons where closed_at is null and ends_on < v_today loop
    perform private.titan_season_freeze(v_id);
  end loop;
  select * into v_s from private.titan_seasons where (ends_on >= v_today or closed_at is null) and starts_on <= v_today + 7 order by starts_on limit 1;
  if found then
    select coalesce(round(sum(d.minutes))::integer, 0), coalesce(count(*) filter (where d.active)::integer, 0) into v_mine_min, v_mine_days
      from private.titan_season_members m, lateral private.titan_day_totals(m.user_id, v_s.starts_on, v_s.ends_on + 1, m.joined_at) d
     where m.season_id = v_s.id and m.user_id = v_uid;
    v_current := jsonb_build_object('id', v_s.id, 'name', v_s.name, 'rules', v_s.rules, 'rulesVersion', v_s.rules_version, 'startsOn', v_s.starts_on, 'endsOn', v_s.ends_on,
      'state', case when v_s.starts_on > v_today then 'upcoming' else 'running' end,
      'participants', (select count(*) from private.titan_season_members m where m.season_id = v_s.id),
      'joined', exists (select 1 from private.titan_season_members m where m.season_id = v_s.id and m.user_id = v_uid),
      'myMinutes', v_mine_min, 'myDays', v_mine_days);
  end if;
  return jsonb_build_object('current', v_current, 'archive', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'startsOn', s.starts_on, 'endsOn', s.ends_on, 'rulesVersion', (s.result ->> 'rulesVersion')::int,
             'participants', (s.result ->> 'participants')::int, 'minutes', (s.result ->> 'minutes')::int, 'closedAt', s.closed_at,
             'mine', (select jsonb_build_object('minutes', m.final_minutes, 'days', m.final_days) from private.titan_season_members m where m.season_id = s.id and m.user_id = v_uid))
           order by s.starts_on desc)
      from (select * from private.titan_seasons where closed_at is not null order by starts_on desc limit 12) s), '[]'::jsonb));
end;
$function$;


-- 7. Events between two instants: challenges, matches and seasons of clubs. The bounds stay, the day is the session's.
create or replace function private.titan_challenge_progress(p_challenge uuid, p_user uuid)
returns numeric
language sql
stable security definer
set search_path = ''
as $function$
  with c as (select * from public.titan_challenges where id = p_challenge),
  d as (
    select e.* from c, private.titan_day_facts(p_user, c.starts_at, c.ends_at, c.starts_at) e where c.kind = 'individual'
  ),
  dist as (
    select coalesce(sum(least(s.val, 300)), 0) as km
    from c, private.titan_confirmed_sessions(p_user, c.starts_at, c.ends_at, c.starts_at) s
    where c.kind = 'individual' and s.sport = c.sport and s.unit = 'km'
  )
  select round(case c.metric
    when 'effort_minutes' then coalesce((select sum(minutes) from d), 0)
    when 'active_days' then coalesce((select count(*) from d where active), 0)
    when 'sessions' then coalesce((select sum(sessions) from d), 0)
    when 'pitches' then least(ceil(greatest(1, round(c.target)) * 1.5), (private.titan_cordee_member(c.id, p_user)->>'pitches')::numeric)
    else (select km from dist) end, 1)
  from c;
$function$;

create or replace function private.titan_club_match_days(p_match uuid, p_user uuid, p_asof timestamptz)
returns integer
language sql
stable security definer
set search_path = ''
as $function$
  select private.titan_active_day_count(array(
    select x.log_id
      from (select private.titan_club_match_range(p_match, p_user) * tstzrange('-infinity', p_asof, '[)') as clip) c
      cross join lateral private.titan_confirmed_sessions(p_user, lower(c.clip), upper(c.clip), lower(c.clip)) x
      join public.training_logs l on l.id = x.log_id and l.created_at < p_asof
     where not isempty(c.clip)));
$function$;

create or replace function private.titan_club_season_days(p_season uuid, p_user uuid, p_from timestamptz default '-infinity'::timestamptz, p_to timestamptz default 'infinity'::timestamptz)
returns integer
language sql
stable security definer
set search_path = ''
as $function$
  select private.titan_active_day_count(array(
    select x.log_id
      from unnest(private.titan_club_season_ranges(p_season, p_user, now())) as u(rng)
      cross join lateral (select u.rng * tstzrange(p_from, p_to, '[)') as clip) c
      cross join lateral private.titan_confirmed_sessions(p_user, lower(c.clip), upper(c.clip), lower(c.clip)) x
     where not isempty(c.clip)));
$function$;


-- 8. Expeditions. Their titles are worked out on each read: an expedition opened before this migration keeps its rule (1: any confirmed
-- session, day of Paris), the ones opened after follow the active day (2).
do $$
begin
  if not exists (select 1 from pg_catalog.pg_attribute where attrelid = 'public.titan_expeditions'::regclass and attname = 'day_rule' and not attisdropped) then
    alter table public.titan_expeditions add column day_rule smallint not null default 1;
    alter table public.titan_expeditions alter column day_rule set default 2;
    alter table public.titan_expeditions add constraint titan_expeditions_day_rule_check check (day_rule in (1, 2));
  end if;
end $$;
comment on column public.titan_expeditions.day_rule is 'Rule of the personal days: 1 = any confirmed session, day of Paris (before mission R4); 2 = active day of the session (ten minutes of practice).';

create or replace function private.titan_expedition_member(p_expedition text, p_user uuid)
returns table(days integer, minutes numeric)
language sql
stable security definer
set search_path = ''
as $function$
  with e as (
    select x.starts_at, x.ends_at, x.daily_cap, x.day_rule, greatest(m.joined_at, x.starts_at) as since
      from public.titan_expeditions x join public.titan_expedition_members m on m.expedition_id = x.id and m.user_id = p_user
     where x.id = p_expedition
  ), d as (
    select e.day_rule, e.daily_cap, sum(s.minutes) as practice, sum(s.effort_minutes) as effort
      from e cross join lateral private.titan_counted_sessions(p_user, e.starts_at, e.ends_at, e.since) s
     group by e.day_rule, e.daily_cap, case when e.day_rule = 1 then (s.at at time zone 'Europe/Paris')::date else s.day end
  )
  select count(*) filter (where d.day_rule = 1 or private.titan_day_is_active(d.practice))::integer, coalesce(sum(least(d.daily_cap, d.effort)), 0) from d;
$function$;
revoke all on function private.titan_expedition_member(text, uuid) from public, anon, authenticated;

create or replace function private.titan_title_earned(p_uid uuid, p_key text)
returns boolean
language plpgsql
stable security definer
set search_path = public, pg_temp
as $function$
declare
  m text[];
begin
  if p_uid is null or p_key is null then return false; end if;
  m := regexp_match(p_key, '^chapter:(aube|marees|forge|aurores):([1-9])$');
  if m is not null then
    return exists (select 1 from public.adventure_rewards r where r.user_id = p_uid and r.world_id = m[1] and r.chapter = m[2]::integer);
  end if;
  m := regexp_match(p_key, '^exp:([a-z0-9_-]{1,40})$');
  if m is not null then
    return exists (
      select 1 from public.titan_expeditions e
      join public.titan_expedition_members x on x.expedition_id = e.id and x.user_id = p_uid
      cross join lateral private.titan_expedition_member(e.id, p_uid) d
      where e.id = m[1] and e.ends_at < now() and d.days >= e.personal_days and d.minutes >= e.personal_minutes);
  end if;
  m := regexp_match(p_key, '^cordee:(aube|marees|forge|aurores)$');
  if m is not null then
    return exists (select 1 from private.titan_cordee_titles t where t.user_id = p_uid and t.route = m[1]);
  end if;
  return false;
end;
$function$;

create or replace function public.titan_expedition_titles()
returns jsonb
language sql
stable security definer
set search_path = public, pg_temp
as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'title', e.reward_title, 'expedition', e.title, 'ended_at', e.ends_at) order by e.ends_at desc), '[]'::jsonb)
  from public.titan_expeditions e
  join public.titan_expedition_members m on m.expedition_id = e.id and m.user_id = auth.uid()
  cross join lateral private.titan_expedition_member(e.id, m.user_id) d
  where e.ends_at < now() and d.days >= e.personal_days and d.minutes >= e.personal_minutes;
$function$;

create or replace function public.titan_expedition_board(p_id text default NULL::text)
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_e public.titan_expeditions%rowtype;
  v_total numeric := 0;
  v_members integer := 0;
  v_my_minutes numeric := 0;
  v_my_days integer := 0;
  v_joined timestamptz;
begin
  if p_id is not null then
    select * into v_e from public.titan_expeditions where id = p_id and published;
  else
    select * into v_e from public.titan_expeditions where published
     order by (now() between starts_at and ends_at) desc, (starts_at > now()) desc, abs(extract(epoch from (starts_at - now()))) asc limit 1;
  end if;
  if v_e.id is null then return null; end if;
  select count(*)::integer into v_members from public.titan_expedition_members where expedition_id = v_e.id;
  select coalesce(sum(d.minutes), 0) into v_total
    from public.titan_expedition_members m
    cross join lateral private.titan_expedition_member(v_e.id, m.user_id) d
   where m.expedition_id = v_e.id;
  if v_uid is not null then
    select joined_at into v_joined from public.titan_expedition_members where expedition_id = v_e.id and user_id = v_uid;
    if v_joined is not null then
      select d.minutes, d.days into v_my_minutes, v_my_days from private.titan_expedition_member(v_e.id, v_uid) d;
    end if;
  end if;
  return jsonb_build_object(
    'id', v_e.id, 'title', v_e.title, 'story', v_e.story, 'guardian', v_e.guardian,
    'starts_at', v_e.starts_at, 'ends_at', v_e.ends_at,
    'status', case when now() < v_e.starts_at then 'upcoming' when now() > v_e.ends_at then 'ended' else 'active' end,
    'collective_goal', v_e.collective_goal, 'collective_minutes', round(v_total),
    'participants', v_members, 'daily_cap', v_e.daily_cap,
    'personal_days', v_e.personal_days, 'personal_minutes', v_e.personal_minutes, 'reward_title', v_e.reward_title,
    'me', case when v_joined is null then jsonb_build_object('joined', false)
      else jsonb_build_object('joined', true, 'joined_at', v_joined, 'minutes', round(v_my_minutes), 'days', v_my_days,
        'personal_done', v_my_days >= v_e.personal_days and v_my_minutes >= v_e.personal_minutes) end);
end;
$function$;

create or replace function public.titan_public_card(p_slug text)
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
as $function$
declare
  c public.titan_public_cards%rowtype;
  p public.profiles%rowtype;
  v_out jsonb;
  v_sports jsonb;
  v_totals jsonb;
  v_titles jsonb;
  v_insignia integer;
begin
  select * into c from public.titan_public_cards where slug = lower(left(coalesce(p_slug, ''), 10)) and enabled;
  if not found then
    raise exception 'CARD_NOT_FOUND' using errcode = 'P0002';
  end if;
  select * into p from public.profiles where id = c.user_id;
  if not found or coalesce(p.is_suspended, false) then
    raise exception 'CARD_NOT_FOUND' using errcode = 'P0002';
  end if;

  v_out := jsonb_build_object(
    'name', case when c.show_name then coalesce(nullif(p.username, ''), 'Athlète TITAN') else 'Athlète TITAN' end,
    'avatar', coalesce((select a.avatar from public.adventure_profiles a where a.user_id = c.user_id), 'scout'),
    'appearance', private.titan_appearance(c.user_id),
    'member_since', to_char(coalesce(p.created_at, now()), 'YYYY-MM'));

  if c.show_level then
    v_out := v_out || jsonb_build_object('level', greatest(1, coalesce(p.level, 1)));
  end if;

  if c.show_totals or c.show_sports then
    with logs as (
      select l.sport,
             private.titan_session_minutes(l.sport, l.unit, l.val, l.details) as minutes,
             date_trunc('week', private.titan_session_day(l.date, l.details)) as week
      from public.training_logs l
      where l.user_id = c.user_id and l.archived_at is null and l.is_suspicious is not true
        and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review') and l.date <= now()
    )
    select
      jsonb_build_object('sessions', count(*), 'minutes', round(coalesce(sum(minutes), 0)), 'weeks', count(distinct week)),
      (select coalesce(jsonb_agg(x order by (x ->> 'minutes')::numeric desc), '[]'::jsonb) from (
         select jsonb_build_object('sport', sport, 'sessions', count(*), 'minutes', round(sum(minutes)), 'weeks', count(distinct week)) as x
         from logs group by sport order by sum(minutes) desc limit 6) t)
    into v_totals, v_sports
    from logs;
    if c.show_totals then v_out := v_out || jsonb_build_object('totals', v_totals); end if;
    if c.show_sports then v_out := v_out || jsonb_build_object('sports', v_sports); end if;
  end if;

  if c.show_titles then
    select coalesce(jsonb_agg(jsonb_build_object('title', e.reward_title, 'expedition', e.title) order by e.ends_at desc), '[]'::jsonb)
    into v_titles
    from public.titan_expeditions e
    join public.titan_expedition_members m on m.expedition_id = e.id and m.user_id = c.user_id
    cross join lateral private.titan_expedition_member(e.id, c.user_id) d
    where e.ends_at < now() and d.days >= e.personal_days and d.minutes >= e.personal_minutes;
    select count(*)::integer into v_insignia from public.adventure_rewards r where r.user_id = c.user_id;
    v_out := v_out || jsonb_build_object('titles', v_titles, 'insignia', v_insignia);
  end if;

  return v_out;
end;
$function$;


-- 9. The adventure: chapters (zone of the first departure), encounters, branches and quests (UTC).
create or replace function public.titan_adventure_evidence(p_world text)
returns jsonb
language sql
stable
set search_path = ''
set statement_timeout = '5s'
as $function$
  with eligible as (
    select l.id, private.titan_session_day(l.date, l.details) as day, l.created_at,
      private.titan_session_minutes(l.sport, l.unit, l.val, l.details) as minutes,
      coalesce(
        public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'),
        public.titan_numeric_from_json(public.titan_effort_v300(l.sport, l.unit, l.val, l.details), 'effort_minutes'),
        0) as effort
    from public.adventure_progress a join public.training_logs l on l.user_id = a.user_id
    where a.user_id = (select auth.uid()) and a.world_id = p_world and a.chapter <= 9
      and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
      and l.created_at >= a.started_at and l.date <= now()
      and private.titan_session_day(l.date, l.details) >= private.titan_session_day(a.started_at, l.details)
      and l.val > 0 and l.details ->> 'serverReward' = 'true'
      and coalesce(l.details ->> 'historical', 'false') <> 'true'
      and (a.route = 'rhythm' or length(trim(coalesce(l.details ->> 'note', l.details ->> 'notes', ''))) >= 10)
  ), days as (
    select day, private.titan_day_is_active(sum(minutes)) as active, least(90, sum(effort)) as effort, (array_agg(id order by created_at, id))[1] as id
    from eligible group by day
  )
  select jsonb_build_object(
    'days', count(*) filter (where active),
    'effort', coalesce(round(sum(effort)), 0),
    'source_ids', coalesce(jsonb_agg(id order by day) filter (where active), '[]'::jsonb))
  from days;
$function$;

create or replace function private.titan_adventure_quest_profile(p_anchor timestamptz, p_timezone text)
returns jsonb
language sql
stable
set search_path = ''
as $function$
  with eligible as (
    select private.titan_session_day(l.date,l.details) as day,
      private.titan_session_minutes(l.sport,l.unit,l.val,l.details) as minutes,
      greatest(0,coalesce(public.titan_numeric_from_json(l.details->'effort','effort_minutes'),
        public.titan_numeric_from_json(public.titan_effort_v300(l.sport,l.unit,l.val,l.details),'effort_minutes'),0)) as effort
    from public.training_logs l
    where l.user_id=(select auth.uid()) and l.date>=p_anchor-interval '28 days' and l.date<p_anchor
      and l.created_at<p_anchor and l.val>0 and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status,'valid') not in ('rejected','flagged','pending_review')
      and l.details->>'serverReward'='true' and coalesce(l.details->>'historical','false')<>'true'
  ), daily as (
    select day,private.titan_day_is_active(sum(minutes)) as active,least(90,sum(effort)) as effort from eligible group by day
  ), stats as (
    select count(*) filter(where active)::integer as days,
      percentile_cont(0.5) within group (order by effort) filter(where effort>0) as median from daily
  )
  select jsonb_build_object('version',1,'days',days,'daysTarget',case when days<=4 then 1 when days<=12 then 2 else 3 end,
    'effortTarget',least(45,greatest(15,round(coalesce(median,30)::numeric/10)*5)),
    'windowDays',28,'frozen_at',p_anchor) from stats;
$function$;

create or replace function private.titan_adventure_quest_state(p_uid uuid, p_chain text)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  cfg jsonb := private.titan_adventure_quest_current(p_chain);
  q private.adventure_quests%rowtype;
  v_clues jsonb; v_entry jsonb; v_check jsonb; v_days integer := 0; v_state text; v_target integer;
begin
  select * into q from private.adventure_quests where user_id = p_uid and chain = p_chain;
  -- A started chain keeps the version it started with, whatever the current version is.
  if q.user_id is not null then cfg := private.titan_adventure_quest_config(q.chain, q.version); end if;
  if cfg is null then
    if q.user_id is null then return jsonb_build_object('id', p_chain, 'state', 'none'); end if;
    return jsonb_build_object('id', q.chain, 'version', q.version, 'state', 'unknown', 'clue', q.clue);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', c->>'id', 'origin', c->'origin',
           'foundAt', private.titan_adventure_quest_fact(p_uid, c->'origin')) order by n), '[]'::jsonb)
    into v_clues from jsonb_array_elements(cfg->'clues') with ordinality x(c, n);
  if q.user_id is null then
    -- Not started: the first clue the account holds opens the chain (one route per arc, so at most one in practice).
    select c into v_entry from jsonb_array_elements(v_clues) with ordinality x(c, n) where c->>'foundAt' is not null order by n limit 1;
    return jsonb_build_object('id', cfg->>'id', 'version', (cfg->>'version')::integer, 'from', cfg->>'from', 'to', cfg->>'to',
      'state', case when v_entry is null then 'locked' else 'available' end, 'clue', v_entry->>'id', 'clues', v_clues,
      'attempts', 0, 'daysTarget', (cfg->'encounter'->>'daysTarget')::integer);
  end if;
  v_target := (cfg->'encounter'->>'daysTarget')::integer;
  if q.chosen_at is not null then
    -- The next encounter: active days confirmed after the choice, any sport and any hour (same filters as the V1.5.0 steps).
    -- Read only: the session stays attributed to whatever world (or none) it already was.
    v_days := private.titan_active_day_count(array(select t.id
      from public.training_logs t
     where t.user_id = p_uid and t.created_at >= q.chosen_at and t.date >= q.chosen_at
       and t.archived_at is null and t.is_suspicious is not true and t.status not in ('rejected', 'flagged', 'pending_review')
       and t.details->>'serverReward' = 'true' and coalesce(t.details->>'historical', 'false') <> 'true'));
  end if;
  if q.last_answer is not null then
    select c into v_entry from jsonb_array_elements(cfg->'clues') c where c->>'id' = q.clue;
    v_check := private.titan_adventure_mechanic_check(cfg->'link'->>'primitive',
      jsonb_build_object('slots', jsonb_build_array(jsonb_build_object('id', cfg->'link'->>'slot', 'pool', cfg->'link'->'pool')),
        'answer', jsonb_build_array(v_entry->'answer')), q.last_answer);
  end if;
  v_state := case
    when q.linked_at is null then 'link'
    when q.manner is null then 'choose'
    when q.outcome is not null then 'resolved'
    when v_days >= v_target then 'ready'
    else 'waiting' end;
  return jsonb_build_object('id', cfg->>'id', 'version', (cfg->>'version')::integer, 'from', cfg->>'from', 'to', cfg->>'to',
    'state', v_state, 'clue', q.clue, 'clues', v_clues, 'startedAt', q.started_at,
    'attempts', q.attempts, 'lastAnswer', to_jsonb(q.last_answer), 'lastCorrect', v_check->'correct', 'linkedAt', q.linked_at,
    'manner', q.manner, 'chosenAt', q.chosen_at, 'days', least(v_days, v_target), 'daysTarget', v_target,
    'outcome', q.outcome, 'resolvedAt', q.resolved_at);
end $function$;

create or replace function public.titan_adventure_rpg_action_v1(p_world text, p_action text, p_ordinal integer default NULL::integer, p_choice integer default NULL::integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '10s'
as $function$
declare u uuid:=auth.uid(); a public.adventure_progress%rowtype; j private.adventure_journeys%rowtype;
 l record; profile jsonb; baseline numeric; budget numeric; candidate jsonb; snapshot jsonb; target jsonb;
begin
 if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 -- Serialize per account: prevents duplicate rewards and double allocation across worlds/devices.
 perform 1 from public.profiles where id=u and is_suspended is not true for update;
 if not found then raise exception 'ACCOUNT_UNAVAILABLE' using errcode='42501'; end if;
 if p_action is null or p_action not in ('start','sync','claim') then raise exception 'INVALID_ACTION'; end if;
 select * into a from public.adventure_progress where user_id=u and world_id=p_world;
 if not found then raise exception 'CAMPAIGN_NOT_STARTED'; end if;
 if p_action='start' then
   profile:=private.titan_adventure_quest_profile(now(),a.timezone);
   -- At most one RPE observation per eligible day in the28-day profile.
   select percentile_cont(0.5) within group(order by rpe) into baseline from (
    select private.titan_session_day(date,details) as day,avg(public.titan_numeric_from_json(coalesce(details->'bio',details),'rpe')) as rpe
    from public.training_logs where user_id=u and date>=now()-interval '28 days' and date<=now() and created_at<=now()
      and archived_at is null and is_suspicious is not true and status not in ('rejected','flagged','pending_review')
      and details->>'serverReward'='true' and coalesce(details->>'historical','false')<>'true'
    group by 1) daily where rpe between 1 and 10;
   insert into private.adventure_journeys(user_id,world_id,timezone,target,baseline_rpe,profile)
   values(u,p_world,a.timezone,(profile->>'effortTarget')::integer,coalesce(baseline,5),profile) on conflict do nothing;
 end if;
 select * into j from private.adventure_journeys where user_id=u and world_id=p_world;
 if not found then raise exception 'JOURNEY_NOT_STARTED'; end if;
 -- Import only confirmed, nonhistorical sessions created AFTER opt-in. Client cannot supply a score/source/owner.
 for l in select t.*,coalesce(s.category,'autre') as family,
    proof.active_minutes as verified_minutes,proof.heart_rate_relative as verified_hr,proof.source_id as proof_id
   from public.training_logs t left join public.sports s on s.id=t.sport
   left join private.adventure_sensor_proofs proof on proof.source_id=t.id
   where t.user_id=u and t.created_at>=j.started_at and t.date>=j.started_at and t.date<=now() and t.val>0
    and t.archived_at is null and t.is_suspicious is not true and t.status not in ('rejected','flagged','pending_review')
    and t.details->>'serverReward'='true' and coalesce(t.details->>'historical','false')<>'true'
    and not exists(select 1 from private.adventure_effort_ledger e where e.user_id=u and e.source_id=t.id)
   order by t.date,t.created_at,t.id
 loop
   select greatest(0,90-coalesce(sum(e.effort),0)) into budget from private.adventure_effort_ledger e
   where e.user_id=u and e.day=private.titan_session_day(l.date,l.details);
   candidate:=private.titan_adventure_candidate_v2(
     coalesce(l.verified_minutes,public.titan_numeric_from_json(l.details->'effort','minutes'),
       public.titan_numeric_from_json(public.titan_effort_v300(l.sport,l.unit,l.val,l.details),'minutes'),0),
     public.titan_numeric_from_json(coalesce(l.details->'bio',l.details),'rpe'),j.baseline_rpe,l.verified_hr,l.proof_id is not null);
   insert into private.adventure_effort_ledger(user_id,source_id,world_id,day,effort,candidate_v2,family)
   values(u,l.id,p_world,private.titan_session_day(l.date,l.details),
     least(budget,greatest(0,coalesce(public.titan_numeric_from_json(l.details->'effort','effort_minutes'),
       public.titan_numeric_from_json(public.titan_effort_v300(l.sport,l.unit,l.val,l.details),'effort_minutes'),0))),candidate,l.family)
   on conflict do nothing;
 end loop;
 insert into private.adventure_family_rewards(user_id,family)
 select u,e.family from private.adventure_effort_ledger e join public.training_logs t on t.id=e.source_id
 where e.user_id=u and e.effort>0 and t.archived_at is null and t.is_suspicious is not true
 and t.status not in ('rejected','flagged','pending_review') and t.details->>'serverReward'='true'
 group by e.family having private.titan_active_day_count(array_agg(e.source_id))>=3 on conflict do nothing;
 if p_action='claim' then
   if p_ordinal is null or p_ordinal not between 1 and 18 then raise exception 'INVALID_MILESTONE'; end if;
   if exists(select 1 from private.adventure_encounter_rewards where user_id=u and world_id=p_world and ordinal=p_ordinal) then
     return public.titan_adventure_rpg_snapshot_v1(p_world); -- same ordinal retry never grants twice or changes choice
   end if;
   snapshot:=public.titan_adventure_rpg_snapshot_v1(p_world);
   select n into target from jsonb_array_elements(snapshot->'milestones')n where (n->>'ordinal')::integer=p_ordinal;
   if coalesce((target->>'ready')::boolean,false) is not true then raise exception 'ENCOUNTER_INCOMPLETE'; end if;
   if p_ordinal%6=2 and (p_choice is null or p_choice not in (0,1)) then raise exception 'INVALID_CHOICE'; end if;
   if p_ordinal%6<>2 and p_choice is not null then raise exception 'INVALID_CHOICE'; end if;
   insert into private.adventure_encounter_rewards(user_id,world_id,ordinal,choice) values(u,p_world,p_ordinal,p_choice);
 end if;
 return public.titan_adventure_rpg_snapshot_v1(p_world);
end $function$;

create or replace function public.titan_adventure_rpg_snapshot_v1(p_world text)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
set statement_timeout = '5s'
as $function$
declare u uuid:=auth.uid(); j private.adventure_journeys%rowtype; chapter integer; effort numeric; days integer; rewards jsonb;
begin
 if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles where id=u and is_suspended is not true) then raise exception 'ACCOUNT_UNAVAILABLE' using errcode='42501'; end if;
 if not exists(select 1 from public.adventure_worlds where id=p_world) then raise exception 'INVALID_WORLD'; end if;
 select * into j from private.adventure_journeys where user_id=u and world_id=p_world;
 select coalesce(a.chapter,0) into chapter from public.adventure_progress a where a.user_id=u and a.world_id=p_world;
 select coalesce(sum(e.effort),0),private.titan_active_day_count(array_agg(e.source_id) filter(where e.effort>0)) into effort,days
 from private.adventure_effort_ledger e join public.training_logs l on l.id=e.source_id and l.user_id=e.user_id
 where e.user_id=u and e.world_id=p_world and l.archived_at is null and l.is_suspicious is not true
 and l.status not in ('rejected','flagged','pending_review') and l.details->>'serverReward'='true'
 and coalesce(l.details->>'historical','false')<>'true';
 select coalesce(jsonb_agg(jsonb_build_object('ordinal',r.ordinal,'choice',r.choice,'earnedAt',r.earned_at) order by r.ordinal),'[]')
 into rewards from private.adventure_encounter_rewards r where r.user_id=u and r.world_id=p_world;
 return jsonb_build_object('version',1,'owner',u,'world',p_world,'active',j.user_id is not null,
 'chapter',coalesce(chapter,0),'target',j.target,'profile',j.profile,'effort',effort,'days',days,'rewards',rewards,
 'curve',jsonb_build_object('live',1,'candidate',2,'candidateActive',false),
 'milestones',(select jsonb_agg(jsonb_build_object('ordinal',n,'arc',(n-1)/6+1,'chapter',(n+1)/2,
   'kind',(array['discovery','choice','monster','lore','treasure','miniboss'])[(n-1)%6+1],
   'effortTarget',n*j.target,'daysTarget',(n+1)/2,
   'ready',j.user_id is not null and coalesce(chapter,0)>=(n+1)/2 and effort>=n*j.target and days>=(n+1)/2
      and (n=1 or exists(select 1 from private.adventure_encounter_rewards r where r.user_id=u and r.world_id=p_world and r.ordinal=n-1)),
   'earned',exists(select 1 from private.adventure_encounter_rewards r where r.user_id=u and r.world_id=p_world and r.ordinal=n)) order by n) from generate_series(1,18)n),
 'familyTitles',coalesce((select jsonb_agg(jsonb_build_object('family',family,'earnedAt',earned_at) order by family)
 from private.adventure_family_rewards where user_id=u),'[]'));
end $function$;

create or replace function private.titan_adventure_branch_state(p_uid uuid, p_world text)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  cfg jsonb := private.titan_adventure_branch_current(p_world);
  j private.adventure_journeys%rowtype;
  e private.adventure_branch_entries%rowtype;
  c private.adventure_encounter_rewards%rowtype;
  v_route jsonb; v_effort numeric := 0; v_days integer := 0; v_steps jsonb; v_first integer; v_last integer;
  v_found timestamptz; v_usable timestamptz;
begin
  if cfg is null then return jsonb_build_object('state', 'none'); end if;
  select * into j from private.adventure_journeys where user_id = p_uid and world_id = p_world;
  if j.user_id is null then return jsonb_build_object('state', 'none'); end if;
  select * into e from private.adventure_branch_entries where user_id = p_uid and world_id = p_world and pilot = cfg->>'id';
  -- A running arc keeps the version it entered, whatever the current version is.
  if e.user_id is not null then cfg := private.titan_adventure_branch_config(e.pilot, e.version); end if;
  if cfg is null then return jsonb_build_object('state', 'unknown', 'pilot', e.pilot, 'version', e.version); end if;
  select * into c from private.adventure_encounter_rewards
   where user_id = p_uid and world_id = p_world and ordinal = (cfg->>'choiceOrdinal')::integer;
  if e.user_id is null then
    return jsonb_build_object('state', case when c.user_id is null then 'available' else 'legacy' end,
      'pilot', cfg->>'id', 'version', (cfg->>'version')::integer);
  end if;
  if c.user_id is null then
    return jsonb_build_object('state', 'entered', 'pilot', e.pilot, 'version', e.version, 'enteredAt', e.entered_at);
  end if;
  select r into v_route from jsonb_array_elements(cfg->'routes') r where (r->>'choice')::integer = c.choice;
  select coalesce(sum(l.effort), 0), private.titan_active_day_count(array_agg(l.source_id) filter (where l.effort > 0)) into v_effort, v_days
    from private.adventure_effort_ledger l
    join public.training_logs t on t.id = l.source_id and t.user_id = l.user_id
   where l.user_id = p_uid and l.world_id = p_world and t.created_at >= c.earned_at and t.date >= c.earned_at
     and t.archived_at is null and t.is_suspicious is not true and t.status not in ('rejected', 'flagged', 'pending_review')
     and t.details->>'serverReward' = 'true' and coalesce(t.details->>'historical', 'false') <> 'true';
  select jsonb_agg(jsonb_build_object(
      'ordinal', (s->>'ordinal')::integer, 'kind', s->>'kind',
      'effortTarget', (s->>'effortTargets')::integer * j.target, 'daysTarget', (s->>'daysTarget')::integer,
      'branchReady', v_effort >= (s->>'effortTargets')::integer * j.target and v_days >= (s->>'daysTarget')::integer,
      'earned', r.user_id is not null, 'earnedAt', r.earned_at) order by (s->>'ordinal')::integer),
    min((s->>'ordinal')::integer), max((s->>'ordinal')::integer)
    into v_steps, v_first, v_last
    from jsonb_array_elements(cfg->'steps') s
    left join private.adventure_encounter_rewards r
      on r.user_id = p_uid and r.world_id = p_world and r.ordinal = (s->>'ordinal')::integer;
  select earned_at into v_found from private.adventure_encounter_rewards where user_id = p_uid and world_id = p_world and ordinal = v_first;
  select earned_at into v_usable from private.adventure_encounter_rewards where user_id = p_uid and world_id = p_world and ordinal = v_last;
  return jsonb_build_object('state', 'confirmed', 'pilot', e.pilot, 'version', e.version, 'enteredAt', e.entered_at,
    'route', v_route->>'id', 'confirmedAt', c.earned_at, 'effortSince', v_effort, 'daysSince', v_days, 'steps', v_steps,
    'clue', case when v_found is null then null else jsonb_build_object('id', v_route->>'clue',
      'state', case when v_usable is null then 'found' else 'usable' end, 'foundAt', v_found, 'usableAt', v_usable) end);
end $function$;

create or replace function private.titan_adventure_chronicle_effort(p_uid uuid, p_world text, p_since timestamptz)
returns jsonb
language sql
stable security definer
set search_path = ''
as $function$
  select jsonb_build_object('effort', coalesce(sum(l.effort), 0), 'days', private.titan_active_day_count(array_agg(l.source_id) filter (where l.effort > 0)))
    from private.adventure_effort_ledger l
    join public.training_logs t on t.id = l.source_id and t.user_id = l.user_id
   where p_since is not null and l.user_id = p_uid and l.world_id = p_world and t.created_at >= p_since and t.date >= p_since
     and t.archived_at is null and t.is_suspicious is not true and t.status not in ('rejected', 'flagged', 'pending_review')
     and t.details->>'serverReward' = 'true' and coalesce(t.details->>'historical', 'false') <> 'true';
$function$;


-- 10. The weekly XP ceiling and the volume of a day in the risk note: Paris instead of UTC. Never the zone sent by the application: a limit
-- must not depend on what a client writes. On Monday 28 December at 00:30 in Paris the ceiling is the one of the new week.
create or replace function public.titan_week_start(p_at timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $function$
  select date_trunc('week', coalesce(p_at, now()) at time zone 'Europe/Paris')::date;
$function$;

create or replace function private.titan_session_risk(p_user uuid, p_limit integer default 30)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  v_out jsonb;
begin
  with s as materialized (
    select l.id, l.sport, l.date, l.val, l.unit, l.is_suspicious,
      -- distance in km whatever the unit of record (swimming and open water are stored in metres)
      case when l.unit = 'km' then l.val when l.unit = 'm' then l.val / 1000.0 end as dist_km,
      -- A session cannot last more than a day (the training guard refuses it on insert): clamp so that an
      -- impossible stored value can never overflow the interval arithmetic below and abort an analysis.
      least(greatest(coalesce(coalesce(nullif(public.titan_jsonb_numeric(l.details, 'val2'), 0),
                        nullif(public.titan_jsonb_numeric(l.details, 'duration'), 0)), 0), 0), 1440) as dur,
      coalesce(l.details ->> 'historical', 'false') = 'true' as hist
    from public.training_logs l
    where l.user_id = p_user and l.archived_at is null
      and l.date > now() - interval '120 days' and l.date <= now() + interval '1 day'
    order by l.date desc
    limit 1000
  ),
  recent as materialized (select * from s order by date desc limit greatest(1, least(coalesce(p_limit, 30), 100))),
  -- One row per PAIR of sessions, severity decided on that pair alone, then the worst pair per session.
  pairs as materialized (
    select r.id as rid, o.id as oid, m.minutes, m.minutes / nullif(least(r.dur, o.dur), 0) as ratio,
      (r.date = o.date and r.sport is distinct from o.sport) as same_instant
    from recent r
    join s o on o.id <> r.id and not o.hist and o.dur > 0
    cross join lateral (select least(
      extract(epoch from (least(r.date, o.date) - greatest(r.date - r.dur * interval '1 minute', o.date - o.dur * interval '1 minute'))) / 60,
      extract(epoch from (least(r.date + r.dur * interval '1 minute', o.date + o.dur * interval '1 minute') - greatest(r.date, o.date))) / 60
    ) as minutes) m
    where not r.hist and r.dur > 0 and m.minutes > 0
  ),
  overlap as materialized (
    select distinct on (rid) rid as id, minutes, ratio,
      case when ratio >= 0.9 and minutes >= 20 and not same_instant then 'high'
           when ratio >= 0.5 and minutes >= 10 then 'medium' end as severity
    from pairs
    where (ratio >= 0.9 and minutes >= 20) or (ratio >= 0.5 and minutes >= 10)
    order by rid, (case when ratio >= 0.9 and minutes >= 20 and not same_instant then 2 else 1 end) desc, minutes desc
  ),
  speed as materialized (
    select r.id, (r.dist_km / (r.dur / 60.0)) as kmh, b.median_kmh, b.prior
    from recent r
    cross join lateral (
      select percentile_cont(0.5) within group (order by o.dist_km / (o.dur / 60.0)) as median_kmh, count(*) as prior
      from s o where o.id <> r.id and o.sport = r.sport and o.dist_km is not null and not o.hist
        and o.dur >= 5 and o.dist_km > 0 and o.date < r.date) b
    where r.dist_km is not null and r.dur >= 10 and r.dist_km > 0 and not r.hist
  ),
  -- CHEAT05: a pace beyond what any human sustains over that duration (well above the corresponding world records:
  -- running 5-10 km about 23-24 km/h, race walking about 14 km/h, swimming 1500 m about 6.2 km/h). Only sports whose
  -- speed cannot be motor-assisted are listed; the ceilings are generous on purpose and never reject anything.
  superhuman as materialized (
    select r.id from recent r join private.titan_sport_limits lim on lim.sport = r.sport
    where not r.hist and r.dist_km > 0 and r.dur >= lim.min_minutes
      and (r.dist_km / (r.dur / 60.0)) > lim.max_kmh
  ),
  -- CHEAT09: three or more distinct sessions (distinct dates) of one human-powered sport within 14 days, each at least
  -- 1.5 x that sport's own median pace (median over the window, at least 8 sessions, sessions of 20 minutes or more; only the human-powered sports listed in private.titan_sport_limits). A
  -- watch-level signal on its own (medium): it reaches human review only together with another signal, so a returning
  -- or fast-improving athlete is looked at, never held for it. Motor-assisted sports (cycling, skiing) are left out.
  sport_median as materialized (
    select o.sport, percentile_cont(0.5) within group (order by o.dist_km / (o.dur / 60.0)) as median_kmh
    from s o where o.sport in (select sport from private.titan_sport_limits) and o.dist_km > 0 and not o.hist and o.dur >= 20
    group by o.sport having count(*) >= 8
  ),
  fast as materialized (
    select distinct on (o.sport, o.date) o.id, o.sport, o.date from s o join sport_median m on m.sport = o.sport
    where o.dist_km > 0 and not o.hist and o.dur >= 20
      and (o.dist_km / (o.dur / 60.0)) >= 1.5 * m.median_kmh
    order by o.sport, o.date, o.id
  ),
  series as materialized (
    select r.id, count(*) as n
    from recent r join fast f on f.sport = r.sport and f.date <= r.date and f.date > r.date - interval '14 days'
    where r.id in (select id from fast)
    group by r.id
  ),
  day_total as materialized (
    select r.id, d.minutes from recent r
    cross join lateral (select coalesce(sum(o.dur), 0) as minutes from s o
      where not o.hist and (o.date at time zone 'Europe/Paris')::date = (r.date at time zone 'Europe/Paris')::date) d
    where not r.hist
  ),
  sig as (
    select r.id, x.code, x.severity, x.detail
    from recent r
    left join overlap ov on ov.id = r.id
    left join speed sp on sp.id = r.id
    left join day_total dt on dt.id = r.id
    left join superhuman sh on sh.id = r.id
    left join series se on se.id = r.id
    cross join lateral (values
      ('overlap', ov.severity,
        jsonb_build_object('overlapMinutes', round(coalesce(ov.minutes, 0)::numeric, 1), 'shareOfShorter', round(coalesce(ov.ratio, 0)::numeric, 2))),
      ('speed_jump', case when sp.prior >= 5 and sp.median_kmh > 0 and sp.kmh / sp.median_kmh >= 2 then 'high'
                          when sp.prior >= 5 and sp.median_kmh > 0 and sp.kmh / sp.median_kmh >= 1.5 then 'medium' end,
        jsonb_build_object('kmh', round(coalesce(sp.kmh, 0)::numeric, 1), 'medianKmh', round(coalesce(sp.median_kmh, 0)::numeric, 1), 'priorSessions', coalesce(sp.prior, 0))),
      ('beyond_human', case when sh.id is not null then 'high' end,
        jsonb_build_object('kmh', round(coalesce(r.dist_km / nullif(r.dur / 60.0, 0), 0)::numeric, 1), 'sport', r.sport)),
      ('extraordinary_series', case when se.n >= 3 then 'medium' end,
        jsonb_build_object('sessionsInFourteenDays', coalesce(se.n, 0))),
      ('day_volume', case when dt.minutes >= 960 then 'high' when dt.minutes >= 720 then 'medium' end,
        jsonb_build_object('minutesThatDay', round(coalesce(dt.minutes, 0)::numeric, 0)))
    ) as x(code, severity, detail)
    where x.severity is not null
  ),
  scored as (
    select r.*, coalesce((select sum(private.titan_moderation_weight(g.severity)) from sig g where g.id = r.id), 0)::integer as score,
      coalesce((select jsonb_agg(jsonb_build_object('code', g.code, 'severity', g.severity,
        'points', private.titan_moderation_weight(g.severity), 'detail', g.detail)
        order by private.titan_moderation_weight(g.severity) desc, g.code) from sig g where g.id = r.id), '[]'::jsonb) as signals
    from recent r
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', sc.id, 'sport', sc.sport, 'date', sc.date, 'value', sc.val, 'unit', sc.unit, 'durationMin', sc.dur,
      'historical', sc.hist, 'score', sc.score,
      'state', case when sc.score >= 20 then 'critical' when sc.score >= 8 then 'review' when sc.score >= 3 then 'watch' else 'normal' end,
      'excludedFromRankings', coalesce(sc.is_suspicious, false), 'signals', sc.signals)
    order by sc.date desc, sc.id), '[]'::jsonb)
  into v_out from scored sc;
  return v_out;
end;
$function$;

notify pgrst, 'reload schema';
