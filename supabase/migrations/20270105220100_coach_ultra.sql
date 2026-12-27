-- Mission N9 (27 December 2026) — « Coach et Coach Ultra ». NOT APPLIED: owner's approval required.
--
-- 1. public.titan_coach_board_v1        every athlete of a coach in one read: day by day and sport by sport, a count and minutes; the last
--                                       session; what is planned; the messages waiting. Before: 1 to 3 reads for each athlete.
--    public.titan_coach_board_seen_v1   « it is handled »: a reason leaves the list until its fact changes.
-- 2. public.titan_coach_series_v1       one gesture for several athletes (Coach Ultra): move, replace, lighten, send sessions or messages, follow the
--                                       new version of a programme. Checked first, session by session (« preview »), sent only as checked
--                                       (« send »), written in a journal, undone for 24 hours while the session has not started (« undo »).
-- 3. public.titan_coach_replies_v1      the coach's own ready replies.
--    public.titan_coach_invites_v1      several invitations at once, never more than the places left.
-- 4. private.titan_coach_capacity       following athletes comes with a Coach offer (decision of the owner, 27 December 2026): no place without one,
--                                       none with TITAN+ either; still five with Coach and fifteen with Coach Ultra. Being followed stays free.
--                                       Before: 3 without an offer, 20 with TITAN+. The follows of an offer that ends all wait, as those beyond the
--                                       places already did (20261121100000): nothing is erased, and they resume by themselves when the offer is back.
--                                       The texts of the website and of the applications say it too: they go out together with this file.
-- Flags, all absent (closed): screens.coach_board, screens.coach_series, screens.coach_invites.
--
-- The contract:
--   * nothing new is shown to a coach. The board follows the share exactly like « sessions » of the portal (follow not ended and not paused,
--     sport and start the athlete chose, not archived, never in the future). It holds no note, no exercise, and NEVER the effort, shared or
--     not: only « sessions » gives it, under the athlete's own choice (20270105180100);
--   * a series does nothing a coach cannot already do for one athlete, with the same rules: a session not answered yet is changed; an accepted
--     one gets a change that waits for the athlete's answer (follow-up, 20261130101100), and is left alone while the follow-up is closed; a
--     session done, declined, passed, moved by the athlete or already waiting for an answer is left alone, and the check says so;
--   * undoing never takes back what an athlete accepted: it asks. A message is never undone;
--   * the offer is asked for « preview », « send », « save » and the invitations only. A coach who stops paying keeps the journal, the undo and
--     the replies. Nothing is ever deleted by the end of an offer;
--   * a lost answer is sent again with the same op_id: nothing is done twice. Two tabs that send what they both checked: the second one finds that
--     the facts have changed, and nothing leaves (tools/db/test-coach-series-concurrency.sh).
-- The journal keeps 180 days (a daily purge). It is in the coach's account export, with the replies.
--
-- Tables created: private.titan_coach_board_seen, titan_coach_series, titan_coach_series_items, titan_coach_replies (row level security, no
-- right for any client). No existing column, row, session, XP or price is read or changed by the file itself. The applications work with and
-- without it. The export is wrapped once more, like 20270105180100. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: tools/db/rollback/v2-28.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

create table if not exists private.titan_coach_board_seen (
  link_id uuid not null references public.coach_links(id) on delete cascade,
  key text not null check (key ~ '^[a-z]{2,12}:[0-9A-Za-z,-]{1,110}$'),
  seen_at timestamptz not null default now(),
  primary key (link_id, key)
);
create table if not exists private.titan_coach_series (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  op_id uuid not null,
  kind text not null check (kind in ('shift', 'replace', 'lighten', 'assign', 'message', 'program')),
  params jsonb not null check (jsonb_typeof(params) = 'object'),
  results jsonb not null default '[]'::jsonb check (jsonb_typeof(results) = 'array'),
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  undo_counts jsonb,
  unique (coach_id, op_id)
);
create index if not exists titan_coach_series_coach_idx on private.titan_coach_series (coach_id, created_at desc);
create table if not exists private.titan_coach_series_items (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references private.titan_coach_series(id) on delete cascade,
  link_id uuid not null references public.coach_links(id) on delete cascade,
  assignment_id uuid references public.coach_assignments(id) on delete cascade,
  plan_id uuid references private.titan_coach_plans(id) on delete cascade,
  effect text not null check (effect in ('updated', 'change_proposed', 'created', 'cancelled', 'message', 'program')),
  before jsonb,
  after jsonb,
  revision_after integer,
  outcome text
);
create index if not exists titan_coach_series_items_series_idx on private.titan_coach_series_items (series_id);
create index if not exists titan_coach_series_items_link_idx on private.titan_coach_series_items (link_id);
create index if not exists titan_coach_series_items_assignment_idx on private.titan_coach_series_items (assignment_id);
create index if not exists titan_coach_series_items_plan_idx on private.titan_coach_series_items (plan_id);
create table if not exists private.titan_coach_replies (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists titan_coach_replies_coach_idx on private.titan_coach_replies (coach_id, created_at);
alter table private.titan_coach_board_seen enable row level security;
alter table private.titan_coach_series enable row level security;
alter table private.titan_coach_series_items enable row level security;
alter table private.titan_coach_replies enable row level security;
revoke all on private.titan_coach_board_seen, private.titan_coach_series, private.titan_coach_series_items, private.titan_coach_replies from public, anon, authenticated;

-- The cleaning every coach text already goes through (20261102100000), once.
create or replace function private.titan_coach_text(p text, p_max integer)
returns text language sql immutable set search_path = ''
as $$ select left(regexp_replace(btrim(coalesce(p, ''), E' \t\r\n'), '[\x01-\x09\x0b-\x1f\x7f<>]', '', 'g'), p_max) $$;
revoke all on function private.titan_coach_text(text, integer) from public, anon, authenticated;
-- The duration « sessions » gives a coach (20261121100000), word for word: the one the athlete gave, then the one of the file.
create or replace function private.titan_coach_shared_duration(p jsonb)
returns numeric language sql immutable set search_path = ''
as $$ select case when coalesce(p->>'duration', '') ~ '^[0-9]+([.][0-9]+)?$' then (p->>'duration')::numeric
                  when coalesce(p->>'val2', '') ~ '^[0-9]+([.][0-9]+)?$' then (p->>'val2')::numeric
                  when coalesce(p#>>'{gpxStats,movingMinutes}', '') ~ '^[0-9]+([.][0-9]+)?$' then (p#>>'{gpxStats,movingMinutes}')::numeric end $$;
revoke all on function private.titan_coach_shared_duration(jsonb) from public, anon, authenticated;

/* ---------- 1. The board ---------- */
-- p_data.days: the midnights of the reader (their own time zone), in order; planned_from: how far back « planned » goes (two weeks).
-- rows: { follow: { days: [[slot, sport, sessions, minutes, sessions without a duration]], last, planned, until, unread: { n, at }, seen } }.
create or replace function public.titan_coach_board_v1(p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s'
as $function$
declare v_uid uuid := auth.uid(); v_days timestamptz[]; v_n integer; v_from date; v_rows jsonb;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid and is_suspended is not true) then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.coach_board') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 4000 or jsonb_typeof(p_data->'days') is distinct from 'array' then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  begin
    select array_agg((e #>> '{}')::timestamptz order by i) into v_days from jsonb_array_elements(p_data->'days') with ordinality x(e, i);
    v_from := coalesce(nullif(p_data->>'planned_from', '')::date, current_date - 14);
  exception when others then raise exception 'INVALID_INPUT' using errcode = '22023'; end;
  v_n := coalesce(cardinality(v_days), 0);
  if v_n < 2 or v_n > 64 or array_position(v_days, null) is not null then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  if v_days[1] < now() - interval '400 days' or v_days[v_n] > now() + interval '2 days' or v_from < current_date - 400
     or exists (select 1 from generate_series(2, v_n) i where v_days[i] <= v_days[i - 1]) then raise exception 'INVALID_PERIOD' using errcode = '22023'; end if;
  select coalesce(jsonb_object_agg(l.id, jsonb_build_object('days', coalesce(d.v, '[]'::jsonb), 'last', last.v, 'planned', coalesce(p.v, '[]'::jsonb), 'until', p.until,
           'unread', (select case when count(*) > 0 then jsonb_build_object('n', count(*), 'at', min(m.created_at)) end from private.titan_coach_messages m where m.link_id = l.id and m.sender_id <> v_uid and m.read_at is null),
           'seen', (select coalesce(jsonb_agg(s.key order by s.seen_at, s.key), '[]'::jsonb) from private.titan_coach_board_seen s where s.link_id = l.id))), '{}'::jsonb)
    into v_rows
    from public.coach_links l
    left join lateral (
      select jsonb_agg(jsonb_build_array(q.slot, q.sport, q.n, q.minutes, q.bare) order by q.slot, q.sport) v from (
        select width_bucket(t.date, v_days) slot, t.sport, count(*) n, trim_scale(round(coalesce(sum(m.minutes), 0), 2)) minutes, count(*) filter (where m.minutes is null) bare
          from public.training_logs t
          cross join lateral (select coalesce(nullif(private.titan_coach_shared_duration(t.details), 0), nullif(case t.unit when 'min' then greatest(t.val, 0) when 'h' then greatest(t.val, 0) * 60 end, 0)) minutes) m
         where t.user_id = l.athlete_id and t.archived_at is null and t.date <= now() and t.date >= v_days[1] and t.date < v_days[v_n]
           and t.date >= l.since_date::timestamp at time zone 'UTC' and (l.sport is null or t.sport = l.sport)
         group by 1, 2) q) d on true
    left join lateral (
      select jsonb_build_object('date', t.date, 'sport', t.sport, 'val', t.val, 'unit', t.unit, 'duration', private.titan_coach_shared_duration(t.details)) v
        from public.training_logs t
       where t.user_id = l.athlete_id and t.archived_at is null and t.date <= now() and t.date >= l.since_date::timestamp at time zone 'UTC' and (l.sport is null or t.sport = l.sport)
       order by t.date desc, t.id desc limit 1) last on true
    left join lateral (
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('title', a.title, 'sport', a.sport, 'planned_date', a.day, 'status', a.status, 'declared', nullif(a.declared, false))) order by a.day, a.title)
               filter (where a.day between v_from and current_date + 14 and a.status <> 'cancelled') v,
             max(a.day) filter (where a.day >= current_date - 1 and a.status in ('accepted', 'proposed')) until
        from (select x.title, x.sport, x.status, coalesce(x.moved_date, x.planned_date) as day, x.done_declared_at is not null declared
                from public.coach_assignments x where x.link_id = l.id and x.planned_date >= v_from - 31) a) p on true
   where l.coach_id = v_uid and l.revoked_at is null and private.titan_coach_link_active(l.id);
  return jsonb_build_object('owner', v_uid, 'rows', v_rows);
end;
$function$;

create or replace function public.titan_coach_board_seen_v1(p_link uuid, p_key text, p_seen boolean default true)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.coach_board') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if private.titan_coach_link_role(p_link, v_uid) is distinct from 'coach' then raise exception 'SHARING_UNAVAILABLE' using errcode = '42501'; end if;
  if coalesce(p_key, '') !~ '^[a-z]{2,12}:[0-9A-Za-z,-]{1,110}$' then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  perform private.titan_rate_limit(v_uid, 'coach_board_seen', 600);
  if coalesce(p_seen, true) then
    insert into private.titan_coach_board_seen (link_id, key) values (p_link, p_key) on conflict (link_id, key) do update set seen_at = now();
  else
    delete from private.titan_coach_board_seen where link_id = p_link and key = p_key;
  end if;
  return jsonb_build_object('ok', true);
end;
$function$;

/* ---------- 2. One gesture for several athletes ---------- */
-- What the coach asks, read once and cleaned like every other coach text. Nothing here depends on an athlete.
create or replace function private.titan_coach_series_params(p_kind text, p jsonb)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_today date := (now() at time zone 'Europe/Paris')::date; v_from date; v_to date; v_days integer; v_text text; e jsonb; v_list jsonb := '[]'::jsonb; v_session jsonb;
  v_note text := nullif(private.titan_coach_text(regexp_replace(coalesce(p->>'note', ''), '[[:cntrl:]]', ' ', 'g'), 300), '');
begin
  if p_kind in ('shift', 'lighten') then
    begin v_from := greatest((p->>'from')::date, v_today); v_to := (p->>'to')::date; exception when others then raise exception 'INVALID_PERIOD' using errcode = '22023'; end;
    if v_from is null or v_to is null or v_to < v_from or v_to > v_from + 84 then raise exception 'INVALID_PERIOD' using errcode = '22023'; end if;
  end if;
  if p_kind = 'shift' then
    begin v_days := (p->>'days')::integer; exception when others then raise exception 'INVALID_PERIOD' using errcode = '22023'; end;
    if v_days is null or v_days = 0 or v_days < -14 or v_days > 28 then raise exception 'INVALID_PERIOD' using errcode = '22023'; end if;
    return jsonb_strip_nulls(jsonb_build_object('from', v_from, 'to', v_to, 'days', v_days, 'note', v_note));
  end if;
  if p_kind = 'lighten' then
    begin v_days := (p->>'percent')::integer; exception when others then raise exception 'INVALID_INPUT' using errcode = '22023'; end;
    v_text := private.titan_coach_text(regexp_replace(coalesce(p->>'line', ''), '[[:cntrl:]]', ' ', 'g'), 200);
    if v_days is null or v_days < 5 or v_days > 90 or v_text = '' then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
    return jsonb_strip_nulls(jsonb_build_object('from', v_from, 'to', v_to, 'percent', v_days, 'line', v_text, 'note', v_note));
  end if;
  if p_kind in ('replace', 'assign') then
    if p_kind = 'replace' then
      begin v_from := (p->>'day')::date; exception when others then raise exception 'INVALID_PERIOD' using errcode = '22023'; end;
      if v_from is null or v_from < v_today or v_from > v_today + 366 then raise exception 'INVALID_PERIOD' using errcode = '22023'; end if;
      v_session := jsonb_build_array(p->'session');
    else v_session := p->'sessions';
    end if;
    if jsonb_typeof(v_session) is distinct from 'array' or jsonb_array_length(v_session) not between 1 and 7 then raise exception 'BAD_SESSIONS' using errcode = '22023'; end if;
    for e in select x from jsonb_array_elements(v_session) x loop
      if jsonb_typeof(e) is distinct from 'object' then raise exception 'BAD_SESSIONS' using errcode = '22023'; end if;
      v_text := private.titan_coach_text(regexp_replace(coalesce(e->>'title', ''), '[[:cntrl:]]', ' ', 'g'), 100);
      if btrim(v_text) = '' then raise exception 'BAD_TITLE' using errcode = '22023'; end if;
      if not exists (select 1 from public.sports s where s.id = e->>'sport' and coalesce(s.is_active, true)) then raise exception 'SPORT_UNKNOWN' using errcode = '22023'; end if;
      if p_kind = 'assign' then
        begin v_to := (e->>'planned_date')::date; exception when others then raise exception 'INVALID_PERIOD' using errcode = '22023'; end;
        if v_to is null or v_to < v_today or v_to > v_today + 366 then raise exception 'INVALID_PERIOD' using errcode = '22023'; end if;
      else v_to := v_from;
      end if;
      v_list := v_list || jsonb_build_array(jsonb_build_object('title', btrim(v_text), 'sport', e->>'sport', 'planned_date', v_to, 'instructions', private.titan_coach_text(e->>'instructions', 2000)));
    end loop;
    return jsonb_strip_nulls(case when p_kind = 'replace' then jsonb_build_object('day', v_from, 'session', v_list->0, 'note', v_note) else jsonb_build_object('sessions', v_list) end);
  end if;
  if p_kind = 'message' then
    if jsonb_typeof(p->'messages') is distinct from 'object' then raise exception 'BAD_MESSAGE' using errcode = '22023'; end if;
    return jsonb_build_object();
  end if;
  if p_kind = 'program' then
    if not exists (select 1 from private.titan_coach_programs g where g.id::text = p->>'program_id' and g.coach_id = auth.uid() and g.archived_at is null) then raise exception 'PROGRAM_UNAVAILABLE' using errcode = '22023'; end if;
    return (select jsonb_strip_nulls(jsonb_build_object('program_id', g.id, 'title', g.title, 'version', g.version, 'note', v_note)) from private.titan_coach_programs g where g.id::text = p->>'program_id');
  end if;
  raise exception 'INVALID_INPUT' using errcode = '22023';
end;
$function$;

-- What the request does to one athlete, session by session. Nothing is written. « ref » names a line: the coach unticks it with « skip ».
create or replace function private.titan_coach_series_effects(l public.coach_links, p_kind text, p jsonb, p_skip jsonb default '[]'::jsonb, p_message text default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_today date := (now() at time zone 'Europe/Paris')::date; v_followup boolean := private.titan_flag_on('screens.coach_followup');
  a public.coach_assignments%rowtype; g private.titan_coach_plans%rowtype; r record; e jsonb; v_out jsonb := '[]'::jsonb; v_before jsonb; v_after jsonb; v_effect text; v_eff date; v_taken boolean := false; v_i integer := 0;
  v_kept text[]; v_base jsonb; v_new jsonb; f text;
begin
  if p_kind = 'message' then
    -- The same words twice within ten minutes are a second tab or a second try, never a second message.
    return jsonb_build_array(jsonb_build_object('ref', 'message', 'effect', case when exists (select 1 from private.titan_coach_messages m
        where m.link_id = l.id and m.sender_id = l.coach_id and m.body = p_message and m.created_at > now() - interval '10 minutes') then 'kept_already' else 'message' end,
      'after', jsonb_build_object('body', p_message)));
  end if;

  if p_kind = 'assign' then
    for e in select x from jsonb_array_elements(p->'sessions') x loop
      v_i := v_i + 1;
      v_effect := case when exists (select 1 from public.coach_assignments x where x.link_id = l.id and x.status <> 'cancelled' and x.planned_date = (e->>'planned_date')::date and x.sport = e->>'sport' and btrim(x.title) = e->>'title') then 'kept_already'
                       when p_skip ? ('n' || v_i) then 'skipped' else 'created' end;
      v_out := v_out || jsonb_build_array(jsonb_build_object('ref', 'n' || v_i, 'effect', v_effect, 'after', e));
    end loop;
  end if;

  if p_kind in ('shift', 'lighten', 'replace') then
    for a in select * from public.coach_assignments x where x.link_id = l.id and x.status <> 'cancelled'
                and coalesce(x.moved_date, x.planned_date) between coalesce((p->>'from')::date, (p->>'day')::date) and coalesce((p->>'to')::date, (p->>'day')::date)
                order by coalesce(x.moved_date, x.planned_date), x.created_at, x.title, x.id loop
      v_before := private.titan_coach_assignment_version(a);
      v_eff := coalesce(a.moved_date, a.planned_date);
      v_after := v_before || case p_kind
        when 'shift' then jsonb_build_object('planned_date', a.planned_date + (p->>'days')::integer)
        when 'lighten' then jsonb_build_object('instructions', case when starts_with(a.instructions, p->>'line') then a.instructions else rtrim((p->>'line') || E'\n' || a.instructions, E'\n') end)
        else (p->'session') || jsonb_build_object('planned_date', a.planned_date) end;
      v_effect := case
        when a.status = 'completed' or a.done_declared_at is not null then 'kept_done'
        when a.status = 'declined' then 'kept_declined'
        when a.pending_change is not null then 'kept_pending'
        when p_kind = 'shift' and a.moved_date is not null then 'kept_moved'
        when (v_after->>'planned_date')::date not between v_today and v_today + 366 then 'kept_out_of_range'
        when char_length(v_after->>'instructions') > 2000 then 'kept_long'
        when v_after = v_before then 'kept_already'
        when p_kind = 'replace' and v_taken then 'kept_other'
        when p_skip ? a.id::text then 'skipped'
        when a.status = 'proposed' then 'updated'
        when v_followup then 'change_proposed'
        else 'kept_accepted' end;
      if v_effect in ('updated', 'change_proposed') then v_taken := true; end if;
      v_out := v_out || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('ref', a.id, 'id', a.id, 'status', a.status, 'revision', a.revision, 'effect', v_effect, 'day', v_eff, 'before', v_before,
        'after', case when v_effect in ('updated', 'change_proposed', 'skipped', 'kept_accepted') then v_after end)));
    end loop;
  end if;

  -- The new version of a programme. Field by field: what this athlete has like the version sent follows the new one; what the coach adapted for
  -- them stays, and is listed. A session the new version no longer has is withdrawn only if it was never answered nor adapted.
  if p_kind = 'program' then
    for g in select * from private.titan_coach_plans x where x.link_id = l.id and x.coach_id = l.coach_id and x.state = 'sent' and x.program_id = (p->>'program_id')::uuid
                and x.program_version < (p->>'version')::integer and x.start_date + x.weeks * 7 > v_today order by x.start_date, x.id loop
      v_out := v_out || jsonb_build_array(jsonb_build_object('ref', g.id, 'effect', 'program', 'plan_id', g.id, 'revision', g.revision,
        'before', jsonb_build_object('program_version', g.program_version, 'weeks', g.weeks), 'after', jsonb_build_object('program_version', (p->>'version')::integer, 'start_date', g.start_date)));
      for r in
        with b as (select s from private.titan_coach_program_versions v, jsonb_array_elements(v.sessions) s where v.program_id = g.program_id and v.version = g.program_version),
             n as (select s from private.titan_coach_program_versions v, jsonb_array_elements(v.sessions) s where v.program_id = g.program_id and v.version = (p->>'version')::integer),
             t as (select x as line, x.plan_key as k from public.coach_assignments x where x.plan_id = g.id)
        select coalesce(t.k, n.s->>'key', b.s->>'key') k, b.s b, n.s n, t.line, coalesce((n.s->>'week')::integer, (t.line).plan_week, (b.s->>'week')::integer) week
          from b full join n on n.s->>'key' = b.s->>'key' full join t on t.k = coalesce(n.s->>'key', b.s->>'key')
         order by coalesce(coalesce((t.line).moved_date, (t.line).planned_date), g.start_date + (coalesce(n.s, b.s)->>'week')::integer * 7 + (coalesce(n.s, b.s)->>'day')::integer - 8), 1 loop
        a := r.line; v_kept := '{}'; v_before := null; v_after := null; v_effect := null;
        v_base := case when r.b is not null then jsonb_build_object('title', r.b->>'title', 'sport', r.b->>'sport', 'instructions', coalesce(r.b->>'instructions', ''), 'planned_date', g.start_date + (r.b->>'week')::integer * 7 + (r.b->>'day')::integer - 8) end;
        v_new := case when r.n is not null then jsonb_build_object('title', r.n->>'title', 'sport', r.n->>'sport', 'instructions', coalesce(r.n->>'instructions', ''), 'planned_date', g.start_date + (r.n->>'week')::integer * 7 + (r.n->>'day')::integer - 8) end;
        if a.id is null then
          if v_new is null then continue; end if;
          v_after := v_new;
          v_effect := case when v_base is not null then 'kept_removed' when (v_new->>'planned_date')::date < v_today then 'kept_past' when p_skip ? (left(g.id::text, 8) || ':' || r.k) then 'skipped' else 'created' end;
        else
          v_before := private.titan_coach_assignment_version(a);
          if a.status = 'cancelled' then
            -- Withdrawn for this athlete. A session that comes with this version only (sent, then undone) may be sent again on its own line.
            if v_new is null then continue; end if;
            v_effect := case when v_base is not null then 'kept_removed' when (v_new->>'planned_date')::date < v_today then 'kept_past' when p_skip ? a.id::text then 'skipped' else 'created' end;
            v_out := v_out || jsonb_build_array(jsonb_build_object('ref', a.id, 'id', a.id, 'revision', a.revision, 'effect', v_effect, 'after', v_new, 'plan_id', g.id, 'key', r.k, 'week', r.week));
            continue;
          end if;
          if v_base is not null then
            foreach f in array array['title', 'sport', 'planned_date', 'instructions'] loop if v_before->f is distinct from v_base->f then v_kept := v_kept || f; end if; end loop;
          else v_kept := array['added'];
          end if;
          if v_new is null then
            v_effect := case when a.status in ('completed', 'declined') or a.done_declared_at is not null or coalesce(a.moved_date, a.planned_date) < v_today then null
                             when v_kept <> '{}' then 'kept_adapted' when a.status = 'accepted' then 'kept_accepted' when p_skip ? a.id::text then 'skipped' else 'cancelled' end;
            if v_effect is null then continue; end if;
          else
            v_after := v_new;
            if v_base is not null then
              foreach f in array v_kept loop v_after := v_after || jsonb_build_object(f, v_before->f); end loop;
            else v_after := v_before;
            end if;
            v_effect := case
              when v_after = v_before then case when v_kept <> '{}' then 'kept_adapted' end
              when a.status = 'completed' or a.done_declared_at is not null then 'kept_done'
              when a.status = 'declined' then 'kept_declined'
              when coalesce(a.moved_date, a.planned_date) < v_today then 'kept_past'
              when a.pending_change is not null then 'kept_pending'
              when a.moved_date is not null and v_after->'planned_date' is distinct from v_before->'planned_date' then 'kept_moved'
              when (v_after->>'planned_date')::date not between v_today and v_today + 366 then 'kept_out_of_range'
              when p_skip ? a.id::text then 'skipped'
              when a.status = 'proposed' then 'updated'
              when v_followup then 'change_proposed'
              else 'kept_accepted' end;
            if v_effect is null then continue; end if;
          end if;
        end if;
        v_out := v_out || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('ref', coalesce(a.id::text, left(g.id::text, 8) || ':' || r.k), 'id', a.id, 'status', a.status, 'revision', a.revision, 'effect', v_effect,
          'day', coalesce(a.moved_date, a.planned_date), 'before', v_before, 'after', v_after, 'plan_id', g.id, 'key', r.k, 'week', r.week, 'adapted', case when v_kept <> '{}' then to_jsonb(v_kept) end)));
      end loop;
    end loop;
  end if;

  -- « clash »: that day already holds another session, which does not come from the same day.
  return (
    with eff as (select x.e, x.i from jsonb_array_elements(v_out) with ordinality x(e, i)),
      busy as (
        select x.id::text ref, coalesce(x.moved_date, x.planned_date) as day, null::date origin from public.coach_assignments x
         where x.link_id = l.id and x.status in ('proposed', 'accepted') and coalesce(x.moved_date, x.planned_date) >= v_today
           and not exists (select 1 from eff where eff.e->>'ref' = x.id::text and eff.e->>'effect' in ('updated', 'change_proposed', 'cancelled'))
        union all select eff.e->>'ref', (eff.e#>>'{after,planned_date}')::date, (eff.e->>'day')::date from eff where eff.e->>'effect' in ('updated', 'change_proposed', 'created'))
    select coalesce(jsonb_agg(case when eff.e->>'effect' in ('updated', 'change_proposed', 'created') and eff.e->>'day' is distinct from eff.e#>>'{after,planned_date}'
        and exists (select 1 from busy where busy.day = (eff.e#>>'{after,planned_date}')::date and busy.ref <> eff.e->>'ref' and (busy.origin is null or busy.origin is distinct from (eff.e->>'day')::date))
        then eff.e || '{"clash":true}'::jsonb else eff.e end order by eff.i), '[]'::jsonb) from eff);
end;
$function$;

-- Writes what was checked, for one athlete, and the journal. The caller holds the follow.
create or replace function private.titan_coach_series_apply(p_series uuid, l public.coach_links, p_effects jsonb, p_note text)
returns integer language plpgsql security definer set search_path = ''
as $function$
declare e jsonb; a public.coach_assignments%rowtype; v_n integer := 0; v_plan private.titan_coach_plans%rowtype;
begin
  if (select count(*) from public.coach_assignments where link_id = l.id) + (select count(*) from jsonb_array_elements(p_effects) x where x->>'effect' = 'created') > 500 then raise exception 'ASSIGNMENT_LIMIT' using errcode = '22023'; end if;
  for e in select x from jsonb_array_elements(p_effects) x where x->>'effect' in ('updated', 'change_proposed', 'created', 'cancelled', 'message') loop
    v_n := v_n + 1; a := null;
    case e->>'effect'
    when 'message' then perform public.titan_coach_message_send_v1(l.id, e#>>'{after,body}');
    when 'created' then
      if e ? 'id' then
        update public.coach_assignments set title = e#>>'{after,title}', sport = e#>>'{after,sport}', planned_date = (e#>>'{after,planned_date}')::date, instructions = coalesce(e#>>'{after,instructions}', ''), status = 'proposed', moved_date = null,
            discuss_note = null, discuss_at = null, revision = revision + 1, updated_at = now() where id = (e->>'id')::uuid returning * into a;
      else insert into public.coach_assignments (link_id, title, sport, planned_date, instructions, plan_id, plan_key, plan_week)
        values (l.id, e#>>'{after,title}', e#>>'{after,sport}', (e#>>'{after,planned_date}')::date, coalesce(e#>>'{after,instructions}', ''), (e->>'plan_id')::uuid, e->>'key', (e->>'week')::smallint) returning * into a;
      end if;
    when 'cancelled' then
      update public.coach_assignments set status = 'cancelled', discuss_note = null, discuss_at = null, revision = revision + 1, updated_at = now() where id = (e->>'id')::uuid returning * into a;
    when 'updated' then
      -- « plan_revised », one session: the words the athlete's history already has for a change made before their answer.
      update public.coach_assignments set title = e#>>'{after,title}', sport = e#>>'{after,sport}', planned_date = (e#>>'{after,planned_date}')::date, instructions = coalesce(e#>>'{after,instructions}', ''),
          moved_date = case when (e#>>'{after,planned_date}')::date is distinct from planned_date then null else moved_date end,
          discuss_note = null, discuss_at = null, coach_seen_key = null, revision = revision + 1, updated_at = now(),
          history = private.titan_coach_history_cap(history || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('k', 'plan_revised', 'at', now(), 'before', e->'before', 'after', e->'after', 'scope', 'occurrence', 'note', p_note))))
        where id = (e->>'id')::uuid returning * into a;
    else
      update public.coach_assignments set pending_change = jsonb_strip_nulls((e->'after') || jsonb_build_object('note', p_note, 'at', now(), 'from_status', status)), revision = revision + 1, updated_at = now(), coach_seen_key = null,
          history = private.titan_coach_history_cap(history || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('k', 'change_proposed', 'at', now(), 'before', e->'before', 'after', e->'after', 'note', p_note))))
        where id = (e->>'id')::uuid returning * into a;
    end case;
    insert into private.titan_coach_series_items (series_id, link_id, assignment_id, plan_id, effect, before, after, revision_after)
      values (p_series, l.id, a.id, (e->>'plan_id')::uuid, e->>'effect', e->'before', case when e->>'effect' = 'message' then null else e->'after' end, a.revision);
  end loop;
  for e in select x from jsonb_array_elements(p_effects) x where x->>'effect' = 'program' loop
    update private.titan_coach_plans set program_version = (e#>>'{after,program_version}')::integer, version = version + 1, revision = revision + 1, updated_at = now(),
        weeks = greatest(weeks, (select v.weeks from private.titan_coach_program_versions v where v.program_id = titan_coach_plans.program_id and v.version = (e#>>'{after,program_version}')::integer))
      where id = (e->>'plan_id')::uuid returning * into v_plan;
    insert into private.titan_coach_plan_versions (plan_id, version, kind, op_id, summary, snapshot, actor)
      values (v_plan.id, v_plan.version, 'revision', p_series, jsonb_build_object('program_version', v_plan.program_version, 'counts', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb) from (
        select x->>'effect' k, count(*) n from jsonb_array_elements(p_effects) x where x->>'plan_id' = v_plan.id::text and x->>'effect' <> 'program' group by 1) q)), private.titan_coach_plan_snapshot(v_plan.id), l.coach_id);
    insert into private.titan_coach_series_items (series_id, link_id, plan_id, effect, before, after, revision_after) values (p_series, l.id, v_plan.id, 'program', e->'before', e->'after', v_plan.version);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$;

-- Back to before, line by line: undone (nobody had answered), asked (the athlete accepted since: they decide), or kept, with the reason.
create or replace function private.titan_coach_series_undo(p private.titan_coach_series)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_today date := (now() at time zone 'Europe/Paris')::date; v_followup boolean := private.titan_flag_on('screens.coach_followup');
  i private.titan_coach_series_items%rowtype; l public.coach_links%rowtype; a public.coach_assignments%rowtype; v_out text; v_before jsonb;
begin
  for l in select * from public.coach_links x where x.id in (select link_id from private.titan_coach_series_items where series_id = p.id) order by x.id for update loop
    for i in select * from private.titan_coach_series_items where series_id = p.id and link_id = l.id order by id loop
      if l.revoked_at is not null then v_out := 'kept_gone';
      elsif i.effect = 'program' then
        update private.titan_coach_plans set program_version = (i.before->>'program_version')::integer, weeks = (i.before->>'weeks')::smallint, version = version + 1, revision = revision + 1, updated_at = now()
          where id = i.plan_id and state = 'sent' and version = i.revision_after;
        if found then
          insert into private.titan_coach_plan_versions (plan_id, version, kind, summary, snapshot, actor)
            select g.id, g.version, 'revision', jsonb_build_object('program_version', g.program_version, 'undone', true), private.titan_coach_plan_snapshot(g.id), p.coach_id from private.titan_coach_plans g where g.id = i.plan_id;
          v_out := 'undone';
        else v_out := 'kept_changed'; end if;
      else
        select * into a from public.coach_assignments where id = i.assignment_id for update;
        v_out := case
          when a.id is null then 'kept_gone'
          when a.status = 'completed' or a.done_declared_at is not null or coalesce(a.moved_date, a.planned_date) < v_today then 'kept_started'
          when i.effect = 'created' then case when a.status in ('proposed', 'accepted') then 'cancel' when a.status = 'cancelled' then 'undone' else 'kept_answered' end
          when i.effect = 'cancelled' then case when a.status = 'cancelled' and a.revision = i.revision_after then 'back' else 'kept_changed' end
          when i.effect = 'change_proposed' and a.revision = i.revision_after then 'withdraw'
          when i.effect = 'updated' and a.revision = i.revision_after then 'restore'
          -- Their answer came since. Declined: nothing to take back. Accepted as sent: the former version is proposed, they decide.
          when a.status = 'declined' or private.titan_coach_assignment_version(a) = i.before then 'kept_answered'
          when a.status = 'accepted' and a.pending_change is null and private.titan_coach_assignment_version(a) = i.after and v_followup then 'ask'
          when a.status = 'accepted' then 'kept_answered'
          else 'kept_changed' end;
        v_before := i.before;
        if v_out = 'cancel' then
          update public.coach_assignments set status = 'cancelled', discuss_note = null, discuss_at = null, revision = revision + 1, updated_at = now() where id = a.id;
        elsif v_out = 'back' then
          update public.coach_assignments set status = 'proposed', revision = revision + 1, updated_at = now() where id = a.id;
        elsif v_out = 'withdraw' then
          update public.coach_assignments set pending_change = null, revision = revision + 1, updated_at = now(), history = private.titan_coach_history_cap(history || jsonb_build_array(jsonb_build_object('k', 'change_withdrawn', 'at', now()))) where id = a.id;
        elsif v_out = 'restore' then
          update public.coach_assignments set title = v_before->>'title', sport = v_before->>'sport', planned_date = (v_before->>'planned_date')::date, instructions = coalesce(v_before->>'instructions', ''), revision = revision + 1, updated_at = now(),
              history = private.titan_coach_history_cap(history || jsonb_build_array(jsonb_build_object('k', 'plan_revised', 'at', now(), 'before', private.titan_coach_assignment_version(a), 'after', v_before, 'scope', 'occurrence'))) where id = a.id;
        elsif v_out = 'ask' then
          if (v_before->>'planned_date')::date < v_today then v_out := 'kept_answered';
          else
            update public.coach_assignments set pending_change = v_before || jsonb_build_object('at', now(), 'from_status', status), revision = revision + 1, updated_at = now(), coach_seen_key = null,
                history = private.titan_coach_history_cap(history || jsonb_build_array(jsonb_build_object('k', 'change_proposed', 'at', now(), 'before', private.titan_coach_assignment_version(a), 'after', v_before))) where id = a.id;
          end if;
        end if;
        v_out := case when v_out in ('cancel', 'back', 'withdraw', 'restore') then 'undone' when v_out = 'ask' then 'asked' else v_out end;
      end if;
      update private.titan_coach_series_items set outcome = v_out where id = i.id;
    end loop;
  end loop;
  return (select coalesce(jsonb_object_agg(q.outcome, q.n), '{}'::jsonb) from (select outcome, count(*) n from private.titan_coach_series_items where series_id = p.id and effect <> 'program' group by 1) q);
end;
$function$;

create or replace function public.titan_coach_series_v1(p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '20s'
as $function$
declare
  v_uid uuid := auth.uid(); v_kind text; v_links uuid[]; v_id uuid; v_op uuid; v_params jsonb; v_rows jsonb := '[]'::jsonb; v_row jsonb; v_effects jsonb; v_key text; v_error text; v_text text; v_n integer; v_total integer := 0;
  l public.coach_links%rowtype; v_series private.titan_coach_series%rowtype;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid and is_suspended is not true) then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 120000 then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;

  -- The journal: what was done, for whom, and whether it can still be undone. It names only the athletes still followed.
  if p_action = 'list' then
    return jsonb_build_object('owner', v_uid, 'rows', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', s.id, 'kind', s.kind, 'params', s.params, 'created_at', s.created_at, 'undone_at', s.undone_at, 'undo_counts', s.undo_counts,
        'until', case when s.kind <> 'message' and s.undone_at is null and s.created_at > now() - interval '24 hours' then s.created_at + interval '24 hours' end,
        'sent', (select count(*) from jsonb_array_elements(s.results) x where x->>'status' = 'sent'),
        'names', (select coalesce(jsonb_agg(f.username order by f.username), '[]'::jsonb) from jsonb_array_elements(s.results) x join public.coach_links k on k.id = (x->>'link_id')::uuid and k.revoked_at is null join public.profiles f on f.id = k.athlete_id where x->>'status' = 'sent')))
        order by s.created_at desc), '[]'::jsonb) from (select * from private.titan_coach_series x where x.coach_id = v_uid order by x.created_at desc limit 30) s),
      -- The programmes whose new version waits for athletes who follow an older one.
      'programs', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'version', q.version, 'n', q.n) order by q.title, q.id), '[]'::jsonb) from (select m.id, m.title, m.version, count(distinct g.link_id) n from private.titan_coach_plans g join private.titan_coach_programs m on m.id = g.program_id and m.archived_at is null join public.coach_links k on k.id = g.link_id and k.revoked_at is null
        where g.coach_id = v_uid and g.state = 'sent' and g.program_version < m.version and g.start_date + g.weeks * 7 > (now() at time zone 'Europe/Paris')::date group by 1, 2, 3) q));
  end if;
  if p_action in ('serie', 'undo') then
    begin v_id := (p_data->>'id')::uuid; exception when others then raise exception 'INVALID_INPUT' using errcode = '22023'; end;
    select * into v_series from private.titan_coach_series where id = v_id and coach_id = v_uid for update;
    if not found then raise exception 'SERIES_UNAVAILABLE' using errcode = '42501'; end if;
    if p_action = 'undo' then
      if v_series.undone_at is not null then raise exception 'SERIES_UNDONE' using errcode = '22023'; end if;
      if v_series.kind = 'message' or v_series.created_at <= now() - interval '24 hours' then raise exception 'SERIES_LOCKED' using errcode = '22023'; end if;
      v_row := private.titan_coach_series_undo(v_series);
      update private.titan_coach_series set undone_at = now(), undo_counts = v_row where id = v_series.id;
      return jsonb_build_object('ok', true, 'id', v_series.id, 'counts', v_row);
    end if;
    return jsonb_build_object('owner', v_uid, 'id', v_series.id, 'kind', v_series.kind, 'params', v_series.params, 'created_at', v_series.created_at, 'undone_at', v_series.undone_at, 'rows', (
      select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('link_id', x.link_id, 'athlete_name', f.username, 'effect', x.effect, 'before', x.before, 'after', x.after, 'outcome', x.outcome)) order by f.username, coalesce(x.after->>'planned_date', x.before->>'planned_date'), x.id), '[]'::jsonb)
        from private.titan_coach_series_items x join public.coach_links k on k.id = x.link_id and k.revoked_at is null join public.profiles f on f.id = k.athlete_id where x.series_id = v_series.id));
  end if;

  if p_action is null or p_action not in ('preview', 'send') then raise exception 'INVALID_ACTION' using errcode = '22023'; end if;
  if not private.titan_flag_on('screens.coach_series') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  v_kind := p_data->>'kind';
  if p_action = 'send' then
    begin v_op := (p_data->>'op_id')::uuid; exception when others then raise exception 'INVALID_INPUT' using errcode = '22023'; end;
    if v_op is null then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
    perform pg_advisory_xact_lock(hashtextextended('coach_series:' || v_uid, 0));
    select * into v_series from private.titan_coach_series where coach_id = v_uid and op_id = v_op;
    if found then return jsonb_build_object('ok', true, 'already', true, 'id', v_series.id, 'kind', v_series.kind, 'created_at', v_series.created_at, 'rows', v_series.results); end if;
  end if;
  if (select c.plan from private.titan_coach_plan(v_uid) c) is distinct from 'coach_pro' then raise exception 'COACH_ULTRA_ONLY' using errcode = '42501'; end if;
  begin select array_agg(distinct (x #>> '{}')::uuid) into v_links from jsonb_array_elements(p_data->'links') x; exception when others then raise exception 'INVALID_INPUT' using errcode = '22023'; end;
  if coalesce(cardinality(v_links), 0) not between 1 and 60 or array_position(v_links, null) is not null then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  if p_data ? 'skip' and jsonb_typeof(p_data->'skip') is distinct from 'object' or p_data ? 'keys' and jsonb_typeof(p_data->'keys') is distinct from 'object' then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  if v_kind = 'message' and not private.titan_flag_on('screens.coachtools') or v_kind = 'program' and not private.titan_flag_on('screens.coach_programs') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  v_params := private.titan_coach_series_params(v_kind, p_data);
  if p_action = 'send' then
    perform private.titan_rate_limit(v_uid, 'coach_series', 60);
    insert into private.titan_coach_series (coach_id, op_id, kind, params) values (v_uid, v_op, v_kind, v_params) returning * into v_series;
  end if;
  foreach v_id in array (select array_agg(x order by x) from unnest(v_links) x) loop
    v_error := null; v_effects := null; v_key := null; v_n := 0; v_row := jsonb_build_object('link_id', v_id);
    begin
      if p_action = 'send' then select * into l from public.coach_links where id = v_id and coach_id = v_uid and revoked_at is null for update;
      else select * into l from public.coach_links where id = v_id and coach_id = v_uid and revoked_at is null; end if;
      if not found then raise exception 'SHARING_UNAVAILABLE'; end if;
      v_row := v_row || jsonb_build_object('athlete_name', (select username from public.profiles where id = l.athlete_id));
      if not private.titan_coach_link_active(l.id) then raise exception 'COACH_CAPACITY_PAUSED'; end if;
      if v_kind = 'message' then
        v_text := btrim(regexp_replace(coalesce(p_data#>>array['messages', l.id::text], ''), '[\x01-\x09\x0b-\x1f\x7f]', '', 'g'));
        if v_text = '' or char_length(v_text) > 1000 then raise exception 'BAD_MESSAGE'; end if;
      end if;
      if p_action = 'send' then perform 1 from public.coach_assignments where link_id = l.id for update; end if;
      v_effects := private.titan_coach_series_effects(l, v_kind, v_params, coalesce(p_data#>array['skip', l.id::text], '[]'::jsonb), v_text);
      v_key := left(md5(v_effects::text), 16);
      if p_action = 'preview' then v_row := v_row || jsonb_build_object('key', v_key, 'effects', v_effects);
      else
        if p_data#>>array['keys', l.id::text] is distinct from v_key then raise exception 'COACH_CONFLICT'; end if;
        v_n := private.titan_coach_series_apply(v_series.id, l, v_effects, v_params->>'note');
        v_row := v_row || jsonb_build_object('status', case when v_n > 0 then 'sent' else 'nothing' end, 'counts', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb) from (select x->>'effect' k, count(*) n from jsonb_array_elements(v_effects) x where x->>'effect' <> 'program' group by 1) q));
      end if;
    exception when others then
      -- One athlete at a time: what fails for one is undone for that one, and said.
      v_n := 0; v_error := case when sqlerrm ~ '^[A-Z_]{3,40}$' then sqlerrm else 'UNAVAILABLE' end;
      v_row := v_row || jsonb_build_object('error', v_error) || case when p_action = 'send' then '{"status":"error"}'::jsonb else '{}'::jsonb end;
    end;
    v_total := v_total + v_n;
    v_rows := v_rows || jsonb_build_array(v_row);
  end loop;
  if v_kind = 'message' and v_total = 0 and not exists (select 1 from jsonb_array_elements(v_rows) x where x->>'error' is distinct from 'BAD_MESSAGE') then raise exception 'BAD_MESSAGE' using errcode = '22023'; end if;
  if p_action = 'preview' then return jsonb_build_object('ok', true, 'owner', v_uid, 'kind', v_kind, 'params', v_params, 'rows', v_rows); end if;
  if v_total = 0 then delete from private.titan_coach_series where id = v_series.id;
  else update private.titan_coach_series set results = (select jsonb_agg(x - 'athlete_name') from jsonb_array_elements(v_rows) x) where id = v_series.id; end if;
  return jsonb_build_object('ok', true, 'already', false, 'id', case when v_total > 0 then v_series.id end, 'kind', v_kind, 'created_at', v_series.created_at, 'rows', v_rows);
end;
$function$;

/* ---------- 3. Ready replies, several invitations ---------- */
create or replace function public.titan_coach_replies_v1(p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_id uuid; v_body text; v private.titan_coach_replies%rowtype;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid and is_suspended is not true) then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_action = 'list' then
    return jsonb_build_object('owner', v_uid, 'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body) order by r.created_at, r.id), '[]'::jsonb) from private.titan_coach_replies r where r.coach_id = v_uid));
  end if;
  begin v_id := nullif(p_data->>'id', '')::uuid; exception when others then raise exception 'INVALID_INPUT' using errcode = '22023'; end;
  if p_action = 'delete' then
    delete from private.titan_coach_replies where id = v_id and coach_id = v_uid;
    return jsonb_build_object('ok', true);
  end if;
  if p_action is distinct from 'save' then raise exception 'INVALID_ACTION' using errcode = '22023'; end if;
  if not private.titan_flag_on('screens.coach_series') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if (select c.plan from private.titan_coach_plan(v_uid) c) is distinct from 'coach_pro' then raise exception 'COACH_ULTRA_ONLY' using errcode = '42501'; end if;
  perform private.titan_rate_limit(v_uid, 'coach_reply', 120);
  v_body := btrim(regexp_replace(coalesce(p_data->>'body', ''), '[\x01-\x09\x0b-\x1f\x7f]', '', 'g'));
  if v_body = '' or char_length(v_body) > 1000 then raise exception 'BAD_MESSAGE' using errcode = '22023'; end if;
  if v_id is null then
    if (select count(*) from private.titan_coach_replies where coach_id = v_uid) >= 30 then raise exception 'REPLY_LIMIT' using errcode = '22023'; end if;
    insert into private.titan_coach_replies (coach_id, body) values (v_uid, v_body) returning * into v;
  else
    update private.titan_coach_replies set body = v_body, updated_at = now() where id = v_id and coach_id = v_uid returning * into v;
    if not found then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  end if;
  return jsonb_build_object('ok', true, 'reply', jsonb_build_object('id', v.id, 'body', v.body));
end;
$function$;

-- Ordinary invitations (one use, seven days, only their hash is kept), several at once: a coach who arrives with a team. The names stay on the
-- coach's device: the server never receives them.
create or replace function public.titan_coach_invites_v1(p_count integer)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_token text; v_invite private.coach_invites%rowtype; v_out jsonb := '[]'::jsonb; v_wait integer;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid and is_suspended is not true) then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.coach_invites') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_count is null or p_count < 1 or p_count > 60 then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  if (select c.plan from private.titan_coach_plan(v_uid) c) is distinct from 'coach_pro' then raise exception 'COACH_ULTRA_ONLY' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = v_uid for update;
  select count(*) into v_wait from private.coach_invites where coach_id = v_uid and revoked_at is null and accepted_by is null and expires_at > now();
  if (select count(*) from public.coach_links where coach_id = v_uid and revoked_at is null) + v_wait + p_count > private.titan_coach_capacity(v_uid) then raise exception 'COACH_CAPACITY'; end if;
  if (select count(*) from private.coach_invites where coach_id = v_uid and created_at > now() - interval '1 day') + p_count > 60 then raise exception 'INVITE_LIMIT'; end if;
  for i in 1..p_count loop
    v_token := encode(extensions.gen_random_bytes(24), 'hex');
    insert into private.coach_invites (coach_id, token_hash) values (v_uid, encode(extensions.digest(v_token, 'sha256'), 'hex')) returning * into v_invite;
    v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_invite.id, 'token', v_token, 'expires_at', v_invite.expires_at));
  end loop;
  return jsonb_build_object('owner', v_uid, 'rows', v_out);
end;
$function$;

revoke all on function private.titan_coach_series_params(text, jsonb), private.titan_coach_series_effects(public.coach_links, text, jsonb, jsonb, text), private.titan_coach_series_apply(uuid, public.coach_links, jsonb, text),
  private.titan_coach_series_undo(private.titan_coach_series) from public, anon, authenticated;
revoke all on function public.titan_coach_board_v1(jsonb), public.titan_coach_board_seen_v1(uuid, text, boolean), public.titan_coach_series_v1(text, jsonb), public.titan_coach_replies_v1(text, jsonb), public.titan_coach_invites_v1(integer) from public, anon;
grant execute on function public.titan_coach_board_v1(jsonb), public.titan_coach_board_seen_v1(uuid, text, boolean), public.titan_coach_series_v1(text, jsonb), public.titan_coach_replies_v1(text, jsonb), public.titan_coach_invites_v1(integer) to authenticated;

/* ---------- 4. The account export ---------- */
do $$ begin
  if to_regprocedure('private.titan_export_extras_v131_before_coach_ultra_v1(uuid)') is null then
    alter function private.titan_export_extras_v131_v1(uuid) rename to titan_export_extras_v131_before_coach_ultra_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v131_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_v131_before_coach_ultra_v1(p_uid) || jsonb_build_object(
    'coachSeries', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind', s.kind, 'params', s.params, 'created_at', s.created_at, 'undone_at', s.undone_at,
        'items', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('link_id', i.link_id, 'effect', i.effect, 'before', i.before, 'after', i.after, 'outcome', i.outcome)) order by i.link_id, i.id), '[]'::jsonb) from private.titan_coach_series_items i where i.series_id = s.id))) order by s.created_at), '[]'::jsonb)
      from private.titan_coach_series s where s.coach_id = p_uid),
    'coachReplies', (select coalesce(jsonb_agg(jsonb_build_object('body', r.body, 'created_at', r.created_at, 'updated_at', r.updated_at) order by r.created_at), '[]'::jsonb) from private.titan_coach_replies r where r.coach_id = p_uid),
    'coachBoardSeen', (select coalesce(jsonb_agg(jsonb_build_object('link_id', b.link_id, 'key', b.key, 'seen_at', b.seen_at) order by b.seen_at), '[]'::jsonb) from private.titan_coach_board_seen b join public.coach_links l on l.id = b.link_id where l.coach_id = p_uid));
$$;
revoke all on function private.titan_export_extras_v131_before_coach_ultra_v1(uuid), private.titan_export_extras_v131_v1(uuid) from public, anon, authenticated;

/* ---------- 7. What is not kept ---------- */
-- 180 days of journal, 90 days of « it is handled », whether the coach comes back or not.
create or replace function private.titan_coach_ultra_purge()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer; v_all integer;
begin
  delete from private.titan_coach_series where created_at < now() - interval '180 days'; get diagnostics v_all = row_count;
  delete from private.titan_coach_board_seen where seen_at < now() - interval '90 days'; get diagnostics v_n = row_count;
  return v_all + v_n;
end $$;
revoke all on function private.titan_coach_ultra_purge() from public, anon, authenticated;
-- Every day where pg_cron exists (it does in production, not on the local bench).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and not exists (select 1 from cron.job where jobname = 'titan_coach_ultra_purge') then
    perform cron.schedule('titan_coach_ultra_purge', '43 4 * * *', 'select private.titan_coach_ultra_purge();');
  end if;
exception when others then
  raise notice 'titan_coach_ultra_purge not scheduled: %', sqlerrm;
end $$;

-- ---- 4. The places come from the offer, and from nothing else.
create or replace function private.titan_coach_capacity(p_uid uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce((select p.seats from private.titan_coach_plan(p_uid) p), 0);
$function$;
revoke all on function private.titan_coach_capacity(uuid) from public, anon, authenticated;

-- Guard: nothing opened, nothing lost.
do $titan_coach_ultra_guard$
declare v_uid uuid := gen_random_uuid(); v_lost text[]; f text;
begin
  select array_agg(k order by k) into v_lost from jsonb_object_keys(private.titan_export_extras_v131_before_coach_ultra_v1(v_uid)) k where not private.titan_export_extras_v131_v1(v_uid) ? k;
  if v_lost is not null then raise exception 'coach ultra wrapper lost export sections: %', v_lost; end if;
  foreach f in array array['titan_coach_board_seen', 'titan_coach_series', 'titan_coach_series_items', 'titan_coach_replies'] loop
    if not (select relrowsecurity from pg_class where oid = ('private.' || f)::regclass) or has_table_privilege('authenticated', 'private.' || f, 'SELECT') or has_table_privilege('anon', 'private.' || f, 'SELECT') then
      raise exception 'private.% is not closed', f;
    end if;
  end loop;
end $titan_coach_ultra_guard$;

notify pgrst, 'reload schema';
