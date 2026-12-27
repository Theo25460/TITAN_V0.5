-- Mission F3 (26 December 2026) — the last shared session of every athlete a coach follows. NOT APPLIED: owner's approval required.
--
-- Before: the coach's board says « who to see first » before it knows anything of the sessions, then reads those of the first five athletes
-- only. With thirty athletes, somebody silent for three weeks can stay twenty-eighth.
-- Now: public.titan_coach_last_sessions_v1() gives, in one light read, { follow: date of its last shared session, or null }. The applications sort
-- with it before anything is drawn.
--
-- Nothing new is shown to a coach: the date is the first row of the « sessions » action of public.titan_coach_portal, under the same contract
-- (follow not ended and not paused, sport and start the athlete chose, session not archived, never in the future, account not suspended). No
-- sport, no measure, no identifier of a session. The caller's own follows as a coach only.
--
-- The applications work with and without it: without it, the former order stays. Read only: no table, no column, no row read or changed by the
-- file itself. Each follow costs one descending step of an existing index: training_history_page (user_id, date desc, id desc), or
-- training_logs_user_sport_date_idx when only one sport is shared. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: tools/db/rollback/v2-19.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).
create or replace function public.titan_coach_last_sessions_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid and is_suspended is not true) then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_object_agg(l.id, last.date)
      from public.coach_links l
      left join lateral (
        select t.date from public.training_logs t
         where t.user_id = l.athlete_id and t.archived_at is null and t.date <= now()
           and t.date >= l.since_date::timestamp at time zone 'UTC' and (l.sport is null or t.sport = l.sport)
         order by t.date desc limit 1) last on true
     where l.coach_id = v_uid and l.revoked_at is null and private.titan_coach_link_active(l.id)), '{}'::jsonb);
end;
$function$;
revoke all on function public.titan_coach_last_sessions_v1() from public, anon;
grant execute on function public.titan_coach_last_sessions_v1() to authenticated;

notify pgrst, 'reload schema';
