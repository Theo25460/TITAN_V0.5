-- E3: App Store source of the entitlement ledger (supabase/migrations/20261208210000_e3_app_store_billing.sql).
-- Real functions, synthetic identities, full rollback. Run by tools/db/test-migrations.sh on a disposable replica, never on production.
begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  t0 timestamptz := now() - interval '10 days'; ok boolean; r text; n integer; t timestamptz;
begin
  insert into auth.users(id, raw_user_meta_data) values (a, '{}'), (b, '{}'), (c, '{}');
  assert public.titan_apple_checkout_ready_v1(a) = 'ready', 'a signed-up account without subscription may buy';
  assert public.titan_apple_checkout_ready_v1(gen_random_uuid()) = 'no_account', 'an unknown account may not';

  -- 1. A verified App Store subscription grants access; the transaction id is not copied to the readable profile.
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000111', true, 'active', 'verify', t0, false, '2000000111', 'titan01', t0 + interval '30 days', t0 + interval '30 days');
  assert ok, 'first read applied';
  assert (select is_elite from public.profiles where id = a), 'app store grants access';
  assert (select elite_subscription_id from public.profiles where id = a) is null, 'transaction id not exposed on profiles';
  assert (select elite_product_id from public.profiles where id = a) = 'titan01', 'product mirrored';
  assert (select provider_is_test from private.titan_entitlements where source = 'app_store' and external_id = '2000000111') is false, 'production provenance kept';

  -- 2. Idempotence and ordering: a replay creates nothing, an older read never overrides a newer one.
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000111', true, 'active', 'verify', t0, false, '2000000111', 'titan01', t0 + interval '30 days', t0 + interval '30 days');
  assert (select count(*) from private.titan_entitlements where user_id = a and source = 'app_store') = 1, 'replay creates no duplicate';
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000111', false, 'expired', 'asn:EXPIRED', t0 - interval '1 day', false, '2000000111', 'titan01', null, t0 - interval '1 day');
  assert not ok, 'a stale read is ignored';
  assert (select is_elite from public.profiles where id = a), 'still active after a stale read';

  -- 3. One subscription is one row: an upgrade inside the group keeps the original transaction id and changes the product.
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000111', true, 'active', 'asn:DID_CHANGE_RENEWAL_PREF', t0 + interval '1 day', false, '2000000222', 'titan02', t0 + interval '31 days', t0 + interval '31 days');
  assert ok, 'upgrade applied';
  assert (select count(*) from private.titan_entitlements where user_id = a and source = 'app_store') = 1, 'no second row after an upgrade';
  assert (select product_id from private.titan_entitlements where source = 'app_store' and external_id = '2000000111') = 'titan02', 'product follows the plan';
  assert (select plan from private.titan_coach_plan(a)) = 'coach', 'an App Store Coach product opens the coach plan through the shared mapping';

  -- 4. A transaction serves one account only.
  ok := false;
  begin perform public.titan_apply_apple_entitlement_v1(b, '2000000111', true, 'active', 'verify', now(), false, '2000000222', 'titan02', now() + interval '30 days', now() + interval '30 days');
  exception when others then ok := sqlerrm = 'ENTITLEMENT_OWNED_BY_OTHER'; end;
  assert ok, 'another account cannot attach the same subscription';
  assert (select is_elite from public.profiles where id = b) is not true, 'the other account got nothing';

  -- 5. Malformed or contradictory writes are refused.
  ok := false; begin perform public.titan_apply_apple_entitlement_v1(b, 'not-a-number', true, 'active', 'verify', now(), false, null, 'titan01', null, now() + interval '1 day'); exception when others then ok := sqlerrm = 'APPLE_TRANSACTION_INVALID'; end;
  assert ok, 'a malformed transaction id is refused';
  ok := false; begin perform public.titan_apply_apple_entitlement_v1(b, '2000000333', true, 'active', 'verify', now(), null, null, 'titan01', null, now() + interval '1 day'); exception when others then ok := sqlerrm = 'APPLE_PROVENANCE_REQUIRED'; end;
  assert ok, 'an access without provenance is refused';
  ok := false; begin perform public.titan_apply_apple_entitlement_v1(b, '2000000333', true, 'active', 'verify', now(), false, null, 'titan01', null, now() + interval '1 day', now()); exception when others then ok := sqlerrm = 'APPLE_STATE_INVALID'; end;
  assert ok, 'a refunded transaction cannot be active';
  ok := false; begin perform public.titan_apply_apple_entitlement_v1(b, '2000000333', true, 'active', 'verify', now(), false, null, 'titan01', null, null); exception when others then ok := sqlerrm = 'APPLE_STATE_INVALID'; end;
  assert ok, 'an access without end date is refused';
  ok := false; begin perform public.titan_apply_apple_entitlement_v1(gen_random_uuid(), '2000000333', true, 'active', 'verify', now(), false, null, 'titan01', null, now() + interval '1 day'); exception when others then ok := sqlerrm = 'PROFILE_NOT_FOUND'; end;
  assert ok, 'an unknown account is refused';

  -- 6. Refund / revocation: access ends at once and the refund date is kept.
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000111', false, 'revoked', 'asn:REFUND', now(), false, '2000000222', 'titan02', null, now(), now());
  assert ok, 'refund applied';
  assert (select is_elite from public.profiles where id = a) is not true, 'no access after a refund';
  assert (select refunded_at is not null from private.titan_entitlements where source = 'app_store' and external_id = '2000000111'), 'refund date kept';
  assert not exists (select 1 from private.titan_coach_plan(a)), 'no coach plan after a refund';

  -- 7. Cross-store rights: access bought on Google Play keeps working when the App Store row ends, and the reverse.
  ok := public.titan_apply_entitlement_v1(b, 'google_play', 'gp-token-e3-BBBBBBBBBBBB', true, 'active', 'verify', now(), 'GPA.1', 'titan01', null, now() + interval '30 days', now() + interval '30 days');
  assert (select is_elite from public.profiles where id = b), 'google play access';
  assert public.titan_apple_checkout_ready_v1(b) = 'other_store', 'no second subscription through the App Store while Google Play is eligible';
  ok := public.titan_apply_apple_entitlement_v1(c, '2000000444', true, 'active', 'verify', now(), true, '2000000444', 'titan01', now() + interval '30 days', now() + interval '30 days');
  assert (select is_elite from public.profiles where id = c), 'sandbox access is an access, flagged as test';
  assert (select provider_is_test from private.titan_entitlements where source = 'app_store' and external_id = '2000000444'), 'sandbox provenance kept';
  assert not public.titan_play_checkout_ready_v1(c), 'no second subscription through Google Play while the App Store one is eligible';
  assert public.titan_play_checkout_ready_v1(a), 'Google Play readiness unchanged for an account without App Store access';
  ok := public.titan_apply_entitlement_v1(c, 'google_play', 'gp-token-e3-CCCCCCCCCCCC', true, 'active', 'verify', now(), 'GPA.2', 'titan01', null, now() + interval '30 days', now() + interval '30 days');
  ok := public.titan_apply_apple_entitlement_v1(c, '2000000444', false, 'expired', 'reconcile', now() + interval '1 second', true, '2000000444', 'titan01', null, now());
  assert (select is_elite from public.profiles where id = c), 'the other store keeps the access when the App Store subscription ends';

  -- 8. Billing retry is not an access but is re-read; grace period is an access until its own end.
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000555', false, 'billing_retry', 'asn:DID_FAIL_TO_RENEW', now() - interval '7 hours', false, '2000000555', 'titan01', null, now() - interval '7 hours');
  assert exists (select 1 from public.titan_apple_entitlements_due_v1(50) d where d.external_id = '2000000555'), 'a subscription in billing retry is re-read';
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000555', true, 'grace_period', 'asn:DID_FAIL_TO_RENEW', now(), false, '2000000555', 'titan01', null, now() + interval '6 hours');
  assert (select is_elite from public.profiles where id = a), 'grace period keeps the access';
  assert exists (select 1 from public.titan_apple_entitlements_due_v1(50) d where d.external_id = '2000000555' and d.is_test is false), 'an access ending within a day is re-read';
  assert not exists (select 1 from public.titan_apple_entitlements_due_v1(50) d where d.external_id = '2000000111'), 'a refunded subscription is not re-read';

  -- 9. Notification inbox: one row per Apple notification, claim with back-off, final and transient outcomes.
  assert (select relrowsecurity from pg_class where oid = 'private.titan_apple_notification_inbox'::regclass), 'RLS is on';
  r := public.titan_record_apple_notification_v1('0f8fad5b-d9cb-469f-a165-70867728950e', '2000000555', 'DID_RENEW', null, 'Production');
  assert r = 'new', 'first delivery kept: ' || r;
  r := public.titan_record_apple_notification_v1('0f8fad5b-d9cb-469f-a165-70867728950e', '2000000555', 'DID_RENEW', null, 'Production');
  assert r = 'duplicate', 'second delivery recognised: ' || r;
  ok := false; begin perform public.titan_record_apple_notification_v1('x', '2000000555', 'DID_RENEW', null, 'Production'); exception when others then ok := sqlerrm = 'APPLE_NOTIFICATION_INVALID'; end;
  assert ok, 'a malformed uuid is refused';
  ok := false; begin perform public.titan_record_apple_notification_v1('0f8fad5b-d9cb-469f-a165-70867728950f', '2000000555', 'DID_RENEW', null, 'Xcode'); exception when others then ok := sqlerrm = 'APPLE_NOTIFICATION_INVALID'; end;
  assert ok, 'an unknown environment is refused';
  select count(*) into n from public.titan_apple_notifications_due_v1(10);
  assert n = 1, 'one row due';
  select next_attempt_at into t from private.titan_apple_notification_inbox where notification_uuid = '0f8fad5b-d9cb-469f-a165-70867728950e';
  assert t > now() + interval '4 minutes', 'next try scheduled before processing';
  select count(*) into n from public.titan_apple_notifications_due_v1(10);
  assert n = 0, 'a claimed row is not handed out again before its back-off';
  assert public.titan_finish_apple_notification_v1('0f8fad5b-d9cb-469f-a165-70867728950e', 'apple-503', false), 'transient outcome recorded';
  assert (select processed_at is null from private.titan_apple_notification_inbox where notification_uuid = '0f8fad5b-d9cb-469f-a165-70867728950e'), 'still pending';
  assert public.titan_finish_apple_notification_v1('0f8fad5b-d9cb-469f-a165-70867728950e', 'applied-active', true), 'final outcome recorded';
  r := public.titan_record_apple_notification_v1('0f8fad5b-d9cb-469f-a165-70867728950e', '2000000555', 'DID_RENEW', null, 'Production');
  assert r = 'done', 'a late re-delivery of a processed notification is acknowledged without processing: ' || r;

  -- 10. No API role reaches any of it.
  assert not has_function_privilege('authenticated', 'public.titan_apply_apple_entitlement_v1(uuid,text,boolean,text,text,timestamptz,boolean,text,text,timestamptz,timestamptz,timestamptz,boolean)', 'execute'), 'players cannot write entitlements';
  assert not has_function_privilege('anon', 'public.titan_apple_checkout_ready_v1(uuid)', 'execute'), 'anon cannot read readiness';
  assert not has_function_privilege('authenticated', 'public.titan_record_apple_notification_v1(text,text,text,text,text)', 'execute'), 'players cannot write the inbox';
  assert not has_function_privilege('authenticated', 'public.titan_apple_notifications_due_v1(integer)', 'execute'), 'players cannot read the inbox';
  assert not has_function_privilege('authenticated', 'public.titan_apple_entitlements_due_v1(integer)', 'execute'), 'players cannot list subscriptions';
  assert not has_table_privilege('authenticated', 'private.titan_apple_notification_inbox', 'select'), 'players cannot read the inbox table';
  assert has_function_privilege('service_role', 'public.titan_apply_apple_entitlement_v1(uuid,text,boolean,text,text,timestamptz,boolean,text,text,timestamptz,timestamptz,timestamptz,boolean)', 'execute'), 'the server function can write';
end $$;

-- E4.2 (RO-E42-01): the subscription follows the TITAN account Apple names. Apple keeps one originalTransactionId per Apple ID and
-- subscription group, even after a lapse: when the same person subscribes again (or changes plan) from another TITAN account, the
-- ledger hands the row over, but only on Apple's own signed binding (p_bound_by_apple), and closes it first for the former account.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  t0 timestamptz := now() - interval '90 days'; ok boolean;
begin
  insert into auth.users(id, raw_user_meta_data) values (a, '{}'), (b, '{}'), (c, '{}');
  -- 1. Account A subscribed to Coach, then the subscription lapsed.
  perform public.titan_apply_apple_entitlement_v1(a, '2000000777', true, 'active', 'verify', t0, false, '2000000777', 'titan02', t0 + interval '30 days', t0 + interval '30 days');
  perform public.titan_apply_apple_entitlement_v1(a, '2000000777', false, 'expired', 'reconcile', t0 + interval '31 days', false, '2000000777', 'titan02', null, t0 + interval '30 days');
  assert (select is_elite from public.profiles where id = a) is not true, 'A has no access after the lapse';

  -- 2. The same Apple ID pays again from account B. Without Apple's binding the refusal stands…
  ok := false;
  begin perform public.titan_apply_apple_entitlement_v1(b, '2000000777', true, 'active', 'verify', now(), false, '2000000778', 'titan02', now() + interval '30 days', now() + interval '30 days');
  exception when others then ok := sqlerrm = 'ENTITLEMENT_OWNED_BY_OTHER'; end;
  assert ok, 'without Apple''s binding another account still cannot attach the subscription';
  -- …with it, B is served: one row, now B's, and nothing left to A.
  ok := public.titan_apply_apple_entitlement_v1(b, '2000000777', true, 'active', 'verify', now(), false, '2000000778', 'titan02', now() + interval '30 days', now() + interval '30 days', p_bound_by_apple => true);
  assert ok, 'the paid subscription is applied to the account Apple names';
  assert (select is_elite from public.profiles where id = b), 'B paid and has access';
  assert (select plan from private.titan_coach_plan(b)) = 'coach', 'B has the plan it paid for';
  assert (select count(*) from private.titan_entitlements where source = 'app_store' and external_id = '2000000777') = 1, 'still one row for one Apple subscription';
  assert (select user_id from private.titan_entitlements where source = 'app_store' and external_id = '2000000777') = b, 'the row is B''s';
  assert (select is_elite from public.profiles where id = a) is not true, 'A got nothing back';
  assert (select elite_status from public.profiles where id = a) = 'transferred', 'A''s summary says where the subscription went: ' || coalesce((select elite_status from public.profiles where id = a), 'null');
  assert public.titan_entitlement_owner_v1('app_store', '2000000777') = b, 'notifications and the hourly job now find B';
  -- A replay of the same read changes nothing.
  ok := public.titan_apply_apple_entitlement_v1(b, '2000000777', true, 'active', 'verify', now(), false, '2000000778', 'titan02', now() + interval '30 days', now() + interval '30 days', p_bound_by_apple => true);
  assert (select count(*) from private.titan_entitlements where source = 'app_store' and external_id = '2000000777' and user_id = b) = 1, 'replay keeps one row';

  -- 3. While it is ACTIVE for B, the plan is changed from account C's app: B loses this access at once (no account keeps a paid
  --    status without a row behind it), keeps what it pays elsewhere, and C is served.
  perform public.titan_apply_entitlement_v1(b, 'google_play', 'gp-token-e42-BBBBBBBBBBBB', true, 'active', 'verify', now(), 'GPA.42', 'titan01', null, now() + interval '30 days', now() + interval '30 days');
  ok := public.titan_apply_apple_entitlement_v1(c, '2000000777', true, 'active', 'asn:DID_CHANGE_RENEWAL_PREF', now(), false, '2000000779', 'titan03', now() + interval '30 days', now() + interval '30 days', p_bound_by_apple => true);
  assert ok, 'hand-over of an active subscription';
  assert (select is_elite from public.profiles where id = c), 'C has access';
  assert (select user_id from private.titan_entitlements where source = 'app_store' and external_id = '2000000777') = c, 'the row is C''s';
  assert (select is_elite from public.profiles where id = b), 'B keeps the access it pays through Google Play';
  assert (select elite_product_id from public.profiles where id = b) = 'titan01', 'B''s summary is its Google Play plan, not the Coach plan that left';
  assert not exists (select 1 from private.titan_coach_plan(b)), 'B no longer has the coach plan that moved to C';
  perform public.titan_apply_entitlement_v1(b, 'google_play', 'gp-token-e42-BBBBBBBBBBBB', false, 'expired', 'reconcile', now() + interval '1 second', 'GPA.42', 'titan01', null, now(), now());
  assert (select is_elite from public.profiles where id = b) is not true, 'nothing of the App Store subscription remains on B once its own store ends';

  -- 4. An older read never moves a subscription back, and a refused write moves nothing.
  ok := public.titan_apply_apple_entitlement_v1(a, '2000000777', true, 'active', 'verify', now() - interval '1 day', false, '2000000777', 'titan02', now() + interval '30 days', now() + interval '30 days', p_bound_by_apple => true);
  assert not ok, 'a stale read is ignored';
  assert (select user_id from private.titan_entitlements where source = 'app_store' and external_id = '2000000777') = c, 'a stale read moves nothing';
  assert (select is_elite from public.profiles where id = c), 'C still has access after a stale read';
  ok := false;
  begin perform public.titan_apply_apple_entitlement_v1(a, '2000000777', true, 'active', 'verify', now() + interval '1 minute', false, '2000000780', 'titan02', null, null, p_bound_by_apple => true);
  exception when others then ok := sqlerrm = 'APPLE_STATE_INVALID'; end;
  assert ok, 'an invalid state is refused';
  assert (select user_id from private.titan_entitlements where source = 'app_store' and external_id = '2000000777') = c, 'a refused write moves nothing';
  assert (select is_elite from public.profiles where id = c), 'C still has access after a refused write';
  ok := false;
  begin perform public.titan_apply_apple_entitlement_v1(gen_random_uuid(), '2000000777', true, 'active', 'verify', now() + interval '1 minute', false, '2000000780', 'titan02', null, now() + interval '30 days', p_bound_by_apple => true);
  exception when others then ok := sqlerrm = 'PROFILE_NOT_FOUND'; end;
  assert ok, 'an unknown account cannot receive a subscription';
  assert (select user_id from private.titan_entitlements where source = 'app_store' and external_id = '2000000777') = c, 'nothing moved to an unknown account';
end $$;
rollback;
