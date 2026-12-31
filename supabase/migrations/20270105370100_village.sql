-- The village (package release-v2-43). PREPARED, NOT APPLIED: owner's approval required.
--
-- What it brings: the server side of the new top-down village of the Aventure tab. The client shows an action at once, the server decides.
--   * six private tables: village_rules (the published numbers), village_settings (one line: the day from which active days give coins),
--     village_state (the village of a player, and what they have already seen), village_events (the journal, never rewritten), village_memory (names
--     of the letters, pages and reports received, and of the memories hidden) and convalescence (one date, erased when the person comes back). No client reads or writes them directly;
--   * public.titan_village_v1(opened, seed): the village today, after counting the active days since the last visit. The two values serve once, to a
--     person who opened the village without an account first;
--   * public.titan_village_act_v1(action_id, action, day): one gesture. The rules are those of js/core/village-moteur.js; the same games are played on
--     both sides by sql/tests/300_village_parity.sql. The day is the one of the phone when the gesture waited offline: never before the last day the
--     village has seen, never after today;
--   * public.titan_village_seen_v1(seen): what has been seen (names and dates only), so that a second device does not show it again.
--
--   * public.titan_village_journal_v1(after, limit): the player's own journal, oldest line first, by pages of 200 lines at most;
--   * public.titan_village_memory_v1(add): what the player received or opened, and what they hide from the memory tree;
--   * one column on public.announcements, « translations »: English and German of an announcement, for the mailbox and the bell;
--   * public.titan_convalescence_v1(on): the person says they are recovering, or that they are back. The village rests in between.
--
-- Money: one balance, profiles.credits, shown as coins. The state never keeps a copy of it. Nothing is sold, TITAN+ changes nothing, and an absence costs
-- nothing. Until the day of village_settings.paid_from, an active day gives a building step and no coin, and a defence, a quest or a page gives nothing
-- either: sessions keep giving credits as they do today. That date cannot be written before the later migration that takes these credits away has brought
-- private.titan_village_replaces_credits_v1(): a session would give both.
-- Closed in this version, its columns already in the state: the caravan (steps), and what needs the Élan of the Atlas.
--
-- Everything is behind the server flag « screens.village », not created here: absent means closed, and the functions answer FEATURE_DISABLED. The
-- applications work with and without this file. No existing row changes. Needs 20261226040100 (active days), 20270105310100 (the clock of a player) and
-- 20270105360100 (export chain). Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-43.sql. The villages are kept there.

-- 1. The five tables.
create table if not exists private.village_rules (
  version integer primary key check (version > 0),
  rules jsonb not null check (jsonb_typeof(rules) = 'object'),
  published_at timestamptz not null default now()
);
create table if not exists private.village_settings (
  only_line boolean primary key default true check (only_line),
  -- Any day. The week it cuts pays the days saved from then on, five in all with those already paid in credits, and always the first one. Once reached, it does not move: taken
  -- away, or written again as it was.
  paid_from date
);
insert into private.village_settings (only_line) values (true) on conflict (only_line) do nothing;
create or replace function private.titan_village_date_guard()
returns trigger language plpgsql set search_path = '' as $function$
begin
  if new.paid_from is not null and to_regprocedure('private.titan_village_replaces_credits_v1()') is null then
    raise exception 'VILLAGE_CREDITS_STILL_GIVEN' using errcode = '55000', hint = 'Sessions still give credits. Apply first the migration that brings private.titan_village_replaces_credits_v1().';
  end if;
  return new;
end;
$function$;
drop trigger if exists village_settings_date on private.village_settings;
create trigger village_settings_date before insert or update on private.village_settings for each row execute function private.titan_village_date_guard();
create table if not exists private.village_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and not state ? 'pieces' and octet_length(state::text) <= 65536),
  seen jsonb not null default '{}' check (jsonb_typeof(seen) = 'object' and octet_length(seen::text) <= 32768),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- « Tu es en convalescence »: one date, and nothing else. Never what hurts, where, nor a word about it. Written when the person asks, erased when they
-- come back; seen by them alone. The journal of the village only says that the village rests, as it does for any rest.
create table if not exists private.convalescence (
  user_id uuid primary key references auth.users (id) on delete cascade,
  since date not null
);
create table if not exists private.village_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  action_id uuid,
  kind text not null check (kind in ('start', 'day', 'act')),
  action jsonb not null default '{}' check (octet_length(action::text) <= 1000),
  -- What happened, as the engine says it.
  told jsonb not null default '[]' check (jsonb_typeof(told) = 'array'),
  delta integer not null,
  balance integer not null,
  day date not null,
  -- What it takes to draw the village of any past day again: the numbers of that day, and what stood after this line. The gestures alone are not enough:
  -- a session can be corrected or removed later, and the numbers can change.
  rules integer not null references private.village_rules (version),
  image jsonb not null check (jsonb_typeof(image) = 'object' and octet_length(image::text) <= 4000),
  at timestamptz not null default clock_timestamp(),
  unique (user_id, action_id),
  check ((kind = 'act') = (action_id is not null))
);
-- What was received or opened, and what the person hides from the memory tree: a name and a day, never a text. The words are written again on the screen.
create table if not exists private.village_memory (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('lettre', 'long', 'page', 'bilan', 'masque')),
  id text not null check (octet_length(id) <= 80),
  day date not null,
  choice text check (choice is null or kind = 'lettre' and choice ~ '^[a-z]{1,7}$'),
  primary key (user_id, kind, id)
);
create unique index if not exists village_memory_letter_idx on private.village_memory (user_id, day) where kind = 'lettre';
create index if not exists village_events_user_idx on private.village_events (user_id, id);
alter table private.village_rules enable row level security;
alter table private.village_settings enable row level security;
alter table private.village_state enable row level security;
alter table private.convalescence enable row level security;
alter table private.village_events enable row level security;
alter table private.village_memory enable row level security;
revoke all on private.village_rules, private.village_settings, private.village_state, private.village_events, private.village_memory, private.convalescence from public, anon, authenticated, service_role;

-- The journal is written once. Only the deletion of the account removes its lines.
create or replace function private.titan_village_event_guard()
returns trigger language plpgsql set search_path = '' as $function$
begin
  raise exception 'VILLAGE_JOURNAL_IS_FINAL' using errcode = '55000';
end;
$function$;
drop trigger if exists village_events_final on private.village_events;
create trigger village_events_final before update on private.village_events for each row execute function private.titan_village_event_guard();

-- What is seen of a village: enough to draw it. The day each resident came is among them. A past day is the last line of the journal up to that day.
create or replace function private.titan_village_image(s jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('batiments', s -> 'batiments', 'poses', s #> '{progres,poses}', 'habitants', s #> '{progres,habitants}',
    'degats', s #> '{degats,choses}', 'rafistoles', nullif(s -> 'rafistoles', '{}'), 'bete', s #> '{attaque,arrive}', 'betes', s #> '{attaque,faites}',
    'pieges', nullif(s #> '{progres,pieges}', '[]'),
    'dehors', nullif(jsonb_array_length(s -> 'expeditions'), 0), 'malus', s #> '{malus,quoi}', 'pause', s -> 'pause',
    'styles', nullif((select coalesce(jsonb_agg(k order by k), '[]') from jsonb_object_keys(s -> 'styles') k), '[]')))
$$;

-- 2. Small calculations, the same as in the shared module. Halves round up and the products are double precision, as in JavaScript.
create or replace function private.titan_village_monday(p_day date)
returns date language sql immutable set search_path = '' as $function$ select p_day - (extract(isodow from p_day)::integer - 1); $function$;
create or replace function private.titan_village_round(p double precision)
returns integer language sql immutable set search_path = '' as $function$ select floor(p + 0.5)::integer; $function$;
-- Math.imul, on 32 bits without a sign.
create or replace function private.titan_village_mul(a bigint, b bigint)
returns bigint language sql immutable set search_path = '' as $function$
  select ((a & 4294967295) * (b & 65535) + ((((a & 4294967295) * ((b & 4294967295) >> 16)) & 65535) << 16)) & 4294967295;
$function$;
create or replace function private.titan_village_draw(p_seed bigint, p_rank integer)
returns double precision language plpgsql immutable set search_path = '' as $function$
declare s bigint;
begin
  s := private.titan_village_mul((p_seed & 4294967295) # private.titan_village_mul(p_rank + 1, 2654435761), 2246822507);
  s := private.titan_village_mul(s # (s >> 13), 3266489909);
  return (s # (s >> 16))::double precision / 4294967296;
end;
$function$;
create or replace function private.titan_village_level(s jsonb, p_id text)
returns integer language sql immutable set search_path = '' as $function$ select coalesce((s #>> array['batiments', p_id])::integer, 0); $function$;
create or replace function private.titan_village_repair(r jsonb, s jsonb, p_id text)
returns integer language sql immutable set search_path = '' as $function$
  select private.titan_village_round((s -> 'tarif' ->> private.titan_village_level(s, p_id))::double precision
    * (1 - (r -> 'remise' ->> private.titan_village_level(s, 'infirmerie'))::double precision));
$function$;
-- What the villagers held up costs more to finish later.
create or replace function private.titan_village_later(r jsonb, s jsonb, p_id text)
returns integer language sql immutable set search_path = '' as $function$
  select (private.titan_village_repair(r, s, p_id) * (r ->> 'plusTard')::integer * coalesce((s #>> array['rafistoles', p_id])::double precision, 0))::integer;
$function$;
-- What is to be repaired, the cheapest first.
create or replace function private.titan_village_damage(r jsonb, s jsonb)
returns text[] language sql immutable set search_path = '' as $function$
  select coalesce(array_agg(t.id order by private.titan_village_repair(r, s, t.id), t.n), '{}')
    from jsonb_array_elements_text(case when jsonb_typeof(s -> 'degats') = 'object' then s #> '{degats,choses}' else '[]' end) with ordinality t(id, n);
$function$;
-- What is repaired before the rest, paid or not: the tower, then the rampart.
create or replace function private.titan_village_first(s jsonb)
returns text[] language sql immutable set search_path = '' as $function$
  select coalesce(array_agg(f.id order by f.n), '{}') from jsonb_array_elements_text(coalesce(s -> 'dabord', '[]')) with ordinality f(id, n)
    where jsonb_typeof(s -> 'degats') = 'object' and (s #> '{degats,choses}') ? f.id;
$function$;
-- May the next level of a building be started or carried on?
create or replace function private.titan_village_open(r jsonb, s jsonb, p_building jsonb)
returns boolean language sql immutable set search_path = '' as $function$
  select case when l.n >= jsonb_array_length(p_building -> 'etapes') then false
    when l.n > 0 then (select coalesce(sum(b.value::integer), 0) from jsonb_each_text(s -> 'batiments') b) >= (r -> 'niveauxAvant' ->> l.n)::integer
    when jsonb_typeof(p_building -> 'ouvre') = 'null' then true
    when (p_building -> 'ouvre') ? 'habitant' then (s #> '{progres,habitants}') ? (p_building #>> '{ouvre,habitant}')
    else private.titan_village_level(s, p_building #>> '{ouvre,batiment}') > 0 end
  from (select private.titan_village_level(s, p_building ->> 'id') as n) l;
$function$;
-- The price of its next step: a repair left to finish is paid with the first one, a damage with any.
create or replace function private.titan_village_step(r jsonb, s jsonb, p_building jsonb)
returns integer language sql immutable set search_path = '' as $function$
  select (p_building -> 'etapes' -> private.titan_village_level(s, b.id) ->> coalesce((s #>> array['progres', 'poses', b.id])::integer, 0))::integer
    + case when (s #> '{progres,poses}') ? b.id then 0 else private.titan_village_later(r, s, b.id) end
    + case when jsonb_typeof(s -> 'degats') = 'object' and (s #> '{degats,choses}') ? b.id then private.titan_village_repair(r, s, b.id) else 0 end
  from (select p_building ->> 'id' as id) b;
$function$;
-- What « repair everything » keeps for the next step, a week after the last one, when paying it all would prevent it: the one begun, else the cheapest.
create or replace function private.titan_village_kept(r jsonb, s jsonb, p_day date)
returns integer language sql immutable set search_path = '' as $function$
  select coalesce((
    select case when (s ->> 'pieces')::integer - (select coalesce(sum(private.titan_village_repair(r, s, d.id)), 0) from unnest(private.titan_village_damage(r, s)) d(id)) < e.prix
      then least(e.prix, (s ->> 'pieces')::integer) else 0 end
    from (select private.titan_village_step(r, s, b.value) as prix, (s #> '{progres,poses}') ? (b.value ->> 'id') as begun, b.n
      from jsonb_array_elements(r -> 'batiments') with ordinality b(value, n) where private.titan_village_open(r, s, b.value)) e
    where jsonb_typeof(s -> 'degats') = 'object' and p_day - (s #>> '{progres,pose}')::date >= (r ->> 'chantierDabord')::integer
    order by e.begun desc, e.prix, e.n limit 1), 0);
$function$;
create or replace function private.titan_village_wait(r jsonb, s jsonb, p_things jsonb)
returns integer language sql immutable set search_path = '' as $function$
  select max((s -> 'entraide' ->> private.titan_village_level(s, t.id))::integer) from jsonb_array_elements_text(p_things) t(id);
$function$;
-- One thing is repaired, paid or not: the village opens again and the villagers go on with the next one.
create or replace function private.titan_village_mend(r jsonb, s jsonb, p_id text)
returns jsonb language plpgsql immutable set search_path = '' as $function$
declare
  v_order text[] := private.titan_village_damage(r, s);
  v_left jsonb;
begin
  select coalesce(jsonb_agg(t.id order by t.n), '[]') into v_left from jsonb_array_elements_text(s #> '{degats,choses}') with ordinality t(id, n)
    where t.n <> (select min(f.n) from jsonb_array_elements_text(s #> '{degats,choses}') with ordinality f(id, n) where f.id = p_id);
  if jsonb_array_length(v_left) = 0 then return s || '{"degats":null}'; end if;
  return s || jsonb_build_object('degats', (s -> 'degats') || jsonb_build_object('choses', v_left, 'ferme', false,
    'reste', case when v_order[cardinality(v_order)] = p_id then private.titan_village_wait(r, s, v_left) else (s #>> '{degats,reste}')::integer end));
end;
$function$;
create or replace function private.titan_village_weeks(s jsonb)
returns integer language sql immutable set search_path = '' as $function$ select count(*)::integer from jsonb_each_text(s -> 'comptes') c where c.value::integer > 0; $function$;
create or replace function private.titan_village_days(s jsonb)
returns integer language sql immutable set search_path = '' as $function$ select coalesce(sum(c.value::integer), 0)::integer from jsonb_each_text(s -> 'comptes') c; $function$;
-- A hindrance comes from the game, never from the body nor from an absence: one at a time, with a date for its end, none during the first weeks.
create or replace function private.titan_village_may(r jsonb, s jsonb, p_what text)
returns boolean language sql immutable set search_path = '' as $function$
  select jsonb_typeof(s -> 'malus') = 'null' and (s -> 'permis') ? p_what and private.titan_village_weeks(s) > (r ->> 'semainesSans')::integer;
$function$;
create or replace function private.titan_village_hinder(r jsonb, s jsonb, p_what text, p_day date, p_more jsonb default '{}')
returns jsonb language sql immutable set search_path = '' as $function$
  select case when private.titan_village_may(r, s, p_what)
    then s || jsonb_build_object('malus', jsonb_build_object('quoi', p_what, 'fin', p_day + (r #>> array['malus', p_what, 'jours'])::integer) || p_more) else s end;
$function$;
-- The n-th wave of shadows, with these traps, as the village stands today: what comes, what is stopped, what will be to repair. Without chance: what is
-- foreseen is what happens. A damaged building still defends; a pact takes one level of the ramparts away. Mirror of prevision().
create or replace function private.titan_village_wave(r jsonb, s jsonb, p_traps jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $function$
declare
  n integer := (s #>> '{attaque,faites}')::integer + 1;
  v_seed bigint := (s ->> 'graine')::bigint;
  v_great boolean := n >= (r #>> '{grande,des}')::integer and n % (r #>> '{grande,toutes}')::integer = 0;
  v_low integer := (r #>> '{ombres,0}')::integer;
  v_shadows integer := v_low;
  v_force integer;
  v_light integer := (r ->> 'feu')::integer + (r -> 'tour' ->> private.titan_village_level(s, 'tour'))::integer;
  v_wall integer := (r -> 'rempart' ->> greatest(0, private.titan_village_level(s, 'remparts') - case when s #>> '{malus,quoi}' = 'pacte' then 1 else 0 end))::integer;
  v_sum double precision := 0;
  v_trap text;
  v_pass integer;
  v_left integer;
  v_heavy integer;
  v_alive integer := 0;
  v_enter integer := 0;
  v_turn integer := 0;
  v_hits jsonb := '[]';
  v_first boolean := not (s #>> '{progres,abime}')::boolean;
  v_waiting jsonb := case when jsonb_typeof(s -> 'degats') = 'object' then s #> '{degats,choses}' else '[]' end;
  v_order text[];
  v_things jsonb := '[]';
begin
  if n > 1 then
    v_shadows := greatest(v_low, least((r #>> '{ombres,1}')::integer, private.titan_village_round((r -> 'tailles' ->> (select coalesce(sum(b.value::integer), 0)::integer from jsonb_each_text(s -> 'batiments') b))::double precision
      * (1 + (private.titan_village_draw(v_seed # 2910, n) * 2 - 1) * (r ->> 'varie')::double precision))));
  end if;
  v_force := private.titan_village_round(v_shadows * case when v_great then (r #>> '{grande,force}')::double precision else 1 end);
  -- In the order they were laid: these are the same additions as on the phone.
  for v_trap in select t.id from jsonb_array_elements_text(p_traps) with ordinality t(id, k) order by t.k loop
    v_sum := v_sum + (r #>> array['pieges', v_trap, 'part'])::double precision;
  end loop;
  v_pass := greatest(0, v_force - v_light - v_wall - private.titan_village_round(v_light * v_sum * (r -> 'forge' ->> private.titan_village_level(s, 'forge'))::double precision));
  if v_pass > 0 then
    select coalesce(array_agg(b.id order by private.titan_village_draw(v_seed # 49734321, n * 16 + b.i::integer), b.i), '{}') into v_order
      from (select g.b ->> 'id' as id, row_number() over (order by g.n) - 1 as i from jsonb_array_elements(r -> 'batiments') with ordinality g(b, n) where private.titan_village_level(s, g.b ->> 'id') > 0) b;
    -- Everything that still stands, in the order decided for this wave, then the fence. The very first damage is one thing only.
    select coalesce(array_agg(c.id order by c.k), '{}') into v_order from (
      select t.id, t.k from unnest(v_order || 'cloture'::text) with ordinality t(id, k) where not v_waiting ? t.id order by t.k limit case when v_first then 1 end) c;
    -- The assault, once and for all: at each turn every shadow still there damages one thing, then the tower and the fire strike. A small shadow weighs 1; the great
    -- one is the first, weighs all the rest and falls last. It ends without a shadow, or with nothing left standing: those that remain flee. Mirror of assaut().
    v_heavy := v_force - v_shadows + 1;
    v_left := v_pass;
    loop
      v_alive := case when v_left <= 0 then 0 when v_great then 1 + greatest(0, v_left - v_heavy) else v_left end;
      if v_turn = 0 then v_enter := v_alive; end if;
      exit when v_alive = 0 or jsonb_array_length(v_hits) >= cardinality(v_order);
      v_turn := v_turn + 1;
      select v_hits || coalesce(jsonb_agg(jsonb_build_object('tour', v_turn, 'ombre', o.k, 'chose', v_order[jsonb_array_length(v_hits) + o.k]) order by o.k), '[]') into v_hits
        from generate_series(1, least(v_alive, cardinality(v_order) - jsonb_array_length(v_hits))) o(k);
      if jsonb_array_length(v_hits) < cardinality(v_order) then v_left := v_left - v_light; end if;
    end loop;
    v_things := to_jsonb(v_order[1:jsonb_array_length(v_hits)]);
  end if;
  return jsonb_build_object('ombres', v_shadows, 'grande', v_great, 'force', v_force, 'passent', v_pass, 'entrent', v_enter, 'coups', v_hits, 'fuient', v_alive, 'choses', v_things,
    'premiere', v_first and jsonb_array_length(v_things) > 0);
end;
$function$;
-- The next wave: one for each week with a move, never two in the same week of the calendar. After a wave that had stepped back for a rest, the next one keeps
-- its own date: resting before each wave must not make one in two disappear. Mirror of guetter().
create or replace function private.titan_village_watch(r jsonb, s jsonb, p_day date)
returns jsonb language plpgsql immutable set search_path = '' as $function$
declare
  p jsonb := s -> 'progres';
  a jsonb := s -> 'attaque';
  v_next date := (p ->> 'suite')::date;
  v_from date := coalesce(v_next, (a ->> 'finie')::date);
  v_calm date := (p ->> 'calme')::date;
  v_week date;
  v_soon date;
  v_usual date;
  v_back boolean;
begin
  if s ->> 'pause' is not null or a ->> 'arrive' is not null or (a ->> 'faites')::integer = 0 and (s ->> 'avance')::integer < (r ->> 'premiere')::integer then return s; end if;
  select case when v_next is null then max(c.key::date) else min(c.key::date) end into v_week from jsonb_each_text(s -> 'comptes') c
    where c.value::integer > 0 and (p ->> 'semaine' is null or c.key::date > (p ->> 'semaine')::date);
  if v_week is null then return s; end if;
  v_soon := greatest(p_day + (r ->> 'preavis')::integer, v_from + (r ->> 'souffle')::integer);
  if private.titan_village_monday(v_soon) = private.titan_village_monday(v_from) then v_soon := private.titan_village_monday(v_soon) + 7; end if;
  v_usual := case when v_next is not null then least(v_soon, v_from + 7) else v_soon end;
  if v_next is not null then v_soon := greatest(v_soon, (a ->> 'finie')::date + (r ->> 'suite')::integer); end if;
  v_back := coalesce(v_soon < v_calm, false);
  if v_back then v_soon := v_calm; end if;
  return s || jsonb_build_object('attaque', a || jsonb_build_object('arrive', v_soon), 'progres', p || jsonb_build_object('suite', null,
    'normale', case when v_back and (p ->> 'long')::boolean then v_soon when v_soon > v_usual then v_usual end,
    'semaine', case when v_back and (p ->> 'long')::boolean then greatest(private.titan_village_monday(v_soon), v_week) else v_week end));
end;
$function$;
-- The wave comes out of the fog. Nothing to choose: what was foreseen happens. Mirror of regarder().
create or replace function private.titan_village_meet(r jsonb, p_state jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $function$
declare
  s jsonb := p_state || '{"dernier":null}';
  v_day date := (s ->> 'jour')::date;
  v_traps jsonb := s #> '{progres,pieges}';
  v_wave jsonb := private.titan_village_wave(r, s, v_traps);
  v_id text := case when (v_wave ->> 'grande')::boolean then 'grande' else 'ombre' end;
  v_waiting jsonb := case when jsonb_typeof(s -> 'degats') = 'object' then s #> '{degats,choses}' else '[]' end;
  v_gentle boolean := (v_wave ->> 'premiere')::boolean or coalesce((s #>> '{degats,sansSuite}')::boolean, false);
  v_prize integer := case when (v_wave ->> 'passent')::integer = 0 and coalesce(v_day >= (s ->> 'paye')::date, false) then (r #>> '{primes,vague}')::integer else 0 end;
begin
  s := s || jsonb_build_object('pieces', (s ->> 'pieces')::integer + v_prize,
    'attaque', jsonb_build_object('faites', (s #>> '{attaque,faites}')::integer + 1, 'depuis', s -> 'avance', 'arrive', null, 'finie', v_day),
    'progres', (s -> 'progres') || jsonb_build_object('dit', null, 'pieges', '[]'::jsonb, 'suite', s #> '{progres,normale}', 'normale', null));
  if not (s -> 'connus') ? v_id then s := jsonb_set(s, '{connus}', (s -> 'connus') || to_jsonb(v_id)); end if;
  if s #>> '{malus,quoi}' = 'pacte' then s := jsonb_set(s, '{malus,vues}', to_jsonb(coalesce((s #>> '{malus,vues}')::integer, 0) + 1)); end if;
  if jsonb_array_length(v_wave -> 'choses') > 0 then
    -- What waited still waits. The village stays open: with a wave a week, closing it would block the works. The very first damage has a gentle price.
    s := jsonb_set(s, '{progres,abime}', 'true') || jsonb_build_object('degats', jsonb_build_object('choses', v_waiting || (v_wave -> 'choses'), 'semaine', private.titan_village_monday(v_day), 'reste', 1, 'ferme', false)
      || case when v_gentle then '{"sansSuite":true}'::jsonb else '{}' end);
    if v_gentle then
      s := s || jsonb_build_object('tarif', (select jsonb_agg(least(t.value::integer, (r ->> 'reparerPremiere')::integer) order by t.k) from jsonb_array_elements_text(r -> 'reparer') with ordinality t(value, k)));
    end if;
  end if;
  s := private.titan_village_watch(r, s, v_day);
  return jsonb_build_object('etat', s, 'evenements', jsonb_build_array(jsonb_build_object('type', 'regarder', 'id', v_id, 'ombres', v_wave -> 'ombres', 'grande', v_wave -> 'grande', 'geant', v_wave -> 'grande',
    'arretees', (v_wave ->> 'force')::integer - (v_wave ->> 'passent')::integer, 'force', v_wave -> 'force', 'passent', v_wave -> 'passent', 'entrent', v_wave -> 'entrent', 'coups', v_wave -> 'coups', 'fuient', v_wave -> 'fuient', 'pieges', v_traps, 'choses', v_wave -> 'choses',
    'crans', jsonb_array_length(v_wave -> 'choses'), 'note', (select coalesce(sum(private.titan_village_repair(r, s, d.id)), 0)::integer from unnest(private.titan_village_damage(r, s)) d(id)),
    'n', v_prize, 'premiere', v_wave -> 'premiere')));
end;
$function$;
-- That day gives no coin, neither in the village nor anywhere else in TITAN: the village rests. The day of the return always counts.
create or replace function private.titan_village_unpaid(s jsonb, p_day date)
returns boolean language sql immutable set search_path = '' as $function$
  select exists (select 1 from jsonb_array_elements(s #> '{progres,repos}') a where p_day >= (a.value ->> 'du')::date and (a.value ->> 'au' is null or p_day < (a.value ->> 'au')::date));
$function$;
-- The moment of life that waits today, or null. The one with the most left to live first; then the one not seen for the longest; then the first arrived.
create or replace function private.titan_village_moment(r jsonb, s jsonb, p_day date)
returns text language sql immutable set search_path = '' as $function$
  with t as (select p_day - (s ->> 'ouvert')::date as age, (s #>> '{progres,moment}')::date as seen,
      (select sum(jsonb_array_length(m.value)) from jsonb_each(r -> 'moments') m) - coalesce((select sum((x.value ->> 'vus')::integer) from jsonb_each(s #> '{progres,moments}') x), 0) as remaining),
  h as (select a.value ->> 'id' as id, a.n, coalesce((s #>> array['progres', 'moments', a.value ->> 'id', 'vus'])::integer, 0) as seen,
      (s #>> array['progres', 'moments', a.value ->> 'id', 'jour'])::date as at
      from jsonb_array_elements(r -> 'arrivees') with ordinality a(value, n) where (s #> '{progres,habitants}') ? (a.value ->> 'id')),
  ready as (select h.*, h.at is null or p_day - h.at >= (r ->> 'momentRepos')::integer as rested from h cross join t
      where h.seen < jsonb_array_length(r #> array['moments', h.id])
        and not exists (select 1 from jsonb_array_elements_text(r #> array['moments', h.id, h.seen::text, 'avec']) w(id) where not (s #> '{progres,habitants}') ? w.id)
        and (not (r #> array['moments', h.id, h.seen::text]) ? 'dernier' or t.remaining = 1))
  select ready.id || '-' || (ready.seen + 1) from ready cross join t
    where t.age >= (r ->> 'momentDebut')::integer and (t.seen is null or p_day - t.seen >= (r -> 'momentEcart' ->> (case when t.age < 365 then 0 else 1 end))::integer)
    order by ready.rested desc, ready.seen, ready.at nulls first, ready.n limit 1;
$function$;

-- 3. The journal read again up to a day: coins of the active days, repairs, the traveller, the villagers, the next wave. Pure. Mirror of avancer().
-- p_sessions: [{ jour, minutes, cree, avant }], the counted sessions of the player. Gives { etat, evenements }.
create or replace function private.titan_village_advance(r jsonb, p_state jsonb, p_sessions jsonb, p_day date)
returns jsonb language plpgsql immutable set search_path = '' as $function$
declare
  s jsonb := p_state;
  p jsonb;
  a jsonb;
  v_events jsonb := '[]';
  v_opened date := (p_state ->> 'ouvert')::date;
  v_day date := greatest(p_day, (p_state ->> 'jour')::date);
  v_today_week date := private.titan_village_monday(v_day);
  v_low date := private.titan_village_monday(v_day - (r ->> 'relecture')::integer);
  v_paid date := (p_state ->> 'paye')::date;
  v_start date := greatest((p_state ->> 'ouvert')::date, (p_state ->> 'paye')::date);
  v_days date[];
  v_every date[];
  v_coins integer := (p_state ->> 'pieces')::integer;
  v_book jsonb := p_state -> 'livre';
  v_kept jsonb := p_state -> 'acquis';
  v_counts jsonb;
  w record;
  v_delta integer;
  v_order text[];
  v_id text;
  v_n integer;
  v_steps integer := (p_state ->> 'avance')::integer;
  v_from integer;
  v_last date;
  v_one jsonb;
  v_pays boolean := coalesce(greatest(p_day, (p_state ->> 'jour')::date) >= (p_state ->> 'paye')::date, false);
begin
  with x as (select (t.value ->> 'jour')::date as day, (t.value ->> 'minutes')::numeric as minutes, coalesce(t.value ->> 'cree', t.value ->> 'jour')::date as made
               from jsonb_array_elements(p_sessions) t where not private.titan_village_unpaid(p_state, (t.value ->> 'jour')::date)),
  good as (select * from x where day <= v_day and private.titan_village_monday(day) >= v_low and day >= v_opened - (r ->> 'retard')::integer and day >= made - (r ->> 'retard')::integer)
  select coalesce((select array_agg(d.day order by d.day) from (select day from good where made >= v_opened group by day having floor(sum(minutes) * 10 + 0.5) / 10 >= (r ->> 'actif')::numeric) d), '{}'),
         coalesce((select array_agg(d.day order by d.day) from (select day from good group by day having floor(sum(minutes) * 10 + 0.5) / 10 >= (r ->> 'actif')::numeric) d), '{}')
    into v_days, v_every;

  -- The coins, from v_start: the opening of the village, or the day of paid_from when it comes later. A session already paid in credits (« avant », or saved
  -- before paid_from) is never paid again, and its day takes one of the five of its week, the first day since the opening apart. A day before v_start saved since then goes into the welcome.
  -- A session taken back takes back what is not spent, once: « acquis » keeps the rest from being asked for again. A week older than the days read again is
  -- settled, and so is a week before v_start: neither paid nor taken back. Without a date (v_paid null), nothing moves.
  for w in
    with x as (select (t.value ->> 'jour')::date as day, (t.value ->> 'minutes')::numeric as minutes, coalesce(t.value ->> 'cree', t.value ->> 'jour')::date as made, (t.value ->> 'avant')::boolean as before
                 from jsonb_array_elements(p_sessions) t where v_paid is not null and not private.titan_village_unpaid(p_state, (t.value ->> 'jour')::date)),
    good as (select day, minutes, made, coalesce(before, made < v_paid) as old from x where day <= v_day and private.titan_village_monday(day) >= v_low and day >= v_start - (r ->> 'retard')::integer and day >= made - (r ->> 'retard')::integer),
    active as (select old, day from good where old or made >= v_opened group by old, day having floor(sum(minutes) * 10 + 0.5) / 10 >= (r ->> 'actif')::numeric),
    weeks as (select private.titan_village_monday(a.day) as week, count(*)::integer as n, (count(*) filter (where a.day < v_start))::integer as early from active a
               where not a.old and not exists (select 1 from active o where o.old and o.day = a.day) group by 1),
    room as (select k.week, k.n, k.early, greatest(0, (r ->> 'joursMax')::integer - (select count(*) from active o where o.old and private.titan_village_monday(o.day) = k.week))::integer as room from weeks k),
    worth as (
      -- The week cut by paid_from: the first active day since the opening is always worth a first day, even after five days paid in credits. The next ones keep their rank.
      select week, (r -> 'elan' ->> least(n, room))::integer - (r -> 'elan' ->> least(early, room))::integer as elan,
        case when week = private.titan_village_monday(v_paid) and n > early and (early > 0 or room = 0)
          then (s ->> 'premier')::integer + ((r -> 'elan' ->> least(n, room))::integer - (r -> 'elan' ->> least(early + 1, room))::integer) * (r ->> 'parElan')::integer end as cut from room
      union all
      select private.titan_village_monday(v_start - (r ->> 'retard')::integer), least((r ->> 'accueil')::integer, sum((r -> 'elan' ->> least(early, room))::integer))::integer, null from room where early > 0 having count(*) > 0),
    coins as (select week, case when cut is not null then cut when elan = (r -> 'elan' ->> 1)::integer then (s ->> 'premier')::integer else elan * (r ->> 'parElan')::integer end as n from worth where elan > 0 or cut is not null)
    select k.week, coalesce(coins.n, 0) as worth, coalesce((v_book ->> k.week::text)::integer, 0) as before, coalesce((v_kept ->> k.week::text)::integer, 0) as kept
      from (select week from coins union select key::date from jsonb_object_keys(v_book) key) k left join coins on coins.week = k.week
     where v_paid is not null and (k.week >= private.titan_village_monday(v_start) or k.week = private.titan_village_monday(v_start - (r ->> 'retard')::integer)) order by k.week
  loop
    if w.week >= v_low then
      v_delta := greatest(w.worth, w.kept) - w.before;
      if v_delta < 0 then v_delta := -least(v_coins, -v_delta); end if;
      if v_delta <> 0 then
        v_coins := v_coins + v_delta;
        v_book := v_book || jsonb_build_object(w.week::text, w.before + v_delta);
        v_events := v_events || jsonb_build_object('type', 'gain', 'semaine', w.week, 'n', v_delta);
      end if;
    end if;
    if coalesce((v_book ->> w.week::text)::integer, 0) > w.worth then v_kept := v_kept || jsonb_build_object(w.week::text, (v_book ->> w.week::text)::integer); end if;
  end loop;
  s := s || jsonb_build_object('livre', v_book, 'acquis', v_kept);

  -- A hindrance ends by its date.
  if v_day >= (s #>> '{malus,fin}')::date then
    if s #>> '{malus,quoi}' = 'pacte' and coalesce((s #>> '{malus,vues}')::integer, 0) > 0 then
      s := s || jsonb_build_object('pages', (s ->> 'pages')::integer + 1);
      v_events := v_events || '{"type":"page rare"}'::jsonb;
    end if;
    v_events := v_events || jsonb_build_object('type', 'fin', 'quoi', s #> '{malus,quoi}');
    s := s || '{"malus":null}';
  end if;

  -- Without a payment, the villagers repair as the active weeks go by: one thing for three damaged, one at least; the tower and the rampart, then the most damaged.
  if jsonb_typeof(s -> 'degats') = 'object' then
    for w in select private.titan_village_monday(d) as week from unnest(v_days) d group by 1 having bool_or(d >= v_opened) and private.titan_village_monday(min(d)) > (s #>> '{degats,semaine}')::date order by 1 loop
      exit when jsonb_typeof(s -> 'degats') <> 'object';
      s := jsonb_set(s, '{degats,semaine}', to_jsonb(w.week));
      if s ->> 'pause' is not null then continue; end if;
      v_n := (s #>> '{degats,reste}')::integer - 1;
      s := jsonb_set(s, '{degats,reste}', to_jsonb(v_n));
      if v_n > 0 then continue; end if;
      for v_n in 1 .. coalesce(ceil(jsonb_array_length(s #> '{degats,choses}') / (s ->> 'equipe')::double precision)::integer, 1) loop
        exit when jsonb_typeof(s -> 'degats') <> 'object';
        v_order := private.titan_village_damage(r, s);
        v_id := coalesce((private.titan_village_first(s))[1], v_order[cardinality(v_order)]);
        if v_id <> 'cloture' and not coalesce((s #>> '{degats,sansSuite}')::boolean, false) then
          -- To be finished one day, once, whatever the number of waves.
          s := jsonb_set(s, array['rafistoles', v_id], r -> 'dette');
        end if;
        s := private.titan_village_mend(r, s, v_id);
        v_events := v_events || jsonb_build_object('type', 'entraide', 'id', v_id, 'reste', case when jsonb_typeof(s -> 'degats') = 'object' then jsonb_array_length(s #> '{degats,choses}') else 0 end);
      end loop;
    end loop;
  end if;

  -- The days that count: five a week at most, never fewer than before.
  v_counts := s -> 'comptes';
  for w in select private.titan_village_monday(d)::text as week, least((r ->> 'joursMax')::integer, count(*))::integer as n from unnest(v_days) d where d >= v_opened group by 1 loop
    v_delta := w.n - coalesce((v_counts ->> w.week)::integer, 0);
    if v_delta <= 0 then continue; end if;
    v_counts := v_counts || jsonb_build_object(w.week, w.n);
    if s ->> 'pause' is null then v_steps := v_steps + v_delta; end if;
  end loop;
  s := s || jsonb_build_object('comptes', v_counts, 'avance', v_steps);

  if s ->> 'pause' is null then
    if s #>> '{quete,etat}' = 'prise' and v_steps - (s #>> '{quete,depuis}')::integer >= (s #>> '{quete,but}')::integer then
      v_n := case when v_pays then (r #>> '{primes,quete}')::integer else 0 end;
      v_coins := v_coins + v_n;
      s := s || '{"quete":null}';
      v_events := v_events || jsonb_build_object('type', 'quete', 'n', v_n);
    end if;
    if jsonb_typeof(s -> 'quete') = 'null' and private.titan_village_level(s, 'auberge') > 0 and coalesce(v_day >= (s ->> 'visite')::date, true) then
      -- The usual number of active days of the player, one to three.
      select greatest(1, least((r ->> 'queteMax')::integer, coalesce((array_agg(l.n order by l.n))[(count(*)::integer - 1) / 2 + 1], 1))) into v_n
        from (select c.value::integer as n from jsonb_each_text(v_counts) c where c.key < v_today_week::text and c.value::integer > 0 order by c.key desc limit (r ->> 'habitude')::integer) l;
      s := s || jsonb_build_object('quete', jsonb_build_object('etat', 'offerte', 'but', v_n, 'depuis', v_steps), 'visite', v_day + (r ->> 'queteEcart')::integer);
      v_events := v_events || jsonb_build_object('type', 'aventurier', 'but', v_n);
    end if;
    -- Those who left on an expedition come back after a few active days, always with a find; so many finds make a page. After the last one, a story.
    for v_from in select x.value::integer from jsonb_array_elements_text(s -> 'expeditions') with ordinality x(value, n) where v_steps - x.value::integer >= (r #>> '{expedition,jours}')::integer order by x.n loop
      s := jsonb_set(s, '{expeditions}', (s -> 'expeditions') - (select min(x.n)::integer - 1 from jsonb_array_elements_text(s -> 'expeditions') with ordinality x(value, n) where x.value::integer = v_from));
      v_n := (s ->> 'trouvailles')::integer;
      v_events := v_events || jsonb_build_object('type', 'retour', 'trouve', v_n < (r #>> '{expedition,max}')::integer);
      if v_n < (r #>> '{expedition,max}')::integer then
        s := s || jsonb_build_object('trouvailles', v_n + 1);
        if (v_n + 1) % (r #>> '{expedition,parPage}')::integer = 0 then
          v_n := case when v_pays then (r #>> '{primes,page}')::integer else 0 end;
          v_coins := v_coins + v_n;
          v_events := v_events || jsonb_build_object('type', 'page', 'n', v_n);
        end if;
      end if;
    end loop;
  end if;

  -- The gentle price of the first damage is for that one only.
  if not coalesce((s #>> '{degats,sansSuite}')::boolean, false) then s := s || jsonb_build_object('tarif', r -> 'reparer'); end if;

  -- A game begun under an earlier rule may still carry a building standing idle: it goes away.
  if s #>> '{malus,quoi}' = 'arret' then s := s || '{"malus":null}'; end if;

  -- The villagers, always in the same order: one a day, except those who come together.
  v_n := private.titan_village_days(s);
  v_from := private.titan_village_weeks(s);
  p := (s -> 'progres') || jsonb_build_object('bouge', v_every[cardinality(v_every)]);
  for v_one in select t.value from jsonb_array_elements(r -> 'arrivees') with ordinality t(value, n) order by t.n loop
    if (p -> 'habitants') ? (v_one ->> 'id') then continue; end if;
    exit when not coalesce(v_n >= (v_one ->> 'jours')::integer, false) and not coalesce(v_from >= (v_one ->> 'semaine')::integer, false);
    exit when (p #>> array['habitants', v_one ->> 'avec']) is distinct from v_day::text and exists (select 1 from jsonb_each_text(p -> 'habitants') h where h.value = v_day::text);
    p := jsonb_set(p, array['habitants', v_one ->> 'id'], to_jsonb(v_day));
    v_events := v_events || jsonb_build_object('type', 'habitant', 'id', v_one -> 'id');
  end loop;

  s := private.titan_village_watch(r, s || jsonb_build_object('progres', p), v_day);
  p := s -> 'progres';
  a := s -> 'attaque';
  -- An absence draws nobody: the wave waits in the fog, then leaves two days to the return. A rest has its own rule and is not counted twice.
  if a ->> 'arrive' is not null and s ->> 'pause' is null then
    select greatest(max(d), (p #>> '{repos,-1,au}')::date) into v_last from unnest(v_every) d where d < v_day;
    if coalesce(v_day - v_last > (r ->> 'absence')::integer, true) and (a ->> 'arrive')::date < v_day + (r ->> 'repit')::integer then
      a := a || jsonb_build_object('arrive', v_day + (r ->> 'repit')::integer);
      p := p || '{"dit":null}';
      -- It is the wave of this week: not one more.
      if (s #>> array['comptes', v_today_week::text])::integer > 0 then p := p || jsonb_build_object('semaine', v_today_week); end if;
    end if;
    if p ->> 'dit' is null and v_day >= (a ->> 'arrive')::date - (r ->> 'preavis')::integer then
      p := p || jsonb_build_object('dit', v_day);
      v_events := v_events || jsonb_build_object('type', 'annonce', 'arrive', a -> 'arrive');
    end if;
  end if;
  return jsonb_build_object('etat', s || jsonb_build_object('pieces', v_coins, 'attaque', a, 'progres', p, 'jour', v_day), 'evenements', v_events);
end;
$function$;

-- 4. One gesture, the day of the last passage. Pure: the new state and what happened, or a refusal. Mirror of agir().
create or replace function private.titan_village_refuse(p_code text)
returns void language plpgsql immutable set search_path = '' as $function$
begin
  raise exception '%', 'VILLAGE_' || p_code using errcode = '22023';
end;
$function$;
create or replace function private.titan_village_apply(r jsonb, p_state jsonb, p_action jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $function$
declare
  s jsonb := p_state;
  v_verb text := case when jsonb_typeof(p_action) = 'object' and jsonb_typeof(p_action -> 'v') = 'string' then p_action ->> 'v' end;
  v_id text;
  v_day date := (p_state ->> 'jour')::date;
  v_week date := private.titan_village_monday(v_day);
  v_coins integer := (p_state ->> 'pieces')::integer;
  v_paused boolean := p_state ->> 'pause' is not null;
  v_event jsonb;
  v_building jsonb;
  v_level integer;
  v_rank integer;
  v_steps integer;
  v_taken integer;
  v_price integer;
  v_done integer := 0;
  v_ok boolean;
  v_new jsonb;
  v_rest jsonb;
  v_back date;
  v_calm date;
  v_things jsonb;
  v_wave jsonb;
  v_best jsonb;
  v_name text;
  v_order text[];
begin
  -- The exact shape: no unknown name, no key too many.
  if v_verb is not null and (r -> 'fermes') ? v_verb then perform private.titan_village_refuse('FERME'); end if;
  if v_verb is null or not (r -> 'gestes') ? v_verb
     or exists (select 1 from jsonb_object_keys(p_action) k where k <> 'v' and not (r #> array['gestes', v_verb]) ? k) then perform private.titan_village_refuse('INCONNU'); end if;
  if jsonb_typeof(p_action -> 'id') = 'string' then v_id := p_action ->> 'id'; end if;
  select b.value into v_building from jsonb_array_elements(r -> 'batiments') b where b.value ->> 'id' = v_id;
  if v_verb in ('batir', 'finir') and v_building is null
     or v_verb = 'reparer' and p_action ? 'id' and v_building is null and v_id is distinct from 'cloture'
     or v_verb = 'vivre' and (v_id is null or not exists (select 1 from jsonb_each(r -> 'moments') m, generate_series(1, jsonb_array_length(m.value)) k where v_id = m.key || '-' || k)) then
    perform private.titan_village_refuse('INCONNU');
  end if;
  if v_verb in ('poser', 'retirer') then
    v_id := case when jsonb_typeof(p_action -> 'piege') = 'string' then p_action ->> 'piege' end;
    if v_id is null or not (r -> 'pieges') ? v_id then perform private.titan_village_refuse('INCONNU'); end if;
  end if;
  if v_verb = 'parer' then
    if jsonb_typeof(p_action -> 'pieges') is distinct from 'array' then perform private.titan_village_refuse('INCONNU'); end if;
    v_new := p_action -> 'pieges';
    if jsonb_array_length(v_new) not between 1 and (r ->> 'piegesMax')::integer
       or exists (select 1 from jsonb_array_elements(v_new) t where jsonb_typeof(t.value) <> 'string' or not (r -> 'pieges') ? (t.value #>> '{}')) then perform private.titan_village_refuse('INCONNU'); end if;
  end if;
  if v_verb in ('acheter', 'rendre') then
    v_id := case when jsonb_typeof(p_action -> 'style') = 'string' then p_action ->> 'style' end;
    if v_id is null or not (r -> 'styles') ? v_id then perform private.titan_village_refuse('INCONNU'); end if;
  end if;

  if v_verb = 'visite' then return jsonb_build_object('etat', s, 'evenements', '[]'::jsonb); end if;
  if v_verb = 'laisser' then
    if jsonb_typeof(s -> 'degats') <> 'object' then perform private.titan_village_refuse('RIEN_A_REPARER'); end if;
    return jsonb_build_object('etat', jsonb_set(s, '{degats,laisse}', 'true'), 'evenements', '[{"type":"laisser"}]'::jsonb);
  end if;
  if v_verb = 'vivre' then
    if private.titan_village_moment(r, s, v_day) is distinct from v_id then perform private.titan_village_refuse('PAS_ENCORE'); end if;
    v_name := split_part(v_id, '-', 1);
    s := jsonb_set(s, array['progres', 'moments', v_name], jsonb_build_object('vus', coalesce((s #>> array['progres', 'moments', v_name, 'vus'])::integer, 0) + 1, 'jour', v_day));
    return jsonb_build_object('etat', jsonb_set(s, '{progres,moment}', to_jsonb(v_day)), 'evenements', jsonb_build_array(jsonb_build_object('type', 'vivre', 'id', v_id)));
  end if;

  if v_verb = 'batir' then
    v_level := private.titan_village_level(s, v_id);
    if v_level >= jsonb_array_length(v_building -> 'etapes') then perform private.titan_village_refuse('FINI'); end if;
    -- At rest, the wave waits, and what is already earned can be spent.
    if not v_paused and (s #>> '{attaque,arrive}')::date <= v_day then perform private.titan_village_refuse('ATTAQUE'); end if;
    if not private.titan_village_open(r, s, v_building) then perform private.titan_village_refuse('TROP_TOT'); end if;
    v_steps := jsonb_array_length(v_building -> 'etapes' -> v_level);
    -- An active day gives two steps. A level built in one go takes both.
    v_taken := case when v_steps = 1 then (r ->> 'parJour')::integer else 1 end;
    if private.titan_village_days(s) * (r ->> 'parJour')::integer - (s #>> '{progres,etapes}')::integer < v_taken then perform private.titan_village_refuse('BOUGER'); end if;
    v_rank := coalesce((s #>> array['progres', 'poses', v_id])::integer, 0) + 1;
    v_price := private.titan_village_step(r, s, v_building);
    if v_coins < v_price then perform private.titan_village_refuse('PIECES'); end if;
    v_new := jsonb_build_object('jour', v_day, 'prix', v_price, 'etapes', v_taken, 'avant', jsonb_build_object('pose', s #> '{progres,pose}', 'poses', s #> '{progres,poses}', 'batiments', s -> 'batiments', 'rafistoles', s -> 'rafistoles', 'degats', s -> 'degats', 'malus', s -> 'malus'));
    if v_rank = 1 then
      s := s #- array['rafistoles', v_id];
    end if;
    if (s #> '{degats,choses}') ? v_id then
      v_things := (s #> '{degats,choses}') - v_id;
      s := case when jsonb_array_length(v_things) > 0 then jsonb_set(s, '{degats,choses}', v_things) else s || '{"degats":null}' end;
    end if;
    s := jsonb_set(s, '{progres}', (s -> 'progres') || jsonb_build_object('etapes', (s #>> '{progres,etapes}')::integer + v_taken, 'pose', v_day));
    if v_rank = v_steps then s := jsonb_set(s, array['batiments', v_id], to_jsonb(v_level + 1)) #- array['progres', 'poses', v_id];
    else s := jsonb_set(s, array['progres', 'poses', v_id], to_jsonb(v_rank));
    end if;
    return jsonb_build_object('etat', s || jsonb_build_object('pieces', v_coins - v_price, 'dernier', v_new), 'evenements',
      jsonb_build_array(jsonb_build_object('type', 'batir', 'id', v_id, 'niveau', v_level + 1, 'etape', v_rank, 'sur', v_steps, 'prix', v_price, 'fini', v_rank = v_steps)));
  end if;
  if v_verb = 'annuler' then
    if (s #>> '{dernier,jour}')::date is distinct from v_day then perform private.titan_village_refuse('TROP_TARD'); end if;
    v_new := s #> '{dernier,avant}';
    s := jsonb_set(s, '{progres}', (s -> 'progres') || jsonb_build_object('pose', v_new -> 'pose', 'poses', v_new -> 'poses', 'etapes', (s #>> '{progres,etapes}')::integer - (s #>> '{dernier,etapes}')::integer))
      || (v_new - 'pose' - 'poses') || jsonb_build_object('dernier', null, 'pieces', v_coins + (s #>> '{dernier,prix}')::integer);
    if private.titan_village_level(s, 'auberge') = 0 then s := s || '{"quete":null}'; end if;
    return jsonb_build_object('etat', s, 'evenements', '[{"type":"annuler"}]'::jsonb);
  end if;

  -- A trap, for the wave that is announced. It can be taken back at its price until the wave is met.
  if v_verb = 'retirer' then
    select min(t.n)::integer - 1 into v_rank from jsonb_array_elements_text(s #> '{progres,pieges}') with ordinality t(id, n) where t.id = v_id;
    if v_rank is null then perform private.titan_village_refuse('PAS_POSE'); end if;
    v_price := (r #>> array['pieges', v_id, 'prix'])::integer;
    return jsonb_build_object('etat', (s #- array['progres', 'pieges', v_rank::text]) || jsonb_build_object('pieces', v_coins + v_price),
      'evenements', jsonb_build_array(jsonb_build_object('type', 'retirer', 'piege', v_id, 'prix', v_price)));
  end if;
  if v_verb = 'poser' then
    if v_paused then perform private.titan_village_refuse('PAUSE'); end if;
    -- From the announcement until the wave is met, never after.
    if not coalesce((s #>> '{attaque,arrive}')::date <= v_day + (r ->> 'preavis')::integer, false) then perform private.titan_village_refuse('PAS_ENCORE'); end if;
    -- Thaïs sells it from that level of her forge. A damaged forge still sells.
    if private.titan_village_level(s, 'forge') < (r #>> array['pieges', v_id, 'forge'])::integer then perform private.titan_village_refuse('FORGE'); end if;
    -- Never a coin for nothing.
    if (private.titan_village_wave(r, s, s #> '{progres,pieges}') ->> 'passent')::integer = 0 then perform private.titan_village_refuse('INUTILE'); end if;
    if jsonb_array_length(s #> '{progres,pieges}') >= (r ->> 'piegesMax')::integer then perform private.titan_village_refuse('COMPLET'); end if;
    v_price := (r #>> array['pieges', v_id, 'prix'])::integer;
    if v_coins < v_price then perform private.titan_village_refuse('PIECES'); end if;
    -- Nor for a trap that changes nothing, alone or with one more that the coins and the places still allow: as many shadows at the houses, as much damage. Mirror of utile().
    if not exists (
      with k as (select t.key as id, (t.value ->> 'prix')::integer as price from jsonb_each(r -> 'pieges') t where private.titan_village_level(s, 'forge') >= (t.value ->> 'forge')::integer),
      more as (select '[]'::jsonb as ids, 0 as n, 0 as price union all select jsonb_build_array(a.id), 1, a.price from k a
        union all select jsonb_build_array(a.id, b.id), 2, a.price + b.price from k a join k b on b.price >= a.price)
      select 1 from more m
        cross join lateral (select private.titan_village_wave(r, s, (s #> '{progres,pieges}') || m.ids) as w) without_it
        cross join lateral (select private.titan_village_wave(r, s, (s #> '{progres,pieges}') || to_jsonb(v_id) || m.ids) as w) with_it
      where jsonb_array_length(s #> '{progres,pieges}') + 1 + m.n <= (r ->> 'piegesMax')::integer and v_price + m.price <= v_coins
        and ((with_it.w ->> 'entrent')::integer < (without_it.w ->> 'entrent')::integer or jsonb_array_length(with_it.w -> 'choses') < jsonb_array_length(without_it.w -> 'choses'))
    ) then perform private.titan_village_refuse('INUTILE'); end if;
    return jsonb_build_object('etat', jsonb_set(s, '{progres,pieges}', (s #> '{progres,pieges}') || to_jsonb(v_id)) || jsonb_build_object('dernier', null, 'pieces', v_coins - v_price),
      'evenements', jsonb_build_array(jsonb_build_object('type', 'poser', 'piege', v_id, 'prix', v_price)));
  end if;
  -- « So that nothing gets through », or what saves the most: several traps at once, all or none. The list sent is the one that was shown; it is worked out again
  -- here and any other list is refused, so nothing is paid when the village has changed since. First what stops everything, at the lowest price; when nothing can,
  -- the fewest buildings damaged, at the lowest price, and at least one saved. The fence is not a building. Mirror of parer() and secours().
  if v_verb = 'parer' then
    if v_paused then perform private.titan_village_refuse('PAUSE'); end if;
    if not coalesce((s #>> '{attaque,arrive}')::date <= v_day + (r ->> 'preavis')::integer, false) then perform private.titan_village_refuse('PAS_ENCORE'); end if;
    if exists (select 1 from jsonb_array_elements_text(v_new) t(id) where private.titan_village_level(s, 'forge') < (r #>> array['pieges', t.id, 'forge'])::integer) then perform private.titan_village_refuse('FORGE'); end if;
    v_things := s #> '{progres,pieges}';
    v_wave := private.titan_village_wave(r, s, v_things);
    if (v_wave ->> 'passent')::integer = 0 then perform private.titan_village_refuse('INUTILE'); end if;
    if jsonb_array_length(v_things) + jsonb_array_length(v_new) > (r ->> 'piegesMax')::integer then perform private.titan_village_refuse('COMPLET'); end if;
    select sum((r #>> array['pieges', t.id, 'prix'])::integer)::integer into v_price from jsonb_array_elements_text(v_new) t(id);
    if v_coins < v_price then perform private.titan_village_refuse('PIECES'); end if;
    with recursive sold as (
      select t.key as id, (t.value ->> 'prix')::integer as price, row_number() over (order by (t.value ->> 'prix')::integer, t.key) as k
        from jsonb_each(r -> 'pieges') t where private.titan_village_level(s, 'forge') >= (t.value ->> 'forge')::integer),
      sets as (select jsonb_build_array(a.id) as ids, a.price, 1 as n, a.k from sold a
        union all select b.ids || to_jsonb(a.id), b.price + a.price, b.n + 1, a.k from sets b join sold a on a.k >= b.k where jsonb_array_length(v_things) + b.n < (r ->> 'piegesMax')::integer),
      tried as (select t.ids, t.price, t.n, (w.w ->> 'passent')::integer as pass, (select count(*)::integer from jsonb_array_elements_text(w.w -> 'choses') c(id) where c.id <> 'cloture') as broken
        from sets t cross join lateral (select private.titan_village_wave(r, s, v_things || t.ids) as w) w)
      select jsonb_build_object('type', 'parer', 'pieges', t.ids, 'prix', t.price, 'casses', t.broken) into v_best from tried t
        where t.pass = 0 or t.broken < (select count(*) from jsonb_array_elements_text(v_wave -> 'choses') c(id) where c.id <> 'cloture')
        order by t.pass > 0, t.broken, t.price, t.n limit 1;
    if v_best is null or (select array_agg(t.id order by t.id) from jsonb_array_elements_text(v_best -> 'pieges') t(id)) is distinct from (select array_agg(t.id order by t.id) from jsonb_array_elements_text(v_new) t(id)) then
      perform private.titan_village_refuse('INUTILE');
    end if;
    return jsonb_build_object('etat', jsonb_set(s, '{progres,pieges}', v_things || (v_best -> 'pieges')) || jsonb_build_object('dernier', null, 'pieces', v_coins - (v_best ->> 'prix')::integer),
      'evenements', jsonb_build_array(v_best));
  end if;
  if v_verb = 'regarder' then
    if v_paused then perform private.titan_village_refuse('PAUSE'); end if;
    if not coalesce((s #>> '{attaque,arrive}')::date <= v_day, false) then perform private.titan_village_refuse('PAS_ENCORE'); end if;
    return private.titan_village_meet(r, s);
  end if;
  if v_verb = 'pause' and not v_paused and (s #>> '{attaque,arrive}')::date <= v_day then
    -- The shadows are already there: that wave ends first.
    v_new := private.titan_village_meet(r, s);
    v_rest := private.titan_village_apply(r, v_new -> 'etat', p_action);
    return jsonb_build_object('etat', v_rest -> 'etat', 'evenements', (v_new -> 'evenements') || (v_rest -> 'evenements'));
  end if;

  s := s || '{"dernier":null}';
  v_event := jsonb_build_object('type', v_verb);
  if v_verb = 'reparer' then
    v_order := private.titan_village_damage(r, s);
    if cardinality(v_order) = 0 or v_id is not null and not v_id = any (v_order) then perform private.titan_village_refuse('RIEN_A_REPARER'); end if;
    -- Everything: the tower and the rampart, then from the cheapest, leaving aside what the purse cannot pay.
    v_order := case when v_id is not null then array[v_id] else private.titan_village_first(s) || array(select t.id from unnest(v_order) with ordinality t(id, k) where t.id <> all (private.titan_village_first(s)) order by t.k) end;
    v_price := 0;
    v_rank := case when v_id is null then private.titan_village_kept(r, s, v_day) else 0 end;
    foreach v_name in array v_order loop
      v_level := private.titan_village_repair(r, s, v_name);
      continue when v_price + v_level > v_coins - v_rank;
      v_price := v_price + v_level;
      s := private.titan_village_mend(r, s, v_name);
      v_done := v_done + 1;
    end loop;
    if v_done = 0 and v_rank > 0 then perform private.titan_village_refuse('RESERVE'); end if;
    if v_done = 0 then perform private.titan_village_refuse('PIECES'); end if;
    v_coins := v_coins - v_price;
    v_event := v_event || jsonb_build_object('crans', v_done, 'prix', v_price) || case when v_rank > 0 then jsonb_build_object('garde', v_rank) else '{}' end;

  elsif v_verb = 'finir' then
    if not (s -> 'rafistoles') ? v_id then perform private.titan_village_refuse('RIEN_A_REPARER'); end if;
    v_price := private.titan_village_later(r, s, v_id);
    if v_coins < v_price then perform private.titan_village_refuse('PIECES'); end if;
    v_coins := v_coins - v_price;
    s := s #- array['rafistoles', v_id];
    v_event := v_event || jsonb_build_object('id', v_id, 'prix', v_price);

  elsif v_verb = 'lever' then
    -- A pact can be broken.
    if s #>> '{malus,quoi}' is distinct from 'pacte' then perform private.titan_village_refuse('RIEN_A_LEVER'); end if;
    s := s || '{"malus":null}';
    v_event := v_event || '{"quoi":"pacte","elan":0}';

  elsif v_verb = 'pactiser' then
    if v_paused then perform private.titan_village_refuse('PAUSE'); end if;
    if private.titan_village_level(s, 'auberge') = 0 or private.titan_village_level(s, 'remparts') = 0 or not private.titan_village_may(r, s, 'pacte')
       or v_day < (s ->> 'pacte')::date + (r #>> '{malus,pacte,ecart}')::integer then perform private.titan_village_refuse('PAS_DE_PACTE'); end if;
    s := private.titan_village_hinder(r, s, 'pacte', v_day) || jsonb_build_object('pacte', v_day);

  elsif v_verb = 'pause' then
    if v_paused then perform private.titan_village_refuse('PAUSE'); end if;
    -- The village rests, whatever the reason: it does not know it. No coin, no wave, no repair that goes on, no pact that wears out. The day itself still
    -- counts when the player had already moved.
    s := s || jsonb_build_object('pause', v_day, 'progres', (s -> 'progres') || jsonb_build_object(
      'repos', (s #> '{progres,repos}') || jsonb_build_object('le', v_day, 'du', case when s #>> '{progres,bouge}' = v_day::text then v_day + 1 else v_day end, 'au', null),
      'pacte', case when s #>> '{malus,quoi}' = 'pacte' then s -> 'malus' else s #> '{progres,pacte}' end),
      'malus', case when s #>> '{malus,quoi}' = 'pacte' then 'null' else s -> 'malus' end);
  elsif v_verb = 'reprendre' then
    if not v_paused then perform private.titan_village_refuse('PAS_EN_PAUSE'); end if;
    s := s || '{"pause":null}';
    v_new := s -> 'progres';
    v_rest := v_new #> '{repos,-1}';
    v_done := v_day - (v_rest ->> 'le')::date;
    if jsonb_typeof(v_new -> 'pacte') = 'object' then
      s := s || jsonb_build_object('malus', (v_new -> 'pacte') || jsonb_build_object('fin', (v_new #>> '{pacte,fin}')::date + v_done));
      v_new := v_new || '{"pacte":null}';
    end if;
    if v_done = 0 then
      -- The same day: nothing happened.
      s := s || jsonb_build_object('progres', v_new || jsonb_build_object('repos', (v_new -> 'repos') - (-1)));
      v_event := v_event || jsonb_build_object('pieces', v_day);
    else
      -- The coins come back with the player, five days at least after the button: resting between two sessions must gain nothing. The wave steps back once.
      v_back := greatest(v_day, (v_rest ->> 'le')::date + (r ->> 'sansPieces')::integer);
      v_ok := v_done > (r ->> 'long')::integer;
      v_calm := v_back + (case when v_ok then r ->> 'reportLong' else r ->> 'report' end)::integer;
      v_new := jsonb_set(v_new, '{repos,-1,au}', to_jsonb(v_back)) || '{"dit":null}';
      if s #>> '{attaque,arrive}' is null then
        v_new := v_new || jsonb_build_object('calme', v_calm, 'long', v_ok);
        v_event := v_event || jsonb_build_object('pieces', v_back, 'vague', v_calm);
      else
        if v_new ->> 'normale' is not null then s := jsonb_set(s, '{attaque,arrive}', to_jsonb(greatest(v_back, (s #>> '{attaque,arrive}')::date)));
        elsif (s #>> '{attaque,arrive}')::date < v_calm then
          v_new := v_new || jsonb_build_object('normale', case when v_ok then to_jsonb(v_calm) else s #> '{attaque,arrive}' end);
          s := jsonb_set(s, '{attaque,arrive}', to_jsonb(v_calm));
          if v_ok then v_new := v_new || jsonb_build_object('semaine', private.titan_village_monday(v_calm)); end if;
        end if;
        v_event := v_event || jsonb_build_object('pieces', v_back, 'vague', s #> '{attaque,arrive}');
      end if;
      s := s || jsonb_build_object('progres', v_new);
    end if;

  elsif v_verb = 'partir' then
    if v_paused then perform private.titan_village_refuse('PAUSE'); end if;
    if jsonb_array_length(s -> 'expeditions') >= (r #> '{expedition,partis}' ->> private.titan_village_level(s, 'ecurie'))::integer then perform private.titan_village_refuse('PERSONNE_DE_LIBRE'); end if;
    s := jsonb_set(s, '{expeditions}', (s -> 'expeditions') || (s -> 'avance'));

  elsif v_verb = 'accepter' then
    if v_paused then perform private.titan_village_refuse('PAUSE'); end if;
    if s #>> '{quete,etat}' is distinct from 'offerte' then perform private.titan_village_refuse('PAS_DE_QUETE'); end if;
    s := jsonb_set(s, '{quete}', (s -> 'quete') || jsonb_build_object('etat', 'prise', 'depuis', s -> 'avance'));
  elsif v_verb = 'refuser' then
    if jsonb_typeof(s -> 'quete') <> 'object' then perform private.titan_village_refuse('PAS_DE_QUETE'); end if;
    s := s || '{"quete":null}';

  elsif v_verb = 'acheter' then
    v_price := (r #>> array['styles', v_id])::integer;
    v_level := (r -> 'etal' ->> private.titan_village_level(s, 'marche'))::integer;
    -- The same stall for everybody, a new one each week; the colours are always there.
    if v_id not like 'couleur-%' then
      v_rank := (v_week - date '1970-01-01' + 3) / 7;
      v_ok := v_level > 0 and exists (select 1 from jsonb_array_elements_text(r -> 'tournants') with ordinality t(id, n)
        where t.id = v_id and (t.n - 1) / v_level = v_rank % ceil(jsonb_array_length(r -> 'tournants')::numeric / v_level)::integer);
      if not v_ok then perform private.titan_village_refuse('PAS_EN_VENTE'); end if;
    end if;
    if (s -> 'styles') ? v_id then perform private.titan_village_refuse('DEJA_A_TOI'); end if;
    if v_coins < v_price then perform private.titan_village_refuse('PIECES'); end if;
    v_coins := v_coins - v_price;
    s := jsonb_set(s, array['styles', v_id], jsonb_build_object('jour', v_day, 'prix', v_price));
    v_event := v_event || jsonb_build_object('style', v_id, 'prix', v_price);
  elsif v_verb = 'rendre' then
    if not (s -> 'styles') ? v_id then perform private.titan_village_refuse('PAS_A_TOI'); end if;
    if v_day > (s #>> array['styles', v_id, 'jour'])::date + (r ->> 'rendre')::integer or (s -> 'rendus') ? v_id then perform private.titan_village_refuse('TROP_TARD'); end if;
    v_coins := v_coins + (s #>> array['styles', v_id, 'prix'])::integer;
    s := (s #- array['styles', v_id]) || jsonb_build_object('rendus', (s -> 'rendus') || to_jsonb(v_id));
  else
    perform private.titan_village_refuse('INCONNU');
  end if;
  if not coalesce((s #>> '{degats,sansSuite}')::boolean, false) then s := s || jsonb_build_object('tarif', r -> 'reparer'); end if;
  return jsonb_build_object('etat', s || jsonb_build_object('pieces', v_coins), 'evenements', jsonb_build_array(v_event));
end;
$function$;

-- 5. The village of an account. The coins are read from the profile under its lock, given to the rules, and written back: there is no second balance.
create or replace function private.titan_village_sessions(p_user uuid, p_today date)
returns jsonb language sql stable security definer set search_path = '' as $function$
  -- « cree » is the day the session was added, on the clock of the player: the village only counts what was added since it opened. « avant »: whether it was
  -- paid in credits, as its own line says. Neither a clock moved afterwards nor a date written in the middle of a day makes it paid twice, or never.
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('jour', c.day, 'minutes', c.minutes, 'cree', (l.created_at at time zone z.zone)::date,
      'avant', public.titan_numeric_from_json(l.details, 'creditRatio') > 0))), '[]')
    from (select private.titan_user_zone(p_user) as zone) z
    cross join private.titan_counted_sessions(p_user, (private.titan_village_monday(p_today - 120) - 1)::timestamp at time zone 'UTC', now() + interval '1 day', '-infinity') c
    join public.training_logs l on l.id = c.log_id;
$function$;

create or replace function private.titan_village_write(p_user uuid, p_kind text, p_action_id uuid, p_action jsonb, p_told jsonb, p_state jsonb, p_before integer)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  v_after integer := (p_state ->> 'pieces')::integer;
  v_kept integer;
  v_image jsonb := private.titan_village_image(p_state);
  v_before jsonb := (select private.titan_village_image(state) from private.village_state where user_id = p_user);
begin
  update private.village_state set state = p_state - 'pieces', updated_at = now() where user_id = p_user;
  if v_after <> p_before then
    update public.profiles set credits = v_after where id = p_user returning credits into v_kept;
    -- The guard of the profiles may keep the former balance without a word: then nothing of this happened.
    if v_kept is distinct from v_after then raise exception 'VILLAGE_BALANCE' using errcode = '55000'; end if;
  end if;
  if p_kind = 'act' or v_after <> p_before or p_told <> '[]'::jsonb or v_image <> v_before then
    insert into private.village_events (user_id, action_id, kind, action, told, delta, balance, day, rules, image)
      values (p_user, p_action_id, p_kind, p_action, p_told, v_after - p_before, v_after, (p_state ->> 'jour')::date, (p_state ->> 'regles')::integer, v_image);
  end if;
end;
$function$;

-- Opens the village the first time, then reads the journal up to a day. Gives the state with its coins. The caller holds the lock of the profile.
-- p_opened and p_seed: from a person who started without an account. Thirty days back at most, and only days that really were active count.
-- From the day of the coins, sessions give nothing else: whoever trains before looking at the Aventure tab finds a village opened the day their first
-- session was saved since that day, as far as the journal is read again. Its weeks are paid as if they had been there.
create or replace function private.titan_village_turn(p_user uuid, p_day date, p_opened date default null, p_seed integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  v_today date := private.titan_user_today(p_user);
  v_coins integer := (select coalesce(credits, 0) from public.profiles where id = p_user);
  v_rules jsonb;
  v_state jsonb;
  v_before jsonb;
  v_turn jsonb;
begin
  select state into v_state from private.village_state where user_id = p_user for update;
  if not found then
    select rules into strict v_rules from private.village_rules order by version desc limit 1;
    p_opened := greatest(least(coalesce(p_opened, v_today), v_today), v_today - 30);
    p_opened := least(p_opened, (select min((x ->> 'cree')::date) from private.village_settings s, jsonb_array_elements(private.titan_village_sessions(p_user, v_today)) x
      where s.paid_from is not null and not coalesce((x ->> 'avant')::boolean, (x ->> 'cree')::date < s.paid_from) and (x ->> 'cree')::date >= v_today - (v_rules ->> 'relecture')::integer));
    v_state := ((v_rules -> 'neuve') - 'pieces') || jsonb_build_object('ouvert', p_opened, 'jour', p_opened,
      'graine', case when p_seed >= 0 then p_seed else floor(random() * 2147483647)::integer end);
    insert into private.village_state (user_id, state) values (p_user, v_state);
    -- The seed too: with it, the journal alone tells the whole story.
    insert into private.village_events (user_id, kind, action, delta, balance, day, rules, image)
      values (p_user, 'start', jsonb_build_object('graine', v_state -> 'graine'), 0, v_coins, p_opened, (v_state ->> 'regles')::integer, private.titan_village_image(v_state));
  else
    select rules into strict v_rules from private.village_rules where version = (v_state ->> 'regles')::integer;
  end if;
  v_before := v_state;
  v_state := v_state || jsonb_build_object('pieces', v_coins, 'paye', (select paid_from from private.village_settings));
  v_turn := private.titan_village_advance(v_rules, v_state, private.titan_village_sessions(p_user, v_today), least(coalesce(p_day, v_today), v_today));
  v_state := v_turn -> 'etat';
  if v_state - 'pieces' <> v_before or (v_state ->> 'pieces')::integer <> v_coins then
    perform private.titan_village_write(p_user, 'day', null, '{}', v_turn -> 'evenements', v_state, v_coins);
  end if;
  return v_state;
end;
$function$;

create or replace function private.titan_village_view(p_user uuid, p_state jsonb)
returns jsonb language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object('version', 1, 'today', private.titan_user_today(p_user), 'state', p_state, 'seen', v.seen, 'convalescence', (select c.since from private.convalescence c where c.user_id = p_user))
    from private.village_state v where v.user_id = p_user;
$function$;

create or replace function private.titan_village_memory_view(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object(
    'lettres', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', m.id, 'jour', m.day, 'choix', m.choice)) order by m.day, m.id) filter (where m.kind = 'lettre'), '[]'),
    'longs', coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'jour', m.day) order by m.day, m.id) filter (where m.kind = 'long'), '[]'),
    'pages', coalesce(jsonb_agg(m.id order by m.id) filter (where m.kind = 'page'), '[]'),
    'bilans', coalesce(jsonb_agg(m.id order by m.id) filter (where m.kind = 'bilan'), '[]'),
    'masques', coalesce(jsonb_agg(m.id order by m.day, m.id) filter (where m.kind = 'masque'), '[]'))
    from private.village_memory m where m.user_id = p_user;
$function$;

create or replace function private.titan_village_enter()
returns uuid language plpgsql security definer set search_path = '' as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.village') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = u and is_suspended is not true for update;
  if not found then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return u;
end;
$function$;

-- 6. The functions a player calls.
create or replace function public.titan_village_v1(p_opened date default null, p_seed integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  u uuid := private.titan_village_enter();
  v_state jsonb;
begin
  -- Somebody who comes with gestures made without an account is not taken to today yet: the gestures, sent next, each say their day.
  v_state := private.titan_village_turn(u, case when not exists (select 1 from private.village_state where user_id = u) then p_opened end, p_opened, p_seed);
  return private.titan_village_view(u, v_state);
end;
$function$;

create or replace function public.titan_village_act_v1(p_action_id uuid, p_action jsonb, p_day date default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  u uuid := private.titan_village_enter();
  v_known private.village_events;
  v_state jsonb;
  v_result jsonb;
begin
  if p_action_id is null or jsonb_typeof(p_action) is distinct from 'object' or octet_length(p_action::text) > 400 then
    raise exception 'VILLAGE_INCONNU' using errcode = '22023';
  end if;
  -- The same gesture sent twice (a lost answer, an old tab) gives the same result once.
  select * into v_known from private.village_events where user_id = u and action_id = p_action_id;
  if found then
    if v_known.action <> p_action then raise exception 'EVENT_CONTENT_CONFLICT' using errcode = '22023'; end if;
    select state into strict v_state from private.village_state where user_id = u;
    return private.titan_village_view(u, v_state || jsonb_build_object('pieces', (select coalesce(credits, 0) from public.profiles where id = u))) || jsonb_build_object('replayed', true, 'told', v_known.told);
  end if;
  perform private.titan_rate_limit(u, 'village_act', 600);
  v_state := private.titan_village_turn(u, p_day);
  v_result := private.titan_village_apply((select rules from private.village_rules where version = (v_state ->> 'regles')::integer), v_state, p_action);
  perform private.titan_village_write(u, 'act', p_action_id, p_action, v_result -> 'evenements', v_result -> 'etat', (v_state ->> 'pieces')::integer);
  -- The village back at work: the date of the convalescence has no more use.
  if p_action ->> 'v' = 'reprendre' then delete from private.convalescence where user_id = u; end if;
  return private.titan_village_view(u, v_result -> 'etat') || jsonb_build_object('replayed', false, 'told', v_result -> 'evenements');
end;
$function$;

-- « Une blessure ? » and « Je reprends ». Without an argument: only reads. On: the village rests, by the same rule as any rest (no wave, no coin). Off, or the
-- agreement taken back: the date is erased and the village goes on. Asked twice, it changes nothing the second time. The date is health data: only an account
-- that has declared 15 or more agrees to it alone. The others have the ordinary rest of the village, which asks for no reason; ending is open to all.
create or replace function public.titan_convalescence_v1(p_on boolean default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  u uuid := private.titan_village_enter();
  v_state jsonb;
  v_result jsonb;
  v_action jsonb := jsonb_build_object('v', case when p_on then 'pause' else 'reprendre' end);
begin
  if p_on is null then return jsonb_build_object('convalescence', (select since from private.convalescence where user_id = u)); end if;
  if p_on and (select a.raw_user_meta_data ->> 'age_band' from auth.users a where a.id = u) is distinct from '15+' then raise exception 'AGE_REQUIRED' using errcode = '42501'; end if;
  -- Counted with the other gestures of the village: no trace says that it was this one.
  perform private.titan_rate_limit(u, 'village_act', 600);
  v_state := private.titan_village_turn(u, null);
  if p_on then insert into private.convalescence (user_id, since) values (u, (v_state ->> 'jour')::date) on conflict (user_id) do nothing;
  else delete from private.convalescence where user_id = u; end if;
  if p_on = (v_state ->> 'pause' is not null) then return private.titan_village_view(u, v_state) || '{"told":[]}'; end if;
  v_result := private.titan_village_apply((select rules from private.village_rules where version = (v_state ->> 'regles')::integer), v_state, v_action);
  perform private.titan_village_write(u, 'act', gen_random_uuid(), v_action, v_result -> 'evenements', v_result -> 'etat', (v_state ->> 'pieces')::integer);
  return private.titan_village_view(u, v_result -> 'etat') || jsonb_build_object('told', v_result -> 'evenements');
end;
$function$;

-- What has been seen on one device, joined to what the others have seen: the latest day of each small thing, the first day each change was seen, the last forty sentences. Names
-- and dates only: a sentence is kept by its name, never by its words.
create or replace function public.titan_village_seen_v1(p_seen jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  u uuid := private.titan_village_enter();
  v_old jsonb;
  v_new jsonb := '{}';
  v_key text;
begin
  if jsonb_typeof(p_seen) is distinct from 'object' or octet_length(p_seen::text) > 32768 then raise exception 'VILLAGE_INCONNU' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_object_keys(p_seen) k where k not in ('vues', 'changes', 'inedit', 'dites'))
     or coalesce(jsonb_typeof(p_seen -> 'vues'), 'object') <> 'object' or coalesce(jsonb_typeof(p_seen -> 'changes'), 'object') <> 'object' or coalesce(jsonb_typeof(p_seen -> 'dites'), 'array') <> 'array' then
    raise exception 'VILLAGE_INCONNU' using errcode = '22023';
  end if;
  select seen into v_old from private.village_state where user_id = u for update;
  if not found then raise exception 'VILLAGE_INCONNU' using errcode = '22023'; end if;
  perform private.titan_rate_limit(u, 'village_seen', 300);
  foreach v_key in array array['vues', 'changes'] loop
    if exists (select 1 from jsonb_each(coalesce(p_seen -> v_key, '{}')) x where x.key !~ '^[a-z0-9-]{1,40}$' or jsonb_typeof(x.value) <> 'string' or x.value #>> '{}' !~ '^20[0-9]{2}-[01][0-9]-[0-3][0-9]$') then
      raise exception 'VILLAGE_INCONNU' using errcode = '22023';
    end if;
    v_new := v_new || jsonb_build_object(v_key, (select coalesce(jsonb_object_agg(m.key, m.day), '{}') from (
      select x.key, case v_key when 'changes' then min(x.day) else max(x.day) end as day from (select key, value as day from jsonb_each_text(coalesce(v_old -> v_key, '{}')) union all select key, value from jsonb_each_text(coalesce(p_seen -> v_key, '{}'))) x
        group by x.key order by 2 desc, x.key limit 400) m));
  end loop;
  if p_seen ->> 'inedit' !~ '^20[0-9]{2}-[01][0-9]-[0-3][0-9]$'
     or exists (select 1 from jsonb_array_elements(coalesce(p_seen -> 'dites', '[]')) d where jsonb_typeof(d.value) <> 'string' or d.value #>> '{}' !~ '^[a-z]{1,20}/[a-z-]{1,40}/[a-z0-9]{1,10}$') then
    raise exception 'VILLAGE_INCONNU' using errcode = '22023';
  end if;
  v_new := v_new || jsonb_build_object('inedit', greatest(p_seen ->> 'inedit', v_old ->> 'inedit'),
    'dites', case when jsonb_array_length(coalesce(p_seen -> 'dites', '[]')) = 0 then coalesce(v_old -> 'dites', '[]')
      else (select jsonb_agg(x.value order by x.n) from (select value, n from jsonb_array_elements(p_seen -> 'dites') with ordinality d(value, n) order by n desc limit 40) x) end);
  update private.village_state set seen = v_new where user_id = u and seen <> v_new;
  return v_new;
end;
$function$;

-- The memory of the village: letters, long phrases, album pages, monthly reports, and what the tree hides. Without an argument: only reads. A letter, a page or
-- a report is received with TITAN+ alone, and stays when TITAN+ ends; without it, a new one is left out and nothing is refused. The first letter kept for a day
-- stays, and so does the first answer. Same table of rights as tools/grand-jeu/memoire/acces.mjs.
create or replace function public.titan_village_memory_v1(p_add jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  u uuid := private.titan_village_enter();
  v_plus boolean;
  v_today date := private.titan_user_today(u);
  v_day constant text := '^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$';
  v_name constant text := '^[a-z0-9][a-z0-9/-]{0,59}$';
  v_date date;
  v_hidden constant text := '^(seance [A-Za-z0-9_:-]{1,64}|village [a-z0-9-]{1,40})$';
  x record;
begin
  select p.is_elite is true and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at > now()) into v_plus from public.profiles p where p.id = u;
  if p_add is not null then
    if jsonb_typeof(p_add) <> 'object' or octet_length(p_add::text) > 32768 or not exists (select 1 from private.village_state where user_id = u)
       or exists (select 1 from jsonb_each(p_add) e where e.key not in ('lettres', 'longs', 'pages', 'bilans', 'masquer', 'remettre') or jsonb_typeof(e.value) <> 'array') then
      raise exception 'VILLAGE_INCONNU' using errcode = '22023';
    end if;
    if (select coalesce(sum(jsonb_array_length(e.value)), 0) from jsonb_each(p_add) e) > 200
       or exists (select 1 from jsonb_each(p_add) e cross join jsonb_array_elements(e.value) i(v) where case
         when e.key in ('lettres', 'longs') then jsonb_typeof(i.v) <> 'object' or exists (select 1 from jsonb_each(case jsonb_typeof(i.v) when 'object' then i.v else '{}' end) k where jsonb_typeof(k.value) <> 'string')
           or coalesce(i.v ->> 'id' !~ v_name, true) or coalesce(i.v ->> 'jour' !~ v_day, true) or i.v ->> 'choix' !~ '^[a-z]{1,7}$'
           or i.v - 'id' - 'jour' - case e.key when 'lettres' then 'choix' else 'id' end <> '{}'
         when jsonb_typeof(i.v) <> 'string' then true
         when e.key = 'pages' then i.v #>> '{}' !~ v_day
         when e.key = 'bilans' then i.v #>> '{}' !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'
         else i.v #>> '{}' !~ v_hidden end) then
      raise exception 'VILLAGE_INCONNU' using errcode = '22023';
    end if;
    perform private.titan_rate_limit(u, 'village_memory', 300);
    if (select count(*) from private.village_memory where user_id = u) > 20000 then raise exception 'VILLAGE_COMPLET' using errcode = '22023'; end if;
    -- 'YYYY-02-30' has the shape of a day and is none: to_date would move it, a cast refuses it.
    begin
      for x in select e.key, i.v from jsonb_each(p_add) e cross join jsonb_array_elements(e.value) i(v) loop
        v_date := case x.key when 'lettres' then least((x.v ->> 'jour')::date, v_today) when 'longs' then least((x.v ->> 'jour')::date, v_today) when 'pages' then (x.v #>> '{}')::date
          when 'bilans' then ((x.v #>> '{}') || '-01')::date else v_today end;
        if x.key = 'lettres' then
          if v_plus then
            insert into private.village_memory values (u, 'lettre', x.v ->> 'id', v_date, x.v ->> 'choix') on conflict do nothing;
          end if;
          update private.village_memory set choice = x.v ->> 'choix' where user_id = u and kind = 'lettre' and id = x.v ->> 'id' and choice is null and x.v ? 'choix';
        elsif x.key = 'longs' then
          insert into private.village_memory values (u, 'long', x.v ->> 'id', v_date) on conflict do nothing;
        elsif x.key = 'pages' and v_plus then
          insert into private.village_memory values (u, 'page', x.v #>> '{}', v_date) on conflict do nothing;
        elsif x.key = 'bilans' and v_plus then
          insert into private.village_memory values (u, 'bilan', x.v #>> '{}', v_date) on conflict do nothing;
        elsif x.key = 'masquer' then
          insert into private.village_memory values (u, 'masque', x.v #>> '{}', v_date) on conflict do nothing;
        elsif x.key = 'remettre' then
          delete from private.village_memory where user_id = u and kind = 'masque' and id = x.v #>> '{}';
        end if;
      end loop;
    exception when datetime_field_overflow then raise exception 'VILLAGE_INCONNU' using errcode = '22023';
    end;
  end if;
  return private.titan_village_memory_view(u) || jsonb_build_object('plus', v_plus);
end;
$function$;

-- The story of one's own village, and of nobody else's. after: how many lines this device already has; the journal only grows, so a page never moves.
create or replace function public.titan_village_journal_v1(p_after integer default 0, p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  u uuid := private.titan_village_enter();
  v_after integer := greatest(0, coalesce(p_after, 0));
  v_limit integer := least(200, greatest(1, coalesce(p_limit, 100)));
  v_lines jsonb;
  v_total integer;
begin
  perform private.titan_rate_limit(u, 'village_journal', 300);
  select count(*)::integer into v_total from private.village_events where user_id = u;
  select coalesce(jsonb_agg(jsonb_build_object('day', e.day, 'kind', e.kind, 'action', e.action, 'told', e.told, 'rules', e.rules, 'image', e.image) order by e.id), '[]') into v_lines
    from (select * from private.village_events where user_id = u order by id offset v_after limit v_limit) e;
  return jsonb_build_object('version', 1, 'after', v_after, 'total', v_total, 'lines', v_lines);
end;
$function$;

-- 7. The account export keeps every previous section and adds the village.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_village_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_village_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $function$
  select private.titan_export_extras_before_village_v1(p_uid) || jsonb_build_object('village', jsonb_build_object(
    'village', (select to_jsonb(s) - 'user_id' from private.village_state s where s.user_id = p_uid),
    'convalescence', (select c.since from private.convalescence c where c.user_id = p_uid),
    'memory', private.titan_village_memory_view(p_uid),
    'events', coalesce((select jsonb_agg(to_jsonb(e) - 'user_id' - 'id' order by e.id) from private.village_events e where e.user_id = p_uid), '[]'::jsonb)));
$function$;

revoke all on function private.titan_village_event_guard(), private.titan_village_date_guard(), private.titan_village_monday(date), private.titan_village_round(double precision), private.titan_village_mul(bigint, bigint), private.titan_village_draw(bigint, integer),
  private.titan_village_level(jsonb, text), private.titan_village_repair(jsonb, jsonb, text), private.titan_village_later(jsonb, jsonb, text), private.titan_village_damage(jsonb, jsonb),
  private.titan_village_first(jsonb), private.titan_village_open(jsonb, jsonb, jsonb), private.titan_village_step(jsonb, jsonb, jsonb), private.titan_village_kept(jsonb, jsonb, date), private.titan_village_wait(jsonb, jsonb, jsonb), private.titan_village_mend(jsonb, jsonb, text), private.titan_village_weeks(jsonb), private.titan_village_days(jsonb), private.titan_village_may(jsonb, jsonb, text),
  private.titan_village_hinder(jsonb, jsonb, text, date, jsonb), private.titan_village_wave(jsonb, jsonb, jsonb), private.titan_village_watch(jsonb, jsonb, date), private.titan_village_meet(jsonb, jsonb), private.titan_village_unpaid(jsonb, date), private.titan_village_moment(jsonb, jsonb, date), private.titan_village_advance(jsonb, jsonb, jsonb, date),
  private.titan_village_refuse(text), private.titan_village_apply(jsonb, jsonb, jsonb), private.titan_village_sessions(uuid, date), private.titan_village_write(uuid, text, uuid, jsonb, jsonb, jsonb, integer),
  private.titan_village_turn(uuid, date, date, integer), private.titan_village_view(uuid, jsonb), private.titan_village_image(jsonb), private.titan_village_memory_view(uuid), private.titan_village_enter(), private.titan_export_extras_before_village_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
revoke all on function public.titan_village_memory_v1(jsonb), public.titan_convalescence_v1(boolean), public.titan_village_journal_v1(integer, integer), public.titan_village_v1(date, integer), public.titan_village_act_v1(uuid, jsonb, date), public.titan_village_seen_v1(jsonb) from public, anon, authenticated;
grant execute on function public.titan_village_memory_v1(jsonb), public.titan_convalescence_v1(boolean), public.titan_village_journal_v1(integer, integer), public.titan_village_v1(date, integer), public.titan_village_act_v1(uuid, jsonb, date), public.titan_village_seen_v1(jsonb) to authenticated;

-- 8. An announcement of the administration in three languages: { en: { title, message, cta_label }, de: { … } }. French stays in the columns of the row, and
-- the applications read it when a language is missing. The page « Annonces » writes it with the function it already uses (titan_admin_upsert_row_v1); who may
-- read or write a row does not change.
alter table public.announcements add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.announcements drop constraint if exists announcements_translations_shape;
alter table public.announcements add constraint announcements_translations_shape check (
  case when jsonb_typeof(translations) = 'object' then translations - array['en', 'de'] = '{}'::jsonb and octet_length(translations::text) <= 12000
    and coalesce(jsonb_typeof(translations -> 'en'), 'object') = 'object' and coalesce(jsonb_typeof(translations -> 'de'), 'object') = 'object' else false end);

-- 9. The numbers, written by tools/build-village.mjs from tools/grand-jeu/. A published version never changes: a village keeps the one it began with.
-- BEGIN GENERATED SEED (tools/build-village.mjs)
insert into private.village_rules (version, rules) values (1, $village${"version":1,
"neuve":{"v":1,"graine":0,"ouvert":null,"pieces":0,"premier":160,"tarif":[60,90,130,220],"entraide":[1,1,1,1],"dabord":["tour","remparts"],"equipe":3,"isaure":null,"livre":{},"acquis":{},"comptes":{},"avance":0,"batiments":{},"chantier":null,"dernier":null,"degats":null,"attaque":{"faites":0,"depuis":0,"arrive":null,"finie":null},"connus":[],"quete":null,"visite":null,"expeditions":[],"trouvailles":0,"styles":{},"rendus":[],"pause":null,"rafistoles":{},"caravane":{"acquises":[],"livre":{},"total":0,"choisies":0,"planches":0,"renseigne":false,"voyageurs":0,"trouvailles":{}},"permis":["pacte"],"malus":null,"pacte":null,"pages":0,"progres":{"poses":{},"etapes":0,"pose":null,"habitants":{},"semaine":null,"dit":null,"pieges":[],"abime":false,"bouge":null,"repos":[],"calme":null,"long":false,"normale":null,"suite":null,"pacte":null,"moments":{},"moment":null},"regles":1,"paye":null,"jour":null},
"gestes":{"visite":[],"batir":["id"],"annuler":[],"regarder":[],"poser":["piege"],"parer":["pieges"],"retirer":["piege"],"reparer":["id"],"laisser":[],"finir":["id"],"vivre":["id"],"accepter":[],"refuser":[],"partir":[],"acheter":["style"],"rendre":["style"],"lever":[],"pactiser":[],"pause":[],"reprendre":[]},
"fermes":["choisir","accueillir"],
"elan":[0,6,10,12,13,14],
"parElan":20,
"accueil":14,
"retard":30,
"relecture":120,
"actif":10,
"joursMax":5,
"primes":{"vague":10,"quete":60,"page":40},
"expedition":{"jours":3,"partis":[0,1,1,2],"parPage":4,"max":24},
"batiments":[{"id":"tour","ouvre":null,"etapes":[[70],[90,90,90,90,90,90,90,120],[100,100,100,100,100,100,100,100,100,100,100,100,100,130]]},{"id":"remparts","ouvre":null,"etapes":[[110],[110,110,110,110,110,110,110,80],[120,120,120,120,120,120,120,120,120,120,120,120,120,90]]},{"id":"auberge","ouvre":null,"etapes":[[130],[100,100,100,100,100,100,100,110],[100,100,100,100,100,100,100,100,100,100,100,100,100,80]]},{"id":"forge","ouvre":{"habitant":"thais"},"etapes":[[160],[120,120,120,120,120,120,120,120],[120,120,120,120,120,120,120,120,120,120,120,120,120,130]]},{"id":"ecurie","ouvre":{"habitant":"tomaz"},"etapes":[[180],[110,110,110,110,110,110,110,140],[110,110,110,110,110,110,110,110,110,110,110,110,110,70]]},{"id":"infirmerie","ouvre":{"habitant":"solene"},"etapes":[[200],[110,110,110,110,110,110,110,100],[100,100,100,100,100,100,100,100,100,100,100,100,100,100]]},{"id":"renard","ouvre":{"batiment":"ecurie"},"etapes":[[230],[100,100,100,100,100,100,100,110],[100,100,100,100,100,100,100,100,100,100,100,100,100,40]]},{"id":"marche","ouvre":{"habitant":"cyprien"},"etapes":[[250],[120,120,120,120,120,120,120,100],[110,110,110,110,110,110,110,110,110,110,110,110,110,40]]},{"id":"four","ouvre":{"habitant":"basile"},"etapes":[[80,80,80,80]]},{"id":"moulin","ouvre":{"batiment":"four"},"etapes":[[110,110,110,90]]},{"id":"scene","ouvre":{"habitant":"maia"},"etapes":[[130,130,130,130]]}],
"niveauxAvant":[0,2,8],
"premiere":4,
"preavis":2,
"chantierDabord":7,
"souffle":4,
"absence":7,
"repit":2,
"sansPieces":5,
"parJour":2,
"suite":5,
"report":3,
"long":14,
"reportLong":7,
"tailles":[3,3,3,3,8.496358,11.33092,13.62546,15.627314,17.436336,19.105185,20.66582,22.139429,23.540948,24.881394,26.169176,27.410896,28.611852,29.776376,30.908066,32.009949,33.084606,34.134255,35.160822,36.165991,37.151246,38.117904,39.067138,40],
"ombres":[3,40],
"varie":0.25,
"grande":{"des":8,"toutes":4,"force":2.3},
"feu":3,
"tour":[0,4,12,21],
"rempart":[0,3,10,16],
"forge":[1,1.1,1.2,1.3],
"pieges":{"lanternes":{"prix":50,"part":0.4,"forge":1},"clochettes":{"prix":85,"part":0.7,"forge":1},"braises":{"prix":140,"part":1.1,"forge":2}},
"piegesMax":3,
"reparer":[60,90,130,220],
"reparerPremiere":80,
"remise":[0,0.2,0.35,0.5],
"plusTard":2,
"dette":0.5,
"queteEcart":14,
"queteMax":3,
"habitude":6,
"malus":{"pacte":{"jours":21,"ecart":56}},
"semainesSans":4,
"styles":{"couleur-1":100,"couleur-2":100,"couleur-3":100,"couleur-4":100,"couleur-5":100,"couleur-6":100,"couleur-7":100,"couleur-8":100,"couleur-9":100,"couleur-10":100,"couleur-11":100,"couleur-12":100,"renard-1":140,"renard-2":140,"renard-3":140,"renard-4":140,"cape-1":430,"cape-2":430,"cape-3":430,"cape-4":430},
"etal":[0,2,4,8],
"tournants":["renard-1","cape-1","renard-2","cape-2","renard-3","cape-3","renard-4","cape-4"],
"rendre":7,
"arrivees":[{"id":"isaure","jours":0},{"id":"joren","jours":0,"avec":"isaure"},{"id":"marthe","jours":2},{"id":"lison","jours":3},{"id":"tomaz","jours":6,"semaine":3},{"id":"ruben","semaine":4},{"id":"nine","semaine":4,"avec":"ruben"},{"id":"thais","semaine":6},{"id":"odile","semaine":11},{"id":"solene","semaine":15},{"id":"cyprien","semaine":19},{"id":"sacha","semaine":24},{"id":"basile","semaine":29},{"id":"gil","semaine":34},{"id":"maia","semaine":39},{"id":"anselme","semaine":44}],
"moments":{"isaure":[{"avec":[]},{"avec":[]},{"avec":["joren"]},{"avec":["odile"]},{"avec":["tomaz"]},{"avec":["nine"]}],"joren":[{"avec":[]},{"avec":["marthe"]},{"avec":["lison"]},{"avec":["odile"]},{"avec":["sacha"]},{"avec":["anselme"]}],"marthe":[{"avec":[]},{"avec":["lison"]},{"avec":[]},{"avec":["solene"]},{"avec":["nine"]},{"avec":[]}],"lison":[{"avec":[]},{"avec":["joren"]},{"avec":["tomaz"]},{"avec":[]},{"avec":["basile"]},{"avec":["nine"]}],"tomaz":[{"avec":[]},{"avec":["marthe"]},{"avec":["thais"]},{"avec":["sacha"]},{"avec":["nine"]},{"avec":["thais"]}],"ruben":[{"avec":[]},{"avec":["isaure"]},{"avec":["solene"]},{"avec":["nine"]},{"avec":["gil"]},{"avec":[]}],"nine":[{"avec":["ruben"]},{"avec":["marthe"]},{"avec":["tomaz"]},{"avec":["thais"]},{"avec":["anselme"]},{"avec":["tomaz"]}],"thais":[{"avec":[]},{"avec":["joren"]},{"avec":["tomaz"]},{"avec":["solene"]},{"avec":["cyprien"]},{"avec":["maia"]}],"odile":[{"avec":[]},{"avec":["marthe"]},{"avec":["joren"]},{"avec":["basile"]},{"avec":["gil"]},{"avec":[]}],"solene":[{"avec":[]},{"avec":["tomaz"]},{"avec":["isaure"]},{"avec":["sacha"]},{"avec":["basile"]},{"avec":["nine"]}],"cyprien":[{"avec":[]},{"avec":["lison"]},{"avec":["sacha"]},{"avec":["odile"]},{"avec":["thais"]},{"avec":["nine"]}],"sacha":[{"avec":[]},{"avec":["isaure"]},{"avec":["joren"]},{"avec":["ruben"]},{"avec":["gil"]},{"avec":["nine"]}],"basile":[{"avec":[]},{"avec":["lison","isaure"]},{"avec":["cyprien"]},{"avec":["ruben"]},{"avec":["maia"]},{"avec":["anselme"]}],"gil":[{"avec":[]},{"avec":["joren"]},{"avec":["nine"]},{"avec":["cyprien"]},{"avec":["marthe"]},{"avec":["isaure"]}],"maia":[{"avec":["joren"]},{"avec":["sacha"]},{"avec":["gil"]},{"avec":["ruben"]},{"avec":["isaure"]},{"avec":[]}],"anselme":[{"avec":[]},{"avec":["joren"]},{"avec":["lison"]},{"avec":["isaure"]},{"avec":["tomaz"]},{"avec":[],"dernier":true}]},
"momentDebut":9,
"momentEcart":[7,8],
"momentRepos":21}$village$::jsonb)
  on conflict (version) do nothing;
-- END GENERATED SEED

do $titan_village_guard$
begin
  if has_table_privilege('authenticated', 'private.village_state', 'SELECT') or has_table_privilege('service_role', 'private.village_events', 'INSERT')
     or has_function_privilege('anon', 'public.titan_village_v1(date, integer)', 'EXECUTE') or has_function_privilege('anon', 'public.titan_village_act_v1(uuid, jsonb, date)', 'EXECUTE')
     or has_function_privilege('anon', 'public.titan_village_journal_v1(integer, integer)', 'EXECUTE')
     or has_function_privilege('anon', 'public.titan_village_memory_v1(jsonb)', 'EXECUTE') or has_table_privilege('authenticated', 'private.village_memory', 'SELECT')
     or has_function_privilege('anon', 'public.titan_village_seen_v1(jsonb)', 'EXECUTE') or has_function_privilege('authenticated', 'private.titan_village_apply(jsonb, jsonb, jsonb)', 'EXECUTE') then
    raise exception 'village privileges are not as expected';
  end if;
end $titan_village_guard$;

notify pgrst, 'reload schema';
