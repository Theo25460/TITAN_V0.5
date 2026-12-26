-- F4: the shared totals (world goal, common quest, factions, expedition, end of a season). Small groups are counted live, exactly as before;
-- larger ones read a total that a task computes every 15 minutes for EVERY member. Synthetic accounts, full rollback.
begin;
create function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', case when p is null then '{}' else json_build_object('sub', p, 'role', 'authenticated')::text end, true) $$;
-- What the members of a group did, one member after the other: the reading of before F4, without its limit of 5,000.
create function pg_temp.slow(p_table regclass, p_where text, p_from date, p_to date, p_since text default 'm.joined_at') returns numeric language plpgsql as $$
declare v numeric; begin
  execute format('select coalesce(sum(d.minutes), 0) from %s m cross join lateral private.titan_day_totals(m.user_id, $1, $2, %s) d where %s', p_table, p_since, p_where) into v using p_from, p_to;
  return v; end $$;

create temp table people as select n, gen_random_uuid() as id from generate_series(1, 230) n;
grant select on people to authenticated;
do $$
declare
  today date := (now() at time zone 'Europe/Paris')::date; monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
begin
  assert not has_table_privilege('authenticated', 'private.titan_shared_totals', 'select') and not has_table_privilege('anon', 'private.titan_shared_totals', 'select'), 'the totals are not readable directly';
  assert not has_function_privilege('authenticated', 'private.titan_shared_totals_refresh_v1()', 'execute') and not has_function_privilege('anon', 'private.titan_shared_totals_refresh_v1()', 'execute'), 'the task is closed to the API';
  assert (select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_schema = 'private' and table_name = 'titan_shared_totals')
    = 'kind,key,starts_on,minutes,members,computed_at,took_ms', 'sums only: no account in the table';
  set local session_replication_role = replica;
  delete from private.titan_world_goals; delete from private.titan_common_quests; delete from private.titan_seasons; delete from private.titan_faction_members; delete from public.titan_expeditions;
  delete from private.titan_shared_totals;
  insert into auth.users (id, raw_user_meta_data) select id, '{}' from people;
  insert into public.profiles (id, username, friend_code, created_at) select id, 'Fictif ' || n, 'TN-' || translate(lpad(n::text, 6, '0'), '01', 'YZ'), now() - interval '90 days' from people;
  insert into private.titan_world_goals (id, starts_on, ends_on, title, level1, level2, level3) values ('00f40000-0000-4000-8001-000000000001', today - 20, today + 6, 'But fictif', 1000, 5000, 900000);
  insert into private.titan_common_quests (id, week_start, title, target_minutes) values ('00f40000-0000-4000-8001-000000000002', monday, 'Quete fictive', 100000);
  insert into public.titan_expeditions (id, title, story, guardian, starts_at, ends_at, collective_goal, personal_days, personal_minutes, daily_cap, reward_title, published, day_rule) values
    ('essai-un', 'Expedition un', 'Une expedition fictive', 'Essai', now() - interval '20 days', now() + interval '5 days', 9000, 3, 60, 60, 'Essai', true, 2),
    ('essai-deux', 'Expedition deux', 'Une expedition fictive', 'Essai', now() - interval '60 days', now() - interval '30 days', 9000, 3, 60, 120, 'Essai', true, 1);
  insert into private.titan_seasons (id, name, starts_on) values ('00f40000-0000-4000-8001-000000000003', 'Saison fictive', monday - 56);
  -- The shapes a real journal holds: other time zones, no zone, a wrong one, set aside, archived, imported, held, two sessions a day, a day over the cap.
  insert into public.training_logs (id, user_id, sport, val, unit, xp, date, created_at, status, is_suspicious, archived_at, details)
    select gen_random_uuid(), p.id, case when k % 3 = 0 then 'yoga' else 'running' end, 5 + k % 7, case when k % 3 = 0 then 'min' else 'km' end, 10,
           now() - (k * 37 + p.n % 24) * interval '1 hour', now() - (k * 37 + p.n % 24) * interval '1 hour' + interval '5 minutes',
           case when (p.n + k) % 29 = 0 then 'pending_review' else 'valid' end, (p.n + k) % 31 = 0, case when (p.n + k) % 37 = 0 then now() end,
           jsonb_strip_nulls(jsonb_build_object('serverReward', (p.n + k) % 23 <> 0, 'historical', case when (p.n + k) % 41 = 0 then true end,
             'timezone', (array['Europe/Paris', 'America/Montreal', 'Pacific/Auckland', null, 'pas/un/fuseau', 'Etc/GMT+12'])[1 + (p.n + k) % 6],
             'duration', 20 + (p.n * k) % 90, 'effort', jsonb_build_object('minutes', 20 + (p.n * k) % 90, 'effort_minutes',
               case when (p.n + k) % 43 = 0 then to_jsonb('texte'::text) when (p.n + k) % 47 = 0 then to_jsonb('33.5'::text) else to_jsonb(20.5 + (p.n * k) % 90) end)))
      from people p cross join generate_series(0, 38) k;
  insert into private.titan_reward_holds (log_id, user_id, xp, credits, release_at, status, settled_at)
    select id, user_id, 1, 1, now(), case when abs(hashtext(id::text)) % 2 = 0 then 'held' else 'released' end, case when abs(hashtext(id::text)) % 2 = 0 then null else now() end
      from public.training_logs where user_id in (select id from people) and abs(hashtext(id::text)) % 11 = 0;
  set local session_replication_role = origin;
end $$;

-- p_count members in every group, joined at different dates.
create function pg_temp.join_all(p_count integer) returns void language plpgsql as $$
begin
  set local session_replication_role = replica;
  delete from private.titan_world_goal_members; delete from private.titan_common_quest_members; delete from private.titan_faction_members; delete from public.titan_expedition_members; delete from private.titan_season_members;
  insert into private.titan_world_goal_members (goal_id, user_id, joined_at) select '00f40000-0000-4000-8001-000000000001', id, now() - (n % 20) * interval '1 day' from people where n <= p_count;
  insert into private.titan_common_quest_members (quest_id, user_id, joined_at) select '00f40000-0000-4000-8001-000000000002', id, now() - (n % 9) * interval '1 day' from people where n <= p_count;
  -- One faction only: it is the size of ONE group that decides.
  insert into private.titan_faction_members (user_id, faction_key, joined_at) select id, case when n <= 4 then 'forge' else 'aube' end, now() - (n % 30) * interval '1 day' from people where n <= p_count;
  insert into public.titan_expedition_members (expedition_id, user_id, joined_at) select e, id, now() - (n % 70) * interval '1 day' from people cross join unnest(array['essai-un', 'essai-deux']) e where n <= p_count;
  insert into private.titan_season_members (season_id, user_id, joined_at) select '00f40000-0000-4000-8001-000000000003', id, now() - interval '60 days' + (n % 9) * interval '1 day' from people where n <= p_count;
  set local session_replication_role = origin;
end $$;
create function pg_temp.minutes(p_faction text) returns integer language sql as $$
  select (f ->> 'minutes')::integer from jsonb_array_elements(public.titan_faction_v1() -> 'factions') f where f ->> 'key' = p_faction $$;

-- 1. A small group: counted at the reading, the same figures as one member after the other, and a session counts at once.
do $$
declare
  me uuid := (select id from people where n = 10); today date := (now() at time zone 'Europe/Paris')::date; monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  r jsonb; before integer; expected numeric; e record;
begin
  perform pg_temp.join_all(60);
  perform private.titan_shared_totals_refresh_v1();
  assert not exists (select 1 from private.titan_shared_totals), 'nothing is stored for groups of 200 members or fewer';
  perform pg_temp.as_user(me);
  r := public.titan_world_goal_v1();
  expected := pg_temp.slow('private.titan_world_goal_members', 'true', today - 20, today + 7);
  assert (r ->> 'minutes')::numeric = round(expected) and expected > 1000 and (r ->> 'members')::integer = 60 and (r ->> 'joined')::boolean and (r ->> 'level')::integer >= 1, 'world goal: ' || r::text || ' for ' || expected;
  assert (r ->> 'mine')::numeric = round(pg_temp.slow('private.titan_world_goal_members', format('m.user_id = %L', me), today - 20, today + 7)), 'my share: ' || r::text;
  r := public.titan_common_quest_v1();
  assert (r ->> 'minutes')::numeric = round(pg_temp.slow('private.titan_common_quest_members', 'true', monday, monday + 7)) and (r ->> 'members')::integer = 60, 'common quest: ' || r::text;
  assert pg_temp.minutes('aube') = pg_temp.slow('private.titan_faction_members', $q$m.faction_key = 'aube'$q$, monday, monday + 7, format('greatest(m.joined_at, %L::timestamptz)', (monday::timestamp at time zone 'Europe/Paris') - interval '1 day'))::integer, 'faction';
  assert pg_temp.minutes('forge') is null, 'four members: neither the number nor the minutes are shown';
  for e in select * from public.titan_expeditions loop
    r := public.titan_expedition_board(e.id);
    select sum(d.minutes) into expected from public.titan_expedition_members m cross join lateral private.titan_expedition_member(e.id, m.user_id) d where m.expedition_id = e.id;
    assert (r ->> 'collective_minutes')::numeric = round(expected) and expected > 0 and (r ->> 'participants')::integer = 60, 'expedition ' || e.id || ': ' || (r - 'story')::text || ' for ' || expected;
  end loop;
  -- A session just recorded.
  before := (public.titan_world_goal_v1() ->> 'minutes')::integer;
  delete from public.training_logs where user_id = me and date > now() - interval '3 days';
  before := (public.titan_world_goal_v1() ->> 'minutes')::integer;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details) values (me, 'yoga', 30, 'min', 10, now(), '{"serverReward":true,"effort":{"effort_minutes":40}}');
  assert (public.titan_world_goal_v1() ->> 'minutes')::integer - before between 39 and 41, 'counted at once';
end $$;

-- 2. More than 200 members: the task computes, for everyone; the reading does not count again; my own share stays exact.
do $$
declare
  me uuid := (select id from people where n = 230); today date := (now() at time zone 'Europe/Paris')::date; monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  r jsonb; k jsonb; expected numeric; live jsonb; n integer;
begin
  perform pg_temp.join_all(230);
  perform pg_temp.as_user(me);
  live := public.titan_world_goal_v1();
  expected := pg_temp.slow('private.titan_world_goal_members', 'true', today - 20, today + 7);
  assert (live ->> 'minutes')::numeric = round(expected), 'before the first pass of the task, the total is counted at the reading, never a zero: ' || live::text;
  r := private.titan_shared_totals_refresh_v1();
  -- World goal, quest, the only large faction, two expeditions.
  assert (r ->> 'totals')::integer = 5 and (r ->> 'failed')::integer = 0 and (select count(*) from private.titan_shared_totals) = 5, 'the task: ' || r::text;
  assert (select minutes from private.titan_shared_totals where kind = 'world_goal') = expected and (select members from private.titan_shared_totals where kind = 'world_goal') = 230, 'every member counts';
  k := public.titan_world_goal_v1();
  assert k = live, 'the same answer, read from the table: ' || k::text;
  assert (public.titan_common_quest_v1() ->> 'minutes')::numeric = round(pg_temp.slow('private.titan_common_quest_members', 'true', monday, monday + 7)), 'common quest';
  assert pg_temp.minutes('aube') = pg_temp.slow('private.titan_faction_members', $q$m.faction_key = 'aube'$q$, monday, monday + 7, format('greatest(m.joined_at, %L::timestamptz)', (monday::timestamp at time zone 'Europe/Paris') - interval '1 day'))::integer, 'faction';
  select sum(d.minutes) into expected from public.titan_expedition_members m cross join lateral private.titan_expedition_member('essai-deux', m.user_id) d where m.expedition_id = 'essai-deux';
  assert (public.titan_expedition_board('essai-deux') ->> 'collective_minutes')::numeric = round(expected), 'expedition with the older rule of days';

  -- The total waits for the next pass, my share does not.
  delete from public.training_logs where user_id = me and date > now() - interval '3 days';
  insert into public.training_logs (user_id, sport, val, unit, xp, date, details) values (me, 'yoga', 30, 'min', 10, now(), '{"serverReward":true,"effort":{"effort_minutes":40}}');
  k := public.titan_world_goal_v1();
  assert k ->> 'minutes' = live ->> 'minutes', 'the shared total is the one of the last pass';
  assert (k ->> 'mine')::numeric = round(pg_temp.slow('private.titan_world_goal_members', format('m.user_id = %L', me), today - 20, today + 7)), 'my share is exact at once: ' || k::text;
  perform private.titan_shared_totals_refresh_v1();
  assert (public.titan_world_goal_v1() ->> 'minutes')::numeric = round(pg_temp.slow('private.titan_world_goal_members', 'true', today - 20, today + 7)), 'exact again after the pass';
  -- A total can never be smaller than what I brought.
  update private.titan_shared_totals set minutes = 1;
  k := public.titan_world_goal_v1();
  assert (k ->> 'minutes')::integer >= (k ->> 'mine')::integer and (k ->> 'mine')::integer > 1, 'the total holds at least my share: ' || k::text;
  -- The total of another week is never shown for this one.
  update private.titan_shared_totals set starts_on = starts_on - 7, minutes = 999999 where kind = 'faction';
  assert pg_temp.minutes('aube') < 999999, 'last week is over';
  -- An expedition finished for more than two days is computed again once a day, not every 15 minutes.
  perform private.titan_shared_totals_refresh_v1();
  update private.titan_shared_totals set minutes = 7 where key in ('essai-un', 'essai-deux');
  perform private.titan_shared_totals_refresh_v1();
  assert (select minutes from private.titan_shared_totals where key = 'essai-deux') = 7 and (select minutes from private.titan_shared_totals where key = 'essai-un') > 7, 'only the running one';
  update private.titan_shared_totals set computed_at = now() - interval '25 hours' where key = 'essai-deux';
  perform private.titan_shared_totals_refresh_v1();
  assert (select minutes from private.titan_shared_totals where key = 'essai-deux') = expected, 'the next day';
  -- The group falls back under the threshold: live again.
  perform pg_temp.join_all(200);
  update private.titan_shared_totals set minutes = 999999;
  perform pg_temp.as_user((select id from people where people.n = 10));
  assert (public.titan_world_goal_v1() ->> 'minutes')::numeric = round(pg_temp.slow('private.titan_world_goal_members', 'true', today - 20, today + 7)), '200 members: counted at the reading';
end $$;

-- 3. The end of a season: the task writes the results; a player who opens the screen does not do it for everyone.
do $$
declare
  me uuid := (select id from people where n = 230); r jsonb; s private.titan_seasons%rowtype; bad integer;
begin
  perform pg_temp.join_all(230);
  update private.titan_seasons set closed_at = null, result = null;
  select * into s from private.titan_seasons where id = '00f40000-0000-4000-8001-000000000003';
  assert s.ends_on < current_date - 2 and s.closed_at is null, 'an ended season, not closed yet';
  perform private.titan_shared_totals_refresh_v1();
  select * into s from private.titan_seasons where id = s.id;
  assert s.closed_at is not null and (s.result ->> 'participants')::integer = 230, 'closed by the task: ' || to_jsonb(s)::text;
  select count(*) into bad from private.titan_season_members m
    cross join lateral (select coalesce(round(sum(d.minutes))::integer, 0) as minutes, count(*) filter (where d.active)::integer as days from private.titan_day_totals(m.user_id, s.starts_on, s.ends_on + 1, m.joined_at) d) x
   where m.season_id = s.id and (m.final_minutes, m.final_days) is distinct from (x.minutes, x.days);
  assert bad = 0, bad || ' results differ from one member after the other';
  assert (s.result ->> 'minutes')::integer = (select sum(final_minutes) from private.titan_season_members where season_id = s.id) and (s.result ->> 'minutes')::integer > 1000, 'the sum of the results';
  perform pg_temp.as_user(me);
  r := public.titan_season_v1();
  assert r -> 'current' = 'null'::jsonb and (r #>> '{archive,0,mine,minutes}')::integer = (select final_minutes from private.titan_season_members where season_id = s.id and user_id = me), 'read by a player: ' || r::text;
  -- The task has stopped for days: the reading still closes the season, with the same results.
  create temp table by_task on commit drop as select user_id, final_minutes, final_days from private.titan_season_members where season_id = s.id;
  update private.titan_seasons set closed_at = null, result = null where id = s.id;
  update private.titan_season_members set final_minutes = null, final_days = null where season_id = s.id;
  assert public.titan_season_v1() = r, 'closed by a reading';
  assert not exists ((table by_task) except (select user_id, final_minutes, final_days from private.titan_season_members where season_id = s.id)), 'with the same results';
end $$;

-- The first hours after a season: a large one is left to the task, a small one is closed by the first reading. The clock of the reading alone is moved.
create schema clock;
create function clock.now() returns timestamptz language sql stable as $$ select current_setting('titan.clock')::timestamptz $$;
alter function public.titan_season_v1() set search_path = clock, pg_catalog, public, pg_temp;
do $$
declare s private.titan_seasons%rowtype; midnight timestamptz;
begin
  select * into s from private.titan_seasons where id = '00f40000-0000-4000-8001-000000000003';
  midnight := (s.ends_on + 1)::timestamp at time zone 'Europe/Paris';
  perform pg_temp.join_all(201); update private.titan_seasons set closed_at = null, result = null;
  perform set_config('titan.clock', (midnight + interval '3 hours')::text, true); perform public.titan_season_v1();
  assert (select closed_at is null from private.titan_seasons where id = s.id), '201 members: a player does not count for everyone';
  perform set_config('titan.clock', (midnight + interval '16 hours')::text, true); perform public.titan_season_v1();
  assert (select closed_at is not null from private.titan_seasons where id = s.id), 'the task did not come: the reading closes it';
  perform pg_temp.join_all(200); update private.titan_seasons set closed_at = null, result = null;
  perform set_config('titan.clock', (midnight + interval '3 hours')::text, true); perform public.titan_season_v1();
  assert (select closed_at is not null from private.titan_seasons where id = s.id), '200 members: closed by the first reading, as before';
end $$;
rollback;
