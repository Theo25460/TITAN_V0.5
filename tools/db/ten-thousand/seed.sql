-- Fictitious accounts for the permanent 10,000-account test (F4). Disposable database only: tools/db/ten-thousand/run.sh refuses any other.
-- Everything is generated from the account number, so two runs give the same players, the same sessions and the same totals.
-- psql variables: accounts (10000), sessions (24 on average for each account), heavy (3000 sessions for ten accounts).
-- Rows are written as the server writes them (same JSON as titan_submit_training_session); triggers are off during the load
-- because they would replay what the rows already hold.
\set ON_ERROR_STOP on
set session_replication_role = replica;
set synchronous_commit = off;
set jit = off;

create schema if not exists titan_load;

-- A stable pseudo-random number between 0 and 1 for (account, purpose).
create or replace function titan_load.r(p_n bigint, p_seed bigint) returns double precision language sql immutable parallel safe as
$$ select ((hashint8extended(p_n * 7919 + p_seed, 20270105) & 2147483647)::double precision) / 2147483648.0 $$;
create or replace function titan_load.account(p_n bigint) returns uuid language sql immutable parallel safe as
$$ select ('00f40000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create or replace function titan_load.guild(p_n bigint) returns uuid language sql immutable parallel safe as
$$ select ('00f40000-0000-4000-9000-' || lpad(p_n::text, 12, '0'))::uuid $$;

create table titan_load.accounts as
  select n, titan_load.account(n) as id,
         -- Between 35 and 200 days old.
         now() - interval '35 days' - titan_load.r(n, 1) * interval '165 days' as created_at,
         case when n <= 10 then :heavy
              -- One account in five barely trains, one in five trains a lot.
              when titan_load.r(n, 2) < 0.2 then (titan_load.r(n, 3) * 4)::int
              when titan_load.r(n, 2) > 0.8 then (:sessions * (1.5 + titan_load.r(n, 3)))::int
              else (:sessions * (0.5 + titan_load.r(n, 3) * 0.75))::int end as sessions,
         case when titan_load.r(n, 4) < 0.88 then 'Europe/Paris' when titan_load.r(n, 4) < 0.93 then 'America/Montreal'
              when titan_load.r(n, 4) < 0.97 then 'Indian/Reunion' when titan_load.r(n, 4) < 0.985 then 'Pacific/Auckland' end as zone
    from generate_series(1, :accounts) n;
alter table titan_load.accounts add primary key (n);

insert into auth.users(id, aud, role, raw_user_meta_data, created_at, updated_at)
  select id, 'authenticated', 'authenticated', '{}', created_at, created_at from titan_load.accounts;
insert into public.profiles(id, username, level, xp, credits, friend_code, total_sessions, created_at, updated_at, last_seen_at, privacy)
  select id, 'Fictif ' || n, 1 + (titan_load.r(n, 5) * 40)::int, (titan_load.r(n, 6) * 500)::int, (titan_load.r(n, 7) * 3000)::int,
         'TN-' || translate(upper(lpad(to_hex(n), 6, '0')), '01', 'YZ'), sessions, created_at, created_at, now() - titan_load.r(n, 8) * interval '40 days',
         jsonb_build_object('showStats', titan_load.r(n, 9) < 0.4, 'publicProfile', titan_load.r(n, 10) < 0.3,
                            'friendRankings', titan_load.r(n, 11) < 0.3, 'socialPresence', titan_load.r(n, 12) < 0.3)
    from titan_load.accounts;
insert into public.adventure_profiles(user_id, avatar, selected_world, revision)
  select id, (array['scout','ranger','keeper'])[1 + (n % 3)], 'aube', 1 from titan_load.accounts;

-- Sessions: spread over the last 84 days (three years for the ten heavy accounts), one or two on the same day now and then.
create table titan_load.sessions as
  select a.n, a.id as user_id, g.k,
         ('00f4' || lpad(to_hex(g.k), 4, '0') || '-0000-4000-a000-' || lpad(a.n::text, 12, '0'))::uuid as id,
         ('00f4' || lpad(to_hex(g.k), 4, '0') || '-0000-4000-b000-' || lpad(a.n::text, 12, '0'))::uuid as event_id,
         now() - interval '5 minutes' - (case when a.n <= 10 then titan_load.r(a.n * 100000 + g.k, 20) * interval '1090 days'
              else titan_load.r(a.n * 100000 + g.k, 20) * least(interval '84 days', now() - a.created_at) end) as at,
         (20 + titan_load.r(a.n * 100000 + g.k, 21) * 75)::int as minutes,
         round((0.7 + titan_load.r(a.n * 100000 + g.k, 22) * 0.6)::numeric, 2) as intensity,
         1 + (titan_load.r(a.n * 100000 + g.k, 23) * 5)::int as s,
         titan_load.r(a.n * 100000 + g.k, 24) as fate,
         a.zone
    from titan_load.accounts a cross join lateral generate_series(1, a.sessions) g(k);

insert into public.training_logs(id, user_id, sport, category, val, unit, xp, date, details, status, is_suspicious, client_event_id, created_at, archived_at)
  select s.id, s.user_id, p.sport, 'endurance', case when p.unit = 'km' then round((s.minutes * p.speed / 60.0)::numeric, 1) else s.minutes end, p.unit,
         round(s.minutes * s.intensity * 10)::int, s.at,
         jsonb_strip_nulls(jsonb_build_object(
           'bio', jsonb_build_object('rpe', 4 + s.s % 5, 'sleep', 3, 'feeling', 4),
           'note', case when s.k % 3 = 0 then 'Sortie fictive numero ' || s.k || ', bonnes jambes.' end,
           'val2', s.minutes, 'source', 'web', 'credits', round(s.minutes * s.intensity), 'surface', 'road', 'duration', s.minutes, 'timezone', s.zone,
           'effort', jsonb_build_object('xp', round(s.minutes * s.intensity * 10), 'rpe', 4 + s.s % 5, 'counted', s.minutes, 'minutes', s.minutes, 'profile', p.sport,
                                        'version', 'sport-effort-v300', 'estimated', false, 'intensity', s.intensity, 'effort_minutes', round(s.minutes * s.intensity, 1)),
           'dailyXpCap', 1800, 'historical', s.fate > 0.97, 'creditRatio', 0.1, 'dailyCapped', false, 'requestedXp', round(s.minutes * s.intensity * 10),
           'sessionType', 'endurance', 'weeklyXpCap', 9600, 'serverReward', s.fate <= 0.97, 'weeklyCapped', false, 'serverVersion', 'sport-effort-v300',
           'balanceProfile', p.sport, 'rewardEligible', true, 'client_event_id', s.event_id, 'weeklyCreditCap', 1800,
           'requestedCredits', round(s.minutes * s.intensity), 'weeklyXpRemaining', 9006, 'weeklyCreditsRemaining', 1741)),
         case when s.fate < 0.005 then 'pending_review' else 'valid' end, s.fate between 0.005 and 0.015, s.event_id,
         case when s.fate > 0.97 then s.at + interval '20 days' * titan_load.r(s.n * 100000 + s.k, 25) else s.at + interval '4 minutes' end,
         case when s.fate between 0.015 and 0.03 then s.at + interval '1 day' end
    from titan_load.sessions s
    join (values (1, 'running', 'km', 10.0), (2, 'cycling', 'km', 24.0), (3, 'muscu_gym', 'min', 0.0), (4, 'swimming', 'min', 0.0),
                 (5, 'yoga', 'min', 0.0), (6, 'running', 'km', 9.0)) p(s, sport, unit, speed) on p.s = s.s;
insert into public.training_receipts(user_id, client_event_id, request, response, created_at)
  select l.user_id, l.client_event_id,
         jsonb_build_object('sport', l.sport, 'category', l.category, 'val', l.val, 'unit', l.unit, 'date', l.date,
           'details', jsonb_strip_nulls(jsonb_build_object('client_event_id', l.client_event_id, 'duration', l.details -> 'duration', 'val2', l.details -> 'val2',
             'timezone', l.details -> 'timezone', 'source', 'web', 'note', l.details -> 'note', 'elevation', 80, 'bio', l.details -> 'bio', 'surface', 'road', 'sessionType', 'endurance'))),
         jsonb_build_object('log_id', l.id, 'xp', l.xp, 'credits', l.details -> 'credits', 'credits_after', 509, 'xp_after', 94, 'level_after', 2, 'level_bonus', 0,
           'leveled_up', 0, 'requested_xp', l.xp, 'requested_credits', l.details -> 'credits', 'weekly_xp_remaining', 9006, 'weekly_credits_remaining', 1741,
           'server_version', 'sport-effort-v300', 'reward_held', false, 'held_xp', 0, 'held_credits', 0, 'release_at', null),
         l.created_at
    from public.training_logs l;
-- One reward in a hundred was once held, half of them are still waiting.
insert into private.titan_reward_holds(log_id, user_id, xp, credits, release_at, status, settled_at, created_at)
  select l.id, l.user_id, l.xp, 50, l.created_at + interval '72 hours', case when hashtext(l.id::text) % 2 = 0 then 'held' else 'released' end,
         case when hashtext(l.id::text) % 2 = 0 then null else l.created_at + interval '72 hours' end, l.created_at
    from public.training_logs l where abs(hashtext(l.id::text)) % 100 = 7 or abs(hashtext(l.id::text)) % 100 = 8;

-- Everyone in the shared goals, at different dates.
insert into private.titan_world_goals(id, starts_on, ends_on, title, detail, level1, level2, level3)
  values ('00f40000-0000-4000-8001-000000000001', current_date - 21, current_date + 6, 'But fictif', 'Essai', 1000000, 4000000, 10000000);
insert into private.titan_world_goal_members(goal_id, user_id, joined_at)
  select '00f40000-0000-4000-8001-000000000001', id, now() - titan_load.r(n, 30) * interval '21 days' from titan_load.accounts;
insert into private.titan_common_quests(id, week_start, title, detail, target_minutes)
  values ('00f40000-0000-4000-8001-000000000002', date_trunc('week', now() at time zone 'Europe/Paris')::date, 'Quete fictive', 'Essai', 1000000);
insert into private.titan_common_quest_members(quest_id, user_id, joined_at)
  select '00f40000-0000-4000-8001-000000000002', id, date_trunc('week', now()) - interval '2 days' * titan_load.r(n, 31) from titan_load.accounts;
insert into private.titan_faction_members(user_id, faction_key, joined_at)
  select id, (array['aube','forge','sentier'])[1 + (n % 3)], now() - titan_load.r(n, 32) * interval '60 days' from titan_load.accounts;
update public.titan_expeditions set published = false;
insert into public.titan_expeditions(id, title, story, guardian, starts_at, ends_at, collective_goal, personal_days, personal_minutes, daily_cap, reward_title, published, day_rule)
  values ('essai-fictif', 'Expedition fictive', 'Une expedition d''essai.', 'Essai', now() - interval '20 days', now() + interval '15 days', 90000, 12, 600, 90, 'Essai', true, 2);
insert into public.titan_expedition_members(expedition_id, user_id, joined_at)
  select 'essai-fictif', id, now() - titan_load.r(n, 33) * interval '20 days' from titan_load.accounts;
-- Over since a week at least: on a Monday morning, a season that ended the day before is not over everywhere yet.
insert into private.titan_seasons(id, name, starts_on) values ('00f40000-0000-4000-8001-000000000003', 'Saison fictive', date_trunc('week', now())::date - 35);
insert into private.titan_season_members(season_id, user_id, joined_at)
  select '00f40000-0000-4000-8001-000000000003', id, now() - titan_load.r(n, 34) * interval '30 days' from titan_load.accounts;
insert into private.titan_ranking_optin(user_id, since) select id, now() - interval '20 days' from titan_load.accounts;

-- Four friends each on average, two hundred for account 11, a few refused or blocked.
insert into public.friendships(id, user_id_1, user_id_2, status, created_at)
  select gen_random_uuid(), titan_load.account(a), titan_load.account(b), case when titan_load.r(a * 31 + b, 40) < 0.93 then 'accepted' else 'pending' end,
         now() - titan_load.r(a * 31 + b, 41) * interval '90 days'
    from (select distinct least(a, b) as a, greatest(a, b) as b
            from (select n as a, 1 + (n + (1 + titan_load.r(n * 10 + k, 42) * 400)::int) % :accounts as b from generate_series(1, :accounts) n cross join generate_series(1, 4) k
                  union all select 11, 100 + k from generate_series(1, 200) k where 100 + k <= :accounts) e
           where a <> b) f;
insert into public.titan_user_blocks(blocker_id, blocked_id)
  select user_id_1, user_id_2 from public.friendships where status = 'accepted' and hashtext(user_id_1::text || user_id_2::text) % 97 = 0;

insert into public.guilds(id, name, owner_id, code, created_at)
  select titan_load.guild(g), 'Guilde fictive ' || g, titan_load.account((g - 1) * 20 + 1), 'GF' || lpad(g::text, 6, '0'), now() - interval '40 days' from generate_series(1, :accounts / 20) g;
insert into public.guild_members(guild_id, user_id, role, joined_at)
  select titan_load.guild((n - 1) / 20 + 1), id, case when (n - 1) % 20 = 0 then 'owner' else 'member' end, now() - interval '30 days' from titan_load.accounts where n <= (:accounts / 20) * 20;
update public.profiles p set guild_id = m.guild_id from public.guild_members m where m.user_id = p.id;

insert into public.titan_moments(user_id, kind, title, detail, sport, visibility, hidden, created_at)
  select a.id, 'session', 'Moment fictif ' || k, 'Essai', 'running', case when titan_load.r(a.n * 10 + k, 50) < 0.85 then 'friends' else 'private' end, titan_load.r(a.n * 10 + k, 51) < 0.02,
         now() - titan_load.r(a.n * 10 + k, 52) * interval '33 days'
    from titan_load.accounts a cross join generate_series(1, 3) k;
insert into public.titan_moment_cheers(moment_id, user_id)
  select m.id, f.user_id_2 from public.titan_moments m join public.friendships f on f.user_id_1 = m.user_id and f.status = 'accepted' where m.visibility = 'friends' and hashtext(m.id::text) % 3 = 0
  on conflict do nothing;

insert into public.adventure_progress(user_id, world_id, chapter, route, timezone, started_at, quest_profile, main_objective)
  select a.id, w.id, 1 + (a.n % 9)::int, case when a.n % 4 = 0 then 'journal' else 'rhythm' end, 'Europe/Paris', now() - interval '21 days' * titan_load.r(a.n, 60),
         '{"daysTarget":3,"effortTarget":120}'::jsonb, '{"days":3,"effort":150}'::jsonb
    from titan_load.accounts a cross join public.adventure_worlds w;

reset session_replication_role;
analyze;
