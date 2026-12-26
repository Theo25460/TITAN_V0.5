-- TITAN Shield — the only thing sent to production besides pg_dump. One read-only transaction, catalogue only: no row of user data
-- is read here. Prints three JSON lines:
--   {"server_version_num":…}  server version, database size, data size of the dumped schemas (an upper bound of what pg_dump
--                             transfers, i.e. of the egress one backup costs) and the application schemas to dump. The copies
--                             made by hand before a release (titan_backup_…) are left out: titan_backup_20261118 still holds the
--                             data of accounts erased since, and a backup must not keep it alive (audit 05, F7)
--   {"cron_jobs":[…]}         the scheduled tasks (pg_cron), which no dump holds; null where pg_cron is absent
--   {"rights":[…]}            who may do what (rights.sql)
begin transaction isolation level repeatable read read only;
select json_build_object(
  'server_version_num', current_setting('server_version_num')::int,
  'db_bytes', pg_database_size(current_database()),
  'dump_bytes', (select coalesce(sum(pg_table_size(c.oid)), 0) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where c.relkind in ('r', 'p', 'm') and n.nspname not in ('pg_catalog', 'information_schema', 'extensions', 'graphql',
                   'graphql_public', 'net', 'pgbouncer', 'pgsodium', 'pgsodium_masks', 'realtime', '_realtime', 'supabase_functions',
                   'vault', 'cron', '_analytics', 'supavisor') and n.nspname not like 'pg\_%' and n.nspname not like 'titan\_backup\_%'),
  'schemas', (select json_agg(nspname order by nspname) from pg_namespace
              where nspname not in ('pg_catalog', 'information_schema', 'extensions', 'graphql', 'graphql_public', 'net', 'pgbouncer',
                'pgsodium', 'pgsodium_masks', 'realtime', '_realtime', 'supabase_functions', 'vault', 'cron', '_analytics', 'supavisor',
                'topology', 'tiger', 'tiger_data')
                and nspname not like 'pg\_%' and nspname not like 'titan\_backup\_%')
);
select to_regclass('cron.job') is not null as has_cron \gset
\if :has_cron
select json_build_object('cron_jobs', coalesce(json_agg(json_build_object('jobname', jobname, 'schedule', schedule, 'command', command,
  'active', active) order by jobname), '[]'::json)) from cron.job;
\else
select json_build_object('cron_jobs', null);
\endif
\ir rights.sql
rollback;
