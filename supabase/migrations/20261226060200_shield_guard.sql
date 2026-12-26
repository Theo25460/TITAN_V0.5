-- TITAN Shield (written on 10/12/2026, filed here by mission R6 on 26/12/2026) — PREPARED, NOT APPLIED. Applying it is a production change
-- that needs the owner's written consent. The site and the application never call it: they work with and without it.
-- Two things, neither of which reads, changes or deletes any existing row:
--
-- 1. Registry of legitimate erasures, private.titan_shield_erasures. Every deletion of an auth.users row records a SHA-256
--    fingerprint of the account id (never the id itself, nor any e-mail: the erasure leaves no reference to the account), the
--    moment and the path: 'self' (delete_own_account(), the member's RGPD request), 'auth_admin' (Supabase Auth: dashboard
--    « Delete user » or auth.admin.deleteUser from a server function), 'declared' (SQL with a stated reason, see below) or
--    'unmarked' (any other SQL). The daily backup (tools/shield/backup.sh) compares account ids with the previous backup and
--    raises an alert for every disappearance that is not 'self', 'auth_admin' or 'declared'. Rows are purged after 45 days, at
--    each new erasure and daily by pg_cron (backups live 30 days, so every restorable backup is covered). A selective restore
--    (tools/shield/export-user.sql) refuses an account found in this registry.
--
-- 2. Guard against accidental bulk destruction, compatible with RGPD erasure (which always concerns one account):
--    * a DELETE statement that touches rows of more than 3 different accounts in a core table is refused (SHIELD_BULK_DELETE);
--      one account's erasure, its cascades and the retention purge never do that;
--    * TRUNCATE of a core table is refused (SHIELD_TRUNCATE);
--    * DROP of a core table, or of the schemas public / private, is refused (SHIELD_DROP) where the role may create event
--      triggers (Supabase allows it to postgres; otherwise this part is skipped with a notice).
--    A deliberate operation (bulk erasure requested by the owner, migration that drops a table) says so in its transaction:
--        select set_config('titan.shield_allow', 'on', true);
--        select set_config('titan.erasure_reason', 'RGPD 2026-12-12 demande #42', true);   -- for auth.users deletions
--    Neither setting can be set through the Data API: PostgREST only sets request.* settings.
--
--    The one scheduled job that removes several accounts at once, public.delete_inactive_users() (abandoned sign-ups and accounts
--    dormant for three years, 20261005230000), says so itself since this file: same rule, same rows. Without that the guard would
--    refuse the weekly purge as soon as it found four accounts, and personal data would outlive the announced retention.
--
-- Core tables (when present): auth.users, public.profiles, public.training_logs, public.activities, public.user_achievements,
-- public.inventory, public.adventure_profiles, private.titan_entitlements.
-- Rollback (in one transaction that first runs select set_config('titan.shield_allow', 'on', true)): drop the triggers titan_shield_* on
-- those tables, `drop event trigger if exists titan_shield_drop_guard`, put back public.delete_inactive_users() of 20261005230000, drop the functions
-- private.titan_shield_*, the pg_cron job 'titan_shield_erasures_purge' and the table private.titan_shield_erasures.
-- The caller owns the transaction: never BEGIN/COMMIT here. Idempotent: a second run changes nothing.

create schema if not exists private;

create table if not exists private.titan_shield_erasures (
  user_hash text not null check (user_hash ~ '^[0-9a-f]{64}$'),   -- encode(sha256(convert_to(id::text, 'UTF8')), 'hex')
  deleted_at timestamptz not null default now(),
  via text not null check (via in ('self', 'auth_admin', 'declared', 'unmarked')),
  reason text check (char_length(reason) <= 200),
  primary key (user_hash, deleted_at)
);
create index if not exists titan_shield_erasures_deleted_at_idx on private.titan_shield_erasures (deleted_at);
alter table private.titan_shield_erasures enable row level security;
revoke all on private.titan_shield_erasures from public, anon, authenticated, service_role;

create or replace function private.titan_shield_record_erasure()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_reason text := left(nullif(btrim(current_setting('titan.erasure_reason', true)), ''), 200);
  v_self boolean := false;
begin
  begin
    v_self := (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub') = old.id::text;
  exception when others then v_self := false;
  end;
  delete from private.titan_shield_erasures where deleted_at < pg_catalog.now() - interval '45 days';
  insert into private.titan_shield_erasures (user_hash, via, reason)
  values (pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(old.id::text, 'UTF8')), 'hex'),
          case when v_self then 'self'
               when session_user::text = 'supabase_auth_admin' then 'auth_admin'
               when v_reason is not null then 'declared'
               else 'unmarked' end,
          v_reason)
  on conflict do nothing;
  return old;
end;
$function$;
revoke all on function private.titan_shield_record_erasure() from public, anon, authenticated;

-- One statement, more than p_limit accounts: refused unless the transaction declared it. TG_ARGV[0] is the account column.
create or replace function private.titan_shield_bulk_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_accounts bigint;
  v_limit integer := 3;
begin
  -- Only an explicit declaration lets a bulk delete through (titan.retention is not one: the erasure triggers of auth.users set it
  -- for the rest of their transaction).
  if current_setting('titan.shield_allow', true) = 'on' then
    return null;
  end if;
  execute format('select count(distinct %I) from shield_gone', tg_argv[0]) into v_accounts;
  if v_accounts > v_limit then
    raise exception 'SHIELD_BULK_DELETE'
      using errcode = 'P0001',
            detail = format('%s.%s : une seule instruction supprime des lignes de %s comptes (limite %s).', tg_table_schema, tg_table_name, v_accounts, v_limit),
            hint = 'Opération voulue : select set_config(''titan.shield_allow'', ''on'', true); dans la même transaction (docs/TITAN_SHIELD.md §6).';
  end if;
  return null;
end;
$function$;
revoke all on function private.titan_shield_bulk_guard() from public, anon, authenticated;

create or replace function private.titan_shield_truncate_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if current_setting('titan.shield_allow', true) = 'on' then return null; end if;
  raise exception 'SHIELD_TRUNCATE'
    using errcode = 'P0001',
          detail = format('TRUNCATE %s.%s refusé par TITAN Shield.', tg_table_schema, tg_table_name),
          hint = 'Opération voulue : select set_config(''titan.shield_allow'', ''on'', true); dans la même transaction.';
end;
$function$;
revoke all on function private.titan_shield_truncate_guard() from public, anon, authenticated;

create or replace function private.titan_shield_drop_guard()
returns event_trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_obj record;
begin
  if current_setting('titan.shield_allow', true) = 'on' then return; end if;
  for v_obj in select * from pg_catalog.pg_event_trigger_dropped_objects() loop
    if (v_obj.object_type = 'table' and v_obj.object_identity in ('auth.users', 'public.profiles', 'public.training_logs',
          'public.activities', 'public.user_achievements', 'public.inventory', 'public.adventure_profiles',
          'private.titan_entitlements', 'private.titan_shield_erasures'))
       or (v_obj.object_type = 'schema' and v_obj.object_name in ('public', 'private', 'auth')) then
      raise exception 'SHIELD_DROP'
        using errcode = 'P0001',
              detail = format('DROP %s %s refusé par TITAN Shield.', v_obj.object_type, v_obj.object_identity),
              hint = 'Opération voulue : select set_config(''titan.shield_allow'', ''on'', true); dans la même transaction.';
    end if;
  end loop;
end;
$function$;
revoke all on function private.titan_shield_drop_guard() from public, anon, authenticated;

do $$
declare
  v_previous_lock_timeout text := current_setting('lock_timeout');
  v_table record;
begin
  perform set_config('lock_timeout', '5s', true);
  if to_regclass('auth.users') is not null and not exists (
      select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'titan_shield_record_erasure') then
    create trigger titan_shield_record_erasure after delete on auth.users
      for each row execute function private.titan_shield_record_erasure();
  end if;
  for v_table in
    select * from (values ('auth.users', 'id'), ('public.profiles', 'id'), ('public.training_logs', 'user_id'),
                          ('public.activities', 'user_id'), ('public.user_achievements', 'user_id'), ('public.inventory', 'user_id'),
                          ('public.adventure_profiles', 'user_id'), ('private.titan_entitlements', 'user_id')) as t(rel, col)
    where to_regclass(rel) is not null
      and exists (select 1 from pg_attribute where attrelid = to_regclass(rel) and attname = col and not attisdropped)
  loop
    if not exists (select 1 from pg_trigger where tgrelid = to_regclass(v_table.rel) and tgname = 'titan_shield_bulk_delete') then
      execute format('create trigger titan_shield_bulk_delete after delete on %s referencing old table as shield_gone
                      for each statement execute function private.titan_shield_bulk_guard(%L)', v_table.rel, v_table.col);
    end if;
    if not exists (select 1 from pg_trigger where tgrelid = to_regclass(v_table.rel) and tgname = 'titan_shield_truncate') then
      execute format('create trigger titan_shield_truncate before truncate on %s
                      for each statement execute function private.titan_shield_truncate_guard()', v_table.rel);
    end if;
  end loop;
  perform set_config('lock_timeout', v_previous_lock_timeout, true);
end $$;

do $$
begin
  if not exists (select 1 from pg_event_trigger where evtname = 'titan_shield_drop_guard') then
    create event trigger titan_shield_drop_guard on sql_drop execute function private.titan_shield_drop_guard();
  end if;
exception when insufficient_privilege or feature_not_supported then
  raise notice 'TITAN Shield: event triggers not allowed for this role (%): DROP guard skipped, bulk DELETE/TRUNCATE guards active', sqlerrm;
end $$;

-- Body of 20261005230000 unchanged, between the declaration and its end: whatever runs later in the transaction is guarded again.
create or replace function public.delete_inactive_users()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_deleted integer := 0;
begin
  perform set_config('titan.shield_allow', 'on', true);
  perform set_config('titan.erasure_reason', 'Conservation : inscription abandonnée ou compte inactif', true);
  with candidates as (
    select u.id
    from auth.users u
    left join public.profiles p on p.id = u.id
    where coalesce(p.is_elite, false) = false
      and (
        (u.email_confirmed_at is null
          and u.created_at < now() - interval '30 days'
          and not exists (select 1 from public.training_logs l where l.user_id = u.id))
        or private.titan_last_activity(u.id) < now() - interval '3 years'
      )
  )
  delete from auth.users u using candidates c where u.id = c.id;
  get diagnostics v_deleted = row_count;
  perform set_config('titan.shield_allow', '', true);
  perform set_config('titan.erasure_reason', '', true);
  return v_deleted;
end;
$function$;
revoke all on function public.delete_inactive_users() from public, anon, authenticated;

-- Daily purge of the registry beyond 45 days where pg_cron exists (it does in production, not on the local bench).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'titan_shield_erasures_purge') then
      perform cron.schedule('titan_shield_erasures_purge', '37 4 * * *',
        $job$delete from private.titan_shield_erasures where deleted_at < now() - interval '45 days'$job$);
    end if;
  end if;
exception when others then
  raise notice 'titan_shield_erasures_purge not scheduled: %', sqlerrm;
end $$;
