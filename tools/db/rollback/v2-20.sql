-- Undoes the package release-v2-20 (mission F2; migration 20270105140100). NEVER without the written approval of the owner, like a migration.
-- Lost: nothing.
-- Kept: sessions and finished challenges. A distance challenge under way goes back to 0 for swimming.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-20/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105140100') then raise exception 'NOT_APPLIED: release-v2-20 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_challenge_progress(uuid,uuid)', '2aec931b3870ff518759c6bc3880131a'),
    ('private.titan_club_agenda_slot(uuid,uuid,text)', '1755229f7240f4e2f4361be8a9ddb2b6'),
    ('private.titan_day_facts(uuid,timestamp with time zone,timestamp with time zone,timestamp with time zone,numeric)', '8765d649a20e70e9df93a4eac40fc56a'),
    ('private.titan_session_km(text,text,numeric)', '0e3c93e2d6677af7e1d645d846c11cc0')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-20 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_session_km)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-20 brought: undo its package first', r.f; end if;
end $titan_guard$;

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION private.titan_challenge_progress(p_challenge uuid, p_user uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with c as (select * from public.titan_challenges where id = p_challenge),
  d as (
    select e.* from c, private.titan_day_facts(p_user, c.starts_at, c.ends_at, c.starts_at) e where c.kind = 'individual'
  ),
  dist as (
    select coalesce(sum(least(s.val, 300)), 0) as km
    from c, private.titan_confirmed_sessions(p_user, c.starts_at, c.ends_at, c.starts_at) s
    where c.kind = 'individual' and s.sport = c.sport and s.unit = 'km'
  )
  select round(case c.metric
    when 'effort_minutes' then coalesce((select sum(minutes) from d), 0)
    when 'active_days' then coalesce((select count(*) from d where active), 0)
    when 'sessions' then coalesce((select sum(sessions) from d), 0)
    when 'pitches' then least(ceil(greatest(1, round(c.target)) * 1.5), (private.titan_cordee_member(c.id, p_user)->>'pitches')::numeric)
    else (select km from dist) end, 1)
  from c;
$function$;

CREATE OR REPLACE FUNCTION private.titan_club_agenda_slot(p_slot uuid, p_viewer uuid, p_role text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
          'km', round(sum(case when l.unit = 'km' then least(l.val, 300) else 0 end), 1),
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

CREATE OR REPLACE FUNCTION private.titan_day_facts(p_user uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_created_after timestamp with time zone DEFAULT '-infinity'::timestamp with time zone, p_cap numeric DEFAULT 90)
 RETURNS TABLE(day date, active boolean, practice_minutes numeric, minutes numeric, sessions integer, distance_km numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select s.day, private.titan_day_is_active(sum(s.minutes)), sum(s.minutes), least(p_cap, sum(s.effort_minutes)), least(2, count(*))::integer,
         sum(case when s.unit = 'km' then least(s.val, 300) else 0 end)
  from private.titan_counted_sessions(p_user, p_from, p_to, p_created_after) s
  group by s.day;
$function$;

drop function private.titan_session_km(text,text,numeric);

delete from supabase_migrations.schema_migrations where version in ('20270105140100');
notify pgrst, 'reload schema';
commit;
