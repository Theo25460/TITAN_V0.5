-- TITAN Shield — who may do what: one JSON line {"rights":[…]}, catalogue only (names of functions, tables and policies of this
-- public repository, no row of data). Read in production when a backup is taken and again on every restored copy: rows that come
-- back without their rights are not a restore. Without its REVOKEs PostgreSQL lets everybody execute a function: a visitor could
-- run 372 functions instead of 20 (audit 05, F6). Compared by compareRights() of tools/shield/shield.mjs.
-- Included by prod-usage.sql and snapshot.sql, run alone by tools/supabase-backup.ps1. Leaves search_path empty: the caller resets it.
set search_path to '';
with client as (select oid, rolname as role from pg_roles where rolname in ('anon', 'authenticated', 'service_role')),
schemas as (select oid, nspname from pg_namespace where nspname in ('public', 'private', 'auth', 'storage')),
relation as (select c.oid, s.nspname, c.relname, c.relkind, c.relrowsecurity from pg_class c join schemas s on s.oid = c.relnamespace
  where c.relkind in ('r', 'p', 'v', 'm')
    -- Supabase internals that backup.sh leaves out of the dump.
    and not (s.nspname = 'storage' and c.relname in ('buckets_vectors', 'vector_indexes', 'vectors'))
    and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e'))
select json_build_object('rights', coalesce(json_agg(line order by line), '[]'::json)) from (
  select format('schema %s %s %s', client.role, p, s.nspname) as line from schemas s, client, unnest(array['USAGE', 'CREATE']) p
    where has_schema_privilege(client.oid, s.oid, p)
  union all
  select format('function %s %I.%I(%s)', client.role, s.nspname, p.proname, oidvectortypes(p.proargtypes))
    from pg_proc p join schemas s on s.oid = p.pronamespace, client
    where has_function_privilege(client.oid, p.oid, 'EXECUTE')
      and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
  union all
  select format('table %s %s %I.%I', client.role, p, r.nspname, r.relname)
    from relation r, client, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p
    where has_table_privilege(client.oid, r.oid, p)
  union all
  select format('column %s %s %I.%I(%I)', client.role, p, r.nspname, r.relname, a.attname)
    from relation r join pg_attribute a on a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped and a.attacl is not null,
      client, unnest(array['SELECT', 'INSERT', 'UPDATE']) p
    where has_column_privilege(client.oid, r.oid, a.attnum, p) and not has_table_privilege(client.oid, r.oid, p)
  union all
  select format('rls %I.%I', r.nspname, r.relname) from relation r where r.relrowsecurity
  union all
  select format('policy %I.%I %I %s %s {%s} %s', r.nspname, r.relname, p.polname, p.polcmd,
      case when p.polpermissive then 'permissive' else 'restrictive' end,
      -- Sorted by name: inside an aggregate, « order by 1 » is a constant and sorts nothing.
      (select string_agg(n, ',' order by n) from (select case when o = 0 then 'public' else o::regrole::text end as n from unnest(p.polroles) o) named),
      -- PostgreSQL rewrites casts and brackets when it reads its own text back: they are left out of the comparison.
      md5(regexp_replace(regexp_replace(coalesce(pg_get_expr(p.polqual, p.polrelid), '') || '|' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''),
        '::(character varying|[a-z_]+)(\[\])?', '', 'g'), '[()\s]', '', 'g')))
    from pg_policy p join relation r on r.oid = p.polrelid
) held;
