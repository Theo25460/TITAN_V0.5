-- A local Postgres has no pg_cron: this imitation is enough to see which tasks a package adds and removes. Disposable database only.
set allow_system_table_mods = on;
insert into pg_extension (oid, extname, extowner, extnamespace, extrelocatable, extversion) values (999001, 'pg_cron', 10, 'pg_catalog'::regnamespace, false, '1.6');
create schema if not exists cron;
create table if not exists cron.job (jobid bigint generated always as identity primary key, schedule text not null, command text not null, jobname text unique, active boolean not null default true);
create table if not exists cron.job_run_details (runid bigint generated always as identity primary key, jobid bigint, status text, start_time timestamptz, end_time timestamptz);
create or replace function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint language sql as
$$ insert into cron.job (jobname, schedule, command) values ($1, $2, $3) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid $$;
create or replace function cron.unschedule(p_name text) returns boolean language plpgsql as $$ begin
  delete from cron.job where jobname = $1; if not found then raise exception 'could not find valid entry for job ''%''', $1; end if; return true; end $$;
