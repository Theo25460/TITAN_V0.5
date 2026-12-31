-- The coins of TITAN from the day the village pays (supabase/migrations/20270105380100_coins.sql). Synthetic accounts, full rollback.
begin;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.player(p_credits integer default 200, p_plus boolean default false) returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid();
begin
  perform set_config('request.jwt.claims', '', true);
  insert into auth.users(id, raw_user_meta_data) values (u, '{"age_band": "15+"}');
  update public.profiles set credits = p_credits, is_elite = p_plus where id = u;
  return u;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.today() returns date language sql as $f$ select (now() at time zone 'Europe/Paris')::date $f$;
create or replace function pg_temp.monday(weeks integer default 0) returns date language sql as $f$ select pg_temp.today() - (extract(isodow from pg_temp.today())::int - 1) - 7 * weeks $f$;
create or replace function pg_temp.coins(u uuid) returns integer language sql as $f$ select credits from public.profiles where id = u $f$;
create or replace function pg_temp.train(u uuid) returns jsonb language plpgsql as $f$
declare r jsonb;
begin
  perform pg_temp.as_user(u);
  select to_jsonb(s) into r from public.titan_submit_training_session('running', 'cardio', 6, 'km',
    jsonb_build_object('client_event_id', gen_random_uuid(), 'duration', 36, 'timezone', 'Europe/Paris'), now()) s;
  return r;
end $f$;
-- A session saved on a past day, as the server keeps it.
create or replace function pg_temp.saved(u uuid, day date) returns void language plpgsql as $f$
declare at timestamptz := (day::timestamp + interval '10 hours') at time zone 'Europe/Paris'; who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details, created_at)
  values (u, 'yoga', 30, 'min', 10, at, '{"serverReward":true,"timezone":"Europe/Paris","duration":30,"effort":{"minutes":30,"effort_minutes":30}}', at);
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
end $f$;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.village', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;

-- 1. Rights: a player calls one new function, and nobody else touches the amounts.
do $$
begin
  assert (select paid_from is null from private.village_settings), 'this file writes no date';
  assert private.titan_village_replaces_credits_v1(), 'the village may be paid';
  assert not has_function_privilege('anon', 'public.titan_day_coins_claim_v1()', 'execute') and has_function_privilege('authenticated', 'public.titan_day_coins_claim_v1()', 'execute'), 'signed in only';
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname in ('titan_gains_v1', 'titan_coins_on_v1', 'titan_village_replaces_credits_v1')
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 'the amounts are closed';
  perform set_config('request.jwt.claims', '', true);
  assert pg_temp.err('select public.titan_day_coins_claim_v1()') = 'AUTH_REQUIRED', 'nobody without an account';
end $$;

-- 2. Without a date, nothing changes: 10 % of the XP, a whole level, a week at 50, three ads of 25, nothing for TITAN+.
do $$
declare u uuid := pg_temp.player(0); p uuid := pg_temp.player(0, true); r jsonb; s jsonb;
begin
  r := pg_temp.train(u);
  assert (r ->> 'xp')::integer > 50 and (r ->> 'credits')::integer = floor((r ->> 'xp')::numeric * 0.1), 'ten percent: ' || r::text;
  assert pg_temp.coins(u) = (r ->> 'credits')::integer + (r ->> 'level_bonus')::integer, 'on the account';
  assert (select level_bonus from public.titan_apply_progression_reward(u, 500, 0)) = 250, 'level 2, whole';
  assert public.titan_cadence_week_status_v1() #>> '{current,reward}' = '50', 'the held week';
  s := public.titan_ad_reward_status_v1();
  assert s @> '{"dailyMax":3,"left":3,"bonusCredits":25,"coins":false,"direct":false,"ready":false,"week":50}', 'the ads of today: ' || s::text;
  perform pg_temp.as_user(p);
  assert pg_temp.err('select public.titan_day_coins_claim_v1()') = 'FEATURE_DISABLED' and pg_temp.coins(p) = 0, 'closed before the Monday';
  assert public.titan_ad_reward_status_v1() @> '{"direct":false}', 'nothing is offered';
end $$;

-- 3. From the Monday: a session gives its XP, the village gives the coins, once.
do $$
declare u uuid := pg_temp.player(0); r jsonb; v_before integer; v jsonb;
begin
  -- Saved before the Monday: it keeps what it gave, and the village, opened afterwards, does not pay it again.
  perform pg_temp.saved(u, pg_temp.monday() - 1);
  update public.profiles set credits = 40 where id = u;
  perform set_config('request.jwt.claims', '', true);
  update private.village_settings set paid_from = pg_temp.monday();
  perform pg_temp.as_user(u);
  v := public.titan_village_v1();
  assert pg_temp.coins(u) = 40 and v #>> '{state,livre}' = '{}', 'the session of before is not paid twice: ' || (v #>> '{state,livre}');
  r := pg_temp.train(u);
  assert (r ->> 'xp')::integer > 50 and r ->> 'credits' = '0' and r ->> 'requested_credits' = '0' and r ->> 'level_bonus' = '0', 'XP, no credit: ' || r::text;
  assert (select details ->> 'credits' = '0' and (details ->> 'creditRatio')::numeric = 0 from public.training_logs where id = (r ->> 'log_id')::uuid), 'and the journal says so';
  assert pg_temp.coins(u) = 40, 'not from the session';
  perform public.titan_village_v1(), public.titan_village_v1();
  assert pg_temp.coins(u) = 200, 'the first active day of the week, from the village, once: ' || pg_temp.coins(u);
  r := pg_temp.train(u);
  perform public.titan_village_v1();
  assert pg_temp.coins(u) = 200, 'a second session the same day adds nothing';
  -- The balance earned before never moved; a level gives half.
  assert (select level_bonus from public.titan_apply_progression_reward(u, 500, 0)) = 125 and pg_temp.coins(u) = 325, 'half a level';
end $$;

-- 4. Nobody loses the weeks before their first look at the village: it opens at their first session saved since the Monday.
do $$
declare u uuid := pg_temp.player(0); w uuid := pg_temp.player(0); v jsonb;
begin
  perform set_config('request.jwt.claims', '', true);
  update private.village_settings set paid_from = pg_temp.monday(2);
  perform pg_temp.saved(u, pg_temp.monday(3)), pg_temp.saved(u, pg_temp.monday(2) + 1), pg_temp.saved(u, pg_temp.monday(1)), pg_temp.saved(u, pg_temp.monday(1) + 2);
  perform pg_temp.as_user(u);
  v := public.titan_village_v1();
  assert v #>> '{state,ouvert}' = (pg_temp.monday(2) + 1)::text and pg_temp.coins(u) = 360, 'one day then two, never the week before: ' || pg_temp.coins(u) || ' ' || (v #>> '{state,ouvert}');
  perform public.titan_village_v1();
  assert pg_temp.coins(u) = 360, 'once';
  perform pg_temp.as_user(w);
  assert public.titan_village_v1() #>> '{state,ouvert}' = pg_temp.today()::text and pg_temp.coins(w) = 0, 'without a session, today';
end $$;

-- 5. A held week: 25 from the Monday, 50 for the week before, even claimed afterwards.
do $$
declare u uuid := pg_temp.player(0); r jsonb;
begin
  perform set_config('request.jwt.claims', '', true);
  update private.village_settings set paid_from = pg_temp.monday();
  update public.profiles set game_state = '{"user":{"weeklyGoalSessions":1}}' where id = u;
  perform pg_temp.saved(u, pg_temp.monday() - 3), pg_temp.train(u);
  r := public.titan_cadence_week_status_v1();
  assert r #>> '{previous,reward}' = '50' and r #>> '{current,reward}' = '25', 'the week decides: ' || r::text;
  r := public.titan_cadence_week_claim_v1(pg_temp.monday() - 7);
  assert r ->> 'credits' = '50' and pg_temp.coins(u) = 50, 'the week before';
  r := public.titan_cadence_week_claim_v1(pg_temp.monday());
  assert r ->> 'credits' = '25' and r ->> 'balance' = '75' and pg_temp.coins(u) = 75, 'this week';
  assert (select array_agg(credits order by week_start) from private.titan_cadence_claims where user_id = u) = '{50,25}', 'written as given';
end $$;

-- 6. The coins of the day: 12, once in all, by the ad or without it for TITAN+.
do $$
declare u uuid := pg_temp.player(0); p uuid := pg_temp.player(0, true); x uuid := pg_temp.player(0, true); s jsonb; r jsonb;
begin
  -- A free account: one ad. The second gives nothing, the direct way is refused.
  perform pg_temp.as_user(u);
  assert public.titan_ad_reward_status_v1() @> '{"dailyMax":1,"left":1,"bonusCredits":12,"coins":true,"direct":false,"ready":true,"week":25}', 'one ad is offered';
  assert pg_temp.err('select public.titan_day_coins_claim_v1()') = 'PLUS_REQUIRED', 'not without an ad';
  assert public.titan_ad_reward_grant_v1(u, 'txn-coins-0001', '1712485313', 'Bonus RPG', 1) = 'granted' and pg_temp.coins(u) = 12, 'twelve';
  assert public.titan_ad_reward_grant_v1(u, 'txn-coins-0001', '1712485313', 'Bonus RPG', 1) = 'duplicate', 'the same callback again';
  assert public.titan_ad_reward_grant_v1(u, 'txn-coins-0002', '1712485313', 'Bonus RPG', 1) = 'daily_limit' and pg_temp.coins(u) = 12, 'one a day';
  assert public.titan_ad_reward_status_v1() @> '{"left":0,"ready":false}', 'nothing is offered any more';
  -- TITAN+ the same day: not a second time.
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_elite = true where id = u;
  perform pg_temp.as_user(u);
  r := public.titan_day_coins_claim_v1();
  assert r ->> 'coins' = '0' and r ->> 'balance' = '12' and pg_temp.coins(u) = 12, 'the ad was the gain of the day: ' || r::text;
  -- TITAN+ refunded, or past its last day: no gain without an ad, whatever the flag says.
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set elite_refunded_at = now() where id = p;
  perform pg_temp.as_user(p);
  assert pg_temp.err('select public.titan_day_coins_claim_v1()') = 'PLUS_REQUIRED' and public.titan_ad_reward_status_v1() @> '{"direct":false}', 'refunded';
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set elite_refunded_at = null, elite_ends_at = now() - interval '1 second' where id = p;
  perform pg_temp.as_user(p);
  assert pg_temp.err('select public.titan_day_coins_claim_v1()') = 'PLUS_REQUIRED', 'ended';
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set elite_ends_at = null where id = p;
  -- TITAN+: the same twelve, one tap, once.
  perform pg_temp.as_user(p);
  assert public.titan_ad_reward_status_v1() @> '{"coins":true,"direct":true,"ready":true,"bonusCredits":12}', 'without an ad';
  r := public.titan_day_coins_claim_v1();
  assert r ->> 'coins' = '12' and r ->> 'balance' = '12' and pg_temp.coins(p) = 12, 'twelve too: ' || r::text;
  r := public.titan_day_coins_claim_v1();
  assert r ->> 'coins' = '0' and pg_temp.coins(p) = 12, 'asked twice';
  assert public.titan_ad_reward_status_v1() @> '{"ready":false}', 'gone until tomorrow';
  -- The plan ends the same day: the coins stay, and an ad is not a second gain.
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_elite = false where id = p;
  assert public.titan_ad_reward_grant_v1(p, 'txn-coins-0003', '1712485313', 'Bonus RPG', 1) = 'daily_limit' and pg_temp.coins(p) = 12, 'once in all';
  -- Another day: a new one. A missed day is not caught up.
  update private.titan_ad_rewards set day = day - 3, transaction_id = 'plus:earlier-day' where user_id = p and outcome = 'granted';
  update public.profiles set is_elite = true where id = p;
  perform pg_temp.as_user(p);
  assert public.titan_day_coins_claim_v1() ->> 'coins' = '12' and pg_temp.coins(p) = 24, 'another day, twelve and not thirty-six';
  assert (select xp from public.profiles where id = p) = 0, 'never an XP';
  -- The base itself refuses a second gain for one day.
  assert pg_temp.err(format('insert into private.titan_ad_rewards(transaction_id, user_id, outcome, day) values (%L, %L, %L, %L)', 'txn-coins-0004', u, 'granted', pg_temp.today())) like '%titan_ad_rewards_one_a_day_idx%', 'one line a day';
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_suspended = true where id = x;
  perform pg_temp.as_user(x);
  assert pg_temp.err('select public.titan_day_coins_claim_v1()') = 'PROFILE_UNAVAILABLE', 'suspended';
end $$;

-- 7. An achievement is kept, without a coin.
do $$
declare u uuid := pg_temp.player(30); r record;
begin
  insert into public.achievements_config(id, title, description, target_value, reward_credits) values ('sess_1_qa', 'QA', 'QA', 1, 500) on conflict (id) do nothing;
  perform pg_temp.train(u);
  select * into r from public.titan_claim_achievement('sess_1_qa');
  assert r.unlocked and r.reward_credits = 0 and pg_temp.coins(u) = 30 and exists (select 1 from public.user_achievements where user_id = u and achievement_id = 'sess_1_qa'), 'unlocked, nothing given';
  assert not (select unlocked from public.titan_claim_achievement('sess_1_qa')), 'once only';
end $$;
create function pg_temp.rested(u uuid, n integer) returns void language sql as $$
  update private.village_state set state = jsonb_set(jsonb_set(state, '{progres,repos,-1,le}', to_jsonb(pg_temp.today() - n)), '{progres,repos,-1,du}', to_jsonb(pg_temp.today() - n)) || jsonb_build_object('pause', pg_temp.today() - n) where user_id = u $$;
-- 8. While the village rests, nothing gives a coin; the XP, the level and the held week go on. What was held before the rest stays paid.
do $$
declare u uuid := pg_temp.player(0); p uuid := pg_temp.player(0, true); r jsonb; d date := pg_temp.monday(1);
begin
  perform set_config('request.jwt.claims', '', true);
  update private.village_settings set paid_from = pg_temp.monday(1);
  update public.profiles set game_state = '{"user":{"weeklyGoalSessions":2}}' where id = u;
  perform pg_temp.as_user(u);
  perform public.titan_village_v1(), public.titan_convalescence_v1(true);
  r := pg_temp.train(u);
  perform public.titan_village_v1();
  assert (r ->> 'xp')::integer > 50 and r ->> 'credits' = '0' and pg_temp.coins(u) = 0, 'a session counts for the sport: ' || r::text;
  assert (select level_bonus = 0 and leveled_up > 0 from public.titan_apply_progression_reward(u, 2000, 0)) and pg_temp.coins(u) = 0, 'a level, without coins';
  assert public.titan_ad_reward_status_v1() @> '{"ready":false,"left":0}', 'no ad is offered';
  assert public.titan_ad_reward_grant_v1(u, 'txn-rest-0001', '1712485313', 'Bonus RPG', 1) = 'not_eligible' and pg_temp.coins(u) = 0, 'nor paid';
  perform pg_temp.as_user(p);
  perform public.titan_village_v1(), public.titan_convalescence_v1(true);
  assert public.titan_day_coins_claim_v1() ->> 'coins' = '0' and pg_temp.coins(p) = 0 and not exists (select 1 from private.titan_ad_rewards where user_id = p), 'TITAN+ the same, and the day is not spent';
  perform public.titan_convalescence_v1(false);
  assert public.titan_ad_reward_status_v1() @> '{"ready":true}' and public.titan_day_coins_claim_v1() ->> 'coins' = '12', 'back the same day: as if nothing had been';
  assert not has_table_privilege('authenticated', 'private.coins_held', 'select') and (select h.day = pg_temp.today() and h.coins > 0 from private.coins_held h where user_id = u), 'the level waits for today';
  -- Last week: two days, the rest began on the third day. Held and paid. With the rest from the second day: held for the sport, no coin.
  perform pg_temp.saved(u, d), pg_temp.saved(u, d + 1);
  update private.village_state set state = jsonb_set(state, '{progres,repos}', jsonb_build_array(jsonb_build_object('le', d + 2, 'du', d + 2, 'au', null))) where user_id = u;
  perform pg_temp.as_user(u);
  assert public.titan_cadence_week_status_v1() -> 'previous' @> '{"held":true,"reward":25}', 'held before the rest: ' || (public.titan_cadence_week_status_v1() ->> 'previous');
  update private.village_state set state = jsonb_set(state, '{progres,repos,0,du}', to_jsonb(d + 1)) where user_id = u;
  assert public.titan_cadence_week_status_v1() -> 'previous' @> '{"held":true,"reward":0}', 'held during the rest';
end $$;
-- 9. « Oui, je reprends » right after the session that gave a level: with five days of rest behind, that day pays, the level too. Sooner, or the day after, it does not.
do $$
declare u uuid; h integer; x record;
begin
  for x in select * from (values (9, 0, true), (5, 0, true), (4, 0, false), (9, 1, false), (0, 0, true)) v(rest, late, paid) loop
    perform set_config('request.jwt.claims', '', true);
    u := pg_temp.player(0);
    perform pg_temp.as_user(u);
    perform public.titan_village_v1(), public.titan_convalescence_v1(true);
    if x.rest > 0 then perform pg_temp.rested(u, x.rest); end if;
    perform public.titan_apply_progression_reward(u, 2000, 0), public.titan_apply_progression_reward(u, 2000, 0);
    h := (select coins from private.coins_held where user_id = u);
    assert h > 0 and pg_temp.coins(u) = 0, 'the levels of the day wait together';
    update private.coins_held set day = day - x.late where user_id = u;
    perform public.titan_convalescence_v1(false);
    assert pg_temp.coins(u) = case when x.paid then h else 0 end, format('%s days of rest, %s late: %s for %s', x.rest, x.late, pg_temp.coins(u), h);
    assert not exists (select 1 from private.coins_held where user_id = u) and (public.titan_village_v1() #>> '{state,pieces}')::integer = pg_temp.coins(u), 'nothing waits any more, and the village sees the same balance';
  end loop;
  -- Never more than without the rest: the same two calls give the same levels to someone who plays.
  perform set_config('request.jwt.claims', '', true);
  u := pg_temp.player(0);
  perform pg_temp.as_user(u);
  perform public.titan_village_v1(), public.titan_apply_progression_reward(u, 2000, 0), public.titan_apply_progression_reward(u, 2000, 0);
  assert pg_temp.coins(u) = h, 'the same amount';
end $$;
-- 10. The age, as the applications show the ads: declared, and at 13 and 14 only with the agreement of a parent and once « ads.teens » is open. TITAN+ takes its coins without an ad, at any age.
do $$
declare u uuid; x record;
begin
  for x in select * from (values ('15+', false, null, 'granted'), ('13-14', false, '{"granted": true, "version": 1}', 'not_eligible'), ('13-14', true, '{"granted": true, "version": 1}', 'granted'),
      ('13-14', true, null, 'not_eligible'), ('13-14', true, '{"granted": false, "version": 1}', 'not_eligible'), ('13-14', true, '{"granted": true, "version": 0}', 'not_eligible'), ('13-14', true, '"yes"', 'not_eligible'),
      (null, true, '{"granted": true, "version": 1}', 'not_eligible'), ('10-12', true, '{"granted": true, "version": 1}', 'not_eligible'), ('15+', true, null, 'granted'), ('15+', true, '{"granted": false, "version": 1}', 'granted')) v(age, teens, parent, said) loop
    perform set_config('request.jwt.claims', '', true);
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('ads.teens', x.teens, 1, 'QA') on conflict (key) do update set enabled = excluded.enabled, rollout = 1;
    u := pg_temp.player(0);
    update auth.users set raw_user_meta_data = jsonb_strip_nulls(jsonb_build_object('age_band', x.age, 'parent_ads', x.parent::jsonb)) where id = u;
    assert public.titan_ad_reward_grant_v1(u, 'txn-age-' || u::text, '1712485313', 'Bonus RPG', 1) = x.said, format('%s, switch %s, parent %s', x.age, x.teens, x.parent);
    assert pg_temp.coins(u) = case x.said when 'granted' then 12 else 0 end, 'an ad or nothing';
  end loop;
end $$;

-- 10. Any day of the week. Each day is paid once, five a week at most, and always the first day since the opening: in credits when it was saved before, by the village from that day on.
create or replace function pg_temp.saved_at(u uuid, day date, hour time, zone text) returns void language plpgsql as $f$
declare at timestamptz := (day + hour) at time zone zone; who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details, created_at)
  values (u, 'yoga', 30, 'min', 10, at, jsonb_build_object('serverReward', true, 'timezone', zone, 'duration', 30, 'effort', '{"minutes":30,"effort_minutes":30}'::jsonb), at);
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
end $f$;
do $$
declare u uuid; w uuid; x uuid; z text; d integer; i integer; m date := pg_temp.monday(2); v jsonb; k uuid;
  every integer[] := '{280,260,240,200,160,160,160}'; -- seven days of sport: 5, 4, 3, 2, 1 left to pay, and always the first one
begin
  foreach z in array array['Europe/Paris', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Asia/Kolkata', 'Pacific/Pago_Pago'] loop
    for d in 0 .. 6 loop
      perform set_config('request.jwt.claims', '', true);
      update private.village_settings set paid_from = null;
      u := pg_temp.player(0); w := pg_temp.player(0); x := pg_temp.player(0);
      -- u trains every day, once late at night, once just after midnight. The village was there before.
      perform pg_temp.saved_at(u, m - 14, '10:00', z);
      perform pg_temp.as_user(u);
      perform public.titan_village_v1(m - 14);
      for i in 0 .. 6 loop perform pg_temp.saved_at(u, m + i, case when i % 2 = 0 then '23:50' else '00:10' end::time, z); end loop;
      -- w never opened the Aventure tab: one day before, one on the very day. x: the same, without any session since.
      perform pg_temp.saved_at(w, m + d - 1, '23:50', z), pg_temp.saved_at(w, m + d, '00:10', z), pg_temp.saved_at(x, m + d - 1, '23:50', z);
      perform set_config('request.jwt.claims', '', true);
      update private.village_settings set paid_from = m + d;
      perform pg_temp.as_user(u);
      v := public.titan_village_v1();
      assert pg_temp.coins(u) = every[d + 1] and coalesce((v #>> array['state', 'livre', m::text])::integer, 0) = every[d + 1] and (v #>> array['state', 'comptes', m::text]) = '5', format('%s, day %s: %s', z, d, v #>> '{state,livre}');
      perform public.titan_village_v1();
      assert pg_temp.coins(u) = every[d + 1], 'once';
      perform pg_temp.as_user(w);
      v := public.titan_village_v1();
      assert v #>> '{state,ouvert}' = (m + d)::text and pg_temp.coins(w) = 160, format('%s, day %s, never opened: %s %s', z, d, v #>> '{state,ouvert}', v #>> '{state,livre}');
      perform pg_temp.as_user(x);
      v := public.titan_village_v1();
      assert v #>> '{state,ouvert}' = private.titan_user_today(x)::text and pg_temp.coins(x) = 0, 'nothing since that day: it opens today, and the day before stays paid in credits';
    end loop;
  end loop;
end $$;
-- The date written in the middle of a day: the session of this morning gave its credits, and the village does not pay that day again. Tomorrow it will.
do $$
declare u uuid := pg_temp.player(0); r jsonb; v jsonb; n integer;
begin
  update private.village_settings set paid_from = null;
  r := pg_temp.train(u);
  n := pg_temp.coins(u);
  assert (r ->> 'credits')::integer > 0, 'in credits';
  perform set_config('request.jwt.claims', '', true);
  update private.village_settings set paid_from = pg_temp.today();
  perform pg_temp.as_user(u);
  perform public.titan_village_v1();
  r := pg_temp.train(u);
  v := public.titan_village_v1();
  assert r ->> 'credits' = '0' and v #>> '{state,livre}' = '{}' and pg_temp.coins(u) = n + (r ->> 'level_bonus')::integer, 'the day is not paid twice: ' || (v #>> '{state,livre}');
end $$;
-- A day of before, only written down since: part of the welcome, once, a whole week at most. Before, it was lost.
do $$
declare u uuid := pg_temp.player(0); d date := pg_temp.today(); i integer; v jsonb;
begin
  perform set_config('request.jwt.claims', '', true);
  update private.village_settings set paid_from = null;
  perform pg_temp.saved_at(u, d - 9, '10:00', 'Europe/Paris');
  perform pg_temp.as_user(u);
  perform public.titan_village_v1(d - 9);
  perform set_config('request.jwt.claims', '', true);
  update private.village_settings set paid_from = d;
  for i in 2 .. 8 loop
    insert into public.training_logs(user_id, sport, val, unit, xp, date, details, created_at)
    values (u, 'yoga', 30, 'min', 10, now() - i * interval '1 day', '{"serverReward":true,"timezone":"Europe/Paris","duration":30,"creditRatio":0,"effort":{"minutes":30,"effort_minutes":30}}', now());
  end loop;
  perform pg_temp.as_user(u);
  v := public.titan_village_v1();
  assert pg_temp.coins(u) = 280 and v #> '{state,livre}' = jsonb_build_object(private.titan_village_monday(d - 30), 280), 'the welcome, never more than a week: ' || (v #>> '{state,livre}');
end $$;
-- A held week is one promise: the week cut by the date keeps its 50, claimed before or after, once.
do $$
declare u uuid; d integer;
begin
  for d in 1 .. 6 loop
    perform set_config('request.jwt.claims', '', true);
    update private.village_settings set paid_from = pg_temp.monday(1) + d;
    u := pg_temp.player(0);
    update public.profiles set game_state = '{"user":{"weeklyGoalSessions":2}}' where id = u;
    perform pg_temp.saved(u, pg_temp.monday(1)), pg_temp.saved(u, pg_temp.monday(1) + d);
    perform pg_temp.as_user(u);
    assert public.titan_cadence_week_claim_v1(pg_temp.monday(1)) ->> 'credits' = '50' and pg_temp.coins(u) = 50, 'the promise of that Monday';
    assert pg_temp.err(format('select public.titan_cadence_week_claim_v1(%L)', pg_temp.monday(1))) = 'WEEK_ALREADY_CLAIMED' and private.titan_cadence_week(u, pg_temp.monday()) ->> 'reward' = '25', 'once, then 25';
  end loop;
end $$;
rollback;
