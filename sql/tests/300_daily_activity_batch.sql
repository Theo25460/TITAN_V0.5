-- E4.1: grouped import of the phone's daily steps (supabase/migrations/20261209140000_e4_daily_activity_batch.sql). Synthetic, full rollback.
begin;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
begin
  insert into auth.users(id, raw_user_meta_data) values (a, '{}'), (b, '{}');
  insert into private.titan_source_consents(user_id, source) values (a, 'health_connect');
  perform set_config('titan.ba_a', a::text, true);
  perform set_config('titan.ba_b', b::text, true);
  assert not has_function_privilege('anon', 'public.titan_import_daily_activity_batch_v1(text,jsonb)', 'execute'), 'anon cannot import';
  assert has_function_privilege('authenticated', 'public.titan_import_daily_activity_batch_v1(text,jsonb)', 'execute'), 'a signed-in athlete can';
end $$;
set local role authenticated;
do $$
declare a uuid := current_setting('titan.ba_a')::uuid; b uuid := current_setting('titan.ba_b')::uuid; r jsonb; ok boolean; err text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  -- Seven days in one call: every day stored and confirmed, in order.
  r := public.titan_import_daily_activity_batch_v1('health_connect', (select jsonb_agg(jsonb_build_object('day', current_date - g, 'steps', 1000 * g + 7) order by g desc) from generate_series(0, 6) g));
  assert jsonb_array_length(r) = 7, 'seven confirmations: ' || r::text;
  assert r->6->>'day' = current_date::text and (r->6->>'steps')::integer = 7, 'today confirmed: ' || r::text;
  -- Same day sent again: updated, never duplicated; the per-day function reads the same rows.
  r := public.titan_import_daily_activity_batch_v1('health_connect', jsonb_build_array(jsonb_build_object('day', current_date, 'steps', 4321)));
  assert (r->0->>'steps')::integer = 4321;
  assert (select (public.titan_daily_activity_v1(current_date, current_date))::text) like '%4321%', 'the read function sees the batch: ' || (select public.titan_daily_activity_v1(current_date, current_date))::text;
  -- All or nothing: one day out of range refuses the batch and imports none of it.
  ok := false; begin perform public.titan_import_daily_activity_batch_v1('health_connect', jsonb_build_array(jsonb_build_object('day', current_date - 30, 'steps', 5), jsonb_build_object('day', current_date - 500, 'steps', 5)));
  exception when others then ok := true; err := sqlerrm; end;
  assert ok and err = 'DAY_OUT_OF_RANGE', 'out of range: ' || coalesce(err, 'accepted');
  assert (select public.titan_daily_activity_v1(current_date - 30, current_date - 30))::text not like '%"steps": 5%', 'nothing of a refused batch is kept';
  -- Steps out of bounds, the same day twice, an empty or oversized batch, a wrong shape, another source: refused.
  for err in select unnest(array[
      '[{"day":"' || current_date || '","steps":200001}]', '[{"day":"' || current_date || '","steps":1},{"day":"' || current_date || '","steps":2}]',
      '[]', (select jsonb_agg(jsonb_build_object('day', current_date - g, 'steps', 1)) from generate_series(0, 14) g)::text, '{"day":"x"}', '[{"day":"demain","steps":1}]']) loop
    ok := false; begin perform public.titan_import_daily_activity_batch_v1('health_connect', err::jsonb); exception when others then ok := true; end;
    assert ok, 'refused: ' || err;
  end loop;
  ok := false; begin perform public.titan_import_daily_activity_batch_v1('garmin', jsonb_build_array(jsonb_build_object('day', current_date, 'steps', 1))); exception when others then ok := sqlerrm = 'SOURCE_UNKNOWN'; end;
  assert ok, 'only Health Connect';
  -- Another athlete without consent: refused, nothing written for anyone.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.titan_import_daily_activity_batch_v1('health_connect', jsonb_build_array(jsonb_build_object('day', current_date, 'steps', 9))); exception when others then ok := sqlerrm = 'CONSENT_REQUIRED'; end;
  assert ok, 'consent required';
  -- No session: refused.
  perform set_config('request.jwt.claims', '{}', true);
  ok := false; begin perform public.titan_import_daily_activity_batch_v1('health_connect', jsonb_build_array(jsonb_build_object('day', current_date, 'steps', 9))); exception when others then ok := sqlerrm = 'AUTH_REQUIRED'; end;
  assert ok, 'auth required';
end $$;
reset role;
do $$
declare a uuid := current_setting('titan.ba_a')::uuid; b uuid := current_setting('titan.ba_b')::uuid;
begin
  assert (select count(*) from private.titan_daily_activity where user_id = a) = 7, 'seven days stored for A, no duplicate';
  assert (select count(*) from private.titan_daily_activity where user_id = b) = 0, 'nothing for B';
  -- The rate-limit bucket counted one hit per day imported (7 + 1), as the per-day function would have.
  assert (select count(*) from private.titan_rate_events where user_id = a and bucket = 'daily_import') = 8, 'one hit per day: ' || (select count(*) from private.titan_rate_events where user_id = a and bucket = 'daily_import');
end $$;
rollback;
