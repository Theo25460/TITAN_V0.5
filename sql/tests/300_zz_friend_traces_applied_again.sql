-- Mission F41: the package v2-42 taken out, then applied again (tools/db/rollback/v2-42.sql). In between nobody watches: a zone is added. The file applied again takes
-- back the drawing the zone changes, and the route of an outing and of a challenge it goes through, before anybody can read them. No hidden circle moves.
-- Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
create temporary table qa_shares (n text primary key, id uuid);
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', case when p = '' then '' else json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text end, true) $f$;
create function pg_temp.sees(p text, q text) returns boolean language plpgsql as $f$ begin
  perform pg_temp.be(p); return (select public.titan_moment_traces_v1(array[s.id]) ? s.id::text from qa_shares s where s.n = q); end $f$;
insert into qa_who(n) values ('a'), ('b'), ('c');
insert into auth.users(id, raw_user_meta_data) select id, '{"age_band": "15+"}' from qa_who;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.traces_amis', true, 100, 'essai') on conflict (key) do update set enabled = true, rollout = 100;
do $$
declare k text; v uuid; e uuid; i integer;
begin
  insert into auth.identities(id, provider_id, user_id, provider, created_at) values ('c1000000-0000-4000-8000-00000000000a', 'qa-a', pg_temp.w('a'), 'email', now() - interval '9 days'), ('c1000000-0000-4000-8000-00000000000b', 'qa-b', pg_temp.w('a'), 'google', now());
  perform set_config('titan.friendship_insert', 'invite', true), pg_temp.be('a'); insert into public.friendships(user_id_1, user_id_2, status) values (pg_temp.w('a'), pg_temp.w('b'), 'accepted');
  for i in 0 .. 1 loop
    v := gen_random_uuid(); e := gen_random_uuid(); perform pg_temp.be('');
    insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, client_event_id) values (v, pg_temp.w('a'), 'running', 6, 'km', 10, now() - interval '1 hour', '{"serverReward": true, "duration": 30}', e);
    insert into private.titan_routes(user_id, client_route_id, sport, started_at, distance_m, duration_s, points, track, event_id) values (pg_temp.w('a'), 'qa-' || e, 'running', now(), 6000, 1800, 301,
      jsonb_build_object('segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4590000 + 100000 * i, 612000 + g * 25, g, null) order by g) from generate_series(0, 300) g))), e::text);
    perform pg_temp.be('a'); insert into qa_shares select 's' || i, (public.titan_moment_share_trace_v1('Sortie', null, 'running', v) ->> 'id')::uuid;
  end loop;
  perform pg_temp.be('');
  -- An outing on each way, and a common challenge.
  insert into private.titan_outings(host_id, sport, area, place, starts_at, minutes, pace, seats, line, distance_m)
    select pg_temp.w('a'), 'running', 'Lac ' || n, 'Au port', now() + interval '1 day', 60, 'libre', 3, jsonb_build_object('segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4590000 + 100000 * n, 612000 + g * 25) order by g) from generate_series(60, 240) g))), 6000 from generate_series(0, 1) n;
  insert into public.titan_challenges(creator_id, title, metric, sport, target, starts_at, ends_at, kind) values (pg_temp.w('a'), 'Même parcours', 'route', 'running', 1, now(), now() + interval '7 days', 'commun') returning id into v;
  insert into private.titan_common_challenges(challenge_id, weeks, sport, line, distance_m) select v, 1, 'running', line, 6000 from private.titan_outings where area = 'Lac 0';
  perform pg_temp.be('c'); perform public.titan_private_zone_save_v1(null, 'Maison', 45, 6, 200);
  assert pg_temp.sees('b', 's0') and pg_temp.sees('b', 's1'), 'two traces';
end $$;
create temporary table qa_before as select (select jsonb_agg(to_jsonb(t) order by t.moment_id) from private.titan_moment_traces t) as traces, (select jsonb_agg(to_jsonb(z) order by z.id) from private.titan_private_zones z) as zones, (select jsonb_agg(to_jsonb(o) order by o.id) from private.titan_outings o) as outings,
  (select jsonb_agg(to_jsonb(x)) from private.titan_common_challenges x) as challenges, (select jsonb_agg(to_jsonb(k) order by k.user_id) from private.titan_place_keys k) as keys;
\ir ../../supabase/migrations/20270105360100_friend_traces.sql
do $$ begin assert (select traces = (select jsonb_agg(to_jsonb(t) order by t.moment_id) from private.titan_moment_traces t) and zones = (select jsonb_agg(to_jsonb(z) order by z.id) from private.titan_private_zones z)
  and outings = (select jsonb_agg(to_jsonb(o) order by o.id) from private.titan_outings o) and challenges = (select jsonb_agg(to_jsonb(x)) from private.titan_common_challenges x) and keys <@ (select jsonb_agg(to_jsonb(k)) from private.titan_place_keys k) from qa_before), 'applied twice, the file changes nothing'; end $$;

-- What the way back leaves: the tables, and no trigger. Then life goes on.
alter table private.titan_private_zones disable trigger titan_trace_zone_changed;
insert into private.titan_private_zones(user_id, name, lat, lon, radius_m) values (pg_temp.w('a'), 'Travail', 45.9, 6.158, 300);
-- A way of signing in goes, and somebody new comes.
delete from auth.identities where id = 'c1000000-0000-4000-8000-00000000000a';
insert into qa_who(n) values ('d'); insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who where n = 'd';
do $$ begin assert pg_temp.sees('b', 's0') and (select count(*) from private.titan_outings where line is not null) = 2, 'nobody took anything back'; end $$;
alter table private.titan_private_zones enable trigger titan_trace_zone_changed;
\ir ../../supabase/migrations/20270105360100_friend_traces.sql
do $$ begin
  assert not pg_temp.sees('b', 's0') and not pg_temp.sees('a', 's0'), 'the zone takes back the drawing it changes';
  assert pg_temp.sees('b', 's1'), 'the other one stays';
  assert (select array_agg(area order by area) from private.titan_outings where line is not null) = array['Lac 1'] and (select changed = array['parcours'] and distance_m = 6000 from private.titan_outings where area = 'Lac 0'), 'so does its outing; the first one says what moved';
  assert (select line is null and distance_m = 6000 from private.titan_common_challenges), 'and the challenge keeps its distance';
  assert private.titan_place_key_v1(pg_temp.w('a')) = 'c1000000-0000-4000-8000-00000000000a' and exists (select 1 from private.titan_place_keys where user_id = pg_temp.w('d')), 'the circle of before, and one for who came meanwhile';
end $$;
rollback;
