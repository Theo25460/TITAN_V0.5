-- Undoes the package release-v2-11 (mission R4; migrations 20261226040100, 20261226040200, 20261226040300). NEVER without the written approval of
--   the owner, like a migration.
-- Lost: which rule each expedition was announced with (titan_expeditions.day_rule). Applied again, the package gives the older rule to all of them.
-- Kept: sessions, corrected efforts, XP, credits, claims, titles and frozen results. A day under ten minutes counts again in the challenges,
--   seasons and meetings under way.
-- Undo first: v2-45, v2-44, v2-43, v2-42, v2-39, v2-38, v2-37, v2-36, v2-35, v2-34, v2-31, v2-27, v2-23, v2-22, v2-21, v2-20, v2-17, v2-15, v2-14. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-11/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20261226040300') then raise exception 'NOT_APPLIED: release-v2-11 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_active_day_count(uuid[])', 'f8aa491a97003f3a19498d013680fbe1'),
    ('private.titan_adventure_branch_state(uuid,text)', 'af766cf54be7f2d4edd5008cd581f7b2'),
    ('private.titan_adventure_chronicle_effort(uuid,text,timestamp with time zone)', '6b446fd0d02633ea74029e31d01a5a33'),
    ('private.titan_adventure_quest_profile(timestamp with time zone,text)', '20cad17657a9e3f75c8625f365bfc44c'),
    ('private.titan_adventure_quest_state(uuid,text)', '8e6520f522b1c7f1bc75c0ae97eeda5c'),
    ('private.titan_buddy_close(uuid)', '5c5be6df1fec211f25957ece0e203b5c'),
    ('private.titan_buddy_days(uuid,date,date,timestamp with time zone)', '59bcc77f8e37bf57e8c58578ccdc10ff'),
    ('private.titan_buddy_live(uuid)', 'aea225b8f890010ebc2d76453c1a698b'),
    ('private.titan_cadence_week(uuid,date)', 'd3b65caa8f43eb1d0d4ed5110fd721d9'),
    ('private.titan_challenge_progress(uuid,uuid)', '08617139a1c16bf585a675cb32495420'),
    ('private.titan_club_match_days(uuid,uuid,timestamp with time zone)', 'c0a2490744af43c8c384693f818c782d'),
    ('private.titan_club_season_days(uuid,uuid,timestamp with time zone,timestamp with time zone)', '51cada6be763a88e5b1321d5eccf376e'),
    ('private.titan_confirmed_sessions(uuid,timestamp with time zone,timestamp with time zone,timestamp with time zone)', '13d8e1cc7a8257e408494e1a27431ca8'),
    ('private.titan_counted_sessions(uuid,timestamp with time zone,timestamp with time zone,timestamp with time zone)', 'dd18e5e05fca2fa8509df3147b8c6820'),
    ('private.titan_day_facts(uuid,timestamp with time zone,timestamp with time zone,timestamp with time zone,numeric)', '146a8565fa48ca1e2a6f7e35461b2070'),
    ('private.titan_day_is_active(numeric)', '31ef7b31e58ac7b819151570eecaeed9'),
    ('private.titan_day_over(date,uuid)', '6d1af7575c3e6a9d317e6d977e78e9b5'),
    ('private.titan_day_totals(uuid,date,date,timestamp with time zone,numeric)', '6499641f77836ee35003d62d07eab929'),
    ('private.titan_declared_minutes(jsonb)', 'b32f06b72dbba20ba37b490d860984be'),
    ('private.titan_effort_days(uuid,timestamp with time zone,timestamp with time zone,timestamp with time zone,numeric)', '981c7d439ec8b74461b45b8a09b6c0f9'),
    ('private.titan_eligible_sessions(uuid,timestamp with time zone,timestamp with time zone)', '99ad4f6699ffbd2ee930b4b925df8816'),
    ('private.titan_expedition_member(text,uuid)', 'bc3cadd2d60f2cdcb59ac01d81bef5ec'),
    ('private.titan_fair_score(uuid,text)', 'f01c3e7c169cb95f5545a72f927de574'),
    ('private.titan_periodic_quests(uuid,timestamp with time zone)', 'b3c0efbe02d64314c580c1f5dbf733d7'),
    ('private.titan_practice_30d(uuid)', 'c7ac8f12e97d3d8b7b7d0f9b91eac2d8'),
    ('private.titan_season_freeze(uuid)', '6bfd56e73ba1b2f5601f28affbd42256'),
    ('private.titan_session_day(timestamp with time zone,jsonb)', '4f54c48181b27b1f65d100dd429c1256'),
    ('private.titan_session_effort(text,text,numeric,jsonb)', '4c143260e69f03bbdc10af5ac5973743'),
    ('private.titan_session_minutes(text,text,numeric,jsonb)', '092365bb41d3b47ebb94a72d9613e783'),
    ('private.titan_session_risk(uuid,integer)', '46ad2bcead41b0943d5298c6a7e9d8d9'),
    ('private.titan_session_zone(jsonb)', '58cd7d84eebd34e08fa3ade617bd64c0'),
    ('private.titan_title_earned(uuid,text)', 'eb12d091d3a372c57c6d81790147b7b5'),
    ('private.titan_update_training_session(uuid,integer,jsonb)', 'ab21d2f9644c579183f4801b1110dbe1'),
    ('private.titan_user_today(uuid)', '74ee74cd18c5ebcf5f91b4ac0116fa7f'),
    ('private.titan_user_zone(uuid)', 'a3a8f7aeb42924f62b11bfd95378dd75'),
    ('public.titan_adventure_evidence(text)', '63e9e0a20cb3110162c427006b994638'),
    ('public.titan_adventure_rpg_action_v1(text,text,integer,integer)', '52b243a5eee743bb6ef3e59c8bf4b3ff'),
    ('public.titan_adventure_rpg_snapshot_v1(text)', 'e97175b9b24ac3caf5a6a0af5a144c77'),
    ('public.titan_buddy_v1()', '17508d0747e981c10dca7922cd3c04c4'),
    ('public.titan_cadence_week_claim_v1(date)', 'db28bcf88dd2f659f63ab0f64fa054f5'),
    ('public.titan_cadence_week_status_v1()', '603f4aba7f629cd0cf0dc1f5aa5ae004'),
    ('public.titan_chapters_v1()', 'be80d8aa629eaf9af01371c2652c375a'),
    ('public.titan_claim_achievement(text)', '45ec987a3ad66214b391e42b9d73f5bf'),
    ('public.titan_club_week_v1(uuid)', 'e9a45f752bf113b7c77a7ef6b40ac3c8'),
    ('public.titan_common_quest_v1()', 'dab8c6e5883844c84e0968e3bae341c6'),
    ('public.titan_compare_periods(integer,text,text)', '09e8fc54c0e33e42995c1dacde083137'),
    ('public.titan_expedition_board(text)', 'aa091aaf7e3e83c8d8bda4159e9ea613'),
    ('public.titan_expedition_titles()', '65e66aa5bc4adf6e7563b4efca72beb2'),
    ('public.titan_faction_v1()', '898b61eff114f8698f142e0801fc48c6'),
    ('public.titan_get_my_guild()', '8fe24fcfd9889e20543e40c12270d56f'),
    ('public.titan_guild_history_v1(integer)', 'ff9e74a340ac789b92b2f6b9d95b0d28'),
    ('public.titan_guild_week()', '5d3d6310f88af90d39a1aaa3a46ea35e'),
    ('public.titan_practice_report(text,integer,text)', '85c31c9b123dc87b15033c9b1c76b3bd'),
    ('public.titan_public_card(text)', '8c7104c9dab55c29866065e74472667d'),
    ('public.titan_season_v1()', '6625770f4f428a2d72783e9824d99f28'),
    ('public.titan_social_digest_v1(timestamp with time zone)', '8bdfe55bae17bbe640fa5a07dcda6f3e'),
    ('public.titan_social_overview()', '78aa80f00f9c1ab04d72cf607ff5670f'),
    ('public.titan_training_insights(timestamp with time zone,timestamp with time zone,text,text)', '3ed91e3e2c786ad4041590c9cc2b456e'),
    ('public.titan_week_start(timestamp with time zone)', '932220babf9b3325f703cacccff5335f'),
    ('public.titan_world_goal_v1()', 'ed570286f75e909cd0f94bb40376fb59')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-11 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(day_rule|titan_active_day_count|titan_counted_sessions|titan_day_facts|titan_day_is_active|titan_day_over|titan_day_totals|'
      || 'titan_declared_minutes|titan_expedition_member|titan_session_day|titan_session_effort|titan_session_minutes|titan_session_zone|'
      || 'titan_user_today|titan_user_zone)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-11 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION private.titan_adventure_branch_state(p_uid uuid, p_world text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  select coalesce(sum(l.effort), 0), count(distinct l.day) filter (where l.effort > 0) into v_effort, v_days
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

CREATE OR REPLACE FUNCTION private.titan_adventure_chronicle_effort(p_uid uuid, p_world text, p_since timestamp with time zone)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('effort', coalesce(sum(l.effort), 0), 'days', count(distinct l.day) filter (where l.effort > 0))
    from private.adventure_effort_ledger l
    join public.training_logs t on t.id = l.source_id and t.user_id = l.user_id
   where p_since is not null and l.user_id = p_uid and l.world_id = p_world and t.created_at >= p_since and t.date >= p_since
     and t.archived_at is null and t.is_suspicious is not true and t.status not in ('rejected', 'flagged', 'pending_review')
     and t.details->>'serverReward' = 'true' and coalesce(t.details->>'historical', 'false') <> 'true';
$function$;

CREATE OR REPLACE FUNCTION private.titan_adventure_quest_profile(p_anchor timestamp with time zone, p_timezone text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with eligible as (
    select (l.date at time zone p_timezone)::date as day,
      greatest(0,coalesce(public.titan_numeric_from_json(l.details->'effort','effort_minutes'),
        public.titan_numeric_from_json(public.titan_effort_v300(l.sport,l.unit,l.val,l.details),'effort_minutes'),0)) as effort
    from public.training_logs l
    where l.user_id=(select auth.uid()) and l.date>=p_anchor-interval '28 days' and l.date<p_anchor
      and l.created_at<p_anchor and l.val>0 and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status,'valid') not in ('rejected','flagged','pending_review')
      and l.details->>'serverReward'='true' and coalesce(l.details->>'historical','false')<>'true'
  ), daily as (
    select day,least(90,sum(effort)) as effort from eligible group by day
  ), stats as (
    select count(*)::integer as days,
      percentile_cont(0.5) within group (order by effort) filter(where effort>0) as median from daily
  )
  select jsonb_build_object('version',1,'days',days,'daysTarget',case when days<=4 then 1 when days<=12 then 2 else 3 end,
    'effortTarget',least(45,greatest(15,round(coalesce(median,30)::numeric/10)*5)),
    'windowDays',28,'frozen_at',p_anchor) from stats;
$function$;

CREATE OR REPLACE FUNCTION private.titan_adventure_quest_state(p_uid uuid, p_chain text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    select count(distinct (t.date at time zone 'UTC')::date) into v_days
      from public.training_logs t
     where t.user_id = p_uid and t.created_at >= q.chosen_at and t.date >= q.chosen_at
       and t.archived_at is null and t.is_suspicious is not true and t.status not in ('rejected', 'flagged', 'pending_review')
       and t.details->>'serverReward' = 'true' and coalesce(t.details->>'historical', 'false') <> 'true';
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

CREATE OR REPLACE FUNCTION private.titan_buddy_close(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_b private.titan_buddies%rowtype;
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_a integer; v_i integer;
begin
  select * into v_b from private.titan_buddies where id = p_id and status in ('pending', 'active') for update;
  if not found then return; end if;
  if v_b.status = 'active' and v_b.ends_on < v_today and private.titan_are_friends(v_b.inviter_id, v_b.invitee_id) then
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

CREATE OR REPLACE FUNCTION private.titan_buddy_days(p_user uuid, p_from date, p_to date, p_since timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select count(*)::integer from private.titan_effort_days(p_user, p_from::timestamp at time zone 'Europe/Paris', (p_to + 1)::timestamp at time zone 'Europe/Paris', p_since, 90) d where d.minutes > 0;
$function$;

CREATE OR REPLACE FUNCTION private.titan_buddy_live(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from private.titan_buddies b
     where b.id = p_id and b.status in ('pending', 'active')
       and (b.ends_on is null or b.ends_on >= (now() at time zone 'Europe/Paris')::date)
       and private.titan_are_friends(b.inviter_id, b.invitee_id)
       and not exists (select 1 from public.profiles p where p.id in (b.inviter_id, b.invitee_id) and coalesce(p.is_suspended, false)));
$function$;

CREATE OR REPLACE FUNCTION private.titan_cadence_week(p_user uuid, p_week date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_target integer;
  v_days integer;
  v_from timestamptz := p_week::timestamp at time zone 'Europe/Paris';
  v_to timestamptz := (p_week + 7)::timestamp at time zone 'Europe/Paris';
begin
  select least(7, greatest(1, coalesce(nullif(p.game_state -> 'user' ->> 'weeklyGoalSessions', '')::integer, 3))) into v_target
    from public.profiles p where p.id = p_user;
  select count(*)::integer into v_days from private.titan_effort_days(p_user, v_from, v_to, '-infinity'::timestamptz, 90) d where d.minutes > 0;
  return jsonb_build_object('week', p_week, 'days', least(7, coalesce(v_days, 0)), 'target', coalesce(v_target, 3),
    'held', coalesce(v_days, 0) >= coalesce(v_target, 3),
    'claimed', exists (select 1 from private.titan_cadence_claims c where c.user_id = p_user and c.week_start = p_week),
    'reward', 50);
end;
$function$;

CREATE OR REPLACE FUNCTION private.titan_challenge_progress(p_challenge uuid, p_user uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with c as (select * from public.titan_challenges where id = p_challenge),
  d as (
    select e.* from c, private.titan_effort_days(p_user, c.starts_at, c.ends_at, c.starts_at, 90) e where c.kind = 'individual'
  ),
  dist as (
    select coalesce(sum(least(s.val, 300)), 0) as km
    from c, private.titan_confirmed_sessions(p_user, c.starts_at, c.ends_at, c.starts_at) s
    where c.kind = 'individual' and s.sport = c.sport and s.unit = 'km'
  )
  select round(case c.metric
    when 'effort_minutes' then coalesce((select sum(minutes) from d), 0)
    when 'active_days' then coalesce((select count(*) from d), 0)
    when 'sessions' then coalesce((select sum(sessions) from d), 0)
    when 'pitches' then least(ceil(greatest(1, round(c.target)) * 1.5), (private.titan_cordee_member(c.id, p_user)->>'pitches')::numeric)
    else (select km from dist) end, 1)
  from c;
$function$;

CREATE OR REPLACE FUNCTION private.titan_club_match_days(p_match uuid, p_user uuid, p_asof timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select count(*)::integer from (
    select x.day
      from (select private.titan_club_match_range(p_match, p_user) * tstzrange('-infinity', p_asof, '[)') as clip) c
      cross join lateral private.titan_confirmed_sessions(p_user, lower(c.clip), upper(c.clip), lower(c.clip)) x
      join public.training_logs l on l.id = x.log_id and l.created_at < p_asof
     where not isempty(c.clip)
     group by x.day
    having least(90, sum(x.effort_minutes)) >= 12) d;
$function$;

CREATE OR REPLACE FUNCTION private.titan_club_season_days(p_season uuid, p_user uuid, p_from timestamp with time zone DEFAULT '-infinity'::timestamp with time zone, p_to timestamp with time zone DEFAULT 'infinity'::timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select count(*)::integer from (
    select x.day
      from unnest(private.titan_club_season_ranges(p_season, p_user, now())) as u(rng)
      cross join lateral (select u.rng * tstzrange(p_from, p_to, '[)') as clip) c
      cross join lateral private.titan_confirmed_sessions(p_user, lower(c.clip), upper(c.clip), lower(c.clip)) x
     where not isempty(c.clip)
     group by x.day
    having least(90, sum(x.effort_minutes)) >= 12) d;
$function$;

CREATE OR REPLACE FUNCTION private.titan_confirmed_sessions(p_user uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_created_after timestamp with time zone)
 RETURNS TABLE(log_id uuid, day date, sport text, effort_minutes numeric, unit text, val numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select l.id, (l.date at time zone 'Europe/Paris')::date, l.sport,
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

CREATE OR REPLACE FUNCTION private.titan_effort_days(p_user uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_created_after timestamp with time zone, p_cap numeric DEFAULT 90)
 RETURNS TABLE(day date, minutes numeric, sessions integer, distance_km numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select s.day, least(p_cap, sum(s.effort_minutes)), least(2, count(*))::integer,
         sum(case when s.unit = 'km' then least(s.val, 300) else 0 end)
  from private.titan_confirmed_sessions(p_user, p_from, p_to, p_created_after) s
  group by s.day;
$function$;

CREATE OR REPLACE FUNCTION private.titan_eligible_sessions(p_uid uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS TABLE(log_id uuid, sport text, day date, minutes numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select l.id, l.sport, (l.date at time zone 'Europe/Paris')::date,
         greatest(0, coalesce(public.titan_numeric_from_json(l.details -> 'effort', 'minutes'), public.titan_numeric_from_json(l.details, 'duration'), 0))
  from public.training_logs l
  where l.user_id = p_uid and l.date >= p_from and l.date < p_to and l.val > 0
    and l.archived_at is null and l.is_suspicious is not true
    and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
    and l.details ->> 'serverReward' = 'true' and coalesce(l.details ->> 'historical', 'false') <> 'true'
    and not exists (select 1 from private.titan_reward_holds h where h.log_id = l.id and h.status in ('held', 'cancelled'));
$function$;

CREATE OR REPLACE FUNCTION private.titan_fair_score(p_user uuid, p_sport text DEFAULT NULL::text)
 RETURNS TABLE(score integer, active_days integer, recent_minutes integer, previous_minutes integer, progress_pct integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with per_day as (
    select s.day, least(90, sum(s.effort_minutes)) as minutes
      from private.titan_confirmed_sessions(p_user, (((now() at time zone 'Europe/Paris')::date - 27)::timestamp at time zone 'Europe/Paris'),
             'infinity'::timestamptz, '-infinity'::timestamptz) s
     where (p_sport is null or s.sport = p_sport)
     group by 1
  ), agg as (
    select count(*) filter (where minutes > 0)::integer as days,
           coalesce(sum(minutes) filter (where day > (now() at time zone 'Europe/Paris')::date - 14), 0) as recent,
           coalesce(sum(minutes) filter (where day <= (now() at time zone 'Europe/Paris')::date - 14), 0) as previous
      from per_day
  )
  select round(100 * (0.6 * least(1, a.days / 12.0) + 0.4 * greatest(0, least(1, (a.recent - a.previous) / greatest(a.previous, 60)))))::integer,
         a.days, round(a.recent)::integer, round(a.previous)::integer,
         round(100 * greatest(0, least(1, (a.recent - a.previous) / greatest(a.previous, 60))))::integer
    from agg a where a.days > 0;
$function$;

CREATE OR REPLACE FUNCTION private.titan_periodic_quests(p_uid uuid, p_now timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_today date := (p_now at time zone 'Europe/Paris')::date;
  v_week date := date_trunc('week', v_today)::date;
  v_month date := date_trunc('month', v_today)::date;
  v_next_month date := (date_trunc('month', v_today) + interval '1 month')::date;
  v_from timestamptz := ((least(v_week - 56, (v_month - interval '3 months')::date, v_today - 90))::timestamp at time zone 'Europe/Paris');
  v_to timestamptz := ((greatest(v_week + 7, v_next_month))::timestamp at time zone 'Europe/Paris');
  v_s jsonb;   -- admissible sessions of the window, read once
  v_wk jsonb;  -- eight complete weeks before this one
  v_mo jsonb;  -- three complete months before this one
  v_sessions8 integer; v_active_weeks integer; v_recent2 integer; v_med_days numeric; v_med_min numeric; v_base_days integer; v_stable boolean;
  v_kind text; v_target jsonb; v_progress jsonb; v_complete boolean; v_focus jsonb;
  v_w_days integer; v_w_minutes numeric; v_w_long integer;
  v_week_q jsonb; v_month_q jsonb;
  v_m_sports integer; v_m_days integer; v_m_med_sports numeric; v_m_med_days numeric; v_sports90 integer; v_m_ok boolean; v_m_target integer; v_m_active boolean;
  v_weeks_claimed integer; v_months_claimed integer;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', log_id, 'sport', sport, 'day', day, 'min', minutes)), '[]'::jsonb) into v_s
    from private.titan_eligible_sessions(p_uid, v_from, v_to);

  select coalesce(jsonb_agg(jsonb_build_object('k', g.k, 'days', w.days, 'minutes', w.minutes, 'sessions', w.sessions) order by g.k), '[]'::jsonb) into v_wk
    from generate_series(1, 8) g(k)
    cross join lateral (
      select count(distinct s.day)::integer as days, coalesce(sum(s.min), 0) as minutes, count(s.id)::integer as sessions
      from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric)
      where s.day >= v_week - 7 * g.k and s.day < v_week - 7 * g.k + 7) w;

  select coalesce(sum(w.sessions), 0), count(*) filter (where w.k <= 4 and w.days > 0)
    into v_sessions8, v_active_weeks from jsonb_to_recordset(v_wk) w(k integer, days integer, minutes numeric, sessions integer);
  select coalesce(sum(w.sessions), 0) into v_recent2 from jsonb_to_recordset(v_wk) w(k integer, days integer, minutes numeric, sessions integer) where w.k <= 2;
  select percentile_cont(0.5) within group (order by w.days), percentile_cont(0.5) within group (order by w.minutes) into v_med_days, v_med_min
    from jsonb_to_recordset(v_wk) w(k integer, days integer, minutes numeric, sessions integer) where w.k <= 4;
  select coalesce(jsonb_agg(f.sport order by f.m desc), '[]'::jsonb) into v_focus from (
    select s.sport, sum(s.min) as m from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric)
    where s.day >= v_week - 56 and s.day < v_week + 7 group by s.sport having count(*) >= 2 order by sum(s.min) desc limit 3) f;
  select count(distinct s.day)::integer, coalesce(sum(s.min), 0) into v_w_days, v_w_minutes
    from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric) where s.day >= v_week and s.day < v_week + 7;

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
  select count(distinct s.sport)::integer, count(distinct s.day)::integer into v_m_sports, v_m_days
    from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric) where s.day >= v_month and s.day < v_next_month;
  select count(distinct s.sport)::integer into v_sports90 from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric) where s.day > v_today - 90 and s.day <= v_today;
  select coalesce(jsonb_agg(jsonb_build_object('k', g.k, 'sports', m.sports, 'days', m.days) order by g.k), '[]'::jsonb) into v_mo
    from generate_series(1, 3) g(k)
    cross join lateral (
      select count(distinct s.sport)::integer as sports, count(distinct s.day)::integer as days
      from jsonb_to_recordset(v_s) s(id uuid, sport text, day date, min numeric)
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

CREATE OR REPLACE FUNCTION private.titan_practice_30d(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('minutes', coalesce(round(sum(d.minutes))::integer, 0), 'days', count(*) filter (where d.minutes > 0)::integer)
  from private.titan_effort_days(p_user, now() - interval '30 days', now(), '-infinity'::timestamptz, 90) d;
$function$;

CREATE OR REPLACE FUNCTION private.titan_season_freeze(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '30s'
AS $function$
declare
  v_s private.titan_seasons%rowtype;
  v_from timestamptz;
  v_to timestamptz;
  v_total integer;
  v_members integer;
begin
  select * into v_s from private.titan_seasons where id = p_id for update;
  if not found or v_s.closed_at is not null then return false; end if;
  v_to := (v_s.ends_on + 1)::timestamp at time zone 'Europe/Paris';
  if now() < v_to then return false; end if;
  v_from := v_s.starts_on::timestamp at time zone 'Europe/Paris';
  update private.titan_season_members m set
    final_minutes = coalesce((select round(sum(d.minutes))::integer from private.titan_effort_days(m.user_id, v_from, v_to, m.joined_at, 90) d), 0),
    final_days = coalesce((select count(*)::integer from private.titan_effort_days(m.user_id, v_from, v_to, m.joined_at, 90) d where d.minutes > 0), 0)
   where m.season_id = p_id;
  select coalesce(sum(final_minutes), 0), count(*) into v_total, v_members from private.titan_season_members where season_id = p_id;
  update private.titan_seasons set closed_at = now(),
    result = jsonb_build_object('participants', v_members, 'minutes', v_total, 'rulesVersion', v_s.rules_version, 'frozenAt', now())
   where id = p_id;
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION private.titan_session_risk(p_user uuid, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      where not o.hist and (o.date at time zone 'utc')::date = (r.date at time zone 'utc')::date) d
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

CREATE OR REPLACE FUNCTION private.titan_title_earned(p_uid uuid, p_key text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
      cross join lateral (
        select count(*) as days, coalesce(sum(minutes), 0) as minutes
        from private.titan_effort_days(p_uid, e.starts_at, e.ends_at, greatest(x.joined_at, e.starts_at), e.daily_cap)
      ) d
      where e.id = m[1] and e.ends_at < now() and d.days >= e.personal_days and d.minutes >= e.personal_minutes);
  end if;
  m := regexp_match(p_key, '^cordee:(aube|marees|forge|aurores)$');
  if m is not null then
    return exists (select 1 from private.titan_cordee_titles t where t.user_id = p_uid and t.route = m[1]);
  end if;
  return false;
end;
$function$;

CREATE OR REPLACE FUNCTION private.titan_update_training_session(p_id uuid, p_revision integer, p_patch jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
declare
 u uuid:=auth.uid();l public.training_logs%rowtype;v public.training_logs%rowtype;
 ex jsonb;s jsonb;all_ex jsonb:='[]';rows jsonb;clean_rows jsonb;
 weight numeric;reps numeric;rir numeric;volume numeric;total_reps numeric;max_weight numeric;total_volume numeric:=0;all_reps numeric:=0;
 extra record;clean_extras jsonb;
 kind text;seconds numeric;hold_seconds numeric;all_hold_seconds numeric:=0;
begin
 if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 perform 1 from public.profiles where id=u and not coalesce(is_suspended,false) for update;
 if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode='42501'; end if;
 select * into l from public.training_logs where id=p_id and user_id=u for update;
 if not found then raise exception 'SESSION_NOT_FOUND' using errcode='42501'; end if;
 if p_revision is null or l.revision<>p_revision then raise exception 'SESSION_VERSION_CONFLICT' using errcode='PT409'; end if;
 if p_patch is null or jsonb_typeof(p_patch)<>'object' or octet_length(p_patch::text)>100000 then raise exception 'PATCH_INVALID' using errcode='22023'; end if;
 if exists(select 1 from jsonb_object_keys(p_patch) k where k not in ('val','date','note','duration','archived','exercises','extras')) then raise exception 'PATCH_INVALID' using errcode='22023';end if;
 v:=l;
 if p_patch ? 'val' then
  if jsonb_typeof(p_patch->'val')<>'number' then raise exception 'SESSION_INVALID' using errcode='22023'; end if;
  v.val:=(p_patch->>'val')::numeric;
  if jsonb_typeof(l.details->'exercises')='array' and jsonb_array_length(l.details->'exercises')>0 and v.val<>l.val then
   raise exception 'EXERCISE_VOLUME_READ_ONLY' using errcode='22023';end if;
  v.details:=jsonb_set(coalesce(v.details,'{}'),'{val1}',to_jsonb(v.val));
 end if;
 if p_patch ? 'exercises' then
  if jsonb_typeof(l.details->'exercises') is distinct from 'array' or jsonb_array_length(l.details->'exercises')=0 then raise exception 'EXERCISE_SESSION_REQUIRED';end if;
  if jsonb_typeof(p_patch->'exercises') is distinct from 'array' or jsonb_array_length(p_patch->'exercises') not between 1 and 30 then raise exception 'EXERCISES_INVALID';end if;
  for ex in select value from jsonb_array_elements(p_patch->'exercises') loop
   if jsonb_typeof(ex)<>'object' or jsonb_typeof(ex->'name') is distinct from 'string' or length(trim(ex->>'name')) not between 1 and 120 then raise exception 'EXERCISE_NAME_INVALID';end if;
   kind:=coalesce(ex->>'kind','weighted');
   if kind not in ('weighted','bodyweight','hold') then raise exception 'EXERCISE_KIND_INVALID';end if;
   rows:=ex->'setRows';
   if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) not between 1 and 30 then raise exception 'SETS_INVALID';end if;
   clean_rows:='[]';volume:=0;total_reps:=0;max_weight:=0;hold_seconds:=0;
   for s in select value from jsonb_array_elements(rows) loop
    if jsonb_typeof(s->'weight') is distinct from 'number' then raise exception 'SET_INVALID';end if;
    weight:=(s->>'weight')::numeric;rir:=null;
    if weight<0 or weight>1000 then raise exception 'SET_INVALID';end if;
    if kind='hold' then
     if jsonb_typeof(s->'seconds') is distinct from 'number' then raise exception 'SET_INVALID';end if;
     seconds:=(s->>'seconds')::numeric;
     if seconds<1 or seconds>3600 or seconds<>trunc(seconds) then raise exception 'SET_INVALID';end if;
     if s ? 'reps' and s->'reps'<>'null'::jsonb and s->'reps'<>'1'::jsonb then raise exception 'SET_INVALID';end if;
     clean_rows:=clean_rows||jsonb_build_array(jsonb_build_object('weight',weight,'seconds',seconds,'rir',null));
     hold_seconds:=hold_seconds+seconds;
    else
     if jsonb_typeof(s->'reps') is distinct from 'number' or (s ? 'seconds' and s->'seconds'<>'null'::jsonb) then raise exception 'SET_INVALID';end if;
     reps:=(s->>'reps')::numeric;
     if reps<1 or reps>500 or reps<>trunc(reps) then raise exception 'SET_INVALID';end if;
     if s ? 'rir' and s->'rir'<>'null'::jsonb then
       if jsonb_typeof(s->'rir') is distinct from 'number' then raise exception 'RIR_INVALID';end if;
       rir:=(s->>'rir')::numeric;if rir<0 or rir>10 then raise exception 'RIR_INVALID';end if;
     end if;
     clean_rows:=clean_rows||jsonb_build_array(jsonb_build_object('weight',weight,'reps',reps,'rir',rir));
     volume:=volume+weight*reps;total_reps:=total_reps+reps;
    end if;
    max_weight:=greatest(max_weight,weight);
   end loop;
   all_ex:=all_ex||jsonb_build_array(jsonb_build_object('name',left(trim(ex->>'name'),120),'variant',left(coalesce(ex->>'variant',''),100),
     'equipment',left(coalesce(ex->>'equipment',''),100),'kind',kind,'holdSeconds',hold_seconds,'setRows',clean_rows,'sets',jsonb_array_length(clean_rows),'volume',volume,'totalReps',total_reps,
     'weight',max_weight,'reps',round(total_reps/jsonb_array_length(clean_rows)),'rir',null));
   total_volume:=total_volume+volume;all_reps:=all_reps+total_reps;all_hold_seconds:=all_hold_seconds+hold_seconds;
  end loop;
  v.val:=case when total_volume>0 then total_volume when all_reps>0 then all_reps else round(all_hold_seconds/60,2) end;
  v.unit:=case when total_volume>0 then 'kg' when all_reps>0 then 'reps' else 'min' end;
  v.details:=jsonb_set(jsonb_set(jsonb_set(v.details,'{exercises}',all_ex),'{val1}',to_jsonb(v.val)),'{unitOverride}',to_jsonb(v.unit));
 end if;
 if p_patch ? 'extras' then
  v.details:=jsonb_set(v.details,'{extras}',private.titan_merge_session_metrics_v1(l.sport,coalesce(v.details->'extras','{}'::jsonb),p_patch->'extras'));
 end if;
 if p_patch ? 'date' then v.date:=(p_patch->>'date')::timestamptz;v.details:=jsonb_set(v.details,'{performedAt}',coalesce(to_jsonb(v.date),'null'::jsonb));end if;
 if p_patch ? 'note' then
  if jsonb_typeof(p_patch->'note')<>'string' then raise exception 'NOTE_INVALID' using errcode='22023';end if;
  v.details:=jsonb_set(v.details,'{note}',to_jsonb(left(p_patch->>'note',2000)));
 end if;
 if p_patch ? 'duration' then
  if p_patch->'duration'='null'::jsonb and v.unit not in ('min','h') then
   v.details:=v.details-'duration'-'val2';
   if jsonb_typeof(v.details->'gpxStats')='object' then v.details:=jsonb_set(v.details,'{gpxStats}',(v.details->'gpxStats')-'movingMinutes');end if;
  else
   if jsonb_typeof(p_patch->'duration')<>'number' then raise exception 'DURATION_INVALID' using errcode='22023';end if;
   if (p_patch->>'duration')::numeric<=0 or (p_patch->>'duration')::numeric>1440 then raise exception 'DURATION_INVALID' using errcode='22023';end if;
   v.details:=jsonb_set(jsonb_set(v.details,'{val2}',p_patch->'duration'),'{duration}',p_patch->'duration');
  end if;
 end if;
 if v.unit in ('min','h') and (p_patch ? 'val' or p_patch ? 'duration') then
  v.details:=jsonb_set(jsonb_set(v.details,'{duration}',to_jsonb(v.val*case when v.unit='h' then 60 else 1 end)),'{val2}',to_jsonb(v.val*case when v.unit='h' then 60 else 1 end));end if;
 if p_patch ?| array['val','duration','exercises','extras'] then v.details:=v.details-'summary';end if;
 if p_patch ? 'archived' then
  if jsonb_typeof(p_patch->'archived')<>'boolean' then raise exception 'ARCHIVE_INVALID' using errcode='22023';end if;
  v.archived_at:=case when (p_patch->>'archived')::boolean then now() else null end;
 end if;
 if v.val is null or v.val<=0 or v.val>300000 or v.date is null or v.date>now()+interval '10 minutes' then raise exception 'SESSION_INVALID' using errcode='22023';end if;
 insert into public.training_revisions(user_id,log_id,snapshot) values(u,l.id,to_jsonb(l));
 update public.training_logs set val=v.val,unit=v.unit,date=v.date,details=v.details,archived_at=v.archived_at,revision=l.revision+1 where id=l.id returning * into v;
 if v.revision<>l.revision+1 then raise exception 'SESSION_REJECTED' using errcode='23514';end if;
 return to_jsonb(v);
end $function$;

CREATE OR REPLACE FUNCTION public.titan_adventure_evidence(p_world text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
  with eligible as (
    select l.id, (l.date at time zone a.timezone)::date as day, l.created_at,
      coalesce(
        public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'),
        public.titan_numeric_from_json(public.titan_effort_v300(l.sport, l.unit, l.val, l.details), 'effort_minutes'),
        0) as effort
    from public.adventure_progress a join public.training_logs l on l.user_id = a.user_id
    where a.user_id = (select auth.uid()) and a.world_id = p_world and a.chapter <= 9
      and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
      and l.created_at >= a.started_at and l.date <= now()
      and (l.date at time zone a.timezone)::date >= (a.started_at at time zone a.timezone)::date
      and l.val > 0 and l.details ->> 'serverReward' = 'true'
      and coalesce(l.details ->> 'historical', 'false') <> 'true'
      and (a.route = 'rhythm' or length(trim(coalesce(l.details ->> 'note', l.details ->> 'notes', ''))) >= 10)
  ), days as (
    select day, least(90, sum(effort)) as effort, (array_agg(id order by created_at, id))[1] as id
    from eligible group by day
  )
  select jsonb_build_object(
    'days', count(*),
    'effort', coalesce(round(sum(effort)), 0),
    'source_ids', coalesce(jsonb_agg(id order by day), '[]'::jsonb))
  from days;
$function$;

CREATE OR REPLACE FUNCTION public.titan_adventure_rpg_action_v1(p_world text, p_action text, p_ordinal integer DEFAULT NULL::integer, p_choice integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '10s'
AS $function$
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
    select (date at time zone a.timezone)::date as day,avg(public.titan_numeric_from_json(coalesce(details->'bio',details),'rpe')) as rpe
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
   where e.user_id=u and e.day=(l.date at time zone 'UTC')::date;
   candidate:=private.titan_adventure_candidate_v2(
     coalesce(l.verified_minutes,public.titan_numeric_from_json(l.details->'effort','minutes'),
       public.titan_numeric_from_json(public.titan_effort_v300(l.sport,l.unit,l.val,l.details),'minutes'),0),
     public.titan_numeric_from_json(coalesce(l.details->'bio',l.details),'rpe'),j.baseline_rpe,l.verified_hr,l.proof_id is not null);
   insert into private.adventure_effort_ledger(user_id,source_id,world_id,day,effort,candidate_v2,family)
   values(u,l.id,p_world,(l.date at time zone 'UTC')::date,
     least(budget,greatest(0,coalesce(public.titan_numeric_from_json(l.details->'effort','effort_minutes'),
       public.titan_numeric_from_json(public.titan_effort_v300(l.sport,l.unit,l.val,l.details),'effort_minutes'),0))),candidate,l.family)
   on conflict do nothing;
 end loop;
 insert into private.adventure_family_rewards(user_id,family)
 select u,e.family from private.adventure_effort_ledger e join public.training_logs t on t.id=e.source_id
 where e.user_id=u and e.effort>0 and t.archived_at is null and t.is_suspicious is not true
 and t.status not in ('rejected','flagged','pending_review') and t.details->>'serverReward'='true'
 group by e.family having count(distinct e.day)>=3 on conflict do nothing;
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

CREATE OR REPLACE FUNCTION public.titan_adventure_rpg_snapshot_v1(p_world text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
declare u uuid:=auth.uid(); j private.adventure_journeys%rowtype; chapter integer; effort numeric; days integer; rewards jsonb;
begin
 if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles where id=u and is_suspended is not true) then raise exception 'ACCOUNT_UNAVAILABLE' using errcode='42501'; end if;
 if not exists(select 1 from public.adventure_worlds where id=p_world) then raise exception 'INVALID_WORLD'; end if;
 select * into j from private.adventure_journeys where user_id=u and world_id=p_world;
 select coalesce(a.chapter,0) into chapter from public.adventure_progress a where a.user_id=u and a.world_id=p_world;
 select coalesce(sum(e.effort),0),count(distinct e.day) filter(where e.effort>0) into effort,days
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

CREATE OR REPLACE FUNCTION public.titan_buddy_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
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
  v_mine := private.titan_buddy_days(v_uid, v_b.starts_on, least(v_today, v_b.ends_on), v_b.accepted_at);
  v_theirs := private.titan_buddy_days(v_partner, v_b.starts_on, least(v_today, v_b.ends_on), v_b.accepted_at);
  return jsonb_build_object('status', 'active', 'id', v_b.id, 'role', case when v_b.inviter_id = v_uid then 'inviter' else 'invitee' end,
    'partner', jsonb_build_object('id', v_partner, 'name', coalesce((select p.username from public.profiles p where p.id = v_partner), 'Ami')),
    'startsOn', v_b.starts_on, 'endsOn', v_b.ends_on, 'daysLeft', greatest(0, v_b.ends_on - v_today + 1), 'target', v_b.target_days,
    'myDays', v_mine, 'partnerDays', v_theirs, 'together', v_mine + v_theirs,
    'nudgedToday', exists (select 1 from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_uid and n.day = v_today),
    'nudgesReceived', (select count(*) from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_partner));
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_cadence_week_claim_v1(p_week date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_monday date := (date_trunc('week', now() at time zone 'Europe/Paris'))::date;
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

CREATE OR REPLACE FUNCTION public.titan_cadence_week_status_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_monday date := (date_trunc('week', now() at time zone 'Europe/Paris'))::date;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return jsonb_build_object('current', private.titan_cadence_week(v_uid, v_monday), 'previous', private.titan_cadence_week(v_uid, v_monday - 7));
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_chapters_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'startsOn', c.starts_on, 'endsOn', c.ends_on, 'open', c.ends_on is null,
        'days', s.days, 'minutes', s.minutes, 'sessions', s.sessions) order by c.starts_on desc)
    from private.titan_life_chapters c
    cross join lateral (
      select count(*) filter (where d.minutes > 0)::integer as days, coalesce(round(sum(d.minutes)), 0)::integer as minutes, coalesce(sum(d.sessions), 0)::integer as sessions
      from private.titan_effort_days(v_uid, c.starts_on::timestamp at time zone 'Europe/Paris',
        (coalesce(c.ends_on, v_today) + 1)::timestamp at time zone 'Europe/Paris', '-infinity'::timestamptz, 1440) d
    ) s
    where c.user_id = v_uid), '[]'::jsonb);
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_claim_achievement(p_achievement_id text)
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
   and case a.id when 'night_owl' then extract(hour from l.date at time zone 'Europe/Paris')>=23
    when 'early_bird' then extract(hour from l.date at time zone 'Europe/Paris')<7
    else extract(isodow from l.date at time zone 'Europe/Paris')=7 end;
 when a.id like 'streak_%' then
   select coalesce(max(n),0) into progress from (
    select count(*) n from (
      select d,d-(row_number() over(order by d))::integer grp from (
       select distinct (date at time zone 'Europe/Paris')::date d from private.titan_achievement_sessions(u)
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

CREATE OR REPLACE FUNCTION public.titan_club_week_v1(p_club uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_c private.titan_clubs%rowtype;
  v_from timestamptz := date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris';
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
  select count(*)::integer, coalesce(sum(x.minutes), 0), count(*) filter (where x.minutes > 0)::integer into v_members, v_minutes, v_active
    from (select m.user_id, coalesce((select sum(d.minutes) from private.titan_effort_days(m.user_id, v_from, v_from + interval '7 days', greatest(v_from, m.joined_at), 90) d), 0) as minutes
            from private.titan_club_members m where m.club_id = p_club) x;
  -- Totals from 3 members only (header, point 4): below, they would give away another member's minutes.
  return jsonb_build_object('club', p_club, 'weekStart', v_from, 'goal', v_c.weekly_goal, 'minutes', case when v_members >= 3 then round(v_minutes) end,
    'members', v_members, 'active', case when v_members >= 3 then v_active end, 'canSet', v_role = 'admin');
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_common_quest_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_week date := (date_trunc('week', now() at time zone 'Europe/Paris'))::date;
  v_q private.titan_common_quests%rowtype;
  v_from timestamptz;
  v_to timestamptz;
  v_total numeric := 0;
  v_mine numeric := 0;
  v_members integer;
  v_joined boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_q from private.titan_common_quests where week_start between v_week - 7 and v_week order by week_start desc limit 1;
  if not found then return null; end if;
  v_from := v_q.week_start::timestamp at time zone 'Europe/Paris';
  v_to := (v_q.week_start + 7)::timestamp at time zone 'Europe/Paris';
  select count(*)::integer into v_members from private.titan_common_quest_members m where m.quest_id = v_q.id;
  select exists (select 1 from private.titan_common_quest_members m where m.quest_id = v_q.id and m.user_id = v_uid) into v_joined;
  select coalesce(sum(c.minutes), 0), coalesce(sum(c.minutes) filter (where c.user_id = v_uid), 0) into v_total, v_mine
    from (select m.user_id, (select coalesce(sum(d.minutes), 0) from private.titan_effort_days(m.user_id, v_from, v_to, m.joined_at, 90) d) as minutes
            from (select * from private.titan_common_quest_members where quest_id = v_q.id order by joined_at limit 5000) m) c;
  return jsonb_build_object('id', v_q.id, 'title', v_q.title, 'detail', v_q.detail, 'weekStart', v_q.week_start, 'endsAt', v_to,
    'target', v_q.target_minutes, 'minutes', round(v_total), 'members', v_members, 'joined', v_joined, 'mine', round(v_mine),
    'state', case when v_total >= v_q.target_minutes then 'done' when now() >= v_to then 'closed' else 'open' end);
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_compare_periods(p_weeks integer DEFAULT 4, p_sport text DEFAULT NULL::text, p_timezone text DEFAULT 'UTC'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  u uuid := auth.uid();
  entitled boolean;
  monday date;
  date_from date;
  date_to date;
  time_from timestamptz;
  time_to timestamptz;
  payload jsonb;
  result jsonb;
  part integer;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  select coalesce(p.is_elite,false) and not coalesce(p.is_suspended,false)
    and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at>now())
    into entitled from public.profiles p where p.id=u;
  result:=jsonb_build_object('version',1,'owner',u,'available',coalesce(entitled,false));
  if not coalesce(entitled,false) then return result||jsonb_build_object('reason','premium_required'); end if;

  if p_weeks is null or p_weeks not in (4,12,26)
    or p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names z where z.name=p_timezone)
    or (p_sport is not null and not exists(select 1 from public.sports s where s.id=p_sport)) then
    raise exception 'INVALID_COMPARISON_OPTIONS' using errcode='22023';
  end if;
  monday:=date_trunc('week',timezone(p_timezone,now()))::date;
  result:=result||jsonb_build_object('as_of',now(),'timezone',p_timezone,'weeks',p_weeks,'sport',p_sport);

  for part in 0..1 loop
    date_from:=monday-(part+1)*p_weeks*7;
    date_to:=monday-part*p_weeks*7;
    time_from:=date_from::timestamp at time zone p_timezone;
    time_to:=date_to::timestamp at time zone p_timezone;
    with sessions as materialized (
      select l.id,l.sport,l.date,timezone(p_timezone,l.date)::date as day,
        coalesce((e.value->>'minutes')::numeric,0) as minutes,
        coalesce((e.value->>'estimated')::boolean,false) as estimated
      from public.training_logs l
      cross join lateral (select public.titan_effort_v300(l.sport,l.unit,l.val,l.details) as value) e
      where l.user_id=u and l.archived_at is null and l.date>=time_from and l.date<time_to
        and (p_sport is null or l.sport=p_sport)
    ), weekly as (
      select date_from+k*7 as date_start,date_from+(k+1)*7 as date_end,
        count(s.id) as sessions,count(distinct s.day) as active_days,coalesce(sum(s.minutes),0) as minutes
      from generate_series(0,p_weeks-1) k
      left join sessions s on s.day>=date_from+k*7 and s.day<date_from+(k+1)*7
      group by k
    ), examples as (
      select id,sport,date,minutes,estimated from sessions order by date desc,id desc limit 5
    )
    select jsonb_build_object(
      'from',date_from,'to',date_to,
      'sessions',count(*),'active_days',count(distinct day),'minutes',round(coalesce(sum(minutes),0),1),
      'estimated_sessions',count(*) filter(where estimated),
      'series',(select jsonb_agg(jsonb_build_object('from',date_start,'to',date_end,'sessions',sessions,
          'active_days',active_days,'minutes',round(minutes,1)) order by date_start) from weekly),
      'sources',coalesce((select jsonb_agg(to_jsonb(x) order by x.date desc,x.id desc) from examples x),'[]'::jsonb)
    ) into payload from sessions;
    result:=result||jsonb_build_object(case when part=0 then 'recent' else 'previous' end,payload);
  end loop;
  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_expedition_board(p_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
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
    cross join lateral private.titan_effort_days(m.user_id, v_e.starts_at, v_e.ends_at, greatest(m.joined_at, v_e.starts_at), v_e.daily_cap) d
   where m.expedition_id = v_e.id;
  if v_uid is not null then
    select joined_at into v_joined from public.titan_expedition_members where expedition_id = v_e.id and user_id = v_uid;
    if v_joined is not null then
      select coalesce(sum(minutes), 0), count(*)::integer into v_my_minutes, v_my_days
        from private.titan_effort_days(v_uid, v_e.starts_at, v_e.ends_at, greatest(v_joined, v_e.starts_at), v_e.daily_cap);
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

CREATE OR REPLACE FUNCTION public.titan_expedition_titles()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'title', e.reward_title, 'expedition', e.title, 'ended_at', e.ends_at) order by e.ends_at desc), '[]'::jsonb)
  from public.titan_expeditions e
  join public.titan_expedition_members m on m.expedition_id = e.id and m.user_id = auth.uid()
  cross join lateral (
    select count(*) as days, coalesce(sum(minutes), 0) as minutes
    from private.titan_effort_days(auth.uid(), e.starts_at, e.ends_at, greatest(m.joined_at, e.starts_at), e.daily_cap)
  ) d
  where e.ends_at < now() and d.days >= e.personal_days and d.minutes >= e.personal_minutes;
$function$;

CREATE OR REPLACE FUNCTION public.titan_faction_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_from timestamptz := (date_trunc('week', now() at time zone 'Europe/Paris'))::timestamp at time zone 'Europe/Paris';
  v_to timestamptz := v_from + interval '7 days';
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
                  cross join lateral (select coalesce(sum(d.minutes), 0) as minutes from private.titan_effort_days(m.user_id, v_from, v_to, greatest(m.joined_at, v_from), 90) d) c) as minutes) s));
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_get_my_guild()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_members jsonb := '[]'::jsonb;
  v_messages jsonb := '[]'::jsonb;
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
  where gm.guild_id = v_guild.id
    and gm.user_id <> all (private.titan_my_blocks());

  select count(*)::integer into v_week_sessions
  from public.training_logs tl
  where tl.user_id in (
    select gm.user_id from public.guild_members gm where gm.guild_id = v_guild.id
  )
  and tl.date >= date_trunc('week', now());

  v_progress := least(100, round((v_week_sessions::numeric / greatest(1, coalesce(v_guild.weekly_target, 5))) * 100)::integer);

  select coalesce(jsonb_agg(row_to_json(msg)::jsonb order by msg.created_at asc), '[]'::jsonb)
  into v_messages
  from (
    select id, guild_id, sender_id, sender_name, content, 'guild'::text as channel, created_at
    from public.guild_messages
    where guild_id = v_guild.id
      and hidden is false
      and sender_id <> all (private.titan_my_blocks())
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

CREATE OR REPLACE FUNCTION public.titan_guild_history_v1(p_weeks integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_weeks integer := least(greatest(coalesce(p_weeks, 12), 1), 26);
  v_monday date := (date_trunc('week', now() at time zone 'Europe/Paris'))::date;
  v_from timestamptz;
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select g.* into v_guild from public.guild_members gm join public.guilds g on g.id = gm.guild_id where gm.user_id = v_uid limit 1;
  if v_guild.id is null then return null; end if;
  v_from := (v_monday - 7 * v_weeks)::timestamp at time zone 'Europe/Paris';
  with days as (
    select (d.day - ((extract(isodow from d.day)::integer) - 1))::date as week, d.minutes
    from public.guild_members gm
    cross join lateral private.titan_effort_days(gm.user_id, v_from, (v_monday::timestamp at time zone 'Europe/Paris'), '-infinity'::timestamptz, 90) d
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

CREATE OR REPLACE FUNCTION public.titan_guild_week()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_from timestamptz := date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris';
  v_members jsonb;
  v_total numeric;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select g.* into v_guild from public.guild_members gm join public.guilds g on g.id = gm.guild_id where gm.user_id = v_uid limit 1;
  if v_guild.id is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'name', x.name, 'role', x.role, 'minutes', round(x.minutes), 'days', x.days) order by x.minutes desc) filter (where x.user_id <> all (private.titan_my_blocks())), '[]'::jsonb),
         coalesce(sum(x.minutes), 0)
    into v_members, v_total
    from (
      select gm.user_id, gm.role, coalesce(p.username, 'Athlète') as name,
             coalesce(sum(d.minutes), 0) as minutes, count(d.day)::integer as days
      from public.guild_members gm
      left join public.profiles p on p.id = gm.user_id
      left join lateral private.titan_effort_days(gm.user_id, v_from, v_from + interval '7 days', v_from, 90) d on true
      where gm.guild_id = v_guild.id
      group by gm.user_id, gm.role, p.username
    ) x;
  return jsonb_build_object('guild_id', v_guild.id, 'week_start', v_from, 'target', v_guild.weekly_effort_target,
    'minutes', round(v_total), 'members', v_members);
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_practice_report(p_period text DEFAULT 'month'::text, p_offset integer DEFAULT 0, p_timezone text DEFAULT 'UTC'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  u uuid := auth.uid();
  entitled boolean;
  local_now timestamp;
  date_from date;
  date_to date;
  bucket_last date;
  step interval;
  time_from timestamptz;
  time_to timestamptz;
  result jsonb;
  payload jsonb;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  select coalesce(p.is_elite,false) and not coalesce(p.is_suspended,false)
    and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at>now())
    into entitled from public.profiles p where p.id=u;
  result:=jsonb_build_object('version',1,'owner',u,'available',coalesce(entitled,false));
  if not coalesce(entitled,false) then return result||jsonb_build_object('reason','premium_required'); end if;
  if p_period is null or p_period not in ('month','year') or p_offset is null or p_offset not in (0,1)
    or p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names z where z.name=p_timezone) then
    raise exception 'INVALID_REPORT_OPTIONS' using errcode='22023';
  end if;
  local_now:=timezone(p_timezone,now());
  step:=case when p_period='month' then interval '1 day' else interval '1 month' end;
  date_from:=(date_trunc(p_period,local_now)-p_offset*case when p_period='month' then interval '1 month' else interval '1 year' end)::date;
  date_to:=(date_from::timestamp+case when p_period='month' then interval '1 month' else interval '1 year' end)::date;
  bucket_last:=case when p_offset=0 then date_trunc(case when p_period='month' then 'day' else 'month' end,local_now)::date
    else (date_to::timestamp-step)::date end;
  time_from:=date_from::timestamp at time zone p_timezone;
  time_to:=least(date_to::timestamp at time zone p_timezone,now());
  with sessions as materialized (
    select l.id,l.sport,l.date,timezone(p_timezone,l.date)::date as day,
      coalesce((e.value->>'minutes')::numeric,0) as minutes,
      coalesce((e.value->>'estimated')::boolean,false) as estimated
    from public.training_logs l
    cross join lateral (select public.titan_effort_v300(l.sport,l.unit,l.val,l.details) as value) e
    where l.user_id=u and l.archived_at is null and l.date>=time_from and l.date<time_to
  ), by_sport as (
    select sport,count(*) as sessions,count(distinct day) as active_days,
      round(sum(minutes),1) as minutes,count(*) filter(where estimated) as estimated_sessions
    from sessions group by sport
  ), calendar as (
    select k::date as date_start,(k+step)::date as date_end,count(s.id) as sessions,
      count(distinct s.day) as active_days,round(coalesce(sum(s.minutes),0),1) as minutes,
      count(s.id) filter(where s.estimated) as estimated_sessions
    from generate_series(date_from::timestamp,bucket_last::timestamp,step) k
    left join sessions s on s.day>=k::date and s.day<(k+step)::date group by k
  ), examples as (
    select id,sport,date,minutes,estimated from sessions order by date desc,id desc limit 5
  )
  select jsonb_build_object(
    'sessions',count(*),'active_days',count(distinct day),'minutes',round(coalesce(sum(minutes),0),1),
    'estimated_sessions',count(*) filter(where estimated),
    'sports',coalesce((select jsonb_agg(to_jsonb(s) order by s.minutes desc,s.sport) from by_sport s),'[]'::jsonb),
    'series',(select jsonb_agg(jsonb_build_object('from',date_start,'to',date_end,'sessions',sessions,
      'active_days',active_days,'minutes',minutes,'estimated_sessions',estimated_sessions) order by date_start) from calendar),
    'sources',coalesce((select jsonb_agg(to_jsonb(x) order by x.date desc,x.id desc) from examples x),'[]'::jsonb)
  ) into payload from sessions;
  return result||payload||jsonb_build_object('period',p_period,'offset',p_offset,'timezone',p_timezone,
    'as_of',now(),'from',date_from,'to',date_to,'current',p_offset=0);
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_public_card(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
             coalesce(public.titan_numeric_from_json(l.details -> 'effort', 'minutes'),
                      (public.titan_effort_v300(l.sport, l.unit, l.val, l.details) ->> 'minutes')::numeric, 0) as minutes,
             date_trunc('week', l.date at time zone 'Europe/Paris') as week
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
    cross join lateral (
      select count(*) as days, coalesce(sum(minutes), 0) as minutes
      from private.titan_effort_days(c.user_id, e.starts_at, e.ends_at, greatest(m.joined_at, e.starts_at), e.daily_cap)
    ) d
    where e.ends_at < now() and d.days >= e.personal_days and d.minutes >= e.personal_minutes;
    select count(*)::integer into v_insignia from public.adventure_rewards r where r.user_id = c.user_id;
    v_out := v_out || jsonb_build_object('titles', v_titles, 'insignia', v_insignia);
  end if;

  return v_out;
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_season_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_s private.titan_seasons%rowtype;
  v_from timestamptz;
  v_to timestamptz;
  v_mine_min integer := 0;
  v_mine_days integer := 0;
  v_current jsonb := null;
  v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- Seasons that ended are frozen on first read (idempotent).
  for v_id in select id from private.titan_seasons where closed_at is null and ends_on < v_today loop
    perform private.titan_season_freeze(v_id);
  end loop;
  select * into v_s from private.titan_seasons where ends_on >= v_today and starts_on <= v_today + 7 order by starts_on limit 1;
  if found then
    v_from := v_s.starts_on::timestamp at time zone 'Europe/Paris';
    v_to := (v_s.ends_on + 1)::timestamp at time zone 'Europe/Paris';
    select coalesce(round(sum(d.minutes))::integer, 0), coalesce(count(*) filter (where d.minutes > 0)::integer, 0) into v_mine_min, v_mine_days
      from private.titan_season_members m, lateral private.titan_effort_days(m.user_id, v_from, v_to, m.joined_at, 90) d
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

CREATE OR REPLACE FUNCTION public.titan_social_digest_v1(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '8s'
AS $function$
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
  select count(*)::integer into v_active28 from private.titan_effort_days(v_uid, now() - interval '28 days', now() + interval '1 minute', '-infinity'::timestamptz, 90) d where d.minutes > 0;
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

CREATE OR REPLACE FUNCTION public.titan_social_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_code text;
  v_week timestamptz := date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris';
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
          select count(distinct (l.date at time zone 'Europe/Paris')::date) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and l.date >= v_week and l.date <= now()) end,
        'last_active', case when coalesce((p.privacy ->> 'socialPresence')::boolean, false) then (
          select max((l.date at time zone 'Europe/Paris')::date) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and l.date <= now()) end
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

CREATE OR REPLACE FUNCTION public.titan_training_insights(p_from timestamp with time zone, p_to timestamp with time zone, p_sport text DEFAULT NULL::text, p_timezone text DEFAULT 'Europe/Paris'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_uid
      and p.is_elite is true and p.is_suspended is not true
      and (p.elite_ends_at is null or p.elite_ends_at > now())
      and p.elite_refunded_at is null
  ) then raise exception 'TITAN_PLUS_REQUIRED'; end if;
  if p_from is null or p_to is null or p_from >= p_to
     or p_to > now() + interval '5 minutes'
     or p_to - p_from > interval '366 days'
     or p_from < now() - interval '5 years'
     or coalesce(length(p_sport),0) > 100 then
    raise exception 'INVALID_REPORT_PERIOD';
  end if;
  if p_timezone is null or not exists (
    select 1 from pg_catalog.pg_timezone_names where name = p_timezone
  ) then raise exception 'INVALID_TIMEZONE'; end if;

  with periods(period, start_at, end_at) as (
    values ('current', p_from, p_to), ('previous', p_from-(p_to-p_from), p_from)
  ), measured as (
    select l.id,l.sport,l.date,l.unit,l.val,d.minutes,
      case when l.details#>>'{bio,rpe}' ~ '^(10|[1-9])(\.[0-9]{1,2})?$'
        then case when (l.details#>>'{bio,rpe}')::numeric <= 10
          then (l.details#>>'{bio,rpe}')::numeric end end as rpe
    from public.training_logs l
    left join lateral (
      select raw::numeric as minutes from (values
        (1,l.details->>'duration'), (2,l.details->>'val2'),
        (3,l.details#>>'{gpxStats,movingMinutes}'),
        (4,case when l.unit='min' then l.val::text when l.unit='h' then (l.val*60)::text end)
      ) candidates(priority,raw)
      where case when raw ~ '^[0-9]{1,6}(\.[0-9]{1,8})?$'
        then raw::numeric > 0 and raw::numeric <= 1440 else false end
      order by priority limit 1
    ) d on true
    where l.user_id = v_uid and l.archived_at is null
      and l.date >= p_from-(p_to-p_from) and l.date < p_to
      and (p_sport is null or l.sport = p_sport)
  ), totals as (
    select p.period, count(m.id) as sessions,
      count(m.minutes) as duration_measured, coalesce(sum(m.minutes),0) as minutes,
      count(m.id) filter(where m.unit='km') as distance_measured,
      coalesce(sum(m.val) filter(where m.unit='km'),0) as distance,
      count(distinct (m.date at time zone p_timezone)::date) as active_days,
      count(m.id) filter(where m.rpe is not null and m.minutes is not null) as load_measured,
      coalesce(sum(m.minutes*m.rpe),0) as reported_load,
      round(avg(m.rpe),1) as average_rpe
    from periods p left join measured m on m.date >= p.start_at and m.date < p.end_at
    group by p.period
  ), sports as (
    select sport,count(*) as sessions,count(minutes) as duration_measured,
      coalesce(sum(minutes),0) as minutes from measured
    where date >= p_from group by sport
  )
  select jsonb_build_object(
    'from',p_from,'to',p_to,'previous_from',p_from-(p_to-p_from),'timezone',p_timezone,
    'periods',(select jsonb_object_agg(period,to_jsonb(t)-'period') from totals t),
    'sports',coalesce((select jsonb_agg(to_jsonb(s) order by sessions desc,sport) from sports s),'[]'::jsonb),
    'generated_at',now()
  ) into v_result;
  return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_week_start(p_at timestamp with time zone DEFAULT now())
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select date_trunc('week', coalesce(p_at, now()))::date;
$function$;

CREATE OR REPLACE FUNCTION public.titan_world_goal_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_g private.titan_world_goals%rowtype;
  v_from timestamptz;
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
  v_from := v_g.starts_on::timestamp at time zone 'Europe/Paris';
  v_to := (v_g.ends_on + 1)::timestamp at time zone 'Europe/Paris';
  select count(*)::integer into v_members from private.titan_world_goal_members m where m.goal_id = v_g.id;
  select exists (select 1 from private.titan_world_goal_members m where m.goal_id = v_g.id and m.user_id = v_uid) into v_joined;
  select coalesce(sum(c.minutes), 0), coalesce(sum(c.minutes) filter (where c.user_id = v_uid), 0) into v_total, v_mine
    from (select m.user_id, (select coalesce(sum(d.minutes), 0) from private.titan_effort_days(m.user_id, v_from, v_to, m.joined_at, 90) d) as minutes
            from (select * from private.titan_world_goal_members where goal_id = v_g.id order by joined_at limit 5000) m) c;
  v_level := case when v_total >= v_g.level3 then 3 when v_total >= v_g.level2 then 2 when v_total >= v_g.level1 then 1 else 0 end;
  return jsonb_build_object('id', v_g.id, 'title', v_g.title, 'detail', v_g.detail, 'startsOn', v_g.starts_on, 'endsOn', v_g.ends_on,
    'levels', jsonb_build_array(v_g.level1, v_g.level2, v_g.level3), 'minutes', round(v_total), 'members', v_members, 'joined', v_joined, 'mine', round(v_mine),
    'level', v_level, 'state', case when now() >= v_to then 'closed' when v_today < v_g.starts_on then 'upcoming' else 'open' end);
end;
$function$;

drop function private.titan_active_day_count(uuid[]),
  private.titan_counted_sessions(uuid,timestamp with time zone,timestamp with time zone,timestamp with time zone),
  private.titan_day_facts(uuid,timestamp with time zone,timestamp with time zone,timestamp with time zone,numeric), private.titan_day_is_active(numeric),
  private.titan_day_over(date,uuid), private.titan_day_totals(uuid,date,date,timestamp with time zone,numeric), private.titan_declared_minutes(jsonb),
  private.titan_expedition_member(text,uuid), private.titan_session_day(timestamp with time zone,jsonb),
  private.titan_session_effort(text,text,numeric,jsonb), private.titan_session_minutes(text,text,numeric,jsonb), private.titan_session_zone(jsonb),
  private.titan_user_today(uuid), private.titan_user_zone(uuid);

alter table public.titan_expeditions drop column day_rule;

delete from supabase_migrations.schema_migrations where version in ('20261226040100', '20261226040200', '20261226040300');
notify pgrst, 'reload schema';
commit;
