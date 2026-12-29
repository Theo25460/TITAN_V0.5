-- F21, « Le Carnet scellé »: give back the sessions of a carnet. PREPARED, NOT APPLIED: owner's approval required.
--
-- A carnet (js/core/carnet-scelle.js) holds the sessions of a person with their exercises, measures and notes. Today an import brings a session back
-- without its details, refuses the last thirty days and stops at 300 sessions a day. Three new functions bring the missing ones back whole:
--   titan_carnet_mark_v1   the mark of an account: a random number, read by its owner only, written in the seal. It says « this carnet came from this
--                          account » and nothing else: it is not computed from the account, so nobody can try the numbers of people they know. It is
--                          deleted with the account: a carnet of an erased account belongs to no account any more;
--   titan_carnet_open_v1   opens the batch of one file (the rules of titan_import_batch_open_v1, the format « titan_carnet »); a finished one opens again;
--   titan_carnet_rows_v1   up to 100 sessions at a time. The same file sent again, a call cut half way, two devices at once: nothing is created twice.
-- What this file guarantees, whatever a client sends:
--   nothing is earned   xp 0, no credit, historical = true, serverReward = false. Every count that gives something leaves a historical session out
--                       (private.titan_counted_sessions, titan_achievement_sessions, titan_adventure_evidence…). public.titan_submit_training_session, the
--                       only function that grants anything, is never called here, even for a session of this week;
--   nothing is doubled  the file's own identifier, then the session it came from (client_event_id), then the overlap rule of every import (V15);
--   the last 30 days    only with the mark of this very account. Otherwise these sessions wait, as with any other import;
--   nothing is trusted  the details are rebuilt key by key; a track, a coordinate or a friend has no key here.
-- Three reads that other people see left the historical sessions in: the days a friend is shown (titan_social_overview), « has moved this week »
-- (titan_week_moved) and the week of a guild (titan_get_my_guild). They leave them out from now on, with the line of private.titan_counted_sessions. For
-- somebody who imported nothing, their answer is the same.
-- The seal is not checked here: PostgreSQL has no Ed25519. The applications check it before sending, and it gives nothing: a forged carnet brings sessions
-- worth 0 XP into the forger's own journal, less than what typing them by hand brings.
-- Limits: 5 000 sessions and 40 MB a day for one account, 1 MB a call. The daily limit of the other imports (300) neither counts them nor changes.
-- Flag: screens.carnet, closed. The applications work with and without this file: without it they import a carnet as they do any older export.
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here. Needs 20270105310100 (F27, the zone of an imported session) and 20261226000100
-- (F37): titan_get_my_guild is written again here from the body it leaves, with what a block hides (private.titan_my_blocks).
-- Rollback: tools/db/rollback/v2-39.sql.

do $$ begin
  if to_regprocedure('private.titan_my_blocks()') is null then raise exception 'EARLIER_PACKAGE_MISSING: apply release-v2-09c first'; end if;
end $$;

alter table private.titan_import_batches drop constraint if exists titan_import_batches_format_check;
alter table private.titan_import_batches add constraint titan_import_batches_format_check
  check (format in ('titan_csv', 'titan_json', 'csv_profile', 'strava_csv', 'titan_carnet'));

-- One line per account: its mark, and what it brought back since its day began. No session, no date of a session.
create table if not exists private.titan_carnet_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mark text not null unique default encode(extensions.gen_random_bytes(16), 'hex') check (mark ~ '^[0-9a-f]{32}$'),
  since timestamptz not null default now(),
  sessions integer not null default 0 check (sessions >= 0),
  bytes bigint not null default 0 check (bytes >= 0)
);
alter table private.titan_carnet_accounts enable row level security;
revoke all on private.titan_carnet_accounts from public, anon, authenticated;
comment on table private.titan_carnet_accounts is 'F21: the random mark written in the seal of a person''s carnets, and how many sessions they brought back today. Deleted with the account.';

-- The details of a session, rebuilt from what a file says. Unknown keys and wrong types are left out, never the whole session.
create or replace function private.titan_restore_details(p jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  o jsonb := '{}'::jsonb;
  k text;
  x jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' then return o; end if;
  foreach k in array array['val1', 'val2', 'elevation', 'load', 'schemaVersion'] loop
    if jsonb_typeof(p -> k) = 'number' then o := o || jsonb_build_object(k, p -> k); end if;
  end loop;
  foreach k in array array['unitOverride', 'gpxFingerprint', 'summary'] loop
    if jsonb_typeof(p -> k) = 'string' and length(p ->> k) between 1 and 200 then o := o || jsonb_build_object(k, p -> k); end if;
  end loop;
  if (p #>> '{bio,rpe}') ~ '^([1-9]|10)$' then o := o || jsonb_build_object('bio', jsonb_build_object('rpe', (p #>> '{bio,rpe}')::integer)); end if;
  if p -> 'hasGpx' = 'true'::jsonb then o := o || '{"hasGpx": true}'::jsonb; end if;
  -- The measures of the sport: simple values only.
  if jsonb_typeof(p -> 'extras') = 'object' then
    select jsonb_object_agg(e.key, e.value) into x from (
      select e.key, e.value from jsonb_each(p -> 'extras') e
       where e.key ~ '^[A-Za-z][A-Za-z0-9_]{0,59}$' and (jsonb_typeof(e.value) in ('number', 'boolean') or (jsonb_typeof(e.value) = 'string' and length(e.value #>> '{}') between 1 and 200))
       order by e.key limit 80) e;
    if x is not null then o := o || jsonb_build_object('extras', x); end if;
  end if;
  if jsonb_typeof(p -> 'exercises') = 'array' and jsonb_array_length(p -> 'exercises') between 1 and 30
     and not exists (select 1 from jsonb_array_elements(p -> 'exercises') e where jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'name') is distinct from 'string') then
    o := o || jsonb_build_object('exercises', p -> 'exercises');
  end if;
  if p ? 'structure' and private.titan_structure_ok(p -> 'structure') then o := o || jsonb_build_object('structure', p -> 'structure'); end if;
  if jsonb_typeof(p -> 'tags') = 'array' and jsonb_array_length(p -> 'tags') between 1 and 20
     and not exists (select 1 from jsonb_array_elements(p -> 'tags') e where jsonb_typeof(e) <> 'string') then o := o || jsonb_build_object('tags', p -> 'tags'); end if;
  foreach k in array array['gpxStats', 'gps', 'trim'] loop
    if jsonb_typeof(p -> k) = 'object' then o := o || jsonb_build_object(k, p -> k); end if;
  end loop;
  return o;
end;
$$;

-- One session of a carnet. Answers like private.titan_import_core: imported, linked or duplicate, and « archived » when the person put it away here.
-- The caller holds the profile row, as public.titan_submit_training_session does: no session of this account moves in the meantime.
create or replace function private.titan_restore_session(p_uid uuid, p_external_id text, p_sport text, p_started_at timestamptz, p_minutes numeric, p_km numeric, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_event uuid := md5(p_uid::text || ':archive:' || p_external_id)::uuid;
  v_prev private.titan_imported_activities%rowtype;
  v_here record;
  v_res jsonb;
  v_details jsonb;
  v_zone jsonb;
  v_val numeric;
  v_unit text;
  v_effort jsonb;
  v_log uuid;
  v_long numeric := coalesce(p_minutes, 30); -- a session without a duration: the thirty minutes of the V15 rule, to recognise it only
begin
  perform pg_advisory_xact_lock(hashtextextended(p_uid::text || ':archive:' || p_external_id, 0));
  select * into v_prev from private.titan_imported_activities i where i.user_id = p_uid and i.source = 'archive' and i.external_id = p_external_id;
  if found then
    return jsonb_build_object('status', case when exists (select 1 from public.training_logs l where l.id = v_prev.log_id and l.user_id = p_uid and l.archived_at is not null) then 'archived' else 'duplicate' end,
      'log_id', v_prev.log_id);
  end if;
  -- The very session this one was written from.
  if (p_item ->> 'ref') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    select l.id, l.archived_at into v_here from public.training_logs l where l.user_id = p_uid and l.client_event_id = (p_item ->> 'ref')::uuid;
    if found then return jsonb_build_object('status', case when v_here.archived_at is null then 'duplicate' else 'archived' end, 'log_id', v_here.id); end if;
  end if;
  -- The same effort, received another way (a watch, an older import): the rule and the trace of every import.
  select l.id into v_here from public.training_logs l
     where l.user_id = p_uid and l.archived_at is null
       and private.titan_sport_dedupe_group(l.sport) = private.titan_sport_dedupe_group(p_sport)
       and l.date < p_started_at + v_long * interval '1 minute' + interval '24 hours' and l.date > p_started_at - interval '24 hours'
       and private.titan_session_shared_minutes(l, p_started_at, v_long)
           >= 0.5 * least(v_long, coalesce(public.titan_numeric_from_json(l.details, 'duration'), case when l.unit = 'min' then l.val end, 30))
     order by l.date, l.id limit 1;
  if found then
    -- Of the last thirty days: it is here, and that is all. A link can be split by the person, and what is split of this month is a new session, that earns.
    if p_started_at >= now() - interval '30 days' then return jsonb_build_object('status', 'duplicate', 'log_id', v_here.id); end if;
    v_res := private.titan_import_core(p_uid, 'archive', p_external_id, p_sport, p_started_at, v_long, p_km, '{}'::jsonb);
    -- That function creates a session when there is nothing to join, and a recent one would earn. Never from here: this row waits for the next call.
    if v_res ->> 'status' not in ('linked', 'duplicate') then raise exception 'SESSION_MOVED' using errcode = '55P03'; end if;
    return v_res;
  end if;

  v_val := (p_item ->> 'value')::numeric;
  v_unit := lower(p_item ->> 'unit');
  if v_val is null or v_val <= 0 or v_val > 300000 or v_unit is null or v_unit !~ '^[[:alnum:]°/% ._-]{1,24}$' or (v_unit = 'min' and v_val > 1440) then
    raise exception 'RESTORE_VALUE_INVALID' using errcode = '22023';
  end if;
  v_zone := private.titan_import_zone(p_uid, p_item);
  v_details := private.titan_restore_details(p_item -> 'details') || v_zone
    || jsonb_strip_nulls(jsonb_build_object('duration', p_minutes, 'performedAt', p_started_at, 'client_event_id', v_event::text))
    || case when jsonb_typeof(p_item -> 'note') = 'string' and trim(p_item ->> 'note') <> ''
         then jsonb_build_object('note', left(regexp_replace(p_item ->> 'note', '[\x01-\x08\x0b\x0c\x0e-\x1f]', '', 'g'), 2000)) else '{}'::jsonb end;
  if coalesce(public.titan_numeric_from_json(v_details, 'val2'), 0) > 1440 then v_details := v_details - 'val2'; end if;
  v_effort := private.titan_session_effort(p_sport, v_unit, v_val, v_details);
  -- Last word to the server: nothing a file says can replace these.
  v_details := v_details || jsonb_build_object('historical', true, 'restored', true, 'serverReward', false, 'rewardEligible', false, 'serverVersion', 'carnet-v1',
    'balanceProfile', v_effort ->> 'profile', 'effort', v_effort, 'requestedXp', 0, 'requestedCredits', 0, 'credits', 0);
  insert into public.training_logs(client_event_id, user_id, sport, category, val, unit, xp, date, details)
    values (v_event, p_uid, p_sport, (select s.category from public.sports s where s.id = p_sport), v_val, v_unit, 0, p_started_at, v_details)
    returning id into v_log;
  insert into private.titan_imported_activities(user_id, source, external_id, log_id, status, sport, started_at, duration_minutes, distance_km, zone)
    values (p_uid, 'archive', p_external_id, v_log, 'imported', p_sport, p_started_at, p_minutes, p_km, v_zone);
  return jsonb_build_object('status', 'imported', 'log_id', v_log);
end;
$$;

create or replace function public.titan_carnet_mark_v1()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_mark text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.carnet') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  select a.mark into v_mark from private.titan_carnet_accounts a where a.user_id = v_uid;
  if v_mark is null then
    insert into private.titan_carnet_accounts(user_id) values (v_uid) on conflict (user_id) do nothing;
    select a.mark into v_mark from private.titan_carnet_accounts a where a.user_id = v_uid;
  end if;
  return v_mark;
end;
$$;

create or replace function public.titan_carnet_open_v1(p_file_hash text, p_total integer, p_file_name text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.carnet') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  -- A carnet opens again: what waited for its thirty days, or what is missing since. Its finished pass gives up the mark of the file and stays in the
  -- list of imports; one that was cut goes on where it stopped.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':import_batch:' || p_file_hash, 0));
  update private.titan_import_batches b set file_hash = left(md5(b.id::text), 16) where b.user_id = v_uid and b.file_hash = p_file_hash and b.status = 'done';
  -- Same rules, same locks, same limits as any other file: the batch is then a carnet's.
  v := public.titan_import_batch_open_v1('titan_json', p_file_hash, p_total, p_file_name);
  update private.titan_import_batches b set format = 'titan_carnet' where b.id = (v ->> 'id')::uuid and b.user_id = v_uid and b.format = 'titan_json';
  return v || jsonb_build_object('format', (select b.format from private.titan_import_batches b where b.id = (v ->> 'id')::uuid and b.user_id = v_uid));
end;
$$;

-- p_mark: the mark read in a carnet whose seal is intact. It opens the last thirty days, for the account it belongs to.
create or replace function public.titan_carnet_rows_v1(p_batch uuid, p_items jsonb, p_mark text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  b private.titan_import_batches%rowtype;
  g private.titan_carnet_accounts%rowtype;
  v_item jsonb;
  v_row integer;
  v_id text;
  v_sport text;
  v_started timestamptz;
  v_minutes numeric;
  v_km numeric;
  v_weight integer;
  v_res jsonb;
  v_reason text;
  v_log uuid;
  v_done integer;
  v_processed integer := 0;
  v_replayed integer := 0;
  v_limited boolean := false;
  v_busy boolean := false;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.carnet') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_batch is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 or octet_length(p_items::text) > 1048576 then
    raise exception 'IMPORT_BATCH_INVALID' using errcode = '22023';
  end if;
  -- The person's row first, as every function that writes a session: a session typed meanwhile waits for these few, and none is counted twice.
  perform 1 from public.profiles p where p.id = v_uid and not coalesce(p.is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  select * into b from private.titan_import_batches x where x.id = p_batch and x.user_id = v_uid for update;
  if not found or b.format <> 'titan_carnet' then raise exception 'IMPORT_BATCH_UNKNOWN' using errcode = '22023'; end if;
  if b.status = 'withdrawn' then raise exception 'IMPORT_BATCH_WITHDRAWN' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'history_restore', 400);
  insert into private.titan_carnet_accounts(user_id) values (v_uid)
    on conflict (user_id) do update set since = case when titan_carnet_accounts.since < now() - interval '24 hours' then now() else titan_carnet_accounts.since end,
      sessions = case when titan_carnet_accounts.since < now() - interval '24 hours' then 0 else titan_carnet_accounts.sessions end,
      bytes = case when titan_carnet_accounts.since < now() - interval '24 hours' then 0 else titan_carnet_accounts.bytes end
    returning * into g;

  for v_item in select value from jsonb_array_elements(p_items) loop
    begin
      v_row := (v_item ->> 'row')::integer;
    exception when others then
      raise exception 'IMPORT_ROW_INVALID' using errcode = '22023';
    end;
    if v_row is null or v_row < 1 or v_row > b.total_rows + 1 then raise exception 'IMPORT_ROW_INVALID' using errcode = '22023'; end if;
    if exists (select 1 from private.titan_import_batch_rows r where r.batch_id = b.id and r.row_no = v_row) then v_replayed := v_replayed + 1; continue; end if;

    v_reason := null; v_id := null; v_res := null;
    if v_item ? 'skip' then
      v_reason := case when v_item ->> 'skip' = any (array['unknown_sport', 'sport_ignored', 'invalid_date', 'missing_time', 'invalid_duration', 'invalid_distance',
        'recent', 'future', 'too_old', 'archived_in_export', 'duplicate_in_file', 'empty']) then v_item ->> 'skip' else 'server_invalid' end;
      -- One that would wait but is in this person's journal already: it is here, or put away.
      if v_reason = 'recent' and (v_item ->> 'ref') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
        select jsonb_build_object('status', case when l.archived_at is null then 'duplicate' else 'archived' end, 'log_id', l.id) into v_res
          from public.training_logs l where l.user_id = v_uid and l.client_event_id = (v_item ->> 'ref')::uuid;
        if v_res is not null then v_reason := null; end if;
      end if;
    else
      v_id := v_item ->> 'id'; v_sport := v_item ->> 'sport'; v_weight := octet_length((v_item -> 'details')::text);
      begin
        v_started := (v_item ->> 'startedAt')::timestamptz;
        v_minutes := round((v_item ->> 'minutes')::numeric, 1);
        v_km := nullif(round(coalesce((v_item ->> 'km')::numeric, 0), 3), 0);
      exception when others then
        v_reason := 'server_invalid';
      end;
      v_reason := coalesce(v_reason, case
        when v_id is null or v_id !~ '^[A-Za-z0-9_.:-]{1,128}$' then 'server_invalid'
        when v_started is null then 'invalid_date'
        when v_started > now() + interval '10 minutes' then 'future'
        when v_started > now() - interval '30 days' and p_mark is distinct from g.mark then 'recent'
        when v_started < timestamptz '1990-01-01' then 'too_old'
        when v_minutes < 1 or v_minutes > 1440 then 'invalid_duration'
        when v_km is not null and (v_km <= 0 or v_km > 1000) then 'invalid_distance'
        when not exists (select 1 from public.sports s where s.id = v_sport and coalesce(s.is_active, true)) then 'unknown_sport' end);
      if v_reason is null then
        if g.sessions >= 5000 or g.bytes + coalesce(v_weight, 0) > 41943040 then v_limited := true; exit; end if;
        begin
          -- Seen only by the two guards of training_logs, and only inside this block: the day's limit is the one above.
          perform set_config('titan.restore', 'on', true);
          v_res := private.titan_restore_session(v_uid, v_id, v_sport, v_started, v_minutes, v_km, v_item);
          perform set_config('titan.restore', '', true);
        exception
          when sqlstate '55P03' then v_busy := true; exit;
          when data_exception or check_violation then v_reason := 'server_invalid';
        end;
      end if;
    end if;

    if v_res ->> 'status' = 'archived' then v_reason := 'server_archived'; end if;
    v_log := nullif(v_res ->> 'log_id', '')::uuid;
    insert into private.titan_import_batch_rows(batch_id, row_no, outcome, reason, external_id, log_id, log_revision, needs_review)
      values (b.id, v_row, case when v_reason is not null then 'skipped' when v_res ->> 'status' = 'imported' then 'added' when v_res ->> 'status' = 'linked' then 'linked' else 'duplicate' end,
        v_reason, case when v_id ~ '^[A-Za-z0-9_.:-]{1,128}$' then v_id end, case when v_reason is null then v_log end,
        case when v_reason is null then (select l.revision from public.training_logs l where l.id = v_log) end, coalesce((v_res ->> 'needs_review')::boolean, false));
    if v_res ->> 'status' in ('imported', 'linked') then
      update private.titan_imported_activities i set batch_id = b.id, batch_row = v_row where i.user_id = v_uid and i.source = 'archive' and i.external_id = v_id and i.batch_id is null;
      if v_res ->> 'status' = 'imported' then g.sessions := g.sessions + 1; g.bytes := g.bytes + coalesce(v_weight, 0); end if;
    end if;
    v_processed := v_processed + 1;
  end loop;

  update private.titan_carnet_accounts x set sessions = g.sessions, bytes = g.bytes where x.user_id = v_uid;
  select count(*) into v_done from private.titan_import_batch_rows r where r.batch_id = b.id;
  update private.titan_import_batches x set updated_at = now(), status = case when x.status = 'open' and v_done >= x.total_rows then 'done' else x.status end,
         finished_at = case when x.finished_at is null and v_done >= x.total_rows then now() else x.finished_at end
   where x.id = b.id returning * into b;
  return private.titan_import_batch_json(b) || jsonb_build_object('processed', v_processed, 'replayed', v_replayed, 'limited', v_limited, 'busy', v_busy);
end;
$$;

revoke all on function private.titan_restore_details(jsonb), private.titan_restore_session(uuid, text, text, timestamptz, numeric, numeric, jsonb),
  public.titan_carnet_mark_v1(), public.titan_carnet_open_v1(text, integer, text), public.titan_carnet_rows_v1(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.titan_carnet_mark_v1(), public.titan_carnet_open_v1(text, integer, text), public.titan_carnet_rows_v1(uuid, jsonb, text) to authenticated;

-- The two guards of a new session: the code in force, and the sessions of a carnet have their own limit.
CREATE OR REPLACE FUNCTION public.titan_guard_training_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_payload jsonb;
  v_duration_min numeric;
  v_distance_km numeric;
  v_elevation_m numeric;
  v_gpx_points integer;
  v_hour_count integer;
  v_day_count integer;
  v_history_day_count integer;
  v_details_bytes integer;
  v_historical boolean;
begin
  -- Administrator-confirmed review (public.titan_session_exclusion_v1): the function sets a transaction-local marker,
  -- the caller must be an administrator, and ONLY the review columns may differ from the stored row. Any other change,
  -- or any other caller, falls through to the checks below unchanged.
  if TG_OP = 'UPDATE'
     and coalesce(current_setting('titan.admin_session_review', true), '') = 'on'
     and private.titan_is_admin(auth.uid())
     and (new.user_id, new.sport, new.category, new.unit, new.val, new.xp, new.date, new.details, new.archived_at, new.client_event_id, new.revision)
         is not distinct from
         (old.user_id, old.sport, old.category, old.unit, old.val, old.xp, old.date, old.details, old.archived_at, old.client_event_id, old.revision)
  then
    return new;
  end if;
  if auth.uid() is not null and new.user_id <> auth.uid() then
    raise exception 'TRAINING_USER_MISMATCH' using errcode = '42501';
  end if;

  new.sport := left(coalesce(new.sport, 'unknown'), 80);
  new.category := left(coalesce(new.category, 'training'), 80);
  new.unit := left(coalesce(new.unit, ''), 24);
  new.details := coalesce(new.details, '{}'::jsonb);
  new.date := coalesce(new.date, now());
  new.xp := coalesce(new.xp, 0);
  new.val := coalesce(new.val, 0);
  v_historical := coalesce(new.details ->> 'historical', 'false') = 'true' and new.xp = 0;

  v_payload := jsonb_build_object('operation', TG_OP, 'sport', new.sport, 'category', new.category, 'unit', new.unit,
    'val', new.val, 'xp', new.xp, 'date', new.date, 'details', new.details);

  v_details_bytes := octet_length(new.details::text);
  v_duration_min := coalesce(nullif(public.titan_jsonb_numeric(new.details, 'val2'), 0),
                             nullif(public.titan_jsonb_numeric(new.details, 'duration'), 0));
  v_distance_km := case when new.unit = 'km' then new.val else public.titan_jsonb_numeric(new.details, 'distance') end;
  v_elevation_m := coalesce(public.titan_jsonb_numeric(new.details, 'elevation'), 0);
  v_gpx_points := case when jsonb_typeof(new.details -> 'gpxPath') = 'array' then jsonb_array_length(new.details -> 'gpxPath') else 0 end;

  if new.val <= 0 or new.val > 300000 then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_VALUE_OUT_OF_RANGE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if new.xp < 0 or new.xp > 25000 then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'critical', 'TRAINING_XP_OUT_OF_RANGE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if new.date > now() + interval '10 minutes' then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_DATE_IN_FUTURE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if v_details_bytes > 50000 then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_DETAILS_TOO_LARGE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if v_gpx_points > 1200 then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_GPX_TOO_LARGE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if v_duration_min is not null and (v_duration_min <= 0 or v_duration_min > 1440) then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_DURATION_OUT_OF_RANGE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  -- V11-11: ultra-distance is a real thing. A single session may now reach 1000 km, but beyond 300 km its duration must be declared,
  -- and an average speed no human-powered or ordinary sport session reaches (above 200 km/h over 5 minutes or more) is refused.
  if v_distance_km is not null and v_distance_km > 1000 then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_DISTANCE_OUT_OF_RANGE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if v_distance_km is not null and v_distance_km > 300 and v_duration_min is null then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_ULTRA_DURATION_REQUIRED', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if v_distance_km is not null and v_distance_km > 0 and v_duration_min is not null and v_duration_min >= 5
     and v_distance_km / (v_duration_min / 60.0) > 200 then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_SPEED_IMPLAUSIBLE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;
  if v_elevation_m > 12000 then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_ELEVATION_OUT_OF_RANGE', v_payload);
    raise exception 'TRAINING_REJECTED' using errcode = '23514';
  end if;

  if TG_OP = 'INSERT' then
    if v_historical and coalesce(current_setting('titan.restore', true), '') = 'on' then
      null; -- F21: a session of a carnet. public.titan_carnet_rows_v1 holds the limit of the day.
    elsif v_historical then
      select count(*) into v_history_day_count from public.training_logs
       where user_id = new.user_id and created_at >= now() - interval '24 hours'
         and coalesce(details ->> 'historical', 'false') = 'true'
         and coalesce(details ->> 'restored', 'false') <> 'true';
      if v_history_day_count >= 300 then
        perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'high', 'TRAINING_HISTORY_IMPORT_LIMIT', v_payload);
        raise exception 'TRAINING_RATE_LIMIT' using errcode = '23514';
      end if;
    else
      select count(*) into v_hour_count from public.training_logs
       where user_id = new.user_id and created_at >= now() - interval '1 hour'
         and coalesce(details ->> 'historical', 'false') <> 'true';
      select count(*) into v_day_count from public.training_logs
       where user_id = new.user_id and created_at >= now() - interval '24 hours'
         and coalesce(details ->> 'historical', 'false') <> 'true';
      if v_hour_count >= 12 or v_day_count >= 40 then
        perform public.titan_log_suspicious_action(new.user_id, 'training_log.rejected', 'critical', 'TRAINING_FREQUENCY_OUT_OF_RANGE',
          v_payload || jsonb_build_object('hourCount', v_hour_count, 'dayCount', v_day_count));
        raise exception 'TRAINING_RATE_LIMIT' using errcode = '23514';
      elsif v_hour_count >= 6 or v_day_count >= 20 then
        perform public.titan_log_suspicious_action(new.user_id, 'training_log.flagged', 'medium', 'TRAINING_FREQUENCY_HIGH',
          v_payload || jsonb_build_object('hourCount', v_hour_count, 'dayCount', v_day_count));
      end if;
    end if;
  end if;

  if new.xp > 10000 or (new.date < now() - interval '30 days' and not v_historical) then
    perform public.titan_log_suspicious_action(new.user_id, 'training_log.flagged', 'medium', 'TRAINING_REVIEW_RECOMMENDED', v_payload);
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.titan_limit_training_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  u uuid := auth.uid();
  a text;
  stamps timestamptz[];
  at_time timestamptz;
  hour_count integer;
  day_count integer;
  hour_limit integer;
  day_limit integer;
begin
  if auth.role() is distinct from 'authenticated' or u is null or u <> new.user_id then return null; end if;
  if tg_op = 'UPDATE' and coalesce(current_setting('titan.bulk_archive', true), '') = 'imported'
     and old.archived_at is null and new.archived_at is not null then return null; end if;
  -- F21: a session of a carnet, worth nothing. public.titan_carnet_rows_v1 holds the limit of the day.
  if tg_op = 'INSERT' and coalesce(current_setting('titan.restore', true), '') = 'on'
     and coalesce(new.details ->> 'historical', 'false') = 'true' and new.xp = 0 then return null; end if;
  a := case when tg_op = 'UPDATE' then 'update'
    when coalesce(new.details ->> 'historical', 'false') = 'true' and new.xp = 0 then 'history'
    else 'create' end;
  hour_limit := case a when 'create' then 12 when 'update' then 120 else 300 end;
  day_limit := case a when 'create' then 40 when 'update' then 600 else 300 end;

  -- The conflict and row lock serialize even simultaneous first mutations. Each following
  -- query gets the current READ COMMITTED snapshot, so the final allowance is not shared.
  insert into private.titan_training_rate_state(user_id, action) values (u, a) on conflict do nothing;
  select times into stamps from private.titan_training_rate_state where user_id=u and action=a for update;
  at_time := clock_timestamp(); -- after waiting, never caller-supplied or transaction-start time
  select coalesce(array_agg(t order by t), '{}'::timestamptz[]), count(*)::integer,
    count(*) filter (where t > at_time - interval '1 hour')::integer
    into stamps, day_count, hour_count
    from unnest(stamps) t where t > at_time - interval '24 hours';
  if hour_count >= hour_limit or day_count >= day_limit then
    -- A table INSERT followed by RAISE EXCEPTION would disappear on rollback. LOG is outside
    -- transaction rollback. Only these structured fields are emitted, never the activity payload.
    raise log 'TITAN_TRAINING_RATE_LIMIT owner=% action=% hour=% day=%', u, a, hour_count, day_count;
    raise exception 'TRAINING_RATE_LIMIT' using errcode='23514', hint='Retry after the rolling quota window expires.';
  end if;
  update private.titan_training_rate_state set times=array_append(stamps, at_time), updated_at=at_time
    where user_id=u and action=a;
  -- One low-severity observation at a full budget, not a ban or an invalid-performance verdict.
  if hour_count + 1 = hour_limit or day_count + 1 = day_limit then
    perform public.titan_log_suspicious_action(u, 'training_mutation.budget', 'low', 'TRAINING_MUTATION_BUDGET_REACHED',
      jsonb_build_object('operation', a, 'hour_count', hour_count+1, 'day_count', day_count+1,
        'hour_limit', hour_limit, 'day_limit', day_limit));
  end if;
  return null;
end $function$;

-- What other people see of a week: a historical session is the past of its owner, not a day of this week. The code in force otherwise.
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
        'week_days', case when coalesce((p.privacy ->> 'showStats')::boolean, false) and not q.resting then (
          -- Their own week, on their own clock: the days their cadence shows.
          select count(*) from (
            select 1 from (select date_trunc('week', private.titan_user_today(p.id))::date as monday) w
            join public.training_logs l on l.user_id = p.id and l.archived_at is null and l.is_suspicious is not true
              and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
              and coalesce(l.details ->> 'historical', 'false') <> 'true'
              and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
            where private.titan_session_day(l.date, l.details) >= w.monday
            group by private.titan_session_day(l.date, l.details)
            having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details)))) d) end,
        'last_active', case when coalesce((p.privacy ->> 'socialPresence')::boolean, false) and not q.resting then (
          select private.titan_session_day(l.date, l.details) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and coalesce(l.details ->> 'historical', 'false') <> 'true' and l.date <= now() order by l.date desc limit 1) end
      ) order by p.username)
      from public.friendships f
      join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
      left join public.adventure_profiles ap on ap.user_id = p.id
      -- N8: someone in pause in their Cordée shows no count.
      cross join lateral (select private.titan_crew_resting(p.id) as resting) q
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
        from (select v_uid as id union all select f.id from private.titan_friend_ids(v_uid) f) a
        -- The last forty of each, through the index (user_id, created_at): nobody else's moment is read.
        cross join lateral (
          select * from public.titan_moments x
          where x.user_id = a.id and not x.hidden and x.created_at > now() - interval '30 days' and (x.visibility = 'friends' or a.id = v_uid)
          order by x.created_at desc limit 40) mo
        join public.profiles p on p.id = mo.user_id
        left join public.adventure_profiles ap on ap.user_id = p.id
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
                   'progress', case when mm.status = 'joined' and (mm.user_id = v_uid or not private.titan_crew_resting(mm.user_id)) then private.titan_challenge_progress(c.id, mm.user_id) end)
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

CREATE OR REPLACE FUNCTION private.titan_week_moved(p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.profiles p where p.id = p_user and coalesce((p.privacy ->> 'showStats')::boolean, false) and not coalesce(p.is_suspended, false))
    and not private.titan_crew_resting(p_user)
    and exists (
      select 1 from (select private.titan_week_monday(p_user) as monday) w
        join public.training_logs l on l.user_id = p_user and l.archived_at is null and l.is_suspicious is not true
          and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
          and coalesce(l.details ->> 'historical', 'false') <> 'true'
          and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
       where private.titan_session_day(l.date, l.details) >= w.monday
       group by private.titan_session_day(l.date, l.details)
      having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details))));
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
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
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
  and coalesce(tl.details ->> 'historical', 'false') <> 'true'
  and tl.date >= (v_monday::timestamp at time zone 'UTC') - interval '1 day' and private.titan_session_day(tl.date, tl.details) >= v_monday;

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
