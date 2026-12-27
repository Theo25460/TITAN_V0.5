-- F11, the week of friends: « Encourager » without a published session. PREPARED, NOT APPLIED: owner's approval required.
--
-- The feed of the community already knows who moved this week: titan_social_overview gives the active days of the friends who chose to show them
-- (privacy « showStats »), never those of somebody resting. This file only keeps who encouraged whom for that week:
--   1. private.titan_week_cheers: two accounts and a Monday. Nothing else: no text, no number, no session.
--   2. titan_week_cheers_v1(): whom I encouraged this week, and the first names of the friends who encourage me.
--   3. titan_week_cheer_v1(): encourages, or takes it back. Only a friend whose week I can already see moving. Answers the same state.
-- A cheer brings no XP, no credit, no rank, and sends no notice. It is deleted after two weeks, with either account, and is in the export.
-- No existing row is read or changed by the file itself. No flag. The applications work with and without it. Needs 20270105210100 (someone resting).
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-34.sql. What people sent is kept there until its two weeks are over.

create table if not exists private.titan_week_cheers (
  to_user uuid not null references auth.users(id) on delete cascade,
  -- The Monday of the week of the person encouraged, on their own clock.
  week date not null check (extract(isodow from week) = 1),
  from_user uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (to_user, week, from_user),
  check (from_user <> to_user)
);
create index if not exists titan_week_cheers_from_idx on private.titan_week_cheers (from_user, week);
create index if not exists titan_week_cheers_created_idx on private.titan_week_cheers (created_at);
alter table private.titan_week_cheers enable row level security;
revoke all on private.titan_week_cheers from public, anon, authenticated, service_role;

insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('week_cheers', 'private.titan_week_cheers', 'created_at', interval '14 days', null, 'encouragements d''une semaine : les deux comptes et le lundi')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep, extra_where = excluded.extra_where, purpose = excluded.purpose;

create or replace function private.titan_week_monday(p_user uuid)
returns date language sql stable security definer set search_path = '' as $$
  select date_trunc('week', private.titan_user_today(p_user)::timestamp)::date;
$$;

-- Does this person show their friends a week with at least one active day? The same days as « week_days » of titan_social_overview.
create or replace function private.titan_week_moved(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user and coalesce((p.privacy ->> 'showStats')::boolean, false) and not coalesce(p.is_suspended, false))
    and not private.titan_crew_resting(p_user)
    and exists (
      select 1 from (select private.titan_week_monday(p_user) as monday) w
        join public.training_logs l on l.user_id = p_user and l.archived_at is null and l.is_suspicious is not true
          and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
          and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
       where private.titan_session_day(l.date, l.details) >= w.monday
       group by private.titan_session_day(l.date, l.details)
      having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details))));
$$;

create or replace function public.titan_week_cheers_v1()
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '5s' as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- A week that is no longer shown (hidden, resting, no active day left) takes its encouragements with it, on both sides.
  return jsonb_build_object(
    'given', coalesce((select jsonb_agg(c.to_user order by c.to_user) from private.titan_week_cheers c
      where c.from_user = u and c.week >= current_date - 8 and c.week = private.titan_week_monday(c.to_user) and private.titan_are_friends(u, c.to_user) and private.titan_week_moved(c.to_user)), '[]'::jsonb),
    -- By name, never by time: nobody is first.
    'received', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(nullif(p.username, ''), 'Athlète')) order by p.username, p.id)
      from private.titan_week_cheers c join public.profiles p on p.id = c.from_user
      where private.titan_week_moved(u) and c.to_user = u and c.week = private.titan_week_monday(u) and not coalesce(p.is_suspended, false) and private.titan_are_friends(u, p.id)), '[]'::jsonb));
end;
$function$;

create or replace function public.titan_week_cheer_v1(p_to uuid, p_on boolean default true)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '5s' as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles p where p.id = u and coalesce(p.is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(u, 'week_cheer', 120);
  if coalesce(p_on, true) then
    -- One refusal for every reason: it never says that somebody blocks, hides their days, rests or has not moved.
    if p_to is null or p_to = u or not private.titan_are_friends(u, p_to) or not private.titan_week_moved(p_to) then
      raise exception 'WEEK_CHEER_GONE' using errcode = '22023';
    end if;
    insert into private.titan_week_cheers (to_user, week, from_user) values (p_to, private.titan_week_monday(p_to), u) on conflict do nothing;
  else
    -- Taking back is always possible.
    delete from private.titan_week_cheers c where c.from_user = u and c.to_user = p_to;
  end if;
  return public.titan_week_cheers_v1();
end;
$function$;

-- The account export keeps every previous section and adds this one. The other person is not named: it is their data.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_week_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_week_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_week_v1(p_uid) || jsonb_build_object('weekCheers', coalesce((
    select jsonb_agg(jsonb_build_object('week', c.week, 'sent_by_me', c.from_user = p_uid, 'created_at', c.created_at) order by c.created_at)
      from private.titan_week_cheers c where p_uid in (c.from_user, c.to_user)), '[]'::jsonb));
$$;

revoke all on function private.titan_week_monday(uuid), private.titan_week_moved(uuid), private.titan_export_extras_before_week_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
revoke all on function public.titan_week_cheers_v1(), public.titan_week_cheer_v1(uuid, boolean) from public, anon, authenticated;
grant execute on function public.titan_week_cheers_v1(), public.titan_week_cheer_v1(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
