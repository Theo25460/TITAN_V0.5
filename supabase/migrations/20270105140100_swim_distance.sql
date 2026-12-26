-- Mission F2 (26 December 2026) — a swim is a distance too. NOT APPLIED: owner's approval required.
--
-- Before: a swim is recorded in metres and three counters only read the kilometres. A challenge « 20 km de natation » between friends stays at 0
-- whatever is swum, and the report of an outing of the club forgets its swimmers.
-- Now: private.titan_session_km(sport, unit, value) gives the kilometres of one session: a value in km as it is, the metres of the four swims
-- divided by 1,000, nothing for the rest (a load carried over 200 m is a measure of its own). The ceiling of 300 km a session is unchanged. Read by:
--   * private.titan_challenge_progress: the challenges « distance_km »;
--   * private.titan_day_facts: the kilometres of the days of an event;
--   * private.titan_club_agenda_slot: the kilometres of the report of an outing. Copied from 20261130104600, one line changed.
-- The applications already show the same rule (TitanTraining.distanceKm). The achievements « courir » keep reading kilometres only.
--
-- The applications work with and without it. No table, no column, no flag, no row read or changed by the file itself: a challenge still running
-- shows the metres already swum at its next reading, a result already kept does not move. Requires 20261226040100. Idempotent. The caller owns
-- the transaction: never BEGIN/COMMIT here.
--
-- Rollback: run again private.titan_day_facts and private.titan_challenge_progress of 20261226040100_session_day.sql and
-- private.titan_club_agenda_slot of 20261130104600_club_agenda.sql, then drop function private.titan_session_km(text, text, numeric).

create or replace function private.titan_session_km(p_sport text, p_unit text, p_val numeric)
returns numeric
language sql
immutable
set search_path = ''
as $function$
  select least(300, greatest(0, coalesce(case
    when p_unit = 'km' then p_val
    when p_unit = 'm' and p_sport in ('swimming', 'open_water_swimming', 'para_swimming', 'finswimming') then p_val / 1000.0
  end, 0)));
$function$;
revoke all on function private.titan_session_km(text, text, numeric) from public, anon, authenticated;

create or replace function private.titan_day_facts(p_user uuid, p_from timestamptz, p_to timestamptz, p_created_after timestamptz default '-infinity', p_cap numeric default 90)
returns table(day date, active boolean, practice_minutes numeric, minutes numeric, sessions integer, distance_km numeric)
language sql
stable security definer
set search_path = ''
as $function$
  select s.day, private.titan_day_is_active(sum(s.minutes)), sum(s.minutes), least(p_cap, sum(s.effort_minutes)), least(2, count(*))::integer,
         sum(private.titan_session_km(s.sport, s.unit, s.val))
  from private.titan_counted_sessions(p_user, p_from, p_to, p_created_after) s
  group by s.day;
$function$;

create or replace function private.titan_challenge_progress(p_challenge uuid, p_user uuid)
returns numeric
language sql
stable security definer
set search_path = ''
as $function$
  with c as (select * from public.titan_challenges where id = p_challenge),
  d as (
    select e.* from c, private.titan_day_facts(p_user, c.starts_at, c.ends_at, c.starts_at) e where c.kind = 'individual'
  ),
  dist as (
    select coalesce(sum(private.titan_session_km(s.sport, s.unit, s.val)), 0) as km
    from c, private.titan_confirmed_sessions(p_user, c.starts_at, c.ends_at, c.starts_at) s
    where c.kind = 'individual' and s.sport = c.sport
  )
  select round(case c.metric
    when 'effort_minutes' then coalesce((select sum(minutes) from d), 0)
    when 'active_days' then coalesce((select count(*) from d where active), 0)
    when 'sessions' then coalesce((select sum(sessions) from d), 0)
    when 'pitches' then least(ceil(greatest(1, round(c.target)) * 1.5), (private.titan_cordee_member(c.id, p_user)->>'pitches')::numeric)
    else (select km from dist) end, 1)
  from c;
$function$;

create or replace function private.titan_club_agenda_slot(p_slot uuid, p_viewer uuid, p_role text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  s private.titan_club_event_slots%rowtype;
  e private.titan_club_events%rowtype;
  a private.titan_club_event_answers%rowtype;
  v_end timestamptz; v_phase text; v_flag boolean := private.titan_flag_on('screens.club_agenda');
  v_can jsonb := '[]'::jsonb; v_suspended boolean; v_counts jsonb; v_yes integer; v_place boolean; v_pos integer;
  v_report jsonb; v_linked integer; v_me jsonb; v_candidates jsonb; v_d0 timestamptz;
begin
  select * into s from private.titan_club_event_slots where id = p_slot;
  if s.id is null then return null; end if;
  select * into e from private.titan_club_events where id = s.event_id;
  select * into a from private.titan_club_event_answers where slot_id = s.id and user_id = p_viewer;
  v_end := s.starts_at + make_interval(mins => e.duration_min);
  v_phase := case when s.status = 'cancelled' then 'cancelled' when now() < s.starts_at then 'upcoming' when now() < v_end then 'running' else 'ended' end;
  v_suspended := exists (select 1 from public.profiles p where p.id = p_viewer and coalesce(p.is_suspended, false));
  select jsonb_build_object('yes', count(*) filter (where x.answer = 'yes'), 'maybe', count(*) filter (where x.answer = 'maybe'),
           'waitlist', count(*) filter (where x.answer = 'waitlist'), 'no', count(*) filter (where x.answer = 'no')),
         count(*) filter (where x.answer = 'yes')
    into v_counts, v_yes from private.titan_club_event_answers x where x.slot_id = s.id;
  if a.answer = 'waitlist' then
    select count(*) + 1 into v_pos from private.titan_club_event_answers x
     where x.slot_id = s.id and x.answer = 'waitlist' and (x.answered_at, x.user_id) < (a.answered_at, a.user_id);
  end if;
  -- The precise place: administrators, and members who come, hesitate or wait, until the end; never once cancelled.
  v_place := e.place is not null and v_phase in ('upcoming', 'running') and (p_role = 'admin' or a.answer in ('yes', 'maybe', 'waitlist'));

  if v_phase = 'upcoming' then
    if not v_suspended and v_flag then
      if a.answer is distinct from 'yes' and a.answer is distinct from 'waitlist' then v_can := v_can || '["yes"]'::jsonb; end if;
      if a.answer is distinct from 'maybe' then v_can := v_can || '["maybe"]'::jsonb; end if;
    end if;
    if a.answer is distinct from 'no' then v_can := v_can || '["no"]'::jsonb; end if;
    if a.answer in ('yes', 'maybe', 'waitlist') and (v_flag or a.reminder) then v_can := v_can || '["remind"]'::jsonb; end if;
    if p_role = 'admin' then
      if v_flag then v_can := v_can || '["move"]'::jsonb; end if;
      if e.fallback is not null and (v_flag or s.fallback_on) then v_can := v_can || '["fallback"]'::jsonb; end if;
      v_can := v_can || '["cancel"]'::jsonb;
    end if;
  elsif v_phase = 'cancelled' and p_role = 'admin' and now() < s.starts_at and v_flag and e.status = 'active' then
    v_can := v_can || '["restore"]'::jsonb;
  elsif v_phase in ('running', 'ended') and now() < v_end + interval '7 days' then
    v_can := v_can || '["attend"]'::jsonb;
    if a.attended is true then v_can := v_can || (case when a.log_id is null then '["link"]' else '["unlink"]' end)::jsonb; end if;
  end if;

  if v_phase in ('running', 'ended') then
    select count(*) into v_linked from private.titan_club_event_answers x where x.slot_id = s.id and x.log_id is not null;
    v_report := jsonb_build_object('present', (select count(*) from private.titan_club_event_answers x where x.slot_id = s.id and x.attended is true),
      'linked', v_linked, 'threshold', 3, 'visible', v_linked >= 3);
    if v_linked >= 3 then
      v_report := v_report || (select jsonb_build_object(
          'minutes', round(sum(least(90, coalesce(public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'), 0))))::integer,
          'km', round(sum(private.titan_session_km(l.sport, l.unit, l.val)), 1),
          'sports', count(distinct l.sport))
        from private.titan_club_event_answers x join public.training_logs l on l.id = x.log_id
       where x.slot_id = s.id and x.log_id is not null);
    end if;
    if a.attended is true and a.log_id is null and now() < v_end + interval '7 days' then
      v_d0 := ((s.starts_at at time zone 'Europe/Paris')::date)::timestamp at time zone 'Europe/Paris';
      select coalesce(jsonb_agg(jsonb_build_object('id', x.log_id, 'sport', x.sport, 'minutes', round(least(90, x.effort_minutes))::integer,
               'unit', x.unit, 'val', x.val) order by x.log_id), '[]'::jsonb)
        into v_candidates
        from private.titan_confirmed_sessions(p_viewer, v_d0, v_d0 + interval '1 day', '-infinity'::timestamptz) x
       where not exists (select 1 from private.titan_club_event_answers y where y.log_id = x.log_id);
    end if;
  end if;

  if a.user_id is not null then
    v_me := jsonb_build_object('answer', a.answer, 'answeredAt', a.confirmed_at, 'reminder', a.reminder, 'position', v_pos,
      'promoted', a.promoted_at is not null and a.answer = 'yes', 'toConfirm', a.answer in ('yes', 'maybe', 'waitlist') and s.changed_at is not null and s.changed_at > a.confirmed_at,
      'attended', a.attended,
      'linked', case when a.log_id is not null then (select jsonb_build_object('id', l.id, 'sport', l.sport,
                  'minutes', round(least(90, coalesce(public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'), 0)))::integer)
                  from public.training_logs l where l.id = a.log_id) end,
      'candidates', v_candidates);
  end if;

  return jsonb_build_object('id', s.id, 'event', e.id, 'n', s.n, 'occurrences', e.occurrences, 'recurrence', e.recurrence,
    'title', e.title, 'area', e.area, 'durationMin', e.duration_min, 'startsAt', s.starts_at, 'endsAt', v_end, 'plannedAt', s.planned_at,
    'moved', s.starts_at <> s.planned_at, 'phase', v_phase, 'series', e.status, 'fallback', e.fallback, 'fallbackOn', s.fallback_on,
    'capacity', e.capacity, 'full', e.capacity is not null and v_yes >= e.capacity, 'counts', v_counts,
    'hasPlace', e.place is not null, 'place', case when v_place then e.place end,
    'code', case when p_role = 'admin' then e.code end,
    'me', v_me, 'can', v_can, 'report', v_report, 'suspended', v_suspended,
    'history', coalesce((select jsonb_agg(jsonb_build_object('kind', c.kind, 'n', (select y.n from private.titan_club_event_slots y where y.id = c.slot_id),
                  'from', c.from_at, 'to', c.to_at, 'at', c.at) order by c.at, c.id)
                from private.titan_club_event_changes c
               where c.event_id = e.id and (c.slot_id = s.id or c.slot_id is null) and c.kind <> 'code_renewed'), '[]'::jsonb),
    -- Only administrators read who answered what (the public username, as on the club roster they moderate).
    'roster', case when p_role = 'admin' then coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(nullif(p.username, ''), 'Athlète'),
                  'answer', x.answer, 'attended', x.attended) order by array_position(array['yes', 'waitlist', 'maybe', 'no'], x.answer), x.answered_at)
                from private.titan_club_event_answers x join public.profiles p on p.id = x.user_id
                where x.slot_id = s.id), '[]'::jsonb) end);
end;
$function$;

revoke all on function private.titan_day_facts(uuid, timestamptz, timestamptz, timestamptz, numeric) from public, anon, authenticated;
revoke all on function private.titan_challenge_progress(uuid, uuid) from public, anon, authenticated;
revoke all on function private.titan_club_agenda_slot(uuid, uuid, text) from public, anon, authenticated;
