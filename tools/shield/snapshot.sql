-- TITAN Shield — reads a RESTORED scratch copy of a backup (never production) and writes what the checks need:
--   :out/state.json      row count of every table, XP sums, migration head, storage totals, registry presence (no personal data)
--   :out/rights.json     who may do what on this copy (rights.sql), compared with production
--   :out/ids.txt         account identifiers (UUID), hashed with a secret key before anything leaves the runner
--   :out/erasures.jsonl  rows of the erasure registry (SHA-256 of the account id, path, reason), when the migration 20261226060200_shield_guard.sql is applied
--   :out/objects.jsonl   storage objects (bucket, id, name, eTag, size) for the incremental file mirror
-- Usage: psql <scratch url> -v out=<dir> -f tools/shield/snapshot.sql
\set ON_ERROR_STOP on
\pset footer off
\t on
\a
create or replace function pg_temp.shield_count(t text) returns bigint language plpgsql as $$
declare n bigint;
begin
  if to_regclass(t) is null then return null; end if;
  execute format('select count(*) from %s', t) into n;
  return n;
end $$;
create or replace function pg_temp.shield_sum(t text, c text) returns numeric language plpgsql as $$
declare n numeric;
begin
  if to_regclass(t) is null or not exists (select 1 from pg_attribute where attrelid = to_regclass(t) and attname = c and not attisdropped) then
    return null;
  end if;
  execute format('select coalesce(sum(%I), 0) from %s', c, t) into n;
  return n;
end $$;
create or replace function pg_temp.shield_head() returns text language plpgsql as $$
declare v text;
begin
  if to_regclass('supabase_migrations.schema_migrations') is null then return null; end if;
  execute 'select max(version) from supabase_migrations.schema_migrations' into v;
  return v;
end $$;

create or replace function pg_temp.shield_storage_bytes() returns bigint language plpgsql as $$
declare n bigint;
begin
  if to_regclass('storage.objects') is null then return 0; end if;
  execute $q$select coalesce(sum(case when (metadata->>'size') ~ '^[0-9]+$' then (metadata->>'size')::bigint end), 0) from storage.objects$q$ into n;
  return n;
end $$;
select to_regclass('storage.objects') is not null as has_storage, to_regclass('private.titan_shield_erasures') is not null as has_registry \gset

\set f :out '/state.json'
\o :f
select json_build_object(
  'tables', (select json_object_agg(format('%s.%s', n.nspname, c.relname), pg_temp.shield_count(format('%I.%I', n.nspname, c.relname)) order by 1)
             from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where c.relkind in ('r', 'p') and n.nspname in ('public', 'private', 'auth', 'storage', 'supabase_migrations')
               and not c.relispartition),
  'sums', json_build_object(
    'public.profiles.total_xp', pg_temp.shield_sum('public.profiles', 'total_xp'),
    'public.profiles.xp', pg_temp.shield_sum('public.profiles', 'xp')),
  'migration_head', pg_temp.shield_head(),
  'registry', to_regclass('private.titan_shield_erasures') is not null,
  'storage_bytes', pg_temp.shield_storage_bytes()
);
\set f :out '/rights.json'
\o :f
\ir rights.sql
reset search_path;
\set f :out '/ids.txt'
\o :f
select id from auth.users order by id;
\set f :out '/objects.jsonl'
\o :f
\if :has_storage
select json_build_object('bucket_id', o.bucket_id, 'id', o.id, 'name', o.name, 'etag', coalesce(o.metadata->>'eTag', ''),
                         'size', o.metadata->>'size', 'updated_at', o.updated_at, 'public', coalesce(b.public, false))
from storage.objects o left join storage.buckets b on b.id = o.bucket_id where o.name is not null order by o.bucket_id, o.name;
\endif
\set f :out '/erasures.jsonl'
\o :f
\if :has_registry
select json_build_object('user_hash', user_hash, 'via', via, 'reason', coalesce(reason, ''), 'deleted_at', deleted_at)
from private.titan_shield_erasures order by deleted_at;
\endif
\o
