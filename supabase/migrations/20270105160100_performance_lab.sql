-- Mission N7 (26 December 2026) — performance laboratory. NOT APPLIED: owner's approval required.
--
-- Before: the order of the analyses, the saved compositions and what a trace says of an effort stay on one device. A second device starts again
-- and reads every trace again (up to 256 KB each).
-- Now:
--   * private.titan_lab_layouts: one row per account, what the person arranged ({v, sports, compositions, bilan, oubliees} of
--     js/core/laboratoire.js). Private: nobody else reads it. The application checks it again when it reads it; here, its shape and its size.
--     Saved with the revision that was read: another device's change is never overwritten, the application joins the two and saves again.
--     The saved compositions (10) and the monthly report belong to TITAN+: without it, the ones already kept stay and can be removed, no new one is
--     kept and none changes.
--   * private.titan_lab_summaries: one row per trace, the few numbers js/core/resume-trace.js takes from it. No position, no time of day. They can
--     be computed again at any moment, so they follow the trace: removed with it, and without its heart rate as soon as the trace loses it
--     (public.titan_routes_health_v1(true), when the health consent is withdrawn).
--   * the sleep the athlete already gives each week to a coach (private.titan_coach_checkins) is read back to the athlete, and to nobody else.
-- The export carries both. The deletion of the account removes both (cascade).
--
-- The applications work with and without it: without it everything stays on the device, as today. No flag is created or opened. Existing rows are
-- neither read nor changed by the file itself. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: drop function public.titan_lab_state_v1(), public.titan_lab_layout_save_v1(jsonb, integer), public.titan_lab_summaries_v1(timestamptz),
-- public.titan_lab_summaries_save_v1(jsonb); drop trigger titan_lab_summary_follows_track on private.titan_routes; drop function
-- private.titan_lab_summary_follows_track(), private.titan_export_extras_v1(uuid); alter function
-- private.titan_export_extras_before_lab_v1(uuid) rename to titan_export_extras_v1; drop function private.titan_lab_summary_ok(jsonb); then, only if
-- the owner accepts losing what was arranged, drop table private.titan_lab_summaries, private.titan_lab_layouts.

create table if not exists private.titan_lab_layouts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  layout jsonb not null,
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);
create table if not exists private.titan_lab_summaries (
  route_id uuid primary key references private.titan_routes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  resume jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists titan_lab_summaries_user_idx on private.titan_lab_summaries (user_id);
alter table private.titan_lab_layouts enable row level security;
alter table private.titan_lab_summaries enable row level security;
revoke all on table private.titan_lab_layouts, private.titan_lab_summaries from public, anon, authenticated;

-- 1. A summary: the rules of juste() in js/core/resume-trace.js (shared cases: tests/fixtures/resume-trace.json).
create or replace function private.titan_lab_summary_ok(p jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare v_part text; v_col jsonb; v_key text; v_row jsonb; v_heart jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text) > 4096 then return false; end if;
  if not p ?& array['v', 'secondes', 'metres', 'efforts', 'puissance', 'pente'] or p - array['v', 'secondes', 'metres', 'efforts', 'puissance', 'pente', 'coeur'] <> '{}'::jsonb
     or p -> 'v' <> '1'::jsonb or jsonb_typeof(p -> 'secondes') <> 'number' or jsonb_typeof(p -> 'metres') <> 'number' then return false; end if;
  if (p ->> 'secondes')::numeric not between 1 and 10000000 or (p ->> 'metres')::numeric not between 0 and 10000000 then return false; end if;
  foreach v_part in array array['efforts', 'puissance'] loop
    v_col := p -> v_part;
    if v_part = 'puissance' and v_col = 'null'::jsonb then continue; end if;
    if jsonb_typeof(v_col) <> 'object' then return false; end if;
    for v_key in select jsonb_object_keys(v_col) loop
      if v_key not in ('1', '5', '10', '20', '30', '60', '90') or jsonb_typeof(v_col -> v_key) <> 'number' then return false; end if;
      if (v_col ->> v_key)::numeric not between 0 and (case v_part when 'efforts' then 1000000 else 3000 end) then return false; end if;
    end loop;
  end loop;
  if p -> 'pente' <> 'null'::jsonb then
    if jsonb_typeof(p -> 'pente') <> 'array' then return false; end if;
    if jsonb_array_length(p -> 'pente') > 41 then return false; end if;
    for v_row in select value from jsonb_array_elements(p -> 'pente') loop
      if jsonb_typeof(v_row) <> 'array' then return false; end if;
      if jsonb_array_length(v_row) <> 3 or exists (select 1 from jsonb_array_elements(v_row) e where jsonb_typeof(e) <> 'number') then return false; end if;
      if (v_row ->> 0)::numeric not between -40 and 40 or (v_row ->> 1)::numeric not between 0 and 10000000 or (v_row ->> 2)::numeric not between 0 and 10000000 then return false; end if;
    end loop;
  end if;
  v_heart := p -> 'coeur';
  if v_heart is null or v_heart = 'null'::jsonb then return true; end if;
  if jsonb_typeof(v_heart) <> 'object' then return false; end if;
  if not v_heart ?& array['fc', 'vit', 'sxx', 'sxy', 'n', 'part'] or v_heart - array['fc', 'vit', 'sxx', 'sxy', 'n', 'part'] <> '{}'::jsonb then return false; end if;
  foreach v_key in array array['sxx', 'sxy', 'n', 'part'] loop
    if jsonb_typeof(v_heart -> v_key) <> 'number' then return false; end if;
  end loop;
  if (v_heart ->> 'part')::numeric not between 0 and 1 or (v_heart ->> 'n')::numeric not between 0 and 100000
     or (v_heart ->> 'sxx')::numeric not between 0 and 1000000000 or (v_heart ->> 'sxy')::numeric not between -1000000000 and 1000000000 then return false; end if;
  if (v_heart ->> 'n')::numeric = 0 then return v_heart -> 'fc' = 'null'::jsonb and v_heart -> 'vit' = 'null'::jsonb; end if;
  if jsonb_typeof(v_heart -> 'fc') <> 'number' or jsonb_typeof(v_heart -> 'vit') <> 'number' then return false; end if;
  return (v_heart ->> 'fc')::numeric between 25 and 250 and (v_heart ->> 'vit')::numeric between 0 and 60;
end;
$function$;
revoke all on function private.titan_lab_summary_ok(jsonb) from public, anon, authenticated;

-- 2. The summary follows its trace: a trace that loses its heart rate loses it here too; any other change makes the summary false.
create or replace function private.titan_lab_summary_follows_track()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.track - 'hr' = old.track - 'hr' and not new.track ? 'hr' then
    update private.titan_lab_summaries set resume = resume - 'coeur', updated_at = now() where route_id = new.id;
  else
    delete from private.titan_lab_summaries where route_id = new.id;
  end if;
  return null;
end;
$function$;
revoke all on function private.titan_lab_summary_follows_track() from public, anon, authenticated;
create or replace trigger titan_lab_summary_follows_track after update of track on private.titan_routes
  for each row when (old.track is distinct from new.track) execute function private.titan_lab_summary_follows_track();

-- 3. What the account keeps: the layout, its revision, and the sleep of the last 60 weeks.
create or replace function public.titan_lab_state_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return jsonb_build_object(
    'layout', (select l.layout from private.titan_lab_layouts l where l.user_id = u),
    'revision', coalesce((select l.revision from private.titan_lab_layouts l where l.user_id = u), 0),
    -- Two coaches in the same week: the last answer.
    'points', coalesce((select jsonb_agg(jsonb_build_object('week', s.week_start, 'sleep', s.sleep) order by s.week_start) from (
      select distinct on (c.week_start) c.week_start, c.scores -> 'sleep' as sleep
        from private.titan_coach_checkins c join public.coach_links k on k.id = c.link_id
       where k.athlete_id = u and c.scores ? 'sleep' and c.week_start > current_date - 420
       order by c.week_start, c.updated_at desc) s), '[]'::jsonb));
end;
$function$;

create or replace function public.titan_lab_layout_save_v1(p_layout jsonb, p_revision integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  u uuid := auth.uid();
  v_plus boolean;
  v_old jsonb;
  v_layout jsonb := p_layout;
  v_revision integer := 0;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- One save at a time for an account, as every other write of the profile.
  select p.is_elite is true and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at > now()) into v_plus
    from public.profiles p where p.id = u and not coalesce(p.is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  if jsonb_typeof(p_layout) is distinct from 'object' or pg_column_size(p_layout) > 65536 then raise exception 'LAYOUT_INVALID' using errcode = '22023'; end if;
  if octet_length(p_layout::text) > 65536 or p_layout -> 'v' is distinct from '1'::jsonb or p_layout - array['v', 'sports', 'compositions', 'bilan', 'oubliees'] <> '{}'::jsonb
     or jsonb_typeof(p_layout -> 'sports') is distinct from 'object' or jsonb_typeof(p_layout -> 'compositions') is distinct from 'array'
     or jsonb_typeof(p_layout -> 'oubliees') is distinct from 'array' or coalesce(jsonb_typeof(p_layout -> 'bilan'), '') not in ('object', 'null') then
    raise exception 'LAYOUT_INVALID' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_object_keys(p_layout -> 'sports')) > 40 or jsonb_array_length(p_layout -> 'compositions') > 10 or jsonb_array_length(p_layout -> 'oubliees') > 40
     or length(coalesce(p_layout #>> '{bilan,commentaire}', '')) > 600 then raise exception 'LAYOUT_INVALID' using errcode = '22023'; end if;
  perform private.titan_rate_limit(u, 'lab_layout', 240);

  select l.layout, l.revision into v_old, v_revision from private.titan_lab_layouts l where l.user_id = u;
  v_revision := coalesce(v_revision, 0);
  if p_revision is distinct from v_revision then return jsonb_build_object('saved', false, 'revision', v_revision); end if;
  if not v_plus then
    v_layout := v_layout || jsonb_build_object('bilan', coalesce(v_old -> 'bilan', 'null'::jsonb),
      'compositions', coalesce((select jsonb_agg(o.value order by o.i) from jsonb_array_elements(coalesce(v_old -> 'compositions', '[]'::jsonb)) with ordinality o(value, i)
        where exists (select 1 from jsonb_array_elements(p_layout -> 'compositions') n where n -> 'id' = o.value -> 'id')), '[]'::jsonb));
  end if;
  insert into private.titan_lab_layouts as l (user_id, layout) values (u, v_layout)
    on conflict (user_id) do update set layout = excluded.layout, revision = l.revision + 1, updated_at = now()
    returning l.revision into v_revision;
  return jsonb_build_object('saved', true, 'revision', v_revision);
end;
$function$;

-- 4. The summaries, under the identifier of the session. Two traces for one session: the last one.
create or replace function public.titan_lab_summaries_v1(p_from timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(x.event_id, x.resume order by x.started_at, x.id) from (
    select r.id, r.event_id, r.started_at, s.resume from private.titan_routes r join private.titan_lab_summaries s on s.route_id = r.id
     where r.user_id = auth.uid() and r.event_id is not null and (p_from is null or r.started_at >= p_from)
     order by r.started_at desc, r.id desc limit 1000) x), '{}'::jsonb);
end;
$function$;

create or replace function public.titan_lab_summaries_save_v1(p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare u uuid := auth.uid(); v_count integer;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform 1 from public.profiles p where p.id = u and not coalesce(p.is_suspended, false) for update;
  if not found then raise exception 'PROFILE_UNAVAILABLE' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or pg_column_size(p_items) > 200000 then raise exception 'SUMMARIES_INVALID' using errcode = '22023'; end if;
  if jsonb_array_length(p_items) not between 1 and 40 then raise exception 'SUMMARIES_INVALID' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i) <> 'object' or jsonb_typeof(i -> 'event') is distinct from 'string'
      or private.titan_lab_summary_ok(i -> 'resume') is not true) then raise exception 'SUMMARIES_INVALID' using errcode = '22023'; end if;
  perform private.titan_rate_limit(u, 'lab_summaries', 120);
  -- A session of someone else, or without a trace, is left aside. A heart rate the trace does not carry is not kept.
  insert into private.titan_lab_summaries as s (route_id, user_id, resume)
    select distinct on (r.id) r.id, u, case when r.track ? 'hr' or i.value -> 'resume' -> 'coeur' = 'null'::jsonb then i.value -> 'resume' else (i.value -> 'resume') - 'coeur' end
      from jsonb_array_elements(p_items) with ordinality i(value, n)
      cross join lateral (select t.id, t.track from private.titan_routes t where t.user_id = u and t.event_id = i.value ->> 'event' order by t.started_at desc, t.id desc limit 1) r
     order by r.id, i.n desc
    on conflict (route_id) do update set resume = excluded.resume, updated_at = now();
  get diagnostics v_count = row_count;
  return jsonb_build_object('saved', v_count);
end;
$function$;
revoke all on function public.titan_lab_state_v1(), public.titan_lab_layout_save_v1(jsonb, integer), public.titan_lab_summaries_v1(timestamptz),
  public.titan_lab_summaries_save_v1(jsonb) from public, anon;
grant execute on function public.titan_lab_state_v1(), public.titan_lab_layout_save_v1(jsonb, integer), public.titan_lab_summaries_v1(timestamptz),
  public.titan_lab_summaries_save_v1(jsonb) to authenticated;

-- 5. The export.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_lab_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_lab_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select private.titan_export_extras_before_lab_v1(p_uid) || jsonb_build_object(
    'labLayout', coalesce((select to_jsonb(l) - 'user_id' from private.titan_lab_layouts l where l.user_id = p_uid), 'null'::jsonb),
    'labSummaries', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'started_at', r.started_at, 'resume', s.resume, 'updated_at', s.updated_at) order by r.started_at)
      from private.titan_lab_summaries s join private.titan_routes r on r.id = s.route_id where s.user_id = p_uid), '[]'::jsonb));
$function$;
revoke all on function private.titan_export_extras_before_lab_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
