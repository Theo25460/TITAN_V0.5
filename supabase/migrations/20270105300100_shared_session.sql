-- Mission F18 (27 December 2026): the same session, each in their own sport. PREPARED, NOT APPLIED: owner's approval required.
--
-- One shape of effort (a duration, and a number of hard moments inside it) sent to one to ten friends, with three days to do it. Behind two closed
-- flags: « screens.meme_seance », and « screens.cordee_commune », whose people, notices and reports it uses.
--   1. It is one more kind of public.titan_challenges: the members, the answers (public.titan_challenge_respond), the block, the report and the erasure
--      stay where they are. private.titan_shared_shapes holds the four numbers of the shape. No text, no distance, no pace, no place.
--   2. Done: a confirmed session of the person (one that waits for its check waits here too, a day at most), since the day of the sending and until seven days after the end, saved from the card (details.together) or chosen
--      by hand (private.titan_common_results). Any length: the shorter version counts the same. Read each time: a deleted session takes its line away.
--   3. What the others read: how many did it, the first name of their own friends among them, and the sport. Never the minutes, the effort, the hour or
--      the place, never who has not done it. The sender does not learn that somebody declined or left: they stay in « sent », like the silent ones.
--   4. Limits held here: ten people, five running at once, ten sendings an hour. Friends only.
-- No XP, no credit, no rank. Deleted thirty days after the end; the sessions stay. In the account export.
-- No existing row changes. The applications work with and without this file. Needs 20270105210100 (N8). Idempotent.
-- The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-36.sql, after closing the flag.

do $$
declare previous_lock_timeout text := current_setting('lock_timeout');
begin
  perform set_config('lock_timeout', '5s', true);
  alter table public.titan_challenges drop constraint if exists titan_challenges_metric_check;
  alter table public.titan_challenges add constraint titan_challenges_metric_check
    check (metric in ('effort_minutes', 'active_days', 'distance_km', 'sessions', 'pitches', 'route', 'trial', 'shape'));
  alter table public.titan_challenges drop constraint if exists titan_challenges_kind_check;
  alter table public.titan_challenges add constraint titan_challenges_kind_check check (
    (kind = 'individual' and metric not in ('pitches', 'route', 'trial', 'shape') and route is null and pace is null and summited_at is null)
    or (kind = 'cordee' and metric = 'pitches' and route in ('aube', 'marees', 'forge', 'aurores') and pace in ('douce', 'reguliere', 'soutenue'))
    or (kind = 'commun' and metric in ('active_days', 'route', 'trial') and route is null and pace is null and summited_at is null)
    or (kind = 'shape' and metric = 'shape' and sport is null and route is null and pace is null and summited_at is null));
  perform set_config('lock_timeout', previous_lock_timeout, true);
end $$;

-- The easy time between two hard moments: about half of one, in whole minutes. The same rule as js/core/meme-seance.js.
create or replace function private.titan_shape_rest(p_seconds integer)
returns integer language sql immutable set search_path = '' as $$ select case when p_seconds <= 120 then 60 when p_seconds <= 240 then 120 else 180 end; $$;

create table if not exists private.titan_shared_shapes (
  challenge_id uuid primary key references public.titan_challenges(id) on delete cascade,
  minutes integer not null check (minutes between 10 and 180),
  times integer not null check (times between 0 and 20),
  seconds integer not null check (seconds between 0 and 1200),
  rest integer not null check (rest between 0 and 600),
  -- Ten easy minutes at least stay around the hard moments.
  check (case when times = 0 then seconds = 0 and rest = 0 else seconds >= 30 and times * seconds + (times - 1) * rest + 600 <= minutes * 60 end)
);
alter table private.titan_shared_shapes enable row level security;
revoke all on private.titan_shared_shapes from public, anon, authenticated, service_role;

insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('shared_shapes', 'public.titan_challenges', 'ends_at', interval '30 days', 'kind = ''shape''', 'la même séance, envoyée à des amis : la forme, les personnes invitées et leur réponse')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep, extra_where = excluded.extra_where, purpose = excluded.purpose;

create or replace function private.titan_shape_uid(p_write boolean default true)
returns uuid language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(p_write);
begin
  if not private.titan_flag_on('screens.meme_seance') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  return u;
end;
$function$;

-- An invitation still worth an answer: in time, from somebody who is still a friend, and not hidden by the moderation (its title becomes « — »).
create or replace function private.titan_shape_open(p_user uuid, c public.titan_challenges)
returns boolean language sql stable security definer set search_path = '' as $$
  select c.ends_at > now() and c.title <> '—' and private.titan_are_friends(p_user, c.creator_id)
    and not exists (select 1 from public.profiles p where p.id = c.creator_id and coalesce(p.is_suspended, false));
$$;

-- The sessions of one person that can be the one. From the day of the sending, not its hour: a session written for « today » may carry noon. Both days
-- are read on the clock of the session.
create or replace function private.titan_shape_sessions(p_user uuid, p_from timestamptz, p_ends timestamptz)
returns table (log_id uuid, at timestamptz, sport text, together text) language sql stable security definer set search_path = '' as $$
  select s.log_id, s.at, s.sport, l.details ->> 'together'
    from private.titan_counted_sessions(p_user, p_from - interval '2 days', p_ends + interval '7 days', '-infinity') s join public.training_logs l on l.id = s.log_id
   where s.day >= private.titan_session_day(p_from, l.details);
$$;

-- The session of one person for one shape: the one chosen by hand first, then the earliest one saved from the card.
create or replace function private.titan_shape_session(p_challenge uuid, p_user uuid, p_from timestamptz, p_ends timestamptz)
returns table (sport text, linked boolean) language sql stable security definer set search_path = '' as $$
  select s.sport, r.log_id is not null
    from private.titan_shape_sessions(p_user, p_from, p_ends) s
    left join private.titan_common_results r on r.challenge_id = p_challenge and r.user_id = p_user and r.log_id = s.log_id
   where r.log_id is not null or s.together = p_challenge::text
   order by r.log_id is null, s.at, s.log_id limit 1;
$$;

create or replace function private.titan_shapes_view(u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(v.one order by v.ends_at desc, v.id), '[]'::jsonb) from (
    select c.id, c.ends_at, jsonb_build_object('id', c.id, 'min', x.minutes, 'times', x.times, 'seconds', x.seconds, 'rest', x.rest, 'startsAt', c.starts_at, 'endsAt', c.ends_at,
        'me', me.status, 'mine', c.creator_id = u, 'from', private.titan_crew_person(u, c.creator_id))
      -- Before accepting, one reads the shape and who sends it. Nothing about the others.
      || case when me.status = 'joined' then jsonb_build_object('total', g.total, 'done', g.done, 'people', g.people, 'iDid', g.mine, 'linked', g.linked) else '{}'::jsonb end
      -- Silent, declined or gone: one list, without a word on which.
      || case when c.creator_id = u then jsonb_build_object('sent', (select coalesce(jsonb_agg(p.who order by p.who ->> 'name', p.who ->> 'id'), '[]'::jsonb)
           from public.titan_challenge_members m cross join lateral (select private.titan_crew_person(u, m.user_id) as who) p
          where m.challenge_id = c.id and m.user_id <> u and m.status <> 'joined' and p.who is not null)) else '{}'::jsonb end as one
      from public.titan_challenge_members me join public.titan_challenges c on c.id = me.challenge_id and c.kind = 'shape' join private.titan_shared_shapes x on x.challenge_id = c.id
      cross join lateral (
        select count(*)::integer as total, count(h.sport)::integer as done,
            -- By name, never by time: nobody is first. Somebody I do not know is only counted.
            coalesce(jsonb_agg(p.who || jsonb_build_object('sport', h.sport) order by p.who ->> 'name', p.who ->> 'id') filter (where h.sport is not null and p.who is not null), '[]'::jsonb) as people,
            max(h.sport) filter (where m.user_id = u) as mine, coalesce(bool_or(h.linked) filter (where m.user_id = u), false) as linked
          from public.titan_challenge_members m join public.profiles q on q.id = m.user_id and (q.id = u or not coalesce(q.is_suspended, false))
          cross join lateral (select private.titan_crew_person(u, m.user_id) as who) p
          -- Someone in pause: the others read nothing of their days, as everywhere else.
          left join lateral private.titan_shape_session(c.id, m.user_id, c.starts_at, c.ends_at) h on m.user_id = u or not private.titan_crew_resting(m.user_id)
         where me.status = 'joined' and m.challenge_id = c.id and m.status = 'joined') g
     where me.user_id = u and c.ends_at > now() - interval '14 days' and c.title <> '—' and (me.status = 'joined' or (me.status = 'invited' and private.titan_shape_open(u, c)))
     order by c.ends_at desc, c.id limit 40) v;
$$;

create or replace function public.titan_meme_seance_v1()
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
begin return private.titan_shapes_view(private.titan_shape_uid(false)); end;
$function$;

create or replace function public.titan_meme_seance_create_v1(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := private.titan_shape_uid(); v_min integer; v_times integer; v_seconds integer; v_friends uuid[]; v_id uuid;
begin
  -- One sending at a time for each person: the counts below cannot be passed by two at once.
  perform private.titan_rate_limit(u, 'shape_create', 10);
  begin
    v_min := (p ->> 'min')::integer; v_times := (p ->> 'times')::integer; v_seconds := (p ->> 'seconds')::integer;
    select coalesce(array_agg(distinct x.value::uuid), '{}') into v_friends from jsonb_array_elements_text(p -> 'friends') x;
  exception when others then raise exception 'DEFI_INVALID' using errcode = '22023'; end;
  if v_times = 0 then v_seconds := 0; end if;
  if v_min is null or v_times is null or v_seconds is null or v_min not between 10 and 180 or v_times not between 0 and 20 or v_seconds not between 0 and 1200
     or (v_times > 0 and (v_seconds < 30 or v_times * v_seconds + (v_times - 1) * private.titan_shape_rest(v_seconds) + 600 > v_min * 60))
     or cardinality(v_friends) not between 1 and 10 or exists (select 1 from unnest(v_friends) f where f = u or not private.titan_are_friends(u, f)) then
    raise exception 'DEFI_INVALID' using errcode = '22023';
  end if;
  if (select count(*) from public.titan_challenges c where c.creator_id = u and c.kind = 'shape' and c.ends_at > now()) >= 5 then raise exception 'DEFI_LIMIT' using errcode = '22023'; end if;
  insert into public.titan_challenges (creator_id, title, metric, target, starts_at, ends_at, kind)
    values (u, 'La même séance', 'shape', 1, now(), now() + interval '3 days', 'shape') returning id into v_id;
  insert into private.titan_shared_shapes (challenge_id, minutes, times, seconds, rest) values (v_id, v_min, v_times, v_seconds, case when v_times = 0 then 0 else private.titan_shape_rest(v_seconds) end);
  insert into public.titan_challenge_members (challenge_id, user_id, status, joined_at)
    select v_id, u, 'joined', now() union all select v_id, f, 'invited', null from unnest(v_friends) f;
  perform private.titan_notice(f, 'invitation', u) from unnest(v_friends) f;
  return private.titan_shapes_view(u);
end;
$function$;

-- « Je l'ai déjà faite »: one of one's own sessions, since the day of the sending. Choosing again replaces it.
create or replace function public.titan_meme_seance_done_v1(p_challenge uuid, p_log uuid)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := private.titan_shape_uid(); c public.titan_challenges%rowtype;
begin
  perform private.titan_rate_limit(u, 'shape_done', 60);
  select x.* into c from public.titan_challenges x join public.titan_challenge_members m on m.challenge_id = x.id and m.user_id = u and m.status = 'joined' where x.id = p_challenge and x.kind = 'shape' and x.title <> '—';
  if not found then raise exception 'DEFI_NOT_FOUND' using errcode = '22023'; end if;
  if now() > c.ends_at + interval '7 days' then raise exception 'DEFI_CLOSED' using errcode = '22023'; end if;
  if not exists (select 1 from private.titan_shape_sessions(u, c.starts_at, c.ends_at) s where s.log_id = p_log) then
    raise exception 'SHAPE_LOG_INVALID' using errcode = '22023';
  end if;
  insert into private.titan_common_results (challenge_id, user_id, log_id) values (c.id, u, p_log)
    on conflict (challenge_id, user_id) do update set log_id = excluded.log_id, done_at = now();
  return private.titan_shapes_view(u);
end;
$function$;

-- What waits for an answer (20270105210100), with one more list once the flag is open. The rest of the answer is unchanged.
create or replace function public.titan_waiting_v1()
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(false);
begin
  return jsonb_build_object(
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('crew', i.crew_id, 'name', g.name, 'from', private.titan_crew_person(u, i.invited_by)) order by i.created_at), '[]'::jsonb)
      from private.titan_crew_invites i join public.guilds g on g.id = i.crew_id where i.user_id = u and private.titan_are_friends(u, i.invited_by)),
    'outings', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'who', w.who, 'sport', o.sport, 'area', o.area, 'startsAt', o.starts_at) order by o.starts_at), '[]'::jsonb)
      from private.titan_outing_guests g join private.titan_outings o on o.id = g.outing_id cross join lateral (select private.titan_crew_person(u, o.host_id) as who) w
     where g.user_id = u and g.status = 'invited' and not o.hidden and o.cancelled_at is null and o.starts_at > now() and w.who is not null
       and o.seats > (select count(*) from private.titan_outing_guests x where x.outing_id = o.id and x.status = 'going' and x.user_id <> o.host_id)),
    'proposals', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'who', w.who, 'sport', p.sport, 'day', p.day, 'minutes', p.minutes) order by p.day, p.created_at), '[]'::jsonb)
      from private.titan_session_proposals p cross join lateral (select private.titan_crew_person(u, p.from_id) as who) w
     where p.to_id = u and p.status = 'pending' and p.day >= private.titan_user_today(u) and w.who is not null),
    'defis', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'who', w.who, 'format', case c.metric when 'active_days' then 'jours' when 'route' then 'parcours' else 'epreuve' end) order by c.ends_at), '[]'::jsonb)
      from public.titan_challenge_members m join public.titan_challenges c on c.id = m.challenge_id and c.kind = 'commun' cross join lateral (select private.titan_crew_person(u, c.creator_id) as who) w
     where m.user_id = u and m.status = 'invited' and c.ends_at > now() and w.who is not null and private.titan_are_friends(u, c.creator_id)))
    || case when private.titan_flag_on('screens.meme_seance') then jsonb_build_object('shapes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'who', private.titan_crew_person(u, c.creator_id), 'min', x.minutes, 'times', x.times, 'seconds', x.seconds) order by c.ends_at, c.id), '[]'::jsonb)
      from public.titan_challenge_members m join public.titan_challenges c on c.id = m.challenge_id and c.kind = 'shape' join private.titan_shared_shapes x on x.challenge_id = c.id
     where m.user_id = u and m.status = 'invited' and private.titan_shape_open(u, c))) else '{}'::jsonb end;
end;
$function$;

-- The account export keeps every previous section and adds this one. The other people are not named: it is their data.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_shape_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_shape_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_shape_v1(p_uid) || jsonb_build_object('sharedSessions', coalesce((
    select jsonb_agg(jsonb_build_object('sent_by_me', c.creator_id = p_uid, 'minutes', x.minutes, 'times', x.times, 'seconds', x.seconds, 'rest', x.rest, 'starts_at', c.starts_at, 'ends_at', c.ends_at,
        'answer', m.status, 'joined_at', m.joined_at) order by c.starts_at, c.id)
      from public.titan_challenge_members m join public.titan_challenges c on c.id = m.challenge_id and c.kind = 'shape' join private.titan_shared_shapes x on x.challenge_id = c.id
     where m.user_id = p_uid), '[]'::jsonb));
$$;

revoke all on function private.titan_shape_rest(integer), private.titan_shape_uid(boolean), private.titan_shape_open(uuid, public.titan_challenges), private.titan_shape_session(uuid, uuid, timestamptz, timestamptz), private.titan_shape_sessions(uuid, timestamptz, timestamptz),
  private.titan_shapes_view(uuid), private.titan_export_extras_before_shape_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
revoke all on function public.titan_meme_seance_v1(), public.titan_meme_seance_create_v1(jsonb), public.titan_meme_seance_done_v1(uuid, uuid), public.titan_waiting_v1() from public, anon, authenticated;
grant execute on function public.titan_meme_seance_v1(), public.titan_meme_seance_create_v1(jsonb), public.titan_meme_seance_done_v1(uuid, uuid), public.titan_waiting_v1() to authenticated;

notify pgrst, 'reload schema';
