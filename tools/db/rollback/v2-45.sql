-- Undoes the package release-v2-45 (the pictures of the village as portraits; migration 20270105390100). NEVER without the written approval of the owner, like a migration.
-- Before: nothing. The applications stop offering these pictures by themselves: the server no longer says it accepts them.
-- Lost: which picture of the village each person had chosen. They go back to their own mountain. Applied again, the package does not give it back.
-- Kept: everything else, the painted portraits that people still wear included.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-45/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105390100') then raise exception 'NOT_APPLIED: release-v2-45 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_adventure_action(text,text,text,text,integer,integer,text)', '37cb17cf908ae6a57e9e924fa34c59bb'),
    ('private.titan_portrait_levels_v1()', '1c69b564e54b6e443c9e5df533594c71'),
    ('public.titan_adventure_snapshot()', '522b7a46605af41937f452042190d3c9')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-45 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\mtitan_portrait_levels_v1\M' and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-45 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before (package v2-23).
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

drop function private.titan_portrait_levels_v1();

update public.adventure_profiles set avatar = 'scout' where avatar in ('fox', 'campfire', 'mill', 'watchtower', 'golden_tree');
alter table public.adventure_profiles drop constraint adventure_profiles_avatar_check;
alter table public.adventure_profiles add constraint adventure_profiles_avatar_check
  check (avatar in ('scout', 'ranger', 'keeper', 'artisan', 'navigator', 'sentinel'));

delete from supabase_migrations.schema_migrations where version in ('20270105390100');
notify pgrst, 'reload schema';
commit;
