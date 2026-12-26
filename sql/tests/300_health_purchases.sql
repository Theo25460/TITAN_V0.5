-- The hourly summary watches the purchases (supabase/migrations/20270105120100_health_purchases.sql): one that waits for more than two hours
-- is an alert, a normal one never is, and the public answer names neither figure nor account. Synthetic rows, full rollback.
begin;
do $$
declare
  u uuid := gen_random_uuid(); r private.titan_health_hourly; pub jsonb;
begin
  delete from private.titan_health_hourly;
  delete from private.titan_play_notification_inbox; delete from private.titan_apple_notification_inbox;
  delete from private.titan_entitlements where source in ('google_play', 'app_store');
  insert into auth.users (id, raw_app_meta_data, created_at, email_confirmed_at) values (u, '{"provider":"google"}', now() - interval '9 days', now() - interval '9 days');
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 0 and r.problems = '{}', 'no purchase, no alert: ' || r.problems::text;

  -- Google Play: received an hour ago, then settled, is a normal life.
  insert into private.titan_play_notification_inbox (message_id, purchase_token, kind, notification_type, received_at, processed_at, outcome) values
    ('m1', 'jeton-synthetique-0001', 'subscription', 4, now() - interval '100 minutes', null, null),
    ('m2', 'jeton-synthetique-0002', 'subscription', 4, now() - interval '3 days', now() - interval '3 days', 'applied-active');
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 0 and r.problems = '{}', 'within two hours: ' || r.problems::text;
  -- The simulated purchase that nobody settles.
  update private.titan_play_notification_inbox set received_at = now() - interval '121 minutes', attempts = 3, outcome = 'google-503' where message_id = 'm1';
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 1 and r.problems = array['purchases_waiting'], 'a purchase waits: ' || r.problems::text;
  pub := public.titan_health_v1();
  assert pub->>'state' = 'alert' and pub->'problems' = '["purchases_waiting"]'::jsonb, 'told: ' || pub::text;
  assert (select array_agg(k order by k) from jsonb_object_keys(pub) k) = array['computedAt', 'problems', 'state', 'version'], 'no figure in the public answer: ' || pub::text;
  perform public.titan_finish_play_notification_v1('m1', 'applied-active', true);
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 0 and r.problems = '{}' and (select count(*) from private.titan_health_hourly) = 1, 'settled: the alert goes, on the same line';

  -- The App Store, and its test shop where nobody pays.
  insert into private.titan_apple_notification_inbox (notification_uuid, original_transaction_id, notification_type, environment, received_at) values
    ('0f8fad5b-d9cb-469f-a165-708677289501', '1001', 'SUBSCRIBED', 'Sandbox', now() - interval '5 hours');
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 0, 'a test purchase is not a purchase';
  insert into private.titan_apple_notification_inbox (notification_uuid, original_transaction_id, notification_type, environment, received_at) values
    ('0f8fad5b-d9cb-469f-a165-708677289502', '1002', 'SUBSCRIBED', 'Production', now() - interval '5 hours');
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 1 and r.problems = array['purchases_waiting'], 'App Store: ' || r.problems::text;
  delete from private.titan_apple_notification_inbox;

  -- The subscriptions the hourly tasks read again. Healthy: far from its end and read yesterday; close to its end and read an hour ago;
  -- just entered its last day; a pending payment read four hours ago (it is read every six hours); an ended one; another shop.
  insert into private.titan_entitlements (source, external_id, user_id, is_active, status, last_event_at, ends_at) values
    ('google_play', 'sain-1', u, true, 'active', now() - interval '1 day', now() + interval '20 days'),
    ('google_play', 'sain-2', u, true, 'active', now() - interval '1 hour', now() + interval '3 hours'),
    ('app_store', '2001', u, true, 'active', now() - interval '1 day', now() + interval '23 hours'),
    ('google_play', 'sain-3', u, false, 'pending', now() - interval '4 hours', null),
    ('google_play', 'sain-4', u, false, 'expired', now() - interval '90 days', now() - interval '90 days'),
    ('paddle', 'sain-5', u, true, 'active', now() - interval '30 days', now() - interval '1 day'),
    ('manual', 'sain-6', u, true, 'active', now() - interval '300 days', null);
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 0 and r.problems = '{}', 'healthy subscriptions: ' || r.purchases_waiting;
  -- Left behind: near the end, not acknowledged, not read for more than three days, a pending payment, Apple's billing retry.
  insert into private.titan_entitlements (source, external_id, user_id, is_active, status, last_event_at, ends_at, provider_needs_ack) values
    ('google_play', 'oubli-1', u, true, 'active', now() - interval '3 hours', now() + interval '2 hours', false),
    ('google_play', 'oubli-2', u, true, 'active', now() - interval '3 hours', now() + interval '20 days', true),
    ('app_store', '3001', u, true, 'active', now() - interval '4 days', now() + interval '20 days', false),
    ('google_play', 'oubli-3', u, false, 'pending', now() - interval '9 hours', null, false),
    ('app_store', '3002', u, false, 'billing_retry', now() - interval '9 hours', now() - interval '1 day', false);
  r := private.titan_health_refresh_v1();
  assert r.purchases_waiting = 5 and r.problems = array['purchases_waiting'], 'left behind: ' || r.purchases_waiting;
  -- Everything counted here is something the hourly tasks were asked to read: the alert can always go away.
  assert (select count(*) from private.titan_entitlements e where e.external_id in ('oubli-1', 'oubli-2', 'oubli-3', '3001', '3002')
    and (e.external_id in (select d.external_id from public.titan_play_entitlements_due_v1(200) d) or e.external_id in (select d.external_id from public.titan_apple_entitlements_due_v1(200) d))) = 5, 'all of them are due';

  -- Same rights as before: nobody reads the figures, nobody starts the computation, no column can hold an account.
  assert not has_function_privilege('authenticated', 'private.titan_health_refresh_v1()', 'execute') and not has_function_privilege('service_role', 'private.titan_health_refresh_v1()', 'execute');
  assert not has_table_privilege('anon', 'private.titan_health_hourly', 'select') and not has_table_privilege('authenticated', 'private.titan_health_hourly', 'select');
  assert not exists (select 1 from pg_attribute where attrelid = 'private.titan_health_hourly'::regclass and attnum > 0 and not attisdropped
    and atttypid in ('uuid'::regtype, 'text'::regtype));
end $$;
rollback;
