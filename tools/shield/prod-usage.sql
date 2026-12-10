-- TITAN Shield — the only query sent to production besides pg_dump. Read-only transaction, catalogue functions only: no row of
-- user data is read here. Prints one JSON line: server version, database size, data size of the dumped schemas (an upper bound
-- of what pg_dump transfers, i.e. of the egress one backup costs) and the application schemas to dump.
begin transaction isolation level repeatable read read only;
select json_build_object(
  'server_version_num', current_setting('server_version_num')::int,
  'db_bytes', pg_database_size(current_database()),
  'dump_bytes', (select coalesce(sum(pg_table_size(c.oid)), 0) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where c.relkind in ('r', 'p', 'm') and n.nspname not in ('pg_catalog', 'information_schema', 'extensions', 'graphql',
                   'graphql_public', 'net', 'pgbouncer', 'pgsodium', 'pgsodium_masks', 'realtime', '_realtime', 'supabase_functions',
                   'vault', 'cron', '_analytics', 'supavisor') and n.nspname not like 'pg\_%'),
  'schemas', (select json_agg(nspname order by nspname) from pg_namespace
              where nspname not in ('pg_catalog', 'information_schema', 'extensions', 'graphql', 'graphql_public', 'net', 'pgbouncer',
                'pgsodium', 'pgsodium_masks', 'realtime', '_realtime', 'supabase_functions', 'vault', 'cron', '_analytics', 'supavisor',
                'topology', 'tiger', 'tiger_data')
                and nspname not like 'pg\_%')
);
rollback;
