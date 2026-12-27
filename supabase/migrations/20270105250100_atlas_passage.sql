-- Mission N6 (27 December 2026) — from the previous adventure to the Atlas. NOT APPLIED: owner's approval required.
--
-- What it brings: at the first visit of the Atlas, an account keeps what it had lit in the previous adventure.
--   * a beacon that was lit, or won and not lit yet, is lit in the first region, with the paths and the works that led to it. A chapter under way with
--     an active day gives the 6 Élan of that day. The beacons of the three other worlds, the guardians overcome and the stories finished are kept by
--     name, with their days, for the regions to come;
--   * one line in private.atlas_events says all of it, once. The visits after it add only what an older application lit in the meantime, without Élan;
--   * a bridge taken over stands « the old way »: its manner is chosen once, without Élan;
--   * public.titan_atlas_passage_v1(worlds): an account born after a game without an account receives the beacons of the device, never more than its
--     own active days could have lit, and only before its first action in the Atlas;
--   * for an account that has passed, while screens.atlas is open, a day used by one world of the previous adventure no longer counts in another one.
--     What was recorded before the passage keeps the previous rule, and so does everyone while the flag is closed.
--
-- Nothing is removed: no row of the previous adventure, no session, no XP and no credit is changed. The rule is the one of js/core/atlas-passage.js;
-- tests/atlas-passage-sql.test.mjs compares both. The flag screens.atlas stays as it is. The applications work with and without this file: without
-- it, they keep the previous adventure on screen. Requires 20270105010100 (the Atlas) and 20270105170400 (the previous adventure read once).
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: tools/db/rollback/v2-31.sql, after closing the flag. What players did in the Atlas stays, and so does the previous adventure.

create index if not exists atlas_events_passage_idx on private.atlas_events (user_id, id) where action ? 'passage';

-- 1. The rule: what each chapter gives, in order, for each region that is published. One more region is one more line here and in the shared module.
create or replace function private.titan_atlas_carry_rule()
returns jsonb
language sql
immutable
set search_path = ''
as $function$ select $rule${"elan":6,"jours":[1,2,2,2,3,2,3,3,3],"regions":{"aube":"aube","marees":"marees","forge":"obsidienne","aurores":"aurores"},"faits":{"aube":[
["vu.hameau","balise.hameau"],
["chemin.hameau~pont","vu.hameau","vu.pont","ouvrage.pont","vu.pont","balise.pont"],
["chemin.pont~halte","vu.pont","vu.halte","vu.halte","balise.halte"],
["chemin.hameau~clairiere","vu.hameau","vu.clairiere","chemin.clairiere~refuge","vu.clairiere","vu.refuge","vu.refuge","balise.refuge"],
["chemin.hameau~ponton","vu.hameau","vu.ponton","chemin.ponton~ilot","vu.ponton","vu.ilot","ouvrage.barque","vu.ilot","balise.ilot"],
["chemin.halte~gue","vu.halte","vu.gue","chemin.gue~atelier","vu.gue","vu.atelier","vu.atelier","balise.atelier"],
["chemin.refuge~guet","vu.refuge","vu.guet","chemin.guet~passerelle","vu.guet","vu.passerelle","chemin.passerelle~montee","vu.passerelle","vu.montee","vu.montee","balise.montee"],
["chemin.atelier~cercle","vu.atelier","vu.cercle","epreuve.cercle","vu.cercle","balise.cercle"],
["chemin.cercle~porte","vu.cercle","vu.porte","epreuve.porte","vu.porte","balise.porte"]]},"gardiens":{"aube":["epreuve.porte"]}}$rule$::jsonb $function$;

-- The most beacons that so many active days could light in one world.
create or replace function private.titan_atlas_carry_most(p_days integer)
returns integer
language sql
immutable
set search_path = ''
as $function$
  select count(*)::integer from (select sum(d.value::integer) over (order by d.n) as asked
    from jsonb_array_elements_text(private.titan_atlas_carry_rule() -> 'jours') with ordinality d(value, n)) x where x.asked <= p_days;
$function$;

-- What was already there does not move. What comes from the passage says so: « ancien ».
create or replace function private.titan_atlas_carry(p_pack jsonb, p_state jsonb, p_carried jsonb, p_elan integer)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $function$
declare
  s jsonb := p_state;
  v_rule constant jsonb := private.titan_atlas_carry_rule();
  v_id text := p_pack ->> 'id';
  v_key text := private.titan_atlas_key(p_pack, p_state);
  v_world text;
  v_facts jsonb;
begin
  select w.key into v_world from jsonb_each_text(v_rule -> 'regions') w where w.value = v_id;
  if s #> array['regions', v_key] is null or v_rule #> array['faits', v_id] is null then return jsonb_set(s, '{elan}', to_jsonb((s ->> 'elan')::integer + p_elan)); end if;
  select coalesce(jsonb_object_agg(x.fact, 'ancien'), '{}'::jsonb) into v_facts from (
    select f.value as fact from jsonb_array_elements(v_rule #> array['faits', v_id]) with ordinality step(facts, n) cross join lateral jsonb_array_elements_text(step.facts) f
      where step.n <= coalesce((p_carried #>> array['mondes', v_world, 'n'])::integer, 0)
    union
    select g.value from jsonb_array_elements_text(v_rule #> array['gardiens', v_id]) g
      where exists (select 1 from jsonb_array_elements(p_carried -> 'gardiens') k where k.value ->> 'monde' = v_world)) x;
  s := jsonb_set(s, array['regions', v_key, 'faits'], v_facts || (s #> array['regions', v_key, 'faits']));
  s := jsonb_set(s, array['regions', v_key, 'chapitres'], to_jsonb(greatest(coalesce((s #>> array['regions', v_key, 'chapitres'])::integer, 0), private.titan_atlas_chapters(p_pack, s))));
  return jsonb_set(s, '{elan}', to_jsonb((s ->> 'elan')::integer + p_elan));
end;
$function$;

-- 2. What the account has in the previous adventure. The first time, a chapter already won counts as lit and a chapter under way gives its Élan;
-- afterwards only the beacons really lit, because the Atlas counts the days itself.
create or replace function private.titan_atlas_previous(p_user uuid, p_first boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_rule constant jsonb := private.titan_atlas_carry_rule();
  v_zone text := private.titan_user_zone(p_user);
  a record;
  v_proof jsonb;
  v_target integer;
  v_lit integer;
  v_won boolean;
  v_begun boolean;
  v_worlds jsonb := '{}'::jsonb;
  v_elan integer := 0;
  v_guardians jsonb;
  v_quests jsonb;
begin
  -- The proofs of a chapter are read for the caller: never freeze the passage of somebody else without them.
  if p_first and p_user is distinct from (select auth.uid()) then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  for a in select g.world_id, g.chapter, g.main_objective from public.adventure_progress g where g.user_id = p_user and v_rule -> 'regions' ? g.world_id order by g.world_id loop
    v_lit := a.chapter - 1;
    v_won := false;
    v_begun := false;
    if p_first and a.chapter <= 9 then
      v_proof := public.titan_adventure_evidence(a.world_id);
      v_target := coalesce((a.main_objective ->> 'days')::integer, 0);
      v_won := v_target > 0 and (v_proof ->> 'days')::integer >= v_target
        and (a.chapter < 9 or coalesce((v_proof ->> 'effort')::numeric >= nullif((a.main_objective ->> 'effort')::numeric, 0), false));
      v_begun := not v_won and (v_proof ->> 'days')::integer >= 1;
    end if;
    if v_begun then v_elan := v_elan + (v_rule ->> 'elan')::integer; end if;
    if v_lit > 0 or v_won or v_begun then
      v_worlds := v_worlds || jsonb_build_object(a.world_id, jsonb_build_object('n', v_lit + v_won::integer,
        'dates', coalesce((select jsonb_agg((r.earned_at at time zone v_zone)::date order by r.chapter) from public.adventure_rewards r where r.user_id = p_user and r.world_id = a.world_id and r.chapter <= v_lit), '[]'::jsonb))
        || case when v_begun then '{"commence":true}'::jsonb else '{}'::jsonb end);
    end if;
  end loop;
  select jsonb_agg(jsonb_build_object('monde', g.world_id, 'issue', g.outcome, 'le', (g.resolved_at at time zone v_zone)::date) order by g.resolved_at, g.world_id)
    into v_guardians from private.adventure_guardian_encounters g where g.user_id = p_user and g.outcome is not null;
  select jsonb_agg(jsonb_build_object('id', q.chain, 'issue', q.outcome, 'le', (q.resolved_at at time zone v_zone)::date) order by q.resolved_at, q.chain)
    into v_quests from private.adventure_quests q where q.user_id = p_user and q.outcome is not null;
  return jsonb_strip_nulls(jsonb_build_object('elan', v_elan, 'mondes', v_worlds, 'gardiens', v_guardians, 'quetes', v_quests));
end;
$function$;

-- Everything the lines of the journal have carried so far, or null before the passage.
create or replace function private.titan_atlas_carried(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  e record;
  v jsonb;
begin
  for e in select k.day, k.delta, k.action -> 'passage' as line from private.atlas_events k where k.user_id = p_user and k.action ? 'passage' order by k.id loop
    v := coalesce(v, jsonb_build_object('le', e.day, 'elan', 0, 'mondes', '{}'::jsonb));
    v := v || jsonb_strip_nulls(jsonb_build_object('elan', (v ->> 'elan')::integer + e.delta, 'mondes', (v -> 'mondes') || coalesce(e.line -> 'mondes', '{}'::jsonb),
      'gardiens', e.line -> 'gardiens', 'quetes', e.line -> 'quetes'));
  end loop;
  return v;
end;
$function$;

-- One line in the journal, and the state that goes with it: « start », what a person sets out with.
create or replace function private.titan_atlas_carry_line(p_user uuid, p_line jsonb, p_elan integer)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_state jsonb;
  v_region text;
  v_pack jsonb;
begin
  select state into strict v_state from private.atlas_state where user_id = p_user for update;
  v_region := v_state ->> 'region';
  select pack into strict v_pack from private.atlas_packs where region = split_part(v_region, '#', 1) and version = (v_state #>> array['regions', v_region, 'version'])::integer;
  insert into private.atlas_events (user_id, kind, action, delta, region, version, day)
    values (p_user, 'start', jsonb_build_object('passage', p_line), p_elan, v_region, (v_pack ->> 'version')::integer, private.titan_user_today(p_user));
  update private.atlas_state set state = private.titan_atlas_carry(v_pack, v_state, p_line, p_elan), updated_at = now() where user_id = p_user;
end;
$function$;

-- 3. The passage happens inside the opening of the Atlas: the same transaction, behind the lock both public functions already hold on the profile.
do $$ begin
  if to_regprocedure('private.titan_atlas_open_before_passage_v1(uuid,date)') is null then
    alter function private.titan_atlas_open(uuid, date) rename to titan_atlas_open_before_passage_v1;
  end if;
  if to_regprocedure('private.titan_atlas_apply_before_passage_v1(jsonb,jsonb,jsonb)') is null then
    alter function private.titan_atlas_apply(jsonb, jsonb, jsonb) rename to titan_atlas_apply_before_passage_v1;
  end if;
  if to_regprocedure('private.titan_atlas_view_before_passage_v1(uuid)') is null then
    alter function private.titan_atlas_view(uuid) rename to titan_atlas_view_before_passage_v1;
  end if;
end $$;
create or replace function private.titan_atlas_open(p_user uuid, p_opened date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_known jsonb;
  v_now jsonb;
  v_worlds jsonb;
  v_line jsonb;
begin
  perform private.titan_atlas_open_before_passage_v1(p_user, p_opened);
  v_known := private.titan_atlas_carried(p_user);
  -- Opened for somebody else: their passage waits for their own visit, when their proofs can be read.
  if v_known is null and p_user is distinct from (select auth.uid()) then return; end if;
  v_now := private.titan_atlas_previous(p_user, v_known is null);
  -- The first line is written even when there is nothing to carry: the previous adventure is read once, not at each visit.
  if v_known is null then
    perform private.titan_atlas_carry_line(p_user, v_now - 'elan', (v_now ->> 'elan')::integer);
    return;
  end if;
  select coalesce(jsonb_object_agg(w.key, coalesce(v_known #> array['mondes', w.key], '{}'::jsonb) || w.value), '{}'::jsonb) into v_worlds
    from jsonb_each(v_now -> 'mondes') w where (w.value ->> 'n')::integer > coalesce((v_known #>> array['mondes', w.key, 'n'])::integer, 0);
  v_line := jsonb_build_object('mondes', v_worlds)
    || case when jsonb_array_length(coalesce(v_now -> 'gardiens', '[]')) > jsonb_array_length(coalesce(v_known -> 'gardiens', '[]')) then jsonb_build_object('gardiens', v_now -> 'gardiens') else '{}'::jsonb end
    || case when jsonb_array_length(coalesce(v_now -> 'quetes', '[]')) > jsonb_array_length(coalesce(v_known -> 'quetes', '[]')) then jsonb_build_object('quetes', v_now -> 'quetes') else '{}'::jsonb end;
  if v_line <> '{"mondes":{}}'::jsonb then perform private.titan_atlas_carry_line(p_user, v_line, 0); end if;
end;
$function$;

-- A work taken over that has several manners: the player chooses once, and pays nothing. Everything else is decided as before.
create or replace function private.titan_atlas_apply(p_pack jsonb, p_state jsonb, p_action jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_fact text[] := array['regions', private.titan_atlas_key(p_pack, p_state), 'faits', 'ouvrage.' || (p_action ->> 'ouvrage')];
  v_work jsonb := case when p_action ->> 'v' = 'construire' and p_action ->> 'ouvrage' is not null then p_pack #> array['ouvrages', p_action ->> 'ouvrage'] end;
  v jsonb;
begin
  if v_work -> 'choix' is null or p_action ?| array['raccourci', 'libre', 'serment'] or p_state #>> v_fact is distinct from 'ancien' then
    return private.titan_atlas_apply_before_passage_v1(p_pack, p_state, p_action);
  end if;
  v := private.titan_atlas_apply_before_passage_v1(p_pack, jsonb_set(p_state #- v_fact, '{elan}', v_work -> 'cout'), p_action);
  return v || jsonb_build_object('state', jsonb_set(v -> 'state', '{elan}', p_state -> 'elan'), 'cost', 0);
end;
$function$;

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
    if e.action ? 'passage' then v := private.titan_atlas_carry(v_pack, v, e.action -> 'passage', e.delta);
    elsif e.kind = 'start' then v := private.titan_atlas_new(v_pack);
    elsif e.kind = 'elan' then v := jsonb_set(v, '{elan}', to_jsonb((v ->> 'elan')::integer + e.delta));
    else v := private.titan_atlas_apply(v_pack, v, e.action) -> 'state';
    end if;
  end loop;
  return v;
end;
$function$;

-- « passage »: null when there was nothing to carry. « vu »: something was done since, on this device or on another one, so its screen has been read.
create or replace function private.titan_atlas_view(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select private.titan_atlas_view_before_passage_v1(p_user) || jsonb_build_object('passage', (
    select c.carried || jsonb_build_object('vu', exists (select 1 from private.atlas_events e where e.user_id = p_user and e.kind = 'act'
        and e.id > (select min(k.id) from private.atlas_events k where k.user_id = p_user and k.action ? 'passage')))
      from (select private.titan_atlas_carried(p_user) as carried) c where c.carried -> 'mondes' <> '{}'::jsonb or c.carried ?| array['gardiens', 'quetes']));
$function$;

-- 4. An account born after a game without an account. The device says how many beacons were lit in each world; the server allows what the active days
-- of the account could have lit, once, and only while nothing has been done in the Atlas of the account.
create or replace function public.titan_atlas_passage_v1(p_mondes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  u uuid := auth.uid();
  v_rule constant jsonb := private.titan_atlas_carry_rule();
  w record;
  v_known jsonb;
  v_days integer;
  v_n integer;
  v_before integer;
  v_begun boolean;
  v_worlds jsonb := '{}'::jsonb;
  v_elan integer := 0;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.atlas') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if jsonb_typeof(p_mondes) is distinct from 'object' or length(p_mondes::text) > 1000 then raise exception 'ATLAS_INCONNU' using errcode = '22023'; end if;
  for w in select * from jsonb_each(p_mondes) loop
    if jsonb_typeof(w.value) <> 'object' or coalesce(w.value ->> 'n', '') !~ '^[0-9]$' or coalesce(jsonb_typeof(w.value -> 'commence'), 'boolean') <> 'boolean' then
      raise exception 'ATLAS_INCONNU' using errcode = '22023';
    end if;
  end loop;
  perform 1 from public.profiles where id = u and is_suspended is not true for update;
  if not found then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(u, 'atlas_passage', 60);
  perform private.titan_atlas_open(u);
  perform private.titan_atlas_sync(u);
  if exists (select 1 from private.atlas_events e where e.user_id = u and e.kind = 'act') then return private.titan_atlas_view(u); end if;
  select count(*)::integer into v_days from (select 1 from private.titan_counted_sessions(u, '-infinity', now() + interval '1 day', '-infinity') c
    group by c.day having private.titan_day_is_active(sum(c.minutes))) d;
  v_known := private.titan_atlas_carried(u);
  for w in select k.key, k.value from jsonb_each(p_mondes) k where v_rule -> 'regions' ? k.key order by k.key loop
    v_before := coalesce((v_known #>> array['mondes', w.key, 'n'])::integer, 0);
    v_n := least((w.value ->> 'n')::integer, private.titan_atlas_carry_most(v_days));
    v_begun := coalesce((w.value ->> 'commence')::boolean, false) and v_n = (w.value ->> 'n')::integer and v_n < 9 and v_n >= v_before and v_known #> array['mondes', w.key, 'commence'] is null
      and v_days > (select coalesce(sum(d.value::integer), 0) from jsonb_array_elements_text(v_rule -> 'jours') with ordinality d(value, n) where d.n <= v_n);
    if v_n <= v_before and not v_begun then continue; end if;
    if v_begun then v_elan := v_elan + (v_rule ->> 'elan')::integer; end if;
    v_worlds := v_worlds || jsonb_build_object(w.key, coalesce(v_known #> array['mondes', w.key], '{"dates":[]}'::jsonb) || jsonb_build_object('n', v_n) || case when v_begun then '{"commence":true}'::jsonb else '{}'::jsonb end);
  end loop;
  if v_worlds <> '{}'::jsonb then perform private.titan_atlas_carry_line(u, jsonb_build_object('mondes', v_worlds), v_elan); end if;
  return private.titan_atlas_view(u);
end;
$function$;

-- 5. One day, one world. The days the caller has already used in another world of the previous adventure, and since when it matters: null while the
-- flag is closed or before the passage. It reads the caller alone.
create or replace function private.titan_adventure_days_elsewhere(p_world text)
returns table(since timestamptz, days date[])
language plpgsql
stable
security definer
rows 1
set search_path = ''
as $function$
declare u uuid := auth.uid();
begin
  select min(e.at) into since from private.atlas_events e where e.user_id = u and e.action ? 'passage';
  if since is not null and not private.titan_flag_on('screens.atlas') then since := null; end if;
  if since is not null then
    days := array(select distinct private.titan_session_day(l.date, l.details) from public.adventure_rewards r cross join unnest(r.source_ids) s(id) join public.training_logs l on l.id = s.id and l.user_id = u
      where r.user_id = u and r.world_id <> p_world);
  end if;
  return next;
end;
$function$;

create or replace function public.titan_adventure_evidence(p_world text)
returns jsonb
language sql
stable
set search_path = ''
set statement_timeout = '5s'
as $function$
  with eligible as (
    select l.id, private.titan_session_day(l.date, l.details) as day, l.created_at,
      private.titan_session_minutes(l.sport, l.unit, l.val, l.details) as minutes,
      coalesce(
        public.titan_numeric_from_json(l.details -> 'effort', 'effort_minutes'),
        public.titan_numeric_from_json(public.titan_effort_v300(l.sport, l.unit, l.val, l.details), 'effort_minutes'),
        0) as effort
    from public.adventure_progress a join public.training_logs l on l.user_id = a.user_id
      cross join private.titan_adventure_days_elsewhere(p_world) used
    where a.user_id = (select auth.uid()) and a.world_id = p_world and a.chapter <= 9
      and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
      and l.created_at >= a.started_at and l.date <= now()
      and private.titan_session_day(l.date, l.details) >= private.titan_session_day(a.started_at, l.details)
      and l.val > 0 and l.details ->> 'serverReward' = 'true'
      and coalesce(l.details ->> 'historical', 'false') <> 'true'
      and (a.route = 'rhythm' or length(trim(coalesce(l.details ->> 'note', l.details ->> 'notes', ''))) >= 10)
      and (used.since is null or l.created_at < used.since or private.titan_session_day(l.date, l.details) <> all (used.days))
  ), days as (
    select day, private.titan_day_is_active(sum(minutes)) as active, least(90, sum(effort)) as effort, (array_agg(id order by created_at, id))[1] as id
    from eligible group by day
  )
  select jsonb_build_object(
    'days', count(*) filter (where active),
    'effort', coalesce(round(sum(effort)), 0),
    'source_ids', coalesce(jsonb_agg(id order by day) filter (where active), '[]'::jsonb))
  from days;
$function$;

-- 6. Rights. A player calls one more function; the helper of the previous adventure answers for its caller alone.
revoke all on function private.titan_atlas_carry_rule(), private.titan_atlas_carry_most(integer), private.titan_atlas_carry(jsonb, jsonb, jsonb, integer),
  private.titan_atlas_previous(uuid, boolean), private.titan_atlas_carried(uuid), private.titan_atlas_carry_line(uuid, jsonb, integer),
  private.titan_atlas_open(uuid, date), private.titan_atlas_open_before_passage_v1(uuid, date), private.titan_atlas_apply(jsonb, jsonb, jsonb),
  private.titan_atlas_apply_before_passage_v1(jsonb, jsonb, jsonb), private.titan_atlas_rebuild(uuid), private.titan_atlas_view(uuid),
  private.titan_atlas_view_before_passage_v1(uuid) from public, anon, authenticated;
revoke all on function private.titan_adventure_days_elsewhere(text) from public, anon;
grant execute on function private.titan_adventure_days_elsewhere(text) to authenticated;
revoke all on function public.titan_atlas_passage_v1(jsonb) from public, anon;
grant execute on function public.titan_atlas_passage_v1(jsonb) to authenticated;
