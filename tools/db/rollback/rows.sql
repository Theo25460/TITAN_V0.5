create or replace function pg_temp.rows() returns table(t text, n bigint, h text) language plpgsql as $$
declare r record; begin
  for r in select c.oid::regclass::text as name from pg_class c join pg_namespace s on s.oid = c.relnamespace
      where c.relkind = 'r' and s.nspname in ('public', 'private', 'auth', 'cron', 'storage', 'supabase_migrations') order by 1 loop
    t := r.name;
    execute format('select count(*), coalesce(md5(string_agg(x, '''' order by x)), ''-'') from (select md5(to_jsonb(q)::text) as x from %s q) z', r.name) into n, h;
    return next;
  end loop; end $$;
select t || '|' || n || '|' || h from pg_temp.rows();
