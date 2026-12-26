-- Mission N2 (26 December 2026) — structured session, session templates and one's own exercises. NOT APPLIED: owner's approval required.
--
-- Before: a session keeps its exercises and its totals; what was planned, the parts of a combined session and the rest between two sets have no
-- place. Only strength « routines » can be kept (profiles.game_state), without order nor history.
-- Now:
--   * training_logs.details.structure (js/core/structure.js: parts, blocks, sets, « plan » apart from « done ») is checked when a session is
--     recorded: private.titan_structure_ok(jsonb), the same rules and limits as the applications. A structure that breaks them is refused
--     (SESSION_STRUCTURE_INVALID, 22023), never cut. The check runs only when a session carries a structure, and again only if it changes:
--     the sessions without one cost nothing. Existing fields are untouched: the published versions read what they always read;
--   * a session of several sports (private.titan_combined_session(jsonb)) keeps its minutes or its kilometres when a set is corrected;
--   * private.titan_session_templates and private.titan_custom_exercises: no direct access, erased with the account, in the account's export
--     (sessionTemplates, customExercises);
--   * public.titan_session_library_v1(): my templates, my exercises, my limits;
--   * public.titan_session_library_save_v1(ops): 1 to 20 changes at once, applied in order. One change refused (« FULL », « INVALID », « OLDER »)
--     does not stop the others. Between two devices the latest change wins; a clock ahead counts as now. 5 templates, 20 with an eligible TITAN+
--     (the rule of public.titan_save_profile_state, coach seats included), 100 exercises. A larger library left by an ended TITAN+ is kept and
--     stays editable: it does not grow. A removed template or exercise leaves its identifier and its date (90 days, erased by the daily
--     purge private.titan_purge_expired_data_v1; the last 200 at most), nothing else, so that a device that was offline does not bring it back.
--
-- The applications work with and without it: without it, templates and exercises stay on the device. No row is read or changed by the file
-- itself. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: drop trigger titan_training_structure_insert on public.training_logs; drop trigger titan_training_structure_update on
-- public.training_logs; run again private.titan_update_training_session of 20261226040300 and private.titan_session_gaps of 20261226090100, then
-- drop function private.titan_combined_session(jsonb); drop function public.titan_session_library_save_v1(jsonb), public.titan_session_library_v1(),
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

-- 3. Several sports on one line of the journal. Its total belongs to all its parts: correcting a set leaves the minutes as they are, its duration can
-- be corrected although it has exercises, and the distance of a watch, which would be that of one part only, is not offered for the whole.
create or replace function private.titan_combined_session(p_details jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $function$
  select count(*) > 1 from jsonb_array_elements(case when jsonb_typeof(p_details #> '{structure,parts}') = 'array' then p_details #> '{structure,parts}' else '[]'::jsonb end) p
   where p ->> 'sport' is distinct from 'transition';
$function$;
revoke all on function private.titan_combined_session(jsonb) from public, anon, authenticated;

-- private.titan_update_training_session of 20261226040300, with these two rules. Its rights do not change.
create or replace function private.titan_update_training_session(p_id uuid, p_revision integer, p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '5s'
as $function$
declare
 u uuid:=auth.uid();l public.training_logs%rowtype;v public.training_logs%rowtype;
 ex jsonb;s jsonb;all_ex jsonb:='[]';rows jsonb;clean_rows jsonb;
 weight numeric;reps numeric;rir numeric;volume numeric;total_reps numeric;max_weight numeric;total_volume numeric:=0;all_reps numeric:=0;
 extra record;clean_extras jsonb;
 kind text;seconds numeric;hold_seconds numeric;all_hold_seconds numeric:=0;
 effort jsonb;raised boolean:=false;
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
  if jsonb_typeof(l.details->'exercises')='array' and jsonb_array_length(l.details->'exercises')>0 and v.val<>l.val and not private.titan_combined_session(l.details) then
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
  v.details:=jsonb_set(v.details,'{exercises}',all_ex);
  -- Several sports on one line: its minutes or its kilometres come from its parts, a corrected set does not turn them into kilos.
  if not private.titan_combined_session(l.details) then
   v.val:=case when total_volume>0 then total_volume when all_reps>0 then all_reps else round(all_hold_seconds/60,2) end;
   v.unit:=case when total_volume>0 then 'kg' when all_reps>0 then 'reps' else 'min' end;
   v.details:=jsonb_set(jsonb_set(v.details,'{val1}',to_jsonb(v.val)),'{unitOverride}',to_jsonb(v.unit));
  end if;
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
   if jsonb_typeof(v.details->'gpxStats')='object' then v.details:=jsonb_set(v.details,'{gpxStats}',(v.details->'gpxStats')-'movingMinutes'-'durationSource');end if;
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
 -- The file keeps its own measure; the duration that counts is the one just written.
 if p_patch ? 'duration' and jsonb_typeof(v.details->'gpxStats')='object' and private.titan_declared_minutes(v.details) is not null then
  v.details:=jsonb_set(v.details,'{gpxStats,durationSource}',case when private.titan_declared_minutes(v.details) is distinct from public.titan_numeric_from_json(v.details->'gpxStats','movingMinutes') then '"declared"'::jsonb else 'null'::jsonb end);
  if v.details#>'{gpxStats,durationSource}'='null'::jsonb then v.details:=v.details#-'{gpxStats,durationSource}';end if;
 end if;
 -- The effort of the corrected session, with the XP already granted.
 if p_patch ?| array['val','duration','exercises'] and jsonb_typeof(l.details->'effort')='object' then
  effort:=private.titan_session_effort(v.sport,v.unit,v.val,v.details)||jsonb_build_object('xp',l.details#>'{effort,xp}');
  raised:=coalesce((effort->>'effort_minutes')::numeric>public.titan_numeric_from_json(l.details->'effort','effort_minutes'),false);
  v.details:=jsonb_set(v.details,'{effort}',effort);
 end if;
 insert into public.training_revisions(user_id,log_id,snapshot) values(u,l.id,to_jsonb(l));
 update public.training_logs set val=v.val,unit=v.unit,date=v.date,details=v.details,archived_at=v.archived_at,revision=l.revision+1 where id=l.id returning * into v;
 if v.revision<>l.revision+1 then raise exception 'SESSION_REJECTED' using errcode='23514';end if;
 if raised and coalesce((select max((e->>'score')::integer)>=8 from jsonb_array_elements(private.titan_session_risk(u,100)) e where e->>'id'=l.id::text),false) then
  update public.training_logs set details=jsonb_set(v.details,'{effort}',l.details->'effort') where id=l.id returning * into v;
 end if;
 return to_jsonb(v);
end $function$;

-- private.titan_session_gaps of 20261226090100, without the distance of a combined session. Its rights do not change.
create or replace function private.titan_session_gaps(p_log public.training_logs)
returns text[]
language sql
stable
set search_path = ''
as $function$
  select coalesce((
    select array_remove(array[
      case when s.unit in ('km', 'm') and p_log.unit in ('min', 'h') and not private.titan_combined_session(p_log.details)
            and case when jsonb_typeof(p_log.details -> 'exercises') = 'array' then jsonb_array_length(p_log.details -> 'exercises') else 0 end = 0 then 'distance' end,
      case when s.unit = 'km' and p_log.unit in ('km', 'min', 'h') and (p_log.unit = 'km' or not private.titan_combined_session(p_log.details)) and public.titan_numeric_from_json(p_log.details, 'elevation') is null then 'elevation' end,
      case when public.titan_numeric_from_json(p_log.details -> 'extras', 'avg_hr') is null
            and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(s.extra_fields) = 'array' then s.extra_fields else '[]'::jsonb end) f
                         where f ->> 'id' = 'avg_hr' and f -> 'visibleWhen' is null) then 'avg_hr' end
    ], null)
      from public.sports s where s.id = p_log.sport and p_log.archived_at is null), '{}'::text[]);
$function$;

-- 4. The library. removed: the content is erased, the identifier stays 90 days. created_at orders the list, the latest first.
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
    -- Another device wrote later: its change stays, and the answer says so (« OLDER »), unless there is nothing left to say.
    if last_change > v_at then
      if present or v_do in ('template', 'exercise') then refused := refused || jsonb_build_array(jsonb_build_object('id', v_id, 'code', 'OLDER')); end if;
      continue;
    end if;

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

-- 5. The export: what the account can see. The structure of a session is already in trainingLogs.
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
