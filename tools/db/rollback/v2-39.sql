-- Undoes the package release-v2-39 (mission F21; migration 20270105330100). NEVER without the written approval of the owner, like a migration.
-- Before: close the flag screens.carnet. The applications then import a carnet as they do any older export: without its exercises, without the last thirty days.
-- Lost: nothing. A file of the carnet kind is written down as an older TITAN export (titan_import_batches.format): its report and its withdrawal still work.
--   Applied again, the package calls it a carnet the next time this file is opened.
-- Kept: the sessions already given back, worth 0 XP as before. For one day they count again in the 300 sessions an account may import, and a session of the
--   last thirty days counts again in the days a friend sees and in the week of a guild, as any older import does.
--   private.titan_carnet_accounts keeps the random mark of each account, that no function reads any more: applied again, the package still knows its carnets.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-39/00-check-before.sql says ok = true once every later package is undone too.
-- The line that starts with --ERASE also deletes those marks: a carnet sealed before belongs to nobody any more. Only the owner decides that.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105330100') then raise exception 'NOT_APPLIED: release-v2-39 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_limit_training_mutation()', 'e4263b841ed294f8e02d4ab1218b5ad7'),
    ('private.titan_restore_details(jsonb)', '7c3936cfe94ee8f717cc7efb517c1b37'),
    ('private.titan_restore_session(uuid,text,text,timestamp with time zone,numeric,numeric,jsonb)', '137d1df0b4f60d18a67c0c042f9d06d6'),
    ('private.titan_week_moved(uuid)', 'e8837e9d73da45543c491670b79165ac'),
    ('public.titan_carnet_mark_v1()', '9cb09452041111a2bc929db7f63c8a31'),
    ('public.titan_carnet_open_v1(text,integer,text)', '0ee4a85f183a8c62e969fcc6a3afb994'),
    ('public.titan_carnet_rows_v1(uuid,jsonb,text)', 'fb0a9fe4ed17018f9dc707cf889cb12f'),
    ('public.titan_get_my_guild()', '3359ce8399067f25760c3d9bfdc1785e'),
    ('public.titan_guard_training_log()', 'ac4bacc4ba27bdbd66e6c0c33527e4b6'),
    ('public.titan_social_overview()', 'b5bd0c49e4395251774aa56bd09700ff')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-39 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_carnet_mark_v1|titan_carnet_open_v1|titan_carnet_rows_v1|titan_carnet_accounts|titan_restore_details|titan_restore_session)\M'
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-39 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before.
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
    if v_historical then
      select count(*) into v_history_day_count from public.training_logs
       where user_id = new.user_id and created_at >= now() - interval '24 hours'
         and coalesce(details ->> 'historical', 'false') = 'true';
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
              and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
            where private.titan_session_day(l.date, l.details) >= w.monday
            group by private.titan_session_day(l.date, l.details)
            having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details)))) d) end,
        'last_active', case when coalesce((p.privacy ->> 'socialPresence')::boolean, false) and not q.resting then (
          select private.titan_session_day(l.date, l.details) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and l.date <= now() order by l.date desc limit 1) end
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
$function$
;

drop function public.titan_carnet_rows_v1(uuid, jsonb, text), public.titan_carnet_open_v1(text, integer, text), public.titan_carnet_mark_v1();
drop function private.titan_restore_session(uuid, text, text, timestamptz, numeric, numeric, jsonb), private.titan_restore_details(jsonb);

update private.titan_import_batches set format = 'titan_json' where format = 'titan_carnet';
alter table private.titan_import_batches drop constraint titan_import_batches_format_check;
alter table private.titan_import_batches add constraint titan_import_batches_format_check
  check (format in ('titan_csv', 'titan_json', 'csv_profile', 'strava_csv'));

--ERASE drop table private.titan_carnet_accounts;

delete from supabase_migrations.schema_migrations where version in ('20270105330100');
notify pgrst, 'reload schema';
commit;
