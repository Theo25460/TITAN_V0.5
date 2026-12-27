-- Mission F4 (26 December 2026) — the adventure counts each proof once. NOT APPLIED: owner's approval required.
--
-- Before: the snapshot of the Adventure tab asked for the proofs of each world (every session since the departure of the chapter), then asked for
-- the objectives, which counted the same proofs again; claiming a chapter did the same. The more a player trains, the slower it was.
-- Now: private.titan_adventure_quests_from(world, proofs) reads the objectives from proofs already counted.
--   public.titan_adventure_quests(world)     unchanged for its callers: counts the proofs, then calls it
--   public.titan_adventure_snapshot()        counts the proofs of a world once, shows them and passes them on
--   private.titan_adventure_action(...)      claiming a chapter: the proofs that opened the reward are the ones that give the keepsakes
-- Same answers, same keys, same rules, same rights. The private function reads the lines of the player who calls and of nobody else
-- (auth.uid() in both of its readings): given the sessions of someone else as proofs, it finds nothing.
--
-- No table, no column, no row changes. The applications work with and without it. Requires 20261226040100. Idempotent.
-- The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-23.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

create or replace function private.titan_adventure_quests_from(p_world text, p_evidence jsonb)
returns jsonb
language sql
stable security definer
set search_path = ''
set statement_timeout = '5s'
as $function$
  with campaign as (
    select a.quest_profile as profile,p_evidence as evidence
    from public.adventure_progress a where a.user_id=(select auth.uid()) and a.world_id=p_world
      and a.chapter between 1 and 9 and a.quest_profile is not null
  ), quest_values as (
    select c.profile,q.id,q.target,q.value from campaign c
    cross join lateral (values
      ('days',(c.profile->>'daysTarget')::numeric,(c.evidence->>'days')::numeric),
      ('effort',(c.profile->>'effortTarget')::numeric,(c.evidence->>'effort')::numeric),
      ('note',1::numeric,(case when exists(
        -- Only the sessions kept as proofs, one per day: the rest of the journal is not read again.
        select 1 from jsonb_array_elements_text(c.evidence->'source_ids') s join public.training_logs l on l.id=s::uuid
        where l.user_id=(select auth.uid())
          and length(trim(coalesce(l.details->>'note',l.details->>'notes','')))>=10
      ) then 1 else 0 end)::numeric)
    ) q(id,target,value)
  )
  select jsonb_build_object('version',1,'profile',profile,'items',jsonb_agg(jsonb_build_object(
    'id',id,'target',target,'value',least(target,greatest(0,value)),'complete',value>=target) order by id))
  from quest_values group by profile;
$function$;
revoke all on function private.titan_adventure_quests_from(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function private.titan_adventure_quests_from(text, jsonb) to authenticated;

create or replace function public.titan_adventure_quests(p_world text)
returns jsonb
language sql
stable
set search_path = ''
set statement_timeout = '5s'
as $function$
  select private.titan_adventure_quests_from(p_world, public.titan_adventure_evidence(p_world));
$function$;

create or replace function public.titan_adventure_snapshot()
returns jsonb
language plpgsql
stable
set search_path = ''
set statement_timeout = '5s'
as $function$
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
        'quests', private.titan_adventure_quests_from(w.id, e.evidence),
        'evidence', e.evidence) order by w.id)
      from public.adventure_worlds w left join public.adventure_progress ap on ap.world_id = w.id and ap.user_id = v_uid
      -- « offset 0 »: computed once for each world, then read twice.
      cross join lateral (select public.titan_adventure_evidence(w.id) as evidence offset 0) e),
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

create or replace function private.titan_adventure_action(p_action text, p_world text, p_route text, p_avatar text, p_revision integer, p_chapter integer, p_timezone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '5s'
as $function$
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
        from jsonb_array_elements(private.titan_adventure_quests_from(p_world, v_evidence)->'items') q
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
