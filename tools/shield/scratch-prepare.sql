-- TITAN Shield — prepares an EMPTY scratch Postgres (runner service container, a laptop) to receive a TITAN backup with
-- `pg_restore --no-owner` (rights included: a copy without them is open to everybody). Never run against production: tools/shield/restore.sh refuses any production target.
-- The backup holds the schemas public, private, auth, storage and supabase_migrations; Supabase's own roles and extensions are
-- not in it, so the ones policies and defaults refer to are created here (no login, no password).
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role', 'authenticator', 'supabase_admin', 'supabase_auth_admin',
    'supabase_storage_admin', 'supabase_realtime_admin', 'supabase_replication_admin', 'supabase_read_only_user', 'dashboard_user',
    'pgbouncer', 'pgsodium_keyholder', 'pgsodium_keyiduser', 'pgsodium_keymaker'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop;
end $$;
create schema if not exists extensions;
do $$
declare e text;
begin
  foreach e in array array['pgcrypto', 'uuid-ossp', 'pg_trgm', 'citext', 'unaccent', 'btree_gist', 'pg_stat_statements'] loop
    begin
      execute format('create extension if not exists %I with schema extensions', e);
    exception when others then raise notice 'extension % unavailable on this scratch server', e;
    end;
  end loop;
end $$;
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
end $$;
do $$ begin execute format('alter database %I set search_path = "$user", public, extensions', current_database()); end $$;
