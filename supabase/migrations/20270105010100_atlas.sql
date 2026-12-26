-- Mission N5 (26 December 2026) — « L'Atlas des passeurs », region 1. NOT APPLIED: owner's approval required.
--
-- What it brings: the server side of the new adventure (PRODUCT EVOLUTION II, part 3). The client shows an action at once, the server decides.
--   * six private tables: atlas_packs (the published rules of a region), atlas_state (the state of a player), atlas_events (the journal, never
--     rewritten), atlas_elan (what each week of active days gave), atlas_works (the works of a rope team, empty until mission N8) and
--     atlas_marks (the free works a player leaves on the map). No client reads or writes them directly;
--   * public.titan_atlas_v1(date): the state, after counting the active days since the last visit; the date serves once, to a person who
--     opened the Atlas without an account first;
--   * public.titan_atlas_act_v1(action_id, action): one of the six verbes. The rules are those of js/core/atlas-moteur.js applied to the same
--     pack; tests/atlas-parite.test.mjs plays the same games on both sides. A trial is sent as the list of its moves and played again here;
--   * Élan: 6, 4, 2, 1 and 1 for the first five active days of a civil week, whatever the sport, the duration or the intensity. A session
--     added later counts for thirty days. Everything dated before the day the Atlas was opened gives 14 at most, imported later or not. An archived or flagged session takes back only what is not spent. TITAN+ changes nothing.
--
-- The new adventure is behind the server flag « screens.atlas », which is not created here: absent means closed, and both functions then answer
-- FEATURE_DISABLED. The applications work with and without this file: without it, the current adventure stays as it is.
-- No existing table, row, XP or credit is changed. Requires 20261226040100 (active days). Idempotent. The caller owns the transaction: never
-- BEGIN/COMMIT here.
--
-- Rollback: drop function public.titan_atlas_v1(date), public.titan_atlas_act_v1(uuid, jsonb); drop function private.titan_export_extras_v1(uuid);
-- alter function private.titan_export_extras_before_atlas_v1(uuid) rename to titan_export_extras_v1; drop function private.titan_atlas_view(uuid),
-- private.titan_atlas_rebuild(uuid), private.titan_atlas_sync(uuid), private.titan_atlas_open(uuid, date), private.titan_atlas_apply(jsonb, jsonb, jsonb),
-- private.titan_atlas_give(jsonb, jsonb, jsonb), private.titan_atlas_trial(jsonb, jsonb, text), private.titan_atlas_chapters(jsonb, jsonb),
-- private.titan_atlas_all(jsonb, jsonb, jsonb), private.titan_atlas_true(jsonb, jsonb, jsonb), private.titan_atlas_key(jsonb, jsonb), private.titan_atlas_new(jsonb),
-- private.titan_atlas_week(date), private.titan_atlas_week_elan(integer); drop table private.atlas_marks, private.atlas_works,
-- private.atlas_elan, private.atlas_events, private.atlas_state, private.atlas_packs; drop function private.titan_atlas_event_guard().

-- 1. The six tables.
create table if not exists private.atlas_packs (
  region text not null check (region ~ '^[a-z]{2,24}$'),
  version integer not null check (version > 0),
  pack jsonb not null check (jsonb_typeof(pack) = 'object'),
  published_at timestamptz not null default now(),
  primary key (region, version)
);
create table if not exists private.atlas_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  opened date not null,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists private.atlas_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  action_id uuid,
  kind text not null check (kind in ('start', 'act', 'elan')),
  action jsonb not null check (length(action::text) <= 4000),
  note jsonb,
  delta integer not null,
  region text,
  version integer,
  day date not null,
  at timestamptz not null default clock_timestamp(),
  unique (user_id, action_id),
  check ((kind = 'act') = (action_id is not null))
);
create index if not exists atlas_events_user_idx on private.atlas_events (user_id, id);
create table if not exists private.atlas_elan (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  days date[] not null default '{}',
  elan integer not null check (elan between 0 and 14),
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
create table if not exists private.atlas_works (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null,
  region text not null,
  work text not null,
  goal integer not null check (goal > 0),
  inscription text check (char_length(inscription) <= 80),
  created_at timestamptz not null default now(),
  ends_on date not null,
  finished_at timestamptz
);
create table if not exists private.atlas_marks (
  user_id uuid not null references auth.users (id) on delete cascade,
  region text not null,
  place text not null,
  kind text not null check (kind in ('cairn', 'banc', 'abri')),
  created_at timestamptz not null default now(),
  primary key (user_id, region, place)
);
alter table private.atlas_packs enable row level security;
alter table private.atlas_state enable row level security;
alter table private.atlas_events enable row level security;
alter table private.atlas_elan enable row level security;
alter table private.atlas_works enable row level security;
alter table private.atlas_marks enable row level security;
revoke all on private.atlas_packs, private.atlas_state, private.atlas_events, private.atlas_elan, private.atlas_works, private.atlas_marks
  from public, anon, authenticated, service_role;

-- The journal is written once. Only the deletion of the account removes its lines.
create or replace function private.titan_atlas_event_guard()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  raise exception 'ATLAS_JOURNAL_IS_FINAL' using errcode = '55000';
end;
$function$;
revoke all on function private.titan_atlas_event_guard() from public, anon, authenticated;
drop trigger if exists atlas_events_final on private.atlas_events;
create trigger atlas_events_final before update on private.atlas_events for each row execute function private.titan_atlas_event_guard();

-- 2. The conditions of a pack: every token true; a token that is a list is true when one of its own is; « ! » reverses; « aube:ouvrage.pont=pierre »
-- reads another region. The key of a region is its name, or « aube#2 » for a second reading, kept beside the first one.
create or replace function private.titan_atlas_key(p_pack jsonb, p_state jsonb)
returns text
language sql
immutable
set search_path = ''
as $function$ select case when split_part(p_state ->> 'region', '#', 1) = p_pack ->> 'id' then p_state ->> 'region' else p_pack ->> 'id' end; $function$;
create or replace function private.titan_atlas_true(p_pack jsonb, p_state jsonb, p_token jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_token text;
  v_key text;
  v_value text;
  v_kind text;
  v_name text;
  v_region text;
  v_facts jsonb;
  v_one jsonb;
begin
  if jsonb_typeof(p_token) = 'array' then
    for v_one in select t.value from jsonb_array_elements(p_token) t loop
      if private.titan_atlas_true(p_pack, p_state, v_one) then return true; end if;
    end loop;
    return false;
  end if;
  v_token := p_token #>> '{}';
  if left(v_token, 1) = '!' then return not private.titan_atlas_true(p_pack, p_state, to_jsonb(substr(v_token, 2))); end if;
  v_key := split_part(v_token, '=', 1);
  v_value := nullif(split_part(v_token, '=', 2), '');
  if position(':' in v_key) > 0 then
    v_region := split_part(v_key, ':', 1);
    v_key := substr(v_key, length(v_region) + 2);
  else
    v_region := private.titan_atlas_key(p_pack, p_state);
  end if;
  v_kind := split_part(v_key, '.', 1);
  v_name := split_part(v_key, '.', 2);
  v_facts := coalesce(p_state #> array['regions', v_region, 'faits'], '{}'::jsonb);
  if v_kind = 'balises' then
    return (select count(*) from jsonb_object_keys(v_facts) k where left(k, 7) = 'balise.') >= v_name::integer;
  elsif v_kind = 'savoir' then
    return coalesce((p_state #>> array['savoirs', v_name])::integer, 0) >= split_part(v_key, '.', 3)::integer;
  elsif v_kind = 'objet' then
    return (p_state -> 'objets') ? v_name;
  elsif v_kind = 'talisman' then
    return coalesce(p_state ->> 'talisman', '') = v_name;
  end if;
  return v_facts ? v_key and (v_value is null or v_facts ->> v_key = v_value);
end;
$function$;
create or replace function private.titan_atlas_all(p_pack jsonb, p_state jsonb, p_tokens jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare v_one jsonb;
begin
  if p_tokens is null or jsonb_typeof(p_tokens) <> 'array' then return true; end if;
  for v_one in select t.value from jsonb_array_elements(p_tokens) t loop
    if not private.titan_atlas_true(p_pack, p_state, v_one) then return false; end if;
  end loop;
  return true;
end;
$function$;
create or replace function private.titan_atlas_chapters(p_pack jsonb, p_state jsonb)
returns integer
language sql
immutable
set search_path = ''
as $function$
  select count(*)::integer from jsonb_array_elements(p_pack -> 'chapitres') c where private.titan_atlas_all(p_pack, p_state, c.value -> 'si');
$function$;

-- 3. A new player, and what a player receives.
create or replace function private.titan_atlas_new(p_pack jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $function$
  select jsonb_build_object(
    'v', 1, 'elan', 0, 'region', p_pack ->> 'id',
    'perso', jsonb_build_object('cape', p_pack ->> 'capeDepart', 'aide', 'aucune', 'nom', ''),
    'savoirs', '{"reperage":0,"traversee":0,"ouvrage":0,"parole":0}'::jsonb,
    'objets', p_pack -> 'objetsDepart', 'outil', null, 'talisman', null, 'compagnon', null,
    'regions', jsonb_build_object(p_pack ->> 'id', jsonb_build_object('version', p_pack -> 'version', 'lieu', p_pack ->> 'depart', 'chapitres', 0,
      'faits', jsonb_build_object('vu.' || (p_pack ->> 'depart'), 1))));
$function$;
create or replace function private.titan_atlas_give(p_pack jsonb, p_state jsonb, p_list jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v jsonb := p_state;
  v_id text;
  v_kind text;
begin
  if p_list is null or jsonb_typeof(p_list) <> 'array' then return v; end if;
  for v_id in select t.value from jsonb_array_elements_text(p_list) with ordinality t(value, n) order by t.n loop
    if (v -> 'objets') ? v_id then continue; end if;
    v := jsonb_set(v, '{objets}', (v -> 'objets') || to_jsonb(v_id));
    v_kind := p_pack #>> array['objets', v_id, 'genre'];
    if v_kind <> 'trouvaille' and v ->> v_kind is null then v := jsonb_set(v, array[v_kind], to_jsonb(v_id)); end if;
  end loop;
  return v;
end;
$function$;

-- 4. A trial, played again move by move. The victory must come with the last move. To be recognised also takes some steps (« appui »). Same rules as epreuveTour() in the shared module.
create or replace function private.titan_atlas_trial(p_trial jsonb, p_moves jsonb, p_tool text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_turns integer := (p_trial ->> 'tours')::integer;
  v_steps integer := 0;
  v_trust integer := 0;
  v_breath integer := (p_trial ->> 'depart')::integer;
  v_full integer := (p_trial ->> 'souffle')::integer;
  v_left integer := case when p_tool is null then 0 else 1 end;
  v_length integer := jsonb_array_length(p_trial -> 'suite');
  v_turn integer := 0;
  v_end text;
  v_move text;
  v_gesture text;
begin
  if jsonb_typeof(p_moves) is distinct from 'array' then raise exception 'ATLAS_EPREUVE' using errcode = '22023'; end if;
  if jsonb_array_length(p_moves) not between 1 and v_turns then raise exception 'ATLAS_EPREUVE' using errcode = '22023'; end if;
  for v_move in select t.value from jsonb_array_elements_text(p_moves) with ordinality t(value, n) order by t.n loop
    if v_end is not null then raise exception 'ATLAS_EPREUVE' using errcode = '22023'; end if;
    v_gesture := p_trial -> 'suite' ->> (v_turn % v_length);
    v_turn := v_turn + 1;
    if v_move = 'avancer' and v_breath >= 2 then
      v_breath := v_breath - 2;
      v_steps := v_steps + case v_gesture when 'calme' then 3 when 'regard' then 0 else 1 end;
      if v_gesture = 'regard' then v_trust := greatest(0, v_trust - 1); end if;
      if v_gesture = 'ronces' then v_breath := greatest(0, v_breath - 1); end if;
    elsif v_move = 'tenir' and v_breath >= 1 then
      v_breath := v_breath - 1;
      if v_gesture = 'regard' then v_trust := v_trust + 1; end if;
      if v_gesture = 'rafale' then v_steps := v_steps + 1; end if;
    elsif v_move = 'souffler' then
      v_breath := least(v_full, v_breath + 3);
      if v_gesture = 'rafale' then v_steps := greatest(0, v_steps - 2); end if;
      if v_gesture = 'regard' then v_breath := greatest(0, v_breath - 1); end if;
    elsif v_move = 'outil' and v_left > 0 then
      v_left := 0;
      if p_tool = 'corde' then v_steps := v_steps + 3; end if;
      if p_tool = 'gourde' then v_breath := v_full; end if;
      if p_tool = 'cloche' then v_trust := v_trust + 1; end if;
    else
      raise exception 'ATLAS_EPREUVE' using errcode = '22023';
    end if;
    v_end := case when v_steps >= (p_trial ->> 'pas')::integer then 'franchi' when v_trust >= (p_trial ->> 'confiance')::integer and v_steps >= (p_trial ->> 'appui')::integer then 'reconnu' end;
  end loop;
  if v_end is null then raise exception 'ATLAS_EPREUVE' using errcode = '22023'; end if;
  return v_end;
end;
$function$;

-- 5. One action, one of the six verbs. Pure: gives back the new state, its cost and what the chronicle keeps. Mirror of agir().
create or replace function private.titan_atlas_apply(p_pack jsonb, p_state jsonb, p_action jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $function$
declare
  s jsonb := p_state;
  v_region text := private.titan_atlas_key(p_pack, p_state);
  v_verb text := p_action ->> 'v';
  v_here text;
  v_place jsonb;
  f jsonb;
  v_cost integer := 0;
  v_note jsonb;
  v_to text;
  v_id text;
  v_key text;
  v_choice text;
  v_path jsonb;
  v_item jsonb;
  v_answer jsonb;
  v_give jsonb[] := '{}';
  v_list jsonb;
  v_field text;
  v_value text;
  v_built boolean;
  v_done integer;
  v_free integer;
begin
  if jsonb_typeof(p_action) is distinct from 'object' or v_verb is null
     or v_verb not in ('voyager', 'allumer', 'construire', 'parler', 'tenter', 'equiper') or s #> array['regions', v_region] is null then
    raise exception 'ATLAS_INCONNU' using errcode = '22023';
  end if;
  v_here := s #>> array['regions', v_region, 'lieu'];
  v_place := p_pack #> array['lieux', v_here];
  f := s #> array['regions', v_region, 'faits'];

  if v_verb = 'voyager' then
    if p_action ? 'vers' then
      v_to := p_action ->> 'vers';
      if v_to is null or not (p_pack -> 'lieux') ? v_to or v_to = v_here then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      if not private.titan_atlas_true(p_pack, s, '"savoir.traversee.1"') or not f ? ('balise.' || v_to) then raise exception 'ATLAS_FERME' using errcode = '22023'; end if;
    else
      v_id := p_action ->> 'chemin';
      if v_id is null then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      v_path := p_pack #> array['chemins', v_id];
      if v_path is null and f ->> 'raccourci' = v_id then
        v_path := jsonb_build_object('a', split_part(v_id, '~', 1), 'b', split_part(v_id, '~', 2), 'cout', 0);
      end if;
      if v_path is null or v_here not in (v_path ->> 'a', v_path ->> 'b') then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      if not private.titan_atlas_all(p_pack, s, v_path -> 'si') then raise exception 'ATLAS_FERME' using errcode = '22023'; end if;
      v_cost := case when f ? ('chemin.' || v_id) then 0 else (v_path ->> 'cout')::integer end;
      f := f || jsonb_build_object('chemin.' || v_id, 1);
      v_to := case when v_path ->> 'a' = v_here then v_path ->> 'b' else v_path ->> 'a' end;
    end if;
    if not f ? ('vu.' || v_to) then v_note := jsonb_build_object('t', 'vu', 'lieu', v_to); end if;
    f := f || jsonb_build_object('vu.' || v_to, 1);
    s := jsonb_set(s, array['regions', v_region, 'lieu'], to_jsonb(v_to));

  elsif v_verb = 'allumer' then
    if v_place -> 'balise' is null then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
    if f ? ('balise.' || v_here) then raise exception 'ATLAS_DEJA' using errcode = '22023'; end if;
    if not private.titan_atlas_all(p_pack, s, v_place -> 'balise') then raise exception 'ATLAS_FERME' using errcode = '22023'; end if;
    v_cost := (p_pack #>> '{couts,balise}')::integer;
    f := f || jsonb_build_object('balise.' || v_here, 1);
    v_note := jsonb_build_object('t', 'balise', 'lieu', v_here);

  elsif v_verb = 'construire' and p_action ? 'raccourci' then
    v_to := p_action ->> 'raccourci';
    if v_to is null or not (p_pack -> 'lieux') ? v_to or v_to = v_here then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
    if f ? 'raccourci' then raise exception 'ATLAS_DEJA' using errcode = '22023'; end if;
    if not private.titan_atlas_true(p_pack, s, '"savoir.traversee.2"') or not f ? ('vu.' || v_to)
       or (p_pack -> 'chemins') ? (v_to || '~' || v_here) or (p_pack -> 'chemins') ? (v_here || '~' || v_to) then
      raise exception 'ATLAS_FERME' using errcode = '22023';
    end if;
    v_cost := (p_pack #>> '{couts,raccourci}')::integer;
    v_id := case when v_here collate "C" < v_to collate "C" then v_here || '~' || v_to else v_to || '~' || v_here end;
    f := f || jsonb_build_object('raccourci', v_id, 'chemin.' || v_id, 1);
    v_note := jsonb_build_object('t', 'raccourci', 'id', v_id);

  elsif v_verb = 'construire' and p_action ? 'libre' then
    v_id := p_action ->> 'libre';
    if v_id is null or not (p_pack -> 'libres') ? v_id then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
    if f ? ('libre.' || v_here) then raise exception 'ATLAS_DEJA' using errcode = '22023'; end if;
    if not private.titan_atlas_true(p_pack, s, '"savoir.ouvrage.3"') then raise exception 'ATLAS_FERME' using errcode = '22023'; end if;
    v_cost := (p_pack #>> '{couts,libre}')::integer;
    f := f || jsonb_build_object('libre.' || v_here, v_id);
    v_note := jsonb_build_object('t', 'libre', 'id', v_id, 'lieu', v_here);

  elsif v_verb = 'construire' and p_action ? 'serment' then
    v_key := 'serment.' || v_here;
    v_value := p_action ->> 'serment';
    if v_value = '' then
      if not f ? v_key then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      f := f - v_key;
    else
      if jsonb_typeof(p_action -> 'serment') <> 'string' or v_value !~ '^[A-Za-z0-9_-]{1,64}$' then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      if f ? v_key then raise exception 'ATLAS_DEJA' using errcode = '22023'; end if;
      f := f || jsonb_build_object(v_key, v_value);
      v_note := jsonb_build_object('t', 'serment', 'lieu', v_here);
    end if;

  elsif v_verb = 'construire' then
    v_id := p_action ->> 'ouvrage';
    v_item := case when v_id is not null then p_pack #> array['ouvrages', v_id] end;
    if v_item is null or v_item ->> 'lieu' <> v_here then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
    v_key := 'ouvrage.' || v_id;
    v_built := f ? v_key;
    v_choice := p_action ->> 'choix';
    if v_built and (v_item -> 'choix' is null or f ? 'refait' or f ->> v_key is not distinct from v_choice
                    or not private.titan_atlas_true(p_pack, s, '"savoir.ouvrage.2"')) then
      raise exception 'ATLAS_DEJA' using errcode = '22023';
    end if;
    if not private.titan_atlas_all(p_pack, s, v_item -> 'si') then raise exception 'ATLAS_FERME' using errcode = '22023'; end if;
    if v_item -> 'choix' is not null then
      if v_choice is null or not (v_item -> 'choix') ? v_choice or not private.titan_atlas_all(p_pack, s, v_item #> array['choix', v_choice, 'si']) then
        raise exception 'ATLAS_CHOIX' using errcode = '22023';
      end if;
      v_give := v_give || (v_item #> array['choix', v_choice, 'donne']);
    elsif p_action ? 'choix' then
      raise exception 'ATLAS_CHOIX' using errcode = '22023';
    end if;
    v_cost := case when v_built then (p_pack #>> '{couts,refaire}')::integer else (v_item ->> 'cout')::integer end;
    if v_built then f := f || jsonb_build_object('refait', v_id); end if;
    f := f || jsonb_build_object(v_key, case when v_item -> 'choix' is null then to_jsonb(1) else to_jsonb(v_choice) end);
    v_give := v_give || (v_item -> 'donne');
    v_note := jsonb_strip_nulls(jsonb_build_object('t', 'ouvrage', 'id', v_id, 'choix', case when v_item -> 'choix' is not null then v_choice end));

  elsif v_verb = 'parler' then
    v_id := p_action ->> 'scene';
    v_item := case when v_id is not null then p_pack #> array['scenes', v_id] end;
    if v_item is null or v_item ->> 'lieu' <> v_here then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
    if f ? ('scene.' || v_id) then raise exception 'ATLAS_DEJA' using errcode = '22023'; end if;
    if not private.titan_atlas_all(p_pack, s, v_item -> 'si') then raise exception 'ATLAS_FERME' using errcode = '22023'; end if;
    v_choice := p_action ->> 'choix';
    v_answer := case when v_choice is not null then v_item #> array['reponses', v_choice] end;
    if v_answer is null or v_answer ? 'construire' or v_answer ? 'attendre' or not private.titan_atlas_all(p_pack, s, v_answer -> 'si') then
      raise exception 'ATLAS_CHOIX' using errcode = '22023';
    end if;
    v_cost := coalesce((v_answer ->> 'cout')::integer, 0);
    f := f || jsonb_build_object('scene.' || v_id, v_choice);
    v_give := array[v_item -> 'donne', v_answer -> 'donne'];
    v_note := jsonb_build_object('t', 'scene', 'id', v_id, 'choix', v_choice);

  elsif v_verb = 'tenter' then
    if v_place ->> 'epreuve' is null then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
    if f ? ('epreuve.' || v_here) then raise exception 'ATLAS_DEJA' using errcode = '22023'; end if;
    v_item := p_pack #> array['epreuves', v_place ->> 'epreuve'];
    v_value := private.titan_atlas_trial(v_item, p_action -> 'gestes', s ->> 'outil');
    v_cost := (p_pack #>> array['couts', case when coalesce((v_item ->> 'gardien')::boolean, false) then 'gardien' else 'epreuve' end])::integer;
    f := f || jsonb_build_object('epreuve.' || v_here, v_value);
    v_give := array[v_item -> 'donne'];
    v_note := jsonb_build_object('t', 'epreuve', 'lieu', v_here, 'issue', v_value);

  else
    select k into v_field from unnest(array['outil', 'talisman', 'compagnon', 'cape', 'aide', 'nom', 'savoir']) with ordinality u(k, n)
     where p_action ? k order by n limit 1;
    if v_field is null or jsonb_typeof(p_action -> v_field) <> 'string' then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
    v_value := p_action ->> v_field;
    if v_field in ('outil', 'talisman', 'compagnon') then
      if v_value <> '' and (not (s -> 'objets') ? v_value or p_pack #>> array['objets', v_value, 'genre'] is distinct from v_field) then
        raise exception 'ATLAS_OBJET' using errcode = '22023';
      end if;
      s := jsonb_set(s, array[v_field], case when v_value = '' then 'null'::jsonb else to_jsonb(v_value) end);
    elsif v_field = 'cape' then
      if not (p_pack -> 'capes') ? v_value then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      if not private.titan_atlas_all(p_pack, s, p_pack #> array['capes', v_value, 'si']) then raise exception 'ATLAS_OBJET' using errcode = '22023'; end if;
      s := jsonb_set(s, '{perso,cape}', to_jsonb(v_value));
    elsif v_field = 'aide' then
      if v_value not in ('aucune', 'baton', 'bequilles', 'fauteuil', 'lame') then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      s := jsonb_set(s, '{perso,aide}', to_jsonb(v_value));
    elsif v_field = 'nom' then
      -- The applications keep letters, digits, spaces, hyphens, apostrophes and points; here, nothing that could be read as code.
      if char_length(v_value) > 24 or v_value <> btrim(v_value) or v_value ~ '  ' or v_value ~ '[[:cntrl:]<>&"/\\{}|;:=+*%$#@!?()~^`_,[]' or position(']' in v_value) > 0 then
        raise exception 'ATLAS_INCONNU' using errcode = '22023';
      end if;
      s := jsonb_set(s, '{perso,nom}', to_jsonb(v_value));
    else
      if v_value not in ('reperage', 'traversee', 'ouvrage', 'parole') then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
      if (s #>> array['savoirs', v_value])::integer >= 3 then raise exception 'ATLAS_DEJA' using errcode = '22023'; end if;
      -- A chapter gives a rank once, whatever the reading.
      select coalesce((select sum(m.done) from (select max(coalesce((r.value ->> 'chapitres')::integer, 0)) as done
                                                  from jsonb_each(s -> 'regions') r group by split_part(r.key, '#', 1)) m), 0)
           - coalesce((select sum(k.value::integer) from jsonb_each_text(s -> 'savoirs') k), 0) into v_free;
      if v_free <= 0 then raise exception 'ATLAS_FERME' using errcode = '22023'; end if;
      s := jsonb_set(s, array['savoirs', v_value], to_jsonb((s #>> array['savoirs', v_value])::integer + 1));
      v_note := jsonb_build_object('t', 'savoir', 'id', v_value);
    end if;
  end if;

  if (s ->> 'elan')::integer < v_cost then
    raise exception 'ATLAS_ELAN' using errcode = '22023', detail = (v_cost - (s ->> 'elan')::integer)::text;
  end if;
  s := jsonb_set(s, '{elan}', to_jsonb((s ->> 'elan')::integer - v_cost));
  s := jsonb_set(s, array['regions', v_region, 'faits'], f);
  foreach v_list in array v_give loop s := private.titan_atlas_give(p_pack, s, v_list); end loop;
  v_done := private.titan_atlas_chapters(p_pack, s);
  if v_done > coalesce((s #>> array['regions', v_region, 'chapitres'])::integer, 0) then
    s := jsonb_set(s, array['regions', v_region, 'chapitres'], to_jsonb(v_done));
  end if;
  return jsonb_build_object('state', s, 'cost', v_cost, 'note', v_note);
end;
$function$;

-- 6. Élan: what a civil week gives, and the accounts put right with the active days.
create or replace function private.titan_atlas_week(p_day date)
returns date
language sql
immutable
set search_path = ''
as $function$ select p_day - (extract(isodow from p_day)::integer - 1); $function$;
create or replace function private.titan_atlas_week_elan(p_days integer)
returns integer
language sql
immutable
set search_path = ''
as $function$ select (array[0, 6, 10, 12, 13, 14])[least(greatest(p_days, 0), 5) + 1]; $function$;

-- The days before the opening share one line, 14 at most, kept under the Monday of the first of those thirty days: no later week can take it.
-- The days since the opening count in full, at their rank in their week. A line older than the 120 days read again is settled: neither read nor
-- given again, even when some of its sessions still are in them. Same rules as cibles() and solder() in the shared module.
create or replace function private.titan_atlas_sync(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  s private.atlas_state;
  v_today date := private.titan_user_today(p_user);
  v_low date := private.titan_atlas_week(v_today - 120);
  v_week record;
  v_balance integer;
  v_delta integer;
begin
  select * into s from private.atlas_state where user_id = p_user for update;
  if not found then return; end if;
  v_balance := (s.state ->> 'elan')::integer;
  for v_week in
    with sessions as (
      select c.day, sum(c.minutes) as minutes
        from private.titan_counted_sessions(p_user, (v_low - 1)::timestamp at time zone 'UTC', now() + interval '1 day', '-infinity') c
        join public.training_logs l on l.id = c.log_id
       where c.day between greatest(v_low, s.opened - 30) and v_today and c.day >= (l.created_at at time zone 'UTC')::date - 30
       group by c.day),
    weeks as (
      select private.titan_atlas_week(day) as week, array_agg(day order by day) as days, count(*)::integer as n, (count(*) filter (where day < s.opened))::integer as early
        from sessions where private.titan_day_is_active(minutes) group by 1),
    lines as (
      select private.titan_atlas_week(s.opened - 30) as week, array_agg(d.day order by d.day) as days,
             least(14, (select sum(private.titan_atlas_week_elan(w.early)) from weeks w))::integer as worth
        from weeks w cross join unnest(w.days) d(day) where d.day < s.opened having count(*) > 0
      union all
      select w.week, array(select d.day from unnest(w.days) d(day) where d.day >= s.opened order by 1),
             private.titan_atlas_week_elan(w.n) - private.titan_atlas_week_elan(w.early)
        from weeks w where w.n > w.early)
    select coalesce(w.week, e.week) as week, coalesce(w.days, '{}'::date[]) as days, coalesce(w.worth, 0) as worth, coalesce(e.elan, 0) as before, e.days as known
      from (select * from lines where week >= v_low) w full join (select * from private.atlas_elan where user_id = p_user and week >= v_low) e on e.week = w.week
     order by 1
  loop
    v_delta := v_week.worth - v_week.before;
    -- A withdrawn session takes back what is not spent, never more: no debt, and what is built stays built.
    if v_delta < 0 then v_delta := -least(v_balance, -v_delta); end if;
    if v_delta = 0 and v_week.known is not distinct from v_week.days then continue; end if;
    insert into private.atlas_elan (user_id, week, days, elan) values (p_user, v_week.week, v_week.days, v_week.before + v_delta)
      on conflict (user_id, week) do update set days = excluded.days, elan = excluded.elan, updated_at = now();
    if v_delta <> 0 then
      v_balance := v_balance + v_delta;
      insert into private.atlas_events (user_id, kind, action, delta, day)
        values (p_user, 'elan', jsonb_build_object('semaine', v_week.week, 'jours', to_jsonb(v_week.days)), v_delta, v_today);
    end if;
  end loop;
  if v_balance <> (s.state ->> 'elan')::integer then
    update private.atlas_state set state = jsonb_set(state, '{elan}', to_jsonb(v_balance)), updated_at = now() where user_id = p_user;
  end if;
end;
$function$;

-- The first visit. The active days of the past thirty days are welcome, so nobody waits for their next session.
-- p_opened: a person who played without an account says which day they opened the Atlas. Their days count in full since then, thirty days back
-- at most, because what they did has spent that Élan. It only ever counts active days that exist, and only when the Atlas of the account is born.
create or replace function private.titan_atlas_open(p_user uuid, p_opened date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_today date := private.titan_user_today(p_user);
  v_pack jsonb;
begin
  if exists (select 1 from private.atlas_state where user_id = p_user) then return; end if;
  select pack into strict v_pack from private.atlas_packs where region = 'aube' order by version desc limit 1;
  insert into private.atlas_state (user_id, state, opened) values (p_user, private.titan_atlas_new(v_pack), greatest(least(p_opened, v_today), v_today - 30))
    on conflict (user_id) do nothing;
  if found then
    insert into private.atlas_events (user_id, kind, action, delta, region, version, day)
      values (p_user, 'start', '{}'::jsonb, 0, v_pack ->> 'id', (v_pack ->> 'version')::integer, v_today);
  end if;
end;
$function$;

-- The state rebuilt from the journal alone: the proof that the journal is complete, and the way back after a mistake.
create or replace function private.titan_atlas_rebuild(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v jsonb;
  e private.atlas_events;
  v_pack jsonb;
begin
  for e in select * from private.atlas_events where user_id = p_user order by id loop
    if e.region is not null then select pack into strict v_pack from private.atlas_packs where region = split_part(e.region, '#', 1) and version = e.version; end if;
    if e.kind = 'start' then v := private.titan_atlas_new(v_pack);
    elsif e.kind = 'elan' then v := jsonb_set(v, '{elan}', to_jsonb((v ->> 'elan')::integer + e.delta));
    else v := private.titan_atlas_apply(v_pack, v, e.action) -> 'state';
    end if;
  end loop;
  return v;
end;
$function$;

create or replace function private.titan_atlas_view(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'version', 1, 'state', s.state, 'opened', s.opened, 'today', private.titan_user_today(p_user),
    'weeks', coalesce((select jsonb_object_agg(e.week, e.elan) from private.atlas_elan e where e.user_id = p_user), '{}'::jsonb),
    'journal', coalesce((select jsonb_agg(j.note || jsonb_build_object('region', j.region, 'le', j.day, 'n', j.delta) order by j.id desc)
      from (select id, note, region, day, delta from private.atlas_events where user_id = p_user and note is not null order by id desc limit 400) j), '[]'::jsonb))
  from private.atlas_state s where s.user_id = p_user;
$function$;
revoke all on function private.titan_atlas_key(jsonb, jsonb), private.titan_atlas_true(jsonb, jsonb, jsonb), private.titan_atlas_all(jsonb, jsonb, jsonb), private.titan_atlas_chapters(jsonb, jsonb),
  private.titan_atlas_new(jsonb), private.titan_atlas_give(jsonb, jsonb, jsonb), private.titan_atlas_trial(jsonb, jsonb, text),
  private.titan_atlas_apply(jsonb, jsonb, jsonb), private.titan_atlas_week(date), private.titan_atlas_week_elan(integer), private.titan_atlas_sync(uuid),
  private.titan_atlas_open(uuid, date), private.titan_atlas_rebuild(uuid), private.titan_atlas_view(uuid) from public, anon, authenticated;

-- 7. The two functions a player calls.
create or replace function public.titan_atlas_v1(p_opened date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.atlas') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = u and is_suspended is not true for update;
  if not found then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform private.titan_atlas_open(u, p_opened);
  perform private.titan_atlas_sync(u);
  return private.titan_atlas_view(u);
end;
$function$;

create or replace function public.titan_atlas_act_v1(p_action_id uuid, p_action jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  u uuid := auth.uid();
  v_known private.atlas_events;
  v_state jsonb;
  v_region text;
  v_pack jsonb;
  v_result jsonb;
  v_place text;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.atlas') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_action_id is null or jsonb_typeof(p_action) is distinct from 'object' or length(p_action::text) > 1000 then
    raise exception 'ATLAS_INCONNU' using errcode = '22023';
  end if;
  perform 1 from public.profiles where id = u and is_suspended is not true for update;
  if not found then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- The same action sent twice (a lost answer, an old tab) gives the same result once.
  select * into v_known from private.atlas_events where user_id = u and action_id = p_action_id;
  if found then
    if v_known.action <> p_action then raise exception 'EVENT_CONTENT_CONFLICT' using errcode = '22023'; end if;
    return private.titan_atlas_view(u) || jsonb_build_object('replayed', true);
  end if;
  perform private.titan_rate_limit(u, 'atlas_act', 600);
  perform private.titan_atlas_open(u);
  perform private.titan_atlas_sync(u);
  select state into strict v_state from private.atlas_state where user_id = u for update;
  v_region := v_state ->> 'region';
  select pack into strict v_pack from private.atlas_packs where region = split_part(v_region, '#', 1) and version = (v_state #>> array['regions', v_region, 'version'])::integer;
  v_place := v_state #>> array['regions', v_region, 'lieu'];
  v_result := private.titan_atlas_apply(v_pack, v_state, p_action);
  insert into private.atlas_events (user_id, action_id, kind, action, note, delta, region, version, day)
    values (u, p_action_id, 'act', p_action, nullif(v_result -> 'note', 'null'::jsonb), -(v_result ->> 'cost')::integer, v_region, (v_pack ->> 'version')::integer, private.titan_user_today(u));
  update private.atlas_state set state = v_result -> 'state', updated_at = now() where user_id = u;
  if p_action ? 'libre' and v_result #>> '{note,t}' = 'libre' then
    insert into private.atlas_marks (user_id, region, place, kind) values (u, v_region, v_place, p_action ->> 'libre') on conflict (user_id, region, place) do nothing;
  end if;
  return private.titan_atlas_view(u) || jsonb_build_object('replayed', false);
end;
$function$;
revoke all on function public.titan_atlas_v1(date), public.titan_atlas_act_v1(uuid, jsonb) from public, anon;
grant execute on function public.titan_atlas_v1(date), public.titan_atlas_act_v1(uuid, jsonb) to authenticated;

-- 8. The account export keeps every previous section and adds the Atlas.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_atlas_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_atlas_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $function$
  select private.titan_export_extras_before_atlas_v1(p_uid) || jsonb_build_object('atlas', jsonb_build_object(
    'state', (select to_jsonb(s) - 'user_id' from private.atlas_state s where s.user_id = p_uid),
    'elan', coalesce((select jsonb_agg(to_jsonb(e) - 'user_id' order by e.week) from private.atlas_elan e where e.user_id = p_uid), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(to_jsonb(e) - 'user_id' - 'id' order by e.id) from private.atlas_events e where e.user_id = p_uid), '[]'::jsonb),
    'marks', coalesce((select jsonb_agg(to_jsonb(m) - 'user_id' order by m.created_at) from private.atlas_marks m where m.user_id = p_uid), '[]'::jsonb)));
$function$;
revoke all on function private.titan_export_extras_before_atlas_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;

-- 9. The rules of region 1, written by tools/build-atlas-sql.mjs from js/core/atlas-aube.js. A published version never changes: a player keeps
-- the version of the region they began.
-- BEGIN GENERATED SEED (tools/build-atlas-sql.mjs)
insert into private.atlas_packs (region, version, pack) values ('aube', 1, $atlas${"id":"aube",
"version":1,
"depart":"hameau",
"porte":"porte",
"balisesPorte":6,
"capeDepart":"sarcelle",
"objetsDepart":["lanterne"],
"couts":{"balise":3,"epreuve":2,"gardien":4,"refaire":3,"raccourci":2,"libre":3},
"libres":["cairn","banc","abri"],
"lieux":{"hameau":{"type":"village","balise":[],"releve":["balise.hameau"]},"pont":{"type":"pont","balise":["ouvrage.pont"],"releve":["ouvrage.pont"]},"halte":{"type":"camp","balise":[],"releve":["balise.halte"]},"clairiere":{"type":"bois","releve":["scene.clairiere"]},"refuge":{"type":"refuge","balise":[],"releve":["ouvrage.refuge"]},"guet":{"type":"guet","epreuve":"cerf","releve":["epreuve.guet"]},"ponton":{"type":"ponton","releve":["ouvrage.barque"]},"ilot":{"type":"lac","balise":[],"releve":["balise.ilot"]},"passerelle":{"type":"passerelle","releve":[]},"montee":{"type":"sentier","balise":[],"releve":["balise.montee"]},"belvedere":{"type":"tour","releve":["ouvrage.tour"]},"escalier":{"type":"escalier","releve":[]},"corniche":{"type":"corniche","releve":[]},"cascade":{"type":"cascade","releve":[]},"atelier":{"type":"moulin","balise":[],"releve":["ouvrage.roue"]},"gue":{"type":"gue","releve":[]},"pre":{"type":"pierres","releve":["scene.pierres"]},"archive":{"type":"archive","releve":["ouvrage.archive"]},"vigie":{"type":"guet","epreuve":"renard","releve":["epreuve.vigie"]},"gorge":{"type":"gorge","releve":[]},"cercle":{"type":"pierres","balise":["epreuve.cercle"],"epreuve":"pierres","releve":["balise.cercle"]},"porte":{"type":"porte","balise":["epreuve.porte"],"epreuve":"veilleur","releve":["balise.porte"]}},
"chemins":{"hameau~pont":{"a":"hameau","b":"pont","cout":1},"hameau~ponton":{"a":"hameau","b":"ponton","cout":1},"hameau~clairiere":{"a":"hameau","b":"clairiere","cout":1},"hameau~gorge":{"a":"hameau","b":"gorge","cout":2,"si":["objet.corde"]},"ponton~ilot":{"a":"ponton","b":"ilot","cout":2,"si":["ouvrage.barque"]},"clairiere~refuge":{"a":"clairiere","b":"refuge","cout":1},"refuge~guet":{"a":"refuge","b":"guet","cout":1},"guet~passerelle":{"a":"guet","b":"passerelle","cout":1},"passerelle~montee":{"a":"passerelle","b":"montee","cout":1},"montee~belvedere":{"a":"montee","b":"belvedere","cout":2},"belvedere~escalier":{"a":"belvedere","b":"escalier","cout":2,"cache":["savoir.reperage.1","talisman.lanterne","scene.clairiere=lanterne"]},"passerelle~escalier":{"a":"passerelle","b":"escalier","cout":2},"escalier~corniche":{"a":"escalier","b":"corniche","cout":1},"corniche~cascade":{"a":"corniche","b":"cascade","cout":2,"si":["ouvrage.barque"]},"pont~halte":{"a":"pont","b":"halte","cout":1,"si":["ouvrage.pont"]},"halte~gue":{"a":"halte","b":"gue","cout":1},"gue~atelier":{"a":"gue","b":"atelier","cout":1},"gue~pre":{"a":"gue","b":"pre","cout":1},"atelier~cascade":{"a":"atelier","b":"cascade","cout":1},"atelier~cercle":{"a":"atelier","b":"cercle","cout":2},"pre~cercle":{"a":"pre","b":"cercle","cout":1},"pre~archive":{"a":"pre","b":"archive","cout":1},"archive~vigie":{"a":"archive","b":"vigie","cout":1},"vigie~gorge":{"a":"vigie","b":"gorge","cout":2,"si":["objet.corde"],"cache":["savoir.reperage.1","talisman.lanterne"]},"halte~vigie":{"a":"halte","b":"vigie","cout":2},"cercle~porte":{"a":"cercle","b":"porte","cout":2,"si":["balises.6"]}},
"ouvrages":{"puits":{"lieu":"hameau","cout":3},"salle":{"lieu":"hameau","cout":5},"forge":{"lieu":"hameau","cout":5},"pont":{"lieu":"pont","cout":6,"choix":{"pierre":{},"cordes":{"donne":["corde"]},"bois":{"si":["savoir.ouvrage.1"]}}},"refuge":{"lieu":"refuge","cout":5,"choix":{"bardeaux":{},"ardoises":{},"mousse":{"si":["savoir.ouvrage.1"]}}},"barque":{"lieu":"ponton","cout":3},"tour":{"lieu":"belvedere","cout":5},"roue":{"lieu":"atelier","cout":6,"si":["scene.roue"]},"archive":{"lieu":"archive","cout":5,"choix":{"tuiles":{},"verre":{},"chaume":{"si":["savoir.ouvrage.1"]}}}},
"epreuves":{"renard":{"tours":7,"pas":6,"confiance":2,"appui":2,"depart":3,"souffle":6,"suite":["rafale","calme","regard"]},"cerf":{"tours":10,"pas":7,"confiance":3,"appui":2,"depart":3,"souffle":6,"suite":["regard","rafale","ronces","calme"],"donne":["graine"]},"pierres":{"tours":10,"pas":8,"confiance":2,"appui":6,"depart":3,"souffle":6,"suite":["rafale","regard","ronces","calme","regard"]},"veilleur":{"gardien":true,"tours":13,"pas":14,"confiance":4,"appui":4,"depart":3,"souffle":6,"suite":["calme","regard","calme","ronces","regard","rafale"]}},
"objets":{"corde":{"genre":"outil"},"gourde":{"genre":"outil"},"cloche":{"genre":"outil"},"lanterne":{"genre":"talisman"},"boussole":{"genre":"talisman"},"longuevue":{"genre":"talisman"},"renard":{"genre":"compagnon"},"lettres":{"genre":"trouvaille"},"engrenage":{"genre":"trouvaille"},"page":{"genre":"trouvaille"},"bocal":{"genre":"trouvaille"},"graine":{"genre":"trouvaille"},"broche":{"genre":"trouvaille"},"pierre":{"genre":"trouvaille"},"cle":{"genre":"trouvaille"}},
"scenes":{"debut":{"lieu":"hameau","qui":"isaure","image":"debut","auto":true,"reponses":{"commencer":{},"passeurs":{}}},"pont":{"lieu":"pont","qui":"osmin","image":"pont","auto":true,"si":["!ouvrage.pont"],"reponses":{"pierre":{"construire":["pont","pierre"]},"cordes":{"construire":["pont","cordes"]},"bois":{"construire":["pont","bois"]},"attendre":{"attendre":true}}},"clairiere":{"lieu":"clairiere","image":"clairiere","auto":true,"donne":["renard"],"reponses":{"asseoir":{},"lanterne":{}}},"halte":{"lieu":"halte","qui":"osmin","image":"halte","auto":true,"donne":["gourde"],"reponses":{"lire":{},"demander":{},"rester":{"si":["savoir.parole.1"]}}},"marche":{"lieu":"hameau","image":"debut","si":["ouvrage.pont=pierre"],"reponses":{"soleil":{},"vague":{}}},"salle":{"lieu":"hameau","qui":"isaure","image":"debut","si":["ouvrage.salle"],"reponses":{"feu":{},"table":{},"chant":{"si":["savoir.parole.1"]}}},"copeaux":{"lieu":"halte","qui":"osmin","image":"halte","si":["ouvrage.pont=bois"],"reponses":{"garder":{},"offrir":{}}},"hameau":{"lieu":"halte","qui":"osmin","image":"halte","si":["savoir.parole.2","scene.halte"],"reponses":{"inviter":{}}},"frere":{"lieu":"refuge","image":"refuge","si":["ouvrage.refuge"],"reponses":{"lire":{},"recopier":{}}},"echos":{"lieu":"ilot","image":"belvedere","auto":true,"reponses":{"appeler":{},"taire":{}}},"lac":{"lieu":"ilot","image":"bivouac","si":["savoir.traversee.3"],"reponses":{"veiller":{}}},"sentier":{"lieu":"montee","image":"clairiere","auto":true,"reponses":{"chercher":{}}},"bocal":{"lieu":"clairiere","image":"clairiere","si":["scene.sentier"],"donne":["bocal"],"reponses":{"ramasser":{}}},"lucioles":{"lieu":"montee","image":"clairiere","si":["objet.bocal"],"reponses":{"ouvrir":{"cout":3},"suspendre":{"cout":3}}},"belvedere":{"lieu":"belvedere","qui":"solenne","image":"belvedere","auto":true,"reponses":{"phare":{},"mer":{},"solitude":{"si":["savoir.parole.1"]}}},"tour":{"lieu":"belvedere","qui":"solenne","image":"belvedere","si":["ouvrage.tour"],"donne":["longuevue"],"reponses":{"regarder":{},"ecouter":{}}},"nuit":{"lieu":"belvedere","qui":"solenne","image":"bivouac","si":["savoir.traversee.3","ouvrage.tour"],"reponses":{"compter":{}}},"marches":{"lieu":"escalier","image":"belvedere","discret":true,"donne":["cle"],"reponses":{"ramasser":{}}},"rouleau":{"lieu":"corniche","image":"belvedere","discret":true,"si":["!objet.corde"],"donne":["corde"],"reponses":{"prendre":{}}},"dent":{"lieu":"cascade","image":"atelier","auto":true,"donne":["engrenage"],"reponses":{"prendre":{}}},"atelier":{"lieu":"atelier","qui":"balt","image":"atelier","auto":true,"reponses":{"aider":{},"regarder":{}}},"roue":{"lieu":"atelier","qui":"balt","image":"atelier","si":["scene.atelier","objet.engrenage"],"reponses":{"ensemble":{"cout":4},"laisser":{"cout":4}}},"forge":{"lieu":"hameau","qui":"balt","image":"debut","si":["ouvrage.forge","scene.atelier"],"reponses":{"rester":{},"partir":{}}},"pierres":{"lieu":"pre","image":"cercle","auto":true,"donne":["pierre"],"reponses":{"soleil":{"cout":4},"porte":{"cout":4},"attendre":{"attendre":true}}},"coffret":{"lieu":"archive","image":"refuge","discret":true,"si":["objet.cle"],"donne":["boussole"],"reponses":{"ouvrir":{}}},"archive":{"lieu":"archive","image":"refuge","si":["ouvrage.archive"],"donne":["page"],"reponses":{"lire":{},"ranger":{}}},"gorge":{"lieu":"gorge","image":"bivouac","auto":true,"donne":["lettres","cloche"],"reponses":{"ramasser":{}}},"barque":{"lieu":"ponton","image":"belvedere","si":["ouvrage.barque"],"donne":["lettres"],"reponses":{"ramasser":{}}},"vigie":{"lieu":"vigie","image":"belvedere","si":["epreuve.vigie"],"donne":["lettres"],"reponses":{"ramasser":{}}},"lettres":{"lieu":"hameau","qui":"isaure","image":"debut","si":["scene.gorge","scene.barque","scene.vigie"],"reponses":{"donner":{"cout":4,"suite":"cime"},"bruler":{"cout":4,"suite":"cime"}}},"cercle":{"lieu":"cercle","image":"cercle","auto":true,"si":["!epreuve.cercle"],"reponses":{"observer":{}}},"porte":{"lieu":"porte","qui":"veilleur","image":"porte","auto":true,"si":["!epreuve.porte"],"reponses":{"tenir":{}}},"ouvert":{"lieu":"porte","qui":"veilleur","image":"ouvert","auto":true,"si":["balise.porte"],"donne":["broche"],"reponses":{"page":{},"mer":{}}},"recit":{"lieu":"porte","qui":"veilleur","image":"porte","si":["savoir.parole.3","scene.ouvert"],"reponses":{"ecouter":{}}}},
"chapitres":[{"id":"signal","si":["balises.2"]},{"id":"pages","si":["balises.5"]},{"id":"porte","si":["balise.porte"]}],
"quetes":[{"id":"signal","genre":"principale","etapes":[{"id":"puits","si":["ouvrage.puits"]},{"id":"hameau","si":["balise.hameau"]},{"id":"deux","si":["balises.2"]}]},{"id":"pages","genre":"principale","si":["balises.2"],"etapes":[{"id":"trois","si":["balises.3"]},{"id":"quatre","si":["balises.4"]},{"id":"cinq","si":["balises.5"]}]},{"id":"porte","genre":"principale","si":["balises.5"],"etapes":[{"id":"six","si":["balises.6"]},{"id":"veilleur","si":["epreuve.porte"]},{"id":"balise","si":["balise.porte"]}]},{"id":"renard","genre":"secondaire","si":[["scene.clairiere","vu.clairiere"]],"etapes":[{"id":"rencontre","si":["scene.clairiere"]}]},{"id":"lettres","genre":"secondaire","si":[["scene.gorge","scene.barque","scene.vigie"]],"etapes":[{"id":"gorge","si":["scene.gorge"]},{"id":"barque","si":["scene.barque"]},{"id":"vigie","si":["scene.vigie"]},{"id":"remise","si":["scene.lettres"]}]},{"id":"roue","genre":"secondaire","si":[["scene.atelier","objet.engrenage"]],"etapes":[{"id":"balt","si":["scene.atelier"]},{"id":"dent","si":["objet.engrenage"]},{"id":"pose","si":["scene.roue"]},{"id":"tourne","si":["ouvrage.roue"]}]},{"id":"pierres","genre":"secondaire","si":["vu.pre"],"etapes":[{"id":"releve","si":["scene.pierres"]}]},{"id":"lucioles","genre":"secondaire","si":["scene.sentier"],"etapes":[{"id":"bocal","si":["objet.bocal"]},{"id":"sentier","si":["scene.lucioles"]}]},{"id":"frere","genre":"secondaire","si":["ouvrage.refuge"],"etapes":[{"id":"mur","si":["scene.frere"]}]}],
"capes":{"sarcelle":{"couleur":"#1F5560"},"garance":{"couleur":"#7A2A2A"},"ocre":{"couleur":"#9A6B22"},"mousse":{"couleur":"#46562E"},"ardoise":{"couleur":"#3A4657","si":["balises.2"]},"ivoire":{"couleur":"#B9AE96","si":["ouvrage.salle"]},"soleil":{"couleur":"#B5762A","motif":"soleil","si":["scene.marche=soleil"]},"vague":{"couleur":"#2F6B7E","motif":"vague","si":["scene.marche=vague"]},"tresse":{"couleur":"#6B5236","motif":"tresse","si":["ouvrage.pont=cordes"]},"cedre":{"couleur":"#5A3A28","motif":"cedre","si":["scene.copeaux"]},"braise":{"couleur":"#8C3B1E","motif":"braise","si":["ouvrage.forge"]},"aube":{"couleur":"#A8596A","motif":"aube","si":["balise.porte"]}}}$atlas$::jsonb)
  on conflict (region, version) do nothing;
-- END GENERATED SEED

do $titan_atlas_guard$
begin
  if has_table_privilege('authenticated', 'private.atlas_state', 'SELECT') or has_table_privilege('authenticated', 'private.atlas_events', 'SELECT')
     or has_function_privilege('anon', 'public.titan_atlas_v1(date)', 'EXECUTE') or has_function_privilege('anon', 'public.titan_atlas_act_v1(uuid, jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'private.titan_atlas_apply(jsonb, jsonb, jsonb)', 'EXECUTE') then
    raise exception 'atlas privileges are not as expected';
  end if;
end $titan_atlas_guard$;

notify pgrst, 'reload schema';
