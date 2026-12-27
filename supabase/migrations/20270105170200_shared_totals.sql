-- Mission F4 (26 December 2026) — the shared totals count everyone and stay fast with 10,000 accounts. NOT APPLIED: owner's approval required.
--
-- Before: every opening of the world goal, of the common quest, of the factions and of the expedition walked through the members one by one.
-- With 10,000 accounts one reading took from 2 to 6 seconds on a fast machine (from 4 to 10 in production, for a limit of 8), and only the
-- first 5,000 members were counted. The first player to open the screen after the end of a season did the final count of everybody.
-- Now:
--   private.titan_shared_members_totals(kind, key)   minutes and active days of every member of one group, in one reading of their sessions
--   private.titan_shared_totals                      one line for each large group: a sum, a number of members, a time. No account in it.
--   private.titan_shared_state                       one line: the last pass, how long it took, how many groups failed
--   private.titan_shared_totals_refresh_v1()         computes the lines, for ALL the members, and closes the finished seasons
--   task titan_refresh_shared_totals                 every 15 minutes (only where pg_cron exists)
--   the five readings (world goal, common quest, factions, expedition board, season): same answers, same keys, same rights.
-- A group of 200 members or fewer is counted at the reading, as before: a session counts at once and nothing is stored. Above, the total is the one
-- of the last pass; the player's own minutes are always exact and the total is never smaller than them. A line that does not exist yet
-- (first minutes of a week, first pass) is replaced by a count at the reading, never by a zero.
--
-- Existing rows are not touched. The applications work with and without it, and do not change. Requires 20261226040100. Idempotent.
-- The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-23.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

create table if not exists private.titan_shared_totals (
  kind text not null check (kind in ('world_goal', 'common_quest', 'faction', 'expedition')),
  key text not null,
  starts_on date not null,             -- first day counted: a faction starts again every Monday
  minutes numeric not null,
  members integer not null,
  computed_at timestamptz not null,
  took_ms integer not null,
  primary key (kind, key)
);
-- One line: the last pass, whether it had a large group to count or not.
create table if not exists private.titan_shared_state (
  one boolean primary key default true check (one),
  last_run_at timestamptz,
  failed integer not null default 0,
  took_ms integer not null default 0
);
insert into private.titan_shared_state (one) values (true) on conflict do nothing;
alter table private.titan_shared_totals enable row level security;
alter table private.titan_shared_state enable row level security;
revoke all on table private.titan_shared_totals, private.titan_shared_state from public, anon, authenticated, service_role;

-- Up to this many members, one reading counts them all in a fraction of a second.
create or replace function private.titan_shared_live_limit()
returns integer
language sql
immutable
set search_path = ''
as $function$ select 200 $function$;

-- The sessions that count, the day of a session and the cap of a day are those of private.titan_counted_sessions and private.titan_day_facts;
-- of private.titan_expedition_member for an expedition. sql/tests/300_shared_totals.sql compares them with these functions, member by member.
create or replace function private.titan_shared_members_totals(p_kind text, p_key text, p_days boolean default false)
returns table(user_id uuid, minutes numeric, days integer)
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  v_from date; v_to date;                       -- days counted, the last one excluded; null: every day between the two instants
  v_at timestamptz; v_until timestamptz; v_floor timestamptz := '-infinity'; v_cap numeric := 90; v_rule smallint := 2;
begin
  case p_kind
    when 'world_goal' then select g.starts_on, g.ends_on + 1 into v_from, v_to from private.titan_world_goals g where g.id = p_key::uuid;
    when 'common_quest' then select q.week_start, q.week_start + 7 into v_from, v_to from private.titan_common_quests q where q.id = p_key::uuid;
    when 'season' then select s.starts_on, s.ends_on + 1 into v_from, v_to from private.titan_seasons s where s.id = p_key::uuid;
    when 'faction' then
      v_from := date_trunc('week', now() at time zone 'Europe/Paris')::date; v_to := v_from + 7;
      v_floor := (v_from::timestamp at time zone 'Europe/Paris') - interval '1 day';
    when 'expedition' then
      select e.starts_at, e.ends_at, e.starts_at, e.daily_cap, e.day_rule into v_at, v_until, v_floor, v_cap, v_rule from public.titan_expeditions e where e.id = p_key;
  end case;
  if v_from is not null then
    v_at := (v_from::timestamp at time zone 'UTC') - interval '1 day'; v_until := (v_to::timestamp at time zone 'UTC') + interval '1 day';
  end if;
  return query
  with members as (
    select m.user_id, m.joined_at from private.titan_world_goal_members m where p_kind = 'world_goal' and m.goal_id = case when p_kind = 'world_goal' then p_key::uuid end
    union all select m.user_id, m.joined_at from private.titan_common_quest_members m where p_kind = 'common_quest' and m.quest_id = case when p_kind = 'common_quest' then p_key::uuid end
    union all select m.user_id, m.joined_at from private.titan_season_members m where p_kind = 'season' and m.season_id = case when p_kind = 'season' then p_key::uuid end
    union all select m.user_id, m.joined_at from private.titan_faction_members m where p_kind = 'faction' and m.faction_key = p_key
    union all select m.user_id, m.joined_at from public.titan_expedition_members m where p_kind = 'expedition' and m.expedition_id = p_key
  ), session as (
    select m.user_id, s.day, s.practice, s.effort
      from members m
      -- « offset 0 »: always the few sessions of one member after the other, through the index (user_id, date). The planner takes the conditions
      -- on the JSON for so rare that it would otherwise compare every session with every member.
      cross join lateral (
        select case when v_rule = 1 then (l.date at time zone 'Europe/Paris')::date else private.titan_session_day(l.date, l.details) end as day,
               case when p_days then private.titan_session_minutes(l.sport, l.unit, l.val, l.details) end as practice,
               -- A number is read directly; anything else goes through the function that forgives a wrong shape.
               case when jsonb_typeof(l.details -> 'effort' -> 'effort_minutes') = 'number' then (l.details -> 'effort' ->> 'effort_minutes')::numeric
                    else coalesce(public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'), 0) end as effort
          from public.training_logs l
         where l.user_id = m.user_id and l.date >= v_at and l.date < v_until and l.date <= now() and l.created_at >= greatest(m.joined_at, v_floor)
           and l.archived_at is null and l.is_suspicious is not true and coalesce(l.status, 'valid') = 'valid'
           and l.details ->> 'serverReward' = 'true' and coalesce(l.details ->> 'historical', 'false') <> 'true'
           and not exists (select 1 from private.titan_reward_holds h where h.log_id = l.id and h.status in ('held', 'cancelled'))
        offset 0) s
  ), one_day as (
    select s.user_id, least(v_cap, sum(s.effort)) as effort, v_rule = 1 or private.titan_day_is_active(sum(s.practice)) as active
      from session s where v_from is null or (s.day >= v_from and s.day < v_to)
     group by s.user_id, s.day
  )
  select d.user_id, sum(d.effort), count(*) filter (where p_days and d.active)::integer from one_day d group by d.user_id;
end;
$function$;

-- What a reading shows for a group of p_members members whose count starts on p_from. p_floor: the reader's own minutes.
create or replace function private.titan_shared_total(p_kind text, p_key text, p_from date, p_members integer, p_floor numeric default 0)
returns numeric
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  v_minutes numeric;
begin
  if p_members > private.titan_shared_live_limit() then
    select t.minutes into v_minutes from private.titan_shared_totals t where t.kind = p_kind and t.key = p_key and t.starts_on = p_from;
    if found then return greatest(v_minutes, p_floor); end if;
  end if;
  return (select coalesce(sum(t.minutes), 0) from private.titan_shared_members_totals(p_kind, p_key) t);
end;
$function$;

-- The end of a season, for all its members in one reading.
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
  update private.titan_season_members m set final_minutes = coalesce(round(t.minutes)::integer, 0), final_days = coalesce(t.days, 0)
    from private.titan_season_members k left join private.titan_shared_members_totals('season', p_id::text, true) t on t.user_id = k.user_id
   where k.season_id = p_id and m.season_id = p_id and m.user_id = k.user_id;
  select coalesce(sum(final_minutes), 0), count(*) into v_total, v_members from private.titan_season_members where season_id = p_id;
  update private.titan_seasons set closed_at = now(),
    result = jsonb_build_object('participants', v_members, 'minutes', v_total, 'rulesVersion', v_s.rules_version, 'frozenAt', now())
   where id = p_id;
  return true;
end;
$function$;

-- The task. One group that fails does not stop the others: it keeps its last total, whose age is watched (20270105170700).
create or replace function private.titan_shared_totals_refresh_v1()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_start timestamptz := clock_timestamp(); v_one timestamptz;
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_done integer := 0; v_failed integer := 0; v_seasons integer := 0; v_ms integer;
  g record; v_minutes numeric;
begin
  -- A pass that lasts longer than 15 minutes is never doubled.
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('titan_shared_totals_refresh', 0)) then return jsonb_build_object('skipped', true); end if;
  for g in
    select * from (
      (select 'world_goal' as kind, w.id::text as key, w.starts_on, (w.ends_on + 1)::timestamp at time zone 'Europe/Paris' as ends_at,
              (select count(*)::integer from private.titan_world_goal_members m where m.goal_id = w.id) as members
         from private.titan_world_goals w where w.starts_on <= v_today and w.ends_on + 7 >= v_today)
      union all
      (select 'common_quest', q.id::text, q.week_start, (q.week_start + 7)::timestamp at time zone 'Europe/Paris',
              (select count(*)::integer from private.titan_common_quest_members m where m.quest_id = q.id)
         from private.titan_common_quests q where q.week_start between v_monday - 7 and v_monday)
      union all
      (select 'faction', m.faction_key, v_monday, 'infinity'::timestamptz, count(*)::integer from private.titan_faction_members m where m.faction_key is not null group by m.faction_key)
      union all
      (select 'expedition', e.id, (e.starts_at at time zone 'UTC')::date, e.ends_at,
              (select count(*)::integer from public.titan_expedition_members m where m.expedition_id = e.id)
         from public.titan_expeditions e where e.published and e.starts_at <= now())) x
     where x.members > private.titan_shared_live_limit()
       -- Finished for two days: a late correction is still taken, once a day.
       and (x.ends_at > now() - interval '2 days' or not exists (
         select 1 from private.titan_shared_totals t where t.kind = x.kind and t.key = x.key and t.starts_on = x.starts_on and t.computed_at > now() - interval '1 day'))
     order by x.kind, x.key
  loop
    begin
      v_one := clock_timestamp();
      select coalesce(sum(t.minutes), 0) into v_minutes from private.titan_shared_members_totals(g.kind, g.key) t;
      insert into private.titan_shared_totals (kind, key, starts_on, minutes, members, computed_at, took_ms)
        values (g.kind, g.key, g.starts_on, v_minutes, g.members, now(), round(extract(epoch from clock_timestamp() - v_one) * 1000))
        on conflict (kind, key) do update set starts_on = excluded.starts_on, minutes = excluded.minutes, members = excluded.members,
          computed_at = excluded.computed_at, took_ms = excluded.took_ms;
      v_done := v_done + 1;
    exception when others then
      v_failed := v_failed + 1;
      raise warning 'titan_shared_totals_refresh_v1: % % skipped: %', g.kind, g.key, sqlerrm;
    end;
  end loop;
  for g in select s.id from private.titan_seasons s where s.closed_at is null and s.ends_on < v_today loop
    begin
      if private.titan_season_freeze(g.id) then v_seasons := v_seasons + 1; end if;
    exception when others then
      v_failed := v_failed + 1;
      raise warning 'titan_shared_totals_refresh_v1: season % not closed: %', g.id, sqlerrm;
    end;
  end loop;
  delete from private.titan_shared_totals t where t.computed_at < now() - interval '90 days';
  v_ms := round(extract(epoch from clock_timestamp() - v_start) * 1000);
  insert into private.titan_shared_state (last_run_at, failed, took_ms) values (now(), v_failed, v_ms)
    on conflict (one) do update set last_run_at = excluded.last_run_at, failed = excluded.failed, took_ms = excluded.took_ms;
  return jsonb_build_object('totals', v_done, 'seasons', v_seasons, 'failed', v_failed, 'ms', v_ms);
end;
$function$;
revoke all on function private.titan_shared_live_limit(), private.titan_shared_members_totals(text, text, boolean), private.titan_shared_total(text, text, date, integer, numeric),
  private.titan_season_freeze(uuid), private.titan_shared_totals_refresh_v1() from public, anon, authenticated, service_role;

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
  v_since timestamptz;
  v_level integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_g from private.titan_world_goals where starts_on <= v_today and ends_on + 7 >= v_today order by starts_on desc limit 1;
  if not found then return null; end if;
  v_to := (v_g.ends_on + 1)::timestamp at time zone 'Europe/Paris';
  select count(*)::integer into v_members from private.titan_world_goal_members m where m.goal_id = v_g.id;
  select m.joined_at into v_since from private.titan_world_goal_members m where m.goal_id = v_g.id and m.user_id = v_uid;
  if v_since is not null then select coalesce(sum(d.minutes), 0) into v_mine from private.titan_day_totals(v_uid, v_g.starts_on, v_g.ends_on + 1, v_since) d; end if;
  v_total := private.titan_shared_total('world_goal', v_g.id::text, v_g.starts_on, v_members, v_mine);
  v_level := case when v_total >= v_g.level3 then 3 when v_total >= v_g.level2 then 2 when v_total >= v_g.level1 then 1 else 0 end;
  return jsonb_build_object('id', v_g.id, 'title', v_g.title, 'detail', v_g.detail, 'startsOn', v_g.starts_on, 'endsOn', v_g.ends_on,
    'levels', jsonb_build_array(v_g.level1, v_g.level2, v_g.level3), 'minutes', round(v_total), 'members', v_members, 'joined', v_since is not null, 'mine', round(v_mine),
    'level', v_level, 'state', case when now() >= v_to then 'closed' when v_today < v_g.starts_on then 'upcoming' else 'open' end);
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
  v_since timestamptz;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_q from private.titan_common_quests where week_start between v_week - 7 and v_week order by week_start desc limit 1;
  if not found then return null; end if;
  v_to := (v_q.week_start + 7)::timestamp at time zone 'Europe/Paris';
  select count(*)::integer into v_members from private.titan_common_quest_members m where m.quest_id = v_q.id;
  select m.joined_at into v_since from private.titan_common_quest_members m where m.quest_id = v_q.id and m.user_id = v_uid;
  if v_since is not null then select coalesce(sum(d.minutes), 0) into v_mine from private.titan_day_totals(v_uid, v_q.week_start, v_q.week_start + 7, v_since) d; end if;
  v_total := private.titan_shared_total('common_quest', v_q.id::text, v_q.week_start, v_members, v_mine);
  return jsonb_build_object('id', v_q.id, 'title', v_q.title, 'detail', v_q.detail, 'weekStart', v_q.week_start, 'endsAt', v_to,
    'target', v_q.target_minutes, 'minutes', round(v_total), 'members', v_members, 'joined', v_since is not null, 'mine', round(v_mine),
    'state', case when v_total >= v_q.target_minutes then 'done' when now() >= v_to then 'closed' else 'open' end);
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
        'minutes', case when s.n >= 5 then private.titan_shared_total('faction', f.key, v_monday, s.n)::integer else null end) order by f.sort_order)
      from private.titan_factions f
      left join (select m.faction_key, count(*)::integer as n from private.titan_faction_members m group by m.faction_key) s on s.faction_key = f.key));
end;
$function$;

create or replace function public.titan_expedition_board(p_id text default null::text)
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
  if v_uid is not null then
    select joined_at into v_joined from public.titan_expedition_members where expedition_id = v_e.id and user_id = v_uid;
    if v_joined is not null then
      select d.minutes, d.days into v_my_minutes, v_my_days from private.titan_expedition_member(v_e.id, v_uid) d;
    end if;
  end if;
  v_total := private.titan_shared_total('expedition', v_e.id, (v_e.starts_at at time zone 'UTC')::date, v_members, v_my_minutes);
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
  -- A season that ended is frozen on first read (idempotent); until the last day is over for every member, it stays readable. A large one is
  -- left to the task, unless the task has not done it one hour after the last day ended everywhere.
  for v_id in select s.id from private.titan_seasons s where s.closed_at is null and s.ends_on < v_today
      and (now() > ((s.ends_on + 1)::timestamp at time zone 'Europe/Paris') + interval '15 hours'
           or (select count(*) from private.titan_season_members m where m.season_id = s.id) <= private.titan_shared_live_limit()) loop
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

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'titan_refresh_shared_totals') then
      perform cron.schedule('titan_refresh_shared_totals', '4-59/15 * * * *', 'select private.titan_shared_totals_refresh_v1();');
    end if;
  end if;
exception when others then
  raise notice 'titan_refresh_shared_totals not scheduled: %', sqlerrm;
end $$;
-- A first pass at once, so that no reading has to count a large group.
select private.titan_shared_totals_refresh_v1();
