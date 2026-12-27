-- Mission N8 — the relay of a Grande Cordée by the real hour of the session. A phone without network sends its session later: after somebody else took
-- the relay, or after the end. Accepted when the session was done in time; refused when it was not, or when it is only the usual delay of a save.
-- Synthetic accounts, disposable database, full rollback. The rules before N8 stay tested, unchanged, in 300_cordee_relay.sql and 300_cordee_reprise.sql.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee', true, 100, 'QA'), ('screens.cordee_relay', true, 100, 'QA'), ('screens.cordee_reprise', true, 100, 'QA')
  on conflict (key) do update set enabled = true, rollout = 100;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.run(u uuid, done timestamptz, received timestamptz) returns void language plpgsql as $f$
begin
  set local session_replication_role = replica;
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details, created_at) values (u, 'running', 5, 'km', 10, done, '{"serverReward":true,"effort":{"effort_minutes":30}}', received);
  set local session_replication_role = origin;
end $f$;
create or replace function pg_temp.relay(id uuid, u uuid) returns jsonb language sql as $f$ select private.titan_cordee_relay_state(id, u) $f$;
create or replace function pg_temp.team(p_days integer, p_left interval) returns uuid[] language plpgsql as $f$
declare p uuid[]; c uuid; i integer;
begin
  perform set_config('request.jwt.claims', '', true);
  for i in 1..3 loop
    p[i] := gen_random_uuid(); insert into auth.users(id, raw_user_meta_data) values (p[i], '{}'); update public.profiles set username = 'qa_tard_' || i, privacy = '{"publicProfile":true}' where id = p[i];
  end loop;
  insert into public.titan_challenges(creator_id, title, metric, target, starts_at, ends_at, kind, route, pace)
    values (p[1], 'Aube', 'pitches', 30, now() - make_interval(days => p_days), now() + p_left, 'cordee', 'aube', 'douce') returning id into c;
  insert into public.titan_challenge_members(challenge_id, user_id, status, joined_at) select c, x, 'joined', now() - make_interval(days => p_days) from unnest(p) x;
  return p || c;
end $f$;

-- 1. The relay was taken while the phone had no network.
do $$
declare t uuid[] := pg_temp.team(6, interval '8 days'); r jsonb;
begin
  perform pg_temp.run(t[1], now() - interval '4 days', now() - interval '4 days');
  perform pg_temp.as_user(t[1]); perform public.titan_cordee_relay_v1(t[4], 'transmit');
  update private.titan_cordee_relays set opened_at = now() - interval '3 days' where challenge_id = t[4];
  perform pg_temp.as_user(t[2]); perform public.titan_cordee_relay_turn_v1(t[4], 'take');
  update private.titan_cordee_relays set held_at = now() - interval '6 hours' where challenge_id = t[4];
  -- Done after the hold: the holder keeps the relay.
  perform pg_temp.run(t[3], now() - interval '5 hours', now());
  assert pg_temp.relay(t[4], t[3]) ->> 'hint' = 'held', 'a session done after the hold changes nothing';
  perform pg_temp.as_user(t[3]); assert pg_temp.err(format('select public.titan_cordee_relay_v1(%L, ''confirm'')', t[4])) = 'RELAY_HELD', 'and is refused';
  -- Done the day before, received now: accepted by its own hour.
  perform pg_temp.run(t[3], now() - interval '1 day', now());
  r := pg_temp.relay(t[4], t[3]); assert r ->> 'can' = 'confirm' and r ->> 'hint' = 'confirm', 'the session of the day before is proposed: ' || r::text;
  r := public.titan_cordee_relay_v1(t[4], 'confirm');
  assert r ->> 'status' = 'confirmed' and (r -> 'receiver' ->> 'me')::boolean, 'received by the person who ran first: ' || r::text;
  assert pg_temp.err(format('select public.titan_cordee_relay_v1(%L, ''confirm'')', t[4])) = 'ok' and (public.titan_cordee_relay_v1(t[4], 'confirm') ->> 'changed')::boolean is false, 'once only';
  perform pg_temp.as_user(t[2]); assert pg_temp.err(format('select public.titan_cordee_relay_v1(%L, ''confirm'')', t[4])) = 'RELAY_ALREADY_CONFIRMED', 'one receiver';
end $$;

-- 2. The usual delay of a save is not an absence of network.
do $$
declare t uuid[] := pg_temp.team(6, interval '8 days');
begin
  perform pg_temp.run(t[1], now() - interval '4 days', now() - interval '4 days');
  perform pg_temp.as_user(t[1]); perform public.titan_cordee_relay_v1(t[4], 'transmit');
  update private.titan_cordee_relays set opened_at = now() - interval '3 days' where challenge_id = t[4];
  perform pg_temp.as_user(t[2]); perform public.titan_cordee_relay_turn_v1(t[4], 'take');
  update private.titan_cordee_relays set held_at = now() - interval '30 minutes' where challenge_id = t[4];
  perform pg_temp.run(t[3], now() - interval '1 hour', now());
  perform pg_temp.as_user(t[3]); assert pg_temp.err(format('select public.titan_cordee_relay_v1(%L, ''confirm'')', t[4])) = 'RELAY_HELD', 'one hour is the time to come home';
end $$;

-- 3. The cordée ended meanwhile: a week to receive what was done in time, both for passing and for receiving.
do $$
declare t uuid[] := pg_temp.team(16, interval '-2 days'); r jsonb;
begin
  perform pg_temp.as_user(t[1]);
  assert pg_temp.relay(t[4], t[1]) ->> 'hint' = 'closed' and pg_temp.err(format('select public.titan_cordee_relay_v1(%L, ''transmit'')', t[4])) = 'CHALLENGE_ENDED', 'nothing late: ended';
  perform pg_temp.run(t[1], now() - interval '1 day', now());
  assert pg_temp.err(format('select public.titan_cordee_relay_v1(%L, ''transmit'')', t[4])) = 'CHALLENGE_ENDED', 'done after the end: refused';
  perform pg_temp.run(t[1], now() - interval '4 days', now());
  r := public.titan_cordee_relay_v1(t[4], 'transmit'); assert r ->> 'status' = 'opened' and not (r ->> 'active')::boolean, 'passed late: ' || r::text;
  perform pg_temp.run(t[2], now() - interval '3 days', now() - interval '1 day');
  r := pg_temp.relay(t[4], t[2]); assert r ->> 'can' = 'confirm' and r -> 'turn' = '[]', 'may be received, no longer held: ' || r::text;
  assert pg_temp.relay(t[4], t[3]) ->> 'hint' = 'closed', 'a member without a late session reads an ended relay';
  perform pg_temp.as_user(t[2]); r := public.titan_cordee_relay_v1(t[4], 'confirm'); assert r ->> 'status' = 'confirmed', 'received late: ' || r::text;
  t := pg_temp.team(24, interval '-8 days'); perform pg_temp.run(t[1], now() - interval '10 days', now());
  perform pg_temp.as_user(t[1]); assert pg_temp.err(format('select public.titan_cordee_relay_v1(%L, ''transmit'')', t[4])) = 'CHALLENGE_ENDED', 'after a week, the end is the end';
end $$;
rollback;
