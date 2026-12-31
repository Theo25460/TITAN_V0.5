-- Mission F40 (31 December 2026) — the server accepts the five pictures of the village as portraits. NOT APPLIED: owner's approval required.
--
-- Before: adventure_profiles.avatar and the function that writes it know six names: scout (somebody's own mountain) and the five painted portraits.
-- Now: five more, with the levels of the ones they replace in the choice.
--   private.titan_portrait_levels_v1()       the five names and their level, in one place
--   public.titan_adventure_snapshot()        carries them (« portraits »): the applications offer a picture only when the server says it
--   private.titan_adventure_action(...)      accepts them, at their level
-- The five painted portraits are still accepted: whoever wears one keeps it, and an application of before still offers them.
--
-- No row changes. The applications work with and without it: without it they offer the mountain alone. An application of before shows an unknown
-- name as the default portrait. Requires 20270105170400 (package v2-23), whose two functions it takes up. Idempotent.
-- Rollback: tools/db/rollback/v2-45.sql
-- The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-45.sql (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

-- The same names and levels as js/renaissance-catalog.js (tests/portraits.test.mjs).
create or replace function private.titan_portrait_levels_v1()
returns jsonb
language sql
immutable
set search_path = ''
as $function$
  select '{"fox": 1, "campfire": 3, "mill": 6, "watchtower": 10, "golden_tree": 15}'::jsonb
$function$;
revoke all on function private.titan_portrait_levels_v1() from public, anon;
grant execute on function private.titan_portrait_levels_v1() to authenticated, service_role;

alter table public.adventure_profiles drop constraint if exists adventure_profiles_avatar_check;
alter table public.adventure_profiles add constraint adventure_profiles_avatar_check
  check (avatar in ('scout', 'ranger', 'keeper', 'artisan', 'navigator', 'sentinel', 'fox', 'campfire', 'mill', 'watchtower', 'golden_tree'));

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
    'avatar', coalesce(a.avatar, 'scout'), 'portraits', private.titan_portrait_levels_v1(), 'selected_world', coalesce(a.selected_world, 'aube'), 'revision', coalesce(a.revision, 0),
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
      when 'navigator' then 10 when 'sentinel' then 15 else (private.titan_portrait_levels_v1() ->> p_avatar)::integer end;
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
