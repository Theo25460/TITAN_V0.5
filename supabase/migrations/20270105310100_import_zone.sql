-- F27, the right day for an imported session. PREPARED, NOT APPLIED: owner's approval required.
--
-- A session is counted on the day of the clock of the athlete (details.timezone, 20261226040100). An import wrote no zone, so it was counted on Paris time:
-- a run in Martinique on a Sunday at 20:30 counted for Monday, so for the next week. From now on every way in (a history, Health Connect, Garmin) writes
-- the zone when the session is created, and where it comes from:
--   timezone     the zone of the place where the session happened
--   zoneSource   file (written by the file or the watch), track (the place of the track, read on the device), chosen (by the athlete), device (this
--                device's, supposed) or account (nothing was sent: the clock of the athlete's last session, supposed)
--   deviceZone   the athlete's own clock, only when it is another one: « today » (private.titan_user_zone) does not travel with a file
-- Only new sessions. No session already recorded is read, changed or counted again: no day, no XP, no credit, no week held. The same file sent again is
-- known by its identifier before anything else, with or without a zone. The applications work with and without this file. No flag. Needs 20261226040100.
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-37.sql. The zones already written stay in the sessions, where the day rule reads them.

alter table private.titan_imported_activities add column if not exists zone jsonb;
comment on column private.titan_imported_activities.zone is 'F27: the zone the import said, and its origin. Used when a joined import becomes a session of its own.';

-- What an import says of its clock, checked: nothing a client writes is trusted. Without a zone, the athlete's own; without any session that has one,
-- nothing (read on Paris time, as before).
create or replace function private.titan_import_zone(p_user uuid, p_sent jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_zone text := p_sent ->> 'timezone';
  v_home text := p_sent ->> 'deviceZone';
begin
  if private.titan_session_zone(p_sent) = v_zone then
    if v_home = v_zone or private.titan_session_zone(jsonb_build_object('timezone', p_sent -> 'deviceZone')) is distinct from v_home then v_home := null; end if;
    return jsonb_strip_nulls(jsonb_build_object('timezone', v_zone, 'deviceZone', v_home,
      'zoneSource', case when p_sent ->> 'zoneSource' in ('file', 'track', 'chosen') then p_sent ->> 'zoneSource' else 'device' end));
  end if;
  if exists (select 1 from public.training_logs l where l.user_id = p_user and l.archived_at is null and l.details ->> 'timezone' is not null) then
    return jsonb_build_object('timezone', private.titan_user_zone(p_user), 'zoneSource', 'account');
  end if;
  return '{}'::jsonb;
end;
$$;

-- An offset in minutes, as a zone the day rule can read: the athlete's own when it had this offset at that moment, otherwise the offset alone. Same rule
-- and same cases as js/core/fuseau.js (sql/tests/300_import_zone.sql).
create or replace function private.titan_offset_zone(p_minutes numeric, p_at timestamptz, p_home text)
returns text language sql stable set search_path = '' as $$
  select z.name
    from (select p_home as name, 0 as rank
          union all select case when p_minutes = 0 then 'UTC' when p_minutes % 60 = 0 then 'Etc/GMT' || case when p_minutes > 0 then '-' else '+' end || (abs(p_minutes) / 60)::integer end, 1
          union all select t.name, 1 + t.o::integer from unnest(array['Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Tehran', 'Asia/Kabul', 'Asia/Yangon', 'Australia/Darwin', 'Australia/Adelaide', 'America/St_Johns', 'Pacific/Marquesas', 'Australia/Eucla', 'Pacific/Chatham', 'Australia/Lord_Howe']) with ordinality t(name, o) where p_minutes % 60 <> 0) z
   where p_minutes between -720 and 840 and p_minutes % 15 = 0 and z.name is not null
     and (p_at at time zone z.name) - (p_at at time zone 'UTC') = p_minutes * interval '1 minute'
   order by z.rank limit 1;
$$;

revoke all on function private.titan_import_zone(uuid, jsonb), private.titan_offset_zone(numeric, timestamptz, text) from public, anon, authenticated;

-- The clock of a player is still the one of their last session, except for a session that came from somewhere else.
create or replace function private.titan_user_zone(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select private.titan_session_zone((
    select case when l.details ? 'deviceZone' then jsonb_build_object('timezone', l.details -> 'deviceZone') else l.details end from public.training_logs l
     where l.user_id = p_user and l.archived_at is null and l.details ->> 'timezone' is not null
     order by l.created_at desc, l.id desc limit 1));
$$;

-- The rest is the code in force, with the zone added where a session is created.
create or replace function private.titan_import_core(p_uid uuid, p_source text, p_external_id text, p_sport text, p_started_at timestamp with time zone, p_duration_minutes numeric, p_distance_km numeric, p_extra jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev record;
  v_dup record;
  v_details jsonb;
  v_event uuid;
  v_res record;
  v_end timestamptz;
  v_n integer;
  v_log_minutes numeric;
  v_log_km numeric;
  v_reasons text[];
  v_sport_unit text;
  v_extra jsonb := coalesce(p_extra, '{}'::jsonb);
  v_zone jsonb;
  v_claims text := current_setting('request.jwt.claims', true);
begin
  perform pg_advisory_xact_lock(hashtextextended(p_uid::text || ':' || p_source || ':' || p_external_id, 0));

  select i.log_id, i.status, i.decision, i.started_at into v_prev from private.titan_imported_activities i
   where i.user_id = p_uid and i.source = p_source and i.external_id = p_external_id;
  if found then
    -- A replay answers with the decision in force. A link made before V1.6.2 learns what the source says (nothing else changes).
    if v_prev.started_at is null then
      update private.titan_imported_activities i set sport = p_sport, started_at = p_started_at, duration_minutes = p_duration_minutes, distance_km = p_distance_km
       where i.user_id = p_uid and i.source = p_source and i.external_id = p_external_id;
    end if;
    return jsonb_build_object('status', 'duplicate', 'log_id', v_prev.log_id, 'previous', v_prev.status, 'decision', v_prev.decision);
  end if;

  -- F27: the clock of the place where it happened, as the file or the watch said it; otherwise the athlete's own.
  v_zone := private.titan_import_zone(p_uid, v_extra);

  -- V15 rule, unchanged: same account, same group of neighbouring sport ids, not archived, at least half of the shorter effort shared.
  v_end := p_started_at + (p_duration_minutes * interval '1 minute');
  select l.id, l.unit, l.val, l.details, x.shared into v_dup
    from public.training_logs l
    cross join lateral (select coalesce(public.titan_numeric_from_json(l.details, 'duration'), case when l.unit = 'min' then l.val end, 30) as m) d
    cross join lateral (select private.titan_session_shared_minutes(l, p_started_at, p_duration_minutes) as shared) x
   where l.user_id = p_uid and l.archived_at is null
     and private.titan_sport_dedupe_group(l.sport) = private.titan_sport_dedupe_group(p_sport)
     and l.date < v_end + interval '24 hours' and l.date > p_started_at - interval '24 hours'
     and x.shared >= 0.5 * least(p_duration_minutes, d.m)
   order by l.date
   limit 1
   -- Deletion and moderation can hold the workout before trying to lock the profile.
   -- Retry instead of waiting on that row while holding the profile lock.
   for key share of l nowait;
  if found then
    select count(*) into v_n
      from public.training_logs l
     where l.user_id = p_uid and l.archived_at is null
       and private.titan_sport_dedupe_group(l.sport) = private.titan_sport_dedupe_group(p_sport)
       and l.date < v_end + interval '24 hours' and l.date > p_started_at - interval '24 hours'
       and private.titan_session_shared_minutes(l, p_started_at, p_duration_minutes)
           >= 0.5 * least(p_duration_minutes, coalesce(public.titan_numeric_from_json(l.details, 'duration'), case when l.unit = 'min' then l.val end, 30));
    v_log_minutes := coalesce(public.titan_numeric_from_json(v_dup.details, 'duration'), public.titan_numeric_from_json(v_dup.details, 'val2'), case when v_dup.unit = 'min' then v_dup.val end);
    v_log_km := case when coalesce(v_dup.details -> 'extras' ->> 'distance_unknown', 'false') = 'true' then null
                     when v_dup.unit = 'km' then v_dup.val when v_dup.unit = 'm' then v_dup.val / 1000 when v_dup.unit = 'mi' then v_dup.val * 1.609344 end;
    v_reasons := private.titan_session_match_reasons(v_dup.shared, p_duration_minutes, v_log_minutes, p_distance_km, v_log_km, v_n);
    insert into private.titan_imported_activities(user_id, source, external_id, log_id, status, sport, started_at, duration_minutes, distance_km,
        match_rule, match_overlap, needs_review, review_reasons, linked_log_id, zone, events)
      values (p_uid, p_source, p_external_id, v_dup.id, 'linked', p_sport, p_started_at, p_duration_minutes, p_distance_km,
        'v15_group_overlap', round(least(1, v_dup.shared / nullif(least(p_duration_minutes, coalesce(v_log_minutes, 30)), 0)), 3),
        cardinality(v_reasons) > 0, v_reasons, v_dup.id, v_zone,
        jsonb_build_array(private.titan_session_match_event(case when cardinality(v_reasons) > 0 then 'flagged' else 'linked' end, 'engine', v_dup.id, null, v_reasons)));
    return jsonb_build_object('status', 'linked', 'log_id', v_dup.id, 'needs_review', cardinality(v_reasons) > 0, 'reasons', to_jsonb(v_reasons));
  end if;

  -- The session is created by the very same function as a manual one, for this account (identity set for this transaction only, then restored).
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  v_event := md5(p_uid::text || ':' || p_source || ':' || p_external_id)::uuid;
  v_details := jsonb_build_object('duration', p_duration_minutes, 'client_event_id', v_event::text) || v_zone
    || case when coalesce(v_extra ->> 'note', '') <> '' then jsonb_build_object('note', left(v_extra ->> 'note', 500)) else '{}'::jsonb end
    || case when (v_extra ->> 'rpe') ~ '^([1-9]|10)$' then jsonb_build_object('bio', jsonb_build_object('rpe', (v_extra ->> 'rpe')::integer)) else '{}'::jsonb end;
  select s.unit into v_sport_unit from public.sports s where s.id = p_sport;
  if (v_extra ->> 'unit') in ('kg', 'reps') and (v_extra ->> 'unit') = v_sport_unit and (v_extra ->> 'value') ~ '^[0-9]+(\.[0-9]+)?$' and (v_extra ->> 'value')::numeric > 0 then
    -- A sport measured in kg or repetitions keeps the value of the export (TITAN reimport); its duration stays in details.duration.
    select * into v_res from public.titan_submit_training_session(p_sport, (select s.category from public.sports s where s.id = p_sport), (v_extra ->> 'value')::numeric, v_extra ->> 'unit', v_details, p_started_at);
  elsif p_distance_km is null then
    select * into v_res from public.titan_submit_training_session(p_sport, (select s.category from public.sports s where s.id = p_sport), p_duration_minutes, 'min', v_details, p_started_at);
  elsif v_sport_unit = 'm' then
    -- A sport measured in metres (swimming): a watch distance is stored in metres like a hand-typed swim, never as « 2 km ».
    select * into v_res from public.titan_submit_training_session(p_sport, (select s.category from public.sports s where s.id = p_sport), round(p_distance_km * 1000), 'm', v_details, p_started_at);
  else
    select * into v_res from public.titan_submit_training_session(p_sport, (select s.category from public.sports s where s.id = p_sport), p_distance_km, 'km', v_details, p_started_at);
  end if;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  insert into private.titan_imported_activities(user_id, source, external_id, log_id, status, sport, started_at, duration_minutes, distance_km, zone)
    values (p_uid, p_source, p_external_id, v_res.log_id::uuid, 'imported', p_sport, p_started_at, p_duration_minutes, p_distance_km, v_zone);
  return jsonb_build_object('status', 'imported', 'log_id', v_res.log_id, 'xp', v_res.xp, 'reward_held', v_res.reward_held);
end;
$$;

-- Health Connect, with the zone the application read (or supposed). The first version stays for the applications already installed.
create or replace function public.titan_import_activity_v2(p_source text, p_external_id text, p_sport text, p_started_at timestamp with time zone, p_duration_minutes numeric, p_distance_km numeric default null, p_zone jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_source is distinct from 'health_connect' then raise exception 'SOURCE_UNKNOWN' using errcode = '22023'; end if;
  if p_external_id is null or p_external_id !~ '^[A-Za-z0-9_.:-]{1,128}$' then raise exception 'EXTERNAL_ID_INVALID' using errcode = '22023'; end if;
  if p_started_at is null or p_started_at > now() + interval '10 minutes' or p_started_at < timestamptz '1990-01-01' then
    raise exception 'IMPORT_DATE_OUT_OF_RANGE' using errcode = '22023';
  end if;
  if p_duration_minutes is null or p_duration_minutes < 1 or p_duration_minutes > 1440 then
    raise exception 'IMPORT_DURATION_OUT_OF_RANGE' using errcode = '22023';
  end if;
  if p_distance_km is not null and (p_distance_km <= 0 or p_distance_km > 1000) then
    raise exception 'IMPORT_DISTANCE_OUT_OF_RANGE' using errcode = '22023';
  end if;
  if not exists (select 1 from public.sports s where s.id = p_sport and coalesce(s.is_active, true)) then
    raise exception 'SPORT_UNKNOWN' using errcode = '22023';
  end if;
  -- Take the session writer's lock before checking overlap in the shared importer.
  perform 1 from public.profiles p where p.id = v_uid and not coalesce(p.is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  perform 1 from private.titan_source_consents c
   where c.user_id = v_uid and c.source = p_source and c.revoked_at is null for share;
  if not found then raise exception 'CONSENT_REQUIRED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(v_uid, 'activity_import', 300);
  return private.titan_import_core(v_uid, p_source, p_external_id, p_sport, p_started_at, p_duration_minutes, p_distance_km,
    jsonb_build_object('timezone', p_zone -> 'timezone', 'zoneSource', p_zone -> 'zoneSource', 'deviceZone', p_zone -> 'deviceZone'));
end;
$$;
revoke all on function public.titan_import_activity_v2(text, text, text, timestamptz, numeric, numeric, jsonb) from public, anon;
grant execute on function public.titan_import_activity_v2(text, text, text, timestamptz, numeric, numeric, jsonb) to authenticated;

create or replace function public.titan_import_activity_v1(p_source text, p_external_id text, p_sport text, p_started_at timestamptz, p_duration_minutes numeric, p_distance_km numeric default null)
returns jsonb language sql security definer set search_path = '' as $$
  select public.titan_import_activity_v2(p_source, p_external_id, p_sport, p_started_at, p_duration_minutes, p_distance_km, null);
$$;

create or replace function public.titan_import_batch_rows_v1(p_batch uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  b private.titan_import_batches%rowtype;
  v_item jsonb;
  v_row integer;
  v_started timestamptz;
  v_minutes numeric;
  v_km numeric;
  v_sport text;
  v_id text;
  v_extra jsonb;
  v_res jsonb;
  v_reason text;
  v_log uuid;
  v_processed integer := 0;
  v_replayed integer := 0;
  v_limited boolean := false;
  v_busy boolean := false;
  v_client_reasons constant text[] := array['unknown_sport', 'sport_ignored', 'invalid_date', 'missing_time', 'invalid_duration', 'invalid_distance',
    'recent', 'future', 'too_old', 'archived_in_export', 'duplicate_in_file', 'empty'];
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_batch is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'IMPORT_BATCH_INVALID' using errcode = '22023';
  end if;
  perform 1 from public.profiles p where p.id = v_uid and not coalesce(p.is_suspended, false);
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  -- One sender at a time per batch: a second device or a replayed call waits, then finds the rows already recorded.
  select * into b from private.titan_import_batches x where x.id = p_batch and x.user_id = v_uid for update;
  if not found then raise exception 'IMPORT_BATCH_UNKNOWN' using errcode = '22023'; end if;
  if b.status = 'withdrawn' then raise exception 'IMPORT_BATCH_WITHDRAWN' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'history_batch', 60);

  for v_item in select value from jsonb_array_elements(p_items) loop
    begin
      v_row := (v_item ->> 'row')::integer;
    exception when others then
      raise exception 'IMPORT_ROW_INVALID' using errcode = '22023';
    end;
    if v_row is null or v_row < 1 or v_row > b.total_rows + 1 then raise exception 'IMPORT_ROW_INVALID' using errcode = '22023'; end if;
    if exists (select 1 from private.titan_import_batch_rows r where r.batch_id = b.id and r.row_no = v_row) then
      v_replayed := v_replayed + 1;
      continue;
    end if;

    v_reason := null;
    v_id := null;
    v_res := null;
    if v_item ? 'skip' then
      v_reason := case when (v_item ->> 'skip') = any (v_client_reasons) then v_item ->> 'skip' else 'server_invalid' end;
    else
      v_id := v_item ->> 'id';
      v_sport := v_item ->> 'sport';
      begin
        v_started := (v_item ->> 'startedAt')::timestamptz;
        v_minutes := round((v_item ->> 'minutes')::numeric, 1);
        v_km := nullif(round(coalesce((v_item ->> 'km')::numeric, 0), 3), 0);
      exception when others then
        v_reason := 'server_invalid';
      end;
      if v_reason is null then
        v_reason := case
          when v_id is null or v_id !~ '^[A-Za-z0-9_.:-]{1,128}$' then 'server_invalid'
          when v_started is null then 'invalid_date'
          when v_started > now() + interval '10 minutes' then 'future'
          when v_started < timestamptz '1990-01-01' then 'too_old'
          when v_started > now() - interval '30 days' then 'recent'
          when v_minutes is null or v_minutes < 1 or v_minutes > 1440 then 'invalid_duration'
          when v_km is not null and (v_km <= 0 or v_km > 1000) then 'invalid_distance'
          when not exists (select 1 from public.sports s where s.id = v_sport and coalesce(s.is_active, true)) then 'unknown_sport'
        end;
      end if;
      if v_reason is null then
        v_extra := jsonb_strip_nulls(jsonb_build_object(
          'note', case when jsonb_typeof(v_item -> 'note') = 'string' then left(regexp_replace(v_item ->> 'note', '[\x01-\x08\x0b\x0c\x0e-\x1f]', '', 'g'), 500) end,
          'rpe', case when (v_item ->> 'rpe') ~ '^([1-9]|10)$' then (v_item ->> 'rpe')::integer end,
          'value', case when (v_item ->> 'value') ~ '^[0-9]+(\.[0-9]+)?$' then v_item ->> 'value' end,
          'unit', case when (v_item ->> 'unit') in ('kg', 'reps') then v_item ->> 'unit' end,
          'timezone', v_item -> 'timezone', 'zoneSource', v_item -> 'zoneSource', 'deviceZone', v_item -> 'deviceZone'));
        begin
          v_res := private.titan_import_core(v_uid, 'archive', v_id, v_sport, v_started, v_minutes, v_km, v_extra);
        exception
          when sqlstate '23514' then
            if sqlerrm = 'TRAINING_RATE_LIMIT' then v_limited := true; exit; end if;
            v_reason := 'server_invalid';
          when sqlstate '22023' then
            v_reason := 'server_invalid';
          when sqlstate '55P03' then
            -- A session of the journal is being modified elsewhere: stop here, the next call resumes from this row.
            v_busy := true; exit;
        end;
      end if;
    end if;

    if v_reason is not null then
      insert into private.titan_import_batch_rows(batch_id, row_no, outcome, reason, external_id)
        values (b.id, v_row, 'skipped', v_reason, case when v_id ~ '^[A-Za-z0-9_.:-]{1,128}$' and not (v_item ? 'skip') then v_id end);
    else
      v_log := nullif(v_res ->> 'log_id', '')::uuid;
      insert into private.titan_import_batch_rows(batch_id, row_no, outcome, external_id, log_id, log_revision, needs_review)
        values (b.id, v_row,
          case v_res ->> 'status' when 'imported' then 'added' when 'linked' then 'linked' else 'duplicate' end,
          v_id, v_log, (select l.revision from public.training_logs l where l.id = v_log),
          coalesce((v_res ->> 'needs_review')::boolean, false));
      if v_res ->> 'status' in ('imported', 'linked') then
        update private.titan_imported_activities i set batch_id = b.id, batch_row = v_row
         where i.user_id = v_uid and i.source = 'archive' and i.external_id = v_id and i.batch_id is null;
      end if;
    end if;
    v_processed := v_processed + 1;
  end loop;

  update private.titan_import_batches x set updated_at = now(),
         status = case when x.status = 'open' and (select count(*) from private.titan_import_batch_rows r where r.batch_id = x.id) >= x.total_rows then 'done' else x.status end,
         finished_at = case when x.finished_at is null and (select count(*) from private.titan_import_batch_rows r where r.batch_id = x.id) >= x.total_rows then now() else x.finished_at end
   where x.id = b.id returning * into b;
  return private.titan_import_batch_json(b) || jsonb_build_object('processed', v_processed, 'replayed', v_replayed, 'limited', v_limited, 'busy', v_busy);
end;
$$;

create or replace function public.titan_import_batch_v1(p_batch uuid, p_outcome text DEFAULT NULL::text, p_offset integer DEFAULT 0, p_limit integer DEFAULT 200)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  b private.titan_import_batches%rowtype;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into b from private.titan_import_batches x where x.id = p_batch and x.user_id = v_uid;
  if not found then raise exception 'IMPORT_BATCH_UNKNOWN' using errcode = '22023'; end if;
  return private.titan_import_batch_json(b) || jsonb_build_object('rows', coalesce((
    select jsonb_agg(jsonb_build_object('row', r.row_no, 'outcome', r.outcome, 'reason', r.reason, 'external_id', r.external_id,
             'log_id', r.log_id, 'needs_review', r.needs_review, 'withdrawn', r.withdrawn,
             'session', case when l.id is null then null else jsonb_build_object('date', l.date, 'sport', l.sport, 'val', l.val, 'unit', l.unit, 'timezone', l.details -> 'timezone',
               'archived', l.archived_at is not null, 'corrected', l.revision > coalesce(r.log_revision, l.revision)) end) order by r.row_no)
      from (select * from private.titan_import_batch_rows r0 where r0.batch_id = b.id and (p_outcome is null or r0.outcome = p_outcome)
             order by r0.row_no offset greatest(0, coalesce(p_offset, 0)) limit least(500, greatest(1, coalesce(p_limit, 200)))) r
      left join public.training_logs l on l.id = r.log_id and l.user_id = v_uid), '[]'::jsonb));
end;
$$;

create or replace function public.titan_import_history_v1(p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_started timestamptz;
  v_minutes numeric;
  v_km numeric;
  v_sport text;
  v_id text;
  v_res jsonb;
  v_imported integer := 0;
  v_linked integer := 0;
  v_duplicate integer := 0;
  v_skipped integer := 0;
  v_done integer := 0;
  v_limited boolean := false;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'IMPORT_BATCH_INVALID' using errcode = '22023';
  end if;
  perform 1 from public.profiles p where p.id = v_uid and not coalesce(p.is_suspended, false);
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  perform private.titan_rate_limit(v_uid, 'history_import', 30);

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_id := v_item ->> 'id';
    v_sport := v_item ->> 'sport';
    begin
      v_started := (v_item ->> 'startedAt')::timestamptz;
      v_minutes := round((v_item ->> 'minutes')::numeric, 1);
      v_km := nullif(round(coalesce((v_item ->> 'km')::numeric, 0), 2), 0);
    exception when others then
      v_skipped := v_skipped + 1; v_done := v_done + 1; continue;
    end;
    -- Only history, valid values and known sports; anything else is skipped, never guessed.
    if v_id is null or v_id !~ '^[A-Za-z0-9_.:-]{1,128}$' or v_started is null or v_started > now() - interval '30 days' or v_started < timestamptz '1990-01-01'
       or v_minutes is null or v_minutes < 1 or v_minutes > 1440 or (v_km is not null and (v_km <= 0 or v_km > 1000))
       or not exists (select 1 from public.sports s where s.id = v_sport and coalesce(s.is_active, true)) then
      v_skipped := v_skipped + 1; v_done := v_done + 1; continue;
    end if;
    begin
      v_res := private.titan_import_core(v_uid, 'archive', v_id, v_sport, v_started, v_minutes, v_km,
        jsonb_build_object('timezone', v_item -> 'timezone', 'zoneSource', v_item -> 'zoneSource', 'deviceZone', v_item -> 'deviceZone'));
    exception
      when sqlstate '23514' then
        if sqlerrm = 'TRAINING_RATE_LIMIT' then v_limited := true; exit; end if;
        v_skipped := v_skipped + 1; v_done := v_done + 1; continue;
      when sqlstate '55P03' then
        -- A session of the journal is being modified elsewhere: skip this one, the next import will catch it.
        v_skipped := v_skipped + 1; v_done := v_done + 1; continue;
    end;
    case v_res ->> 'status'
      when 'imported' then v_imported := v_imported + 1;
      when 'linked' then v_linked := v_linked + 1;
      else v_duplicate := v_duplicate + 1;
    end case;
    v_done := v_done + 1;
  end loop;

  return jsonb_build_object('imported', v_imported, 'linked', v_linked, 'duplicate', v_duplicate, 'skipped', v_skipped,
    'done', v_done, 'remaining', jsonb_array_length(p_items) - v_done, 'limited', v_limited);
end;
$$;

create or replace function public.titan_resolve_session_match_v1(p_source text, p_external_id text, p_decision text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  r private.titan_imported_activities%rowtype;
  v_log public.training_logs%rowtype;
  v_res record;
  v_new uuid;
  v_unit text;
  v_val numeric;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('same', 'distinct') then raise exception 'DECISION_INVALID' using errcode = '22023'; end if;
  if p_source is null or p_external_id is null then raise exception 'MATCH_UNKNOWN' using errcode = '22023'; end if;
  -- The session writer's lock (as an import), then the import's own lock: a concurrent replay of this import waits for the decision.
  perform 1 from public.profiles p where p.id = v_uid and not coalesce(p.is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_source || ':' || p_external_id, 0));
  select * into r from private.titan_imported_activities i where i.user_id = v_uid and i.source = p_source and i.external_id = p_external_id for update;
  if not found then raise exception 'MATCH_UNKNOWN' using errcode = '22023'; end if;

  if p_decision = 'distinct' then
    if r.status = 'imported' then
      -- Already a session of its own (imported alone, or split earlier): record the decision only.
      update private.titan_imported_activities i set decision = 'distinct', decided_at = coalesce(i.decided_at, now()), needs_review = false
       where i.user_id = v_uid and i.source = p_source and i.external_id = p_external_id returning * into r;
      return private.titan_session_match_row(r);
    end if;
    perform private.titan_rate_limit(v_uid, 'session_match', 30);
    if r.split_log_id is not null then
      select * into v_log from public.training_logs l where l.id = r.split_log_id and l.user_id = v_uid;
    end if;
    if r.split_log_id is not null and found then
      -- Split again: the session the first split created comes back (restoring grants no reward, as in the journal).
      if v_log.archived_at is not null then
        perform private.titan_update_training_session(v_log.id, v_log.revision, jsonb_build_object('archived', false));
      end if;
      v_new := v_log.id;
    else
      if r.started_at is null or r.duration_minutes is null or r.sport is null then raise exception 'MATCH_SOURCE_UNKNOWN' using errcode = '22023'; end if;
      -- The import's own session, created exactly as titan_import_core would have created it (same id, same reward rules).
      select s.unit into v_unit from public.sports s where s.id = r.sport;
      if r.distance_km is null then v_unit := 'min'; v_val := r.duration_minutes;
      elsif v_unit = 'm' then v_val := round(r.distance_km * 1000);
      else v_unit := 'km'; v_val := r.distance_km; end if;
      select * into v_res from public.titan_submit_training_session(r.sport, (select s.category from public.sports s where s.id = r.sport), v_val, v_unit,
        jsonb_build_object('duration', r.duration_minutes, 'client_event_id', md5(v_uid::text || ':' || p_source || ':' || p_external_id)::uuid::text,
          'match', jsonb_build_object('distinct_from', jsonb_build_array(r.linked_log_id)))
          -- F27: what its own file said; for a link made before, the clock of the session it was joined to, at the same moment.
          || coalesce(r.zone, private.titan_import_zone(v_uid, (select l.details from public.training_logs l where l.id = r.linked_log_id))),
        r.started_at);
      v_new := v_res.log_id::uuid;
    end if;
    update private.titan_imported_activities i
       set status = 'imported', linked_log_id = coalesce(i.linked_log_id, i.log_id), log_id = v_new, split_log_id = v_new,
           decision = 'distinct', decided_at = now(), needs_review = false,
           events = private.titan_session_match_trim(i.events) || private.titan_session_match_event('split', 'user', v_new, coalesce(i.linked_log_id, i.log_id))
     where i.user_id = v_uid and i.source = p_source and i.external_id = p_external_id returning * into r;
    return private.titan_session_match_row(r);
  end if;

  -- p_decision = 'same'
  if r.status = 'linked' then
    if r.decision is distinct from 'same' then
      update private.titan_imported_activities i set decision = 'same', decided_at = now(), needs_review = false,
             events = private.titan_session_match_trim(i.events) || private.titan_session_match_event('confirmed', 'user', i.log_id, null)
       where i.user_id = v_uid and i.source = p_source and i.external_id = p_external_id returning * into r;
    end if;
    return private.titan_session_match_row(r);
  end if;
  if r.linked_log_id is null then raise exception 'MATCH_NOTHING_TO_JOIN' using errcode = '22023'; end if;
  select * into v_log from public.training_logs l where l.id = r.linked_log_id and l.user_id = v_uid;
  if not found or v_log.archived_at is not null then raise exception 'MATCH_SESSION_GONE' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'session_match', 30);
  -- Rejoin: the split session leaves the journal (archived: its reward stays, none is granted), the import joins the athlete's session.
  select * into v_log from public.training_logs l where l.id = r.log_id and l.user_id = v_uid for update;
  if found and v_log.archived_at is null then
    perform private.titan_update_training_session(v_log.id, v_log.revision, jsonb_build_object('archived', true));
  end if;
  update private.titan_imported_activities i
     set status = 'linked', log_id = i.linked_log_id, split_log_id = coalesce(i.split_log_id, i.log_id), decision = 'same', decided_at = now(), needs_review = false,
         events = private.titan_session_match_trim(i.events) || private.titan_session_match_event('rejoined', 'user', i.linked_log_id, i.log_id)
   where i.user_id = v_uid and i.source = p_source and i.external_id = p_external_id returning * into r;
  return private.titan_session_match_row(r);
end;
$$;

create or replace function private.titan_garmin_ingest_core(p_garmin_user text, p_activity jsonb)
returns jsonb
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $$
declare
  v_uid uuid;
  v_id text;
  v_sport text;
  v_start numeric;
  v_seconds numeric;
  v_meters numeric;
  v_started timestamptz;
  v_minutes numeric;
  v_km numeric;
  v_offset numeric;
  v_home text;
  v_zone text;
  v_result jsonb;
begin
  if p_garmin_user is null or p_garmin_user !~ '^[A-Za-z0-9_-]{1,128}$' or jsonb_typeof(p_activity) is distinct from 'object' then
    return jsonb_build_object('status', 'ignored', 'reason', 'invalid_payload');
  end if;
  select g.user_id into v_uid from private.titan_garmin_links g
   where g.garmin_user_id = p_garmin_user and g.revoked_at is null
     and exists (select 1 from private.titan_source_consents c where c.user_id = g.user_id and c.source = 'garmin' and c.revoked_at is null);
  if v_uid is null then return jsonb_build_object('status', 'ignored', 'reason', 'not_linked'); end if;
  -- Serialize this account's overlap check with other imports and session writes.
  perform 1 from public.profiles p where p.id = v_uid and not coalesce(p.is_suspended, false) for update;
  if not found then return jsonb_build_object('status', 'ignored', 'reason', 'account_unavailable'); end if;

  -- Withdrawal locks consent before changing the link. Recheck both after taking the same locks.
  perform 1 from private.titan_source_consents c
   where c.user_id = v_uid and c.source = 'garmin' and c.revoked_at is null for share;
  if not found then return jsonb_build_object('status', 'ignored', 'reason', 'not_linked'); end if;
  perform 1 from private.titan_garmin_links g
   where g.user_id = v_uid and g.garmin_user_id = p_garmin_user and g.revoked_at is null for update;
  if not found then return jsonb_build_object('status', 'ignored', 'reason', 'not_linked'); end if;

  v_id := p_activity ->> 'summaryId';
  if v_id is null or v_id !~ '^[A-Za-z0-9_.-]{1,100}$' then return jsonb_build_object('status', 'ignored', 'reason', 'invalid_id'); end if;
  v_sport := private.titan_garmin_sport(p_activity ->> 'activityType');
  if v_sport is null then return jsonb_build_object('status', 'ignored', 'reason', 'unmapped_type'); end if;
  if not exists (select 1 from public.sports s where s.id = v_sport and coalesce(s.is_active, true)) then
    return jsonb_build_object('status', 'ignored', 'reason', 'unknown_sport');
  end if;
  begin
    v_start := (p_activity ->> 'startTimeInSeconds')::numeric;
    v_seconds := (p_activity ->> 'durationInSeconds')::numeric;
    v_meters := coalesce(nullif(p_activity ->> 'distanceInMeters', '')::numeric, 0);
  exception when others then
    return jsonb_build_object('status', 'ignored', 'reason', 'invalid_payload');
  end;
  if v_start is null or v_seconds is null or v_start < 631152000 or v_start > extract(epoch from now()) + 600 then
    return jsonb_build_object('status', 'ignored', 'reason', 'invalid_date');
  end if;
  if v_seconds < 60 then return jsonb_build_object('status', 'ignored', 'reason', 'too_short'); end if;
  if v_seconds > 86400 or v_meters < 0 or v_meters > 1000000 then return jsonb_build_object('status', 'ignored', 'reason', 'out_of_range'); end if;
  v_started := to_timestamp(v_start);
  v_minutes := round(v_seconds / 60.0, 2);
  v_km := case when v_meters > 0 then round(v_meters / 1000.0, 3) else null end;

  -- F27: Garmin says what the clock of the watch showed. An offset that cannot be read loses nothing: the athlete's own clock is used.
  begin
    v_offset := (p_activity ->> 'startTimeOffsetInSeconds')::numeric / 60;
  exception when others then
    v_offset := null;
  end;
  v_home := private.titan_user_zone(v_uid);
  v_zone := private.titan_offset_zone(v_offset, v_started, v_home);

  perform private.titan_rate_limit(v_uid, 'garmin_ingest', 600);
  v_result := private.titan_import_core(v_uid, 'garmin', 'g-' || v_id, v_sport, v_started, v_minutes, v_km,
    jsonb_build_object('timezone', v_zone, 'zoneSource', 'file', 'deviceZone', v_home));
  update private.titan_garmin_links set last_event_at = now() where user_id = v_uid;
  return v_result;
end;
$$;
