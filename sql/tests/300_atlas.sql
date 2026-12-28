-- Mission N5 — the Atlas on the server: closed flag, rights, Élan and active days, one action once, the final journal, the export, the deletion.
-- The rules themselves are compared move by move with the shared module in sql/tests/300_atlas_parity.sql. Full rollback.
begin;
create or replace function pg_temp.player() returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid();
begin insert into auth.users(id, raw_user_meta_data) values (u, '{}'); return u; end $f$;
create or replace function pg_temp.session(u uuid, day date, minutes numeric, saved timestamptz default null, more jsonb default '{}') returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); at timestamptz := least((day::timestamp + interval '10 hours') at time zone 'Europe/Paris', now());
  who text := current_setting('request.jwt.claims', true);
begin
  -- The fixture writes as the server does, then gives the hand back to the player.
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, created_at)
  values (v, u, 'yoga', minutes, 'min', 10, at, jsonb_build_object('serverReward', true, 'timezone', 'Europe/Paris', 'duration', minutes,
    'effort', jsonb_build_object('minutes', minutes, 'effort_minutes', minutes)) || more, coalesce(saved, at));
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return v;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$
begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.today() returns date language sql as $f$ select (now() at time zone 'Europe/Paris')::date $f$;
create or replace function pg_temp.monday(weeks integer default 0) returns date language sql as $f$
  select pg_temp.today() - (extract(isodow from pg_temp.today())::int - 1) - 7 * weeks $f$;

-- 1. Without the flag, nothing answers, and nothing is written.
do $$
declare u uuid := pg_temp.player();
begin
  perform pg_temp.as_user(u);
  assert not private.titan_flag_on('screens.atlas'), 'the migration opens nothing';
  assert pg_temp.err('select public.titan_atlas_v1()') = 'FEATURE_DISABLED', 'closed: no read';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', gen_random_uuid(), '{"v":"allumer"}')) = 'FEATURE_DISABLED', 'closed: no action';
  assert not exists (select 1 from private.atlas_state), 'and no state is created';
end $$;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.atlas', true, 100, 'QA')
  on conflict (key) do update set enabled = true, rollout = 100;

-- 2. Rights: a signed-in player calls two functions and touches no table.
do $$
declare t text;
begin
  foreach t in array array['atlas_packs', 'atlas_state', 'atlas_events', 'atlas_elan', 'atlas_works', 'atlas_marks'] loop
    assert (select relrowsecurity from pg_class where oid = ('private.' || t)::regclass), 'row security on ' || t;
    assert not has_table_privilege('authenticated', 'private.' || t, 'SELECT, INSERT, UPDATE, DELETE') and not has_table_privilege('anon', 'private.' || t, 'SELECT'), t || ' is closed';
  end loop;
  assert has_function_privilege('authenticated', 'public.titan_atlas_v1(date)', 'EXECUTE') and has_function_privilege('authenticated', 'public.titan_atlas_act_v1(uuid,jsonb)', 'EXECUTE'), 'two open functions';
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname like 'titan_atlas%'
    and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))), 'the inner functions are closed';
  perform set_config('request.jwt.claims', '', true);
  assert pg_temp.err('select public.titan_atlas_v1()') = 'AUTH_REQUIRED', 'nobody without an account';
end $$;

-- 3. The first visit: the active days of the past thirty days give fourteen at most; ten minutes make a day; TITAN+ and effort change nothing.
create function pg_temp.welcome(p_opened date default pg_temp.today()) returns text language sql as $$ select private.titan_atlas_week(p_opened - 30)::text $$;
do $$
declare u uuid := pg_temp.player(); e uuid := pg_temp.player(); r jsonb; m date := pg_temp.monday(1); k integer;
begin
  perform pg_temp.session(u, m - 5, 60), pg_temp.session(u, m, 30), pg_temp.session(u, m + 1, 9), pg_temp.session(u, m + 2, 10), pg_temp.session(u, m + 2, 90);
  perform pg_temp.session(e, m, 240), pg_temp.session(e, m + 3, 240);
  update public.profiles set is_elite = true, elite_ends_at = now() + interval '30 days' where id = e;
  perform pg_temp.as_user(u);
  r := public.titan_atlas_v1();
  assert (r #>> '{state,elan}')::int = 14, 'two active days of last week and one of the week before: 6 + 4 + 6, fourteen at most, got ' || (r #>> '{state,elan}');
  assert r ->> 'opened' = pg_temp.today()::text and r -> 'weeks' = jsonb_build_object(pg_temp.welcome(), 14), 'one line, before every other week: ' || r::text;
  assert r #>> '{state,regions,aube,lieu}' = 'hameau' and r -> 'journal' = '[]'::jsonb, 'at the hamlet, with an empty chronicle';
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 14, 'a second visit gives nothing more';
  perform pg_temp.as_user(e);
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 10, 'the same with TITAN+ and four times the minutes';
  perform pg_temp.as_user(pg_temp.player());
  r := public.titan_atlas_v1();
  assert (r #>> '{state,elan}')::int = 0 and r ->> 'opened' = pg_temp.today()::text, 'a new account starts at zero, from today';
  -- The Atlas is opened first, then a month arrives from a watch: it completes the fourteen and adds nothing else.
  for k in 1..extract(isodow from pg_temp.today())::integer - 1 loop perform pg_temp.session(e, pg_temp.today() - k, 60); end loop;
  foreach k in array array[9, 13, 16, 20, 25, 30] loop perform pg_temp.session(e, pg_temp.today() - k, 60, now()); end loop;
  perform pg_temp.as_user(e);
  r := public.titan_atlas_v1();
  assert (r #>> '{state,elan}')::int = 14 and r -> 'weeks' = jsonb_build_object(pg_temp.welcome(), 14), 'a month imported after the opening: ' || r::text;
  -- Today is after the opening: it counts in full, at its rank in the week.
  perform pg_temp.session(e, pg_temp.today(), 30);
  k := extract(isodow from pg_temp.today())::integer;
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 14 + private.titan_atlas_week_elan(k) - private.titan_atlas_week_elan(k - 1), 'day ' || k || ' of its week';
end $$;

-- 4. The weekly scale, a late entry, a withdrawn session: never a debt, never given twice.
do $$
declare u uuid := pg_temp.player(); r jsonb; m date := pg_temp.monday(2); d integer; ids uuid[] := '{}'; k uuid;
begin
  assert array(select private.titan_atlas_week_elan(n) from generate_series(-1, 7) n) = array[0, 0, 6, 10, 12, 13, 14, 14, 14], '6, 4, 2, 1, 1, then nothing';
  perform pg_temp.session(u, m, 30);
  perform pg_temp.as_user(u);
  assert (public.titan_atlas_v1(m) #>> '{state,elan}')::int = 6, 'one day';
  for d in 1..6 loop ids := ids || pg_temp.session(u, m + d, 20, now()); end loop;
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 14, 'seven days, entered later: the whole week is 14';
  update public.training_logs set archived_at = now() where id = any (ids);
  r := public.titan_atlas_v1();
  assert (r #>> '{state,elan}')::int = 6 and r -> 'weeks' = jsonb_build_object(m, 6), 'the six withdrawn days leave: ' || r::text;
  update public.training_logs set archived_at = null where id = any (ids);
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 14, 'and come back once';
  -- Everything is spent, then the sessions leave: the balance stops at zero and what comes back is not paid twice.
  update private.atlas_state set state = jsonb_set(state, '{elan}', '3') where user_id = u;
  update public.training_logs set archived_at = now() where user_id = u;
  r := public.titan_atlas_v1();
  assert (r #>> '{state,elan}')::int = 0 and r -> 'weeks' = jsonb_build_object(m, 11), 'no debt; eleven Élan of that week are already spent: ' || r::text;
  update public.training_logs set archived_at = null where user_id = u;
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 3, 'the return gives back three, not fourteen';
  -- Thirty days of delay, no more. The rule compares the day of the session, where the player lives, with the UTC day it was saved: the test counts
  -- from that UTC day. In Paris nobody loses a day: beyond thirty times 24 hours the server saves the session as historical, which the Atlas does
  -- not read (this fixture writes straight into the table, without that step).
  -- KNOWN LIMIT, STILL TO BE FIXED (here, in js/core/atlas-moteur.js and in its mobile copy): west of UTC, in the evening, the thirtieth day can be
  -- refused. In Martinique at 20:30 on 27 December, a session of 27 November at 21:00 gets its XP, but its day gives no Élan.
  k := pg_temp.session(u, (now() at time zone 'UTC')::date - 31, 40, now() + interval '1 second');
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 3, 'thirty-one days late: nothing';
  perform pg_temp.session(u, pg_temp.today() - 29, 40, now() + interval '1 second');
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 9, 'twenty-nine days late, before the opening: six, in the line of the welcome';
  assert (select days from private.atlas_elan where user_id = u and week = pg_temp.welcome(m)::date) = array[pg_temp.today() - 29], 'a day is written on one line only';
  -- A flagged session counts for nothing.
  k := pg_temp.session(u, pg_temp.monday(1), 40);
  update public.training_logs set is_suspicious = true where id = k;
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 9, 'a flagged session is not a day';
end $$;

-- 4 bis. Months later, the line of the welcome is older than the 120 days read again, while some of its sessions still are in them: it is settled,
-- and every visit gives the same balance.
do $$
declare u uuid := pg_temp.player(); r jsonb; o date := pg_temp.today() - 100;
begin
  perform pg_temp.as_user(u);
  perform private.titan_atlas_open(u);
  update private.atlas_state set opened = o where user_id = u;
  insert into private.atlas_elan(user_id, week, days, elan) values (u, pg_temp.welcome(o)::date, array[o - 2, o - 1], 10);
  update private.atlas_state set state = jsonb_set(state, '{elan}', '10') where user_id = u;
  perform pg_temp.session(u, o - 2, 40), pg_temp.session(u, o - 1, 40);
  for i in 1..3 loop
    r := public.titan_atlas_v1();
    assert (r #>> '{state,elan}')::int = 10 and r #> array['weeks', pg_temp.welcome(o)] = '10', format('visit %s: %s in hand, book %s', i, r #>> '{state,elan}', r -> 'weeks');
  end loop;
  assert not exists (select 1 from private.atlas_events where user_id = u and kind = 'elan'), 'nothing is given a second time';
end $$;

-- 5. One action, once. The same id again gives the same state; another content under that id is refused; a refusal writes nothing.
do $$
declare u uuid := pg_temp.player(); a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r jsonb; again jsonb; n bigint;
begin
  perform pg_temp.session(u, pg_temp.monday(1), 30), pg_temp.session(u, pg_temp.monday(1) + 1, 30), pg_temp.session(u, pg_temp.monday(1) + 2, 30);
  perform pg_temp.as_user(u);
  r := public.titan_atlas_act_v1(a, '{"v":"allumer"}');
  assert (r #>> '{state,elan}')::int = 12 - 3 and (r ->> 'replayed')::boolean = false, 'the first beacon, without a read before it: ' || r::text;
  assert r #> '{journal,0}' @> '{"t":"balise","lieu":"hameau","n":-3}', 'written in the chronicle: ' || (r -> 'journal')::text;
  again := public.titan_atlas_act_v1(a, '{"v":"allumer"}');
  assert (again ->> 'replayed')::boolean and again -> 'state' = r -> 'state' and again -> 'journal' = r -> 'journal', 'sent twice, paid once';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', a, '{"v":"voyager","chemin":"hameau~pont"}')) = 'EVENT_CONTENT_CONFLICT', 'one id, one content';
  select count(*) into n from private.atlas_events where user_id = u;
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', b, '{"v":"allumer"}')) = 'ATLAS_DEJA', 'already lit';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', b, '{"v":"voler"}')) = 'ATLAS_INCONNU', 'an unknown verb';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', b, '"allumer"')) = 'ATLAS_INCONNU' and pg_temp.err(format('select public.titan_atlas_act_v1(%L, null)', b)) = 'ATLAS_INCONNU'
    and pg_temp.err('select public.titan_atlas_act_v1(null, ''{"v":"allumer"}'')') = 'ATLAS_INCONNU', 'a malformed call';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', b, jsonb_build_object('v', 'equiper', 'nom', repeat('a', 2000)))) = 'ATLAS_INCONNU', 'an oversized call';
  assert (select count(*) from private.atlas_events where user_id = u) = n, 'a refusal leaves no trace';
  -- The free id is still free: a refused action can be replaced by another one.
  r := public.titan_atlas_act_v1(b, '{"v":"voyager","chemin":"hameau~pont"}');
  assert r #>> '{state,regions,aube,lieu}' = 'pont', 'arrived at the bridge';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', gen_random_uuid(), '{"v":"voyager","chemin":"pont~belvedere"}')) in ('ATLAS_FERME', 'ATLAS_INCONNU'), 'no way through a broken bridge';
  -- Two players do not meet: the same id belongs to each.
  perform pg_temp.as_user(pg_temp.player());
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', a, '{"v":"allumer"}')) = 'ATLAS_ELAN', 'without Élan, no beacon, and another player''s id is not a replay';
  -- A suspended account reads and does nothing.
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_suspended = true where id = u;
  perform pg_temp.as_user(u);
  assert pg_temp.err('select public.titan_atlas_v1()') = 'AUTH_REQUIRED' and pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', gen_random_uuid(), '{"v":"allumer"}')) = 'AUTH_REQUIRED', 'suspended';
end $$;

-- 6. The journal: written once, complete enough to rebuild the state, exported with the account and gone with it.
do $$
declare u uuid := pg_temp.player(); s jsonb; x jsonb; log uuid;
begin
  perform pg_temp.session(u, pg_temp.monday(1), 30), pg_temp.session(u, pg_temp.monday(1) + 1, 30);
  log := pg_temp.session(u, pg_temp.monday(1) + 2, 30);
  perform pg_temp.as_user(u);
  perform public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"allumer"}'), public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"equiper","nom":"Lou"}'),
    public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"equiper","aide":"fauteuil"}'), public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"voyager","chemin":"hameau~pont"}');
  update public.training_logs set archived_at = now() where id = log;
  perform public.titan_atlas_v1();
  select state into s from private.atlas_state where user_id = u;
  assert private.titan_atlas_rebuild(u) = s, 'the journal alone gives the same state: ' || private.titan_atlas_rebuild(u)::text || ' / ' || s::text;
  assert (select sum(delta) from private.atlas_events where user_id = u) = (s ->> 'elan')::int, 'and the same accounts';
  assert pg_temp.err(format('update private.atlas_events set delta = 100 where user_id = %L', u)) = 'ATLAS_JOURNAL_IS_FINAL', 'a line of the journal is never rewritten';
  -- A free work leaves its mark, once.
  update private.atlas_state set state = jsonb_set(jsonb_set(state, '{savoirs,ouvrage}', '3'), '{elan}', '30') where user_id = u;
  perform public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"construire","libre":"banc"}');
  assert (select array_agg(place || ' ' || kind) from private.atlas_marks where user_id = u) = array['pont banc'], 'a bench at the bridge';
  x := private.titan_export_extras_v1(u) -> 'atlas';
  assert x #>> '{state,state,perso,nom}' = 'Lou' and jsonb_array_length(x -> 'events') = (select count(*) from private.atlas_events where user_id = u)
    and jsonb_array_length(x -> 'marks') = 1 and jsonb_array_length(x -> 'elan') = 1 and x::text not like '%' || u || '%', 'the export: ' || left(x::text, 400);
  delete from auth.users where id = u;
  assert not exists (select 1 from private.atlas_state where user_id = u) and not exists (select 1 from private.atlas_events where user_id = u)
    and not exists (select 1 from private.atlas_elan where user_id = u) and not exists (select 1 from private.atlas_marks where user_id = u), 'nothing stays after the account';
end $$;

-- 6 bis. A game begun without an account: its days count in full since its opening when the Atlas of the account is born, thirty days back at most, once,
-- never invented.
do $$
declare u uuid := pg_temp.player(); v uuid := pg_temp.player(); w uuid := pg_temp.player(); p uuid; k integer;
begin
  -- Two active days in each of the last three full weeks, all sent today with the creation of the account.
  foreach p in array array[u, v] loop
    for k in 1..3 loop perform pg_temp.session(p, pg_temp.monday(k) + 5, 30, now() - interval '1 minute'), pg_temp.session(p, pg_temp.monday(k) + 6, 30, now() - interval '1 minute'); end loop;
  end loop;
  perform pg_temp.as_user(u);
  assert (public.titan_atlas_v1() #>> '{state,elan}')::int = 14, 'nothing said: fourteen at most';
  assert (public.titan_atlas_v1(pg_temp.monday(3)) #>> '{state,elan}')::int = 14, 'said too late: nothing changes';
  perform pg_temp.as_user(v);
  assert (public.titan_atlas_v1(pg_temp.monday(3)) #>> '{state,elan}')::int = 30, 'the three weeks of the game';
  assert (public.titan_atlas_v1(pg_temp.monday(3)) #>> '{state,elan}')::int = 30, 'once';
  assert (select opened from private.atlas_state where user_id = v) = pg_temp.monday(3), 'since the first day of the game';
  perform pg_temp.as_user(w);
  assert (public.titan_atlas_v1('2020-01-06') #>> '{state,elan}')::int = 0, 'no session, no Élan';
  assert (select opened from private.atlas_state where user_id = w) = pg_temp.today() - 30, 'thirty days back, no more';
  perform pg_temp.as_user(pg_temp.player());
  assert public.titan_atlas_v1(pg_temp.today() + 5) ->> 'opened' = pg_temp.today()::text, 'never a day to come';
end $$;

-- 6 ter. A second reading of the region keeps its own key: the first one is not touched, the chronicle says which is which, the state is rebuilt.
do $$
declare u uuid := pg_temp.player(); r jsonb; v_first jsonb;
begin
  perform pg_temp.session(u, pg_temp.today(), 30), pg_temp.session(u, pg_temp.today() - 1, 30);
  perform pg_temp.as_user(u);
  perform public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"allumer"}');
  select state #> '{regions,aube}' into v_first from private.atlas_state where user_id = u;
  update private.atlas_state set state = jsonb_set(jsonb_set(state, '{region}', '"aube#2"'), '{regions,aube#2}', private.titan_atlas_new((select pack from private.atlas_packs where region = 'aube' and version = 1)) #> '{regions,aube}') where user_id = u;
  r := public.titan_atlas_act_v1(gen_random_uuid(), '{"v":"allumer"}');
  assert r #> '{state,regions,aube}' = v_first and r #>> '{state,regions,aube#2,faits,balise.hameau}' = '1', 'the first reading is intact: ' || r::text;
  assert r #>> '{journal,0,region}' = 'aube#2' and r #>> '{journal,1,region}' = 'aube', 'each line keeps its reading';
  assert (select count(*) from private.atlas_events where user_id = u and region = 'aube#2') = 1, 'in the journal too';
end $$;

-- 7. A new version of the region does not move a player who has begun; the first version is the one of the shared module.
do $$
declare u uuid := pg_temp.player(); v uuid := pg_temp.player();
begin
  perform pg_temp.as_user(u); perform public.titan_atlas_v1();
  insert into private.atlas_packs (region, version, pack) select region, 2, pack || '{"version":2}' from private.atlas_packs where region = 'aube' and version = 1;
  assert public.titan_atlas_v1() #>> '{state,regions,aube,version}' = '1', 'the version of the first day';
  perform pg_temp.as_user(v);
  assert public.titan_atlas_v1() #>> '{state,regions,aube,version}' = '2', 'a new player takes the new one';
end $$;
rollback;
