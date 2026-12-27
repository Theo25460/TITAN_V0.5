-- F4: what tools/db/ten-thousand/run.sh measures on the database of 10,000 fictitious accounts. Everything is undone at the end.
\set ON_ERROR_STOP on
do $$ begin
  if current_database() not like 'titan\_test\_%' or inet_server_addr() is not null then raise exception 'Refused: this measure requires a local titan_test_ disposable database'; end if;
end $$;
analyze;
begin;
select set_config('titan.limit_ms', :'limit_ms', true) \g /dev/null
-- Three times each, as the player (row level security included): the best of the three, so that a noisy machine does not decide.
create function titan_load.time_read(p_n integer, p_sql text) returns numeric language plpgsql as $f$
declare t timestamptz; v text; best numeric; one numeric;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', titan_load.account(p_n), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  for i in 1..3 loop
    t := clock_timestamp(); execute 'select (' || p_sql || ')::text' into v; one := extract(epoch from clock_timestamp() - t) * 1000;
    best := least(best, one);
  end loop;
  perform set_config('role', 'none', true);
  return round(best, 1);
end $f$;
grant usage on schema titan_load to authenticated;
create temp table reads(sql text primary key);
insert into reads values ('public.titan_world_goal_v1()'), ('public.titan_common_quest_v1()'), ('public.titan_faction_v1()'), ('public.titan_expedition_board(null)'), ('public.titan_season_v1()'),
  ('public.titan_social_overview()'), ('public.titan_social_digest_v1(null)'), ('public.titan_ranking_v1()'), ('public.titan_guild_week()'), ('public.titan_pantheon_v1()'), ('public.titan_list_my_friends()'),
  ('public.titan_adventure_snapshot()'), ($q$public.titan_adventure_rpg_snapshot_v1('aube')$q$), ('public.titan_periodic_quests_v1()'), ('public.titan_cadence_week_status_v1()'), ('public.titan_daily_activity_v1()'),
  ('public.titan_journal_stamp_v1()');

-- 1. The totals count everybody, as the count member by member does (private.titan_day_totals, never changed by F4).
select private.titan_shared_totals_refresh_v1() \g /dev/null
do $$
declare n integer := (select count(*) from titan_load.accounts); r record; t timestamptz := clock_timestamp();
begin
  for r in
    select 'but mondial' as label, x.members, x.minutes, (select sum(d.minutes) from private.titan_world_goal_members m join private.titan_world_goals g on g.id = m.goal_id cross join lateral private.titan_day_totals(m.user_id, g.starts_on, g.ends_on + 1, m.joined_at) d) as exact,
           (select count(*) from private.titan_world_goal_members) as everybody from private.titan_shared_totals x where x.kind = 'world_goal'
    union all
    select 'quête commune', x.members, x.minutes, (select sum(d.minutes) from private.titan_common_quest_members m join private.titan_common_quests q on q.id = m.quest_id cross join lateral private.titan_day_totals(m.user_id, q.week_start, q.week_start + 7, m.joined_at) d),
           (select count(*) from private.titan_common_quest_members) from private.titan_shared_totals x where x.kind = 'common_quest'
    union all
    select 'factions', sum(x.members), sum(x.minutes), (select sum(d.minutes) from private.titan_faction_members m cross join lateral (select date_trunc('week', now() at time zone 'Europe/Paris')::date as monday) w
             cross join lateral private.titan_day_totals(m.user_id, w.monday, w.monday + 7, greatest(m.joined_at, (w.monday::timestamp at time zone 'Europe/Paris') - interval '1 day')) d where m.faction_key is not null),
           (select count(*) from private.titan_faction_members where faction_key is not null) from private.titan_shared_totals x where x.kind = 'faction'
    union all
    select 'expédition', x.members, x.minutes, (select sum(d.minutes) from public.titan_expedition_members m cross join lateral private.titan_expedition_member(m.expedition_id, m.user_id) d where m.expedition_id = x.key),
           (select count(*) from public.titan_expedition_members m where m.expedition_id = x.key) from private.titan_shared_totals x where x.kind = 'expedition'
  loop
    assert r.members = r.everybody and r.members = n, r.label || ': ' || r.members || ' members counted out of ' || r.everybody || ' (' || n || ' accounts)';
    assert r.minutes = r.exact and r.minutes > 0, r.label || ': ' || r.minutes || ' minutes, exactly ' || r.exact;
    raise info 'totals: % compte ses % membres, % minutes, à la minute près', r.label, r.members, round(r.minutes);
  end loop;
  assert (select count(distinct kind) from private.titan_shared_totals) = 4, 'the four kinds were compared';
end $$;

-- 2. Every main reading, for a player with many friends (11), two ordinary ones, and one with 3,000 sessions (1).
create temp table times as select r.sql, a.n, titan_load.time_read(a.n, r.sql) as ms from (values (11), (500), (7777), (1)) a(n) cross join reads r where a.n <= (select count(*) from titan_load.accounts);
select 'read: ' || rpad(max(ms)::text || ' ms', 11) || sql || '  (limit ' || :'limit_ms' || ' ms)' from times group by sql order by max(ms) desc;
do $$ begin
  assert not exists (select 1 from times where ms >= current_setting('titan.limit_ms')::numeric), 'a reading passes the limit: ' || (select string_agg(sql || ' ' || ms || ' ms', ', ') from times where ms >= current_setting('titan.limit_ms')::numeric);
end $$;

-- 3. The rows read. A shared total reads my own sessions only; the feed reads my moments and those of my friends. Neither grows with the number of accounts.
create function titan_load.rows_read(p_table regclass) returns bigint language sql as $f$ select coalesce(seq_tup_read, 0) + coalesce(idx_tup_fetch, 0) from pg_stat_xact_user_tables where relid = p_table $f$;
do $$
declare me uuid := titan_load.account(300); mine integer; circle integer; before bigint; n bigint; q text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  select count(*) into mine from public.training_logs where user_id = me;
  foreach q in array array['titan_world_goal_v1()', 'titan_common_quest_v1()', 'titan_faction_v1()', 'titan_expedition_board(null)'] loop
    before := titan_load.rows_read('public.training_logs'); execute 'select public.' || q; n := titan_load.rows_read('public.training_logs') - before;
    assert n <= 4 * mine + 20, q || ' reads ' || n || ' sessions for a player who has ' || mine;
    raise info 'rows: % lit % séances (la personne en a %)', q, n, mine;
  end loop;
  select count(*) into circle from public.titan_moments m where m.user_id = me or m.user_id in (select id from private.titan_friend_ids(me));
  foreach q in array array['titan_social_overview()', 'titan_social_digest_v1(null)'] loop
    before := titan_load.rows_read('public.titan_moments'); execute 'select public.' || q; n := titan_load.rows_read('public.titan_moments') - before;
    assert n <= 4 * circle + 20, q || ' reads ' || n || ' moments, the circle has ' || circle;
    raise info 'rows: % lit % moments (le cercle en a %, tout le monde %)', q, n, circle, (select count(*) from public.titan_moments);
  end loop;
end $$;

-- 4. The tasks and the gauge.
do $$
declare t timestamptz; r jsonb; ms integer; w integer;
begin
  t := clock_timestamp(); r := private.titan_shared_totals_refresh_v1(); ms := extract(epoch from clock_timestamp() - t) * 1000;
  assert (r ->> 'failed')::integer = 0 and ms < 30000, 'totals: ' || r::text; raise info 'task: totaux en % ms', ms;
  t := clock_timestamp(); r := private.titan_run_risk_analysis(0, 300); ms := extract(epoch from clock_timestamp() - t) * 1000; w := (r ->> 'waiting')::integer;
  assert (r ->> 'accounts')::integer = least(300, 300 + w) and ms < 30000, 'analysis: ' || r::text; raise info 'task: analyse de % comptes en % ms, % attendent', r ->> 'accounts', ms, w;
  r := private.titan_run_risk_analysis(0, 300);
  assert (r ->> 'waiting')::integer = greatest(0, w - 300), 'the next pass goes on where this one stopped: ' || r::text;
  t := clock_timestamp(); perform private.titan_health_refresh_v1(); ms := extract(epoch from clock_timestamp() - t) * 1000;
  assert ms < 5000, 'hourly summary: ' || ms; raise info 'task: résumé horaire en % ms', ms;
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  update public.profiles set is_admin = true, role = 'admin' where id = titan_load.account(2);
  perform set_config('request.jwt.claims', json_build_object('sub', titan_load.account(2), 'role', 'authenticated')::text, true);
  t := clock_timestamp(); r := public.titan_admin_capacity_v1(); ms := extract(epoch from clock_timestamp() - t) * 1000;
  assert ms < 2000 and jsonb_array_length(r -> 'lines') = 5, 'gauge: ' || ms || ' ms'; raise info 'gauge: % ms, %', ms, r -> 'lines';
end $$;

-- 5. N9: the coach's board, every athlete in one read. Sixty is more than any offer gives: the places of this fictitious coach are raised here only.
create or replace function private.titan_coach_capacity(p_uid uuid) returns integer language sql stable security definer set search_path = '' as 'select 60';
do $$
declare coach uuid := titan_load.account(600); size integer; days text; ms numeric; r jsonb; before bigint; n bigint; mine integer;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.coach_board', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  select jsonb_build_object('days', jsonb_agg((current_date + 1 - g)::timestamptz order by g desc))::text into days from generate_series(0, 35) g;
  foreach size in array array[5, 20, 60] loop
    insert into public.coach_links(coach_id, athlete_id, since_date, accepted_at)
      select coach, titan_load.account(1000 + i), current_date - 400, now() - interval '90 days' - make_interval(mins => i) from generate_series((select count(*)::integer + 1 from public.coach_links where coach_id = coach), size) i;
    analyze public.coach_links;
    ms := titan_load.time_read(600, format('public.titan_coach_board_v1(%L::jsonb)', days));
    perform set_config('request.jwt.claims', json_build_object('sub', coach, 'role', 'authenticated')::text, true);
    before := titan_load.rows_read('public.training_logs'); r := public.titan_coach_board_v1(days::jsonb); n := titan_load.rows_read('public.training_logs') - before;
    select count(*) into mine from public.training_logs t join public.coach_links l on l.athlete_id = t.user_id where l.coach_id = coach;
    assert (select count(*) from jsonb_object_keys(r -> 'rows')) = size, 'the board has ' || (select count(*) from jsonb_object_keys(r -> 'rows')) || ' lines out of ' || size;
    assert ms < current_setting('titan.limit_ms')::numeric, 'the board of ' || size || ' athletes: ' || ms || ' ms';
    assert n <= 4 * mine + 20, 'the board reads ' || n || ' sessions, its athletes have ' || mine;
    raise info 'board: % sportifs en % ms, % séances lues (les siens en ont %), réponse de % octets', size, ms, n, mine, octet_length(r::text);
  end loop;
end $$;
rollback;
