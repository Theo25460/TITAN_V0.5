-- F4: the feed, the bell and the ranking start from the list of friends. Same friends, same moments, same ranks as the previous rule (private.titan_are_friends
-- asked for every line of everybody), and nobody else's line is read. Synthetic accounts, full rollback.
begin;
create temp table people as select n, gen_random_uuid() as id from generate_series(1, 60) n;
do $$
begin
  assert not has_function_privilege('authenticated', 'private.titan_friend_ids(uuid)', 'execute') and not has_function_privilege('anon', 'private.titan_friend_ids(uuid)', 'execute'), 'the list of friends is closed to the API';
  set local session_replication_role = replica;
  insert into auth.users (id, raw_user_meta_data) select id, '{}' from people;
  insert into public.profiles (id, username, friend_code, created_at, is_suspended, privacy)
    select id, 'Fictif ' || lpad(n::text, 2, '0'), 'TN-' || translate(lpad(n::text, 6, '0'), '01', 'YZ'), now() - interval '90 days', n = 7, jsonb_build_object('showStats', n % 2 = 0, 'socialPresence', n % 3 = 0) from people;
  -- Friends, requests waiting, friends blocked on one side or the other. Account 60 knows nobody.
  insert into public.friendships (user_id_1, user_id_2, status)
    select a.id, b.id, case when (a.n * b.n) % 7 = 0 then 'pending' else 'accepted' end from people a join people b on a.n < b.n and b.n < 60 and (a.n * 13 + b.n * 7) % 5 = 0;
  insert into public.titan_user_blocks (blocker_id, blocked_id)
    select case when a.n % 2 = 0 then a.id else b.id end, case when a.n % 2 = 0 then b.id else a.id end from people a join people b on a.n < b.n where (a.n * 13 + b.n * 7) % 15 = 0;
  -- Different instants: two moments of the same instant have no order.
  insert into public.titan_moments (user_id, kind, title, visibility, hidden, created_at)
    select p.id, 'session', 'Moment ' || p.n || '/' || k, case when (p.n + k) % 6 = 0 then 'private' else 'friends' end, (p.n + k) % 11 = 0, now() - (k * 61 + p.n) * interval '37 minutes' from people p cross join generate_series(0, 24) k;
  insert into public.titan_moment_cheers (moment_id, user_id, created_at) select m.id, p.id, now() - interval '1 hour' from public.titan_moments m join people p on p.n % 9 = 0 where m.title like '%/1';
  insert into private.titan_ranking_optin (user_id, since) select id, now() - interval '30 days' from people where n % 4 <> 0;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details)
    select p.id, case when k % 2 = 0 then 'yoga' else 'running' end, 5, 'km', 10, now() - (k * 41 + p.n) * interval '1 hour', jsonb_build_object('serverReward', true, 'duration', 20 + p.n, 'effort', jsonb_build_object('effort_minutes', 20 + p.n + k))
      from people p cross join generate_series(0, 12) k where p.n % 6 <> 1;
  set local session_replication_role = origin;
end $$;
analyze public.titan_moments; analyze public.friendships; analyze public.profiles;

-- The previous rule, written out.
create function pg_temp.moments(p uuid) returns jsonb language sql as $$
  select coalesce(jsonb_agg(m.id order by m.created_at desc), '[]'::jsonb) from (
    select mo.id, mo.created_at from public.titan_moments mo where not mo.hidden and mo.created_at > now() - interval '30 days'
       and (mo.user_id = p or (mo.visibility = 'friends' and private.titan_are_friends(p, mo.user_id))) order by mo.created_at desc limit 40) m $$;
create function pg_temp.ranking(p uuid, p_sport text) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('rank', x.rnk, 'name', x.name, 'score', x.score, 'me', x.me) order by x.rnk, x.active_days desc, x.name), '[]'::jsonb) from (
    select r.*, rank() over (order by r.score desc) as rnk from (
      select q.username as name, q.id = p as me, s.score, s.active_days from public.profiles q join private.titan_ranking_optin o on o.user_id = q.id cross join lateral private.titan_fair_score(q.id, p_sport) s
       where not q.is_suspended and (q.id = p or private.titan_are_friends(p, q.id))) r) x $$;

do $$
declare
  u record; r jsonb; d jsonb; k jsonb; since timestamptz := now() - interval '6 days'; seen integer := 0; ranked integer := 0; blocked integer := 0;
begin
  for u in select * from people order by n loop
    assert (select coalesce(array_agg(f.id order by f.id), '{}') from private.titan_friend_ids(u.id) f) = (select coalesce(array_agg(o.id order by o.id), '{}') from people o where o.id <> u.id and private.titan_are_friends(u.id, o.id)), 'the same friends for ' || u.n;
    perform set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true);
    r := public.titan_social_overview();
    assert (select coalesce(jsonb_agg(m -> 'id' order by o), '[]'::jsonb) from jsonb_array_elements(r -> 'moments') with ordinality e(m, o)) = pg_temp.moments(u.id), 'the same moments for ' || u.n;
    assert not exists (select 1 from jsonb_array_elements(r -> 'moments') m where (m ->> 'mine')::boolean is distinct from ((m #>> '{author,id}')::uuid = u.id)), 'mine';
    seen := seen + jsonb_array_length(r -> 'moments');
    d := public.titan_social_digest_v1(since);
    assert (d #>> '{friendMoments,count}')::integer = (select count(*) from public.titan_moments m where m.user_id <> u.id and m.visibility = 'friends' and not m.hidden and m.created_at > since and private.titan_are_friends(u.id, m.user_id)), 'the same number for ' || u.n;
    assert (select coalesce(jsonb_agg(x -> 'id' order by o), '[]'::jsonb) from jsonb_array_elements(d #> '{friendMoments,latest}') with ordinality e(x, o))
      = (select coalesce(jsonb_agg(x.id order by x.created_at desc), '[]'::jsonb) from (select m.id, m.created_at from public.titan_moments m where m.user_id <> u.id and m.visibility = 'friends' and not m.hidden and m.created_at > since
           and private.titan_are_friends(u.id, m.user_id) order by m.created_at desc limit 3) x), 'the same three last ones for ' || u.n;
    if u.n % 4 <> 0 then
      foreach r in array array[public.titan_ranking_v1(), public.titan_ranking_v1('yoga')] loop
        k := pg_temp.ranking(u.id, r ->> 'sport');
        assert (select coalesce(jsonb_agg(jsonb_build_object('rank', e -> 'rank', 'name', e -> 'name', 'score', e -> 'score', 'me', e -> 'me') order by o), '[]'::jsonb) from jsonb_array_elements(r -> 'entries') with ordinality x(e, o)) = k, 'the same ranking for ' || u.n || ': ' || (r -> 'entries')::text || ' / ' || k::text;
        ranked := ranked + jsonb_array_length(k);
      end loop;
    end if;
  end loop;
  select count(*) into blocked from people a join people b on a.n < b.n join public.friendships f on f.user_id_1 = a.id and f.user_id_2 = b.id and f.status = 'accepted' where not private.titan_are_friends(a.id, b.id);
  assert seen > 1000 and ranked > 300 and blocked > 5, 'the comparison holds something: ' || seen || ', ' || ranked || ', ' || blocked;
end $$;

-- What is read: the moments of the account and of its friends, whatever the number of accounts.
do $$
declare me uuid := (select id from people where n = 60); before bigint; after bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  select coalesce(seq_tup_read, 0) + coalesce(idx_tup_fetch, 0) into before from pg_stat_xact_user_tables where relid = 'public.titan_moments'::regclass;
  perform public.titan_social_overview();
  perform public.titan_social_digest_v1(now() - interval '6 days');
  select coalesce(seq_tup_read, 0) + coalesce(idx_tup_fetch, 0) into after from pg_stat_xact_user_tables where relid = 'public.titan_moments'::regclass;
  assert after - before <= 60, 'an account without friends reads its 25 moments, not the 1,500 of everybody: ' || (after - before);
end $$;

-- A hundred and twenty friends in the ranking: a hundred lines, mine among them, with the rank among all.
do $$
declare me uuid := (select id from people where n = 1); r jsonb; everybody jsonb; lowest integer; left_out integer;
begin
  set local session_replication_role = replica;
  create temp table crowd on commit drop as select n, gen_random_uuid() as id from generate_series(1, 120) n;
  insert into public.profiles (id, username, created_at) select id, 'Foule ' || n, now() - interval '90 days' from crowd;
  insert into public.friendships (user_id_1, user_id_2, status) select me, id, 'accepted' from crowd;
  insert into private.titan_ranking_optin (user_id, since) select id, now() from crowd;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details)
    select c.id, 'yoga', 30, 'min', 10, now() - k * interval '1 day', jsonb_build_object('serverReward', true, 'duration', 60 + c.n, 'effort', jsonb_build_object('effort_minutes', 60 + c.n)) from crowd c cross join generate_series(0, 1 + c.n % 9) k;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details) values (me, 'yoga', 30, 'min', 10, now() - interval '20 days', '{"serverReward":true,"duration":30,"effort":{"effort_minutes":30}}');
  set local session_replication_role = origin;
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  r := public.titan_ranking_v1() -> 'entries';
  assert jsonb_array_length(r) = 100 and (select count(*) from jsonb_array_elements(r) e where (e ->> 'me')::boolean) = 1, 'a hundred lines, mine included: ' || jsonb_array_length(r);
  assert (select (e ->> 'rank')::integer from jsonb_array_elements(r) e where (e ->> 'me')::boolean) > 100, 'my rank among all, not among the lines shown';
  -- The best ones are shown: nobody left out has a better score than the last one shown.
  everybody := pg_temp.ranking(me, public.titan_ranking_v1() ->> 'sport');
  assert jsonb_array_length(everybody) > 120 and (select count(distinct e ->> 'score') from jsonb_array_elements(everybody) e) > 5, 'different scores: ' || (select count(distinct e ->> 'score') from jsonb_array_elements(everybody) e);
  select min((e ->> 'score')::integer) into lowest from jsonb_array_elements(r) e where not (e ->> 'me')::boolean;
  select max((e ->> 'score')::integer) into left_out from jsonb_array_elements(everybody) e where not exists (select 1 from jsonb_array_elements(r) x where x ->> 'name' = e ->> 'name');
  assert lowest >= left_out and left_out > 0, 'the best are shown: ' || lowest || ' shown, ' || left_out || ' left out';
end $$;
rollback;
