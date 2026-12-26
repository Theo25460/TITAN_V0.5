-- Mission R8 (26 December 2026): the first weeks of an account in six figures, for the administration screen.
--
-- The events of the browser depend on a consent and miss the Android application, so they cannot tell how many accounts start. The sessions
-- of the site and of the application all arrive in public.training_logs: the six figures are counted there.
--   Accounts: neither administrator (by its flag or by its role), tester nor suspended. Sessions: neither suspicious nor set aside (rejected, flagged). An hour is the one
--   the server recorded (created_at), a day is a day in Paris.
--   1. signups        accounts created by week, twelve weeks, the current one first; how many never confirmed their address
--   2. activation     among the accounts older than 7 days, those with a session within 7 days: the main figure
--   3. first_session  median hours between the account and its first session; how many waited 24 hours or more
--   4. comeback       among first sessions older than 14 days, the accounts back on another day within 14 days
--   5. fourth_week    among the accounts older than 28 days, those with a session between day 21 and day 28
--   6. regular        accounts with a session recorded on two different days within the last 7 days
-- Only counts leave the database: no account, no name, no address, no date of a session.
--
-- Read only. Nobody but an administrator gets an answer: private.titan_admin_assert() raises ADMIN_REQUIRED first, like the other
-- administration functions. The screen works without this migration and says the figures are not available yet.
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback:
--   drop function if exists public.titan_admin_first_weeks_v1();
--   drop function if exists private.titan_admin_first_weeks_v1();
--   notify pgrst, 'reload schema';

create or replace function private.titan_admin_first_weeks_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set statement_timeout = '5s'
as $function$
begin
  perform private.titan_admin_assert();
  return (
    with base as (
      select u.id, u.created_at as t0, u.email_confirmed_at
        from auth.users u left join public.profiles p on p.id = u.id
       where coalesce(p.is_admin, false) = false and not private.titan_is_admin(u.id)
         and coalesce(p.is_tester, false) = false
         and coalesce(p.is_suspended, false) = false
    ), acts as (
      select l.user_id, l.created_at as saved_at, (l.created_at at time zone 'Europe/Paris')::date as day
        from public.training_logs l join base b on b.id = l.user_id
       where l.is_suspicious is not true
         and coalesce(l.status, 'valid') not in ('rejected', 'flagged')
    ), firsts as (
      select user_id, min(saved_at) as first_at, min(day) as first_day from acts group by user_id
    ), weeks as (
      select (date_trunc('week', now() at time zone 'Europe/Paris') - n * interval '1 week')::date as week from generate_series(0, 11) n
    )
    select jsonb_build_object(
      'signups', (
        select jsonb_agg(jsonb_build_object('week', w.week, 'accounts', w.accounts, 'unconfirmed', w.unconfirmed) order by w.week desc)
          from (select k.week, count(b.id) as accounts, count(b.id) filter (where b.email_confirmed_at is null) as unconfirmed
                  from weeks k left join base b on date_trunc('week', b.t0 at time zone 'Europe/Paris')::date = k.week
                 group by k.week) w),
      'activation', (
        select jsonb_build_object('accounts', count(*), 'active', count(*) filter (where f.first_at < b.t0 + interval '7 days'))
          from base b left join firsts f on f.user_id = b.id
         where b.t0 < now() - interval '7 days'),
      'first_session', (
        select jsonb_build_object('accounts', count(*),
            'median_hours', round((percentile_cont(0.5) within group (order by extract(epoch from f.first_at - b.t0) / 3600))::numeric, 1),
            'after_24_hours', count(*) filter (where f.first_at >= b.t0 + interval '24 hours'))
          from firsts f join base b on b.id = f.user_id),
      'comeback', (
        select jsonb_build_object('accounts', count(*), 'back', count(*) filter (where exists (
            select 1 from acts a where a.user_id = f.user_id and a.day > f.first_day and a.saved_at < f.first_at + interval '14 days')))
          from firsts f where f.first_at < now() - interval '14 days'),
      'fourth_week', (
        select jsonb_build_object('accounts', count(*), 'present', count(*) filter (where exists (
            select 1 from acts a where a.user_id = b.id
               and a.saved_at >= b.t0 + interval '21 days' and a.saved_at < b.t0 + interval '28 days')))
          from base b where b.t0 < now() - interval '28 days'),
      'regular', (
        select jsonb_build_object('accounts', count(*)) from (
          select user_id from acts where saved_at >= now() - interval '7 days' group by user_id having count(distinct day) >= 2) r)
    )
  );
end;
$function$;

create or replace function public.titan_admin_first_weeks_v1()
returns jsonb
language sql
stable
set search_path = ''
as $function$
  select private.titan_admin_first_weeks_v1();
$function$;

revoke all on function private.titan_admin_first_weeks_v1(), public.titan_admin_first_weeks_v1() from public, anon, authenticated;
grant execute on function private.titan_admin_first_weeks_v1(), public.titan_admin_first_weeks_v1() to authenticated;
notify pgrst, 'reload schema';
