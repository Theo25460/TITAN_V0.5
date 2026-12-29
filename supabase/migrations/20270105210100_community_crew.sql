-- Mission N8 (27 December 2026) — the community around one Cordée of two to ten people (PRODUCT EVOLUTION II, parts 3.10, 8 and 10.8).
-- NOT APPLIED: owner's approval required.
--
-- What it brings, all behind the closed flag « screens.cordee_commune »:
--   1. the Cordée. It is the row of public.guilds a team already has: members, code, messages, reports, export and deletion stay where they are, and
--      closing the flag gives the old team screen back. Ten people at most enter; a team already larger keeps its members and its messages.
--   2. its work (private.atlas_works, prepared by N5): one active day of a member lays one stone, three at most per person and week. The goal is two
--      stones per member and week. It never rises. Someone who leaves takes the rest of their share away; a pause removes exactly its weeks. Stones are
--      counted from the sessions, by the day they were done: a session sent late counts. No minute, no distance, no deadline: ends_on is a horizon.
--   3. outings with a place and a number of seats: the exact place and the route are given only to people who accepted;
--   4. three formats of challenge: the same number of active days (five a week at most), the same route each on their day, the same Atlas trial;
--   5. replies under a shared session, a session proposed to a relation, a feed read page by page, a word left on a cairn;
--   6. a sport profile, private by default, and a regularity list between relations who both chose it, capped at five days a week;
--   7. notifications by phone: the tokens, five reasons to write, one message a day by default, silence from 21:00 to 8:00. Nothing is sent without
--      the function netlify/functions/avis-envoi.mts, off until its variable is set. The text sent never names anybody.
--   8. moderation: replies, outings and inscriptions can be reported, in the queue of E3/R7.
-- And one correction that needs no flag: the relay of a Grande Cordée accepts a session by the hour it was done when it arrived later, without
-- network: up to seven days after the end, or after somebody else took the relay.
--
-- No existing row changes. private.atlas_works is empty: its crew_id becomes a link to public.guilds, emptied when the group disappears.
-- The applications work with and without this file. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: tools/db/rollback/v2-27.sql, after closing the flag. Do not apply older files again: they also carry older versions of other functions.
-- It keeps what people wrote, out of everyone's reach. Section 13 below puts it in order if this file is applied again.

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 1. Tables. Row security on, no policy, no right: only the functions below read and write them.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
alter table private.atlas_works alter column crew_id drop not null;
alter table private.atlas_works add column if not exists weeks integer not null default 6 check (weeks between 1 and 8);
alter table private.atlas_works add column if not exists starts_on date not null default current_date;
alter table private.atlas_works add column if not exists decor text check (decor in ('lanternes', 'fanions', 'bois'));
alter table private.atlas_works add column if not exists fire_on date;
alter table private.atlas_works add column if not exists closed_at timestamptz;
alter table private.atlas_works add column if not exists inscribed_by uuid references auth.users(id) on delete set null;
-- What erased accounts had laid: three totals, no person and no line. A work never loses a stone.
alter table private.atlas_works add column if not exists kept_stones integer not null default 0 check (kept_stones >= 0);
alter table private.atlas_works add column if not exists kept_share integer not null default 0 check (kept_share >= 0);
alter table private.atlas_works add column if not exists kept_people integer not null default 0 check (kept_people >= 0);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'atlas_works_crew_fkey') then
    alter table private.atlas_works add constraint atlas_works_crew_fkey foreign key (crew_id) references public.guilds(id) on delete set null;
  end if;
end $$;
create unique index if not exists atlas_works_running_idx on private.atlas_works (crew_id) where finished_at is null and closed_at is null and crew_id is not null;
create index if not exists atlas_works_inscribed_idx on private.atlas_works (inscribed_by) where inscribed_by is not null;
create index if not exists atlas_works_crew_idx on private.atlas_works (crew_id, created_at desc);

-- One person's part in one work, kept after a departure and erased with the account.
create table if not exists private.titan_crew_workers (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references private.atlas_works(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  from_day date not null,
  weeks integer not null check (weeks between 1 and 8),
  pause_weeks integer not null default 0 check (pause_weeks between 0 and 8),
  paused_until date,
  left_day date,
  stones integer not null default 0 check (stones >= 0),
  role text check (role in ('inscription', 'decor', 'feu'))
);
create unique index if not exists titan_crew_workers_active_idx on private.titan_crew_workers (work_id, user_id) where left_day is null;
create index if not exists titan_crew_workers_user_idx on private.titan_crew_workers (user_id);
create table if not exists private.titan_crew_invites (
  crew_id uuid not null references public.guilds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
create index if not exists titan_crew_invites_user_idx on private.titan_crew_invites (user_id);
create index if not exists titan_crew_invites_by_idx on private.titan_crew_invites (invited_by);

create table if not exists private.titan_outings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  sport text not null check (char_length(sport) between 1 and 60),
  area text not null check (char_length(area) between 2 and 60),
  place text not null check (char_length(place) between 2 and 120),
  starts_at timestamptz not null,
  minutes integer not null check (minutes between 10 and 1440),
  pace text not null check (pace in ('tranquille', 'moderee', 'soutenue', 'libre')),
  seats integer not null check (seats between 1 and 20),
  note text check (char_length(note) <= 200),
  line jsonb check (line is null or jsonb_typeof(line) = 'object'),
  distance_m integer,
  changed text[] not null default '{}',
  changed_at timestamptz,
  cancelled_at timestamptz,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists titan_outings_host_idx on private.titan_outings (host_id, starts_at desc);
create table if not exists private.titan_outing_guests (
  outing_id uuid not null references private.titan_outings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'going', 'declined')),
  log_id uuid references public.training_logs(id) on delete set null,
  answered_at timestamptz,
  primary key (outing_id, user_id)
);
create index if not exists titan_outing_guests_user_idx on private.titan_outing_guests (user_id);
create index if not exists titan_outing_guests_log_idx on private.titan_outing_guests (log_id) where log_id is not null;

create table if not exists private.titan_session_proposals (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  sport text not null check (char_length(sport) between 1 and 60),
  day date not null,
  minutes integer not null check (minutes between 10 and 600),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (from_id <> to_id)
);
create index if not exists titan_session_proposals_to_idx on private.titan_session_proposals (to_id, status);
create index if not exists titan_session_proposals_from_idx on private.titan_session_proposals (from_id, status);

create table if not exists private.titan_moment_replies (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.titan_moments(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists titan_moment_replies_moment_idx on private.titan_moment_replies (moment_id, created_at);
create index if not exists titan_moment_replies_author_idx on private.titan_moment_replies (author_id);

-- Common challenges keep the row, the members and the answers of the friends' challenge; these two tables hold what the format adds.
do $$
declare previous_lock_timeout text := current_setting('lock_timeout');
begin
  perform set_config('lock_timeout', '5s', true);
  alter table public.titan_challenges drop constraint if exists titan_challenges_metric_check;
  alter table public.titan_challenges add constraint titan_challenges_metric_check
    check (metric in ('effort_minutes', 'active_days', 'distance_km', 'sessions', 'pitches', 'route', 'trial'));
  alter table public.titan_challenges drop constraint if exists titan_challenges_kind_check;
  alter table public.titan_challenges add constraint titan_challenges_kind_check check (
    (kind = 'individual' and metric not in ('pitches', 'route', 'trial') and route is null and pace is null and summited_at is null)
    or (kind = 'cordee' and metric = 'pitches' and route in ('aube', 'marees', 'forge', 'aurores') and pace in ('douce', 'reguliere', 'soutenue'))
    or (kind = 'commun' and metric in ('active_days', 'route', 'trial') and route is null and pace is null and summited_at is null));
  perform set_config('lock_timeout', previous_lock_timeout, true);
end $$;
create table if not exists private.titan_common_challenges (
  challenge_id uuid primary key references public.titan_challenges(id) on delete cascade,
  weeks integer not null check (weeks between 1 and 4),
  sport text,
  line jsonb,
  distance_m integer,
  trial text check (trial ~ '^[a-z0-9_]{1,30}$')
);
create table if not exists private.titan_common_results (
  challenge_id uuid not null references public.titan_challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_id uuid references public.training_logs(id) on delete set null,
  day date,
  minutes numeric,
  show_time boolean not null default false,
  moves jsonb,
  outcome text,
  done_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index if not exists titan_common_results_user_idx on private.titan_common_results (user_id);
create index if not exists titan_common_results_log_idx on private.titan_common_results (log_id) where log_id is not null;

create table if not exists private.titan_sport_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sports text[] not null default '{}' check (cardinality(sports) <= 6),
  level text check (level in ('debut', 'regulier', 'avance')),
  seeks text check (seeks in ('compagnie', 'progresser', 'decouvrir', 'reprendre')),
  area text check (char_length(area) <= 40),
  page text check (page ~ '^[a-z0-9_.]{1,40}$'),
  visible boolean not null default false,
  regularity boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table private.atlas_marks add column if not exists word text
  check (word in ('courage', 'bravo', 'doucement', 'belle_vue', 'bientot', 'merci', 'pause', 'suis_moi'));

create table if not exists private.titan_push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,80}\]$'),
  platform text not null check (platform in ('ios', 'android')),
  lang text not null default 'fr' check (lang in ('fr', 'en', 'de')),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index if not exists titan_push_devices_user_idx on private.titan_push_devices (user_id, seen_at desc);
create table if not exists private.titan_notice_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reponse boolean not null default true,
  invitation boolean not null default true,
  sortie boolean not null default true,
  coach boolean not null default true,
  ouvrage boolean not null default true,
  per_day integer not null default 1 check (per_day between 1 and 5),
  updated_at timestamptz not null default now()
);
create table if not exists private.titan_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('reponse', 'invitation', 'sortie', 'coach', 'ouvrage')),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz
);
create index if not exists titan_notices_user_idx on private.titan_notices (user_id, sent_at);
create unique index if not exists titan_notices_waiting_idx on private.titan_notices (user_id, kind) where sent_at is null;

do $$
declare t text;
begin
  foreach t in array array['titan_crew_workers', 'titan_crew_invites', 'titan_outings', 'titan_outing_guests', 'titan_session_proposals', 'titan_moment_replies',
    'titan_common_challenges', 'titan_common_results', 'titan_sport_profiles', 'titan_push_devices', 'titan_notice_prefs', 'titan_notices'] loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 2. Who calls, whom they may see, and the notice left for the phone.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
create or replace function private.titan_crew_uid(p_write boolean default true)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.cordee_commune') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_write and exists (select 1 from public.profiles p where p.id = u and coalesce(p.is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  return u;
end;
$function$;

create or replace function private.titan_blocked_between(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.titan_user_blocks k where (k.blocker_id = p_a and k.blocked_id = p_b) or (k.blocker_id = p_b and k.blocked_id = p_a));
$$;

create or replace function private.titan_crew_of(p_user uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select m.guild_id from public.guild_members m where m.user_id = p_user limit 1;
$$;

-- A person as another sees them: named for themselves, for relations and for people of the same group of ten; never across a block.
create or replace function private.titan_crew_person(p_viewer uuid, p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', coalesce(nullif(p.username, ''), 'Athlète'), 'me', p.id = p_viewer)
    from public.profiles p
   where p.id = p_user and (p_user = p_viewer or private.titan_are_friends(p_viewer, p_user)
     or (private.titan_crew_of(p_viewer) = private.titan_crew_of(p_user) and not private.titan_blocked_between(p_viewer, p_user)));
$$;

-- Someone in pause. Nobody else reads a count of their days until that date: not in the group, not among relations, not in a challenge, nor in a
-- total that would let it be worked out.
create or replace function private.titan_crew_resting(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.titan_flag_on('screens.cordee_commune') and exists (
    select 1 from private.titan_crew_workers k where k.user_id = p_user and k.left_day is null and k.paused_until > private.titan_user_today(p_user));
$$;

-- A short text: no control character, no tag, no address, the forbidden words masked. null when empty.
create or replace function private.titan_crew_text(p_text text, p_max integer)
returns text language plpgsql stable security definer set search_path = '' as $function$
declare v text := nullif(btrim(regexp_replace(regexp_replace(coalesce(p_text, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), '');
begin
  if v is null then return null; end if;
  if char_length(v) > p_max or v ~* '(https?:|www\.|[a-z0-9-]+\.(com|fr|net|org|io|me|gg|app|de)(/|\s|$))' then raise exception 'TEXT_INVALID' using errcode = '22023'; end if;
  return left(public.titan_mask_objectionable(v), p_max);
end;
$function$;

-- One waiting notice per person and reason, and only when a phone could show it and the person did not refuse that reason.
create or replace function private.titan_notice(p_user uuid, p_kind text, p_by uuid default null)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  if p_user is null or p_user = p_by or (p_by is not null and private.titan_blocked_between(p_user, p_by)) then return; end if;
  if not exists (select 1 from private.titan_push_devices d where d.user_id = p_user) then return; end if;
  if exists (select 1 from private.titan_notice_prefs n where n.user_id = p_user and not (to_jsonb(n) ->> p_kind)::boolean) then return; end if;
  insert into private.titan_notices (user_id, kind) values (p_user, p_kind) on conflict (user_id, kind) where sent_at is null do nothing;
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 3. The work: stones, goal, end.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
create or replace function private.titan_crew_catalogue(p_work text)
returns integer language sql immutable set search_path = '' as $$ select case p_work when 'four' then 2 when 'passerelle' then 4 when 'salle' then 6 end; $$;

-- One stone per active day, three at most per week, between two days of the person's own calendar (p_to excluded).
create or replace function private.titan_crew_stones(p_user uuid, p_from date, p_to date)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(least(3, w.n)), 0)::integer from (
    select count(*) as n from private.titan_day_totals(p_user, p_from, p_to) d where d.active group by date_trunc('week', d.day::timestamp)) w;
$$;

create or replace function private.titan_crew_goal(p_work uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select least(w.goal, greatest(4, w.kept_share + coalesce((
    select sum(case when k.left_day is null then greatest(0, k.weeks - k.pause_weeks) * 2 else least(greatest(0, k.weeks - k.pause_weeks) * 2, k.stones) end)
      from private.titan_crew_workers k where k.work_id = w.id), 0)))::integer
    from private.atlas_works w where w.id = p_work;
$$;

-- Counts the stones again, lowers the goal when it must, closes the work when it is built. Safe to call at every read.
create or replace function private.titan_crew_settle(p_work uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare v_w private.atlas_works%rowtype; k record; n integer; v_total integer; v_goal integer;
begin
  select * into v_w from private.atlas_works where id = p_work and finished_at is null and closed_at is null for update;
  if not found then return; end if;
  -- Somebody resting: what they do meanwhile is counted the day they come back, so the total says nothing of it until then.
  for k in select * from private.titan_crew_workers where work_id = p_work and left_day is null
    and (paused_until is null or paused_until <= private.titan_user_today(user_id)) loop
    n := private.titan_crew_stones(k.user_id, k.from_day, private.titan_user_today(k.user_id) + 1);
    if n <> k.stones then update private.titan_crew_workers set stones = n where id = k.id; end if;
  end loop;
  v_goal := private.titan_crew_goal(p_work);
  select v_w.kept_stones + coalesce(sum(stones), 0) into v_total from private.titan_crew_workers where work_id = p_work;
  if v_goal < v_w.goal then update private.atlas_works set goal = v_goal where id = p_work; end if;
  if v_total >= v_goal then
    update private.atlas_works set finished_at = now() where id = p_work;
    perform private.titan_notice(w.user_id, 'ouvrage') from private.titan_crew_workers w where w.work_id = p_work and w.left_day is null;
  end if;
end;
$function$;

-- Entering: ten people at most, checked under the lock of the group's row. A team already larger stays as it is and takes nobody more.
create or replace function private.titan_crew_enter_guard()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if not private.titan_flag_on('screens.cordee_commune') then return new; end if;
  perform 1 from public.guilds g where g.id = new.guild_id for update;
  if (select count(*) from public.guild_members m where m.guild_id = new.guild_id and m.user_id <> new.user_id) >= 10 then
    raise exception 'CREW_FULL' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists titan_crew_enter_guard on public.guild_members;
create trigger titan_crew_enter_guard before insert on public.guild_members for each row execute function private.titan_crew_enter_guard();

-- Joining or leaving a group that is building. The share of someone who leaves stops at what they laid.
create or replace function private.titan_crew_member_moved()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_w private.atlas_works%rowtype; v_day date;
begin
  if tg_op in ('DELETE', 'UPDATE') then
    if tg_op = 'UPDATE' and new.guild_id = old.guild_id and new.user_id = old.user_id then return null; end if;
    -- An invitation lasts as long as the person who wrote it is in the group.
    delete from private.titan_crew_invites where crew_id = old.guild_id and invited_by = old.user_id;
    select * into v_w from private.atlas_works where crew_id = old.guild_id and finished_at is null and closed_at is null for update;
    if found then
      v_day := private.titan_user_today(old.user_id);
      update private.titan_crew_workers k
         set left_day = v_day, paused_until = null, stones = private.titan_crew_stones(old.user_id, k.from_day, v_day + 1)
       where k.work_id = v_w.id and k.user_id = old.user_id and k.left_day is null;
      update private.atlas_works set goal = private.titan_crew_goal(v_w.id) where id = v_w.id;
      if not exists (select 1 from public.guild_members m where m.guild_id = old.guild_id) then delete from private.atlas_works where id = v_w.id; end if;
    end if;
    if tg_op = 'DELETE' then return null; end if;
  end if;
  delete from private.titan_crew_invites where user_id = new.user_id;
  select * into v_w from private.atlas_works where crew_id = new.guild_id and finished_at is null and closed_at is null for update;
  if found then
    v_day := private.titan_user_today(new.user_id);
    insert into private.titan_crew_workers (work_id, user_id, from_day, weeks)
    values (v_w.id, new.user_id, v_day, least(8, greatest(1, ceil((v_w.ends_on - v_day) / 7.0)::integer))) on conflict (work_id, user_id) where left_day is null do nothing;
  end if;
  return null;
end;
$function$;
drop trigger if exists titan_crew_member_moved on public.guild_members;
create trigger titan_crew_member_moved after insert or delete or update of guild_id, user_id on public.guild_members for each row execute function private.titan_crew_member_moved();

-- An erased account: what it laid becomes a part of the work's totals, then its lines go. Runs before the group is handed over.
create or replace function private.titan_crew_before_account_delete()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  update private.atlas_works w set kept_stones = w.kept_stones + q.stones, kept_share = w.kept_share + q.share, kept_people = w.kept_people + q.seen
    from (select k.work_id, sum(k.stones)::integer as stones, sum(least(greatest(0, k.weeks - k.pause_weeks) * 2, k.stones))::integer as share,
      bool_or(k.stones > 0 or k.role is not null)::integer as seen from private.titan_crew_workers k where k.user_id = old.id group by k.work_id) q where q.work_id = w.id;
  delete from private.titan_crew_workers k where k.user_id = old.id;
  update private.atlas_works w set goal = private.titan_crew_goal(w.id)
   where w.finished_at is null and w.closed_at is null and w.crew_id = private.titan_crew_of(old.id);
  update private.atlas_works w set inscription = null, inscribed_by = null where w.inscribed_by = old.id;
  return old;
end;
$function$;
-- auth.users belongs to Supabase: a trigger is put there, never taken away here.
do $$ begin
  if not exists (select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'aa_titan_crew_before_account_delete') then
    create trigger aa_titan_crew_before_account_delete before delete on auth.users for each row execute function private.titan_crew_before_account_delete();
  end if;
end $$;

-- Out of the group at once: by the person who opened it, or by a block.
create or replace function private.titan_crew_expel(p_crew uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare v_claims text := current_setting('request.jwt.claims', true);
begin
  delete from public.guild_members where guild_id = p_crew and user_id = p_user;
  if not found then return; end if;
  -- A profile is written in its owner's name only (titan_guard_profile_progression): for this one line, then restored, as the imports do.
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  update public.profiles set guild_id = null where id = p_user and guild_id = p_crew;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  -- The code this person knows no longer opens the group.
  update public.guilds set code = public.titan_generate_guild_code(), updated_at = now() where id = p_crew;
end;
$function$;

-- Two people who are no longer relations: what one had asked the other goes at once, and the seat is free again.
create or replace function private.titan_crew_apart(p_a uuid, p_b uuid)
returns void language sql security definer set search_path = '' as $$
  delete from private.titan_outing_guests g using private.titan_outings o where o.id = g.outing_id and o.starts_at > now() and ((o.host_id = p_a and g.user_id = p_b) or (o.host_id = p_b and g.user_id = p_a));
  delete from private.titan_crew_invites i where (i.invited_by = p_a and i.user_id = p_b) or (i.invited_by = p_b and i.user_id = p_a);
  delete from private.titan_session_proposals p where p.status = 'pending' and ((p.from_id = p_a and p.to_id = p_b) or (p.from_id = p_b and p.to_id = p_a));
$$;
create or replace function private.titan_crew_unfriended()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin perform private.titan_crew_apart(old.user_id_1, old.user_id_2); return null; end;
$function$;
drop trigger if exists titan_crew_unfriended on public.friendships;
create trigger titan_crew_unfriended after delete on public.friendships for each row execute function private.titan_crew_unfriended();

-- A block does the same, and parts the group too: the person who opened it removes the other, a group of two ends. In a larger group opened by
-- somebody else both stay, and neither sees anything of the other: no line, no name, no day, no word.
create or replace function private.titan_crew_part(p_blocker uuid, p_blocked uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare v_crew uuid := private.titan_crew_of(p_blocker); v_owner uuid;
begin
  if v_crew is null or v_crew is distinct from private.titan_crew_of(p_blocked) or not private.titan_flag_on('screens.cordee_commune') then return; end if;
  -- Nothing to part: no lock, a reading comes here too.
  if (select g.owner_id <> p_blocker from public.guilds g where g.id = v_crew) and (select count(*) from public.guild_members m where m.guild_id = v_crew) > 2 then return; end if;
  select g.owner_id into v_owner from public.guilds g where g.id = v_crew for update;
  if v_owner = p_blocker then perform private.titan_crew_expel(v_crew, p_blocked);
  elsif (select count(*) from public.guild_members m where m.guild_id = v_crew) = 2 then perform private.titan_crew_expel(v_crew, p_blocker); end if;
end;
$function$;
create or replace function private.titan_crew_blocked()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  perform private.titan_crew_apart(new.blocker_id, new.blocked_id);
  perform private.titan_crew_part(new.blocker_id, new.blocked_id);
  return null;
end;
$function$;
drop trigger if exists titan_crew_blocked on public.titan_user_blocks;
create trigger titan_crew_blocked after insert on public.titan_user_blocks for each row execute function private.titan_crew_blocked();

-- One work as a member sees it. The people come with their stones only: never who laid fewer, never why someone rests.
create or replace function private.titan_crew_work_view(p_work uuid, p_viewer uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', w.id, 'work', w.work, 'region', w.region, 'goal', w.goal, 'weeks', w.weeks, 'startsOn', w.starts_on, 'endsOn', w.ends_on,
    'stones', least(w.goal, t.total), 'inscription', case when w.inscribed_by is null or w.inscribed_by = p_viewer or not private.titan_blocked_between(p_viewer, w.inscribed_by) then w.inscription end, 'decor', w.decor, 'fire', w.fire_on is not null and w.fire_on > current_date - 8,
    'finishedAt', w.finished_at, 'closedAt', w.closed_at, 'names', t.names, 'others', t.people - jsonb_array_length(t.names),
    'inscribedByMe', coalesce(w.inscribed_by = p_viewer, false))
  from private.atlas_works w cross join lateral (
    select w.kept_stones + coalesce(sum(k.stones), 0)::integer as total, w.kept_people + count(distinct k.user_id) filter (where k.stones > 0 or k.role is not null)::integer as people,
      coalesce((select jsonb_agg(x.who order by x.who ->> 'name') from (
        select distinct private.titan_crew_person(p_viewer, q.user_id) as who from private.titan_crew_workers q
         where q.work_id = w.id and (q.stones > 0 or q.role is not null)) x where x.who is not null), '[]'::jsonb) as names
      from private.titan_crew_workers k where k.work_id = w.id) t
  where w.id = p_work;
$$;

create or replace function private.titan_crew_view(u uuid)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare g public.guilds%rowtype; v_work uuid; v_monday date := date_trunc('week', private.titan_user_today(u)::timestamp)::date; v_n integer; r jsonb := '{}';
begin
  -- A block made while the flag was closed, or the package taken out: the two people are parted now, whoever reads first.
  perform private.titan_crew_part(k.blocker_id, k.blocked_id) from public.titan_user_blocks k where u in (k.blocker_id, k.blocked_id);
  select x.* into g from public.guild_members m join public.guilds x on x.id = m.guild_id where m.user_id = u limit 1;
  if g.id is not null then
    select count(*) into v_n from public.guild_members where guild_id = g.id;
    select id into v_work from private.atlas_works where crew_id = g.id and finished_at is null and closed_at is null;
    if v_work is not null then
      perform private.titan_crew_settle(v_work);
      -- Built during this very reading: it is already among the built ones.
      select id into v_work from private.atlas_works where id = v_work and finished_at is null;
    end if;
    r := jsonb_build_object('crew', jsonb_build_object('id', g.id, 'name', g.name, 'motto', coalesce(g.motto, ''), 'code', g.code, 'owner', g.owner_id = u, 'since', g.created_at,
      'count', v_n, 'big', v_n > 10,
      -- One's own pause, read between two works too.
      'pausedUntil', (select max(k.paused_until) from private.titan_crew_workers k where k.user_id = u and k.left_day is null and k.paused_until > private.titan_user_today(u)),
      -- Somebody blocked is not in the list at all, on either side.
      'members', (select coalesce(jsonb_agg(w.who || jsonb_build_object(
          'owner', m.user_id = g.owner_id, 'resting', q.resting,
          -- The days of the current week, seven yes or no. Never a duration. Someone resting shows no day at all.
          'days', case when v_n <= 10 and not q.resting then (
            select jsonb_agg(coalesce(d.active, false) order by s.n) from generate_series(0, 6) s(n)
              left join private.titan_day_totals(m.user_id, v_monday, v_monday + 7) d on d.day = v_monday + s.n) end) order by m.user_id <> u, m.joined_at), '[]'::jsonb)
        from public.guild_members m cross join lateral (select private.titan_crew_resting(m.user_id) as resting) q
          cross join lateral (select private.titan_crew_person(u, m.user_id) as who) w
        where m.guild_id = g.id and w.who is not null),
      'work', case when v_work is not null then private.titan_crew_work_view(v_work, u) || jsonb_build_object('mine', (
          select jsonb_build_object('stones', k.stones, 'role', k.role, 'pausedUntil', case when k.paused_until > private.titan_user_today(u) then k.paused_until end,
            'week', private.titan_crew_stones(u, greatest(k.from_day, v_monday), v_monday + 7))
            from private.titan_crew_workers k where k.work_id = v_work and k.user_id = u and k.left_day is null),
        'week', (select coalesce(sum(private.titan_crew_stones(k.user_id, greatest(k.from_day, v_monday), v_monday + 7)), 0)
            from private.titan_crew_workers k where k.work_id = v_work and k.left_day is null and (k.user_id = u or not private.titan_crew_resting(k.user_id)))) end,
      'invited', (select coalesce(jsonb_agg(private.titan_crew_person(u, i.user_id)) filter (where private.titan_crew_person(u, i.user_id) is not null), '[]'::jsonb)
        from private.titan_crew_invites i where i.crew_id = g.id),
      'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'at', q.created_at, 'text', q.content, 'who', q.who) order by q.created_at), '[]'::jsonb) from (
        select x.id, x.created_at, x.content, private.titan_crew_person(u, x.sender_id) as who from public.guild_messages x
         where x.guild_id = g.id and x.hidden is false and x.created_at > now() - interval '72 hours' and (x.sender_id is null or not private.titan_blocked_between(u, x.sender_id))
         order by x.created_at desc limit 40) q)));
  end if;
  return r || jsonb_build_object('monday', v_monday,
    -- What was built stays with each person who took part, even after the group has gone.
    'built', (select coalesce(jsonb_agg(private.titan_crew_work_view(b.id, u) order by b.finished_at desc), '[]'::jsonb) from (
      select w.id, w.finished_at from private.atlas_works w where w.finished_at is not null
        and (w.crew_id = g.id or exists (select 1 from private.titan_crew_workers k where k.work_id = w.id and k.user_id = u and (k.stones > 0 or k.role is not null)))
      order by w.finished_at desc limit 24) b),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('crew', i.crew_id, 'name', x.name, 'count', (select count(*) from public.guild_members m where m.guild_id = i.crew_id),
        'from', private.titan_crew_person(u, i.invited_by)) order by i.created_at), '[]'::jsonb)
      from private.titan_crew_invites i join public.guilds x on x.id = i.crew_id where i.user_id = u and private.titan_are_friends(u, i.invited_by)),
    'duo', (select private.titan_crew_person(u, case when b.inviter_id = u then b.invitee_id else b.inviter_id end) from private.titan_buddies b
      where b.status = 'active' and u in (b.inviter_id, b.invitee_id) limit 1));
end;
$function$;

create or replace function public.titan_crew_v1()
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
begin return private.titan_crew_view(private.titan_crew_uid(false)); end;
$function$;

-- What a member does in the group. One function, one shape of answer: the group as it is now.
create or replace function public.titan_crew_act_v1(p_action text, p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare
  u uuid := private.titan_crew_uid(); v_crew uuid := private.titan_crew_of(u); v_owner boolean; v_n integer; v_w private.atlas_works%rowtype;
  v_weeks integer; v_day date := private.titan_user_today(u); v_other uuid; v_text text; v_code text;
begin
  perform private.titan_rate_limit(u, 'crew_act', 60);
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'WORK_INVALID' using errcode = '22023'; end if;
  if p_action = 'answer' then
    begin v_other := (p ->> 'crew')::uuid; exception when others then raise exception 'CREW_UNAVAILABLE' using errcode = '22023'; end;
    if not exists (select 1 from private.titan_crew_invites i where i.crew_id = v_other and i.user_id = u and private.titan_are_friends(u, i.invited_by) and private.titan_crew_of(i.invited_by) = v_other) then
      raise exception 'CREW_UNAVAILABLE' using errcode = '22023';
    end if;
    if (p ->> 'yes')::boolean is not true then
      delete from private.titan_crew_invites where crew_id = v_other and user_id = u;
    else
      if v_crew is not null then raise exception 'CREW_ALREADY' using errcode = '22023'; end if;
      select g.code into v_code from public.guilds g where g.id = v_other;
      perform public.titan_join_guild(v_code);
    end if;
    return private.titan_crew_view(u);
  end if;
  if v_crew is null then raise exception 'CREW_NONE' using errcode = '22023'; end if;
  perform 1 from public.guilds g where g.id = v_crew for update;
  select g.owner_id = u into v_owner from public.guilds g where g.id = v_crew;
  select count(*) into v_n from public.guild_members where guild_id = v_crew;
  select * into v_w from private.atlas_works where crew_id = v_crew and finished_at is null and closed_at is null for update;

  if p_action = 'invite' then
    begin v_other := (p ->> 'user')::uuid; exception when others then raise exception 'CREW_INVITE' using errcode = '22023'; end;
    if v_other is null or not private.titan_are_friends(u, v_other) or private.titan_crew_of(v_other) is not null then raise exception 'CREW_INVITE' using errcode = '22023'; end if;
    if v_n + (select count(*) from private.titan_crew_invites where crew_id = v_crew and user_id <> v_other) >= 10 then raise exception 'CREW_FULL' using errcode = '22023'; end if;
    insert into private.titan_crew_invites (crew_id, user_id, invited_by) values (v_crew, v_other, u) on conflict do nothing;
    if found then perform private.titan_notice(v_other, 'invitation', u); end if;
  elsif p_action = 'remove' then
    begin v_other := (p ->> 'user')::uuid; exception when others then raise exception 'CREW_UNAVAILABLE' using errcode = '22023'; end;
    if not v_owner then raise exception 'CREW_OWNER_REQUIRED' using errcode = '42501'; end if;
    if v_other is null or v_other = u then raise exception 'CREW_UNAVAILABLE' using errcode = '22023'; end if;
    delete from private.titan_crew_invites where crew_id = v_crew and user_id = v_other;
    perform private.titan_crew_expel(v_crew, v_other);
  elsif p_action = 'rename' then
    if not v_owner then raise exception 'CREW_OWNER_REQUIRED' using errcode = '42501'; end if;
    v_text := private.titan_crew_text(p ->> 'name', 28);
    if v_text is null or char_length(v_text) < 2 then raise exception 'CREW_NAME' using errcode = '22023'; end if;
    update public.guilds set name = v_text, updated_at = now() where id = v_crew;
  elsif p_action = 'start' then
    v_weeks := private.titan_crew_catalogue(p ->> 'work');
    if v_weeks is null then raise exception 'WORK_INVALID' using errcode = '22023'; end if;
    if v_w.id is not null then raise exception 'WORK_RUNNING' using errcode = '22023'; end if;
    if v_n > 10 then raise exception 'CREW_TOO_BIG' using errcode = '22023'; end if;
    if v_n < 2 then raise exception 'WORK_ALONE' using errcode = '22023'; end if;
    insert into private.atlas_works (crew_id, region, work, goal, weeks, starts_on, ends_on)
      values (v_crew, 'aube', p ->> 'work', greatest(4, v_n * 2 * v_weeks), v_weeks, v_day, v_day + 7 * v_weeks) returning * into v_w;
    -- Someone still in pause starts this work in pause: their share waits for them, and nobody sees a gap.
    insert into private.titan_crew_workers (work_id, user_id, from_day, weeks, paused_until, pause_weeks)
      select v_w.id, m.user_id, t.today, v_weeks, q.until, least(v_weeks, ceil(coalesce(q.until - t.today, 0) / 7.0)::integer)
        from public.guild_members m cross join lateral (select private.titan_user_today(m.user_id) as today) t
        cross join lateral (select max(k.paused_until) as until from private.titan_crew_workers k where k.user_id = m.user_id and k.left_day is null and k.paused_until > t.today) q
       where m.guild_id = v_crew;
    update private.atlas_works set goal = private.titan_crew_goal(v_w.id) where id = v_w.id;
  elsif p_action = 'pause' and p ->> 'weeks' = '0' then
    -- Coming back, during a work or between two. It never raises the goal again.
    update private.titan_crew_workers k set paused_until = null where k.user_id = u and k.left_day is null and k.paused_until is not null;
  elsif v_w.id is null then
    raise exception 'WORK_NONE' using errcode = '22023';
  elsif p_action = 'close' then
    if not v_owner then raise exception 'CREW_OWNER_REQUIRED' using errcode = '42501'; end if;
    update private.atlas_works set closed_at = now() where id = v_w.id;
  elsif p_action = 'pause' then
    v_weeks := case when p ->> 'weeks' ~ '^[1-4]$' then (p ->> 'weeks')::integer end;
    if v_weeks is null then raise exception 'PAUSE_INVALID' using errcode = '22023'; end if;
    update private.titan_crew_workers k set paused_until = v_day + 7 * v_weeks,
      pause_weeks = least(k.weeks, k.pause_weeks + greatest(0, v_weeks - greatest(0, coalesce(k.paused_until - v_day, 0)) / 7))
     where k.work_id = v_w.id and k.user_id = u and k.left_day is null;
  elsif p_action in ('inscription', 'decor', 'feu') then
    if p_action = 'inscription' then
      v_text := private.titan_crew_text(p ->> 'text', 80);
      if v_text is null then raise exception 'TEXT_INVALID' using errcode = '22023'; end if;
      update private.atlas_works set inscription = v_text, inscribed_by = u where id = v_w.id;
    elsif p_action = 'decor' then
      if coalesce(p ->> 'decor', '') not in ('lanternes', 'fanions', 'bois') then raise exception 'WORK_INVALID' using errcode = '22023'; end if;
      update private.atlas_works set decor = p ->> 'decor' where id = v_w.id;
    else
      update private.atlas_works set fire_on = current_date where id = v_w.id;
    end if;
    update private.titan_crew_workers set role = p_action where work_id = v_w.id and user_id = u and left_day is null;
  else
    raise exception 'WORK_INVALID' using errcode = '22023';
  end if;
  return private.titan_crew_view(u);
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 4. Outings. Invited: the area, the day, the pace. Going: the exact place, the note and the shared route.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
create or replace function private.titan_outing_view(p_outing uuid, u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'mine', o.host_id = u, 'host', private.titan_crew_person(u, o.host_id), 'sport', o.sport, 'area', o.area,
      'startsAt', o.starts_at, 'minutes', o.minutes, 'pace', o.pace, 'seats', o.seats, 'left', greatest(0, o.seats - c.going), 'going', c.going,
      'me', case when o.host_id = u then 'host' else me.status end, 'changed', o.changed, 'changedAt', o.changed_at, 'cancelled', o.cancelled_at is not null,
      'started', o.starts_at <= now(), 'over', o.starts_at + make_interval(mins => o.minutes) <= now(),
      'people', (select coalesce(jsonb_agg(w.who order by w.who ->> 'name'), '[]'::jsonb) from (
        select private.titan_crew_person(u, g.user_id) as who from private.titan_outing_guests g where g.outing_id = o.id and g.status = 'going' and g.user_id not in (u, o.host_id)) w where w.who is not null),
      'linked', me.log_id is not null, 'linkedCount', c.linked, 'hasRoute', o.line is not null)
    || case when o.host_id = u or me.status = 'going' then jsonb_build_object('place', o.place, 'note', o.note, 'line', o.line, 'distanceM', o.distance_m) else '{}'::jsonb end
    || case when o.host_id = u then jsonb_build_object('guests', (select coalesce(jsonb_agg(private.titan_crew_person(u, g.user_id) || jsonb_build_object('status', g.status)), '[]'::jsonb)
         from private.titan_outing_guests g where g.outing_id = o.id and g.user_id <> u and private.titan_crew_person(u, g.user_id) is not null)) else '{}'::jsonb end
  from private.titan_outings o
  left join private.titan_outing_guests me on me.outing_id = o.id and me.user_id = u
  cross join lateral (select count(*) filter (where g.status = 'going' and g.user_id <> o.host_id)::integer as going, count(g.log_id)::integer as linked
    from private.titan_outing_guests g where g.outing_id = o.id) c
  where o.id = p_outing and not o.hidden and (o.host_id = u or (me.user_id is not null and private.titan_crew_person(u, o.host_id) is not null));
$$;

create or replace function private.titan_outings_view(u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(v.j order by v.starts_at, v.j ->> 'id') filter (where v.j is not null), '[]'::jsonb) from (
    select o.starts_at, private.titan_outing_view(o.id, u) as j from (
      select x.id, x.starts_at from private.titan_outings x where x.host_id = u and x.starts_at > now() - interval '14 days'
      union
      select x.id, x.starts_at from private.titan_outing_guests g join private.titan_outings x on x.id = g.outing_id
       where g.user_id = u and g.status <> 'declined' and x.starts_at > now() - interval '14 days'
      order by 2 limit 40) o) v;
$$;

create or replace function public.titan_outings_v1()
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
begin return private.titan_outings_view(private.titan_crew_uid(false)); end;
$function$;

-- Create, or change one's own outing before it starts. Everybody already going is told what moved.
create or replace function public.titan_outing_save_v1(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare
  u uuid := private.titan_crew_uid(); o private.titan_outings%rowtype; n private.titan_outings%rowtype; v_guests uuid[] := '{}'; v_track jsonb; v_changed text[] := '{}'; v_id uuid;
begin
  perform private.titan_rate_limit(u, 'outing_save', 30);
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'OUTING_INVALID' using errcode = '22023'; end if;
  begin
    v_id := (p ->> 'id')::uuid; n.starts_at := (p ->> 'startsAt')::timestamptz; n.minutes := (p ->> 'minutes')::integer; n.seats := (p ->> 'seats')::integer;
    if jsonb_typeof(p -> 'guests') = 'array' then select coalesce(array_agg(distinct x.value::uuid), '{}') into v_guests from jsonb_array_elements_text(p -> 'guests') x; end if;
  exception when others then raise exception 'OUTING_INVALID' using errcode = '22023'; end;
  n.sport := btrim(coalesce(p ->> 'sport', '')); n.pace := p ->> 'pace';
  n.area := private.titan_crew_text(p ->> 'area', 60); n.place := private.titan_crew_text(p ->> 'place', 120); n.note := private.titan_crew_text(p ->> 'note', 200);
  if n.starts_at is null or n.starts_at <= now() or n.starts_at > now() + interval '60 days' or n.minutes is null or n.minutes not between 10 and 1440 or n.seats is null or n.seats not between 1 and 20
     or char_length(n.sport) not between 1 and 60 or n.sport ~ '[<>[:cntrl:]]' or n.pace is null or n.pace not in ('tranquille', 'moderee', 'soutenue', 'libre')
     or coalesce(char_length(n.area), 0) < 2 or coalesce(char_length(n.place), 0) < 2 or cardinality(v_guests) > 40 then
    raise exception 'OUTING_INVALID' using errcode = '22023';
  end if;
  -- The route is cut as everywhere it leaves the account (mission N4), and its distance is counted from what is shown.
  if p ->> 'route' is not null then
    begin
      select r.track into v_track from private.titan_routes r where r.id = (p ->> 'route')::uuid and r.user_id = auth.uid();
    exception when others then raise exception 'ROUTE_NOT_FOUND' using errcode = '22023'; end;
    if v_track is null then raise exception 'ROUTE_NOT_FOUND' using errcode = '22023'; end if;
    v_track := private.titan_trace_cut_v1(u, v_track);
    if v_track is not null then n.line := jsonb_build_object('segs', v_track); n.distance_m := 1000 * private.titan_trace_km_v1(v_track); end if;
  end if;
  if v_id is not null then
    select * into o from private.titan_outings where id = v_id and host_id = u and cancelled_at is null for update;
    if not found then raise exception 'OUTING_NOT_FOUND' using errcode = '22023'; end if;
    if o.starts_at <= now() then raise exception 'OUTING_CLOSED' using errcode = '22023'; end if;
    if n.seats < (select count(*) from private.titan_outing_guests g where g.outing_id = v_id and g.status = 'going' and g.user_id <> u) then raise exception 'OUTING_FULL' using errcode = '22023'; end if;
    if n.starts_at <> o.starts_at then v_changed := array_append(v_changed, 'heure'); end if;
    if n.place <> o.place or n.area <> o.area then v_changed := array_append(v_changed, 'lieu'); end if;
    if n.pace <> o.pace or n.minutes <> o.minutes then v_changed := array_append(v_changed, 'allure'); end if;
    if p ? 'route' and n.line is distinct from o.line then v_changed := array_append(v_changed, 'parcours'); end if;
    update private.titan_outings set sport = n.sport, area = n.area, place = n.place, note = n.note, starts_at = n.starts_at, minutes = n.minutes, pace = n.pace, seats = n.seats,
      line = case when p ? 'route' then n.line else line end, distance_m = case when p ? 'route' then n.distance_m else distance_m end,
      changed = case when cardinality(v_changed) > 0 then v_changed else changed end, changed_at = case when cardinality(v_changed) > 0 then now() else changed_at end where id = v_id;
    if cardinality(v_changed) > 0 then
      perform private.titan_notice(g.user_id, 'sortie', u) from private.titan_outing_guests g where g.outing_id = v_id and g.status = 'going';
    end if;
  else
    if (select count(*) from private.titan_outings x where x.host_id = u and x.cancelled_at is null and x.starts_at > now()) >= 5 then raise exception 'OUTING_LIMIT' using errcode = '22023'; end if;
    -- Named one by one, and relations accepted by both sides only: no group, no club and no link receives an outing.
    select coalesce(array_agg(distinct x), '{}') into v_guests from unnest(v_guests) x where x <> u and private.titan_are_friends(u, x) and not private.titan_blocked_between(u, x);
    if cardinality(v_guests) = 0 then raise exception 'OUTING_GUESTS' using errcode = '22023'; end if;
    insert into private.titan_outings (host_id, sport, area, place, starts_at, minutes, pace, seats, note, line, distance_m)
      values (u, n.sport, n.area, n.place, n.starts_at, n.minutes, n.pace, n.seats, n.note, n.line, n.distance_m) returning id into v_id;
    -- The host has a line too: it keeps the session linked afterwards.
    insert into private.titan_outing_guests (outing_id, user_id, status) select v_id, x, 'invited' from unnest(v_guests) x union all select v_id, u, 'going';
    perform private.titan_notice(x, 'invitation', u) from unnest(v_guests) x;
  end if;
  return private.titan_outings_view(u);
end;
$function$;

create or replace function public.titan_outing_act_v1(p_outing uuid, p_action text, p_log uuid default null)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := private.titan_crew_uid(); o private.titan_outings%rowtype; g private.titan_outing_guests%rowtype;
begin
  perform private.titan_rate_limit(u, 'outing_act', 60);
  select * into o from private.titan_outings where id = p_outing and not hidden for update;
  if not found or private.titan_outing_view(p_outing, u) is null then raise exception 'OUTING_NOT_FOUND' using errcode = '22023'; end if;
  select * into g from private.titan_outing_guests where outing_id = p_outing and user_id = u;
  if p_action in ('going', 'declined') and o.host_id <> u then
    if o.cancelled_at is not null then raise exception 'OUTING_NOT_FOUND' using errcode = '22023'; end if;
    if o.starts_at <= now() then raise exception 'OUTING_CLOSED' using errcode = '22023'; end if;
    if p_action = 'going' and g.status <> 'going'
       and (select count(*) from private.titan_outing_guests x where x.outing_id = p_outing and x.status = 'going' and x.user_id <> o.host_id) >= o.seats then
      raise exception 'OUTING_FULL' using errcode = '22023';
    end if;
    update private.titan_outing_guests set status = p_action, answered_at = now() where outing_id = p_outing and user_id = u;
  elsif p_action = 'cancel' and o.host_id = u then
    if o.starts_at <= now() then raise exception 'OUTING_CLOSED' using errcode = '22023'; end if;
    if o.cancelled_at is null then
      update private.titan_outings set cancelled_at = now() where id = p_outing;
      perform private.titan_notice(x.user_id, 'sortie', u) from private.titan_outing_guests x where x.outing_id = p_outing and x.status = 'going';
    end if;
  elsif p_action = 'link' and g.status = 'going' and o.starts_at <= now() then
    -- One's own confirmed session, done from two hours before to a day after the start.
    if p_log is not null and not exists (select 1 from private.titan_counted_sessions(u, o.starts_at - interval '2 hours', o.starts_at + interval '24 hours', '-infinity') s where s.log_id = p_log) then
      raise exception 'LOG_NOT_ELIGIBLE' using errcode = '22023';
    end if;
    update private.titan_outing_guests set log_id = p_log where outing_id = p_outing and user_id = u;
  else
    raise exception 'OUTING_INVALID' using errcode = '22023';
  end if;
  return private.titan_outings_view(u);
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 5. A session proposed to a relation, replies, and the feed page by page.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
create or replace function public.titan_proposals_v1()
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(false);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'mine', p.from_id = u, 'who', w.who, 'sport', p.sport, 'day', p.day, 'minutes', p.minutes, 'status', p.status) order by p.day, p.created_at), '[]'::jsonb)
    from private.titan_session_proposals p cross join lateral (select private.titan_crew_person(u, case when p.from_id = u then p.to_id else p.from_id end) as who) w
   where u in (p.from_id, p.to_id) and w.who is not null and p.day >= private.titan_user_today(u) and (p.status = 'pending' or (p.from_id = u and p.answered_at > now() - interval '7 days')));
end;
$function$;

create or replace function public.titan_proposal_v1(p_action text, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(); v_id uuid; v_to uuid; v_day date; v_min integer; v_sport text := btrim(coalesce(p ->> 'sport', ''));
begin
  perform private.titan_rate_limit(u, 'proposal', 30);
  begin v_id := (p ->> 'id')::uuid; v_to := (p ->> 'to')::uuid; v_day := (p ->> 'day')::date; v_min := (p ->> 'minutes')::integer;
  exception when others then raise exception 'PROPOSAL_INVALID' using errcode = '22023'; end;
  if p_action = 'send' then
    if v_to is null or not private.titan_are_friends(u, v_to) or v_day is null or v_day < private.titan_user_today(u) or v_day > private.titan_user_today(u) + 60
       or v_min is null or v_min not between 10 and 600 or char_length(v_sport) not between 1 and 60 or v_sport ~ '[<>[:cntrl:]]' then
      raise exception 'PROPOSAL_INVALID' using errcode = '22023';
    end if;
    if (select count(*) from private.titan_session_proposals x where x.from_id = u and x.to_id = v_to and x.status = 'pending' and x.day >= current_date) >= 5 then
      raise exception 'PROPOSAL_LIMIT' using errcode = '22023';
    end if;
    insert into private.titan_session_proposals (from_id, to_id, sport, day, minutes) values (u, v_to, v_sport, v_day, v_min);
    perform private.titan_notice(v_to, 'invitation', u);
  elsif p_action in ('accepted', 'declined') then
    update private.titan_session_proposals set status = p_action, answered_at = now() where id = v_id and to_id = u and status = 'pending' and private.titan_are_friends(u, from_id);
    if not found then raise exception 'PROPOSAL_NOT_FOUND' using errcode = '22023'; end if;
  elsif p_action = 'withdraw' then
    delete from private.titan_session_proposals where id = v_id and from_id = u and status = 'pending';
    if not found then raise exception 'PROPOSAL_NOT_FOUND' using errcode = '22023'; end if;
  else
    raise exception 'PROPOSAL_INVALID' using errcode = '22023';
  end if;
  return public.titan_proposals_v1();
end;
$function$;

-- Who may read a shared session: its author, and relations when it is shared.
create or replace function private.titan_moment_open(p_moment uuid, u uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select m.user_id from public.titan_moments m where m.id = p_moment and not m.hidden and (m.user_id = u or (m.visibility = 'friends' and private.titan_are_friends(u, m.user_id)));
$$;
-- A reply is read by its author, by the author of the session, and by people both know.
create or replace function private.titan_replies_view(p_moment uuid, u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'text', q.body, 'at', q.created_at, 'who', q.who) order by q.created_at), '[]'::jsonb) from (
    select r.id, r.body, r.created_at, jsonb_build_object('id', p.id, 'name', coalesce(nullif(p.username, ''), 'Athlète'), 'me', p.id = u) as who
      from private.titan_moment_replies r join public.titan_moments m on m.id = r.moment_id join public.profiles p on p.id = r.author_id
     where r.moment_id = p_moment and not r.hidden and not coalesce(p.is_suspended, false)
       and (r.author_id = u or (m.user_id = u and not private.titan_blocked_between(u, r.author_id)) or private.titan_are_friends(u, r.author_id))
     order by r.created_at desc limit 20) q;
$$;

create or replace function public.titan_reply_v1(p_moment uuid, p_body text default null, p_delete uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(); v_author uuid := private.titan_moment_open(p_moment, u); v_body text;
begin
  if v_author is null then raise exception 'REPLY_NOT_FOUND' using errcode = '22023'; end if;
  if p_delete is not null then
    -- One's own reply, or any reply under one's own session.
    delete from private.titan_moment_replies where id = p_delete and moment_id = p_moment and (author_id = u or v_author = u);
    if not found then raise exception 'REPLY_NOT_FOUND' using errcode = '22023'; end if;
  else
    perform private.titan_rate_limit(u, 'moment_reply', 40);
    v_body := private.titan_crew_text(p_body, 280);
    if v_body is null then raise exception 'TEXT_INVALID' using errcode = '22023'; end if;
    insert into private.titan_moment_replies (moment_id, author_id, body) values (p_moment, u, v_body);
    perform private.titan_notice(v_author, 'reponse', u);
  end if;
  return private.titan_replies_view(p_moment, u);
end;
$function$;

-- Ten shared sessions at a time, relations only, the last ninety days, in the order of time. « next » is null at the end: the list has one.
create or replace function public.titan_feed_v1(p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := private.titan_crew_uid(false); v jsonb; n integer;
begin
  select coalesce(jsonb_agg(q.j order by q.created_at desc), '[]'::jsonb), count(*) into v, n from (
    select mo.created_at, jsonb_build_object('id', mo.id, 'kind', mo.kind, 'title', mo.title, 'detail', mo.detail, 'sport', mo.sport, 'created_at', mo.created_at, 'mine', mo.user_id = u,
        'visibility', mo.visibility, 'author', jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout')),
        'cheers', (select count(*) from public.titan_moment_cheers c where c.moment_id = mo.id),
        'cheered', exists (select 1 from public.titan_moment_cheers c where c.moment_id = mo.id and c.user_id = u), 'replies', private.titan_replies_view(mo.id, u)) as j
      from (select u as id union all select f.id from private.titan_friend_ids(u) f) a
      cross join lateral (select * from public.titan_moments x where x.user_id = a.id and not x.hidden and x.created_at > now() - interval '90 days' and x.created_at < coalesce(p_before, 'infinity')
        and (x.visibility = 'friends' or a.id = u) order by x.created_at desc limit 11) mo
      join public.profiles p on p.id = mo.user_id left join public.adventure_profiles ap on ap.user_id = p.id
     order by mo.created_at desc limit 11) q;
  return jsonb_build_object('moments', case when n > 10 then v - 10 else v end, 'next', case when n > 10 then v -> 9 -> 'created_at' end);
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 6. Three formats of challenge, one to four weeks, between people who accept (public.titan_challenge_respond, unchanged, answers and leaves).
-- ---------------------------------------------------------------------------------------------------------------------------------------------
create or replace function private.titan_defi_progress(p_challenge uuid, p_user uuid)
returns integer language sql stable security definer set search_path = '' as $$
  with c as materialized (select x.metric, (x.starts_at at time zone z.zone)::date as first_day, (x.ends_at at time zone z.zone)::date as last_day
    from public.titan_challenges x, (select private.titan_user_zone(p_user) as zone) z where x.id = p_challenge and x.kind = 'commun')
  select case c.metric
    when 'active_days' then (select coalesce(sum(least(5, w.n)), 0)::integer from (
      select count(*) as n from private.titan_day_totals(p_user, c.first_day, c.last_day) d where d.active group by (d.day - c.first_day) / 7) w)
    else (select count(*)::integer from private.titan_common_results r where r.challenge_id = p_challenge and r.user_id = p_user) end
  from c;
$$;

create or replace function private.titan_defis_view(u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'format', case c.metric when 'active_days' then 'jours' when 'route' then 'parcours' else 'epreuve' end, 'weeks', x.weeks, 'target', c.target::integer,
      'sport', x.sport, 'trial', x.trial, 'distanceM', x.distance_m, 'line', case when me.status = 'joined' then x.line end, 'startsAt', c.starts_at, 'endsAt', c.ends_at, 'ended', now() > c.ends_at,
      'mine', c.creator_id = u, 'me', me.status, 'from', private.titan_crew_person(u, c.creator_id),
      'members', (select coalesce(jsonb_agg(p.who || jsonb_build_object('status', m.status) || case
          -- Someone in pause: no count for the others. The people of the same group read that they rest.
          when m.status = 'joined' and m.user_id <> u and private.titan_crew_resting(m.user_id) then jsonb_build_object('hidden', true, 'resting', coalesce(private.titan_crew_of(u) = private.titan_crew_of(m.user_id), false))
          when m.status = 'joined' then jsonb_build_object('progress', least(c.target::integer, private.titan_defi_progress(c.id, m.user_id)),
          'day', r.day, 'minutes', case when r.show_time or m.user_id = u then round(r.minutes) end, 'outcome', r.outcome,
          -- The path of the others is read once one's own is done.
          'moves', case when mine.user_id is not null then r.moves end) else '{}'::jsonb end order by m.user_id <> u, p.who ->> 'name'), '[]'::jsonb)
        from public.titan_challenge_members m cross join lateral (select private.titan_crew_person(u, m.user_id) as who) p
        left join private.titan_common_results r on r.challenge_id = c.id and r.user_id = m.user_id
        where m.challenge_id = c.id and m.status in ('joined', 'invited') and p.who is not null)) order by c.ends_at desc), '[]'::jsonb)
  from public.titan_challenge_members me join public.titan_challenges c on c.id = me.challenge_id and c.kind = 'commun' join private.titan_common_challenges x on x.challenge_id = c.id
  left join private.titan_common_results mine on mine.challenge_id = c.id and mine.user_id = u
  where me.user_id = u and me.status in ('joined', 'invited') and c.ends_at > now() - interval '14 days' and (c.creator_id = u or me.status = 'joined' or private.titan_are_friends(u, c.creator_id));
$$;

create or replace function public.titan_defis_v1()
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
begin return private.titan_defis_view(private.titan_crew_uid(false)); end;
$function$;

create or replace function public.titan_defi_create_v1(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare
  u uuid := private.titan_crew_uid(); v_format text := p ->> 'format'; v_weeks integer; v_target integer; v_friends uuid[]; v_track jsonb; v_line jsonb; v_m integer; v_sport text; v_id uuid; v_trial text;
begin
  perform private.titan_rate_limit(u, 'defi_create', 10);
  begin
    v_weeks := (p ->> 'weeks')::integer; v_target := (p ->> 'days')::integer;
    select coalesce(array_agg(distinct x.value::uuid), '{}') into v_friends from jsonb_array_elements_text(p -> 'friends') x;
  exception when others then raise exception 'DEFI_INVALID' using errcode = '22023'; end;
  if v_format is null or v_format not in ('jours', 'parcours', 'epreuve') or v_weeks is null or v_weeks not between 1 and 4 or cardinality(v_friends) not between 1 and 9
     or exists (select 1 from unnest(v_friends) f where f = u or not private.titan_are_friends(u, f)) then raise exception 'DEFI_INVALID' using errcode = '22023'; end if;
  if (select count(*) from public.titan_challenges c where c.creator_id = u and c.kind = 'commun' and c.ends_at > now()) >= 5 then raise exception 'DEFI_LIMIT' using errcode = '22023'; end if;
  if v_format = 'jours' then
    if v_target is null or v_target not between 1 and 5 then raise exception 'DEFI_INVALID' using errcode = '22023'; end if;
    v_target := v_target * v_weeks;
  elsif v_format = 'parcours' then
    v_target := 1;
    begin select r.track, r.sport into v_track, v_sport from private.titan_routes r where r.id = (p ->> 'route')::uuid and r.user_id = auth.uid();
    exception when others then v_track := null; end;
    if v_track is null then raise exception 'ROUTE_NOT_FOUND' using errcode = '22023'; end if;
    -- As for an outing: the common cut, and a distance counted from what it shows.
    v_track := private.titan_trace_cut_v1(u, v_track);
    if v_track is null then raise exception 'ROUTE_NOT_FOUND' using errcode = '22023'; end if;
    v_line := jsonb_build_object('segs', v_track); v_m := 1000 * private.titan_trace_km_v1(v_track);
  else
    v_target := 1; v_trial := p ->> 'trial';
    if v_trial is null or not private.titan_flag_on('screens.atlas') or not exists (select 1 from private.atlas_packs k where k.region = 'aube' and k.pack -> 'epreuves' ? v_trial) then
      raise exception 'DEFI_INVALID' using errcode = '22023';
    end if;
  end if;
  insert into public.titan_challenges (creator_id, title, metric, sport, target, starts_at, ends_at, kind)
    values (u, case v_format when 'jours' then 'Jours actifs' when 'parcours' then 'Même parcours' else 'Même épreuve' end, case v_format when 'jours' then 'active_days' when 'parcours' then 'route' else 'trial' end,
      v_sport, v_target, now(), now() + make_interval(days => 7 * v_weeks), 'commun') returning id into v_id;
  insert into private.titan_common_challenges (challenge_id, weeks, sport, line, distance_m, trial) values (v_id, v_weeks, v_sport, v_line, v_m, v_trial);
  insert into public.titan_challenge_members (challenge_id, user_id, status, joined_at)
    select v_id, u, 'joined', now() union all select v_id, f, 'invited', null from unnest(v_friends) f;
  perform private.titan_notice(f, 'invitation', u) from unnest(v_friends) f;
  return private.titan_defis_view(u);
end;
$function$;

-- What waits for an answer, in one short read: the bell, the home page and the app ask nothing else.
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
     where m.user_id = u and m.status = 'invited' and c.ends_at > now() and w.who is not null and private.titan_are_friends(u, c.creator_id)));
end;
$function$;

-- The result of a route (one's own session of the period) or of a trial (the gestures, played again by the server).
create or replace function public.titan_defi_result_v1(p_challenge uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := private.titan_crew_uid(); c public.titan_challenges%rowtype; s record; v_trial jsonb; v_end text; v_log uuid;
begin
  perform private.titan_rate_limit(u, 'defi_result', 60);
  select x.* into c from public.titan_challenges x join public.titan_challenge_members m on m.challenge_id = x.id and m.user_id = u and m.status = 'joined' where x.id = p_challenge and x.kind = 'commun';
  if not found then raise exception 'DEFI_NOT_FOUND' using errcode = '22023'; end if;
  if c.metric = 'route' then
    -- A session done in time and sent later still counts, for a week.
    if now() > c.ends_at + interval '7 days' then raise exception 'DEFI_CLOSED' using errcode = '22023'; end if;
    begin v_log := (p ->> 'log')::uuid; exception when others then v_log := null; end;
    select * into s from private.titan_counted_sessions(u, c.starts_at, c.ends_at, '-infinity') q where q.log_id = v_log;
    if not found then raise exception 'LOG_NOT_ELIGIBLE' using errcode = '22023'; end if;
    insert into private.titan_common_results (challenge_id, user_id, log_id, day, minutes, show_time) values (c.id, u, s.log_id, s.day, s.minutes, coalesce((p ->> 'showTime')::boolean, false))
      on conflict (challenge_id, user_id) do update set log_id = excluded.log_id, day = excluded.day, minutes = excluded.minutes, show_time = excluded.show_time, done_at = now();
  elsif c.metric = 'trial' then
    if now() > c.ends_at then raise exception 'DEFI_CLOSED' using errcode = '22023'; end if;
    select k.pack -> 'epreuves' -> t.trial into v_trial from private.titan_common_challenges t, private.atlas_packs k where t.challenge_id = c.id and k.region = 'aube' order by k.version desc limit 1;
    if coalesce(p ->> 'tool', '') not in ('', 'corde', 'gourde', 'cloche') then raise exception 'DEFI_INVALID' using errcode = '22023'; end if;
    v_end := private.titan_atlas_trial(v_trial, p -> 'moves', nullif(p ->> 'tool', ''));
    if v_end = 'rate' then raise exception 'DEFI_INVALID' using errcode = '22023'; end if;
    -- The first path kept is the one compared: nobody sees the others before.
    insert into private.titan_common_results (challenge_id, user_id, day, moves, outcome) values (c.id, u, private.titan_user_today(u), p -> 'moves', v_end) on conflict (challenge_id, user_id) do nothing;
  else
    raise exception 'DEFI_INVALID' using errcode = '22023';
  end if;
  return private.titan_defis_view(u);
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 7. Sport profile, regularity, cairns, the shared refuge of a club.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
create or replace function public.titan_sport_profile_v1(p_user uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(false); v_who uuid := coalesce(p_user, u);
begin
  return (select jsonb_build_object('sports', s.sports, 'level', s.level, 'seeks', s.seeks, 'area', s.area, 'page', s.page) || case when v_who = u then jsonb_build_object('visible', s.visible, 'regularity', s.regularity) else '{}'::jsonb end
    from private.titan_sport_profiles s where s.user_id = v_who and (v_who = u or (s.visible and private.titan_are_friends(u, v_who))));
end;
$function$;

create or replace function public.titan_sport_profile_save_v1(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(); v_sports text[];
begin
  perform private.titan_rate_limit(u, 'sport_profile', 30);
  select coalesce(array_agg(x.value order by x.n), '{}') into v_sports from jsonb_array_elements_text(case when jsonb_typeof(p -> 'sports') = 'array' then p -> 'sports' else '[]' end) with ordinality x(value, n);
  if cardinality(v_sports) > 6 or exists (select 1 from unnest(v_sports) s where char_length(s) not between 1 and 60 or s ~ '[<>[:cntrl:]]') then raise exception 'PROFILE_INVALID' using errcode = '22023'; end if;
  begin
    insert into private.titan_sport_profiles (user_id, sports, level, seeks, area, page, visible, regularity)
      values (u, v_sports, nullif(p ->> 'level', ''), nullif(p ->> 'seeks', ''), private.titan_crew_text(p ->> 'area', 40), nullif(p ->> 'page', ''), coalesce((p ->> 'visible')::boolean, false), coalesce((p ->> 'regularity')::boolean, false))
      on conflict (user_id) do update set sports = excluded.sports, level = excluded.level, seeks = excluded.seeks, area = excluded.area, page = excluded.page, visible = excluded.visible,
        regularity = excluded.regularity, updated_at = now();
  exception when check_violation or invalid_text_representation then raise exception 'PROFILE_INVALID' using errcode = '22023'; end;
  return public.titan_sport_profile_v1();
end;
$function$;

-- Four weeks, five days counted a week at most. « mine » compares with one's own four weeks before; « list » exists only between people who chose it.
create or replace function public.titan_regularity_v1()
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := private.titan_crew_uid(false);
begin
  return jsonb_build_object('mine', jsonb_build_object('now', private.titan_crew_regular(u, 0), 'before', private.titan_crew_regular(u, 4)),
    'list', case when exists (select 1 from private.titan_sport_profiles s where s.user_id = u and s.regularity) then (
      select coalesce(jsonb_agg(private.titan_crew_person(u, q.id) || jsonb_build_object('days', q.days) order by q.days desc, q.id = u desc), '[]'::jsonb) from (
        select a.id, private.titan_crew_regular(a.id, 0) as days from (select u as id union all select f.id from private.titan_friend_ids(u) f) a
          join private.titan_sport_profiles s on s.user_id = a.id and s.regularity where a.id = u or not private.titan_crew_resting(a.id) limit 50) q) end);
end;
$function$;
create or replace function private.titan_crew_regular(p_user uuid, p_back integer)
returns integer language sql stable security definer set search_path = '' as $$
  with t as (select date_trunc('week', private.titan_user_today(p_user)::timestamp)::date + 7 - 7 * p_back as stop)
  select coalesce(sum(least(5, w.n)), 0)::integer from (
    select count(*) as n from t, private.titan_day_totals(p_user, t.stop - 28, t.stop) d where d.active group by date_trunc('week', d.day::timestamp)) w;
$$;

create or replace function public.titan_cairn_word_v1(p_region text, p_place text, p_word text)
returns boolean language plpgsql security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid();
begin
  perform private.titan_rate_limit(u, 'cairn_word', 60);
  begin update private.atlas_marks set word = nullif(p_word, '') where user_id = u and region = p_region and place = p_place;
    if not found then raise exception 'CAIRN_NOT_FOUND' using errcode = '22023'; end if;
  exception when check_violation then raise exception 'CAIRN_NOT_FOUND' using errcode = '22023'; end;
  return true;
end;
$function$;
-- A mark is shown to relations only once its owner has left a word on it. One's own comes with them, to read which word is there.
create or replace function public.titan_friend_cairns_v1(p_region text)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(false);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('place', m.place, 'kind', m.kind, 'word', m.word, 'who', private.titan_crew_person(u, m.user_id)) order by m.created_at desc), '[]'::jsonb) from (
    select x.* from (select f.id from private.titan_friend_ids(u) f union all select u) f join private.atlas_marks x on x.user_id = f.id where x.word is not null and split_part(x.region, '#', 1) = split_part(p_region, '#', 1)
     order by x.created_at desc limit 60) m);
end;
$function$;

-- The refuge of a club grows with each season it finished together. Nothing is bought and nothing falls down.
create or replace function public.titan_club_refuge_v1(p_club uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(false);
begin
  if not exists (select 1 from private.titan_club_members m where m.club_id = p_club and m.user_id = u) then return null; end if;
  return jsonb_build_object('seasons', (select count(*) from private.titan_club_seasons s where s.club_id = p_club and s.status = 'closed'));
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 8. Notifications: the phone, the choices, and the two functions the sender calls with the service key.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- The periods the privacy policy states, kept by the daily purge even when nothing is sent any more.
insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('notices',         'private.titan_notices', 'created_at', interval '30 days',  null,              'avis envoyés sur un téléphone : le motif et la date'),
  ('notices_waiting', 'private.titan_notices', 'created_at', interval '48 hours', 'sent_at is null', 'avis jamais partis')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep, extra_where = excluded.extra_where, purpose = excluded.purpose;
create or replace function public.titan_device_v1(p_token text, p_platform text default null, p_lang text default 'fr')
returns boolean language plpgsql security definer set search_path = '' as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- Without a platform the phone is forgotten: always possible, even with the flag closed.
  if p_platform is null then delete from private.titan_push_devices where token = p_token and user_id = u; return true; end if;
  u := private.titan_crew_uid();
  perform private.titan_rate_limit(u, 'push_device', 30);
  begin
    -- One phone belongs to the account signed in on it: the last one that says so.
    insert into private.titan_push_devices (user_id, token, platform, lang) values (u, p_token, p_platform, coalesce(p_lang, 'fr'))
      on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, lang = excluded.lang, seen_at = now();
  exception when check_violation or not_null_violation then raise exception 'DEVICE_INVALID' using errcode = '22023'; end;
  delete from private.titan_push_devices d where d.user_id = u and d.id not in (select x.id from private.titan_push_devices x where x.user_id = u order by x.seen_at desc limit 5);
  return true;
end;
$function$;

create or replace function public.titan_notice_prefs_v1(p jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare u uuid := private.titan_crew_uid(p is not null);
begin
  if p is not null then
    perform private.titan_rate_limit(u, 'notice_prefs', 60);
    begin
      insert into private.titan_notice_prefs (user_id, reponse, invitation, sortie, coach, ouvrage, per_day)
        values (u, coalesce((p ->> 'reponse')::boolean, true), coalesce((p ->> 'invitation')::boolean, true), coalesce((p ->> 'sortie')::boolean, true), coalesce((p ->> 'coach')::boolean, true),
          coalesce((p ->> 'ouvrage')::boolean, true), coalesce((p ->> 'perDay')::integer, 1))
        on conflict (user_id) do update set reponse = excluded.reponse, invitation = excluded.invitation, sortie = excluded.sortie, coach = excluded.coach, ouvrage = excluded.ouvrage,
          per_day = excluded.per_day, updated_at = now();
    exception when check_violation or invalid_text_representation then raise exception 'PROFILE_INVALID' using errcode = '22023'; end;
    delete from private.titan_notices n using private.titan_notice_prefs q where n.user_id = u and q.user_id = u and n.sent_at is null and not (to_jsonb(q) ->> n.kind)::boolean;
  end if;
  return coalesce((select jsonb_build_object('reponse', n.reponse, 'invitation', n.invitation, 'sortie', n.sortie, 'coach', n.coach, 'ouvrage', n.ouvrage, 'perDay', n.per_day) from private.titan_notice_prefs n where n.user_id = u),
      '{"reponse":true,"invitation":true,"sortie":true,"coach":true,"ouvrage":true,"perDay":1}'::jsonb)
    || jsonb_build_object('devices', (select count(*) from private.titan_push_devices d where d.user_id = u));
end;
$function$;

create or replace function private.titan_notice_coach()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if private.titan_flag_on('screens.cordee_commune') then
    perform private.titan_notice(case when l.coach_id = new.sender_id then l.athlete_id else l.coach_id end, 'coach', new.sender_id) from public.coach_links l where l.id = new.link_id and l.revoked_at is null;
  end if;
  return null;
end;
$function$;
drop trigger if exists titan_notice_coach on private.titan_coach_messages;
create trigger titan_notice_coach after insert on private.titan_coach_messages for each row execute function private.titan_notice_coach();

-- What may leave now: between 8:00 and 21:00 where the person is, under their number a day, the oldest first, one per person and run.
create or replace function public.titan_notices_due_v1(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v jsonb;
begin
  if not private.titan_flag_on('screens.cordee_commune') then return '[]'::jsonb; end if;
  delete from private.titan_notices where created_at < now() - interval '48 hours' and sent_at is null or created_at < now() - interval '30 days';
  with due as (
    select distinct on (n.user_id) n.id, n.user_id from private.titan_notices n
      cross join lateral (select now() at time zone private.titan_user_zone(n.user_id) as here) z
     where n.sent_at is null and (n.claimed_at is null or n.claimed_at < now() - interval '15 minutes') and z.here::time >= time '08:00' and z.here::time < time '21:00'
       and (select count(*) from private.titan_notices s where s.user_id = n.user_id
          and case when s.sent_at is null then s.claimed_at >= now() - interval '15 minutes' else (s.sent_at at time zone private.titan_user_zone(n.user_id))::date = z.here::date end)
         < coalesce((select q.per_day from private.titan_notice_prefs q where q.user_id = n.user_id), 1)
     order by n.user_id, n.created_at limit least(greatest(coalesce(p_limit, 100), 1), 500)
  ), taken as (update private.titan_notices n set claimed_at = now() from due where n.id = due.id and n.sent_at is null returning n.id, n.user_id, n.kind)
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'to', (select jsonb_agg(jsonb_build_object('token', d.token, 'lang', d.lang)) from private.titan_push_devices d where d.user_id = t.user_id))), '[]'::jsonb)
    into v from taken t where exists (select 1 from private.titan_push_devices d where d.user_id = t.user_id);
  return v;
end;
$function$;
create or replace function public.titan_notices_sent_v1(p_sent uuid[], p_gone text[] default '{}')
returns integer language plpgsql security definer set search_path = '' as $function$
declare n integer;
begin
  update private.titan_notices set sent_at = now() where id = any (coalesce(p_sent, '{}')) and sent_at is null;
  get diagnostics n = row_count;
  delete from private.titan_push_devices where token = any (coalesce(p_gone, '{}'));
  return n;
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 9. Reports: three more kinds in the queue of E3 (20261208220000), same rules, same answers. Read within 48 hours (R7).
-- ---------------------------------------------------------------------------------------------------------------------------------------------
alter table private.titan_content_reports drop constraint if exists titan_content_reports_kind_check;
alter table private.titan_content_reports add constraint titan_content_reports_kind_check check (kind in ('profile', 'moment', 'challenge', 'guild', 'reply', 'outing', 'work'));
create or replace function public.titan_content_report_v1(p_kind text, p_target_user uuid, p_target_id uuid, p_reason text, p_details text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_details text := nullif(btrim(regexp_replace(regexp_replace(coalesce(p_details, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), '');
  v_author uuid;
  v_snapshot text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(v_uid, 'content_report', 20);
  if p_kind is null or p_kind not in ('profile', 'moment', 'challenge', 'guild', 'reply', 'outing', 'work') then raise exception 'BAD_KIND' using errcode = '22023'; end if;
  if p_reason is null or p_reason not in ('spam', 'harassment', 'inappropriate', 'other') then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  if v_details is not null and char_length(v_details) > 300 then raise exception 'BAD_DETAILS' using errcode = '22023'; end if;

  -- The author and the copied text come from the database, never from the request. The same answer for an unknown id whatever the kind.
  if p_kind = 'profile' then
    select p.id, p.username into v_author, v_snapshot from public.profiles p where p.id = p_target_user;
  elsif p_kind = 'moment' then
    select m.user_id, concat_ws(' — ', m.title, m.detail) into v_author, v_snapshot from public.titan_moments m where m.id = p_target_id and m.hidden is not true;
  elsif p_kind = 'challenge' then
    select c.creator_id, c.title into v_author, v_snapshot from public.titan_challenges c where c.id = p_target_id;
  elsif p_kind = 'reply' then
    select r.author_id, r.body into v_author, v_snapshot from private.titan_moment_replies r where r.id = p_target_id and not r.hidden;
  elsif p_kind = 'outing' then
    select o.host_id, concat_ws(' — ', o.area, o.place, o.note) into v_author, v_snapshot from private.titan_outings o where o.id = p_target_id and not o.hidden;
  elsif p_kind = 'work' then
    select w.inscribed_by, w.inscription into v_author, v_snapshot from private.atlas_works w where w.id = p_target_id and w.inscription is not null;
  else
    select g.owner_id, concat_ws(' — ', g.name, g.motto) into v_author, v_snapshot from public.guilds g where g.id = p_target_id;
  end if;
  if not found then raise exception 'CONTENT_NOT_FOUND' using errcode = '22023'; end if;
  if p_target_user is not null and v_author is distinct from p_target_user then raise exception 'CONTENT_NOT_FOUND' using errcode = '22023'; end if;
  if v_author = v_uid then raise exception 'CANNOT_REPORT_SELF' using errcode = '22023'; end if;

  insert into private.titan_content_reports (kind, target_user, target_id, snapshot, reporter_id, reason, details)
  values (p_kind, v_author, case when p_kind = 'profile' then null else p_target_id end, left(v_snapshot, 500), v_uid, p_reason, v_details)
  on conflict do nothing;
  return true;
end;
$function$;
create or replace function public.titan_content_report_resolve_v1(p_report uuid, p_action text, p_note text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_r private.titan_content_reports%rowtype;
  v_note text := nullif(btrim(regexp_replace(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), '');
  v_admin_write text := current_setting('titan.admin_profile_write', true);
begin
  if v_uid is null or not private.titan_is_admin(v_uid) then raise exception 'ADMIN_REQUIRED' using errcode = '42501'; end if;
  if p_action is null or p_action not in ('dismiss', 'hide') then raise exception 'BAD_ACTION' using errcode = '22023'; end if;
  if v_note is not null and char_length(v_note) > 300 then raise exception 'BAD_NOTE' using errcode = '22023'; end if;
  select * into v_r from private.titan_content_reports where id = p_report and status = 'open' for update;
  if not found then raise exception 'REPORT_NOT_FOUND' using errcode = '22023'; end if;
  if p_action = 'dismiss' then
    update private.titan_content_reports set status = 'dismissed', handled_by = v_uid, handled_at = now(), note = v_note where id = v_r.id;
    return true;
  end if;
  if v_r.kind = 'moment' and v_r.target_id is not null then
    update public.titan_moments set hidden = true where id = v_r.target_id;
  elsif v_r.kind = 'challenge' and v_r.target_id is not null then
    update public.titan_challenges set title = '—' where id = v_r.target_id;
  elsif v_r.kind = 'reply' and v_r.target_id is not null then
    update private.titan_moment_replies set hidden = true where id = v_r.target_id;
  elsif v_r.kind = 'outing' and v_r.target_id is not null then
    update private.titan_outings set hidden = true where id = v_r.target_id;
  elsif v_r.kind = 'work' and v_r.target_id is not null then
    update private.atlas_works set inscription = null, inscribed_by = null where id = v_r.target_id;
  elsif v_r.kind = 'guild' and v_r.target_id is not null then
    update public.guilds set motto = null where id = v_r.target_id;
  elsif v_r.kind = 'profile' and v_r.target_user is not null then
    -- The profile guard only lets an administrator's function write another account, behind this transaction-local setting.
    perform set_config('titan.admin_profile_write', 'on', true);
    update public.profiles set username = 'Agent' where id = v_r.target_user;
    perform set_config('titan.admin_profile_write', coalesce(v_admin_write, ''), true);
  end if;
  update private.titan_content_reports set status = 'hidden', handled_by = v_uid, handled_at = now(), note = v_note
   where status = 'open' and target_key = v_r.target_key;
  return true;
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 10. The relay by the real hour of the session (from 20261130104200). Two cases only: the cordée ended while the phone had no network (seven days
-- to arrive), or somebody took the relay between the session and its arrival. What was accepted before still is.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
create or replace function private.titan_cordee_relay_late(p_challenge uuid, p_user uuid, p_not_day date, p_after timestamptz, p_moment timestamptz, p_lag interval)
returns table (log_id uuid, day date, family text)
language sql stable security definer set search_path = '' as $$
  -- The same sessions as private.titan_cordee_relay_session, kept to those done before a moment and received after it, p_lag or more after being done.
  with c as (select * from public.titan_challenges where id = p_challenge and kind = 'cordee'),
  s as (
    select x.log_id, l.date as at, x.day, x.effort_minutes, l.created_at, v.family
      from c, private.titan_confirmed_sessions(p_user, c.starts_at, coalesce(c.summited_at, c.ends_at), c.starts_at) x
      join public.training_logs l on l.id = x.log_id
      left join private.titan_live_sports ls on ls.sport = x.sport
      left join private.titan_live_voies v on v.voie = ls.voie
  ), d as (select s.day from s group by s.day having least(90, sum(s.effort_minutes)) >= 12)
  select s.log_id, s.day, s.family from s join d on d.day = s.day
   where s.effort_minutes > 0 and s.day is distinct from p_not_day and (p_after is null or s.created_at > p_after)
     and s.at < p_moment and s.created_at > p_moment and s.created_at >= s.at + p_lag
   order by s.day desc, s.effort_minutes desc, s.log_id limit 1;
$$;
-- The session of somebody who had no network while another took the relay: done before the hold, received two hours or more after it was done.
create or replace function private.titan_cordee_relay_offline(p_challenge uuid, p_user uuid)
returns table (log_id uuid, day date, family text)
language sql stable security definer set search_path = '' as $$
  select s.log_id, s.day, s.family from private.titan_cordee_relays r
    cross join lateral private.titan_cordee_relay_late(p_challenge, p_user, r.opened_day, r.opened_at, r.held_at, interval '2 hours') s
   where r.challenge_id = p_challenge and r.confirmed_at is null and r.held_at is not null and private.titan_cordee_relay_can_take(p_challenge, p_user, r.opened_by, null);
$$;
create or replace function private.titan_cordee_relay_state(p_challenge uuid, p_viewer uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_c public.titan_challenges%rowtype;
  v_r private.titan_cordee_relays%rowtype;
  v_o private.titan_cordee_relay_turns%rowtype;
  v_my text;
  v_active boolean;
  v_late boolean;
  v_status text;
  v_can text := null;
  v_hint text;
  v_has boolean;
  v_flag boolean;
  v_reprise boolean;
  v_holder uuid;
  v_for_me boolean := false;
  v_turn jsonb := '[]'::jsonb;
  v_handover jsonb := null;
  v_choices jsonb := null;
  v_others integer;
begin
  select * into v_c from public.titan_challenges where id = p_challenge and kind = 'cordee';
  if not found or v_c.route <> 'aube' then return null; end if;
  select * into v_r from private.titan_cordee_relays where challenge_id = p_challenge;
  v_flag := private.titan_flag_on('screens.cordee_relay');
  -- Closed flag: a relay already played stays readable, an unplayed one is not shown.
  if v_r.challenge_id is null and not v_flag then return null; end if;
  v_reprise := private.titan_flag_on('screens.cordee_reprise');
  select status into v_my from public.titan_challenge_members where challenge_id = p_challenge and user_id = p_viewer;
  v_active := v_c.summited_at is null and now() <= v_c.ends_at;
  -- N8: a session done in time can arrive later, without network. The end stays the end for everything else.
  v_late := v_c.summited_at is null and now() > v_c.ends_at and now() <= v_c.ends_at + interval '7 days';
  v_status := case when v_r.confirmed_at is not null then 'confirmed' when v_r.challenge_id is not null then 'opened' else 'waiting' end;
  if v_status = 'opened' and v_active then
    v_holder := private.titan_cordee_relay_holder(p_challenge);
    select * into v_o from private.titan_cordee_relay_offer(p_challenge);
    if v_o.id is not null and p_viewer is distinct from v_o.from_user and v_my = 'joined'
       and (v_o.to_user is null or v_o.to_user = p_viewer)
       and private.titan_cordee_relay_can_take(p_challenge, p_viewer, v_r.opened_by, v_o.from_user) then
      v_for_me := true;
    end if;
  end if;
  if v_status = 'confirmed' then
    v_hint := 'done';
  elsif not v_active and not v_late then
    v_hint := 'closed';
  elsif v_my is distinct from 'joined' then
    v_hint := 'join';
  elsif v_status = 'waiting' then
    v_has := case when v_late then exists (select 1 from private.titan_cordee_relay_late(p_challenge, p_viewer, null, null, v_c.ends_at, '0'))
      else exists (select 1 from private.titan_cordee_relay_session(p_challenge, p_viewer, null, null)) end;
    v_hint := case when v_has then 'transmit' else 'session' end;
    if v_has and v_flag then v_can := 'transmit'; end if;
  elsif v_r.opened_by = p_viewer then
    -- The group became too small to pass the relay: nobody else is roped in (eligibility is not disclosed, only presence).
    select count(*)::integer into v_others from public.titan_challenge_members m
     where m.challenge_id = p_challenge and m.status = 'joined' and m.user_id <> p_viewer;
    v_hint := case when v_others = 0 then 'alone' else 'own' end;
  elsif v_holder is not null and v_holder <> p_viewer and exists (select 1 from private.titan_cordee_relay_offline(p_challenge, p_viewer)) then
    v_hint := 'confirm';
    if v_flag then v_can := 'confirm'; end if;
  elsif v_holder is not null and v_holder <> p_viewer then
    v_hint := case when v_for_me then 'offered' else 'held' end;
  else
    v_has := case when v_late then exists (select 1 from private.titan_cordee_relay_late(p_challenge, p_viewer, v_r.opened_day, null, v_c.ends_at, '0'))
      else exists (select 1 from private.titan_cordee_relay_session(p_challenge, p_viewer, v_r.opened_day, v_r.opened_at)) end;
    if v_holder = p_viewer then
      v_hint := case when v_o.id is not null then 'paused' when v_has then 'holder' else 'holder_session' end;
    else
      v_hint := case when v_has then 'confirm' else 'other_day' end;
    end if;
    if v_has and v_flag and (v_holder is null or v_holder = p_viewer)
       and private.titan_cordee_relay_can_take(p_challenge, p_viewer, v_r.opened_by, null) then
      v_can := 'confirm';
    end if;
  end if;
  if v_late and v_status <> 'confirmed' and v_can is null then v_hint := 'closed'; end if;
  -- The optional turn actions: take a free relay, hand it over, withdraw one's offer, accept an offer. Nothing else is ever prompted.
  if v_status = 'opened' and v_active and v_my = 'joined' then
    if v_holder = p_viewer and v_o.id is not null and v_o.from_user = p_viewer then
      v_turn := '["withdraw"]'::jsonb;
    elsif v_reprise and v_for_me then
      v_turn := '["accept"]'::jsonb;
    elsif v_reprise and v_holder = p_viewer then
      v_turn := '["handover"]'::jsonb;
      select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(nullif(p.username, ''), 'Athlète'))
                                order by lower(coalesce(p.username, '')), m.user_id), '[]'::jsonb)
        into v_choices
        from public.titan_challenge_members m left join public.profiles p on p.id = m.user_id
       where m.challenge_id = p_challenge and m.status = 'joined' and m.user_id <> p_viewer
         and private.titan_cordee_relay_can_take(p_challenge, m.user_id, v_r.opened_by, p_viewer)
         and private.titan_member_named(p_viewer, m.user_id, p_challenge);
    elsif v_reprise and v_holder is null and private.titan_cordee_relay_can_take(p_challenge, p_viewer, v_r.opened_by, null) then
      v_turn := '["take"]'::jsonb;
    end if;
  end if;
  -- A pending handover: everyone roped in sees that it is pending; whom it is offered to only its author and its recipient. No reason.
  if v_o.id is not null and v_my = 'joined' then
    v_handover := jsonb_build_object('pending', true, 'mine', v_o.from_user = p_viewer, 'forMe', v_for_me,
      'open', case when v_o.from_user = p_viewer or v_for_me then v_o.to_user is null end,
      'to', case when v_o.from_user = p_viewer and v_o.to_user is not null then private.titan_cordee_relay_person(p_challenge, p_viewer, v_o.to_user, null) end,
      'expiresAt', v_o.expires_at);
  end if;
  return jsonb_build_object(
    'step', 'sentinelle', 'status', v_status, 'active', v_active, 'can', v_can, 'hint', v_hint,
    'opener', case when v_r.challenge_id is null then null else private.titan_cordee_relay_person(p_challenge, p_viewer, v_r.opened_by, v_r.opened_family) end,
    'receiver', case when v_r.confirmed_at is null then null else private.titan_cordee_relay_person(p_challenge, p_viewer, v_r.confirmed_by, v_r.confirmed_family) end,
    'holder', case when v_holder is null then null else private.titan_cordee_relay_person(p_challenge, p_viewer, v_holder, null) end,
    'holdUntil', case when v_holder is null then null else (select r.hold_until from private.titan_cordee_relays r where r.challenge_id = p_challenge) end,
    'handover', v_handover, 'turn', v_turn, 'choices', v_choices);
end;
$function$;
create or replace function public.titan_cordee_relay_v1(p_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_c public.titan_challenges%rowtype;
  v_r private.titan_cordee_relays%rowtype;
  v_s record;
  v_holder uuid;
  v_changed boolean := false;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = v_uid and coalesce(is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.cordee_relay') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_id is null or p_action is null or p_action not in ('transmit', 'confirm') then raise exception 'RELAY_INVALID' using errcode = '22023'; end if;
  -- Only a joined member reaches the cordée at all (an invitee, a former member or a stranger reads « not found »).
  if not exists (select 1 from public.titan_challenge_members m join public.titan_challenges c on c.id = m.challenge_id
                  where m.challenge_id = p_id and m.user_id = v_uid and m.status = 'joined' and c.kind = 'cordee') then
    raise exception 'CHALLENGE_NOT_FOUND' using errcode = 'P0002';
  end if;
  perform private.titan_cordee_settle(p_id);
  -- The row lock serialises every relay action on this cordée (and its summit): one opener, one receiver, one holder.
  select * into v_c from public.titan_challenges where id = p_id for update;
  if v_c.route <> 'aube' then raise exception 'RELAY_NOT_ON_ROUTE' using errcode = '22023'; end if;
  perform private.titan_cordee_relay_tidy(p_id);
  select * into v_r from private.titan_cordee_relays where challenge_id = p_id;
  if p_action = 'transmit' then
    if v_r.challenge_id is not null then
      if v_r.opened_by is distinct from v_uid then raise exception 'RELAY_ALREADY_OPEN' using errcode = '22023'; end if;
    else
      if v_c.summited_at is not null or now() > v_c.ends_at + interval '7 days' then raise exception 'CHALLENGE_ENDED' using errcode = '22023'; end if;
      if now() > v_c.ends_at then
        -- N8: after the end, only a session done in time and received since.
        select * into v_s from private.titan_cordee_relay_late(p_id, v_uid, null, null, v_c.ends_at, '0');
        if v_s.log_id is null then raise exception 'CHALLENGE_ENDED' using errcode = '22023'; end if;
      else
        select * into v_s from private.titan_cordee_relay_session(p_id, v_uid, null, null);
      end if;
      if v_s.log_id is null then raise exception 'RELAY_NO_SESSION' using errcode = '22023'; end if;
      insert into private.titan_cordee_relays (challenge_id, opened_by, opened_log, opened_day, opened_family)
      values (p_id, v_uid, v_s.log_id, v_s.day, v_s.family) on conflict (challenge_id) do nothing;
      v_changed := found;
    end if;
  else
    if v_r.challenge_id is null then raise exception 'RELAY_NOT_OPEN' using errcode = '22023'; end if;
    if v_r.confirmed_at is not null then
      if v_r.confirmed_by is distinct from v_uid then raise exception 'RELAY_ALREADY_CONFIRMED' using errcode = '22023'; end if;
    else
      -- The first member alone can never pass and receive the same relay.
      if v_r.opened_by = v_uid then raise exception 'RELAY_OWN' using errcode = '22023'; end if;
      if v_c.summited_at is not null or now() > v_c.ends_at + interval '7 days' then raise exception 'CHALLENGE_ENDED' using errcode = '22023'; end if;
      if v_r.opened_by is not null and exists (select 1 from public.titan_user_blocks k
           where (k.blocker_id = v_uid and k.blocked_id = v_r.opened_by) or (k.blocker_id = v_r.opened_by and k.blocked_id = v_uid)) then
        raise exception 'RELAY_UNAVAILABLE' using errcode = '22023';
      end if;
      -- V1.8.2: a held relay is received by its holder only.
      v_holder := private.titan_cordee_relay_holder(p_id);
      if now() > v_c.ends_at then
        select * into v_s from private.titan_cordee_relay_late(p_id, v_uid, v_r.opened_day, null, v_c.ends_at, '0');
        if v_s.log_id is null then raise exception 'CHALLENGE_ENDED' using errcode = '22023'; end if;
      elsif v_holder is not null and v_holder <> v_uid then
        -- N8: unless this session was done before the hold and only arrived after it, without network.
        select * into v_s from private.titan_cordee_relay_offline(p_id, v_uid);
        if v_s.log_id is null then raise exception 'RELAY_HELD' using errcode = '22023'; end if;
      else
        select * into v_s from private.titan_cordee_relay_session(p_id, v_uid, v_r.opened_day, v_r.opened_at);
      end if;
      if v_s.log_id is null then
        if exists (select 1 from private.titan_cordee_relay_session(p_id, v_uid, null, v_r.opened_at)) then
          raise exception 'RELAY_OTHER_DAY' using errcode = '22023';
        end if;
        raise exception 'RELAY_NO_SESSION' using errcode = '22023';
      end if;
      update private.titan_cordee_relays
         set confirmed_by = v_uid, confirmed_log = v_s.log_id, confirmed_day = v_s.day, confirmed_family = v_s.family, confirmed_at = now()
       where challenge_id = p_id and confirmed_at is null;
      v_changed := found;
      update private.titan_cordee_relay_turns set status = 'closed', resolved_at = now() where challenge_id = p_id and status = 'pending';
    end if;
  end if;
  return private.titan_cordee_relay_state(p_id, v_uid) || jsonb_build_object('changed', v_changed);
end;
$function$;

-- The older readings that count the days of the others (from 20270105170300, 20261130104200 and 20261226040100): someone in pause shows none there
-- either. Nothing else changes.
create or replace function public.titan_social_overview()
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_code text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_me from public.profiles where id = v_uid;
  v_code := v_me.friend_code;
  if v_code is null or v_code !~ '^TN-[A-Z2-9]{4,8}$' then
    v_code := public.titan_generate_friend_code();
    update public.profiles set friend_code = v_code where id = v_uid;
  end if;
  return jsonb_build_object(
    'me', jsonb_build_object('id', v_uid, 'friend_code', v_code, 'findable', coalesce((v_me.privacy ->> 'publicProfile')::boolean, false)),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name', coalesce(p.username, 'Athlète'),
        'avatar', coalesce(ap.avatar, 'scout'),
        'level', case when coalesce((p.privacy ->> 'showStats')::boolean, false) then p.level end,
        'week_days', case when coalesce((p.privacy ->> 'showStats')::boolean, false) and not q.resting then (
          -- Their own week, on their own clock: the days their cadence shows.
          select count(*) from (
            select 1 from (select date_trunc('week', private.titan_user_today(p.id))::date as monday) w
            join public.training_logs l on l.user_id = p.id and l.archived_at is null and l.is_suspicious is not true
              and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
              and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
            where private.titan_session_day(l.date, l.details) >= w.monday
            group by private.titan_session_day(l.date, l.details)
            having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details)))) d) end,
        'last_active', case when coalesce((p.privacy ->> 'socialPresence')::boolean, false) and not q.resting then (
          select private.titan_session_day(l.date, l.details) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and l.date <= now() order by l.date desc limit 1) end
      ) order by p.username)
      from public.friendships f
      join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
      left join public.adventure_profiles ap on ap.user_id = p.id
      -- N8: someone in pause in their Cordée shows no count.
      cross join lateral (select private.titan_crew_resting(p.id) as resting) q
      where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and coalesce(f.status, 'accepted') = 'accepted'
        and not coalesce(p.is_suspended, false)
        and private.titan_are_friends(v_uid, p.id)), '[]'::jsonb),
    'requests_in', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_1
      left join public.adventure_profiles ap on ap.user_id = p.id
      where f.user_id_2 = v_uid and f.status = 'pending' and not coalesce(p.is_suspended, false)
        and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'requests_out', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_2
      where f.user_id_1 = v_uid and f.status = 'pending' and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'moments', coalesce((
      select jsonb_agg(m.j order by m.created_at desc) from (
        select mo.created_at, jsonb_build_object(
          'id', mo.id, 'kind', mo.kind, 'title', mo.title, 'detail', mo.detail, 'sport', mo.sport,
          'created_at', mo.created_at, 'mine', mo.user_id = v_uid, 'visibility', mo.visibility,
          'author', jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout')),
          'cheers', (select count(*) from public.titan_moment_cheers c where c.moment_id = mo.id),
          'cheered', exists (select 1 from public.titan_moment_cheers c where c.moment_id = mo.id and c.user_id = v_uid)) as j
        from (select v_uid as id union all select f.id from private.titan_friend_ids(v_uid) f) a
        -- The last forty of each, through the index (user_id, created_at): nobody else's moment is read.
        cross join lateral (
          select * from public.titan_moments x
          where x.user_id = a.id and not x.hidden and x.created_at > now() - interval '30 days' and (x.visibility = 'friends' or a.id = v_uid)
          order by x.created_at desc limit 40) mo
        join public.profiles p on p.id = mo.user_id
        left join public.adventure_profiles ap on ap.user_id = p.id
        order by mo.created_at desc limit 40) m), '[]'::jsonb),
    'challenges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'metric', c.metric, 'sport', c.sport, 'target', c.target,
        'starts_at', c.starts_at, 'ends_at', c.ends_at, 'mine', c.creator_id = v_uid, 'my_status', me.status,
        'status', case when now() > c.ends_at then 'ended' else 'active' end,
        -- A member is named (id, name, progress) only for themselves, for their accepted, unblocked friends, and for the two players
        -- of an invitation link (the one who created it and the one who used it both agreed to that duel, unless one has since
        -- blocked the other); everyone else is a nameless participant: same keys, no id, no progress.
        'members', (select coalesce(jsonb_agg(
            case when v.shown then jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'status', mm.status,
                   'progress', case when mm.status = 'joined' and (mm.user_id = v_uid or not private.titan_crew_resting(mm.user_id)) then private.titan_challenge_progress(c.id, mm.user_id) end)
                 else jsonb_build_object('id', null, 'name', 'Participant', 'status', mm.status, 'progress', null) end
            order by v.shown desc, case when v.shown then p.username end, mm.status), '[]'::jsonb)
          from public.titan_challenge_members mm join public.profiles p on p.id = mm.user_id
          cross join lateral (select (mm.user_id = v_uid or private.titan_are_friends(v_uid, mm.user_id) or (
              exists (select 1 from private.titan_challenge_invites i
                       where i.challenge_id = c.id and i.used_at is not null
                         and ((i.created_by = v_uid and i.used_by = mm.user_id) or (i.created_by = mm.user_id and i.used_by = v_uid)))
              and not exists (select 1 from public.titan_user_blocks k
                               where (k.blocker_id = v_uid and k.blocked_id = mm.user_id) or (k.blocker_id = mm.user_id and k.blocked_id = v_uid)))) as shown) v
          where mm.challenge_id = c.id and mm.status in ('joined', 'invited'))
      ) order by c.ends_at desc)
      from public.titan_challenges c
      join public.titan_challenge_members me on me.challenge_id = c.id and me.user_id = v_uid and me.status in ('joined', 'invited')
      where c.ends_at > now() - interval '14 days' and c.kind = 'individual'), '[]'::jsonb),
    'expedition', public.titan_expedition_board(null),
    'guild', public.titan_guild_week()
  );
end;
$function$;
create or replace function public.titan_ranking_v1(p_sport text DEFAULT NULL::text)
returns jsonb
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
set statement_timeout = '10s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_sport text := nullif(btrim(coalesce(p_sport, '')), '');
  v_in boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if v_sport is not null and v_sport !~ '^[a-z0-9_]{1,40}$' then raise exception 'SPORT_INVALID' using errcode = '22023'; end if;
  select exists (select 1 from private.titan_ranking_optin o where o.user_id = v_uid) into v_in;
  if not v_in then return jsonb_build_object('optedIn', false, 'formula', 1); end if;
  return jsonb_build_object('optedIn', true, 'formula', 1, 'sport', v_sport, 'entries', coalesce((
    select jsonb_agg(jsonb_build_object('rank', x.rnk, 'name', x.name, 'score', x.score, 'activeDays', x.active_days, 'progressPct', x.progress_pct, 'me', x.is_me) order by x.rnk, x.active_days desc, x.name)
      from (select r.*, rank() over (order by r.score desc) as rnk
              from (select p.id, coalesce(p.username, 'Ami') as name, (p.id = v_uid) as is_me, s.score, s.active_days, s.progress_pct
                      from (select v_uid as id union all select f.id from private.titan_friend_ids(v_uid) f) a
                      join private.titan_ranking_optin o on o.user_id = a.id
                      join public.profiles p on p.id = a.id
                      cross join lateral private.titan_fair_score(p.id, v_sport) s
                     where not coalesce(p.is_suspended, false) and (p.id = v_uid or not private.titan_crew_resting(p.id))) r
             -- A hundred lines at most: mine, then the best ones, with their rank among all.
             order by r.is_me desc, r.score desc limit 100) x), '[]'::jsonb),
    'me', (select jsonb_build_object('score', s.score, 'activeDays', s.active_days, 'recentMinutes', s.recent_minutes, 'previousMinutes', s.previous_minutes, 'progressPct', s.progress_pct)
             from private.titan_fair_score(v_uid, v_sport) s));
end;
$function$;
create or replace function private.titan_cordee_state(p_challenge uuid, p_viewer uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_c public.titan_challenges%rowtype;
  v_share integer; v_cap integer; v_joined integer; v_target integer;
  v_sum integer := 0; v_families jsonb := '[]'::jsonb; v_bonus integer; v_total integer; v_contributors integer := 0; v_pending integer;
  v_members jsonb := '[]'::jsonb; v_me jsonb := null; v_my_status text;
  v_kept integer := 0; v_kept_members integer := 0; v_kept_target integer := 0;
  r record; m jsonb; v_named boolean; v_counted integer;
begin
  select * into v_c from public.titan_challenges where id = p_challenge and kind = 'cordee';
  if not found then return null; end if;
  select status into v_my_status from public.titan_challenge_members where challenge_id = p_challenge and user_id = p_viewer;
  v_share := greatest(1, round(v_c.target))::integer;
  v_cap := ceil(v_share * 1.5)::integer;
  select count(*)::integer into v_joined from public.titan_challenge_members where challenge_id = p_challenge and status = 'joined';
  -- An invited friend who has not answered yet already counts in the target during the first 48 hours (the time to answer, in which no
  -- cordée summits): nobody summits alone while friends are on the way (declining lowers it at once). After that only joined members
  -- count, so a silent invitation never blocks the summit. A cordée formed alone, with no invitation, stays a solo climb.
  select count(*)::integer into v_pending from public.titan_challenge_members where challenge_id = p_challenge and status = 'invited'
     and now() < v_c.starts_at + interval '48 hours';
  for r in select mm.user_id, mm.status, p.username from public.titan_challenge_members mm left join public.profiles p on p.id = mm.user_id
            where mm.challenge_id = p_challenge and mm.status in ('joined', 'invited') order by mm.status, mm.joined_at nulls last, mm.user_id loop
    v_named := private.titan_member_named(p_viewer, r.user_id, p_challenge);
    if r.status = 'joined' then
      m := private.titan_cordee_member(p_challenge, r.user_id);
      v_counted := least(v_cap, (m->>'pitches')::integer);
      v_sum := v_sum + v_counted;
      if v_counted > 0 then v_contributors := v_contributors + 1; end if;
      select coalesce(jsonb_agg(distinct f), '[]'::jsonb) into v_families
        from (select jsonb_array_elements_text(v_families) as f union select jsonb_array_elements_text(m->'families')) u;
    else
      m := jsonb_build_object('pitches', 0, 'days', 0, 'families', '[]'::jsonb); v_counted := 0;
    end if;
    if r.user_id = p_viewer then
      v_me := jsonb_build_object('pitches', (m->>'pitches')::integer, 'counted', v_counted, 'days', (m->>'days')::integer,
        'families', m->'families', 'strand', v_counted >= v_share);
    end if;
    v_members := v_members || jsonb_build_array(case when v_named then jsonb_build_object(
        'id', r.user_id, 'name', coalesce(nullif(r.username, ''), 'Athlète'), 'status', r.status, 'me', r.user_id = p_viewer)
        -- N8: someone in pause is there, without what they brought.
        || case when r.user_id <> p_viewer and private.titan_crew_resting(r.user_id) then '{}'::jsonb else jsonb_build_object('pitches', v_counted, 'strand', v_counted >= v_share, 'families', m->'families') end
      -- Someone the viewer may not see (not a friend, not a link partner, or blocked): present, nothing personal.
      else jsonb_build_object('id', null, 'name', 'Membre de la cordée', 'status', r.status, 'me', false) end);
  end loop;
  -- V1.8.2: members who left (recorded departures only) keep what they brought before leaving; their part of the target is that much.
  for r in select mm.user_id, mm.left_at from public.titan_challenge_members mm
            where mm.challenge_id = p_challenge and mm.status = 'left' and mm.left_at is not null and mm.left_at > v_c.starts_at loop
    m := private.titan_cordee_member_until(p_challenge, r.user_id, r.left_at);
    v_counted := least(v_cap, (m->>'pitches')::integer);
    if v_counted > 0 then
      v_kept := v_kept + v_counted;
      v_kept_members := v_kept_members + 1;
      v_kept_target := v_kept_target + least(v_share, v_counted);
      v_sum := v_sum + v_counted;
      v_contributors := v_contributors + 1;
      select coalesce(jsonb_agg(distinct f), '[]'::jsonb) into v_families
        from (select jsonb_array_elements_text(v_families) as f union select jsonb_array_elements_text(m->'families')) u;
    end if;
  end loop;
  v_target := v_share * greatest(1, v_joined + v_pending) + v_kept_target;
  v_bonus := least(8, 2 * greatest(0, jsonb_array_length(v_families) - 1));
  v_total := v_sum + v_bonus;
  return jsonb_build_object(
    'id', v_c.id, 'title', v_c.title, 'route', v_c.route, 'pace', v_c.pace, 'startsAt', v_c.starts_at, 'endsAt', v_c.ends_at,
    'days', greatest(1, round(extract(epoch from (v_c.ends_at - v_c.starts_at)) / 86400))::integer,
    'status', case when v_c.summited_at is not null then 'summited' when now() > v_c.ends_at then 'ended' else 'active' end,
    'summitedAt', v_c.summited_at, 'mine', v_c.creator_id = p_viewer, 'myStatus', v_my_status,
    'share', v_share, 'cap', v_cap, 'target', v_target, 'longueurs', v_sum, 'variety', v_bonus, 'total', least(v_total, v_target),
    'pending', v_pending, 'contributors', v_contributors,
    -- With friends in it (joined, invited in the first 48 hours, or gone after bringing a longueur), two members must have brought one.
    'needs', least(2, v_joined + v_pending + v_kept_members),
    'kept', v_kept,
    'percent', least(100, floor(100.0 * v_total / greatest(1, v_target)))::integer,
    'camps', least(4, floor(4.0 * v_total / greatest(1, v_target)))::integer,
    'families', v_families, 'joined', v_joined, 'members', v_members, 'me', v_me,
    'title_key', 'cordee:' || v_c.route,
    'earned', v_c.summited_at is not null and exists (select 1 from private.titan_challenge_results x where x.challenge_id = v_c.id and x.user_id = p_viewer and x.reached));
end;
$function$;
-- The week of a team, for the screens that read it. Somebody resting is listed without minutes nor days, and the total leaves them out for the others.
create or replace function public.titan_guild_week()
returns jsonb
language plpgsql
stable security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_from timestamptz := v_monday::timestamp at time zone 'Europe/Paris';
  v_members jsonb;
  v_total numeric;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select g.* into v_guild from public.guild_members gm join public.guilds g on g.id = gm.guild_id where gm.user_id = v_uid limit 1;
  if v_guild.id is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'name', x.name, 'role', x.role, 'minutes', case when not x.hidden then round(x.minutes) end, 'days', case when not x.hidden then x.days end, 'resting', x.resting)
           order by x.hidden, x.minutes desc, x.user_id) filter (where x.user_id <> all (private.titan_my_blocks())), '[]'::jsonb),
         coalesce(sum(x.minutes) filter (where not x.hidden), 0)
    into v_members, v_total
    from (select w.*, w.resting and w.user_id <> v_uid as hidden from (
      select gm.user_id, gm.role, coalesce(p.username, 'Athlète') as name,
             coalesce(sum(d.minutes), 0) as minutes, count(*) filter (where d.active)::integer as days,
             private.titan_crew_resting(gm.user_id) as resting
      from public.guild_members gm
      left join public.profiles p on p.id = gm.user_id
      left join lateral private.titan_day_totals(gm.user_id, v_monday, v_monday + 7, v_from - interval '1 day') d on true
      where gm.guild_id = v_guild.id
      group by gm.user_id, gm.role, p.username
    ) w) x;
  return jsonb_build_object('guild_id', v_guild.id, 'week_start', v_from, 'target', v_guild.weekly_effort_target,
    'minutes', round(v_total), 'members', v_members);
end;
$function$;

create or replace function public.titan_buddy_v1()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_b private.titan_buddies%rowtype;
  v_partner uuid;
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_mine integer := 0;
  v_theirs integer := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_b from private.titan_buddies b where (b.inviter_id = v_uid or b.invitee_id = v_uid) and b.status in ('pending', 'active') limit 1;
  if found and not private.titan_buddy_live(v_b.id) then
    -- The relationship has lapsed (period over, friendship gone, a block, a suspension): it ends here; a completed period is frozen.
    perform private.titan_buddy_close(v_b.id);
    v_b := null;
  end if;
  if v_b.id is null then
    return jsonb_build_object('status', 'none', 'last', private.titan_buddy_last(v_uid), 'friends', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Ami')) order by p.username)
        from public.friendships f join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
       where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and coalesce(f.status, 'accepted') = 'accepted' and not coalesce(p.is_suspended, false)
         and private.titan_are_friends(v_uid, p.id)
         and not exists (select 1 from private.titan_buddies x where x.status in ('pending', 'active') and p.id in (x.inviter_id, x.invitee_id))), '[]'::jsonb));
  end if;
  v_partner := case when v_b.inviter_id = v_uid then v_b.invitee_id else v_b.inviter_id end;
  if v_b.status = 'pending' then
    return jsonb_build_object('status', 'pending', 'id', v_b.id, 'role', case when v_b.inviter_id = v_uid then 'inviter' else 'invitee' end,
      'partner', jsonb_build_object('id', v_partner, 'name', coalesce((select p.username from public.profiles p where p.id = v_partner), 'Ami')));
  end if;
  v_mine := private.titan_buddy_days(v_uid, v_b.starts_on, v_b.ends_on, v_b.accepted_at);
  -- Resting: neither their days nor a total that would give them. Both are back with them.
  v_theirs := case when not private.titan_crew_resting(v_partner) then private.titan_buddy_days(v_partner, v_b.starts_on, v_b.ends_on, v_b.accepted_at) end;
  return jsonb_build_object('status', 'active', 'id', v_b.id, 'role', case when v_b.inviter_id = v_uid then 'inviter' else 'invitee' end,
    'partner', jsonb_build_object('id', v_partner, 'name', coalesce((select p.username from public.profiles p where p.id = v_partner), 'Ami')),
    'startsOn', v_b.starts_on, 'endsOn', v_b.ends_on, 'daysLeft', greatest(0, v_b.ends_on - v_today + 1), 'target', v_b.target_days,
    'myDays', v_mine, 'partnerDays', v_theirs, 'together', v_mine + coalesce(v_theirs, 0),
    'nudgedToday', exists (select 1 from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_uid and n.day = v_today),
    'nudgesReceived', (select count(*) from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_partner));
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 11. The account export keeps every previous section and adds the community of N8.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_crew_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_crew_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_crew_v1(p_uid) || jsonb_build_object('community', jsonb_build_object(
    'works', coalesce((select jsonb_agg(jsonb_build_object('work', w.work, 'region', w.region, 'started_on', w.starts_on, 'finished_at', w.finished_at, 'from_day', k.from_day, 'left_day', k.left_day,
        'pause_weeks', k.pause_weeks, 'paused_until', k.paused_until, 'stones', k.stones, 'role', k.role, 'inscription', case when w.inscribed_by = p_uid then w.inscription end) order by w.created_at)
      from private.titan_crew_workers k join private.atlas_works w on w.id = k.work_id where k.user_id = p_uid), '[]'::jsonb),
    'crewInvites', coalesce((select jsonb_agg(jsonb_build_object('crew', g.name, 'sent_by_me', i.invited_by = p_uid, 'created_at', i.created_at)) from private.titan_crew_invites i join public.guilds g on g.id = i.crew_id
      where p_uid in (i.user_id, i.invited_by)), '[]'::jsonb),
    'outings', coalesce((select jsonb_agg(to_jsonb(o) - 'host_id' - 'hidden' order by o.created_at) from private.titan_outings o where o.host_id = p_uid), '[]'::jsonb),
    'outingAnswers', coalesce((select jsonb_agg(jsonb_build_object('area', o.area, 'starts_at', o.starts_at, 'status', g.status, 'session', g.log_id, 'answered_at', g.answered_at) order by o.starts_at)
      from private.titan_outing_guests g join private.titan_outings o on o.id = g.outing_id where g.user_id = p_uid and o.host_id <> p_uid), '[]'::jsonb),
    'proposals', coalesce((select jsonb_agg(jsonb_build_object('sent_by_me', x.from_id = p_uid, 'sport', x.sport, 'day', x.day, 'minutes', x.minutes, 'status', x.status, 'created_at', x.created_at) order by x.created_at)
      from private.titan_session_proposals x where p_uid in (x.from_id, x.to_id)), '[]'::jsonb),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('text', r.body, 'created_at', r.created_at) order by r.created_at) from private.titan_moment_replies r where r.author_id = p_uid), '[]'::jsonb),
    'challengeResults', coalesce((select jsonb_agg(to_jsonb(r) - 'user_id' order by r.done_at) from private.titan_common_results r where r.user_id = p_uid), '[]'::jsonb),
    'sportProfile', (select to_jsonb(s) - 'user_id' from private.titan_sport_profiles s where s.user_id = p_uid),
    'notices', coalesce((select jsonb_agg(jsonb_build_object('kind', n.kind, 'created_at', n.created_at, 'sent_at', n.sent_at) order by n.created_at) from private.titan_notices n where n.user_id = p_uid), '[]'::jsonb),
    'noticePreferences', (select to_jsonb(n) - 'user_id' from private.titan_notice_prefs n where n.user_id = p_uid),
    'phones', coalesce((select jsonb_agg(jsonb_build_object('platform', d.platform, 'lang', d.lang, 'created_at', d.created_at, 'seen_at', d.seen_at) order by d.created_at) from private.titan_push_devices d where d.user_id = p_uid), '[]'::jsonb)));
$$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 12. Rights. A signed-in person calls the public functions; the sender alone calls the last two; the inner ones are closed to everybody.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and (p.proname like 'titan\_crew\_%' or p.proname like 'titan\_outing%' or p.proname like 'titan\_defi%'
      or p.proname like 'titan\_notice%' or p.proname like 'titan\_cordee\_relay\_%' or p.proname like 'titan\_export\_extras%' or p.proname in ('titan_blocked_between', 'titan_moment_open', 'titan_replies_view')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
revoke all on function public.titan_crew_v1(), public.titan_crew_act_v1(text, jsonb), public.titan_outings_v1(), public.titan_outing_save_v1(jsonb), public.titan_outing_act_v1(uuid, text, uuid),
  public.titan_proposals_v1(), public.titan_proposal_v1(text, jsonb), public.titan_reply_v1(uuid, text, uuid), public.titan_feed_v1(timestamptz), public.titan_defis_v1(), public.titan_waiting_v1(), public.titan_defi_create_v1(jsonb),
  public.titan_defi_result_v1(uuid, jsonb), public.titan_sport_profile_v1(uuid), public.titan_sport_profile_save_v1(jsonb), public.titan_regularity_v1(), public.titan_cairn_word_v1(text, text, text),
  public.titan_friend_cairns_v1(text), public.titan_club_refuge_v1(uuid), public.titan_device_v1(text, text, text), public.titan_notice_prefs_v1(jsonb), public.titan_notices_due_v1(integer),
  public.titan_notices_sent_v1(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.titan_crew_v1(), public.titan_crew_act_v1(text, jsonb), public.titan_outings_v1(), public.titan_outing_save_v1(jsonb), public.titan_outing_act_v1(uuid, text, uuid),
  public.titan_proposals_v1(), public.titan_proposal_v1(text, jsonb), public.titan_reply_v1(uuid, text, uuid), public.titan_feed_v1(timestamptz), public.titan_defis_v1(), public.titan_waiting_v1(), public.titan_defi_create_v1(jsonb),
  public.titan_defi_result_v1(uuid, jsonb), public.titan_sport_profile_v1(uuid), public.titan_sport_profile_save_v1(jsonb), public.titan_regularity_v1(), public.titan_cairn_word_v1(text, text, text),
  public.titan_friend_cairns_v1(text), public.titan_club_refuge_v1(uuid), public.titan_device_v1(text, text, text), public.titan_notice_prefs_v1(jsonb) to authenticated;
grant execute on function public.titan_notices_due_v1(integer), public.titan_notices_sent_v1(uuid[], text[]) to service_role;
revoke all on function public.titan_content_report_v1(text, uuid, uuid, text, text), public.titan_content_report_resolve_v1(uuid, text, text), public.titan_cordee_relay_v1(uuid, text) from public, anon;
grant execute on function public.titan_content_report_v1(text, uuid, uuid, text, text), public.titan_content_report_resolve_v1(uuid, text, text), public.titan_cordee_relay_v1(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- 13. Applied again after its rollback: what moved while nothing was watching is put in order, as the triggers of section 3 do it. The first time,
--     these tables are empty and nothing happens.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
do $$
declare w record;
begin
  -- No longer relations, or a block: what one had asked the other goes.
  perform private.titan_crew_apart(x.a, x.b) from (
    select o.host_id as a, g.user_id as b from private.titan_outing_guests g join private.titan_outings o on o.id = g.outing_id where g.user_id <> o.host_id
    union select i.invited_by, i.user_id from private.titan_crew_invites i
    union select p.from_id, p.to_id from private.titan_session_proposals p where p.status = 'pending') x
   where not private.titan_are_friends(x.a, x.b);
  delete from private.titan_crew_invites i using public.guild_members m where m.user_id = i.user_id;
  delete from private.titan_crew_invites i where private.titan_crew_of(i.invited_by) is distinct from i.crew_id;
  -- Someone left the group, or joined it. The stones of someone who left stay as they were last counted.
  for w in select * from private.atlas_works where finished_at is null and closed_at is null for update loop
    if not exists (select 1 from public.guild_members m where m.guild_id = w.crew_id) then delete from private.atlas_works where id = w.id; continue; end if;
    update private.titan_crew_workers k set left_day = greatest(k.from_day, private.titan_user_today(k.user_id)), paused_until = null
     where k.work_id = w.id and k.left_day is null and not exists (select 1 from public.guild_members m where m.guild_id = w.crew_id and m.user_id = k.user_id);
    insert into private.titan_crew_workers (work_id, user_id, from_day, weeks)
      select w.id, m.user_id, d.day, least(8, greatest(1, ceil((w.ends_on - d.day) / 7.0)::integer))
        from public.guild_members m cross join lateral (select private.titan_user_today(m.user_id) as day) d where m.guild_id = w.crew_id
      on conflict (work_id, user_id) where left_day is null do nothing;
    update private.atlas_works set goal = private.titan_crew_goal(w.id) where id = w.id;
  end loop;
  -- The rollback had put each inscription on the line of the person who wrote it, erased with their account.
  if exists (select 1 from pg_attribute where attrelid = 'private.titan_crew_workers'::regclass and attname = 'inscription' and not attisdropped) then
    execute 'update private.atlas_works k set inscription = x.inscription, inscribed_by = x.user_id from private.titan_crew_workers x where x.work_id = k.id and x.inscription is not null and k.inscription is null';
    alter table private.titan_crew_workers drop column inscription;
  end if;
  -- A report answered by « hide » in between.
  update private.titan_moment_replies r set hidden = true from private.titan_content_reports q where q.kind = 'reply' and q.status = 'hidden' and q.target_id = r.id and not r.hidden;
  update private.titan_outings o set hidden = true from private.titan_content_reports q where q.kind = 'outing' and q.status = 'hidden' and q.target_id = o.id and not o.hidden;
  update private.atlas_works k set inscription = null, inscribed_by = null from private.titan_content_reports q
   where q.kind = 'work' and q.status = 'hidden' and q.target_id = k.id and q.snapshot = k.inscription;
end $$;

notify pgrst, 'reload schema';
