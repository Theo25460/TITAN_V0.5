-- Undoes the package release-v2-23 (mission F4; migrations 20270105170100, 20270105170200, 20270105170300, 20270105170400, 20270105170500,
--   20270105170600, 20270105170700). NEVER without the written approval of the owner, like a migration.
-- Lost: the shared totals, the states and the settings of the package, which it computes again. The rule of the receipts must never have been
--   switched on: refused otherwise (F4_ROLLBACK), because a receipt replaced by its fingerprint is only read by the newer function.
-- Kept: every session, account and reward; the two deferrable keys of 20270105170100, without which some accounts cannot be erased.
-- Undo first: v2-45, v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-34, v2-27. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-23/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105170700') then raise exception 'NOT_APPLIED: release-v2-23 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_admin_capacity_v1()', 'e7abb9c39ae0c142de1a6ca27820c59b'),
    ('private.titan_adventure_action(text,text,text,text,integer,integer,text)', 'd05c1398c68f1f337a8217d02d1b5f18'),
    ('private.titan_adventure_quests_from(text,jsonb)', '845b2d357318e8e29fc2957572e78079'),
    ('private.titan_friend_ids(uuid)', '60f92f2225d0252665d3fbfea324670f'),
    ('private.titan_health_refresh_v1()', '78ed4d53e9cb003ba4618be65be458e7'),
    ('private.titan_receipt_digest(jsonb)', '2e607f50d0cb20d8a05e3ddb3c3560d3'),
    ('private.titan_receipts_compact(integer)', '1c90afac998c627c10d5fee0aa5f0e2c'),
    ('private.titan_run_risk_analysis(integer,integer)', 'a288c475a93a350dbd0912765916e2c1'),
    ('private.titan_season_freeze(uuid)', '3d871cb9b75aa6606cbe9b16d0e5e71b'),
    ('private.titan_shared_live_limit()', '759e3938fe907e9327783b344d3579ba'),
    ('private.titan_shared_members_totals(text,text,boolean)', 'aea85b92ae6ad4a64db302aea363b7ac'),
    ('private.titan_shared_total(text,text,date,integer,numeric)', '2e43a7ed1050e4e010caf77e77f2139e'),
    ('private.titan_shared_totals_refresh_v1()', 'a303fd19c6728dd6da41d38afa72b616'),
    ('public.titan_admin_capacity_v1()', '46b67cfeecf368e2f0f57f435acb050c'),
    ('public.titan_adventure_quests(text)', '712dec8d8823936975d2a41560a31835'),
    ('public.titan_adventure_snapshot()', '05bde2b4b48da624e673767409bf7703'),
    ('public.titan_common_quest_v1()', 'bd3d6618ef38de2453391ee6c8f774b2'),
    ('public.titan_expedition_board(text)', 'c744116e9e3fdb69da6531d806061fcd'),
    ('public.titan_faction_v1()', '41f103a96a93f281e2a01852acb6108b'),
    ('public.titan_ranking_v1(text)', 'a46e9632143dd1665edff41832df29f1'),
    ('public.titan_season_v1()', 'ae6ea480268beef119d74c0e2018a305'),
    ('public.titan_social_digest_v1(timestamp with time zone)', '3fc6d75d108f8014064891bf3816f218'),
    ('public.titan_social_overview()', '07b67acc111b4e4d7c5d6a75391682b1'),
    ('public.titan_submit_training_session(text,text,numeric,text,jsonb,timestamp with time zone)', '60e305bb736ef3e34eedcca59081df58'),
    ('public.titan_world_goal_v1()', 'c87f2c44c10bd0b8601cb324daf6dd06')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-23 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(database_percent|titan_admin_capacity_v1|titan_adventure_quests_from|titan_capacity|titan_friend_ids|titan_receipt_digest|'
      || 'titan_receipt_rule|titan_receipts_compact|titan_risk_state|titan_shared_live_limit|titan_shared_members_totals|titan_shared_state|'
      || 'titan_shared_total|titan_shared_totals|titan_shared_totals_refresh_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-23 brought: undo its package first', r.f; end if;
end $titan_guard$;

do $$ begin
  -- A request replaced by its fingerprint can only be read by the new titan_submit_training_session.
  if exists (select 1 from private.titan_receipt_rule where enabled) or exists (select 1 from public.training_receipts where request ? 'sha256') then
    raise exception 'F4_ROLLBACK: the rule of the receipts was switched on; keep public.titan_submit_training_session and private.titan_receipt_digest of 20270105170600';
  end if;
end $$;

CREATE OR REPLACE FUNCTION private.titan_adventure_action(p_action text, p_world text, p_route text, p_avatar text, p_revision integer, p_chapter integer, p_timezone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
declare
  v_uid uuid := auth.uid(); v_profile public.profiles%rowtype; v_state public.adventure_profiles%rowtype;
  v_progress public.adventure_progress%rowtype; v_world public.adventure_worlds%rowtype;
  v_evidence jsonb; v_target integer; v_required integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_action is null or p_action not in ('start', 'select', 'claim', 'avatar') then raise exception 'INVALID_ACTION'; end if;
  select * into v_profile from public.profiles where id = v_uid for update;
  if not found or v_profile.is_suspended is true then raise exception 'ACCOUNT_UNAVAILABLE' using errcode = '42501'; end if;
  insert into public.adventure_profiles(user_id) values (v_uid) on conflict do nothing;
  select * into v_state from public.adventure_profiles where user_id = v_uid for update;
  if p_revision is null or (p_revision <> v_state.revision and not (p_revision = 0 and v_state.revision = 1)) then
    raise exception 'ADVENTURE_CONFLICT' using errcode = 'PT409';
  end if;
  if p_action = 'avatar' then
    v_required := case p_avatar when 'scout' then 1 when 'ranger' then 1 when 'keeper' then 3 when 'artisan' then 6
      when 'navigator' then 10 when 'sentinel' then 15 end;
    if v_required is null or v_profile.level < v_required then raise exception 'AVATAR_LOCKED' using errcode = '42501'; end if;
    update public.adventure_profiles set avatar = p_avatar where user_id = v_uid;
  else
    select * into v_world from public.adventure_worlds where id = p_world;
    if not found then raise exception 'INVALID_WORLD'; end if;
    select * into v_progress from public.adventure_progress where user_id = v_uid and world_id = p_world for update;
    if p_action = 'start' then
      if p_route is null or p_route not in ('rhythm', 'journal') then raise exception 'INVALID_ROUTE'; end if;
      if p_timezone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
        raise exception 'INVALID_TIMEZONE';
      end if;
      insert into public.adventure_progress(user_id, world_id, route, timezone) values (v_uid, p_world, p_route, p_timezone)
        on conflict do nothing;
    elsif p_action = 'claim' then
      if v_progress.user_id is null or p_chapter is null or v_progress.chapter <> p_chapter or p_chapter > 9 then
        raise exception 'ADVENTURE_CONFLICT' using errcode = 'PT409';
      end if;
      v_target := (v_progress.main_objective->>'days')::integer;
      if v_target is null or v_target<1 or v_progress.main_objective->>'effort' is null then
        raise exception 'OBJECTIVE_UNAVAILABLE';
      end if;
      v_evidence := public.titan_adventure_evidence(p_world);
      if (v_evidence ->> 'days')::integer < v_target then raise exception 'QUEST_INCOMPLETE'; end if;
      if p_chapter = 9 and coalesce((v_evidence ->> 'effort')::numeric, 0) < (v_progress.main_objective->>'effort')::numeric then
        raise exception 'GUARDIAN_EFFORT_INCOMPLETE';
      end if;
      insert into public.adventure_quest_rewards(user_id,world_id,chapter,quest_id)
        select v_uid,p_world,p_chapter,q->>'id'
        from jsonb_array_elements(public.titan_adventure_quests(p_world)->'items') q
        where (q->>'complete')::boolean;
      insert into public.adventure_rewards(user_id, world_id, chapter, source_ids)
        values (v_uid, p_world, p_chapter, array(select value::uuid from jsonb_array_elements_text(v_evidence -> 'source_ids')));
      update public.adventure_progress set chapter = chapter + 1, started_at = clock_timestamp(),
        completed_at = case when chapter = 9 then now() else null end
      where user_id = v_uid and world_id = p_world;
    end if;
    update public.adventure_profiles set selected_world = p_world where user_id = v_uid;
  end if;
  update public.adventure_profiles set revision = revision + 1, updated_at = now() where user_id = v_uid;
  return public.titan_adventure_snapshot();
end;
$function$;

CREATE OR REPLACE FUNCTION private.titan_health_refresh_v1()
 RETURNS private.titan_health_hourly
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_now timestamptz := pg_catalog.now();
  v_day timestamptz := v_now - interval '24 hours';
  v_hour_ago timestamptz := v_now - interval '1 hour';
  v_line private.titan_health_hourly;
  v_waiting integer; v_late timestamptz := v_now - interval '2 hours'; v_confirmed_day integer; v_sessions_day integer; v_sessions_week integer; v_failed_day integer;
begin
  v_line.hour := date_trunc('hour', v_now);
  v_line.computed_at := v_now;
  v_line.problems := '{}';
  -- Accounts made with Google or Apple are confirmed at once: only the e-mail ones say whether the e-mails arrive.
  select count(*) filter (where u.created_at >= v_hour_ago),
         count(*) filter (where u.email_confirmed_at >= v_hour_ago and coalesce(u.raw_app_meta_data->>'provider', 'email') = 'email'),
         count(*) filter (where u.created_at >= v_day and u.created_at < v_hour_ago and coalesce(u.raw_app_meta_data->>'provider', 'email') = 'email'),
         count(*) filter (where u.email_confirmed_at >= v_day and coalesce(u.raw_app_meta_data->>'provider', 'email') = 'email')
    into v_line.signups, v_line.confirmations, v_waiting, v_confirmed_day
    from auth.users u;
  if v_waiting >= 3 and v_confirmed_day = 0 then v_line.problems := v_line.problems || 'confirmations_stopped'::text; end if;

  select count(*) filter (where l.created_at >= v_hour_ago), count(*) filter (where l.created_at >= v_day), count(*) filter (where l.created_at < v_day)
    into v_line.sessions, v_sessions_day, v_sessions_week
    from public.training_logs l where l.created_at >= v_now - interval '8 days';
  if v_sessions_day = 0 and v_sessions_week >= 35 then v_line.problems := v_line.problems || 'sessions_stopped'::text; end if;

  if to_regclass('cron.job_run_details') is not null then
    execute 'select count(*) filter (where end_time >= $1), count(*) from cron.job_run_details where status = ''failed'' and end_time >= $2'
      into v_line.jobs_failed, v_failed_day using v_hour_ago, v_day;
    if v_failed_day > 0 then v_line.problems := v_line.problems || 'jobs_failed'::text; end if;
  end if;

  -- A purchase kept and not settled two hours later, whatever the reason: Google or Apple refuse to answer, the hourly task is stopped,
  -- the billing is switched off while someone paid. Apple's Sandbox is a test shop: nobody paid there.
  select (select count(*) from private.titan_play_notification_inbox i where i.processed_at is null and i.received_at < v_late)
       + (select count(*) from private.titan_apple_notification_inbox i where i.processed_at is null and i.received_at < v_late and i.environment = 'Production')
  -- A subscription the hourly tasks had to read again for two hours and did not: same conditions as titan_play_entitlements_due_v1 and
  -- titan_apple_entitlements_due_v1, two hours later.
       + (select count(*) from private.titan_entitlements e
           where e.source in ('google_play', 'app_store') and e.last_event_at < v_late
             and ((e.is_active and (e.provider_needs_ack or coalesce(e.ends_at, e.last_event_at) < v_late + interval '1 day' or e.last_event_at < v_late - interval '3 days'))
               or (not e.is_active and e.status = any (case e.source when 'google_play' then array['pending', 'on_hold', 'paused'] else array['billing_retry'] end)
                   and e.last_event_at < v_late - interval '6 hours')))
    into v_line.purchases_waiting;
  if v_line.purchases_waiting > 0 then v_line.problems := v_line.problems || 'purchases_waiting'::text; end if;

  insert into private.titan_health_hourly select (v_line).*
    on conflict (hour) do update set signups = excluded.signups, confirmations = excluded.confirmations, sessions = excluded.sessions,
      jobs_failed = excluded.jobs_failed, purchases_waiting = excluded.purchases_waiting, problems = excluded.problems, computed_at = excluded.computed_at;
  delete from private.titan_health_hourly where hour < v_now - interval '90 days';
  -- The error reports of the application (20261226060300) have the same life, announced in the privacy policy.
  if to_regclass('private.titan_app_errors') is not null then
    execute 'delete from private.titan_app_errors where day < current_date - 90';
  end if;
  return v_line;
end;
$function$;

CREATE OR REPLACE FUNCTION private.titan_run_risk_analysis(p_hours integer DEFAULT 24, p_max_accounts integer DEFAULT 200)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_hours integer := greatest(1, least(coalesce(p_hours, 24), 168));
  v_max integer := greatest(1, least(coalesce(p_max_accounts, 200), 1000));
  v_user uuid;
  v_session jsonb;
  v_accounts integer := 0;
  v_signals integer := 0;
  v_failed integer := 0;
begin
  -- Two overlapping runs (a manual call during the nightly job) must not both insert the same signal.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_run_risk_analysis', 0));
  for v_user in
    select l.user_id from public.training_logs l
    where l.created_at > now() - make_interval(hours => v_hours) and l.archived_at is null and l.user_id is not null
    group by l.user_id
    order by max(l.created_at) desc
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
    exception when others then
      -- One account that cannot be analysed must not stop the others, nor roll back their signals.
      v_failed := v_failed + 1;
      raise warning 'titan_run_risk_analysis: account skipped (%): %', v_user, sqlerrm;
    end;
  end loop;
  return jsonb_build_object('accounts', v_accounts, 'signals', v_signals, 'failed', v_failed, 'hours', v_hours);
end;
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

CREATE OR REPLACE FUNCTION public.titan_adventure_quests(p_world text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
  with campaign as (
    select a.quest_profile as profile,public.titan_adventure_evidence(p_world) as evidence
    from public.adventure_progress a where a.user_id=(select auth.uid()) and a.world_id=p_world
      and a.chapter between 1 and 9 and a.quest_profile is not null
  ), quest_values as (
    select c.profile,q.id,q.target,q.value from campaign c
    cross join lateral (values
      ('days',(c.profile->>'daysTarget')::numeric,(c.evidence->>'days')::numeric),
      ('effort',(c.profile->>'effortTarget')::numeric,(c.evidence->>'effort')::numeric),
      ('note',1::numeric,(case when exists(
        select 1 from public.training_logs l where l.user_id=(select auth.uid())
          and l.id::text in (select jsonb_array_elements_text(c.evidence->'source_ids'))
          and length(trim(coalesce(l.details->>'note',l.details->>'notes','')))>=10
      ) then 1 else 0 end)::numeric)
    ) q(id,target,value)
  )
  select jsonb_build_object('version',1,'profile',profile,'items',jsonb_agg(jsonb_build_object(
    'id',id,'target',target,'value',least(target,greatest(0,value)),'complete',value>=target) order by id))
  from quest_values group by profile;
$function$;

CREATE OR REPLACE FUNCTION public.titan_adventure_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
declare v_uid uuid := auth.uid(); v_result jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and is_suspended is not true) then
    raise exception 'ACCOUNT_UNAVAILABLE' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'version', 4, 'owner', v_uid, 'generated_at', now(),
    'level', p.level, 'xp', p.xp, 'credits', p.credits, 'next_level_xp', public.titan_level_requirement(p.level),
    'plus', p.is_elite is true and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at > now()),
    'avatar', coalesce(a.avatar, 'scout'), 'selected_world', coalesce(a.selected_world, 'aube'), 'revision', coalesce(a.revision, 0),
    'campaigns', (select jsonb_agg(jsonb_build_object('id', w.id, 'tier', w.tier, 'chapter', coalesce(ap.chapter, 0),
        'route', coalesce(ap.route, 'rhythm'), 'started_at', ap.started_at, 'completed_at', ap.completed_at,
        'target', coalesce((ap.main_objective->>'days')::integer,0),
        'effort_target', coalesce((ap.main_objective->>'effort')::integer,0),
        'main_objective', ap.main_objective,
        'quests', public.titan_adventure_quests(w.id),
        'evidence', public.titan_adventure_evidence(w.id)) order by w.id)
      from public.adventure_worlds w left join public.adventure_progress ap on ap.world_id = w.id and ap.user_id = v_uid),
    'quest_rewards', coalesce((select jsonb_agg(jsonb_build_object('world',r.world_id,'chapter',r.chapter,
        'quest_id',r.quest_id,'earned_at',r.earned_at) order by r.earned_at desc,r.world_id,r.chapter,r.quest_id)
      from public.adventure_quest_rewards r where r.user_id=v_uid),'[]'::jsonb),
    'rewards', coalesce((select jsonb_agg(jsonb_build_object('world', r.world_id, 'chapter', r.chapter, 'earned_at', r.earned_at) order by r.earned_at desc)
      from public.adventure_rewards r where r.user_id = v_uid), '[]'::jsonb)
  ) into v_result
  from public.profiles p left join public.adventure_profiles a on a.user_id = p.id where p.id = v_uid;
  return v_result;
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

CREATE OR REPLACE FUNCTION public.titan_faction_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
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

CREATE OR REPLACE FUNCTION public.titan_ranking_v1(p_sport text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '10s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_sport text := nullif(btrim(coalesce(p_sport, '')), '');
  v_in boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if v_sport is not null and v_sport !~ '^[a-z0-9_]{1,40}$' then raise exception 'SPORT_INVALID' using errcode = '22023'; end if;
  select exists (select 1 from private.titan_ranking_optin o where o.user_id = v_uid) into v_in;
  if not v_in then return jsonb_build_object('optedIn', false, 'formula', 1); end if;
  return jsonb_build_object('optedIn', true, 'formula', 1, 'sport', v_sport, 'entries', coalesce((
    select jsonb_agg(jsonb_build_object('rank', x.rnk, 'name', x.name, 'score', x.score, 'activeDays', x.active_days, 'progressPct', x.progress_pct, 'me', x.is_me) order by x.rnk, x.active_days desc, x.name)
      from (select r.*, rank() over (order by r.score desc) as rnk
              from (select p.id, coalesce(p.username, 'Ami') as name, (p.id = v_uid) as is_me, s.score, s.active_days, s.progress_pct
                      from public.profiles p
                      join private.titan_ranking_optin o on o.user_id = p.id
                      cross join lateral private.titan_fair_score(p.id, v_sport) s
                     where not coalesce(p.is_suspended, false)
                       and (p.id = v_uid or private.titan_are_friends(v_uid, p.id))
                     limit 100) r) x), '[]'::jsonb),
    'me', (select jsonb_build_object('score', s.score, 'activeDays', s.active_days, 'recentMinutes', s.recent_minutes, 'previousMinutes', s.previous_minutes, 'progressPct', s.progress_pct)
             from private.titan_fair_score(v_uid, v_sport) s));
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

CREATE OR REPLACE FUNCTION public.titan_submit_training_session(p_sport text, p_category text, p_val numeric, p_unit text DEFAULT ''::text, p_details jsonb DEFAULT '{}'::jsonb, p_date timestamp with time zone DEFAULT now())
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
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = v_user_id and not coalesce(is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;

  select * into v_receipt from public.training_receipts where user_id = v_user_id and client_event_id = v_event;
  if found then
    if v_receipt.request <> v_request then raise exception 'EVENT_CONTENT_CONFLICT' using errcode = '23505'; end if;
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

drop function if exists public.titan_admin_capacity_v1();
drop function if exists private.titan_admin_capacity_v1();
drop function if exists private.titan_shared_totals_refresh_v1();
drop function if exists private.titan_shared_total(text, text, date, integer, numeric);
drop function if exists private.titan_shared_members_totals(text, text, boolean);
drop function if exists private.titan_shared_live_limit();
drop function if exists private.titan_friend_ids(uuid);
drop function if exists private.titan_adventure_quests_from(text, jsonb);
drop function if exists private.titan_receipts_compact(integer);
drop function if exists private.titan_receipt_digest(jsonb);
drop table if exists private.titan_shared_totals, private.titan_shared_state, private.titan_risk_state, private.titan_receipt_rule, private.titan_capacity;
alter table private.titan_health_hourly drop column if exists database_percent;
lock table public.training_logs in access exclusive mode;
create index if not exists training_logs_user_date_idx on public.training_logs using btree (user_id, date desc);
drop index if exists public.training_logs_created_idx;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(j.jobname) from cron.job j where j.jobname in ('titan_refresh_shared_totals', 'titan_receipts_compact', 'titan_run_risk_analysis');
    perform cron.schedule('titan_run_risk_analysis', '35 4 * * *', 'select private.titan_run_risk_analysis(50, 200);');
  end if;
end $$;
notify pgrst, 'reload schema';

delete from supabase_migrations.schema_migrations where version in ('20270105170100', '20270105170200', '20270105170300', '20270105170400', '20270105170500', '20270105170600', '20270105170700');
notify pgrst, 'reload schema';
commit;
