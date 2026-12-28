-- F41, the trace of a friend's outing in the feed. PREPARED, NOT APPLIED: owner's approval required.
--
-- Someone aged 15 or over who shares a session with their friends may show its trace, one share at a time. The server prepares a drawing, keeps that
-- drawing only, and gives it to the people who can already read the share.
--   1. private.titan_trace_shape_v1: 120 points at most, in a box whose longer side is 1,000. No place, no scale, no time, no altitude.
--   2. The common cut of the traces (private.titan_trace_lines_v1, N4) hides the start, the end and the long stops: the choice made beforehand. The
--      athlete may take it off for one share, and the trace is then drawn whole. The private zones stay hidden in every case.
--   3. The words of a share follow what is shown: with something hidden, the distance, the time and the pace are those of the lines drawn, in this
--      share as in the others of the same session. With nothing hidden, the words stay as they are.
--   4. private.titan_moment_traces: the drawing of one share. It goes with the share, the session, the route or the account, and after ninety days.
--   5. titan_moment_trace_preview_v1(), titan_moment_share_trace_v1(), titan_moment_traces_v1(), titan_moment_trace_remove_v1(): see before sending, share,
--      read (accepted friends, no block, author not suspended and 15 or over, session not put away), take back.
--   6. A private zone added, widened or moved later takes back the drawings it changes, and the route of an outing or of a common challenge (N8) that goes
--      through it. The outing, the challenge and the results stay; titan_private_zone_save_v1 answers how many, so that whoever put them there is told.
--   7. private.titan_place_keys: the secret an account cuts with is written once and kept: a hidden circle stays where it is.
-- The age is the one declared to TITAN (js/core/accords.js): « 15+ » in the account. Without an answer, or under 15, nothing is offered, shared or shown. A
-- trace shown before never comes back by itself: with 15 declared again, its author shows it again, session by session.
-- titan_moment_share, titan_social_overview and titan_feed_v1 do not change: older applications see and send what they did.
-- Everything answers FEATURE_DISABLED or nothing while the flag « screens.traces_amis » is closed. The applications work with and without this file.
-- Existing rows: only the route of an outing or of a common challenge that already goes through a private zone of the person who put it there is taken back.
-- Needs 20270105150100 (private zones, the cut), 20270105210100 (outings, common challenges) and 20270105320100 (export chain).
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-42.sql. The drawings are kept there.

create table if not exists private.titan_moment_traces (
  moment_id uuid primary key references public.titan_moments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_id uuid not null references public.training_logs(id) on delete cascade,
  route_id uuid not null references private.titan_routes(id) on delete cascade,
  shape jsonb not null check (jsonb_typeof(shape) = 'object' and octet_length(shape::text) <= 2048),
  hide_start boolean not null default true,
  -- The declaration of age it was shown under (private.titan_trace_age_v1).
  age_said text not null,
  -- With something hidden: what the words tell (kilometres, seconds), and the figures they replace (kilometres, minutes). None of them leaves the server.
  km numeric(7, 1) check (km > 0),
  seconds integer check (seconds > 0),
  real_km numeric[] not null default '{}',
  real_min numeric[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists titan_moment_traces_user_idx on private.titan_moment_traces (user_id);
create index if not exists titan_moment_traces_log_idx on private.titan_moment_traces (log_id);
create index if not exists titan_moment_traces_route_idx on private.titan_moment_traces (route_id);
create index if not exists titan_moment_traces_created_idx on private.titan_moment_traces (created_at);
alter table private.titan_moment_traces enable row level security;
revoke all on private.titan_moment_traces from public, anon, authenticated, service_role;

insert into private.titan_retention_rules (id, relation, time_column, keep, extra_where, purpose) values
  ('moment_traces', 'private.titan_moment_traces', 'created_at', interval '90 days', null, 'tracé montré aux amis avec un partage : un dessin sans lieu, sans échelle et sans heure'),
  ('moment_traces_age', 'private.titan_moment_traces', 'created_at', interval '1 day', 'private.titan_trace_age_v1(user_id) is distinct from age_said', 'tracé que plus personne ne lit : l''âge a été déclaré de nouveau depuis')
on conflict (id) do update
  set relation = excluded.relation, time_column = excluded.time_column, keep = excluded.keep, extra_where = excluded.extra_where, purpose = excluded.purpose;

-- Fifteen or over, as declared: a mark of that declaration. Null under fifteen, and for an account that never answered. Another declaration, another mark.
create or replace function private.titan_trace_age_v1(p_uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select md5(coalesce(u.raw_user_meta_data ->> 'age_declared_at', '')) from auth.users u where u.id = p_uid and u.raw_user_meta_data ->> 'age_band' = '15+';
$$;

-- 1. The drawing of a cut trace: { v: 1, w, h, lines: [[x, y, x, y…]…] }, whole numbers, x to the east, y down. The twenty longest lines, 120 points at most,
--    those that matter most first (Douglas and Peucker); a detail under ten metres, or too small to be seen on a card, is left out.
create or replace function private.titan_trace_shape_v1(p_segs jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare
  x double precision[]; y double precision[]; g bigint[]; n integer; j integer; a integer; b integer; v_best integer; v_far double precision; v_least double precision; v_scale double precision;
  v_a integer[] := '{}'; v_b integer[] := '{}'; v_i integer[] := '{}'; v_d double precision[] := '{}'; v_keep integer[] := '{}'; v_x0 double precision; v_y1 double precision; v_w double precision; v_h double precision; v_lines jsonb;
begin
  -- Metres from the first point, the short way round the globe.
  with q as (select s.n as seg, t.n as i, (t.v ->> 0)::double precision as lat, (t.v ->> 1)::double precision as lon
               from jsonb_array_elements(p_segs) with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality t(v, n)),
       o as (select lat, lon from q order by seg, i limit 1),
       m as (select q.seg, q.i, (q.lon - o.lon - 36000000 * round((q.lon - o.lon) / 36000000)) * cos(radians(o.lat / 1e5)) * 1.1119508 as mx, (q.lat - o.lat) * 1.1119508 as my from q, o),
       s as (select m.*, sqrt(power(m.mx - lag(m.mx) over w, 2) + power(m.my - lag(m.my) over w, 2)) as step from m window w as (partition by m.seg order by m.i)),
       top as (select seg from s group by seg having count(*) >= 2 order by sum(step) desc nulls last, seg limit 20)
  select array_agg(mx order by seg, i), array_agg(my order by seg, i), array_agg(seg order by seg, i) into x, y, g from s where seg in (select seg from top);
  n := coalesce(array_length(x, 1), 0);
  if n < 2 then return null; end if;
  select max(q.a) - min(q.a), max(q.b) - min(q.b) into v_w, v_h from unnest(x, y) q(a, b);
  v_least := greatest(10, greatest(v_w, v_h) / 400);

  -- Every line starts as its two ends. The point farthest from what is drawn comes next, whatever its line.
  a := 1;
  for j in 2 .. n + 1 loop
    if j > n or g[j] <> g[a] then v_a := v_a || a; v_b := v_b || (j - 1); v_i := v_i || 0; v_d := v_d || -1::double precision; v_keep := v_keep || a || (j - 1); a := j; end if;
  end loop;
  loop
    for j in 1 .. array_length(v_a, 1) loop
      continue when v_d[j] >= 0;
      a := v_a[j]; b := v_b[j];
      select q.k, q.d into v_best, v_far from (
        select k, power(x[k] - x[a] - t * (x[b] - x[a]), 2) + power(y[k] - y[a] - t * (y[b] - y[a]), 2) as d
          from generate_series(a + 1, b - 1) k,
               lateral (select greatest(0, least(1, ((x[k] - x[a]) * (x[b] - x[a]) + (y[k] - y[a]) * (y[b] - y[a])) / greatest(power(x[b] - x[a], 2) + power(y[b] - y[a], 2), 1e-9))) as t) u) q
       order by q.d desc, q.k limit 1;
      v_i[j] := coalesce(v_best, 0); v_d[j] := coalesce(v_far, 0);
    end loop;
    exit when cardinality(v_keep) >= 120;
    select q.o into j from unnest(v_d) with ordinality q(d, o) order by q.d desc, q.o limit 1;
    exit when v_i[j] = 0 or v_d[j] < v_least * v_least;
    v_keep := v_keep || v_i[j];
    v_a := v_a || v_i[j]; v_b := v_b || v_b[j]; v_i := v_i || 0; v_d := v_d || -1::double precision; v_b[j] := v_i[j]; v_d[j] := -1;
  end loop;

  select min(x[k]), max(y[k]), max(x[k]) - min(x[k]), max(y[k]) - min(y[k]) into v_x0, v_y1, v_w, v_h from unnest(v_keep) k;
  v_scale := 1000 / greatest(v_w, v_h, 1);
  select jsonb_agg(q.l order by q.seg) into v_lines from (
    select g[k] as seg, jsonb_agg(case when c = 0 then round((x[k] - v_x0) * v_scale) else round((v_y1 - y[k]) * v_scale) end order by k, c) as l from unnest(v_keep) k, generate_series(0, 1) c group by g[k]) q;
  return jsonb_build_object('v', 1, 'w', greatest(1, round(v_w * v_scale)), 'h', greatest(1, round(v_h * v_scale)), 'lines', v_lines);
end;
$function$;

-- 2. What a share shows of a trace: its drawing and, with something hidden only, the kilometres and the seconds of what is drawn (20270105150100).
create or replace function private.titan_trace_friends_v1(p_uid uuid, p_track jsonb, p_hide boolean, out shape jsonb, out km numeric, out seconds integer)
language sql stable security definer set search_path = '' as $$
  select private.titan_trace_shape_v1(s -> 'segs'), case when (s ->> 'cut')::boolean then greatest(0.1, round((s ->> 'distanceM')::numeric / 1000, 1)) end, case when (s ->> 'cut')::boolean then (s ->> 'seconds')::integer end
    from private.titan_trace_shared_v1(p_uid, p_track, p_hide) s where s is not null;
$$;

-- 3. The words next to a drawing with something hidden. p_real_km, p_real_min: the figures of the session; they give way to p_km and p_seconds, written the
-- same way, or go when there is nothing to tell. p_same: a share of this very session, where the time and the pace follow too and whole kilometres count;
-- otherwise only the very distance gives way. Any other figure is somebody's own words, and stays. The applications write the same in the fields beforehand
-- (js/core/trace-amis.js), so that nothing changes after « Partager ».
create or replace function private.titan_trace_text_v1(p_text text, p_real_km numeric[], p_real_min numeric[], p_km numeric, p_seconds integer, p_same boolean)
returns text language plpgsql immutable set search_path = '' as $function$
declare
  v text := p_text; f record; v_told text; v_min integer := round(p_seconds / 60.0); v_dot constant boolean := p_text ~ '\d\.\d';
  s constant text := '[\s\u00a0\u202f]*'; fin constant text := '(?![[:alnum:]])'; debut constant text := '(?<![\d:]|\d[.,])';
  -- What goes with a figure that is no longer told: « , », « en ».
  lien constant text := '(?:' || s || '[,·]|[\s\u00a0\u202f]+(?:en|in))?' || s; per_km constant text := s || '/' || s || 'km' || fin; per_h constant text := s || 'km' || s || '/' || s || 'h' || fin;
begin
  if p_same then
    for f in select distinct m[1] as w, m[2]::integer * 60 + m[3]::integer as x from regexp_matches(v, debut || '((\d{1,2})[:''’′](\d{2})["”″''’′]*)(?=' || per_km || ')', 'gi') m loop
      continue when not exists (select 1 from unnest(p_real_km) k, unnest(p_real_min) n where abs(f.x - n * 60 / k) <= 0.03 * f.x);
      v_told := (round(p_seconds / p_km)::integer / 60) || ':' || lpad((round(p_seconds / p_km)::integer % 60)::text, 2, '0');
      v := case when v_told is null then regexp_replace(v, lien || debut || f.w || per_km, '', 'gi') else regexp_replace(v, debut || f.w || '(?=' || per_km || ')', v_told, 'gi') end;
    end loop;
    for f in select distinct m[1] as w, replace(m[1], ',', '.')::numeric as x from regexp_matches(v, debut || '(\d{1,3}(?:[.,]\d{1,2})?)(?=' || per_h || ')', 'gi') m loop
      continue when not exists (select 1 from unnest(p_real_km) k, unnest(p_real_min) n where abs(f.x - k * 60 / n) <= 0.03 * f.x);
      v_told := trim_scale(round(p_km * 3600 / p_seconds, 1))::text; if not v_dot then v_told := replace(v_told, '.', ','); end if;
      v := case when v_told is null then regexp_replace(v, lien || debut || replace(f.w, '.', '\.') || per_h, '', 'gi') else regexp_replace(v, debut || replace(f.w, '.', '\.') || '(?=' || per_h || ')', v_told, 'gi') end;
    end loop;
    for f in select distinct m[1] as w, coalesce(m[2]::integer, 0) * 60 + coalesce(m[3], m[4], '0')::integer as x
               from regexp_matches(v, debut || '((\d{1,2})' || s || 'h(?:' || s || '(\d{1,2})(?:' || s || 'min)?)?|(\d{1,3})' || s || 'min)' || fin, 'gi') m loop
      continue when not exists (select 1 from unnest(p_real_min) n where abs(n - f.x) <= 1);
      v_told := case when v_min < 60 then v_min || ' min' when v_min % 60 = 0 then (v_min / 60) || ' h' else (v_min / 60) || ' h ' || lpad((v_min % 60)::text, 2, '0') end;
      v := case when v_told is null then regexp_replace(v, lien || debut || f.w || fin, '', 'gi') else regexp_replace(v, debut || f.w || fin, v_told, 'gi') end;
    end loop;
    for f in select distinct m[1] as w, coalesce(m[2]::integer, 0) * 60 + m[3]::integer + m[4]::integer / 60.0 as x from regexp_matches(v, debut || '((?:(\d{1,2}):)?(\d{1,3}):(\d{2}))(?![\d:]|' || per_km || ')', 'gi') m loop
      continue when not exists (select 1 from unnest(p_real_min) n where abs(n - f.x) <= 1);
      v_told := case when p_seconds >= 3600 then (p_seconds / 3600) || ':' || lpad((p_seconds / 60 % 60)::text, 2, '0') else (p_seconds / 60)::text end || ':' || lpad((p_seconds % 60)::text, 2, '0');
      v := case when v_told is null then regexp_replace(v, lien || debut || f.w || '(?![\d:])', '', 'gi') else regexp_replace(v, debut || f.w || '(?![\d:])', v_told, 'gi') end;
    end loop;
  end if;
  for f in select distinct m[1] as w, m[2] as sep, replace(m[1], ',', '.')::numeric as x from regexp_matches(v, debut || '(\d{1,6}(?:([.,])\d{1,2})?)(?=' || s || 'km' || fin || '(?!' || s || '/))', 'gi') m loop
    continue when not exists (select 1 from unnest(p_real_km) k where abs(k - f.x) <= case when p_same and f.sep is null then 1 when k >= 100 then 0.5 when p_same then 0.15 else 0.05 end);
    v_told := trim_scale(p_km)::text; if not coalesce(f.sep = '.', v_dot) then v_told := replace(v_told, '.', ','); end if;
    v := case when v_told is null then regexp_replace(v, lien || debut || replace(f.w, '.', '\.') || s || 'km' || fin || '(?!' || s || '/)', '', 'gi') else regexp_replace(v, debut || replace(f.w, '.', '\.') || '(?=' || s || 'km' || fin || '(?!' || s || '/))', v_told, 'gi') end;
  end loop;
  -- A word left alone by its figure: « , 52 min », « avant : ».
  if v <> p_text then v := regexp_replace(regexp_replace(regexp_replace(v, '^' || s || '[,·]' || s, ''), s || '[,·]?' || s || '$', ''), '^[^:]{1,20}:$', ''); end if;
  return v;
end;
$function$;

-- A share written after a drawing: the record of the same outing, or the one that beats it. A share without its session (the applications do not name a session
-- the server has not confirmed yet) is taken for this one when it is of the same sport and of the same days.
create or replace function private.titan_trace_same_v1(p_log uuid, p_sport text, p_at timestamptz, p_shown uuid, p_shown_sport text, p_shown_date timestamptz)
returns boolean language sql immutable set search_path = '' as $$
  select case when p_log is null then coalesce(p_sport, p_shown_sport) = p_shown_sport and p_at between p_shown_date - interval '1 day' and p_shown_date + interval '2 days' else p_log = p_shown end;
$$;
-- The words of one share, told again. « Longest distance » goes without its figure: what is shown is not the record. A record that beats this session names its
-- distance in its second line.
create or replace function private.titan_trace_retell_v1(p_kind text, p_trace private.titan_moment_traces, p_same boolean, inout title text, inout detail text)
language sql immutable set search_path = '' as $$
  select case when p_same then coalesce(nullif(private.titan_trace_text_v1(title, p_trace.real_km, p_trace.real_min, x.km, x.seconds, true), ''), 'Moment') else title end,
         case when p_same or p_kind = 'record' then nullif(private.titan_trace_text_v1(detail, p_trace.real_km, p_trace.real_min, x.km, x.seconds, p_same), '') else detail end
    from (select case when p_same and p_kind = 'record' then null else p_trace.km end as km, case when p_same and p_kind = 'record' then null else p_trace.seconds end as seconds) x;
$$;
create or replace function private.titan_trace_words()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare r record; v record;
begin
  for r in select t as trace, private.titan_trace_same_v1(new.log_id, new.sport, new.created_at, l.id, l.sport, l.date) as same
             from private.titan_moment_traces t join public.training_logs l on l.id = t.log_id where t.user_id = new.user_id and t.km is not null order by 2 desc, t.created_at desc loop
    select * into v from private.titan_trace_retell_v1(new.kind, r.trace, r.same, new.title, new.detail);
    new.title := v.title; new.detail := v.detail;
  end loop;
  return new;
end;
$function$;
drop trigger if exists titan_trace_words on public.titan_moments;
create trigger titan_trace_words before insert on public.titan_moments for each row when (new.title ~ '\d' or new.detail ~ '\d') execute function private.titan_trace_words();

-- 5. One's own session and its recorded or imported route; nothing for anybody else's, nor under 15. Counted in metres (open water), it stays without a trace.
create or replace function private.titan_session_trace_v1(p_log uuid, p_hide boolean, out route_id uuid, out shape jsonb, out km numeric, out seconds integer, out real_km numeric[], out real_min numeric[])
language sql stable security definer set search_path = '' as $$
  select r.id, f.shape, f.km, f.seconds, array(select distinct round(x, 2) from unnest(array[case when l.unit = 'km' then l.val end, r.distance_m / 1000.0]) x where x > 0 order by 1),
         array(select distinct round(x, 2) from unnest(array[private.titan_session_minutes(l.sport, l.unit, l.val, l.details), r.duration_s / 60.0]) x where x > 0 order by 1)
    from public.training_logs l join private.titan_routes r on r.user_id = l.user_id and r.event_id = l.client_event_id::text cross join lateral (select * from private.titan_trace_friends_v1(l.user_id, r.track, p_hide) offset 0) f
   where l.id = p_log and l.user_id = auth.uid() and private.titan_trace_age_v1(l.user_id) is not null and l.archived_at is null and l.unit is distinct from 'm' and r.origin in ('recorded', 'imported')
   order by r.created_at, r.id limit 1;
$$;

-- Do others read this outing in the person's own figures: the week of a group (a cairn is one of its works), a challenge in kilometres or in minutes, or the
-- totals of a public card, all sports together or one by one.
create or replace function private.titan_trace_elsewhere_v1(p_uid uuid, p_log uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guild_members g where g.user_id = p_uid)
      or exists (select 1 from public.titan_public_cards c where c.user_id = p_uid and c.enabled and (c.show_totals or c.show_sports))
      or exists (select 1 from public.titan_challenge_members m join public.titan_challenges c on c.id = m.challenge_id join public.training_logs l on l.id = p_log
                  where m.user_id = p_uid and m.status = 'joined' and c.metric in ('distance_km', 'effort_minutes', 'route', 'trial') and (c.sport is null or c.sport = l.sport) and c.ends_at >= l.date);
$$;

-- What the friends would see, start hidden and whole, and for the fields: what the words will tell next to each, and the person's own figures. Too short to hide
-- its start, an outing is not offered.
create or replace function public.titan_moment_trace_preview_v1(p_log_id uuid)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare c record; w record;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.traces_amis') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(auth.uid(), 'trace_preview', 120);
  select * into c from private.titan_session_trace_v1(p_log_id, true);
  if c.shape is null then return null; end if;
  select * into w from private.titan_session_trace_v1(p_log_id, false);
  return jsonb_build_object('cut', c.shape || jsonb_build_object('km', c.km, 's', c.seconds), 'whole', w.shape || jsonb_build_object('km', w.km, 's', w.seconds), 'km', to_jsonb(c.real_km), 'min', to_jsonb(c.real_min),
    'elsewhere', private.titan_trace_elsewhere_v1(auth.uid(), p_log_id));
end;
$function$;

-- The share and its trace, or neither. titan_moment_share keeps every rule of a share: account, suspension, twelve a day, the words.
create or replace function public.titan_moment_share_trace_v1(p_title text, p_detail text, p_sport text, p_log_id uuid, p_hide_start boolean default true)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := auth.uid(); s record; t private.titan_moment_traces; v jsonb; w record;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.traces_amis') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  t.age_said := private.titan_trace_age_v1(u);
  if t.age_said is null then raise exception 'TRACE_AGE' using errcode = '42501'; end if;
  perform private.titan_rate_limit(u, 'trace_share', 60);
  -- The lock of titan_private_zone_save_v1: a zone saved at the same moment is either in this drawing, or finds it and takes it back.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_zone:' || u::text, 0));
  t.hide_start := coalesce(p_hide_start, true);
  select * into s from private.titan_session_trace_v1(p_log_id, t.hide_start);
  if s.shape is null then raise exception 'TRACE_UNAVAILABLE' using errcode = '22023'; end if;
  t.user_id := u; t.log_id := p_log_id; t.route_id := s.route_id; t.shape := s.shape; t.km := s.km; t.seconds := s.seconds; t.real_km := s.real_km; t.real_min := s.real_min; t.created_at := now();
  if t.km is not null then select * into w from private.titan_trace_retell_v1('session', t, true, left(p_title, 200), left(p_detail, 300)); else select left(p_title, 200) as title, left(p_detail, 300) as detail into w; end if;
  v := public.titan_moment_share('session', w.title, w.detail, p_sport, p_log_id, 'friends');
  t.moment_id := (v ->> 'id')::uuid;
  insert into private.titan_moment_traces select t.*;
  -- The shares already made of this session follow what is shown now.
  if t.km is not null then
    update public.titan_moments m set title = x.title, detail = x.detail
      from (select b.id, r.title, r.detail from public.titan_moments b join public.training_logs l on l.id = p_log_id
             cross join lateral private.titan_trace_retell_v1(b.kind, t, private.titan_trace_same_v1(b.log_id, b.sport, b.created_at, l.id, l.sport, l.date), b.title, b.detail) r
             where b.user_id = u and b.id <> t.moment_id and (b.title ~ '\d' or b.detail ~ '\d')) x
     where m.id = x.id and (m.title, m.detail) is distinct from (x.title, x.detail);
  end if;
  return v;
end;
$function$;

-- The traces of the shares named, twenty at most, for whoever may read them now: { share: drawing }. What is refused is simply not there.
create or replace function public.titan_moment_traces_v1(p_ids uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '8s' as $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if cardinality(p_ids) > 20 then raise exception 'TOO_MANY' using errcode = '22023'; end if;
  if not private.titan_flag_on('screens.traces_amis') then return '{}'; end if;
  return (select coalesce(jsonb_object_agg(t.moment_id, t.shape), '{}')
    from private.titan_moment_traces t join public.titan_moments m on m.id = t.moment_id join public.training_logs l on l.id = t.log_id
   where t.moment_id = any (p_ids) and not m.hidden and l.archived_at is null and m.created_at > now() - interval '90 days' and private.titan_trace_age_v1(m.user_id) = t.age_said
     and (m.user_id = u or (m.visibility = 'friends' and private.titan_are_friends(u, m.user_id) and not exists (select 1 from public.profiles p where p.id = m.user_id and coalesce(p.is_suspended, false)))));
end;
$function$;

-- Whatever the flag says: what was shown can always be taken back.
create or replace function public.titan_moment_trace_remove_v1(p_moment uuid)
returns boolean language plpgsql security definer set search_path = '' as $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  delete from private.titan_moment_traces where moment_id = p_moment and user_id = auth.uid();
  return found;
end;
$function$;

-- 6. A private zone that would change what is already shown takes it back whole: it is not cut again.
-- Does a line already cut go through what a zone hides: its circle, drawn where private.titan_trace_lines_v1 draws it, and 500 m more?
create or replace function private.titan_line_meets_zone_v1(p_uid uuid, p_segs jsonb, p_lat double precision, p_lon double precision, p_radius_m integer)
returns boolean language sql stable security definer set search_path = '' set jit = off as $$
  with h as materialized (
    select p_lat * 1e5 + s.north_m / c.m as lat, p_lon * 1e5 + s.east_m / (c.m * cos(radians(p_lat))) as lon, c.m, c.m * cos(radians(p_lat)) as mx, (p_radius_m + 500)::double precision as r
      from (select 1.1119508::double precision as m) c cross join lateral private.titan_place_shift_v1(p_uid, p_lat, p_lon) s),
  p as (select h.r, s.n, q.n as i, (o.d - 36000000 * round(o.d / 36000000)) * h.mx as x, ((q.v ->> 0)::double precision - h.lat) * h.m as y
          from h, jsonb_array_elements(p_segs) with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality q(v, n), lateral (select (q.v ->> 1)::double precision - h.lon as d) o),
  e as (select r, x, y, lag(x, 1, x) over w as x0, lag(y, 1, y) over w as y0 from p window w as (partition by n order by i))
  select exists (select 1 from e where least(x, x0) < r and greatest(x, x0) > -r and least(y, y0) < r and greatest(y, y0) > -r and private.titan_edge_distance_v1(x0, y0, x, y) < r);
$$;

-- The routes one person gave to others, in an outing or a common challenge: those that go through this zone leave them. The distance told stays (whole
-- kilometres), with the outing, the challenge, the people and the results. Whoever comes to an outing still ahead is told, as for any change of its route.
-- Answers how many TITAN still shows: fourteen days after, an outing and a challenge leave the lists.
create or replace function private.titan_zone_takes_routes_v1(p_uid uuid, p_lat double precision, p_lon double precision, p_radius_m integer, out outings integer, out challenges integer)
language plpgsql security definer set search_path = '' as $function$
declare o record;
begin
  outings := 0;
  for o in select x.id, x.starts_at > now() - interval '14 days' and not x.hidden as shown, x.starts_at > now() and x.cancelled_at is null as ahead
             from private.titan_outings x where x.host_id = p_uid and x.line is not null and private.titan_line_meets_zone_v1(p_uid, x.line -> 'segs', p_lat, p_lon, p_radius_m) for update loop
    update private.titan_outings x set line = null, changed = case when o.ahead and not 'parcours' = any (x.changed) then x.changed || 'parcours'::text else x.changed end, changed_at = case when o.ahead then now() else x.changed_at end where x.id = o.id;
    if o.ahead then perform private.titan_notice(g.user_id, 'sortie', p_uid) from private.titan_outing_guests g where g.outing_id = o.id and g.status = 'going'; end if;
    if o.shown then outings := outings + 1; end if;
  end loop;
  with taken as (
    update private.titan_common_challenges x set line = null from public.titan_challenges c
     where c.id = x.challenge_id and c.creator_id = p_uid and x.line is not null and private.titan_line_meets_zone_v1(p_uid, x.line -> 'segs', p_lat, p_lon, p_radius_m) returning c.ends_at)
  select count(*) filter (where ends_at > now() - interval '14 days')::integer into challenges from taken;
end;
$function$;
create or replace function private.titan_trace_zone_changed()
returns trigger language plpgsql security definer set search_path = '' set jit = off as $function$
declare k double precision := 1.1119508 * cos(radians(new.lat)); r double precision := new.radius_m + 700; v_many boolean;
begin
  if tg_op = 'UPDATE' and new.lat = old.lat and new.lon = old.lon and new.radius_m <= old.radius_m then return null; end if;
  perform set_config('titan.zone_took', (select to_jsonb(z)::text from private.titan_zone_takes_routes_v1(new.user_id, new.lat, new.lon, new.radius_m) z), true);
  -- First the routes that come near, by their boxes; then only those whose drawing is no longer the same. Beyond 75,000 recorded points (two
  -- seconds of work), coming near is enough: saving a zone must never fail because it takes too long.
  v_many := (select coalesce(sum(q.points), 0) from private.titan_moment_traces t join private.titan_routes q on q.id = t.route_id where t.user_id = new.user_id) > 75000;
  delete from private.titan_moment_traces t using private.titan_routes q
   where t.user_id = new.user_id and q.id = t.route_id
     and exists (select 1 from (select x, y, lag(x, 1, x) over w as x0, lag(y, 1, y) over w as y0 from (
           select s.n, p.n as i, (d - 36000000 * round(d / 36000000)) * k as x, ((p.v ->> 0)::double precision - new.lat * 1e5) * 1.1119508 as y
             from jsonb_array_elements(q.track -> 'segs') with ordinality s(v, n), jsonb_array_elements(s.v) with ordinality p(v, n), lateral (select (p.v ->> 1)::double precision - new.lon * 1e5 as d) o) a
           window w as (order by n, i)) b where least(x, x0) < r and greatest(x, x0) > -r and least(y, y0) < r and greatest(y, y0) > -r)
     and case when v_many then true else (select f.shape from private.titan_trace_friends_v1(new.user_id, q.track, t.hide_start) f) is distinct from t.shape end;
  return null;
end;
$function$;
drop trigger if exists titan_trace_zone_changed on private.titan_private_zones;
create trigger titan_trace_zone_changed after insert or update of lat, lon, radius_m on private.titan_private_zones for each row execute function private.titan_trace_zone_changed();

-- The same function as before (20270105150100), which also answers what the zone took back: { id, created, outings, challenges }.
do $$ begin
  if to_regprocedure('private.titan_private_zone_save_before_traces_v1(uuid, text, double precision, double precision, integer)') is null then
    alter function public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer) rename to titan_private_zone_save_before_traces_v1;
    alter function public.titan_private_zone_save_before_traces_v1(uuid, text, double precision, double precision, integer) set schema private;
  end if;
end $$;
create or replace function public.titan_private_zone_save_v1(p_id uuid, p_name text, p_lat double precision, p_lon double precision, p_radius_m integer)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v jsonb;
begin
  perform set_config('titan.zone_took', '', true);
  v := private.titan_private_zone_save_before_traces_v1(p_id, p_name, p_lat, p_lon, p_radius_m);
  return v || coalesce(nullif(current_setting('titan.zone_took', true), '')::jsonb, '{"outings": 0, "challenges": 0}');
end;
$function$;

-- The common cut (20270105150100), for an outing and a common challenge. It waits for a zone being saved: the zone is either in this cut, or finds the route
-- and takes it back.
create or replace function private.titan_trace_cut_v1(p_uid uuid, p_track jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $function$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('titan_zone:' || p_uid::text, 0));
  return (select jsonb_agg(l.points order by l.first) from private.titan_trace_lines_v1(p_uid, p_track, true) l);
end;
$function$;

-- 7. The secret an account cuts with, written once: the one it has today, so that no hidden circle moves. It leaves the server for the account's own devices only.
create table if not exists private.titan_place_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  key text not null
);
alter table private.titan_place_keys enable row level security;
revoke all on private.titan_place_keys from public, anon, authenticated, service_role;
create or replace function private.titan_place_key_v1(p_uid uuid)
returns text language plpgsql volatile security definer set search_path = '' as $function$
declare v text;
begin
  select k.key into v from private.titan_place_keys k where k.user_id = p_uid;
  if v is not null then return v; end if;
  -- The first time: the first way of signing in; without any, the key of the server and the account.
  v := coalesce((select i.id::text from auth.identities i where i.user_id = p_uid order by date_trunc('milliseconds', i.created_at), i.id limit 1),
                (select k.key::text || p_uid::text from private.titan_zone_key k));
  insert into private.titan_place_keys(user_id, key) select u.id, v from auth.users u where u.id = p_uid on conflict (user_id) do nothing;
  return coalesce((select k.key from private.titan_place_keys k where k.user_id = p_uid), v);
end;
$function$;
-- One's own, for a route the server does not have yet (js/core/coupe-trace.js). The key of the server is told to nobody: such an account waits for the server.
create or replace function public.titan_my_place_key_v1()
returns text language plpgsql security definer set search_path = '' as $function$
declare v text;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  v := private.titan_place_key_v1(auth.uid());
  return case when length(v) = 36 then v end;
end;
$function$;
do $$ begin perform private.titan_place_key_v1(u.id) from auth.users u; end $$;

-- A zone already there: what it should have taken back is taken back now, the first time as after a way back.
do $$ begin perform private.titan_zone_takes_routes_v1(z.user_id, z.lat, z.lon, z.radius_m) from private.titan_private_zones z; end $$;
delete from private.titan_moment_traces t using private.titan_routes q
 where q.id = t.route_id and exists (select 1 from private.titan_private_zones z where z.user_id = t.user_id)
   and (select f.shape from private.titan_trace_friends_v1(t.user_id, q.track, t.hide_start) f) is distinct from t.shape;

-- The account export keeps every previous section and adds this one: the drawings shown, as they were shown.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_traces_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_traces_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_traces_v1(p_uid) || jsonb_build_object('sharedTraces', coalesce((
    select jsonb_agg(jsonb_build_object('shared_at', t.created_at, 'sport', m.sport, 'start_hidden', t.hide_start, 'shape', t.shape) order by t.created_at)
      from private.titan_moment_traces t join public.titan_moments m on m.id = t.moment_id where t.user_id = p_uid), '[]'::jsonb));
$$;

revoke all on function private.titan_trace_age_v1(uuid), private.titan_trace_shape_v1(jsonb), private.titan_trace_friends_v1(uuid, jsonb, boolean), private.titan_trace_text_v1(text, numeric[], numeric[], numeric, integer, boolean),
  private.titan_trace_same_v1(uuid, text, timestamptz, uuid, text, timestamptz), private.titan_trace_retell_v1(text, private.titan_moment_traces, boolean, text, text), private.titan_trace_words(), private.titan_session_trace_v1(uuid, boolean),
  private.titan_trace_elsewhere_v1(uuid, uuid), private.titan_line_meets_zone_v1(uuid, jsonb, double precision, double precision, integer), private.titan_zone_takes_routes_v1(uuid, double precision, double precision, integer),
  private.titan_private_zone_save_before_traces_v1(uuid, text, double precision, double precision, integer), private.titan_trace_cut_v1(uuid, jsonb), private.titan_place_key_v1(uuid), private.titan_trace_zone_changed(), private.titan_export_extras_before_traces_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;
revoke all on function public.titan_moment_trace_preview_v1(uuid), public.titan_moment_share_trace_v1(text, text, text, uuid, boolean), public.titan_moment_traces_v1(uuid[]), public.titan_moment_trace_remove_v1(uuid),
  public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer), public.titan_my_place_key_v1() from public, anon, authenticated;
grant execute on function public.titan_moment_trace_preview_v1(uuid), public.titan_moment_share_trace_v1(text, text, text, uuid, boolean), public.titan_moment_traces_v1(uuid[]), public.titan_moment_trace_remove_v1(uuid),
  public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer), public.titan_my_place_key_v1() to authenticated;

notify pgrst, 'reload schema';
