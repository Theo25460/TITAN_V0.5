-- Repro RO-E42-01: same Apple ID re-subscribes after a lapse while signed in to another TITAN account.
-- Before the E4.2 fix this printed « REFUSED: ENTITLEMENT_OWNED_BY_OTHER » and « B is_elite = f ». This call carries no binding from
-- Apple, so it is still refused on purpose; with p_bound_by_apple => true (Apple's signed answer names B) the subscription is handed
-- over: see section « E4.2 (RO-E42-01) » of supabase/proposed/tests/e3_app_store_billing.sql, run by tools/db/test-proposed.sh.
begin;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); ok boolean; msg text;
begin
  insert into auth.users(id, raw_user_meta_data) values (a, '{}'), (b, '{}');
  -- 1. account A bought, then the subscription expired (Apple's answer recorded as inactive).
  perform public.titan_apply_apple_entitlement_v1(a, '2000000123456789', true, 'active', 'verify', now() - interval '90 days', false, '2000000123456789', 'titan01', null, now() - interval '60 days', null);
  perform public.titan_apply_apple_entitlement_v1(a, '2000000123456789', false, 'expired', 'reconcile', now() - interval '59 days', false, '2000000123456790', 'titan01', null, now() - interval '60 days', null);
  raise notice 'A is_elite after expiry = %', (select is_elite from public.profiles where id = a);
  -- 2. today the same Apple ID pays again from account B: Apple's fresh, signed answer is active and bound to B (appAccountToken = B).
  begin
    ok := public.titan_apply_apple_entitlement_v1(b, '2000000123456789', true, 'active', 'verify', now(), false, '2000000123456999', 'titan01', now() + interval '30 days', now() + interval '30 days', null);
    msg := 'applied=' || ok;
  exception when others then msg := 'REFUSED: ' || sqlerrm; end;
  raise notice 'B pays now -> %', msg;
  raise notice 'B is_elite = % ; A is_elite = %', (select is_elite from public.profiles where id = b), (select is_elite from public.profiles where id = a);
end $$;
rollback;
