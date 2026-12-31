-- Undoes the package release-v2-12 (mission R6; migrations 20261226060100, 20261226060200, 20261226060300). NEVER without the written approval of
--   the owner, like a migration.
-- Lost: the hourly health figures (90 days) and the counts of application errors.
-- Kept: private.titan_shield_erasures, the fingerprints of the accounts already erased: a backup put back in place needs them, and nothing can
--   compute them again. Nothing empties that table any more: run the ERASE line 45 days later at most.
-- Note: if the last message speaks of auth.users, three functions that do nothing stay in the schema private: 00-check-before.sql then counts three too
--   many there. The package is undone all the same, and can be applied again.
-- Undo first: v2-45, v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-34, v2-27, v2-23, v2-18. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-12/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20261226060300') then raise exception 'NOT_APPLIED: release-v2-12 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_health_refresh_v1()', '5fd46f75c8d79ed86ab732bc4462492f'),
    ('private.titan_shield_bulk_guard()', 'f88a955408759445c4f3d4e4a90b2abe'),
    ('private.titan_shield_drop_guard()', 'aa673d7d9737e82e31e95045d557a0b5'),
    ('private.titan_shield_record_erasure()', '0dd42b8e4ace5e8ad9730cae83ad49ce'),
    ('private.titan_shield_truncate_guard()', 'a4ddebb20b052ce1ea8c1ae98271f978'),
    ('public.delete_inactive_users()', '95bbc278fc1898fddf204335091f9e18'),
    ('public.titan_health_v1()', '32ce69de3a468b10876148400dd7c5f0'),
    ('public.titan_report_app_error_v1(text,text,text,text)', 'aa221539c2086532b156d8ef235474af')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-12 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_app_errors|titan_health_hourly|titan_health_refresh_v1|titan_health_v1|titan_report_app_error_v1|titan_shield_bulk_guard|'
      || 'titan_shield_drop_guard|titan_shield_erasures|titan_shield_record_erasure|titan_shield_truncate_guard)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-12 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The guards of the package refuse a drop: this transaction says it is wanted.
select set_config('titan.shield_allow', 'on', true);
do $$ begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(j.jobname) from cron.job j where j.jobname in ('titan_health_refresh', 'titan_shield_erasures_purge');
  end if;
end $$;
drop event trigger if exists titan_shield_drop_guard;

-- auth.users belongs to Supabase. If this role may not take a trigger away from it, the three triggers stay and their functions do nothing any more.
do $$ declare f text; begin
  drop trigger titan_shield_bulk_delete on auth.users;
  drop trigger titan_shield_record_erasure on auth.users;
  drop trigger titan_shield_truncate on auth.users;
exception when insufficient_privilege then
  foreach f in array array['titan_shield_bulk_guard', 'titan_shield_record_erasure', 'titan_shield_truncate_guard'] loop
    execute format('create or replace function private.%I() returns trigger language plpgsql set search_path to '''' as ''begin return null; end''', f);
  end loop;
  raise notice 'auth.users keeps its three TITAN Shield triggers (%): they do nothing any more', sqlerrm;
end $$;
drop trigger titan_shield_bulk_delete on private.titan_entitlements;
drop trigger titan_shield_truncate on private.titan_entitlements;
drop trigger titan_shield_bulk_delete on public.adventure_profiles;
drop trigger titan_shield_truncate on public.adventure_profiles;
drop trigger titan_shield_bulk_delete on public.inventory;
drop trigger titan_shield_truncate on public.inventory;
drop trigger titan_shield_bulk_delete on public.profiles;
drop trigger titan_shield_truncate on public.profiles;
drop trigger titan_shield_bulk_delete on public.training_logs;
drop trigger titan_shield_truncate on public.training_logs;
drop trigger titan_shield_bulk_delete on public.user_achievements;
drop trigger titan_shield_truncate on public.user_achievements;

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION public.delete_inactive_users()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_deleted integer := 0;
begin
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
  return v_deleted;
end;
$function$;

drop function private.titan_health_refresh_v1(), private.titan_shield_drop_guard(), public.titan_health_v1(), public.titan_report_app_error_v1(text,text,text,text);
do $$ begin
  if not exists (select 1 from pg_catalog.pg_trigger where tgrelid = 'auth.users'::regclass and starts_with(tgname, 'titan_shield_')) then
    drop function private.titan_shield_bulk_guard(), private.titan_shield_record_erasure(), private.titan_shield_truncate_guard();
  end if;
end $$;

drop table private.titan_health_hourly, private.titan_app_errors;

-- Only if the owner accepts, in writing, to lose it: take away « --ERASE » and the space.
--ERASE drop table private.titan_shield_erasures;

delete from supabase_migrations.schema_migrations where version in ('20261226060100', '20261226060200', '20261226060300');
notify pgrst, 'reload schema';
commit;
