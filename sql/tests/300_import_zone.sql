-- Mission F27 (supabase/migrations/20270105310100_import_zone.sql): a session that comes from a file, a watch or an export is counted on the day of the
-- place where it happened. Every way in, the clients that send no zone, the same file twice, a linked session, a withdrawn batch, the clock of the
-- athlete, the export and the erasure. The table of cases is also the one of tests/fuseau-import.test.mjs and mobile/__tests__/importZone.test.tsx.
-- Nobody's data: made-up accounts and sessions. Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temp table cases on commit drop as select $cases${"sessions": [
  {"name": "Paris, un dimanche à 20 h 30", "at": "2026-10-18T18:30:00Z", "zone": "Europe/Paris", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Paris, dimanche à une minute de minuit", "at": "2026-10-18T21:59:00Z", "zone": "Europe/Paris", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Paris, lundi à minuit pile", "at": "2026-10-18T22:00:00Z", "zone": "Europe/Paris", "day": "2026-10-19", "week": "2026-10-19"},
  {"name": "Martinique, le dimanche 18 octobre à 20 h 30", "at": "2026-10-19T00:30:00Z", "zone": "America/Martinique", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Martinique, dimanche à une minute de minuit", "at": "2026-10-19T03:59:00Z", "zone": "America/Martinique", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Martinique, lundi à minuit pile", "at": "2026-10-19T04:00:00Z", "zone": "America/Martinique", "day": "2026-10-19", "week": "2026-10-19"},
  {"name": "Martinique, en juillet à 18 h", "at": "2026-07-12T22:00:00Z", "zone": "America/Martinique", "day": "2026-07-12", "week": "2026-07-06"},
  {"name": "La Réunion, lundi à 5 h 30", "at": "2026-10-19T01:30:00Z", "zone": "Indian/Reunion", "day": "2026-10-19", "week": "2026-10-19"},
  {"name": "La Réunion, lundi à minuit pile", "at": "2026-10-18T20:00:00Z", "zone": "Indian/Reunion", "day": "2026-10-19", "week": "2026-10-19"},
  {"name": "La Réunion, dimanche à une minute de minuit", "at": "2026-10-18T19:59:00Z", "zone": "Indian/Reunion", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Tahiti, dimanche à 17 h", "at": "2026-10-19T03:00:00Z", "zone": "Pacific/Tahiti", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Tahiti, lundi à minuit pile", "at": "2026-10-19T10:00:00Z", "zone": "Pacific/Tahiti", "day": "2026-10-19", "week": "2026-10-19"},
  {"name": "Tahiti, dimanche à une minute de minuit", "at": "2026-10-19T09:59:00Z", "zone": "Pacific/Tahiti", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Paris, la nuit du passage à l'heure d'été, juste avant", "at": "2026-03-29T00:59:00Z", "zone": "Europe/Paris", "day": "2026-03-29", "week": "2026-03-23"},
  {"name": "Paris, la nuit du passage à l'heure d'été, juste après", "at": "2026-03-29T01:00:00Z", "zone": "Europe/Paris", "day": "2026-03-29", "week": "2026-03-23"},
  {"name": "Paris, le soir du passage à l'heure d'été", "at": "2026-03-29T21:59:00Z", "zone": "Europe/Paris", "day": "2026-03-29", "week": "2026-03-23"},
  {"name": "Paris, le lundi qui suit le passage à l'heure d'été", "at": "2026-03-29T22:00:00Z", "zone": "Europe/Paris", "day": "2026-03-30", "week": "2026-03-30"},
  {"name": "Martinique, le soir où Paris passe à l'heure d'été", "at": "2026-03-30T02:30:00Z", "zone": "America/Martinique", "day": "2026-03-29", "week": "2026-03-23"},
  {"name": "Paris, la nuit du retour à l'heure d'hiver, premier 2 h 30", "at": "2026-10-25T00:30:00Z", "zone": "Europe/Paris", "day": "2026-10-25", "week": "2026-10-19"},
  {"name": "Paris, la nuit du retour à l'heure d'hiver, second 2 h 30", "at": "2026-10-25T01:30:00Z", "zone": "Europe/Paris", "day": "2026-10-25", "week": "2026-10-19", "repeated": true},
  {"name": "Paris, le soir du retour à l'heure d'hiver", "at": "2026-10-25T22:59:00Z", "zone": "Europe/Paris", "day": "2026-10-25", "week": "2026-10-19"},
  {"name": "Paris, le lundi qui suit le retour à l'heure d'hiver", "at": "2026-10-25T23:00:00Z", "zone": "Europe/Paris", "day": "2026-10-26", "week": "2026-10-26"},
  {"name": "La Réunion, le matin du retour à l'heure d'hiver à Paris", "at": "2026-10-25T20:30:00Z", "zone": "Indian/Reunion", "day": "2026-10-26", "week": "2026-10-26"},
  {"name": "Paris, le 31 décembre à 23 h 59", "at": "2026-12-31T22:59:00Z", "zone": "Europe/Paris", "day": "2026-12-31", "week": "2026-12-28"},
  {"name": "Paris, le 1er janvier à minuit pile", "at": "2026-12-31T23:00:00Z", "zone": "Europe/Paris", "day": "2027-01-01", "week": "2026-12-28"},
  {"name": "Martinique, le 31 décembre à 20 h", "at": "2027-01-01T00:00:00Z", "zone": "America/Martinique", "day": "2026-12-31", "week": "2026-12-28"},
  {"name": "La Réunion, le 1er janvier à 0 h 30", "at": "2026-12-31T20:30:00Z", "zone": "Indian/Reunion", "day": "2027-01-01", "week": "2026-12-28"},
  {"name": "Tahiti, le 31 décembre à 22 h", "at": "2027-01-01T08:00:00Z", "zone": "Pacific/Tahiti", "day": "2026-12-31", "week": "2026-12-28"},
  {"name": "En voyage à New York, dimanche à 21 h", "at": "2026-11-23T02:00:00Z", "zone": "America/New_York", "day": "2026-11-22", "week": "2026-11-16"},
  {"name": "En voyage à Tokyo, lundi à 6 h", "at": "2026-11-22T21:00:00Z", "zone": "Asia/Tokyo", "day": "2026-11-23", "week": "2026-11-23"},
  {"name": "Un décalage seul, UTC moins 4", "at": "2026-10-19T00:30:00Z", "zone": "Etc/GMT+4", "day": "2026-10-18", "week": "2026-10-12"},
  {"name": "Un décalage à la demi-heure, en Inde", "at": "2026-10-18T18:45:00Z", "zone": "Asia/Kolkata", "day": "2026-10-19", "week": "2026-10-19"}
], "offsets": [
  {"at": "2026-10-19T00:30:00Z", "minutes": -240, "home": "America/Martinique", "zone": "America/Martinique"},
  {"at": "2026-10-19T00:30:00Z", "minutes": -240, "home": "Europe/Paris", "zone": "Etc/GMT+4"},
  {"at": "2026-07-12T10:00:00Z", "minutes": 120, "home": "Europe/Paris", "zone": "Europe/Paris"},
  {"at": "2026-12-12T10:00:00Z", "minutes": 120, "home": "Europe/Paris", "zone": "Etc/GMT-2"},
  {"at": "2026-12-12T10:00:00Z", "minutes": 60, "home": "Europe/Paris", "zone": "Europe/Paris"},
  {"at": "2026-10-18T20:00:00Z", "minutes": 240, "home": "Indian/Reunion", "zone": "Indian/Reunion"},
  {"at": "2026-10-19T03:00:00Z", "minutes": -600, "home": "Europe/Paris", "zone": "Etc/GMT+10"},
  {"at": "2026-10-19T03:00:00Z", "minutes": 840, "home": "Europe/Paris", "zone": "Etc/GMT-14"},
  {"at": "2026-10-19T03:00:00Z", "minutes": -720, "home": "Europe/Paris", "zone": "Etc/GMT+12"},
  {"at": "2026-10-18T18:45:00Z", "minutes": 330, "home": "Europe/Paris", "zone": "Asia/Kolkata"},
  {"at": "2026-10-18T18:45:00Z", "minutes": 345, "home": "Europe/Paris", "zone": "Asia/Kathmandu"},
  {"at": "2026-10-18T18:45:00Z", "minutes": -570, "home": "Europe/Paris", "zone": "Pacific/Marquesas"},
  {"at": "2026-07-18T18:45:00Z", "minutes": -150, "home": "Europe/Paris", "zone": "America/St_Johns"},
  {"at": "2026-07-18T18:45:00Z", "minutes": 570, "home": "Europe/Paris", "zone": "Australia/Darwin"},
  {"at": "2026-12-18T18:45:00Z", "minutes": 630, "home": "Europe/Paris", "zone": "Australia/Adelaide"},
  {"at": "2026-10-18T18:45:00Z", "minutes": 7, "home": "Europe/Paris", "zone": null},
  {"at": "2026-10-18T18:45:00Z", "minutes": 900, "home": "Europe/Paris", "zone": null},
  {"at": "2026-10-18T18:45:00Z", "minutes": -735, "home": "Europe/Paris", "zone": null},
  {"at": "2026-10-18T18:45:00Z", "minutes": 75, "home": "Europe/Paris", "zone": null}
]}
$cases$::jsonb as t;
create or replace function pg_temp.player(p_zone text default null) returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid(); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into auth.users(id, raw_user_meta_data) values (u, '{}');
  -- Somebody who has already recorded a session by hand, on this clock.
  if p_zone is not null then
    insert into public.training_logs(user_id, sport, val, unit, xp, date, details, created_at)
    values (u, 'yoga', 20, 'min', 10, now() - interval '300 days', jsonb_build_object('timezone', p_zone, 'duration', 20, 'serverReward', true), now() - interval '300 days');
  end if;
  insert into private.titan_source_consents(user_id, source) values (u, 'garmin'), (u, 'health_connect');
  insert into private.titan_garmin_links(user_id, garmin_user_id) values (u, 'g-' || u);
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return u;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.zones(z text, s text, d text default null) returns jsonb language sql as $f$ select jsonb_strip_nulls(jsonb_build_object('timezone', z, 'zoneSource', s, 'deviceZone', d)) $f$;
create or replace function pg_temp.history(u uuid, items jsonb) returns jsonb language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  return public.titan_import_batch_rows_v1((public.titan_import_batch_open_v1('strava_csv', left(md5(random()::text), 16), jsonb_array_length(items), 'essai.csv') ->> 'id')::uuid, items);
end $f$;
create or replace function pg_temp.garmin(u uuid, id text, at timestamptz, minutes numeric, more jsonb default '{}') returns jsonb language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  return public.titan_garmin_ingest_v1('g-' || u, jsonb_build_object('summaryId', id, 'activityType', 'RUNNING', 'startTimeInSeconds', extract(epoch from at), 'durationInSeconds', minutes * 60, 'distanceInMeters', 8000) || more);
end $f$;
create or replace function pg_temp.said(p_log text) returns jsonb language sql as $f$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}') from public.training_logs l, jsonb_each(l.details) e where l.id::text = p_log and e.key in ('timezone', 'zoneSource', 'deviceZone') $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;

-- 1. Rights: the new way in is for a signed-in athlete, what it uses is closed.
do $$
begin
  assert has_function_privilege('authenticated', 'public.titan_import_activity_v2(text, text, text, timestamptz, numeric, numeric, jsonb)', 'execute'), 'open to the athlete';
  assert not has_function_privilege('anon', 'public.titan_import_activity_v2(text, text, text, timestamptz, numeric, numeric, jsonb)', 'execute'), 'closed to a visitor';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('titan_import_zone', 'titan_offset_zone', 'titan_import_core')
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 'inner functions are closed';
  assert pg_temp.err($q$select public.titan_import_activity_v2('health_connect', 'x', 'running', now(), 30)$q$) = 'AUTH_REQUIRED', 'nobody without an account';
end $$;

-- 2. An offset written by a watch becomes a zone: the athlete's own when it had that offset at that moment, otherwise the offset alone.
do $$
declare c jsonb; z text;
begin
  for c in select jsonb_array_elements(t -> 'offsets') from cases loop
    z := private.titan_offset_zone((c ->> 'minutes')::numeric, (c ->> 'at')::timestamptz, c ->> 'home');
    assert z is not distinct from c ->> 'zone', c::text || ' : ' || coalesce(z, 'rien');
    if z is not null then
      assert private.titan_session_zone(jsonb_build_object('timezone', z)) = z, z || ' is a name the day rule reads';
      assert (c ->> 'at')::timestamptz at time zone z - (c ->> 'at')::timestamptz at time zone 'UTC' = make_interval(mins => (c ->> 'minutes')::int), z || ' has that offset';
    end if;
  end loop;
  assert private.titan_offset_zone(0, '2026-12-12T10:00:00Z', 'Europe/London') = 'Europe/London' and private.titan_offset_zone(0, '2026-07-12T10:00:00Z', 'Europe/London') = 'UTC', 'zero is an offset too';
  assert private.titan_offset_zone(null, now(), 'Europe/Paris') is null, 'and nothing is nothing';
  -- Only the zone is written: a client that would add the place of the start is not listened to.
  assert private.titan_import_zone(gen_random_uuid(), '{"timezone": "America/Martinique", "zoneSource": "track", "deviceZone": "Europe/Paris", "lat": 14.6, "start": [14.6, -61]}')
    = '{"timezone": "America/Martinique", "zoneSource": "track", "deviceZone": "Europe/Paris"}', 'three words, never a place';
end $$;

-- 3. Every way in, every case: midnight, the two changes of clock, the last evening of the year, somebody travelling. The athlete lives in Paris.
--    A date too close to today is moved back by whole weeks (or by a year around New Year), so that the test says the same thing whenever it runs.
do $$
declare c record; u uuid; p text; r jsonb; d public.training_logs%rowtype; seen integer := 0; off integer; home constant text := 'Europe/Paris'; zone jsonb;
begin
  for c in select e ->> 'name' as name, e ->> 'zone' as zone, (e ->> 'at')::timestamptz - make_interval(days => back) as at, (e ->> 'day')::date - back as day
      from cases, jsonb_array_elements(t -> 'sessions') e cross join lateral (select case when (e ->> 'day') ~ '-(12-31|01-01)$' then 365 else 364 end as days) k
      cross join lateral (select k.days * greatest(0, ceil(extract(epoch from (e ->> 'at')::timestamptz - (now() - interval '40 days')) / 86400 / k.days))::int as back) b loop
    zone := pg_temp.zones(c.zone, 'file', nullif(home, c.zone));
    off := extract(epoch from (c.at at time zone c.zone) - (c.at at time zone 'UTC'));
    foreach p in array array['batch', 'history', 'watch', 'garmin'] loop
      u := pg_temp.player(home);
      if p = 'batch' then r := pg_temp.history(u, jsonb_build_array(jsonb_build_object('row', 2, 'id', 'a1', 'sport', 'running', 'startedAt', c.at, 'minutes', 40, 'km', 8) || zone));
      elsif p = 'history' then perform pg_temp.as_user(u); r := public.titan_import_history_v1(jsonb_build_array(jsonb_build_object('id', 'a1', 'sport', 'running', 'startedAt', c.at, 'minutes', 40, 'km', 8) || zone));
      elsif p = 'watch' then perform pg_temp.as_user(u); r := public.titan_import_activity_v2('health_connect', 'a1', 'running', c.at, 40, 8, zone);
      else r := pg_temp.garmin(u, 'a1', c.at, 40, jsonb_build_object('startTimeOffsetInSeconds', off)); end if;
      select * into strict d from public.training_logs l where l.user_id = u and l.sport = 'running';
      assert private.titan_session_day(d.date, d.details) = c.day, format('%s, %s: %s instead of %s', c.name, p, private.titan_session_day(d.date, d.details), c.day);
      assert d.date = c.at and d.val = 8 and d.unit = 'km' and d.xp = 0, c.name || ', ' || p || ': the session itself is the same';
      assert d.details ->> 'zoneSource' = 'file' and (d.details ->> 'deviceZone') is not distinct from nullif(home, d.details ->> 'timezone'), c.name || ', ' || p || ': where it comes from is kept';
      assert private.titan_user_zone(u) = home, c.name || ', ' || p || ': the clock of the athlete does not travel with a file';
      seen := seen + 1;
    end loop;
  end loop;
  assert seen >= 120, 'cases: ' || seen;
end $$;

-- 4. A client from before sends no zone (an application not updated, a watch that says nothing): the athlete's own clock, said as such. Somebody who
--    never recorded anything has none: nothing is made up, the session is read on Paris time as before.
do $$
declare u uuid := pg_temp.player('America/Martinique'); n uuid := pg_temp.player(); at timestamptz := (((now() at time zone 'America/Martinique')::date - 60)::timestamp + interval '20 hours 30 minutes') at time zone 'America/Martinique'; r jsonb; bad jsonb;
begin
  perform pg_temp.as_user(u);
  r := public.titan_import_activity_v1('health_connect', 'v1', 'running', at, 40, 8);
  assert pg_temp.said(r ->> 'log_id') = pg_temp.zones('America/Martinique', 'account'), 'the application from before: ' || pg_temp.said(r ->> 'log_id');
  r := pg_temp.garmin(u, 'v2', at - interval '1 day', 40);
  assert pg_temp.said(r ->> 'log_id') = pg_temp.zones('America/Martinique', 'account'), 'a watch without an offset';
  r := pg_temp.garmin(u, 'v3', at - interval '2 days', 40, '{"startTimeOffsetInSeconds": "demain"}');
  assert r ->> 'status' = 'imported' and pg_temp.said(r ->> 'log_id') = pg_temp.zones('America/Martinique', 'account'), 'an unreadable offset loses nothing';
  r := pg_temp.history(u, jsonb_build_array(jsonb_build_object('row', 2, 'id', 'v4', 'sport', 'running', 'startedAt', at - interval '3 days', 'minutes', 40)));
  assert (r -> 'counts' ->> 'added')::int = 1 and (select count(*) from public.training_logs l where l.user_id = u and l.sport = 'running' and pg_temp.said(l.id::text) = pg_temp.zones('America/Martinique', 'account')) = 4, 'and a history';
  -- Nothing a client writes is trusted: an unknown name, a hand-made offset, a number, an object.
  perform pg_temp.as_user(u);
  for bad in select jsonb_array_elements('[{"timezone": "Mars/Olympus", "zoneSource": "file"}, {"timezone": "UTC+5", "zoneSource": "file"}, {"timezone": 5, "zoneSource": "file"}, {"timezone": {"a": 1}}, [], "x", null, {"zoneSource": "file"}]') loop
    at := at - interval '1 day';
    r := public.titan_import_activity_v2('health_connect', md5(bad::text), 'running', at - interval '10 days', 40, 8, bad);
    assert pg_temp.said(r ->> 'log_id') = pg_temp.zones('America/Martinique', 'account'), bad::text || ': ' || pg_temp.said(r ->> 'log_id');
  end loop;
  r := public.titan_import_activity_v2('health_connect', 'w1', 'running', at - interval '30 days', 40, 8, '{"timezone": "Asia/Tokyo", "zoneSource": "certain", "deviceZone": "Mars/Olympus", "xp": 900, "note": "non"}');
  assert pg_temp.said(r ->> 'log_id') = pg_temp.zones('Asia/Tokyo', 'device') and not (select l.details ? 'note' from public.training_logs l where l.id::text = r ->> 'log_id'), 'an unknown origin is only supposed, and nothing else gets in';
  perform pg_temp.as_user(n);
  r := public.titan_import_activity_v1('health_connect', 'n1', 'running', at, 40, 8);
  assert pg_temp.said(r ->> 'log_id') = '{}' and private.titan_user_zone(n) = 'Europe/Paris', 'nothing is made up';
end $$;

-- 5. The same file twice, the first time before this migration: no second session, no reward, and the first one keeps its day.
do $$
declare u uuid := pg_temp.player('America/Martinique'); at timestamptz := date_trunc('hour', now()) - interval '50 days'; r jsonb; before text; after text; day date; item jsonb; recent timestamptz := now() - interval '5 hours'; xp integer;
begin
  perform pg_temp.as_user(u);
  r := public.titan_import_history_v1(jsonb_build_array(jsonb_build_object('id', 'strava-1', 'sport', 'running', 'startedAt', at, 'minutes', 40, 'km', 8)));
  assert (r ->> 'imported')::int = 1, r::text;
  -- As it was written before: no zone at all.
  perform set_config('request.jwt.claims', '', true);
  update public.training_logs l set details = l.details - 'timezone' - 'zoneSource' where l.user_id = u and l.sport = 'running';
  select private.titan_session_day(l.date, l.details), md5(to_jsonb(l)::text) into day, before from public.training_logs l where l.user_id = u and l.sport = 'running';
  item := jsonb_build_object('row', 2, 'id', 'strava-1', 'sport', 'running', 'startedAt', at, 'minutes', 40, 'km', 8) || pg_temp.zones('Pacific/Tahiti', 'track', 'America/Martinique');
  r := pg_temp.history(u, jsonb_build_array(item));
  assert (r -> 'counts' ->> 'duplicate')::int = 1 and (r -> 'counts' ->> 'added')::int = 0, 'known already: ' || r::text;
  r := public.titan_import_history_v1(jsonb_build_array(item)); assert (r ->> 'duplicate')::int = 1, r::text;
  select md5(to_jsonb(l)::text) into strict after from public.training_logs l where l.user_id = u and l.sport = 'running';
  assert before = after, 'the first session does not move: neither its day, nor its details, nor its XP';
  assert (select private.titan_session_day(l.date, l.details) from public.training_logs l where l.user_id = u and l.sport = 'running') = day, 'same day';
  -- A session of today, rewarded once: the zone changes nothing to its XP, and sending it again brings nothing.
  perform pg_temp.as_user(u);
  r := public.titan_import_activity_v2('health_connect', 'hc-1', 'cycling', recent, 45, 18, pg_temp.zones('America/Martinique', 'file'));
  xp := (select l.xp from public.training_logs l where l.id::text = r ->> 'log_id');
  assert xp > 0 and xp = (public.titan_effort_v300('cycling', 'km', 18, '{"duration": 45}') ->> 'xp')::int, 'the reward of a session does not depend on its zone: ' || r::text;
  select md5(p.xp || '|' || p.credits || '|' || (select count(*) from public.training_logs l where l.user_id = u) || '|' || (select count(*) from public.training_receipts t where t.user_id = u)) into before from public.profiles p where p.id = u;
  assert public.titan_import_activity_v2('health_connect', 'hc-1', 'cycling', recent, 45, 18, pg_temp.zones('Asia/Tokyo', 'chosen')) ->> 'status' = 'duplicate'
     and public.titan_import_activity_v1('health_connect', 'hc-1', 'cycling', recent, 45, 18) ->> 'status' = 'duplicate', 'sent again, with another zone or without';
  select md5(p.xp || '|' || p.credits || '|' || (select count(*) from public.training_logs l where l.user_id = u) || '|' || (select count(*) from public.training_receipts t where t.user_id = u)) into after from public.profiles p where p.id = u;
  assert before = after, 'no XP, no credit, no session, no receipt';
end $$;

-- 6. Joined to a session of the journal, an import changes nothing there. If the athlete says they are two sessions, the second gets the zone its own file
--    gave, or the one of the session it was joined to when it was sent before this migration.
do $$
declare u uuid := pg_temp.player('Europe/Paris'); at timestamptz := now() - interval '40 days'; typed text; before text; r jsonb; k text;
begin
  foreach k in array array['known', 'before'] loop
    at := at - interval '3 days';
    perform pg_temp.as_user(u);
    select log_id into typed from public.titan_submit_training_session('running', 'cardio', 8, 'km', jsonb_build_object('duration', 40, 'timezone', 'Europe/Paris', 'client_event_id', gen_random_uuid()), at);
    select md5(to_jsonb(l)::text) into before from public.training_logs l where l.id::text = typed;
    r := public.titan_import_activity_v2('health_connect', 'j-' || k, 'running', at + interval '1 minute', 40, 8, pg_temp.zones('America/Martinique', 'track', 'Europe/Paris'));
    assert r ->> 'status' = 'linked' and r ->> 'log_id' = typed, r::text;
    assert (select md5(to_jsonb(l)::text) from public.training_logs l where l.id::text = typed) = before, 'the session of the journal is untouched';
    if k = 'before' then update private.titan_imported_activities i set zone = null where i.user_id = u and i.external_id = 'j-before'; end if;
    r := public.titan_resolve_session_match_v1('health_connect', 'j-' || k, 'distinct');
    assert pg_temp.said((select i.log_id::text from private.titan_imported_activities i where i.user_id = u and i.external_id = 'j-' || k))
      = case k when 'known' then pg_temp.zones('America/Martinique', 'track', 'Europe/Paris') else pg_temp.zones('Europe/Paris', 'device') end, k || ': the zone of the second session';
  end loop;
end $$;

-- 7. A withdrawn history can come back with its zones, and the report says the zone of each session.
do $$
declare u uuid := pg_temp.player('Europe/Paris'); at timestamptz := now() - interval '70 days'; item jsonb; b uuid; r jsonb;
begin
  item := jsonb_build_object('row', 2, 'id', 'strava-9', 'sport', 'running', 'startedAt', at, 'minutes', 40, 'km', 8);
  r := pg_temp.history(u, jsonb_build_array(item)); b := (r ->> 'id')::uuid;
  assert (public.titan_import_batch_withdraw_v1(b, true) -> 'effects' ->> 'remove')::int = 1, 'withdrawn';
  r := pg_temp.history(u, jsonb_build_array(item || pg_temp.zones('Indian/Reunion', 'chosen', 'Europe/Paris')));
  assert (r -> 'counts' ->> 'added')::int = 1, 'and back: ' || r::text;
  r := public.titan_import_batch_v1((r ->> 'id')::uuid) -> 'rows' -> 0;
  assert r -> 'session' ->> 'timezone' = 'Indian/Reunion', 'the report: ' || r::text;
end $$;

-- 8. The account: the export holds the zone and its origin, the erasure takes everything away.
do $$
declare u uuid := pg_temp.player('Europe/Paris'); r jsonb;
begin
  perform pg_temp.as_user(u);
  perform public.titan_import_activity_v2('health_connect', 'x1', 'running', now() - interval '40 days', 40, 8, pg_temp.zones('Asia/Tokyo', 'file', 'Europe/Paris'));
  r := public.export_own_data();
  assert jsonb_path_exists(r, '$.trainingLogs[*].details ? (@.timezone == "Asia/Tokyo" && @.zoneSource == "file" && @.deviceZone == "Europe/Paris")'), 'in the sessions of the export';
  assert jsonb_path_exists(r, '$.importedActivities[*].zone ? (@.timezone == "Asia/Tokyo" && @.zoneSource == "file")'), 'and in its imports';
  perform public.delete_own_account();
  assert not exists (select 1 from private.titan_imported_activities i where i.user_id = u) and not exists (select 1 from public.training_logs l where l.user_id = u), 'erased';
end $$;

-- 9. Every counter follows: the same week in Martinique, three evenings at 20:30 (Tuesday, Thursday, Sunday), typed there by hand, brought by Health
--    Connect or by Garmin. Active days, held week, last thirty days, score, goal, analysis, Atlas and the week a friend sees are the same. The same
--    sessions without a zone (as before) give something else: the comparison sees the defect.
create or replace function pg_temp.counters(u uuid, friend uuid, monday date) returns jsonb language plpgsql as $f$
declare c uuid; r jsonb;
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.titan_challenges(creator_id, title, metric, target, starts_at, ends_at) values (u, 'Essai jours', 'active_days', 3, monday::timestamptz, now() + interval '1 day') returning id into c;
  r := jsonb_build_object('days', (select jsonb_agg(jsonb_build_array(d.day, d.active, d.minutes) order by d.day) from private.titan_day_totals(u, monday - 1, monday + 14) d),
    'held', private.titan_cadence_week(u, monday), 'next', private.titan_cadence_week(u, monday + 7), 'thirty', private.titan_practice_30d(u),
    'score', (select to_jsonb(f) from private.titan_fair_score(u) f), 'goal', private.titan_challenge_progress(c, u));
  perform pg_temp.as_user(u);
  r := r || jsonb_build_object('atlas', public.titan_atlas_v1() - 'now' - 'user', 'report', public.titan_practice_report('month', 0, 'America/Martinique') - 'generated_at' - 'owner');
  r := jsonb_set(r, '{report,sources}', (select jsonb_agg(x - 'id' order by x ->> 'date') from jsonb_array_elements(r -> 'report' -> 'sources') x)); -- the same sessions, each with its own id
  perform pg_temp.as_user(friend);
  return r || jsonb_build_object('friend', (select f -> 'week_days' from jsonb_array_elements(public.titan_social_overview() -> 'friends') f where f ->> 'id' = u::text));
end $f$;
do $$
declare who uuid[] := array[]::uuid[]; u uuid; friend uuid := pg_temp.player('America/Martinique'); k text; d integer; at timestamptz; got jsonb[] := array[]::jsonb[]; one jsonb;
  monday constant date := date_trunc('week', (now() at time zone 'America/Martinique')::date - 14)::date; zone constant jsonb := pg_temp.zones('America/Martinique', 'file');
begin
  insert into private.titan_feature_flags(key, enabled) values ('screens.atlas', true) on conflict (key) do update set enabled = true;
  foreach k in array array['typed', 'watch', 'garmin', 'before'] loop
    u := pg_temp.player('America/Martinique');
    perform set_config('request.jwt.claims', '', true);
    update public.profiles set privacy = coalesce(privacy, '{}') || '{"showStats": true}', is_elite = true, game_state = jsonb_build_object('user', jsonb_build_object('weeklyGoalSessions', 3)) where id = u;
    perform set_config('titan.friendship_insert', 'invite', true), pg_temp.as_user(friend);
    insert into public.friendships(user_id_1, user_id_2, status) values (friend, u, 'accepted');
    foreach d in array array[1, 3, 6, 99] loop
      at := case d when 99 then now() - interval '3 hours' else ((monday + d)::timestamp + interval '20 hours 30 minutes') at time zone 'America/Martinique' end;
      if k = 'garmin' then perform pg_temp.garmin(u, 'c' || d, at, 40, '{"startTimeOffsetInSeconds": -14400}');
      elsif k = 'typed' then perform pg_temp.as_user(u); perform public.titan_submit_training_session('running', 'cardio', 8, 'km', jsonb_build_object('duration', 40, 'timezone', 'America/Martinique', 'client_event_id', gen_random_uuid()), at);
      else perform pg_temp.as_user(u); perform public.titan_import_activity_v2('health_connect', 'c' || d, 'running', at, 40, 8, zone); end if;
    end loop;
    if k = 'before' then
      perform set_config('request.jwt.claims', '', true);
      update public.training_logs l set details = l.details - 'timezone' - 'zoneSource' where l.user_id = u and l.sport = 'running';
    end if;
    one := pg_temp.counters(u, friend, monday); got := got || one;
  end loop;
  assert (got[1] -> 'held' ->> 'days')::int = 3 and (got[1] -> 'next' ->> 'days')::int in (0, 1), 'three evenings, one week: ' || (got[1] -> 'held')::text;
  for k in select jsonb_object_keys(got[1]) loop
    assert got[1] -> k = got[2] -> k, 'Health Connect, ' || k || ': ' || (got[2] -> k)::text || ' instead of ' || (got[1] -> k)::text;
    assert got[1] -> k = got[3] -> k, 'Garmin, ' || k || ': ' || (got[3] -> k)::text || ' instead of ' || (got[1] -> k)::text;
  end loop;
  assert (got[4] -> 'held' ->> 'days')::int = 2 and got[4] -> 'days' <> got[1] -> 'days', 'without a zone, Sunday evening leaves the week: ' || (got[4] -> 'held')::text;
end $$;

-- 10. Putting a wrong day right gives nothing: a history withdrawn then brought back with its zones, a session of a watch whose date is corrected by
--     hand, the same file sent again after each. The person who repaired ends exactly like the one who was right from the start: same journal, same
--     days, same week, same Atlas; and no XP, no credit, no Elan more than before.
create or replace function pg_temp.purse(u uuid) returns jsonb language plpgsql as $f$
begin
  perform pg_temp.as_user(u); perform public.titan_atlas_v1(); perform set_config('request.jwt.claims', '', true);
  return (select jsonb_build_object('xp', p.xp, 'total_xp', p.total_xp, 'credits', p.credits, 'level', p.level, 'inventory', p.inventory,
      'granted', (select coalesce(sum(l.xp), 0) from public.training_logs l where l.user_id = u), 'claims', (select count(*) from private.titan_cadence_claims c where c.user_id = u),
      'elan', (select a.state -> 'elan' from private.atlas_state a where a.user_id = u), 'moves', (select coalesce(sum(e.delta), 0) from private.atlas_events e where e.user_id = u and e.kind = 'elan'))
    from public.profiles p where p.id = u);
end $f$;
create or replace function pg_temp.journal(u uuid) returns jsonb language sql as $f$
  select jsonb_agg(jsonb_build_array(l.date, private.titan_session_day(l.date, l.details), l.sport, l.val, l.unit, l.xp, l.details ->> 'timezone', l.details ->> 'zoneSource', l.details ->> 'historical', l.archived_at) order by l.date)
  from public.training_logs l where l.user_id = u $f$;
do $$
declare friend uuid := pg_temp.player('Europe/Paris'); right_one uuid := pg_temp.player('Europe/Paris'); u uuid := pg_temp.player('Europe/Paris'); w uuid; b uuid; r jsonb; before jsonb; after jsonb; l public.training_logs%rowtype;
  monday constant date := date_trunc('week', (now() at time zone 'America/Martinique')::date - 14)::date; plain jsonb; zoned jsonb; at timestamptz; source text;
begin
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_elite = true, privacy = coalesce(privacy, '{}') || '{"showStats": true}', game_state = jsonb_build_object('user', jsonb_build_object('weeklyGoalSessions', 3)) where id in (right_one, u);
  perform pg_temp.purse(right_one), pg_temp.purse(u);
  -- a. A history of five evenings, one of them a Sunday.
  select jsonb_agg(jsonb_build_object('row', n + 2, 'id', 'strava-' || n, 'sport', 'running', 'startedAt', ((monday - 56 + n)::timestamp + interval '20 hours 30 minutes') at time zone 'America/Martinique', 'minutes', 40, 'km', 20 + n))
    into plain from unnest(array[-7, -3, 1, 4, 6]) n;
  select jsonb_agg(x || jsonb_build_object('row', o + 1) || pg_temp.zones('America/Martinique', 'chosen', 'Europe/Paris')) into zoned from jsonb_array_elements(plain) with ordinality q(x, o);
  select jsonb_agg(x || jsonb_build_object('row', o + 1)) into plain from jsonb_array_elements(plain) with ordinality q(x, o);
  perform pg_temp.as_user(right_one); r := pg_temp.history(right_one, zoned);
  perform pg_temp.as_user(u); r := pg_temp.history(u, plain); b := (r ->> 'id')::uuid;
  assert pg_temp.journal(u) <> pg_temp.journal(right_one), 'the defect is there first';
  before := pg_temp.purse(u);
  perform pg_temp.as_user(u);
  assert (public.titan_import_batch_withdraw_v1(b, true) -> 'effects' ->> 'remove')::int = 5, 'withdrawn';
  after := pg_temp.purse(u); assert after = before, 'withdrawing: ' || before || ' then ' || after;
  perform pg_temp.as_user(u); r := pg_temp.history(u, zoned); assert (r -> 'counts' ->> 'added')::int = 5, 'and back: ' || r;
  after := pg_temp.purse(u); assert after = before, 'bringing back: ' || before || ' then ' || after;
  perform pg_temp.as_user(u); r := pg_temp.history(u, plain); assert (r -> 'counts' ->> 'duplicate')::int = 5, 'once more, nothing: ' || r;
  assert pg_temp.purse(u) = before and pg_temp.journal(u) = pg_temp.journal(right_one), 'the same journal: ' || pg_temp.journal(u) || ' instead of ' || pg_temp.journal(right_one);
  -- b. Two watches: a session counted on the wrong day, its date corrected by hand. The other person had that date from the start.
  foreach source in array array['health_connect', 'garmin'] loop
    u := pg_temp.player('Europe/Paris'); w := pg_temp.player('Europe/Paris'); perform set_config('request.jwt.claims', '', true);
    update public.profiles set is_elite = true, privacy = coalesce(privacy, '{}') || '{"showStats": true}', game_state = jsonb_build_object('user', jsonb_build_object('weeklyGoalSessions', 3)) where id in (u, w);
    perform set_config('titan.friendship_insert', 'invite', true), pg_temp.as_user(friend);
    insert into public.friendships(user_id_1, user_id_2, status) values (friend, u, 'accepted'), (friend, w, 'accepted');
    perform pg_temp.purse(u), pg_temp.purse(w);
    at := ((monday + 6)::timestamp + interval '20 hours 30 minutes') at time zone 'America/Martinique'; -- Sunday evening there, Monday in Paris
    if source = 'garmin' then perform pg_temp.garmin(u, 'fix', at, 40, '{}'), pg_temp.garmin(w, 'fix', at - interval '6 hours', 40, '{}');
    else
      perform pg_temp.as_user(u); perform public.titan_import_activity_v1(source, 'fix', 'running', at, 40, 8);
      perform pg_temp.as_user(w); perform public.titan_import_activity_v1(source, 'fix', 'running', at - interval '6 hours', 40, 8);
    end if;
    before := pg_temp.purse(u);
    select * into l from public.training_logs x where x.user_id = u and x.details ->> 'timezone' is not null and x.date = at;
    assert private.titan_session_day(l.date, l.details) = monday + 7, source || ': wrong day first';
    perform pg_temp.as_user(u);
    perform public.titan_update_training_session(l.id, l.revision, jsonb_build_object('date', at - interval '6 hours'));
    after := pg_temp.purse(u);
    assert after - 'elan' - 'moves' = before - 'elan' - 'moves' and (after ->> 'elan')::int <= (before ->> 'elan')::int, source || ', corrected by hand: ' || before || ' then ' || after;
    assert after = pg_temp.purse(w), source || ', like the one who was right: ' || after || ' instead of ' || pg_temp.purse(w);
    assert pg_temp.counters(u, friend, monday) = pg_temp.counters(w, friend, monday), source || ': every counter falls back in place';
    -- The watch sends it again, as it was: nothing.
    if source = 'garmin' then perform pg_temp.garmin(u, 'fix', at, 40, '{}');
    else perform pg_temp.as_user(u); assert public.titan_import_activity_v1(source, 'fix', 'running', at, 40, 8) ->> 'status' = 'duplicate', 'already there'; end if;
    assert pg_temp.purse(u) = after and (select count(*) from public.training_logs x where x.user_id = u) = (select count(*) from public.training_logs x where x.user_id = w), source || ': sent again, nothing';
    -- Archived with its source, then sent again: still nothing.
    if source = 'health_connect' then
      perform pg_temp.as_user(u); perform public.titan_archive_imported_v1(source); perform public.titan_import_activity_v2(source, 'fix', 'running', at, 40, 8, pg_temp.zones('America/Martinique', 'file'));
      after := pg_temp.purse(u);
      assert (after ->> 'granted')::numeric <= (before ->> 'granted')::numeric and after -> 'credits' = before -> 'credits' and after -> 'xp' = before -> 'xp' and (after ->> 'elan')::int <= (before ->> 'elan')::int, 'archived, then sent again: ' || after;
    end if;
  end loop;
end $$;
rollback;
