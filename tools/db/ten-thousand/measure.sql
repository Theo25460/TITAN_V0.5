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
-- 5. N8: 500 Cordées of ten people building at the same time, an outing and a challenge each, 10,000 phones with a notice waiting. The first group is the
-- worst one: ten people with 3,000 sessions each. Skipped on a database that does not have the migration.
select to_regprocedure('public.titan_crew_v1()') is not null as crew \gset
\if :crew
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
select set_config('request.jwt.claims', '', true) \g /dev/null
set local session_replication_role = replica;
delete from public.guild_members m using titan_load.accounts a where a.id = m.user_id and (a.n - 1) % 20 >= 10;
insert into private.atlas_works(id, crew_id, region, work, goal, weeks, starts_on, ends_on) select g.id, g.id, 'aube', 'salle', 120, 6, current_date - 20, current_date + 22 from public.guilds g;
insert into private.titan_crew_workers(work_id, user_id, from_day, weeks) select m.guild_id, m.user_id, current_date - 20, 6 from public.guild_members m;
insert into private.titan_outings(id, host_id, sport, area, place, starts_at, minutes, pace, seats) select g.id, g.owner_id, 'running', 'Zone fictive', 'Lieu fictif', now() + interval '3 days', 60, 'libre', 9 from public.guilds g;
-- An outing goes to accepted relations only: the host, then up to nine of theirs.
insert into private.titan_outing_guests(outing_id, user_id, status) select g.id, g.owner_id, 'going' from public.guilds g
  union all select g.id, w.id, 'going' from public.guilds g cross join lateral (select case when f.user_id_1 = g.owner_id then f.user_id_2 else f.user_id_1 end as id from public.friendships f
    where f.status = 'accepted' and g.owner_id in (f.user_id_1, f.user_id_2) order by 1 limit 9) w where w.id <> g.owner_id;
insert into public.titan_challenges(id, creator_id, title, metric, target, starts_at, ends_at, kind) select g.id, g.owner_id, 'Jours actifs', 'active_days', 12, now() - interval '20 days', now() + interval '8 days', 'commun' from public.guilds g;
insert into private.titan_common_challenges(challenge_id, weeks) select id, 4 from public.guilds;
insert into public.titan_challenge_members(challenge_id, user_id, status, joined_at) select m.guild_id, m.user_id, 'joined', now() - interval '20 days' from public.guild_members m;
insert into private.titan_moment_replies(moment_id, author_id, body) select m.id, f.user_id_2, 'Bravo' from public.titan_moments m join public.friendships f on f.user_id_1 = m.user_id and f.status = 'accepted' where hashtext(m.id::text) % 4 = 0;
insert into private.titan_sport_profiles(user_id, visible, regularity) select id, true, true from titan_load.accounts;
insert into private.titan_push_devices(user_id, token, platform) select id, 'ExponentPushToken[fictif' || lpad(n::text, 8, '0') || ']', 'android' from titan_load.accounts;
insert into private.titan_notices(user_id, kind) select id, 'invitation' from titan_load.accounts;
set local session_replication_role = origin;
analyze private.atlas_works; analyze private.titan_crew_workers; analyze private.titan_outings; analyze private.titan_outing_guests; analyze public.titan_challenges; analyze public.titan_challenge_members;
analyze private.titan_moment_replies; analyze private.titan_push_devices; analyze private.titan_notices; analyze public.guild_members;
create temp table crew_times as select r.sql, a.n, titan_load.time_read(a.n, r.sql) as ms from (values (1), (11), (501), (7761)) a(n)
  cross join (values ('public.titan_crew_v1()'), ('public.titan_outings_v1()'), ('public.titan_feed_v1()'), ('public.titan_defis_v1()'), ('public.titan_regularity_v1()'), ('public.titan_proposals_v1()'),
    ($q$public.titan_friend_cairns_v1('aube')$q$), ('public.titan_notice_prefs_v1()'), ('public.titan_waiting_v1()')) r(sql) where a.n <= (select count(*) from titan_load.accounts);
select 'read: ' || rpad(max(ms)::text || ' ms', 11) || sql || '  (limit ' || :'limit_ms' || ' ms)' from crew_times group by sql order by max(ms) desc;
do $$
declare t timestamptz; r jsonb; took integer; v jsonb;
begin
  assert not exists (select 1 from crew_times where crew_times.ms >= current_setting('titan.limit_ms')::numeric), 'a reading passes the limit: ' || (select string_agg(sql || ' ' || crew_times.ms || ' ms', ', ') from crew_times where crew_times.ms >= current_setting('titan.limit_ms')::numeric);
  perform set_config('request.jwt.claims', json_build_object('sub', titan_load.account(501), 'role', 'authenticated')::text, true);
  v := public.titan_crew_v1(); assert (v #>> '{crew,count}')::integer = 10 and (v #>> '{crew,work,stones}')::integer > 0, 'the group was really read: ' || left(v::text, 300);
  perform set_config('request.jwt.claims', json_build_object('sub', titan_load.account(1), 'role', 'authenticated')::text, true);
  v := public.titan_outings_v1(); assert jsonb_array_length(v) > 0 and jsonb_array_length(v #> '{0,people}') > 1, 'the outings were really read: ' || left(v::text, 300);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  t := clock_timestamp(); r := public.titan_notices_due_v1(500); took := extract(epoch from clock_timestamp() - t) * 1000;
  assert took < 5000 and jsonb_array_length(r) <= 500, 'notices: ' || took || ' ms'; raise info 'task: % avis pris en % ms sur 10 000 en attente', jsonb_array_length(r), took;
end $$;
\endif
-- 5 b. F18: five shapes running in each of the 500 groups, ten people in each, all but one of them done. Skipped on a database that does not have the migration.
select to_regprocedure('public.titan_meme_seance_v1()') is not null as shape \gset
\if :shape
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.meme_seance', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
select set_config('request.jwt.claims', '', true) \g /dev/null
set local session_replication_role = replica;
create temp table shapes as select gen_random_uuid() as id, g.id as crew, g.owner_id as host, k from public.guilds g cross join generate_series(1, 5) k;
insert into public.titan_challenges(id, creator_id, title, metric, target, starts_at, ends_at, kind) select id, host, 'La même séance', 'shape', 1, now() - interval '60 hours', now() + interval '12 hours', 'shape' from shapes;
insert into private.titan_shared_shapes(challenge_id, minutes, times, seconds, rest) select id, 45, 5, 240, 120 from shapes;
insert into public.titan_challenge_members(challenge_id, user_id, status, joined_at) select x.id, m.user_id, 'joined', now() - interval '60 hours' from shapes x join public.guild_members m on m.guild_id = x.crew;
insert into private.titan_common_results(challenge_id, user_id, log_id) select x.id, m.user_id, l.id from shapes x join public.guild_members m on m.guild_id = x.crew and m.user_id <> x.host
  cross join lateral (select t.id from public.training_logs t where t.user_id = m.user_id and t.date >= now() - interval '60 hours' order by t.date desc limit 1) l;
set local session_replication_role = origin;
analyze public.titan_challenges; analyze public.titan_challenge_members; analyze private.titan_shared_shapes; analyze private.titan_common_results;
create temp table shape_times as select r.sql, a.n, titan_load.time_read(a.n, r.sql) as ms from (values (1), (11), (501), (7761)) a(n)
  cross join (values ('public.titan_meme_seance_v1()'), ('public.titan_waiting_v1()')) r(sql) where a.n <= (select count(*) from titan_load.accounts);
select 'read: ' || rpad(max(ms)::text || ' ms', 11) || sql || '  (limit ' || :'limit_ms' || ' ms)' from shape_times group by sql order by max(ms) desc;
do $$
declare v jsonb;
begin
  assert not exists (select 1 from shape_times where shape_times.ms >= current_setting('titan.limit_ms')::numeric), 'a reading passes the limit: ' || (select string_agg(sql || ' ' || shape_times.ms || ' ms', ', ') from shape_times where shape_times.ms >= current_setting('titan.limit_ms')::numeric);
  perform set_config('request.jwt.claims', json_build_object('sub', titan_load.account(1), 'role', 'authenticated')::text, true);
  v := public.titan_meme_seance_v1(); assert jsonb_array_length(v) = 5 and (v #>> '{0,total}')::integer = 10 and (v #>> '{0,done}')::integer > 0, 'the shapes were really read: ' || left(v::text, 300);
end $$;
\endif
-- 6. N9: the coach's board, every athlete in one read. Sixty is more than any offer gives: the places of this fictitious coach are raised here only.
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

-- 7. N6: two thousand accounts arrive in the Atlas with a previous adventure in every world. Every beacon lit is carried, a second visit changes nothing,
-- and the account with 3,000 sessions waits less than the others' limit. Skipped on a database that does not have the migration.
select to_regprocedure('public.titan_atlas_passage_v1(jsonb)') is not null as passage \gset
\if :passage
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.atlas', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
do $$
declare a record; r jsonb; t timestamptz; ms numeric; worst numeric := 0; total numeric := 0; people integer := 0; beacons integer := 0; before text; after text;
begin
  perform set_config('request.jwt.claims', '', true);
  select md5(string_agg(p::text, '|' order by p.user_id, p.world_id)) into before from public.adventure_progress p;
  for a in select id, n from titan_load.accounts where n <= 11 or n % 5 = 0 order by n loop
    perform set_config('request.jwt.claims', json_build_object('sub', a.id, 'role', 'authenticated')::text, true);
    t := clock_timestamp(); r := public.titan_atlas_v1(); ms := extract(epoch from clock_timestamp() - t) * 1000;
    worst := greatest(worst, ms); total := total + ms; people := people + 1;
    assert not exists (select 1 from public.adventure_progress p where p.user_id = a.id and p.world_id in ('aube', 'marees', 'forge', 'aurores')
      and coalesce((r #>> array['passage', 'mondes', p.world_id, 'n'])::integer, 0) not in (p.chapter - 1, p.chapter)), 'account ' || a.n || ' loses a beacon: ' || (r ->> 'passage');
    assert (select count(*) from jsonb_object_keys(r #> '{state,regions,aube,faits}') k where left(k, 7) = 'balise.') = coalesce((r #>> '{passage,mondes,aube,n}')::integer, 0), 'account ' || a.n || ': the map says the same';
    beacons := beacons + coalesce((select sum((m.value ->> 'n')::integer) from jsonb_each(r #> '{passage,mondes}') m), 0);
    if a.n % 50 = 0 then assert public.titan_atlas_v1() = r, 'account ' || a.n || ': a second visit changes nothing'; end if;
  end loop;
  select md5(string_agg(p::text, '|' order by p.user_id, p.world_id)) into after from public.adventure_progress p;
  assert before = after, 'the previous adventure did not move';
  assert worst < current_setting('titan.limit_ms')::numeric and beacons > people, 'the passage: ' || worst || ' ms';
  raise info 'passage: % comptes, % balises reprises, % ms en moyenne, % ms au pire', people, beacons, round(total / people, 1), round(worst);
end $$;
\endif

-- 8. F41: a drawing on every share, as heavy as the server allows (120 points). A page of twenty reads twenty shares, whatever the number of accounts, gives
-- the ones of accepted friends only, and has a known greatest weight. Skipped on a database that does not have the migration.
select to_regprocedure('public.titan_moment_traces_v1(uuid[])') is not null as traces \gset
\if :traces
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.traces_amis', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
select set_config('request.jwt.claims', '', true) \g /dev/null
update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || '{"age_band": "15+"}';
set local session_replication_role = replica;
insert into private.titan_moment_traces(moment_id, user_id, log_id, route_id, shape, age_said)
  select m.id, m.user_id, l.id, gen_random_uuid(), d.shape, private.titan_trace_age_v1(m.user_id) from public.titan_moments m
    join lateral (select id from public.training_logs where user_id = m.user_id and archived_at is null limit 1) l on true
    cross join (select jsonb_build_object('v', 1, 'w', 1000, 'h', 1000, 'lines', jsonb_build_array(jsonb_agg(100 + (i * 37) % 900 order by i))) as shape from generate_series(1, 240) i) d;
set local session_replication_role = origin;
analyze private.titan_moment_traces;
do $$
declare a integer; me uuid; page uuid[]; expected bigint; r jsonb; before bigint; n bigint; ms numeric; worst numeric := 0; weight integer := 0; heaviest integer;
begin
  select max(octet_length(shape::text)) into heaviest from private.titan_moment_traces;
  foreach a in array array[1, 11, 500, 7777] loop
    me := titan_load.account(a);
    -- The most recent of the friends' shares, private and put away ones included, then those of people who are not friends.
    select array_agg(id) into page from (select m.id from public.titan_moments m left join private.titan_friend_ids(me) f(id) on f.id = m.user_id order by (f.id is null), m.created_at desc limit 20) x;
    -- An author whose sessions are all put away has nothing to draw.
    select count(*) into expected from public.titan_moments m join private.titan_moment_traces t on t.moment_id = m.id where m.id = any (page) and not m.hidden and (m.user_id = me or (m.visibility = 'friends' and m.user_id in (select id from private.titan_friend_ids(me))));
    perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
    before := titan_load.rows_read('public.titan_moments'); r := public.titan_moment_traces_v1(page); n := titan_load.rows_read('public.titan_moments') - before;
    assert (select count(*) from jsonb_object_keys(r)) = expected, 'account ' || a || ' reads ' || (select count(*) from jsonb_object_keys(r)) || ' drawings, ' || expected || ' expected';
    assert n <= 40, 'account ' || a || ' reads ' || n || ' shares for a page of 20';
    ms := titan_load.time_read(a, format('public.titan_moment_traces_v1(%L::uuid[])', page));
    worst := greatest(worst, ms); weight := greatest(weight, octet_length(r::text));
  end loop;
  assert worst < current_setting('titan.limit_ms')::numeric and weight > 5 * heaviest and weight <= 20 * (2048 + 45), 'a page of drawings: ' || worst || ' ms, ' || weight || ' bytes';
  raise info 'drawings: % dessins de % octets ; une page de vingt en % ms au pire, % octets', (select count(*) from private.titan_moment_traces), heaviest, worst, weight;
end $$;
\endif
rollback;
