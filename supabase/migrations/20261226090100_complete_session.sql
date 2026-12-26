-- Mission R9 (26 December 2026) — « Compléter la séance existante ». NOT APPLIED: owner's approval required.
--
-- Before: of two sources of the same session, the first one counts and the other is linked or refused. When Santé Connect arrives before the
-- file of the watch, the distance of the file is shown but never enters the totals: the order of arrival decides.
-- Now the player can fill what the session lacks, and only that:
--   * public.titan_session_gaps_v1(id): what is empty in one of my sessions, among « distance », « elevation » and « avg_hr ». The
--     applications offer the choice only when this function answers;
--   * public.titan_complete_session_v1(id, revision, values, ref): fills the empty ones. A value already written, zero included, is never
--     replaced. details.completed keeps, for each filled value, its source, the reference of the file or of the import, and the date;
--   * the distance of a linked import (Santé Connect, Garmin, archive) is read from the import itself, never from the caller;
--   * same guards as a correction: owner, revision, snapshot in training_revisions, effort computed again, XP and credits untouched, and an
--     effort the checks would have held at recording is not raised;
--   * when the player splits an import from the session it had completed, the distance goes back with it (trigger on
--     private.titan_imported_activities): the same kilometres are never counted twice. A value corrected since then stays.
--
-- The applications work with and without it. Requires 20261226040100 (private.titan_session_effort). Idempotent. The caller owns the
-- transaction: never BEGIN/COMMIT here.
--
-- Rollback: drop trigger titan_imported_activities_split on private.titan_imported_activities; drop function
-- public.titan_complete_session_v1(uuid, integer, jsonb, text), public.titan_session_gaps_v1(uuid), private.titan_complete_session(uuid, integer,
-- jsonb, text), private.titan_imported_activity_split(), private.titan_session_uncomplete(uuid, uuid, text, text),
-- private.titan_session_gaps(public.training_logs). The sessions already completed keep their values and stay readable.

-- What a session lacks. A distance is missing when a sport measured in km or in metres was kept in minutes; an elevation needs a distance in km.
create or replace function private.titan_session_gaps(p_log public.training_logs)
returns text[]
language sql
stable
set search_path = ''
as $function$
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
revoke all on function private.titan_session_gaps(public.training_logs) from public, anon, authenticated;

create or replace function public.titan_session_gaps_v1(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select to_jsonb(private.titan_session_gaps(l)) from public.training_logs l where l.id = p_id and l.user_id = auth.uid();
$function$;
revoke all on function public.titan_session_gaps_v1(uuid) from public, anon;
grant execute on function public.titan_session_gaps_v1(uuid) to authenticated;

create or replace function private.titan_complete_session(p_id uuid, p_revision integer, p_values jsonb, p_ref text)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '5s'
as $function$
declare
  u uuid := auth.uid();
  l public.training_logs%rowtype;
  v public.training_logs%rowtype;
  gaps text[];
  item record;
  src text;
  n numeric;
  sport_unit text;
  minutes numeric;
  done jsonb := '{}';
  mark jsonb;
  effort jsonb;
  raised boolean := false;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = u and not coalesce(is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  select * into l from public.training_logs where id = p_id and user_id = u for update;
  if not found then raise exception 'SESSION_NOT_FOUND' using errcode = '42501'; end if;
  if p_revision is null or l.revision <> p_revision then raise exception 'SESSION_VERSION_CONFLICT' using errcode = 'PT409'; end if;
  if p_values is null or jsonb_typeof(p_values) <> 'object' or p_values = '{}'::jsonb or octet_length(p_values::text) > 2000
     or (p_ref is not null and p_ref !~ '^[A-Za-z0-9_.:-]{1,128}$') then
    raise exception 'VALUES_INVALID' using errcode = '22023';
  end if;
  v := l;
  gaps := private.titan_session_gaps(l);
  select s.unit into sport_unit from public.sports s where s.id = l.sport;
  -- The distance first: the elevation needs the kilometres.
  for item in select key, value from jsonb_each(p_values) order by key <> 'distance', key loop
    if item.key not in ('distance', 'elevation', 'avg_hr') or jsonb_typeof(item.value) <> 'object' then raise exception 'VALUES_INVALID' using errcode = '22023'; end if;
    src := item.value ->> 'source';
    if item.key = 'distance' and src in ('health_connect', 'garmin', 'archive') then
      select i.distance_km into n from private.titan_imported_activities i
       where i.user_id = u and i.source = src and i.external_id = p_ref and i.status = 'linked' and i.log_id = l.id and i.distance_km > 0;
      if not found then raise exception 'MATCH_UNKNOWN' using errcode = '22023'; end if;
    elsif src in ('gpx', 'fit', 'tcx', 'manual') and jsonb_typeof(item.value -> 'value') = 'number' then
      n := (item.value ->> 'value')::numeric;
    else
      raise exception 'VALUES_INVALID' using errcode = '22023';
    end if;
    if (item.key = 'distance' and (n <= 0 or n > 1000)) or (item.key = 'elevation' and (n < 0 or n > 12000)) then raise exception 'VALUES_INVALID' using errcode = '22023'; end if;
    -- Already written: it is left as it is.
    if not item.key = any(gaps) then continue; end if;
    if item.key = 'distance' then
      -- The minutes were the value of the session: they become its duration.
      minutes := coalesce(private.titan_declared_minutes(l.details), l.val * case when l.unit = 'h' then 60 else 1 end);
      n := case when sport_unit = 'm' then round(n * 1000) else round(n, 3) end;
      if n <= 0 then raise exception 'VALUES_INVALID' using errcode = '22023'; end if;
      v.val := n;
      v.unit := sport_unit;
      v.details := (coalesce(v.details, '{}'::jsonb) - 'unitOverride') || jsonb_build_object('val1', n, 'duration', minutes, 'val2', minutes);
      mark := jsonb_build_object('value', n, 'unit', sport_unit);
      if v.details #> '{extras,distance_unknown}' is not null then
        v.details := v.details #- '{extras,distance_unknown}';
        mark := mark || '{"unknown":true}'::jsonb;
      end if;
    elsif item.key = 'elevation' then
      if v.unit <> 'km' then continue; end if;
      v.details := jsonb_set(v.details, '{elevation}', to_jsonb(round(n)));
      mark := jsonb_build_object('value', round(n), 'unit', 'm');
    else
      v.details := jsonb_set(v.details, '{extras}', private.titan_merge_session_metrics_v1(l.sport, coalesce(v.details -> 'extras', '{}'::jsonb), jsonb_build_object('avg_hr', round(n))));
      mark := jsonb_build_object('value', round(n));
    end if;
    done := done || jsonb_build_object(item.key, mark || jsonb_build_object('source', src, 'ref', case when src = 'manual' then null else p_ref end, 'at', now()));
  end loop;
  if done = '{}'::jsonb then raise exception 'NOTHING_TO_COMPLETE' using errcode = '22023'; end if;
  v.details := jsonb_set(v.details - 'summary', '{completed}', coalesce(case when jsonb_typeof(v.details -> 'completed') = 'object' then v.details -> 'completed' end, '{}'::jsonb) || done);
  -- The effort of the completed session, with the XP already granted (as private.titan_update_training_session).
  if done ? 'distance' and jsonb_typeof(l.details -> 'effort') = 'object' then
    effort := private.titan_session_effort(v.sport, v.unit, v.val, v.details) || jsonb_build_object('xp', l.details #> '{effort,xp}');
    raised := coalesce((effort ->> 'effort_minutes')::numeric > public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'), false);
    v.details := jsonb_set(v.details, '{effort}', effort);
  end if;
  insert into public.training_revisions(user_id, log_id, snapshot) values (u, l.id, to_jsonb(l));
  update public.training_logs set val = v.val, unit = v.unit, details = v.details, revision = l.revision + 1 where id = l.id returning * into v;
  if v.revision <> l.revision + 1 then raise exception 'SESSION_REJECTED' using errcode = '23514'; end if;
  if raised and coalesce((select max((e ->> 'score')::integer) >= 8 from jsonb_array_elements(private.titan_session_risk(u, 100)) e where e ->> 'id' = l.id::text), false) then
    update public.training_logs set details = jsonb_set(v.details, '{effort}', l.details -> 'effort') where id = l.id returning * into v;
  end if;
  return to_jsonb(v);
end;
$function$;
revoke all on function private.titan_complete_session(uuid, integer, jsonb, text) from public, anon;
grant execute on function private.titan_complete_session(uuid, integer, jsonb, text) to authenticated;

create or replace function public.titan_complete_session_v1(p_id uuid, p_revision integer, p_values jsonb, p_ref text default null)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.titan_complete_session(p_id, p_revision, p_values, p_ref);
$function$;
revoke all on function public.titan_complete_session_v1(uuid, integer, jsonb, text) from public, anon;
grant execute on function public.titan_complete_session_v1(uuid, integer, jsonb, text) to authenticated;

-- The distance an import had given goes back with it. Called by the trigger below only.
create or replace function private.titan_session_uncomplete(p_user uuid, p_log uuid, p_source text, p_ref text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  l public.training_logs%rowtype;
  c jsonb;
  d jsonb;
  minutes numeric;
begin
  select * into l from public.training_logs where id = p_log and user_id = p_user for update;
  if not found then return; end if;
  c := l.details #> '{completed,distance}';
  if c is null or c ->> 'source' is distinct from p_source or c ->> 'ref' is distinct from p_ref
     or l.unit is distinct from c ->> 'unit' or l.val is distinct from public.titan_numeric_from_json(c, 'value') then return; end if;
  minutes := nullif(private.titan_session_minutes(l.sport, l.unit, l.val, l.details), 0);
  if minutes is null then return; end if;
  d := (l.details #- '{completed,distance}') - 'summary' || jsonb_build_object('val1', minutes, 'duration', minutes, 'val2', minutes, 'unitOverride', 'min');
  if d -> 'completed' = '{}'::jsonb then d := d - 'completed'; end if;
  if c ->> 'unknown' = 'true' then d := jsonb_set(d, '{extras}', coalesce(d -> 'extras', '{}'::jsonb) || '{"distance_unknown":true}'::jsonb); end if;
  if jsonb_typeof(l.details -> 'effort') = 'object' then
    d := jsonb_set(d, '{effort}', private.titan_session_effort(l.sport, 'min', minutes, d) || jsonb_build_object('xp', l.details #> '{effort,xp}'));
  end if;
  insert into public.training_revisions(user_id, log_id, snapshot) values (p_user, l.id, to_jsonb(l));
  update public.training_logs set val = minutes, unit = 'min', details = d, revision = l.revision + 1 where id = l.id;
end;
$function$;
revoke all on function private.titan_session_uncomplete(uuid, uuid, text, text) from public, anon, authenticated;

create or replace function private.titan_imported_activity_split()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform private.titan_session_uncomplete(new.user_id, new.linked_log_id, new.source, new.external_id);
  return null;
end;
$function$;
revoke all on function private.titan_imported_activity_split() from public, anon, authenticated;
drop trigger if exists titan_imported_activities_split on private.titan_imported_activities;
create trigger titan_imported_activities_split after update of status on private.titan_imported_activities
  for each row when (old.status = 'linked' and new.status = 'imported' and new.linked_log_id is not null)
  execute function private.titan_imported_activity_split();
