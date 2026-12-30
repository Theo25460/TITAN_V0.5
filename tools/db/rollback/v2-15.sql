-- Undoes the package release-v2-15 (mission N2; migration 20270102010100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.structure ».
-- Lost: nothing by default.
-- Kept: the sessions and their structure, which the database no longer checks; the templates and the exercises written by the athletes, found again
--   when the package comes back. Meanwhile no screen shows them and « Exporter toutes mes données » does not list them: add them by hand to the
--   export of a person who asks. The deletion of the account still removes them.
-- Undo first: v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-35, v2-34, v2-31, v2-27, v2-22, v2-21, v2-17. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-15/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270102010100') then raise exception 'NOT_APPLIED: release-v2-15 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_combined_session(jsonb)', '28fa80b49742bc5e210c88011a8077cd'),
    ('private.titan_export_extras_before_session_library_v1(uuid)', '4394645acfa94c2b687f9c1659835121'),
    ('private.titan_export_extras_v1(uuid)', '7a81298a6dbb7bd45fe02cded3487cce'),
    ('private.titan_guard_session_structure()', 'b0e95b0333fd47e79ebc6bc98a101c6e'),
    ('private.titan_session_gaps(public.training_logs)', '005106728e1f533294f24f04b68aa7f9'),
    ('private.titan_session_library(uuid)', '67f48c7ec131ab3a023af7585f5e6dd2'),
    ('private.titan_structure_measures_ok(jsonb,jsonb)', 'f1b5c0736d35e8ae582224a475e44bc2'),
    ('private.titan_structure_ok(jsonb)', '17c3ce099964c06acce149d60d89bb4c'),
    ('private.titan_structure_text_ok(jsonb,integer)', '21a4888e02111f27cd4faa28aa762ed6'),
    ('private.titan_update_training_session(uuid,integer,jsonb)', 'be2030099076e123b012455d45be6729'),
    ('public.titan_session_library_save_v1(jsonb)', 'b5f8172f36f5accc59cd277121473505'),
    ('public.titan_session_library_v1()', 'a3b2c41195a13ef38c9653f1bfba3751')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-15 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_combined_session|titan_custom_exercises|titan_export_extras_before_session_library_v1|titan_guard_session_structure|'
      || 'titan_session_library|titan_session_library_save_v1|titan_session_library_v1|titan_session_templates|titan_structure_measures_ok|'
      || 'titan_structure_ok|titan_structure_text_ok)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-15 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop trigger titan_training_structure_insert on public.training_logs;
drop trigger titan_training_structure_update on public.training_logs;

drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_session_library_v1(uuid) rename to titan_export_extras_v1;

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION private.titan_session_gaps(p_log public.training_logs)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce((
    select array_remove(array[
      case when s.unit in ('km', 'm') and p_log.unit in ('min', 'h')
            and case when jsonb_typeof(p_log.details -> 'exercises') = 'array' then jsonb_array_length(p_log.details -> 'exercises') else 0 end = 0 then 'distance' end,
      case when s.unit = 'km' and p_log.unit in ('km', 'min', 'h') and public.titan_numeric_from_json(p_log.details, 'elevation') is null then 'elevation' end,
      case when public.titan_numeric_from_json(p_log.details -> 'extras', 'avg_hr') is null
            and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(s.extra_fields) = 'array' then s.extra_fields else '[]'::jsonb end) f
                         where f ->> 'id' = 'avg_hr' and f -> 'visibleWhen' is null) then 'avg_hr' end
    ], null)
      from public.sports s where s.id = p_log.sport and p_log.archived_at is null), '{}'::text[]);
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

drop function private.titan_combined_session(jsonb), private.titan_guard_session_structure(), private.titan_session_library(uuid),
  private.titan_structure_measures_ok(jsonb,jsonb), private.titan_structure_ok(jsonb), private.titan_structure_text_ok(jsonb,integer),
  public.titan_session_library_save_v1(jsonb), public.titan_session_library_v1();

-- Only if the owner accepts, in writing, to lose what the athletes wrote: take away « --ERASE » and the space.
--ERASE delete from private.titan_retention_rules where id in ('session_templates_removed', 'custom_exercises_removed');
--ERASE drop table private.titan_session_templates, private.titan_custom_exercises;

delete from supabase_migrations.schema_migrations where version in ('20270102010100');
notify pgrst, 'reload schema';
commit;
