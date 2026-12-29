-- F15, the chosen measure and the cairn. PREPARED, NOT APPLIED: owner's approval required.
--
-- For four weeks, alone or with their group of ten, people choose one measure of their own sport. Noting it lays one stone, the same for everybody and
-- for every result. The others read one word (noted, equalled, improved), never the figure, unless the person shows it to them, one by one.
--   1. private.titan_cairns: a group or one person, a first day, twenty-eight days. Who began it is not kept.
--   2. private.titan_cairn_members: sport, measure, the word, and the last figure ONLY while it is shown to somebody. The figure is sent by the
--      application after the person's choice; the server keeps none before, and forgets it when the last person is taken back.
--   3. private.titan_cairn_stones: one line per person and day. A rest, an injury or a departure takes no stone back; an erased account leaves its
--      number of stones, and nothing else.
--   4. private.titan_cairn_shares: « I show my figure to this person ». Nobody else reads it, and who shows to whom stays between the two.
--      Four months after a choice, the night takes the line, its days and its word. The cairn stays with its number of stones, for as long as the group.
--   5. Leaving the group, blocking somebody or erasing an account takes back what was shown, by the tables themselves.
--   6. titan_cairn_v1(), titan_cairn_act_v1(), titan_cairn_note_v1(): read; choose, leave, show, hide; lay the stones of one's own sessions.
-- No goal, no count per person, no order but the names: nothing says who is last. No XP, no credit, no rank, no notice.
-- Rules in place, reused: people of the same group (N8), blocks, someone resting, suspended accounts, the day of the session on its own clock.
-- Everything answers FEATURE_DISABLED while the flag « screens.cairn » is closed. The applications work with and without this file.
-- No existing row is read or changed by the file itself. Needs 20270105210100 (groups) and 20270105280100 (export chain).
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-38.sql. The cairns are kept there.

create table if not exists private.titan_cairns (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid references public.guilds(id) on delete cascade,
  solo_of uuid references auth.users(id) on delete cascade,
  starts_on date not null,
  ends_on date not null check (ends_on = starts_on + 27),
  -- The stones whose person is gone or whose line is four months old: a number, nobody's.
  kept_stones integer not null default 0 check (kept_stones >= 0),
  created_at timestamptz not null default now(),
  check (num_nonnulls(crew_id, solo_of) = 1)
);
create index if not exists titan_cairns_crew_idx on private.titan_cairns (crew_id, starts_on desc) where crew_id is not null;
create index if not exists titan_cairns_solo_idx on private.titan_cairns (solo_of, starts_on desc) where solo_of is not null;

create table if not exists private.titan_cairn_members (
  cairn_id uuid not null references private.titan_cairns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sport text not null check (sport ~ '^[a-z0-9_]{1,60}$'),
  measure text not null check (measure ~ '^[A-Za-z_]{1,30}$'),
  -- Read by its owner only.
  exercise text check (char_length(exercise) between 1 and 120 and exercise !~ '[<>[:cntrl:]]'),
  since date not null,
  left_on date,
  word text check (word in ('notee', 'egalee', 'amelioree')),
  figure numeric check (figure between 0 and 1000000),
  figure_text text check (figure_text ~ '^[0-9A-Za-z+/ .-]{1,12}$'),
  figure_log uuid references public.training_logs(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (cairn_id, user_id),
  check (left_on is null or (word is null and figure is null))
);
create index if not exists titan_cairn_members_user_idx on private.titan_cairn_members (user_id);
create index if not exists titan_cairn_members_created_idx on private.titan_cairn_members (created_at);
create index if not exists titan_cairn_members_log_idx on private.titan_cairn_members (figure_log) where figure_log is not null;

create table if not exists private.titan_cairn_stones (
  cairn_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  log_id uuid references public.training_logs(id) on delete set null,
  primary key (cairn_id, user_id, day),
  foreign key (cairn_id, user_id) references private.titan_cairn_members(cairn_id, user_id) on delete cascade
);
create index if not exists titan_cairn_stones_user_idx on private.titan_cairn_stones (user_id);
create index if not exists titan_cairn_stones_log_idx on private.titan_cairn_stones (log_id) where log_id is not null;

create table if not exists private.titan_cairn_shares (
  cairn_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (cairn_id, user_id, viewer_id),
  check (user_id <> viewer_id),
  foreign key (cairn_id, user_id) references private.titan_cairn_members(cairn_id, user_id) on delete cascade,
  foreign key (cairn_id, viewer_id) references private.titan_cairn_members(cairn_id, user_id) on delete cascade
);
create index if not exists titan_cairn_shares_user_idx on private.titan_cairn_shares (user_id);
create index if not exists titan_cairn_shares_viewer_idx on private.titan_cairn_shares (viewer_id, cairn_id);

do $$
declare t text;
begin
  foreach t in array array['titan_cairns', 'titan_cairn_members', 'titan_cairn_stones', 'titan_cairn_shares'] loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('cairns', 'private.titan_cairn_members', 'created_at', interval '120 days', null, 'mesures choisies pour un cairn : sport, mesure, mot, jours notés, et le chiffre tant qu''il est montré ; le nombre de pierres reste')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep, extra_where = excluded.extra_where, purpose = excluded.purpose;

-- A stone leaves with an erased account, or with a line four months old: its number stays in the cairn. (When the cairn itself goes, with its group,
-- there is no line left to update.)
create or replace function private.titan_cairn_stones_kept()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  update private.titan_cairns c set kept_stones = c.kept_stones + g.n from (select o.cairn_id, count(*)::integer as n from gone o group by o.cairn_id) g where c.id = g.cairn_id;
  return null;
end;
$function$;
drop trigger if exists titan_cairn_stones_kept on private.titan_cairn_stones;
create trigger titan_cairn_stones_kept after delete on private.titan_cairn_stones referencing old table as gone for each statement execute function private.titan_cairn_stones_kept();

-- A figure shown to nobody is not kept, whoever took it back: the person, a departure, a block, an erased account.
create or replace function private.titan_cairn_unshown()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  update private.titan_cairn_members m set figure = null, figure_text = null, figure_log = null
   where (m.cairn_id, m.user_id) in (select g.cairn_id, g.user_id from gone g) and not exists (select 1 from private.titan_cairn_shares h where h.cairn_id = m.cairn_id and h.user_id = m.user_id);
  return null;
end;
$function$;
drop trigger if exists titan_cairn_unshown on private.titan_cairn_shares;
create trigger titan_cairn_unshown after delete on private.titan_cairn_shares referencing old table as gone for each statement execute function private.titan_cairn_unshown();

-- Out of the cairn: the stones stay; the word, the figure, and what was shown in both directions go.
create or replace function private.titan_cairn_part(p_cairn uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $function$
declare v_found boolean;
begin
  update private.titan_cairn_members m set left_on = private.titan_user_today(p_user), word = null, figure = null, figure_text = null, figure_log = null where m.cairn_id = p_cairn and m.user_id = p_user and m.left_on is null;
  v_found := found;
  delete from private.titan_cairn_shares h where h.cairn_id = p_cairn and p_user in (h.user_id, h.viewer_id);
  return v_found;
end;
$function$;

-- Who leaves the group leaves its cairn. A block ends what two people showed each other. Both hold whatever the flags say.
create or replace function private.titan_cairn_group_left()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  perform private.titan_cairn_part(c.id, old.user_id) from private.titan_cairns c where c.crew_id = old.guild_id;
  return null;
end;
$function$;
drop trigger if exists titan_cairn_group_left on public.guild_members;
create trigger titan_cairn_group_left after delete on public.guild_members for each row execute function private.titan_cairn_group_left();
create or replace function private.titan_cairn_blocked()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  delete from private.titan_cairn_shares h where (h.user_id, h.viewer_id) in ((new.blocker_id, new.blocked_id), (new.blocked_id, new.blocker_id));
  return null;
end;
$function$;
drop trigger if exists titan_cairn_blocked on public.titan_user_blocks;
create trigger titan_cairn_blocked after insert on public.titan_user_blocks for each row execute function private.titan_cairn_blocked();

create or replace function private.titan_cairn_uid(p_write boolean default true)
returns uuid language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.cairn') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_write and exists (select 1 from public.profiles p where p.id = u and coalesce(p.is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  return u;
end;
$function$;

-- The group of two to ten, when groups are open. A larger, older team has no cairn.
create or replace function private.titan_cairn_crew(p_user uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select g.id from (select private.titan_crew_of(p_user) as id) g
   where g.id is not null and private.titan_flag_on('screens.cordee_commune') and (select count(*) from public.guild_members m where m.guild_id = g.id) <= 10;
$$;

-- The one cairn a person reads: the one that is still open first, then the one of the group, then the latest.
create or replace function private.titan_cairn_of(p_user uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select c.id from private.titan_cairns c, (select private.titan_cairn_crew(p_user) as crew, private.titan_user_today(p_user) as today) me
   where c.crew_id = me.crew or c.solo_of = p_user
   order by c.ends_on >= me.today desc, c.solo_of is null desc, c.starts_on desc, c.created_at desc limit 1;
$$;

create or replace function private.titan_cairn_view(u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('crew', (select jsonb_build_object('id', g.id, 'name', g.name) from public.guilds g where g.id = private.titan_cairn_crew(u)),
    'cairn', (select jsonb_build_object('id', c.id, 'alone', c.solo_of is not null, 'startsOn', c.starts_on, 'endsOn', c.ends_on, 'over', private.titan_user_today(u) > c.ends_on,
      'stones', c.kept_stones + (select count(*) from private.titan_cairn_stones s where s.cairn_id = c.id),
      -- The finished ones of the same people, the latest first: a last day and a number. A new cairn never replaces an old one.
      'before', (select coalesce(jsonb_agg(jsonb_build_object('endsOn', o.ends_on, 'stones', o.n) order by o.ends_on desc), '[]'::jsonb) from (
          select b.ends_on, b.kept_stones + (select count(*) from private.titan_cairn_stones s where s.cairn_id = b.id) as n from private.titan_cairns b
           where b.id <> c.id and b.ends_on < private.titan_user_today(u) and (b.crew_id = c.crew_id or b.solo_of = c.solo_of) order by b.ends_on desc limit 24) o where o.n > 0),
      -- One's own line: what the application needs to send nothing twice.
      'mine', (select jsonb_build_object('sport', m.sport, 'measure', m.measure, 'exercise', m.exercise, 'since', m.since, 'word', m.word,
          'days', (select coalesce(jsonb_agg(s.day order by s.day), '[]'::jsonb) from private.titan_cairn_stones s where s.cairn_id = c.id and s.user_id = u and s.day >= m.since),
          'shows', (select coalesce(jsonb_agg(h.viewer_id order by h.viewer_id), '[]'::jsonb) from private.titan_cairn_shares h where h.cairn_id = c.id and h.user_id = u),
          'figure', case when m.figure_log is not null then jsonb_build_object('log', m.figure_log, 'v', m.figure) || case when m.figure_text is null then '{}'::jsonb else jsonb_build_object('text', m.figure_text) end end)
        from private.titan_cairn_members m where m.cairn_id = c.id and m.user_id = u and m.left_on is null),
      -- The others, oneself first, then by name: never by word, by day or by number.
      'people', (select coalesce(jsonb_agg(p.who || jsonb_build_object('sport', m.sport, 'measure', m.measure) || case
            when m.user_id <> u and private.titan_crew_resting(m.user_id) then jsonb_build_object('resting', true)
            else jsonb_build_object('word', m.word) || case when m.user_id <> u and h.viewer_id is not null and l.id is not null
              then jsonb_build_object('figure', jsonb_build_object('v', m.figure) || case when m.figure_text is null then '{}'::jsonb else jsonb_build_object('text', m.figure_text) end) else '{}'::jsonb end end
            order by m.user_id <> u, lower(p.who ->> 'name'), m.user_id), '[]'::jsonb)
        from private.titan_cairn_members m cross join lateral (select private.titan_crew_person(u, m.user_id) as who) p
        left join private.titan_cairn_shares h on h.cairn_id = m.cairn_id and h.user_id = m.user_id and h.viewer_id = u
        left join public.training_logs l on l.id = m.figure_log and l.archived_at is null
        where m.cairn_id = c.id and m.left_on is null and p.who is not null
          and (m.user_id = u or (private.titan_crew_of(m.user_id) = c.crew_id and not private.titan_blocked_between(u, m.user_id)))))
      from private.titan_cairns c where c.id = private.titan_cairn_of(u)));
$$;

create or replace function public.titan_cairn_v1()
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
begin return private.titan_cairn_view(private.titan_cairn_uid(false)); end;
$function$;

create or replace function public.titan_cairn_act_v1(p_action text, p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare
  u uuid := private.titan_cairn_uid(); c private.titan_cairns%rowtype; v_day date := private.titan_user_today(u); v_asked uuid; v_person uuid; v_crew uuid;
  v_sport text := p ->> 'sport'; v_measure text := p ->> 'measure'; v_exercise text := nullif(p ->> 'exercise', '');
begin
  perform private.titan_rate_limit(u, 'cairn_act', 60);
  begin v_asked := (p ->> 'cairn')::uuid; v_person := (p ->> 'person')::uuid;
  exception when others then raise exception 'CAIRN_INVALID' using errcode = '22023'; end;
  -- Two people of a group who begin at the same second begin the same cairn.
  v_crew := private.titan_cairn_crew(u);
  perform pg_advisory_xact_lock(hashtextextended('titan_cairn:' || coalesce(v_crew, u)::text, 0));
  select x.* into c from private.titan_cairns x where x.id = private.titan_cairn_of(u);
  if v_asked is not null and v_asked is distinct from c.id then raise exception 'CAIRN_GONE' using errcode = '22023'; end if;

  if p_action = 'choose' then
    if v_sport is null or v_sport !~ '^[a-z0-9_]{1,60}$' or v_measure is null or v_measure !~ '^[A-Za-z_]{1,30}$' or char_length(v_exercise) > 120 or v_exercise ~ '[<>[:cntrl:]]' then
      raise exception 'CAIRN_INVALID' using errcode = '22023';
    end if;
    -- Without a name, the person begins one: the first, the next, or the one of their group while theirs still stands.
    if c.id is null or v_day > c.ends_on or (v_asked is null and c.solo_of is not null and v_crew is not null) then
      -- The application named a cairn that has just ended: nothing new begins by surprise.
      if v_asked is not null then raise exception 'CAIRN_GONE' using errcode = '22023'; end if;
      insert into private.titan_cairns (crew_id, solo_of, starts_on, ends_on) values (v_crew, case when v_crew is null then u end, v_day, v_day + 27) returning * into c;
    end if;
    -- The same choice again changes nothing. Another measure starts afresh: its word, its figure, and whom it is shown to.
    if not exists (select 1 from private.titan_cairn_members m where m.cairn_id = c.id and m.user_id = u and m.left_on is null and m.sport = v_sport and m.measure = v_measure and m.exercise is not distinct from v_exercise) then
      delete from private.titan_cairn_shares h where h.cairn_id = c.id and h.user_id = u;
      insert into private.titan_cairn_members (cairn_id, user_id, sport, measure, exercise, since) values (c.id, u, v_sport, v_measure, v_exercise, greatest(v_day, c.starts_on))
        on conflict (cairn_id, user_id) do update set sport = excluded.sport, measure = excluded.measure, exercise = excluded.exercise, since = excluded.since,
          left_on = null, word = null, figure = null, figure_text = null, figure_log = null, created_at = now();
    end if;
  elsif p_action = 'leave' then
    if not coalesce(private.titan_cairn_part(c.id, u), false) then raise exception 'CAIRN_GONE' using errcode = '22023'; end if;
  elsif p_action = 'show' then
    -- One refusal for every reason: it never says that somebody blocks, left or never came.
    if v_person is null or v_person = u or not exists (select 1 from private.titan_cairn_members m where m.cairn_id = c.id and m.user_id = u and m.left_on is null)
       or not exists (select 1 from private.titan_cairn_members m where m.cairn_id = c.id and m.user_id = v_person and m.left_on is null)
       or private.titan_crew_of(v_person) is distinct from c.crew_id or private.titan_blocked_between(u, v_person) then
      raise exception 'CAIRN_PERSON_GONE' using errcode = '22023';
    end if;
    insert into private.titan_cairn_shares (cairn_id, user_id, viewer_id) values (c.id, u, v_person) on conflict do nothing;
  elsif p_action = 'hide' then
    -- Taking back is always possible; without a person, from everybody. A note under way waits, then finds nobody to show its figure to.
    perform 1 from private.titan_cairn_members m where m.cairn_id = c.id and m.user_id = u for update;
    delete from private.titan_cairn_shares h where h.cairn_id = c.id and h.user_id = u and (v_person is null or h.viewer_id = v_person);
  else
    raise exception 'CAIRN_INVALID' using errcode = '22023';
  end if;
  return private.titan_cairn_view(u);
end;
$function$;

-- Lays the stones of one's own confirmed sessions, one a day, and keeps the word the application read in them. Sending twice changes nothing.
-- p: { cairn, logs: [uuid], word, figure: { log, v, text } }; without a word, the one already there stays. A session done in time and sent later still counts, for a week.
create or replace function public.titan_cairn_note_v1(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare
  u uuid := private.titan_cairn_uid(); c private.titan_cairns%rowtype; m private.titan_cairn_members%rowtype; v_logs uuid[]; v_word text := p ->> 'word';
  v_log uuid; v_figure numeric; v_text text := nullif(p -> 'figure' ->> 'text', ''); v_from timestamptz; v_to timestamptz;
begin
  perform private.titan_rate_limit(u, 'cairn_note', 120);
  begin
    select coalesce(array_agg(distinct x.value::uuid), '{}') into v_logs from jsonb_array_elements_text(coalesce(p -> 'logs', '[]')) x;
    v_log := (p -> 'figure' ->> 'log')::uuid; v_figure := (p -> 'figure' ->> 'v')::numeric;
    select x.* into c from private.titan_cairns x where x.id = (p ->> 'cairn')::uuid and (x.solo_of = u or x.crew_id = private.titan_cairn_crew(u));
  exception when others then raise exception 'CAIRN_INVALID' using errcode = '22023'; end;
  if cardinality(v_logs) > 28 or v_word not in ('notee', 'egalee', 'amelioree') or v_figure not between 0 and 1000000 or v_text !~ '^[0-9A-Za-z+/ .-]{1,12}$' then
    raise exception 'CAIRN_INVALID' using errcode = '22023';
  end if;
  select x.* into m from private.titan_cairn_members x where x.cairn_id = c.id and x.user_id = u and x.left_on is null for update;
  if m.user_id is null then raise exception 'CAIRN_GONE' using errcode = '22023'; end if;
  if private.titan_user_today(u) > c.ends_on + 7 then raise exception 'CAIRN_CLOSED' using errcode = '22023'; end if;
  -- The day is the session's own, on its own clock: a day more on each side finds them all.
  v_from := (m.since - 1)::timestamp at time zone 'UTC'; v_to := (c.ends_on + 2)::timestamp at time zone 'UTC';
  insert into private.titan_cairn_stones (cairn_id, user_id, day, log_id)
    select distinct on (s.day) c.id, u, s.day, s.log_id from private.titan_counted_sessions(u, v_from, v_to, '-infinity') s
     where s.log_id = any (v_logs) and s.sport = m.sport and s.day between m.since and c.ends_on order by s.day, s.at
    on conflict (cairn_id, user_id, day) do nothing;
  -- No stone of this measure yet: no word. No person who may read it: no figure, whatever was sent.
  if v_log is not null and not exists (select 1 from private.titan_counted_sessions(u, v_from, v_to, '-infinity') s where s.log_id = v_log and s.sport = m.sport and s.day between m.since and c.ends_on) then v_log := null; end if;
  if v_log is null or v_figure is null or not exists (select 1 from private.titan_cairn_shares h where h.cairn_id = c.id and h.user_id = u) then v_log := null; v_figure := null; v_text := null; end if;
  update private.titan_cairn_members x set word = case when exists (select 1 from private.titan_cairn_stones s where s.cairn_id = c.id and s.user_id = u and s.day >= m.since) then coalesce(v_word, x.word, 'notee') end,
      figure = coalesce(v_figure, x.figure), figure_text = case when v_figure is null then x.figure_text else v_text end, figure_log = coalesce(v_log, x.figure_log)
   where x.cairn_id = c.id and x.user_id = u;
  return private.titan_cairn_view(u);
end;
$function$;

-- Applied again after its way back: what a departure or a block should have taken back meanwhile is taken back now. The first time, there is nothing.
do $$ begin
  perform private.titan_cairn_part(m.cairn_id, m.user_id) from private.titan_cairn_members m join private.titan_cairns c on c.id = m.cairn_id
    where m.left_on is null and c.crew_id is not null and private.titan_crew_of(m.user_id) is distinct from c.crew_id;
  delete from private.titan_cairn_shares h where private.titan_blocked_between(h.user_id, h.viewer_id);
end $$;

-- The account export keeps every previous section and adds this one. The people one shows a figure to are not named: it is their data.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_cairn_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_cairn_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_cairn_v1(p_uid) || jsonb_build_object('cairns', coalesce((
    select jsonb_agg(jsonb_build_object('starts_on', c.starts_on, 'ends_on', c.ends_on, 'alone', c.solo_of is not null, 'sport', m.sport, 'measure', m.measure, 'exercise', m.exercise, 'since', m.since, 'left_on', m.left_on,
        'word', m.word, 'figure', m.figure, 'figure_text', m.figure_text, 'days', (select coalesce(jsonb_agg(s.day order by s.day), '[]'::jsonb) from private.titan_cairn_stones s where s.cairn_id = m.cairn_id and s.user_id = p_uid),
        'shown_to', (select count(*) from private.titan_cairn_shares h where h.cairn_id = m.cairn_id and h.user_id = p_uid)) order by c.starts_on, c.created_at)
      from private.titan_cairn_members m join private.titan_cairns c on c.id = m.cairn_id where m.user_id = p_uid), '[]'::jsonb));
$$;

revoke all on function private.titan_cairn_stones_kept(), private.titan_cairn_uid(boolean), private.titan_cairn_crew(uuid), private.titan_cairn_of(uuid), private.titan_cairn_view(uuid), private.titan_cairn_unshown(),
  private.titan_cairn_part(uuid, uuid), private.titan_cairn_group_left(), private.titan_cairn_blocked(),
  private.titan_export_extras_before_cairn_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
revoke all on function public.titan_cairn_v1(), public.titan_cairn_act_v1(text, jsonb), public.titan_cairn_note_v1(jsonb) from public, anon, authenticated;
grant execute on function public.titan_cairn_v1(), public.titan_cairn_act_v1(text, jsonb), public.titan_cairn_note_v1(jsonb) to authenticated;

notify pgrst, 'reload schema';
