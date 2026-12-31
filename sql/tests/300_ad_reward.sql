-- E3: rewarded advertising, granted by the server only (supabase/migrations/20261208230000_e3_ad_reward.sql). Synthetic, full rollback.
begin;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r text; c0 integer; x0 integer; l0 integer; used0 integer; ok boolean; s jsonb;
begin
  insert into auth.users(id, raw_user_meta_data) values (a, '{"age_band": "15+"}'), (b, '{"age_band": "15+"}');
  perform set_config('titan.ar_a', a::text, true);
  select credits, xp, level into c0, x0, l0 from public.profiles where id = a;

  -- One verified view: 25 credits, no XP, no level, counted inside the weekly credit ceiling.
  r := public.titan_ad_reward_grant_v1(a, 'txn-000000001', '1712485313', 'Bonus RPG', 1);
  assert r = 'granted', 'first view: ' || r;
  assert (select credits from public.profiles where id = a) = c0 + 25, 'credits granted';
  assert (select xp from public.profiles where id = a) = x0 and (select level from public.profiles where id = a) = l0, 'never XP, never a level';
  assert (select credits_awarded from public.titan_weekly_reward_usage where user_id = a order by week_start desc limit 1) = 25, 'counted inside the weekly ceiling';

  -- Google re-sends the same callback: nothing more.
  r := public.titan_ad_reward_grant_v1(a, 'txn-000000001', '1712485313', 'Bonus RPG', 1);
  assert r = 'duplicate', 'replay: ' || r;
  assert (select credits from public.profiles where id = a) = c0 + 25, 'a replay grants nothing';

  -- Daily ceiling: three a day, the fourth is recorded and grants nothing; a replay of the fourth stays a duplicate.
  assert public.titan_ad_reward_grant_v1(a, 'txn-000000002', '1712485313', 'Bonus RPG', 1) = 'granted';
  assert public.titan_ad_reward_grant_v1(a, 'txn-000000003', '1712485313', 'Bonus RPG', 1) = 'granted';
  r := public.titan_ad_reward_grant_v1(a, 'txn-000000004', '1712485313', 'Bonus RPG', 1);
  assert r = 'daily_limit', 'fourth view of the day: ' || r;
  assert public.titan_ad_reward_grant_v1(a, 'txn-000000004', '1712485313', 'Bonus RPG', 1) = 'duplicate';
  assert (select credits from public.profiles where id = a) = c0 + 75, 'three rewards, not four';
  -- Yesterday's rewards do not count today.
  update private.titan_ad_rewards set created_at = created_at - interval '1 day' where user_id = a;
  assert public.titan_ad_reward_grant_v1(a, 'txn-000000005', '1712485313', 'Bonus RPG', 1) = 'granted', 'a new day';

  -- A full week: the ceiling wins, the view is recorded with what the ceiling left (nothing).
  update public.titan_weekly_reward_usage set credits_awarded = 1000000 where user_id = a;
  select credits into c0 from public.profiles where id = a;
  assert public.titan_ad_reward_grant_v1(a, 'txn-000000006', '1712485313', 'Bonus RPG', 1) = 'granted';
  assert (select credits from public.profiles where id = a) = c0, 'nothing above the weekly ceiling';
  assert (select credits_granted from private.titan_ad_rewards where transaction_id = 'txn-000000006') = 0, 'recorded with zero credit';

  -- TITAN+ sees no advertising and is granted none; unknown accounts and malformed ids are refused.
  update public.profiles set is_elite = true where id = b;
  select credits into c0 from public.profiles where id = b;
  assert public.titan_ad_reward_grant_v1(b, 'txn-00000000b', '1712485313', 'Bonus RPG', 1) = 'not_eligible', 'no reward for an account without advertising';
  assert (select credits from public.profiles where id = b) = c0;
  assert public.titan_ad_reward_grant_v1(gen_random_uuid(), 'txn-00000000c', '1712485313', 'Bonus RPG', 1) = 'not_eligible', 'unknown account';
  ok := false; begin perform public.titan_ad_reward_grant_v1(a, 'x', null, null, null); exception when others then ok := sqlerrm = 'AD_TRANSACTION_INVALID'; end;
  assert ok, 'a malformed transaction id is refused';

  -- No API role can grant; the player only reads their own status.
  assert not has_function_privilege('authenticated', 'public.titan_ad_reward_grant_v1(uuid,text,text,text,integer)', 'execute'), 'players cannot grant themselves a reward';
  assert not has_function_privilege('anon', 'public.titan_ad_reward_status_v1()', 'execute'), 'anon cannot read a status';
  assert not has_table_privilege('authenticated', 'private.titan_ad_rewards', 'select'), 'no API grant on the table';
  assert (select relrowsecurity from pg_class where oid = 'private.titan_ad_rewards'::regclass), 'RLS is on';
end $$;
set local role authenticated;
do $$
declare a uuid := current_setting('titan.ar_a')::uuid; s jsonb; ok boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  s := public.titan_ad_reward_status_v1();
  assert (s->>'today')::integer = 2 and (s->>'dailyMax')::integer = 3 and (s->>'left')::integer = 1 and (s->>'bonusCredits')::integer = 25, 'own status: ' || s::text;
  -- (Every row of this test shares the transaction's clock, so "the last one" is any of today's granted rows.)
  assert s->>'lastOutcome' = 'granted' and (s->>'lastCredits')::integer in (0, 25) and s->>'lastAt' is not null, 'the last reward and what it gave: ' || s::text;
  ok := false; begin perform public.titan_ad_reward_grant_v1(a, 'txn-00000000z', null, null, 1); exception when insufficient_privilege then ok := true; end;
  assert ok, 'a player cannot call the grant function';
end $$;
rollback;
