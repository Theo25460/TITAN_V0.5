-- Mission R4 — what the counters do with the day of a session (sql/tests/300_session_day.sql holds the rule itself): the case of the audit
-- (Martinique, three evenings), the ten minutes, the weekly ceiling, results frozen too early, titles never taken back. Full rollback.
begin;
create or replace function pg_temp.player() returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid();
begin insert into auth.users(id, raw_user_meta_data) values (u, '{}'); return u; end $f$;
create or replace function pg_temp.session(u uuid, at timestamptz, zone text, minutes numeric, sport text default 'yoga', more jsonb default '{}') returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid();
begin
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, created_at)
  values (v, u, sport, minutes, 'min', 10, at, jsonb_build_object('serverReward', true, 'timezone', zone, 'duration', minutes,
    'effort', jsonb_build_object('minutes', minutes, 'effort_minutes', minutes)) || more, at);
  return v;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;

-- 1. The case of the audit: Tuesday, Thursday and Sunday at 21:30 in Martinique, three days aimed at. Paris is on Monday when the third starts.
do $$
declare u uuid := pg_temp.player(); r jsonb;
begin
  update public.profiles set game_state = jsonb_build_object('user', jsonb_build_object('weeklyGoalSessions', 3)) where id = u;
  perform pg_temp.session(u, '2026-01-07T01:30:00Z', 'America/Martinique', 40), pg_temp.session(u, '2026-01-09T01:30:00Z', 'America/Martinique', 40),
    pg_temp.session(u, '2026-01-12T01:30:00Z', 'America/Martinique', 40);
  r := private.titan_cadence_week(u, date '2026-01-05');
  assert (r->>'days')::int = 3 and (r->>'held')::boolean, 'three days held, as on the screen: ' || r::text;
  assert (private.titan_cadence_week(u, date '2026-01-12')->>'days')::int = 0, 'and nothing slips into the next week';
  assert private.titan_user_zone(u) = 'America/Martinique', 'the clock of a player is the one of their last session';
  perform pg_temp.session(u, '2026-01-13T10:00:00Z', null, 40);
  assert private.titan_user_zone(u) = 'America/Martinique', 'a session without a zone (an import) does not move that clock';
  assert private.titan_user_zone(pg_temp.player()) = 'Europe/Paris', 'Paris without any session';
end $$;

-- 2. Ten minutes: the same threshold for the cadence, the quests, a challenge, a pace; minutes add up over the day.
do $$
declare u uuid := pg_temp.player(); c uuid; v integer; t date := (now() at time zone 'Europe/Paris')::date; h timestamptz := (((now() at time zone 'Europe/Paris')::date - 3)::timestamp + interval '10 hours') at time zone 'Europe/Paris';
begin
  perform pg_temp.session(u, h, 'Europe/Paris', 9);                                    -- a day of nine minutes
  perform pg_temp.session(u, h - interval '1 day', 'Europe/Paris', 5), pg_temp.session(u, h - interval '1 day' + interval '6 hours', 'Europe/Paris', 5);
  perform pg_temp.session(u, h - interval '2 days', 'Europe/Paris', 30);
  assert (select array_agg(d.active order by d.day) from private.titan_day_totals(u, t - 10, t) d) = array[true, true, false], 'thirty minutes, twice five, nine';
  assert (select sum(d.minutes) from private.titan_effort_days(u, now() - interval '10 days', now(), '-infinity') d) = 49, 'a short day still adds its effort';
  assert (private.titan_practice_30d(u)->>'days')::int = 2 and (private.titan_practice_30d(u)->>'minutes')::int = 49, 'pace: two active days, all the minutes';
  assert (select active_days from private.titan_fair_score(u)) = 2, 'and the fair score';
  assert private.titan_active_day_count(array(select id from public.training_logs where user_id = u)) = 2 and private.titan_active_day_count(null) = 0, 'and a chosen list of sessions';
  insert into public.titan_challenges(creator_id, title, metric, target, starts_at, ends_at) values (u, 'QA jours', 'active_days', 3, now() - interval '9 days', now() + interval '1 day') returning id into c;
  assert private.titan_challenge_progress(c, u) = 2, 'and a challenge';
  -- The declared duration comes before the one of the file, and before the stored effort (a session corrected before this migration).
  select count(*) into v from public.training_logs l where l.user_id = u and private.titan_session_minutes(l.sport, l.unit, l.val, l.details || '{"duration":12,"gpxStats":{"movingMinutes":180}}') = 12;
  assert v = 4, 'a corrected duration is the one that counts';
  assert private.titan_session_minutes('running', 'km', 10, '{"gpxStats":{"movingMinutes":55}}') = 55, 'without it, the file';
  assert private.titan_session_minutes('running', 'km', 10, '{}') = 60 and (private.titan_session_effort('running', 'km', 10, '{}')->>'estimated')::boolean, 'without both, the estimate';
  assert private.titan_session_effort('running', 'km', 10, '{"gpxStats":{"movingMinutes":55}}') = public.titan_effort_v300('running', 'km', 10, '{"gpxStats":{"movingMinutes":55}}'), 'the formula itself is the same';
end $$;

-- 3. The weekly ceiling turns with the week of Paris: Monday 28 December at 00:30 there is still Sunday in UTC.
do $$
begin
  assert public.titan_week_start('2026-12-27T23:30:00Z') = date '2026-12-28', 'the new week, not the one of 21 December';
  assert public.titan_week_start('2026-12-27T22:59:59Z') = date '2026-12-21', 'one second before midnight in Paris: still the old one';
  assert public.titan_week_start('2027-03-28T21:59:59Z') = date '2027-03-22' and public.titan_week_start('2027-03-28T22:00:00Z') = date '2027-03-29', 'summer time';
end $$;

-- 4. A pair ends once its last day is over for both, wherever they are: twenty-six hours separate the two zones below, so today in the
-- western one is always already over in the eastern one.
do $$
declare a uuid := pg_temp.player(); b uuid := pg_temp.player(); d uuid; west date := (now() at time zone 'Etc/GMT+12')::date; r record;
begin
  perform pg_temp.session(a, now() - interval '20 days', 'Etc/GMT+12', 30), pg_temp.session(b, now() - interval '20 days', 'Pacific/Kiritimati', 30);
  assert private.titan_day_over(west, b) and not private.titan_day_over(west, a), 'the same day, over for one and not for the other';
  set local session_replication_role = replica;
  insert into public.friendships(user_id_1, user_id_2, status) values (a, b, 'accepted');
  set local session_replication_role = origin;
  insert into private.titan_buddies(inviter_id, invitee_id, status, starts_on, ends_on, accepted_at) values (a, b, 'active', west - 13, west, now() - interval '14 days') returning id into d;
  assert private.titan_buddy_live(d), 'still running for the western partner';
  -- An evening session of the last day, in the west: it is already the next day in Paris when the clock there says 19:00.
  update private.titan_buddies set starts_on = west - 14, ends_on = west - 1 where id = d;
  perform pg_temp.session(a, (west::timestamp at time zone 'Etc/GMT+12') - interval '30 minutes', 'Etc/GMT+12', 30);
  assert not private.titan_buddy_live(d), 'over for both';
  perform private.titan_buddy_close(d);
  select status, final_inviter_days, final_invitee_days into r from private.titan_buddies where id = d;
  assert r.status = 'ended' and r.final_inviter_days = 1 and r.final_invitee_days = 0, 'the last evening counts: ' || r::text;
end $$;

-- 5. A season stays open, and readable, until its last day is over for every member, for fourteen hours at most. Seasons start on a
-- Monday; this rolled-back test needs one that ended yesterday, whatever the day it runs.
alter table private.titan_seasons drop constraint titan_seasons_starts_on_check;
do $$
declare a uuid := pg_temp.player(); s uuid; west date := (now() at time zone 'Etc/GMT+12')::date; paris date := (now() at time zone 'Europe/Paris')::date; r jsonb;
begin
  perform pg_temp.session(a, now() - interval '3 days', 'Etc/GMT+12', 30);
  insert into private.titan_seasons(name, starts_on) values ('Saison QA', paris - 28) returning id into s;     -- ended yesterday in Paris
  insert into private.titan_season_members(season_id, user_id, joined_at) values (s, a, now() - interval '28 days');
  if west < paris then        -- from midnight to 13:00 in Paris, the last day is not over in that zone
    assert not private.titan_season_freeze(s), 'a member further west can still train';
    perform pg_temp.as_user(a);
    r := public.titan_season_v1();
    assert r->'current'->>'name' = 'Saison QA' and (r->'current'->>'myDays')::int = 1, 'the season stays on the screen: ' || r::text;
    perform set_config('request.jwt.claims', '{}', true);
  end if;
  update private.titan_seasons set starts_on = paris - 29 where id = s;                                         -- the day before: over everywhere
  assert private.titan_season_freeze(s), 'over for everybody: frozen';
  assert (select final_days from private.titan_season_members where season_id = s) = 1 and not private.titan_season_freeze(s), 'once';
end $$;

-- 6. An expedition keeps the rule it was opened with: a title earned before can never be taken back.
do $$
declare u uuid := pg_temp.player(); v date := (now() at time zone 'Europe/Paris')::date - 6; r record;
begin
  -- Two sessions of the same day in Martinique, 17:00 and 20:00: two days of Paris, one on the clock of the player.
  perform pg_temp.session(u, (v::timestamp + interval '22 hours') at time zone 'Europe/Paris', 'America/Martinique', 20),
    pg_temp.session(u, (v::timestamp + interval '25 hours') at time zone 'Europe/Paris', 'America/Martinique', 20);
  insert into public.titan_expeditions(id, title, story, guardian, starts_at, ends_at, collective_goal, personal_days, personal_minutes, reward_title, day_rule)
  values ('qa-avant', 'QA avant', 'Ouverte avant la nouvelle règle.', 'Le Testeur', now() - interval '9 days', now() - interval '1 hour', 600, 2, 30, 'Ancien', 1);
  insert into public.titan_expeditions(id, title, story, guardian, starts_at, ends_at, collective_goal, personal_days, personal_minutes, reward_title)
  values ('qa-apres', 'QA après', 'Ouverte après la nouvelle règle.', 'Le Testeur', now() - interval '9 days', now() - interval '1 hour', 600, 1, 30, 'Nouveau');
  assert (select day_rule from public.titan_expeditions where id = 'qa-apres') = 2, 'a new expedition follows the active day';
  insert into public.titan_expedition_members(expedition_id, user_id, joined_at) values ('qa-avant', u, now() - interval '9 days'), ('qa-apres', u, now() - interval '9 days');
  select * into r from private.titan_expedition_member('qa-avant', u); assert r.days = 2 and r.minutes = 40, 'before: two days of Paris: ' || r::text;
  select * into r from private.titan_expedition_member('qa-apres', u); assert r.days = 1 and r.minutes = 40, 'after: one active day: ' || r::text;
  assert private.titan_title_earned(u, 'exp:qa-avant') and private.titan_title_earned(u, 'exp:qa-apres'), 'both titles are earned';
  perform pg_temp.as_user(u);
  assert jsonb_array_length(public.titan_expedition_titles()) = 2, 'and listed';
  perform set_config('request.jwt.claims', '{}', true);
end $$;

-- 7. The adventure, on the clock of the session: two sessions of one evening in Martinique (two days in UTC) are one day of a chapter.
do $$
declare u uuid := pg_temp.player(); v date := (now() at time zone 'America/Martinique')::date - 2; r jsonb;
begin
  insert into public.adventure_progress(user_id, world_id, route, timezone, started_at) values (u, 'aube', 'rhythm', 'Europe/Paris', now() - interval '5 days');
  perform pg_temp.session(u, (v::timestamp + interval '18 hours') at time zone 'America/Martinique', 'America/Martinique', 20),
    pg_temp.session(u, (v::timestamp + interval '21 hours') at time zone 'America/Martinique', 'America/Martinique', 20),
    pg_temp.session(u, (v::timestamp - interval '3 hours') at time zone 'America/Martinique', 'America/Martinique', 4);
  perform pg_temp.as_user(u);
  set local role authenticated;
  r := public.titan_adventure_evidence('aube');
  reset role;
  assert (r->>'days')::int = 1 and jsonb_array_length(r->'source_ids') = 1 and (r->>'effort')::numeric = 44, 'one active day, one proof, all the effort: ' || r::text;
  perform set_config('request.jwt.claims', '{}', true);
end $$;

-- 8. Hours and days of the achievements: 23:30 in Martinique is a night session there, not a morning one in Paris.
do $$
declare u uuid := pg_temp.player(); ok boolean := false; r record;
begin
  insert into public.achievements_config(id, title, description, target_value, reward_credits) values ('night_owl', 'QA nuit', 'QA', 1, 0), ('early_bird', 'QA matin', 'QA', 1, 0)
    on conflict (id) do update set target_value = 1;
  perform pg_temp.session(u, '2026-01-07T03:30:00Z', 'America/Martinique', 40);
  perform pg_temp.as_user(u);
  select * into r from public.titan_claim_achievement('night_owl'); assert r.unlocked, 'earned on its own clock';
  begin perform public.titan_claim_achievement('early_bird'); exception when others then ok := sqlerrm = 'ACHIEVEMENT_NOT_EARNED'; end;
  assert ok, 'and no morning session';
  perform set_config('request.jwt.claims', '{}', true);
end $$;
rollback;
