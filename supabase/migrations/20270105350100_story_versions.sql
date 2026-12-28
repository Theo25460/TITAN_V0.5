-- F19, the same bridge, two stories. PREPARED, NOT APPLIED: owner's approval required.
--
-- Once a choice of the Atlas is made, never before, a person visits the version of the people of their group who agreed to show theirs, and leaves one
-- word taken from a list.
--   1. private.titan_story_shares: « I show my choices to this group ». No line at the start; one gesture writes it, one gesture deletes it.
--   2. private.titan_story_words: one word per visitor, per person visited and per choice, out of six. It hangs on the line above: no agreement, no word.
--   3. The choices themselves are not copied: they are read in private.atlas_state when somebody visits, so a bridge built again is seen as it is.
--   4. titan_story_versions_v1(): for each choice the CALLER has made, and for these only, the versions one may visit and the words left at one's own.
--      Before the choice the answer is the one of a group where nobody agreed. It never says who has not chosen, not agreed or never came.
--   5. Leaving the group, blocking somebody or erasing an account takes everything back, by the tables themselves.
-- Not a vote and not a score: no count, no date, no order but the names. No XP, no Élan, no credit, no notice.
-- Rules in place, reused: people of the same group of two to ten (N8), blocks, suspended accounts, the published rules of a region (N5).
-- Everything answers FEATURE_DISABLED while « screens.deux_histoires », « screens.atlas » or « screens.cordee_commune » is closed; taking back always works.
-- The applications work with and without this file. No existing row is read or changed by the file itself. The functions of the Atlas are not touched.
-- Needs 20270105010100 (the Atlas), 20270105210100 (groups) and 20270105280100 (export chain).
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-41.sql. The agreements and the words are kept there.

create table if not exists private.titan_story_shares (
  user_id uuid primary key references auth.users(id) on delete cascade,
  crew_id uuid not null references public.guilds(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists titan_story_shares_crew_idx on private.titan_story_shares (crew_id);

create table if not exists private.titan_story_words (
  host_id uuid not null references private.titan_story_shares(user_id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  region text not null check (region ~ '^[a-z]{2,24}$'),
  fork text not null check (fork ~ '^(ouvrage|scene)\.[a-z]{2,24}$'),
  -- The version the word was left at: a bridge built again another way does not keep it.
  choice text not null check (choice ~ '^[a-z]{2,24}$'),
  word text not null check (word in ('bien_ici', 'belle_vue', 'belle_histoire', 'pas_pense', 'merci', 'bonne_route')),
  created_at timestamptz not null default now(),
  primary key (host_id, region, fork, author_id),
  check (host_id <> author_id)
);
create index if not exists titan_story_words_author_idx on private.titan_story_words (author_id);
create index if not exists titan_story_words_created_idx on private.titan_story_words (created_at);

alter table private.titan_story_shares enable row level security;
alter table private.titan_story_words enable row level security;
revoke all on private.titan_story_shares, private.titan_story_words from public, anon, authenticated, service_role;

insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('story_words', 'private.titan_story_words', 'created_at', interval '120 days', null, 'mots laissés chez quelqu''un de sa Cordée, dans l''histoire de l''Atlas : un mot d''une liste fermée')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep, extra_where = excluded.extra_where, purpose = excluded.purpose;

-- Who leaves the group takes back their agreement (and the words left at theirs, which hang on it) and the words they left. A block takes the words
-- between two people. Both hold whatever the flags say.
create or replace function private.titan_story_group_left()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  delete from private.titan_story_shares s where s.user_id = old.user_id and s.crew_id = old.guild_id;
  delete from private.titan_story_words w where w.author_id = old.user_id;
  return null;
end;
$function$;
drop trigger if exists titan_story_group_left on public.guild_members;
create trigger titan_story_group_left after delete on public.guild_members for each row execute function private.titan_story_group_left();
create or replace function private.titan_story_blocked()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  delete from private.titan_story_words w where (w.host_id, w.author_id) in ((new.blocker_id, new.blocked_id), (new.blocked_id, new.blocker_id));
  return null;
end;
$function$;
drop trigger if exists titan_story_blocked on public.titan_user_blocks;
create trigger titan_story_blocked after insert on public.titan_user_blocks for each row execute function private.titan_story_blocked();

-- The three doors: this flag, the Atlas, the groups.
create or replace function private.titan_story_open()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.titan_flag_on('screens.deux_histoires') and private.titan_flag_on('screens.atlas') and private.titan_flag_on('screens.cordee_commune');
$$;
create or replace function private.titan_story_uid(p_write boolean default true)
returns uuid language plpgsql stable security definer set search_path = '' as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_story_open() then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_write and exists (select 1 from public.profiles p where p.id = u and coalesce(p.is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  return u;
end;
$function$;

-- The group of two to ten. A larger, older team shows nothing.
create or replace function private.titan_story_crew(p_user uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select g.id from (select private.titan_crew_of(p_user) as id) g where g.id is not null and (select count(*) from public.guild_members m where m.guild_id = g.id) <= 10;
$$;
-- May one read the other, today: same group, no block, nobody suspended.
create or replace function private.titan_story_met(p_viewer uuid, p_other uuid, p_crew uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_other <> p_viewer and private.titan_crew_of(p_other) = p_crew and not private.titan_blocked_between(p_viewer, p_other)
    and exists (select 1 from public.profiles p where p.id = p_other and not coalesce(p.is_suspended, false));
$$;

-- The choices worth a visit, read in the published rules of a region: a work with several manners, a scene whose answers are paid for. Same rule as
-- bifurcations() in js/core/deux-histoires.js.
create or replace function private.titan_story_forks(p_pack jsonb)
returns setof text language sql immutable set search_path = '' as $$
  select 'ouvrage.' || o.key from jsonb_each(p_pack -> 'ouvrages') o where o.value ? 'choix'
  union all
  select 'scene.' || s.key from jsonb_each(p_pack -> 'scenes') s where (select count(*) from jsonb_each(s.value -> 'reponses') r where r.value ? 'cout') > 1;
$$;
-- What somebody really chose, in the reading they are in; null otherwise. A bridge kept from the previous adventure is not a choice.
create or replace function private.titan_story_choice(p_pack jsonb, p_state jsonb, p_fork text)
returns text language sql immutable set search_path = '' as $$
  select f.v from (select p_state #>> array['regions', private.titan_atlas_key(p_pack, p_state), 'faits', p_fork] as v) f
   where p_pack #> case split_part(p_fork, '.', 1) when 'ouvrage' then array['ouvrages', split_part(p_fork, '.', 2), 'choix'] else array['scenes', split_part(p_fork, '.', 2), 'reponses'] end ? f.v;
$$;

create or replace function private.titan_story_view(u uuid, p_region text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select private.titan_story_crew(u) as crew),
  pack as (select k.region, k.pack from private.atlas_packs k where k.region = split_part(p_region, '#', 1) order by k.version desc limit 1),
  -- The caller's own choices come first: a fork that is not here is not looked at for anybody.
  mine as materialized (select f.fork, private.titan_story_choice(k.pack, s.state, f.fork) as choice from pack k join private.atlas_state s on s.user_id = u cross join lateral private.titan_story_forks(k.pack) f(fork)),
  hosts as materialized (select h.user_id, private.titan_crew_person(u, h.user_id) as who, s.state from me join private.titan_story_shares h on h.crew_id = me.crew join private.atlas_state s on s.user_id = h.user_id
    where private.titan_story_met(u, h.user_id, me.crew) and exists (select 1 from mine where mine.choice is not null)),
  told as (select m.fork,
      (select coalesce(jsonb_agg(jsonb_build_object('who', v.who, 'choice', v.choice, 'word', v.word) order by lower(v.who ->> 'name'), v.user_id), '[]'::jsonb) from (
          select h.user_id, h.who, c.choice, w.word from hosts h cross join pack k cross join lateral (select private.titan_story_choice(k.pack, h.state, m.fork) as choice) c
            left join private.titan_story_words w on w.host_id = h.user_id and w.author_id = u and w.region = k.region and w.fork = m.fork and w.choice = c.choice
           where c.choice is not null) v) as visits,
      (select coalesce(jsonb_agg(jsonb_build_object('who', v.who, 'word', v.word) order by lower(v.who ->> 'name'), v.author_id), '[]'::jsonb) from (
          select w.author_id, w.word, private.titan_crew_person(u, w.author_id) as who from me cross join pack k join private.titan_story_words w on w.host_id = u and w.region = k.region and w.fork = m.fork and w.choice = m.choice
           where private.titan_story_met(u, w.author_id, me.crew)) v) as words
    from mine m where m.choice is not null)
  select jsonb_build_object('crew', me.crew is not null, 'shows', exists (select 1 from private.titan_story_shares s where s.user_id = u and s.crew_id = me.crew),
      'forks', (select coalesce(jsonb_object_agg(t.fork, jsonb_build_object('visits', t.visits, 'words', t.words)), '{}'::jsonb) from told t where t.visits <> '[]' or t.words <> '[]'))
    from me;
$$;

create or replace function public.titan_story_versions_v1(p_region text)
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
begin return private.titan_story_view(private.titan_story_uid(false), p_region); end;
$function$;

-- To agree, or to take it back. Taking back never waits: neither a closed flag, nor a limit, nor a suspended account stands in the way.
create or replace function public.titan_story_show_v1(p_on boolean, p_region text)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := auth.uid(); v_crew uuid;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_on is not true then
    delete from private.titan_story_shares s where s.user_id = u;
    return case when private.titan_story_open() then private.titan_story_view(u, p_region) else '{"crew": false, "shows": false, "forks": {}}'::jsonb end;
  end if;
  u := private.titan_story_uid();
  perform private.titan_rate_limit(u, 'story_show', 30);
  v_crew := private.titan_story_crew(u);
  -- The person stays in the group until this is written: a departure waits, then takes it back.
  perform 1 from public.guild_members m where m.user_id = u and m.guild_id = v_crew for share;
  if not found then raise exception 'STORY_ALONE' using errcode = '22023'; end if;
  delete from private.titan_story_shares s where s.user_id = u and s.crew_id <> v_crew;
  insert into private.titan_story_shares (user_id, crew_id) values (u, v_crew) on conflict (user_id) do nothing;
  return private.titan_story_view(u, p_region);
end;
$function$;

-- One word at somebody's version; without a word, the one left there is taken back.
create or replace function public.titan_story_word_v1(p_region text, p_fork text, p_host uuid, p_word text)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := auth.uid(); v_region text := split_part(p_region, '#', 1); v_pack jsonb; v_crew uuid; v_mine text; v_theirs text;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if coalesce(p_word, '') = '' then
    delete from private.titan_story_words w where w.author_id = u and w.host_id = p_host and w.region = v_region and w.fork = p_fork;
    return case when private.titan_story_open() then private.titan_story_view(u, p_region) else '{"crew": false, "shows": false, "forks": {}}'::jsonb end;
  end if;
  u := private.titan_story_uid();
  perform private.titan_rate_limit(u, 'story_word', 60);
  v_crew := private.titan_story_crew(u);
  perform 1 from public.guild_members m where m.guild_id = v_crew and m.user_id in (u, p_host) for share;
  select k.pack into v_pack from private.atlas_packs k where k.region = v_region order by k.version desc limit 1;
  if exists (select 1 from private.titan_story_forks(v_pack) f where f = p_fork) then
    select private.titan_story_choice(v_pack, s.state, p_fork) into v_mine from private.atlas_state s where s.user_id = u;
    select private.titan_story_choice(v_pack, s.state, p_fork) into v_theirs from private.atlas_state s join private.titan_story_shares h on h.user_id = s.user_id and h.crew_id = v_crew where s.user_id = p_host;
  end if;
  -- One refusal for every reason: it never says that somebody blocks, left, took it back or has not chosen.
  if v_mine is null or v_theirs is null or not private.titan_story_met(u, p_host, v_crew) then raise exception 'STORY_GONE' using errcode = '22023'; end if;
  begin
    insert into private.titan_story_words (host_id, author_id, region, fork, choice, word) values (p_host, u, v_region, p_fork, v_theirs, p_word)
      on conflict (host_id, region, fork, author_id) do update set choice = excluded.choice, word = excluded.word, created_at = now();
  exception
    when check_violation then raise exception 'STORY_INVALID' using errcode = '22023';
    when foreign_key_violation then raise exception 'STORY_GONE' using errcode = '22023';
  end;
  return private.titan_story_view(u, p_region);
end;
$function$;

-- Applied again after its way back: what a departure or a block should have taken back meanwhile is taken back now. The first time, there is nothing.
delete from private.titan_story_shares s where private.titan_crew_of(s.user_id) is distinct from s.crew_id;
delete from private.titan_story_words w where private.titan_crew_of(w.author_id) is distinct from private.titan_crew_of(w.host_id) or private.titan_blocked_between(w.author_id, w.host_id);

-- The account export keeps every previous section and adds this one. The other person is not named: it is their data.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_story_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_story_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_story_v1(p_uid) || jsonb_build_object('storyVersions', jsonb_build_object(
    'shown_since', (select s.created_at from private.titan_story_shares s where s.user_id = p_uid),
    'words_left', coalesce((select jsonb_agg(jsonb_build_object('region', w.region, 'fork', w.fork, 'choice', w.choice, 'word', w.word, 'at', w.created_at) order by w.created_at) from private.titan_story_words w where w.author_id = p_uid), '[]'::jsonb),
    'words_received', coalesce((select jsonb_agg(jsonb_build_object('region', w.region, 'fork', w.fork, 'word', w.word, 'at', w.created_at) order by w.created_at) from private.titan_story_words w where w.host_id = p_uid), '[]'::jsonb)));
$$;

revoke all on function private.titan_story_group_left(), private.titan_story_blocked(), private.titan_story_open(), private.titan_story_uid(boolean), private.titan_story_crew(uuid), private.titan_story_met(uuid, uuid, uuid),
  private.titan_story_forks(jsonb), private.titan_story_choice(jsonb, jsonb, text), private.titan_story_view(uuid, text),
  private.titan_export_extras_before_story_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
revoke all on function public.titan_story_versions_v1(text), public.titan_story_show_v1(boolean, text), public.titan_story_word_v1(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.titan_story_versions_v1(text), public.titan_story_show_v1(boolean, text), public.titan_story_word_v1(text, text, uuid, text) to authenticated;

notify pgrst, 'reload schema';
