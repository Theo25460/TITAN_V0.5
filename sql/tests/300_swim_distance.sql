-- Mission F2 — the metres of a swim count in a distance: a challenge « 20 km de natation », the days of an event, the report of an outing.
-- A load carried over 200 m is a measure of its own, never a distance covered. Full rollback.
begin;
create or replace function pg_temp.player() returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid();
begin insert into auth.users(id, raw_user_meta_data) values (u, '{}'); return u; end $f$;
create or replace function pg_temp.session(u uuid, at timestamptz, sport text, val numeric, unit text) returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid();
begin
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, created_at)
  values (v, u, sport, val, unit, 10, at, jsonb_build_object('serverReward', true, 'timezone', 'Europe/Paris', 'duration', 40,
    'effort', jsonb_build_object('minutes', 40, 'effort_minutes', 40)), at);
  return v;
end $f$;
create or replace function pg_temp.challenge(u uuid, p_sport text) returns uuid language plpgsql as $f$
declare c uuid;
begin
  insert into public.titan_challenges(creator_id, title, metric, sport, target, starts_at, ends_at)
  values (u, 'QA distance', 'distance_km', p_sport, 20, now() - interval '20 days', now() + interval '1 day') returning id into c;
  return c;
end $f$;

-- 1. The rule itself.
do $$
declare s text;
begin
  assert private.titan_session_km('running', 'km', 10) = 10, 'a distance in kilometres is itself';
  foreach s in array array['swimming', 'open_water_swimming', 'para_swimming', 'finswimming'] loop
    assert private.titan_session_km(s, 'm', 1500) = 1.5, s || ': 1,500 m are 1.5 km';
  end loop;
  assert private.titan_session_km('farmers_walk', 'm', 200) = 0, 'a load carried over 200 m is no distance covered';
  assert private.titan_session_km('yoga', 'min', 40) = 0 and private.titan_session_km('skydiving', 'saut', 3) = 0, 'nor are minutes or jumps';
  assert private.titan_session_km('cycling', 'km', 640) = 300 and private.titan_session_km('swimming', 'm', 900000) = 300, 'the ceiling of 300 km a session stays';
  assert private.titan_session_km('swimming', 'm', null) = 0 and private.titan_session_km(null, null, 5) = 0, 'an empty value counts for nothing';
end $$;

-- 2. (Each challenge is opened before it is read: a stable function does not see a row written by its own statement.) Twelve sessions of 1,500 m are 18 km, in the challenge and in the days it reads; the other sports are as before.
do $$
declare u uuid := pg_temp.player(); n integer; nage uuid := pg_temp.challenge(u, 'swimming'); large uuid := pg_temp.challenge(u, 'open_water_swimming');
  course uuid := pg_temp.challenge(u, 'running'); charge uuid := pg_temp.challenge(u, 'farmers_walk');
begin
  for n in 1..12 loop perform pg_temp.session(u, now() - make_interval(days => n), 'swimming', 1500, 'm'); end loop;
  perform pg_temp.session(u, now() - interval '2 days', 'open_water_swimming', 2000, 'm'), pg_temp.session(u, now() - interval '3 days', 'running', 10, 'km'),
    pg_temp.session(u, now() - interval '4 days', 'farmers_walk', 200, 'm');
  assert private.titan_challenge_progress(nage, u) = 18, 'twelve times 1,500 m: 18 km of swimming, and only of swimming';
  assert private.titan_challenge_progress(large, u) = 2, 'open water has its own challenge';
  assert private.titan_challenge_progress(course, u) = 10, 'a run is counted as before';
  assert private.titan_challenge_progress(charge, u) = 0, 'a loaded walk gives no kilometre';
  assert (select sum(distance_km) from private.titan_day_facts(u, now() - interval '20 days', now())) = 30, 'the days hold the same kilometres: 18, 2 and 10';
end $$;

-- 3. The report of an outing of the club adds the swims of its members.
do $$
declare c uuid := gen_random_uuid(); e uuid := gen_random_uuid(); s uuid := gen_random_uuid(); u uuid; k integer; r jsonb; h timestamptz := now() - interval '3 hours';
  v_vals numeric[] := array[1500, 2500, 6.4]; v_sports text[] := array['swimming', 'open_water_swimming', 'running']; v_units text[] := array['m', 'm', 'km'];
begin
  u := pg_temp.player();
  insert into private.titan_clubs(id, name, join_code, created_by) values (c, 'QA nage', 'QANAGE23', u);
  insert into private.titan_club_events(id, club_id, created_by, title, area, duration_min, recurrence, occurrences, code) values (e, c, u, 'QA sortie', 'Lac', 60, 'once', 1, 'QANAGE22');
  insert into private.titan_club_event_slots(id, event_id, n, starts_at, planned_at) values (s, e, 1, h, h);
  for k in 1..3 loop
    u := pg_temp.player();
    insert into private.titan_club_event_answers(slot_id, user_id, answer, attended, log_id) values (s, u, 'yes', true, pg_temp.session(u, h, v_sports[k], v_vals[k], v_units[k]));
  end loop;
  r := private.titan_club_agenda_slot(s, u, 'member')->'report';
  assert (r->>'km')::numeric = 10 and (r->>'sports')::integer = 3, 'four kilometres swum and 6.4 run are ten, told in whole kilometres: ' || r::text;
  assert r->>'km' = '10', 'no decimal leaves: ' || r::text;
end $$;

-- 4. The helper is the server's own.
do $$
begin
  assert not has_function_privilege('authenticated', 'private.titan_session_km(text, text, numeric)', 'execute')
     and not has_function_privilege('anon', 'private.titan_session_km(text, text, numeric)', 'execute'), 'nobody calls it from outside';
end $$;
rollback;
