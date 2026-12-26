-- E3 (8 December 2026) — PROPOSED, NOT APPLIED. Apple in-app purchases (owner decision A1: TITAN+, Coach and Coach Ultra are sold on iOS).
-- The App Store becomes one more paying source of the existing ledger (private.titan_entitlements), next to Paddle and Google Play:
--   source = 'app_store', external_id = Apple's originalTransactionId. That id stays the same across renewals AND across the plan changes
--   of one subscription group, so one Apple subscription is one row whose product_id follows the plan: an upgrade never leaves two rows.
-- Like Google Play, the client decides nothing: functions/apple-billing.mjs verifies Apple's signature, re-reads the subscription from the
-- App Store Server API and only then calls titan_apply_apple_entitlement_v1. Server notifications (functions/apple-notifications.mjs) are
-- kept once in a private inbox (deduplicated by Apple's notificationUUID) and processed inline or by the hourly job (apple-reconcile).
-- One paid subscription at a time, whatever the store: checkout readiness refuses a new App Store purchase while a Google Play or Paddle
-- subscription of the account is eligible, and the Google Play readiness refuses while an App Store subscription is eligible. Access
-- bought elsewhere keeps working everywhere (profiles.is_elite is "at least one eligible source", unchanged).
-- Product → plan mapping: private.titan_plan_products is keyed by product id only. Apple products created with the SAME ids as Google
-- Play (titan01, titan02, titan03) are already mapped; other ids are mapped by an administrator with titan_plan_product_set_v1.
-- Additive. The caller owns the transaction: never BEGIN/COMMIT here. Idempotent (create or replace, if not exists).
-- Rollback: drop function public.titan_apple_entitlements_due_v1(integer), public.titan_finish_apple_notification_v1(text,text,boolean),
--   public.titan_apple_notifications_due_v1(integer), public.titan_record_apple_notification_v1(text,text,text,text,text),
--   public.titan_apple_checkout_ready_v1(uuid), public.titan_apply_apple_entitlement_v1(uuid,text,boolean,text,text,timestamptz,boolean,text,text,timestamptz,timestamptz,timestamptz,boolean);
--   drop table private.titan_apple_notification_inbox; set every 'app_store' row inactive then refresh the profiles
--   (private.titan_entitlement_refresh_profile) and delete them; restore the source check (paddle, google_play, manual, coach);
--   re-apply titan_apply_entitlement_v1 and private.titan_entitlement_refresh_profile of 20261110130137 and
--   titan_play_checkout_ready_v1 of 20261122090000.

alter table private.titan_entitlements drop constraint if exists titan_entitlements_source_check;
alter table private.titan_entitlements add constraint titan_entitlements_source_check
  check (source in ('paddle', 'google_play', 'app_store', 'manual', 'coach'));

-- ---- profile summary: same rule as 20261110130137; an Apple transaction id is not copied to a row the player can read either.
create or replace function private.titan_entitlement_refresh_profile(p_uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_latest record;
  v_billing_write text := current_setting('titan.billing_write', true);
begin
  select e.*, (e.is_active and e.refunded_at is null and (e.ends_at is null or e.ends_at > now())) as eligible
    into v_latest
    from private.titan_entitlements e
    where e.user_id = p_uid
    order by eligible desc, (e.source = 'coach'), e.last_event_at desc, e.source, e.external_id
    limit 1;
  if not found then return; end if;
  perform set_config('titan.billing_write', 'coach_seat', true);
  update public.profiles
  set is_elite = v_latest.eligible,
      elite_status = v_latest.status,
      elite_subscription_id = case when v_latest.source in ('google_play', 'app_store', 'coach') then null else v_latest.external_id end,
      elite_order_id = v_latest.order_id,
      elite_product_id = v_latest.product_id,
      elite_variant_id = v_latest.variant_id,
      elite_renews_at = v_latest.renews_at,
      elite_ends_at = v_latest.ends_at,
      elite_trial_ends_at = v_latest.trial_ends_at,
      elite_refunded_at = v_latest.refunded_at,
      elite_last_event_name = v_latest.event_name,
      elite_last_event_at = v_latest.last_event_at,
      elite_updated_at = now(),
      updated_at = now()
  where id = p_uid;
  perform set_config('titan.billing_write', coalesce(v_billing_write, ''), true);
end;
$function$;
revoke all on function private.titan_entitlement_refresh_profile(uuid) from public, anon, authenticated;

-- ---- the shared ledger writer of 20261110130137, with one change: 'app_store' is an accepted source.
create or replace function public.titan_apply_entitlement_v1(
  p_user_id uuid,
  p_source text,
  p_external_id text,
  p_is_active boolean,
  p_status text,
  p_event_name text,
  p_event_at timestamptz,
  p_order_id text default null,
  p_product_id text default null,
  p_variant_id text default null,
  p_renews_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_trial_ends_at timestamptz default null,
  p_refunded_at timestamptz default null
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_applied boolean := false;
begin
  if p_event_at is null then raise exception 'ENTITLEMENT_EVENT_TIME_REQUIRED' using errcode = '22023'; end if;
  if p_source not in ('paddle', 'google_play', 'app_store', 'manual') then raise exception 'ENTITLEMENT_SOURCE_INVALID' using errcode = '22023'; end if;
  if coalesce(p_external_id, '') = '' then raise exception 'ENTITLEMENT_ID_REQUIRED' using errcode = '22023'; end if;
  if p_is_active is null then raise exception 'ENTITLEMENT_STATE_REQUIRED' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;

  perform pg_advisory_xact_lock(hashtextextended('titan_entitlement:' || p_user_id::text, 0));
  -- A purchase token, transaction id or subscription id serves one account only.
  select user_id into v_owner from private.titan_entitlements where source = p_source and external_id = p_external_id for update;
  if found and v_owner <> p_user_id then raise exception 'ENTITLEMENT_OWNED_BY_OTHER' using errcode = '42501'; end if;

  insert into private.titan_entitlements as e (source, external_id, user_id, is_active, status, event_name, order_id, product_id,
    variant_id, renews_at, ends_at, trial_ends_at, refunded_at, last_event_at)
  values (p_source, p_external_id, p_user_id, p_is_active, nullif(p_status, ''), nullif(p_event_name, ''), p_order_id, p_product_id,
    p_variant_id, p_renews_at, p_ends_at, p_trial_ends_at, p_refunded_at, p_event_at)
  on conflict (source, external_id) do update
    set is_active = excluded.is_active, status = excluded.status, event_name = excluded.event_name, order_id = excluded.order_id,
        product_id = excluded.product_id, variant_id = excluded.variant_id, renews_at = excluded.renews_at, ends_at = excluded.ends_at,
        trial_ends_at = excluded.trial_ends_at, refunded_at = excluded.refunded_at, last_event_at = excluded.last_event_at,
        updated_at = now()
    where e.user_id = excluded.user_id and e.last_event_at <= excluded.last_event_at
  returning true into v_applied;

  -- A concurrent insert may win after the initial owner read saw no row.
  -- The conflicting row remains locked by the UPSERT, including when its WHERE
  -- clause refuses the update; recheck ownership before touching any profile.
  if not coalesce(v_applied, false) then
    select user_id into v_owner from private.titan_entitlements
      where source = p_source and external_id = p_external_id;
    if v_owner is distinct from p_user_id then
      raise exception 'ENTITLEMENT_OWNED_BY_OTHER' using errcode = '42501';
    end if;
  end if;

  perform private.titan_entitlement_refresh_profile(p_user_id);
  return coalesce(v_applied, false);
end;
$$;
revoke all on function public.titan_apply_entitlement_v1(uuid, text, text, boolean, text, text, timestamptz, text, text, text,
  timestamptz, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.titan_apply_entitlement_v1(uuid, text, text, boolean, text, text, timestamptz, text, text, text,
  timestamptz, timestamptz, timestamptz, timestamptz) to service_role;

-- ---- one App Store subscription read from Apple. Returns false when a newer read is already recorded (nothing changes then).
-- p_external_id = originalTransactionId; p_transaction_id = the latest transaction of the subscription (kept as order_id for support);
-- p_is_test = the transaction comes from Apple's Sandbox (TestFlight, App Review, sandbox testers): never NULL for an access.
-- p_bound_by_apple (E4.2, RO-E42-01) = Apple's fresh, signed answer names p_user_id as the account of this subscription
-- (appAccountToken). Apple keeps ONE originalTransactionId per Apple ID and subscription group, even after a lapse: when the same
-- person subscribes again, or changes plan, from another TITAN account, the row recorded for the former account would refuse the paid
-- purchase for ever (ENTITLEMENT_OWNED_BY_OTHER) and nobody would be served. With Apple's binding, and only with it, the subscription
-- is first CLOSED for the former account through the shared writer (its profile and coach seats follow, and no account keeps a paid
-- status without a row behind it), then handed over, in this one transaction. Without it the refusal is unchanged.
-- The first version of this proposal (12 arguments) was never applied; it is dropped so that one signature answers the API.
drop function if exists public.titan_apply_apple_entitlement_v1(uuid, text, boolean, text, text, timestamptz, boolean, text, text,
  timestamptz, timestamptz, timestamptz);
create or replace function public.titan_apply_apple_entitlement_v1(
  p_user_id uuid,
  p_external_id text,
  p_is_active boolean,
  p_status text,
  p_event_name text,
  p_event_at timestamptz,
  p_is_test boolean,
  p_transaction_id text default null,
  p_product_id text default null,
  p_renews_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_refunded_at timestamptz default null,
  p_bound_by_apple boolean default false
) returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_former uuid;
begin
  if not exists (select 1 from auth.users where id = p_user_id and is_anonymous is false and deleted_at is null) then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;
  if p_external_id is null or p_external_id !~ '^[0-9]{1,32}$' or (p_transaction_id is not null and p_transaction_id !~ '^[0-9]{1,32}$') then
    raise exception 'APPLE_TRANSACTION_INVALID' using errcode = '22023';
  end if;
  if p_is_active and p_is_test is null then
    raise exception 'APPLE_PROVENANCE_REQUIRED' using errcode = '22023';
  end if;
  -- A refunded or revoked transaction never grants access, and an access always has an end date (auto-renewable subscriptions only).
  if p_is_active and (p_refunded_at is not null or p_ends_at is null) then
    raise exception 'APPLE_STATE_INVALID' using errcode = '22023';
  end if;

  -- Hand-over on Apple's binding. Every check above has passed, and a failure below undoes the hand-over with the rest.
  if coalesce(p_bound_by_apple, false) then
    select e.user_id into v_former from private.titan_entitlements e where e.source = 'app_store' and e.external_id = p_external_id;
    if found and v_former <> p_user_id then
      -- Both accounts are serialised, always in the same order, before the row is read again under its lock.
      perform pg_advisory_xact_lock(hashtextextended('titan_entitlement:' || least(v_former::text, p_user_id::text), 0));
      perform pg_advisory_xact_lock(hashtextextended('titan_entitlement:' || greatest(v_former::text, p_user_id::text), 0));
      select e.user_id into v_former from private.titan_entitlements e
       where e.source = 'app_store' and e.external_id = p_external_id for update;
      if found and v_former <> p_user_id then
        -- A newer read is already recorded for the former account: this one is stale and moves nothing.
        if not public.titan_apply_entitlement_v1(v_former, 'app_store', p_external_id, false, 'transferred', p_event_name, p_event_at,
          null, null, null, null, p_event_at, null, null) then
          return false;
        end if;
        update private.titan_entitlements
           set user_id = p_user_id, updated_at = now()
         where source = 'app_store' and external_id = p_external_id and user_id = v_former;
      end if;
    end if;
  end if;

  -- Same per-owner serialization and ownership checks as every billing writer.
  perform pg_advisory_xact_lock(hashtextextended('titan_entitlement:' || p_user_id::text, 0));
  if not public.titan_apply_entitlement_v1(p_user_id, 'app_store', p_external_id, p_is_active, p_status, p_event_name, p_event_at,
    p_transaction_id, p_product_id, null, p_renews_at, p_ends_at, null, p_refunded_at) then
    return false;
  end if;
  update private.titan_entitlements
     set provider_is_test = p_is_test
   where source = 'app_store' and external_id = p_external_id and user_id = p_user_id
     and p_is_test is not null and provider_is_test is distinct from p_is_test;
  return true;
end;
$function$;
revoke all on function public.titan_apply_apple_entitlement_v1(uuid, text, boolean, text, text, timestamptz, boolean, text, text,
  timestamptz, timestamptz, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.titan_apply_apple_entitlement_v1(uuid, text, boolean, text, text, timestamptz, boolean, text, text,
  timestamptz, timestamptz, timestamptz, boolean) to service_role;

-- ---- checkout readiness. 'ready' opens the App Store payment sheet; 'other_store' = the account already pays through Google Play or
-- the website (it keeps its access on iPhone and manages it where it was bought); 'no_account' = no signed-up profile.
create or replace function public.titan_apple_checkout_ready_v1(p_user_id uuid)
returns text language sql stable security definer set search_path = ''
as $function$
  select case
    when not exists (
      select 1 from public.profiles p join auth.users u on u.id = p.id
       where p.id = p_user_id and u.is_anonymous is false and u.deleted_at is null) then 'no_account'
    when exists (
      select 1 from private.titan_entitlements e
       where e.user_id = p_user_id and e.source in ('google_play', 'paddle')
         and e.is_active and e.refunded_at is null and (e.ends_at is null or e.ends_at > now())) then 'other_store'
    else 'ready' end;
$function$;
revoke all on function public.titan_apple_checkout_ready_v1(uuid) from public, anon, authenticated;
grant execute on function public.titan_apple_checkout_ready_v1(uuid) to service_role;

-- ---- the Google Play readiness of 20261122090000, with one more condition: no eligible App Store subscription on the account.
create or replace function public.titan_play_checkout_ready_v1(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$
  select to_regprocedure('public.titan_record_play_notification_v1(text,text,text,integer,boolean)') is not null
     and to_regprocedure('public.titan_entitlements_expiry_sweep_v1()') is not null
     and exists (
       select 1 from public.profiles p join auth.users u on u.id = p.id
       where p.id = p_user_id and u.is_anonymous is false and u.deleted_at is null
     )
     and not exists (
       select 1 from private.titan_entitlements e
        where e.user_id = p_user_id and e.source = 'app_store'
          and e.is_active and e.refunded_at is null and (e.ends_at is null or e.ends_at > now())
     );
$function$;
revoke all on function public.titan_play_checkout_ready_v1(uuid) from public, anon, authenticated;
grant execute on function public.titan_play_checkout_ready_v1(uuid) to service_role;

-- ---- App Store Server Notifications V2, kept once. Every stored row was signed by Apple (the function verifies the certificate chain
-- before calling), so there is no unauthenticated quota; the uuid is Apple's own idempotency key.
create table if not exists private.titan_apple_notification_inbox (
  notification_uuid text primary key check (notification_uuid ~ '^[0-9A-Fa-f-]{16,64}$'),
  original_transaction_id text not null check (original_transaction_id ~ '^[0-9]{1,32}$'),
  notification_type text not null check (notification_type ~ '^[A-Z_]{1,60}$'),
  subtype text check (subtype is null or subtype ~ '^[A-Z_]{1,60}$'),
  environment text not null check (environment in ('Production', 'Sandbox')),
  received_at timestamptz not null default now(),
  deliveries integer not null default 1 check (deliveries >= 1),
  last_delivery_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  processed_at timestamptz,
  outcome text check (outcome is null or char_length(outcome) <= 60)
);
alter table private.titan_apple_notification_inbox enable row level security;
revoke all on table private.titan_apple_notification_inbox from public, anon, authenticated;
grant select, insert, update, delete on table private.titan_apple_notification_inbox to service_role;
create index if not exists titan_apple_notification_inbox_due_idx
  on private.titan_apple_notification_inbox (next_attempt_at) where processed_at is null;
create index if not exists titan_apple_notification_inbox_transaction_idx
  on private.titan_apple_notification_inbox (original_transaction_id);

-- Keeps one delivery. Returns 'new', 'duplicate' (kept, not processed yet) or 'done' (already processed).
create or replace function public.titan_record_apple_notification_v1(
  p_notification_uuid text, p_original_transaction_id text, p_notification_type text, p_subtype text, p_environment text)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_processed timestamptz;
begin
  if p_notification_uuid is null or p_notification_uuid !~ '^[0-9A-Fa-f-]{16,64}$'
     or p_original_transaction_id is null or p_original_transaction_id !~ '^[0-9]{1,32}$'
     or p_notification_type is null or p_notification_type !~ '^[A-Z_]{1,60}$'
     or (p_subtype is not null and p_subtype !~ '^[A-Z_]{1,60}$')
     or p_environment is null or p_environment not in ('Production', 'Sandbox') then
    raise exception 'APPLE_NOTIFICATION_INVALID' using errcode = '22023';
  end if;

  update private.titan_apple_notification_inbox
     set deliveries = least(deliveries + 1, 1000000), last_delivery_at = now()
   where notification_uuid = p_notification_uuid
  returning processed_at into v_processed;
  if found then
    return case when v_processed is null then 'duplicate' else 'done' end;
  end if;

  -- Processed rows are only an audit trail: keep 90 days.
  delete from private.titan_apple_notification_inbox
   where ctid in (select ctid from private.titan_apple_notification_inbox
                   where processed_at < now() - interval '90 days' limit 100);

  insert into private.titan_apple_notification_inbox (notification_uuid, original_transaction_id, notification_type, subtype, environment)
  values (p_notification_uuid, p_original_transaction_id, p_notification_type, p_subtype, p_environment)
  on conflict (notification_uuid) do update
     set deliveries = least(private.titan_apple_notification_inbox.deliveries + 1, 1000000), last_delivery_at = now();
  return 'new';
end;
$function$;

-- Claims due rows, oldest first, and schedules their next try (5 min, doubling, at most 24 h) BEFORE they are processed.
create or replace function public.titan_apple_notifications_due_v1(p_limit integer default 25)
returns table (notification_uuid text, original_transaction_id text, notification_type text, subtype text, environment text, attempts integer)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  return query
  with due as (
    select i.notification_uuid
      from private.titan_apple_notification_inbox i
     where i.processed_at is null and i.next_attempt_at <= now()
     order by i.received_at asc
     limit least(greatest(coalesce(p_limit, 25), 1), 100)
     for update skip locked
  )
  update private.titan_apple_notification_inbox i
     set attempts = i.attempts + 1,
         next_attempt_at = now() + least(interval '5 minutes' * power(2, least(i.attempts, 12)), interval '24 hours')
    from due
   where i.notification_uuid = due.notification_uuid
  returning i.notification_uuid, i.original_transaction_id, i.notification_type, i.subtype, i.environment, i.attempts;
end;
$function$;

-- Records the outcome; p_final = false leaves the row pending for its scheduled retry. After 30 attempts the row is closed as it is:
-- the hourly sweep below still re-reads every known subscription, and a player can restore.
create or replace function public.titan_finish_apple_notification_v1(p_notification_uuid text, p_outcome text, p_final boolean default true)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update private.titan_apple_notification_inbox
     set outcome = left(coalesce(p_outcome, 'unknown'), 60),
         processed_at = case when coalesce(p_final, true) or attempts >= 30 then now() else null end
   where notification_uuid = p_notification_uuid and processed_at is null;
  return found;
end;
$function$;

revoke all on function public.titan_record_apple_notification_v1(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.titan_apple_notifications_due_v1(integer) from public, anon, authenticated;
revoke all on function public.titan_finish_apple_notification_v1(text, text, boolean) from public, anon, authenticated;
grant execute on function public.titan_record_apple_notification_v1(text, text, text, text, text) to service_role;
grant execute on function public.titan_apple_notifications_due_v1(integer) to service_role;
grant execute on function public.titan_finish_apple_notification_v1(text, text, boolean) to service_role;

-- ---- hourly safety net: the App Store subscriptions worth re-reading from Apple when a notification was lost.
-- Active rows close to their end (or not read for three days); rows Apple may still turn into access (billing retry) every six hours.
create or replace function public.titan_apple_entitlements_due_v1(p_limit integer default 50)
returns table (user_id uuid, external_id text, is_test boolean)
language sql stable security definer set search_path = ''
as $function$
  select e.user_id, e.external_id, coalesce(e.provider_is_test, false)
  from private.titan_entitlements e
  where e.source = 'app_store'
    and ((e.is_active and (coalesce(e.ends_at, e.last_event_at) < now() + interval '1 day'
           or e.last_event_at < now() - interval '3 days'))
      -- Apple ends the billing retry by itself after 60 days (the status then reads 'expired'), so this list empties on its own.
      or (not e.is_active and e.status = 'billing_retry' and e.last_event_at < now() - interval '6 hours'))
  order by e.is_active desc, e.last_event_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$function$;
revoke all on function public.titan_apple_entitlements_due_v1(integer) from public, anon, authenticated;
grant execute on function public.titan_apple_entitlements_due_v1(integer) to service_role;

notify pgrst, 'reload schema';
