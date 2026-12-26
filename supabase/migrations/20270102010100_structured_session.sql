-- Mission N2 (26 December 2026) — structured session, session templates and one's own exercises. NOT APPLIED: owner's approval required.
--
-- Before: a session keeps its exercises and its totals; what was planned, the parts of a combined session and the rest between two sets have no
-- place. Only strength « routines » can be kept (profiles.game_state), without order nor history.
-- Now:
--   * training_logs.details.structure (js/core/structure.js: parts, blocks, sets, « plan » apart from « done ») is checked when a session is
--     recorded: private.titan_structure_ok(jsonb), the same rules and limits as the applications. A structure that breaks them is refused
--     (SESSION_STRUCTURE_INVALID, 22023), never cut. The check runs only when a session carries a structure, and again only if it changes:
--     the sessions without one cost nothing. Existing fields are untouched: the published versions read what they always read;
--   * private.titan_session_templates and private.titan_custom_exercises: no direct access, erased with the account, in the account's export
--     (sessionTemplates, customExercises);
--   * public.titan_session_library_v1(): my templates, my exercises, my limits;
--   * public.titan_session_library_save_v1(ops): 1 to 20 changes at once, applied in order. One change refused (« FULL », « INVALID ») does not
--     stop the others. Between two devices the latest change wins; a clock ahead counts as now. 5 templates, 20 with an eligible TITAN+
--     (the rule of public.titan_save_profile_state, coach seats included), 100 exercises. A larger library left by an ended TITAN+ is kept and
--     stays editable: it does not grow. A removed template or exercise leaves its identifier and its date (90 days, erased by the daily
--     purge private.titan_purge_expired_data_v1; the last 200 at most), nothing else, so that a device that was offline does not bring it back.
--
-- The applications work with and without it: without it, templates and exercises stay on the device. No row is read or changed by the file
-- itself. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: drop trigger titan_training_structure_insert on public.training_logs; drop trigger titan_training_structure_update on
-- public.training_logs; drop function public.titan_session_library_save_v1(jsonb), public.titan_session_library_v1(),
-- private.titan_session_library(uuid), private.titan_guard_session_structure(), private.titan_structure_ok(jsonb),
-- private.titan_structure_measures_ok(jsonb, jsonb), private.titan_structure_text_ok(jsonb, integer), private.titan_export_extras_v1(uuid);
-- alter function private.titan_export_extras_before_session_library_v1(uuid) rename to titan_export_extras_v1; then, only if the owner accepts to
-- lose what was kept: delete from private.titan_retention_rules where id in ('session_templates_removed', 'custom_exercises_removed'); drop table
-- private.titan_session_templates, private.titan_custom_exercises. The sessions keep their structure, which the database no longer checks.

-- 1. The format. Same rules as `valide` of js/core/structure.js; the shared cases are in tests/fixtures/seance-structuree.json.
create or replace function private.titan_structure_text_ok(p jsonb, p_max integer)
returns boolean
language sql
immutable
set search_path = ''
as $function$
  select coalesce(jsonb_typeof(p) = 'string' and length(p #>> '{}') <= p_max and (p #>> '{}') ~ '[^\s\u00a0\ufeff]', false);
$function$;
revoke all on function private.titan_structure_text_ok(jsonb, integer) from public, anon, authenticated;

-- p_bounds: { measure: [minimum, maximum, whole number] }. At least one measure, nothing else than these.
create or replace function private.titan_structure_measures_ok(p jsonb, p_bounds jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $function$
  select coalesce(jsonb_typeof(p) = 'object' and p <> '{}'::jsonb and (
    select bool_and(case when p_bounds ? m.key and jsonb_typeof(m.value) = 'number' then
        m.value >= p_bounds #> array[m.key, '0'] and m.value <= p_bounds #> array[m.key, '1']
        and (not (p_bounds #>> array[m.key, '2'])::boolean or m.value::numeric = trunc(m.value::numeric)) else false end)
      from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) m), false);
$function$;
revoke all on function private.titan_structure_measures_ok(jsonb, jsonb) from public, anon, authenticated;

create or replace function private.titan_structure_ok(p jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  part_bounds constant jsonb := '{"min":[0.01,1440,false],"km":[0.001,1000,false],"m":[1,100000,true]}';
  set_bounds constant jsonb := '{"reps":[1,500,true],"kg":[0,1000,false],"s":[1,3600,true],"rir":[0,10,true],"m":[1,100000,true]}';
  part jsonb;
  block jsonb;
  one jsonb;
  sports integer := 0;
  bare boolean := false;
  total integer := 0;
begin
  if jsonb_typeof(p) is distinct from 'object' then return false; end if;
  if p - array['v', 'from', 'parts'] <> '{}'::jsonb or p -> 'v' is distinct from '1'::jsonb or jsonb_typeof(p -> 'parts') is distinct from 'array'
     or (p ? 'from' and (jsonb_typeof(p -> 'from') <> 'string' or p ->> 'from' !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$')) then return false; end if;
  if jsonb_array_length(p -> 'parts') not between 1 and 12 then return false; end if;
  for part in select value from jsonb_array_elements(p -> 'parts') loop
    if jsonb_typeof(part) <> 'object' then return false; end if;
    if part - array['sport', 'plan', 'done', 'blocks'] <> '{}'::jsonb or jsonb_typeof(part -> 'sport') is distinct from 'string' or part ->> 'sport' !~ '^[a-z0-9_]{1,60}$'
       or (part ? 'plan' and not private.titan_structure_measures_ok(part -> 'plan', part_bounds))
       or (part ? 'done' and not private.titan_structure_measures_ok(part -> 'done', part_bounds)) then return false; end if;
    if part ->> 'sport' <> 'transition' then sports := sports + 1; end if;
    bare := bare or part - 'sport' = '{}'::jsonb;
    if not part ? 'blocks' then continue; end if;
    if jsonb_typeof(part -> 'blocks') <> 'array' then return false; end if;
    if jsonb_array_length(part -> 'blocks') not between 1 and 30 then return false; end if;
    for block in select value from jsonb_array_elements(part -> 'blocks') loop
      if jsonb_typeof(block) <> 'object' then return false; end if;
      if block - array['ex', 'name', 'variant', 'kind', 'rest', 'sets', 'swap'] <> '{}'::jsonb or not private.titan_structure_text_ok(block -> 'name', 80)
         or (block ? 'variant' and not private.titan_structure_text_ok(block -> 'variant', 60))
         or (block ? 'swap' and not private.titan_structure_text_ok(block -> 'swap', 80))
         or (block ? 'ex' and (not private.titan_structure_text_ok(block -> 'ex', 60)
             or block ->> 'ex' !~ '^(?:mine:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[a-z0-9]+(?:-[a-z0-9]+)*)$'))
         or (block ? 'kind' and (jsonb_typeof(block -> 'kind') <> 'string' or block ->> 'kind' not in ('weighted', 'bodyweight', 'hold', 'effort')))
         or (block ? 'rest' and not private.titan_structure_measures_ok(jsonb_build_object('rest', block -> 'rest'), '{"rest":[0,3600,true]}'))
         or jsonb_typeof(block -> 'sets') is distinct from 'array' then return false; end if;
      if jsonb_array_length(block -> 'sets') not between 1 and 30 then return false; end if;
      total := total + jsonb_array_length(block -> 'sets');
      if total > 300 then return false; end if;
      for one in select value from jsonb_array_elements(block -> 'sets') loop
        if jsonb_typeof(one) <> 'object' then return false; end if;
        if one = '{}'::jsonb or one - array['plan', 'done'] <> '{}'::jsonb
           or (one ? 'plan' and not private.titan_structure_measures_ok(one -> 'plan', set_bounds))
           or (one ? 'done' and not private.titan_structure_measures_ok(one -> 'done', set_bounds)) then return false; end if;
      end loop;
    end loop;
  end loop;
  -- The applications stop at 24 000 characters; written here, the same structure has a space after each « : » and each « , ».
  -- « Strength, then running »: with two sports or more, a part may have no target. Alone, it would say nothing.
  return sports > 0 and (sports > 1 or not bare) and length(p::text) <= 33000;
end;
$function$;
revoke all on function private.titan_structure_ok(jsonb) from public, anon, authenticated;

-- 2. The sessions. The conditions are on the triggers: a session without a structure never enters the function.
create or replace function private.titan_guard_session_structure()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not private.titan_structure_ok(new.details -> 'structure') then raise exception 'SESSION_STRUCTURE_INVALID' using errcode = '22023'; end if;
  return new;
end;
$function$;
revoke all on function private.titan_guard_session_structure() from public, anon, authenticated;
drop trigger if exists titan_training_structure_insert on public.training_logs;
create trigger titan_training_structure_insert before insert on public.training_logs
  for each row when (new.details ? 'structure') execute function private.titan_guard_session_structure();
drop trigger if exists titan_training_structure_update on public.training_logs;
create trigger titan_training_structure_update before update of details on public.training_logs
  for each row when (new.details ? 'structure' and new.details -> 'structure' is distinct from old.details -> 'structure')
  execute function private.titan_guard_session_structure();

-- 3. The library. removed: the content is erased, the identifier stays 90 days. created_at orders the list, the latest first.
create table if not exists private.titan_session_templates (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  title text not null,
  structure jsonb,
  removed boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null,
  primary key (user_id, id),
  constraint titan_session_templates_content check (case when removed then title = '' and structure is null else length(title) between 1 and 60 and structure is not null end)
);
create table if not exists private.titan_custom_exercises (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  name text not null,
  muscle text not null default 'corps',
  equipment text not null default 'autre',
  kind text not null default 'weighted',
  note text not null default '',
  removed boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null,
  primary key (user_id, id),
  constraint titan_custom_exercises_content check (case when removed then name = '' and note = '' else length(name) between 1 and 80 and length(note) <= 200 end)
);
alter table private.titan_session_templates enable row level security;
alter table private.titan_custom_exercises enable row level security;
revoke all on table private.titan_session_templates, private.titan_custom_exercises from public, anon, authenticated;
insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('session_templates_removed', 'private.titan_session_templates', 'updated_at', interval '90 days', 'removed', 'repère d''un modèle de séance supprimé, sans son contenu'),
  ('custom_exercises_removed', 'private.titan_custom_exercises', 'updated_at', interval '90 days', 'removed', 'repère d''un exercice à soi supprimé, sans son contenu')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep, extra_where = excluded.extra_where, purpose = excluded.purpose;

create or replace function private.titan_session_library(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object('v', 1,
    'templates', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'structure', t.structure, 'updated_at', t.updated_at) order by t.created_at desc, t.id)
      from private.titan_session_templates t where t.user_id = p_user and not t.removed), '[]'::jsonb),
    'exercises', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'muscle', e.muscle, 'equipment', e.equipment, 'kind', e.kind,
        'note', e.note, 'updated_at', e.updated_at) order by e.created_at desc, e.id)
      from private.titan_custom_exercises e where e.user_id = p_user and not e.removed), '[]'::jsonb),
    'limits', jsonb_build_object('exercises', 100, 'templates', case when exists (select 1 from public.profiles p where p.id = p_user and p.is_elite is true
        and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at > now())) then 20 else 5 end));
$function$;
revoke all on function private.titan_session_library(uuid) from public, anon, authenticated;

create or replace function public.titan_session_library_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return private.titan_session_library(auth.uid());
end;
$function$;
revoke all on function public.titan_session_library_v1() from public, anon;
grant execute on function public.titan_session_library_v1() to authenticated;

create or replace function public.titan_session_library_save_v1(p_ops jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  u uuid := auth.uid();
  limits jsonb;
  op jsonb;
  v_do text;
  v_id uuid;
  v_at timestamptz;
  v_name text;
  v_note text;
  v_code text;
  last_change timestamptz;
  present boolean;
  held integer;
  refused jsonb := '[]';
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- One save at a time for an account, as every other write of the profile.
  perform 1 from public.profiles where id = u and not coalesce(is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  if jsonb_typeof(p_ops) is distinct from 'array' or pg_column_size(p_ops) > 1000000 then raise exception 'OPERATIONS_INVALID' using errcode = '22023'; end if;
  if jsonb_array_length(p_ops) not between 1 and 20 then raise exception 'OPERATIONS_INVALID' using errcode = '22023'; end if;
  perform private.titan_rate_limit(u, 'session_library', 240);
  limits := private.titan_session_library(u) -> 'limits';

  for op in select value from jsonb_array_elements(p_ops) with ordinality o(value, i) order by o.i loop
    -- Read as text only what is a text: written out, a list of huge numbers would take all the memory.
    op := (select coalesce(jsonb_object_agg(k.key, k.value), '{}'::jsonb) from jsonb_each(case when jsonb_typeof(op) = 'object' then op else '{}'::jsonb end) k
            where jsonb_typeof(k.value) = 'string' and k.key in ('do', 'id', 'title', 'name', 'muscle', 'equipment', 'kind', 'note')
               or jsonb_typeof(k.value) = 'number' and k.key = 'at' or k.key = 'structure');
    v_do := coalesce(op ->> 'do', '');
    v_code := null;
    if v_do not in ('template', 'template_remove', 'exercise', 'exercise_remove') or coalesce(op ->> 'id', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
       or not op ? 'at' or op -> 'at' < '0'::jsonb then
      v_code := 'INVALID';
    elsif v_do = 'template' then
      if not private.titan_structure_text_ok(op -> 'title', 60) or not private.titan_structure_ok(op -> 'structure')
         or jsonb_path_exists(op -> 'structure', '$.parts[*].done') or jsonb_path_exists(op -> 'structure', '$.parts[*].blocks[*].sets[*].done') then v_code := 'INVALID'; end if;
    elsif v_do = 'exercise' then
      if not private.titan_structure_text_ok(op -> 'name', 80)
         or coalesce(op ->> 'muscle', '') not in ('jambes', 'fessiers', 'dos', 'poitrine', 'epaules', 'bras', 'tronc', 'corps')
         or coalesce(op ->> 'equipment', '') not in ('aucun', 'halteres', 'barre', 'machine', 'poulie', 'kettlebell', 'elastique', 'autre')
         or coalesce(op ->> 'kind', '') not in ('weighted', 'bodyweight', 'hold')
         or length(coalesce(op ->> 'note', '')) > 200 then v_code := 'INVALID'; end if;
    end if;
    if v_code is not null then
      refused := refused || jsonb_build_array(jsonb_build_object('id', left(op ->> 'id', 64), 'code', v_code));
      continue;
    end if;

    v_id := (op ->> 'id')::uuid;
    v_at := to_timestamp(least((op ->> 'at')::numeric, floor(extract(epoch from now()) * 1000))::double precision / 1000);
    v_name := btrim(regexp_replace(coalesce(op ->> case v_do when 'template' then 'title' else 'name' end, ''), '\s+', ' ', 'g'));
    v_note := btrim(regexp_replace(coalesce(op ->> 'note', ''), '\s+', ' ', 'g'));
    last_change := null;
    present := false;
    if v_do like 'template%' then
      select t.updated_at, not t.removed into last_change, present from private.titan_session_templates t where t.user_id = u and t.id = v_id;
      select count(*) into held from private.titan_session_templates t where t.user_id = u and not t.removed;
    else
      select e.updated_at, not e.removed into last_change, present from private.titan_custom_exercises e where e.user_id = u and e.id = v_id;
      select count(*) into held from private.titan_custom_exercises e where e.user_id = u and not e.removed;
    end if;
    -- Another device wrote later: its change stays, and the answer shows it.
    if last_change > v_at then continue; end if;

    if v_do = 'template_remove' then
      update private.titan_session_templates set title = '', structure = null, removed = true, updated_at = v_at where user_id = u and id = v_id;
    elsif v_do = 'exercise_remove' then
      update private.titan_custom_exercises set name = '', muscle = 'corps', equipment = 'autre', kind = 'weighted', note = '', removed = true, updated_at = v_at where user_id = u and id = v_id;
    elsif not coalesce(present, false) and held >= (limits ->> (v_do || 's'))::integer then
      refused := refused || jsonb_build_array(jsonb_build_object('id', v_id, 'code', 'FULL'));
    elsif v_do = 'template' then
      insert into private.titan_session_templates as t (user_id, id, title, structure, updated_at) values (u, v_id, v_name, op -> 'structure', v_at)
        on conflict (user_id, id) do update set title = excluded.title, structure = excluded.structure, removed = false, updated_at = excluded.updated_at;
    else
      insert into private.titan_custom_exercises as e (user_id, id, name, muscle, equipment, kind, note, updated_at)
        values (u, v_id, v_name, op ->> 'muscle', op ->> 'equipment', op ->> 'kind', v_note, v_at)
        on conflict (user_id, id) do update set name = excluded.name, muscle = excluded.muscle, equipment = excluded.equipment, kind = excluded.kind,
          note = excluded.note, removed = false, updated_at = excluded.updated_at;
    end if;
  end loop;

  -- What is left of the removed ones: the last 200 of the account at most.
  delete from private.titan_session_templates t where t.user_id = u and t.id in
    (select o.id from private.titan_session_templates o where o.user_id = u and o.removed order by o.updated_at desc, o.id offset 200);
  delete from private.titan_custom_exercises e where e.user_id = u and e.id in
    (select o.id from private.titan_custom_exercises o where o.user_id = u and o.removed order by o.updated_at desc, o.id offset 200);
  return jsonb_build_object('refused', refused, 'library', private.titan_session_library(u));
end;
$function$;
revoke all on function public.titan_session_library_save_v1(jsonb) from public, anon;
grant execute on function public.titan_session_library_save_v1(jsonb) to authenticated;

-- 4. The export: what the account can see. The structure of a session is already in trainingLogs.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_session_library_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_session_library_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select private.titan_export_extras_before_session_library_v1(p_uid) || jsonb_build_object(
    'sessionTemplates', coalesce((select jsonb_agg(to_jsonb(t) - 'user_id' - 'removed' order by t.created_at) from private.titan_session_templates t where t.user_id = p_uid and not t.removed), '[]'::jsonb),
    'customExercises', coalesce((select jsonb_agg(to_jsonb(e) - 'user_id' - 'removed' order by e.created_at) from private.titan_custom_exercises e where e.user_id = p_uid and not e.removed), '[]'::jsonb));
$function$;
revoke all on function private.titan_export_extras_before_session_library_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
