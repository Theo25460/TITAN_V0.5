-- The village on the server: closed flag, rights, one balance, the Monday of the coins, a gesture once, the day of a phone, what has been seen, the export and
-- the deletion. The rules themselves are compared move by move with the shared module in sql/tests/300_village_parity.sql. Full rollback.
begin;
create or replace function pg_temp.player(p_credits integer default 200) returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid();
begin
  -- The fixture writes as the server does.
  perform set_config('request.jwt.claims', '', true);
  insert into auth.users(id, raw_user_meta_data) values (u, '{}');
  update public.profiles set credits = p_credits where id = u;
  return u;
end $f$;
create or replace function pg_temp.session(u uuid, day date, minutes numeric, saved timestamptz default null) returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); at timestamptz := least((day::timestamp + interval '10 hours') at time zone 'Europe/Paris', now()); who text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, created_at)
  values (v, u, 'yoga', minutes, 'min', 10, at, jsonb_build_object('serverReward', true, 'timezone', 'Europe/Paris', 'duration', minutes, 'effort', jsonb_build_object('minutes', minutes, 'effort_minutes', minutes)), coalesce(saved, at));
  perform set_config('request.jwt.claims', coalesce(who, ''), true);
  return v;
end $f$;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.today() returns date language sql as $f$ select (now() at time zone 'Europe/Paris')::date $f$;
create or replace function pg_temp.monday(weeks integer default 0) returns date language sql as $f$ select pg_temp.today() - (extract(isodow from pg_temp.today())::int - 1) - 7 * weeks $f$;
create or replace function pg_temp.coins(u uuid) returns integer language sql as $f$ select credits from public.profiles where id = u $f$;
create or replace function pg_temp.act(a jsonb, d date default null) returns jsonb language sql as $f$ select public.titan_village_act_v1(gen_random_uuid(), a, d) $f$;

-- 1. Without the flag, nothing answers and nothing is written.
do $$
declare u uuid := pg_temp.player();
begin
  perform pg_temp.as_user(u);
  assert not private.titan_flag_on('screens.village'), 'the migration opens nothing';
  assert (select paid_from is null from private.village_settings), 'and pays nothing';
  assert pg_temp.err('select public.titan_village_v1()') = 'FEATURE_DISABLED' and pg_temp.err('select pg_temp.act(''{"v":"visite"}'')') = 'FEATURE_DISABLED'
    and pg_temp.err('select public.titan_village_seen_v1(''{}'')') = 'FEATURE_DISABLED', 'closed';
  assert not exists (select 1 from private.village_state), 'no village is made';
end $$;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.village', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;

-- 2. Rights: a signed-in player calls three functions and touches no table.
do $$
declare t text;
begin
  foreach t in array array['village_rules', 'village_settings', 'village_state', 'village_events', 'village_memory', 'convalescence'] loop
    assert (select relrowsecurity from pg_class where oid = ('private.' || t)::regclass), 'row security on ' || t;
    assert not has_table_privilege('authenticated', 'private.' || t, 'SELECT, INSERT, UPDATE, DELETE') and not has_table_privilege('anon', 'private.' || t, 'SELECT'), t || ' is closed';
  end loop;
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname like 'titan_village%'
    and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))), 'the inner functions are closed';
  perform set_config('request.jwt.claims', '', true);
  assert pg_temp.err('select public.titan_village_v1()') = 'AUTH_REQUIRED', 'nobody without an account';
  -- v2-44 brings that function: without it, as here, the base refuses.
  drop function if exists private.titan_village_replaces_credits_v1();
  assert pg_temp.err('update private.village_settings set paid_from = date ''2027-01-04''') = 'VILLAGE_CREDITS_STILL_GIVEN', 'no date as long as sessions give credits';
  assert pg_temp.err('delete from private.village_settings; insert into private.village_settings (paid_from) values (date ''2027-01-04'')') = 'VILLAGE_CREDITS_STILL_GIVEN', 'nor by another way';
  assert (select paid_from is null from private.village_settings), 'still no date';
  -- What the later migration will bring, for the rest of this test only.
  create function private.titan_village_replaces_credits_v1() returns boolean language sql immutable as 'select true';
  revoke all on function private.titan_village_replaces_credits_v1() from public, anon, authenticated;
  for i in 0 .. 6 loop assert pg_temp.err(format('update private.village_settings set paid_from = %L', date '2027-01-04' + i)) = 'ok', 'the coins start on any day'; end loop;
  update private.village_settings set paid_from = null;
end $$;

-- 3. Before the day of the coins: a day gives a step, no coin. The coins are those of the account, spent and given back there.
do $$
declare u uuid := pg_temp.player(); v jsonb; k uuid := gen_random_uuid(); n integer;
begin
  perform pg_temp.session(u, pg_temp.today(), 30);
  perform pg_temp.as_user(u);
  v := public.titan_village_v1();
  assert v #>> '{state,pieces}' = '200' and pg_temp.coins(u) = 200 and v #>> '{state,paye}' is null, 'no coin for the day: ' || v::text;
  assert (select sum(x.value::integer) from jsonb_each_text(v #> '{state,comptes}') x) = 1 and v #> '{state,progres,habitants}' ? 'joren', 'a step, and two people at the gate';
  assert not exists (select 1 from private.village_state where user_id = u and state ? 'pieces'), 'no second balance';
  v := public.titan_village_act_v1(k, '{"v":"batir","id":"tour"}');
  assert v #>> '{state,batiments,tour}' = '1' and v #>> '{state,pieces}' = '130' and pg_temp.coins(u) = 130 and v #>> '{told,0,fini}' = 'true' and not (v ->> 'replayed')::boolean, 'the tower: ' || v::text;
  -- The same gesture sent again gives the same answer once; another gesture under the same name is refused.
  v := public.titan_village_act_v1(k, '{"v":"batir","id":"tour"}');
  assert (v ->> 'replayed')::boolean and pg_temp.coins(u) = 130 and v #>> '{told,0,type}' = 'batir', 'sent twice, paid once';
  assert pg_temp.err(format('select public.titan_village_act_v1(%L, %L)', k, '{"v":"annuler"}')) = 'EVENT_CONTENT_CONFLICT', 'one name, one gesture';
  -- A refusal writes nothing.
  n := (select count(*) from private.village_events where user_id = u);
  assert pg_temp.err('select pg_temp.act(''{"v":"batir","id":"remparts"}'')') = 'VILLAGE_BOUGER' and pg_temp.err('select pg_temp.act(''{"v":"voler"}'')') = 'VILLAGE_INCONNU'
    and pg_temp.err('select pg_temp.act(''{"v":"choisir"}'')') = 'VILLAGE_FERME' and pg_temp.err('select pg_temp.act(''[]'')') = 'VILLAGE_INCONNU'
    and pg_temp.err(format('select pg_temp.act(%L)', jsonb_build_object('v', 'visite', 'x', repeat('a', 500)))) = 'VILLAGE_INCONNU', 'refused';
  assert (select count(*) from private.village_events where user_id = u) = n and pg_temp.coins(u) = 130, 'and nothing moves';
  perform pg_temp.act('{"v":"annuler"}');
  assert pg_temp.coins(u) = 200, 'given back';
  assert (select sum(delta) from private.village_events where user_id = u) = 0 and (select balance from private.village_events where user_id = u order by id desc limit 1) = 200, 'the journal holds the same accounts';
  assert pg_temp.err(format('update private.village_events set delta = 100 where user_id = %L', u)) = 'VILLAGE_JOURNAL_IS_FINAL', 'a line of the journal is never rewritten';
end $$;

-- 4. The day of the coins, here a Monday: 160, 40, 40, 20, 20. The weeks before are never paid, and a session taken back takes back what is not spent.
do $$
declare u uuid := pg_temp.player(0); d integer; log uuid; v jsonb;
begin
  perform pg_temp.session(u, pg_temp.monday(2), 30), pg_temp.session(u, pg_temp.monday(1), 30);
  log := pg_temp.session(u, pg_temp.monday(1) + 1, 30);
  perform pg_temp.as_user(u);
  perform public.titan_village_v1(pg_temp.monday(2));
  perform public.titan_village_v1();
  assert pg_temp.coins(u) = 0, 'nothing before the date';
  update private.village_settings set paid_from = pg_temp.monday(1);
  v := public.titan_village_v1();
  assert pg_temp.coins(u) = 200 and v #> '{state,livre}' = jsonb_build_object(pg_temp.monday(1), 200), 'one week of two days, the one before is not paid: ' || (v #>> '{state,livre}');
  perform public.titan_village_v1();
  assert pg_temp.coins(u) = 200, 'read again, paid once';
  perform pg_temp.act('{"v":"batir","id":"auberge"}'), pg_temp.act('{"v":"batir","id":"tour"}');
  assert pg_temp.coins(u) = 0, 'spent';
  update public.training_logs set archived_at = now() where id = log;
  perform public.titan_village_v1();
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set credits = 100 where id = u;
  perform pg_temp.as_user(u);
  perform public.titan_village_v1();
  assert pg_temp.coins(u) = 100 and (select state #>> '{batiments,auberge}' from private.village_state where user_id = u) = '1', 'no debt, and what is built stays';
  -- The coins given elsewhere (a quest of the site) are the same ones.
  assert public.titan_village_v1() #>> '{state,pieces}' = '100', 'one balance';
  update private.village_settings set paid_from = null;
  perform public.titan_village_v1();
  assert pg_temp.coins(u) = 100, 'the date taken away takes nothing back';
end $$;

-- 5. Without an account first: the day it began, thirty days back at most; each gesture says its day, never before the last one seen nor after today.
do $$
declare u uuid := pg_temp.player(); w uuid := pg_temp.player(); v jsonb; b date := pg_temp.today() - 12;
begin
  perform pg_temp.session(u, b, 30, now()), pg_temp.session(u, b + 2, 30, now()), pg_temp.session(u, b + 4, 30, now());
  perform pg_temp.as_user(u);
  v := public.titan_village_v1(b, 4321);
  assert v #>> '{state,ouvert}' = b::text and v #>> '{state,jour}' = b::text and v #>> '{state,graine}' = '4321', 'the village as it was: ' || v::text;
  v := pg_temp.act('{"v":"batir","id":"tour"}', b);
  assert v #>> '{state,jour}' = b::text, 'on the first day';
  v := pg_temp.act('{"v":"visite"}', b + 2);
  assert v #> '{state,progres,habitants}' ? 'marthe', 'the visit of the third day';
  v := pg_temp.act('{"v":"visite"}', b);
  assert v #>> '{state,jour}' = (b + 2)::text, 'the village does not go back';
  v := pg_temp.act('{"v":"visite"}', pg_temp.today() + 300);
  assert v #>> '{state,jour}' = pg_temp.today()::text, 'nor beyond today';
  assert public.titan_village_v1(b - 5, 9) #>> '{state,graine}' = '4321', 'the beginning is said once';
  perform pg_temp.as_user(w);
  assert public.titan_village_v1(pg_temp.today() - 400) #>> '{state,ouvert}' = (pg_temp.today() - 30)::text, 'thirty days at most';
end $$;

-- 6. What has been seen: two devices join what they know, names and dates only, forty sentences at most.
do $$
declare u uuid := pg_temp.player(); v jsonb;
begin
  perform pg_temp.as_user(u);
  assert pg_temp.err('select public.titan_village_seen_v1(''{}'')') = 'VILLAGE_INCONNU', 'no village, nothing seen';
  perform public.titan_village_v1();
  perform public.titan_village_seen_v1('{"vues":{"mouettes":"2027-01-04","neige":"2027-01-02"},"inedit":"2027-01-04","dites":["joren/calme/1pgjdyu"]}');
  v := public.titan_village_seen_v1('{"vues":{"mouettes":"2027-01-03","chat":"2027-01-05"},"changes":{"fete-des-neiges":"2027-01-05"}}');
  assert public.titan_village_seen_v1('{"changes":{"fete-des-neiges":"2027-01-09"}}') = v, 'a change keeps the first day it was seen';
  assert v = '{"vues":{"mouettes":"2027-01-04","neige":"2027-01-02","chat":"2027-01-05"},"changes":{"fete-des-neiges":"2027-01-05"},"inedit":"2027-01-04","dites":["joren/calme/1pgjdyu"]}', 'joined: ' || v::text;
  assert public.titan_village_v1() -> 'seen' = v, 'and read with the village';
  v := public.titan_village_seen_v1(jsonb_build_object('dites', (select jsonb_agg('lison/repos/a' || k) from generate_series(1, 60) k)));
  assert jsonb_array_length(v -> 'dites') = 40 and v #>> '{dites,39}' = 'lison/repos/a60', 'the last forty';
  assert (select bool_and(pg_temp.err(format('select public.titan_village_seen_v1(%L)', x)) = 'VILLAGE_INCONNU') from unnest(array['[]', '{"note":"moi"}', '{"vues":{"a b":"2027-01-01"}}', '{"vues":{"a":"hier"}}', '{"vues":{"a":{}}}',
    '{"vues":[]}', '{"dites":["Bonjour tout le monde"]}', '{"dites":[3]}', '{"inedit":"demain"}', '{"changes":3}']) x), 'no free words';
end $$;

-- 6 ter. The memory: names and days, received with TITAN+, kept when it ends; one letter a day, one answer for ever; a memory can be hidden and shown again.
do $$
declare u uuid := pg_temp.player(); w uuid := pg_temp.player(); v jsonb; d date := pg_temp.today();
begin
  perform pg_temp.as_user(u);
  assert not has_function_privilege('anon', 'public.titan_village_memory_v1(jsonb)', 'execute') and has_function_privilege('authenticated', 'public.titan_village_memory_v1(jsonb)', 'execute'), 'signed in only';
  v := public.titan_village_memory_v1();
  assert v = '{"lettres":[],"longs":[],"pages":[],"bilans":[],"masques":[],"plus":false}' and not exists (select 1 from private.village_state where user_id = u), 'reading opens nothing: ' || v::text;
  assert pg_temp.err('select public.titan_village_memory_v1(''{}'')') = 'VILLAGE_INCONNU', 'no village, nothing kept';
  perform public.titan_village_v1();
  v := public.titan_village_memory_v1(jsonb_build_object('lettres', jsonb_build_array(jsonb_build_object('id', 'marthe/pluie', 'jour', d)), 'pages', jsonb_build_array(d), 'bilans', '["2026-12"]'::jsonb,
    'longs', jsonb_build_array(jsonb_build_object('id', 'joren/vague-3', 'jour', d)), 'masquer', '["seance 1f0c","village batir","seance 1f0c"]'::jsonb));
  assert v -> 'lettres' = '[]' and v -> 'pages' = '[]' and v -> 'bilans' = '[]' and jsonb_array_length(v -> 'longs') = 1 and v -> 'masques' = '["seance 1f0c", "village batir"]', 'without TITAN+: ' || v::text;
  assert public.titan_village_memory_v1('{"remettre":["village batir","seance absente"]}') -> 'masques' = '["seance 1f0c"]', 'shown again';
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_elite = true where id = u;
  perform pg_temp.as_user(u);
  v := public.titan_village_memory_v1(jsonb_build_object('lettres', jsonb_build_array(jsonb_build_object('id', 'marthe/pluie', 'jour', d - 20), jsonb_build_object('id', 'marthe/pluie', 'jour', d), jsonb_build_object('id', 'tomaz/roue', 'jour', d),
    jsonb_build_object('id', 'nine/quille', 'jour', d)), 'pages', jsonb_build_array(d, d - 1, d), 'bilans', '["2026-12"]'::jsonb));
  assert v -> 'lettres' = jsonb_build_array(jsonb_build_object('id', 'marthe/pluie', 'jour', d - 20), jsonb_build_object('id', 'tomaz/roue', 'jour', d)), 'one letter a day, the first one: ' || v::text;
  assert v -> 'pages' = jsonb_build_array(d - 1, d) and v -> 'bilans' = '["2026-12"]' and (v ->> 'plus')::boolean, 'pages and reports';
  -- Refunded: the flag alone is not enough.
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set elite_refunded_at = now() where id = u;
  perform pg_temp.as_user(u);
  v := public.titan_village_memory_v1(jsonb_build_object('lettres', jsonb_build_array(jsonb_build_object('id', 'tomaz/roue', 'jour', d, 'choix', 'oui'), jsonb_build_object('id', 'lison/mer', 'jour', d - 3))));
  assert jsonb_array_length(v -> 'lettres') = 2 and v #>> '{lettres,1,choix}' = 'oui' and jsonb_array_length(v -> 'pages') = 2, 'what was received stays, nothing new comes: ' || v::text;
  assert public.titan_village_memory_v1(jsonb_build_object('lettres', jsonb_build_array(jsonb_build_object('id', 'tomaz/roue', 'jour', d, 'choix', 'non')))) #>> '{lettres,1,choix}' = 'oui', 'an answer is given once';
  assert (select bool_and(pg_temp.err(format('select public.titan_village_memory_v1(%L)', x)) = 'VILLAGE_INCONNU') from unnest(array['[]', '3', '{"note":[]}', '{"pages":"2027-01-01"}', '{"pages":["2027-02-30"]}', '{"pages":["hier"]}', '{"pages":[3]}',
    '{"bilans":["2027-13"]}', '{"longs":[{"id":"a","jour":"2027-01-01","choix":"oui"}]}', '{"lettres":["a"]}', '{"lettres":[{"id":"Bonjour à toi","jour":"2027-01-01"}]}', '{"lettres":[{"id":"a"}]}',
    '{"lettres":[{"id":"a","jour":"2027-01-01","texte":"cher"}]}', '{"lettres":[{"id":"a","jour":"2027-01-01","choix":3}]}', '{"lettres":[{"id":"a","jour":"2027-01-01","choix":"mal au genou"}]}', '{"masquer":["mon genou"]}', '{"masquer":[{}]}']) x), 'no free words';
  assert pg_temp.err(format('select public.titan_village_memory_v1(%L)', jsonb_build_object('masquer', (select jsonb_agg('seance ' || k) from generate_series(1, 201) k)))) = 'VILLAGE_INCONNU', 'two hundred at a time';
  assert jsonb_array_length(private.titan_export_extras_v1(u) #> '{village,memory,lettres}') = 2 and private.titan_export_extras_v1(u) #> '{village,memory,masques}' = '["seance 1f0c"]', 'exported';
  perform pg_temp.as_user(w), public.titan_village_v1();
  assert public.titan_village_memory_v1() -> 'masques' = '[]', 'nobody else''s';
  delete from auth.users where id = u;
  assert not exists (select 1 from private.village_memory where user_id = u), 'erased with the account';
end $$;

-- 6 bis. Any past day can be drawn again from the journal alone: what stood, who lived there, with which numbers. Neither a session removed afterwards nor
-- new numbers change a past day.
do $$
declare u uuid := pg_temp.player(500); v_day date := pg_temp.today() - 12; log uuid; v_past jsonb; v_rules integer; l record;
begin
  log := pg_temp.session(u, v_day, 30);
  perform pg_temp.session(u, v_day + 3, 30), pg_temp.session(u, v_day + 7, 30);
  perform pg_temp.as_user(u);
  perform public.titan_village_v1(v_day, 4242);
  perform public.titan_village_act_v1(gen_random_uuid(), '{"v":"batir","id":"tour"}', v_day + 3);
  perform public.titan_village_act_v1(gen_random_uuid(), '{"v":"batir","id":"remparts"}', v_day + 7);
  assert (select action ->> 'graine' from private.village_events where user_id = u and kind = 'start') = '4242', 'the seed is in the journal';
  assert (select count(*) from private.village_events where user_id = u and (rules <> 1 or image is null)) = 0, 'every line has its numbers and its picture';
  v_past := (select image from private.village_events where user_id = u and day <= v_day + 5 order by id desc limit 1);
  assert v_past -> 'batiments' = '{"tour":1}' and v_past -> 'habitants' ? 'joren', 'five days in: the tower alone. ' || v_past::text;
  assert (select image -> 'batiments' from private.village_events where user_id = u and day <= v_day + 8 order by id desc limit 1) = '{"tour":1,"remparts":1}', 'three days later, the rampart too';
  -- What stands today is what the last line shows, and the day each resident came is the one of the village.
  select image, day into l from private.village_events where user_id = u order by id desc limit 1;
  assert l.image = private.titan_village_image((select state from private.village_state where user_id = u))
    and l.image -> 'habitants' = (select state #> '{progres,habitants}' from private.village_state where user_id = u), 'the last line is the village of today';
  -- A session removed, then other numbers: the past stays.
  perform set_config('request.jwt.claims', '', true);
  delete from public.training_logs where id = log;
  insert into private.village_rules (version, rules) select 2, jsonb_set(rules, '{version}', '2') from private.village_rules where version = 1;
  update private.village_state set state = jsonb_set(state, '{regles}', '2') where user_id = u;
  perform pg_temp.as_user(u);
  perform public.titan_village_v1();
  perform pg_temp.act('{"v":"acheter","style":"couleur-1"}');
  assert (select image from private.village_events where user_id = u and day <= v_day + 5 order by id desc limit 1) = v_past, 'the past does not move';
  assert (select image -> 'styles' from private.village_events where user_id = u order by id desc limit 1) = '["couleur-1"]', 'and today shows the new style';
  -- The styles that wait for their drawing do not exist here either.
  assert pg_temp.err('select pg_temp.act(''{"v":"acheter","style":"renard-5"}'')') = 'VILLAGE_INCONNU' and pg_temp.err('select pg_temp.act(''{"v":"acheter","style":"sac-1"}'')') = 'VILLAGE_INCONNU', 'closed styles';
  assert (select count(*) from private.village_rules r, jsonb_object_keys(r.rules -> 'styles') where r.version = 1) = 20, 'twelve colours, four capes, four outfits of the fox';
  assert (select array_agg(distinct rules order by rules) from private.village_events where user_id = u) = '{1,2}', 'each line keeps the numbers it was played with';
end $$;

-- 6 ter. The journal read by its own player, by bounded pages, and by nobody else.
do $$
declare u uuid := pg_temp.player(500); other uuid := pg_temp.player(500); a jsonb; b jsonb;
begin
  perform pg_temp.session(u, pg_temp.today(), 30);
  perform pg_temp.as_user(u);
  perform pg_temp.act('{"v":"batir","id":"tour"}');
  perform pg_temp.act('{"v":"acheter","style":"couleur-1"}');
  a := public.titan_village_journal_v1();
  assert (a ->> 'total')::integer = jsonb_array_length(a -> 'lines') and a #>> '{lines,0,kind}' = 'start' and a #>> '{lines,-1,action,v}' = 'acheter' and a #> '{lines,-1,image,styles}' = '["couleur-1"]', 'the whole story: ' || a::text;
  assert a::text not like '%' || u || '%' and not (a #> '{lines,0}') ? 'id' and not (a #> '{lines,0}') ? 'balance', 'no identifier, no balance';
  b := public.titan_village_journal_v1(1, 1);
  assert jsonb_array_length(b -> 'lines') = 1 and b #> '{lines,0}' = a #> '{lines,1}' and b ->> 'after' = '1', 'one page';
  assert jsonb_array_length(public.titan_village_journal_v1(-5, 100000) -> 'lines') = (a ->> 'total')::integer and public.titan_village_journal_v1(100000) -> 'lines' = '[]', 'outside the bounds';
  perform pg_temp.as_user(other);
  assert public.titan_village_journal_v1() ->> 'total' = '0', 'nothing of the neighbour';
  perform set_config('request.jwt.claims', '', true);
  assert pg_temp.err('select public.titan_village_journal_v1()') = 'AUTH_REQUIRED', 'nobody, nothing';
end $$;

-- 7. A suspended account does nothing; the balance never goes wrong without a word; the export and the deletion.
do $$
declare u uuid := pg_temp.player(); x jsonb;
begin
  perform pg_temp.session(u, pg_temp.today(), 30);
  perform pg_temp.as_user(u);
  perform pg_temp.act('{"v":"batir","id":"tour"}');
  x := private.titan_export_extras_v1(u) -> 'village';
  assert x #>> '{village,state,batiments,tour}' = '1' and jsonb_array_length(x -> 'events') = (select count(*) from private.village_events where user_id = u) and x::text not like '%' || u || '%', 'the export: ' || left(x::text, 300);
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set is_suspended = true where id = u;
  perform pg_temp.as_user(u);
  assert pg_temp.err('select public.titan_village_v1()') = 'AUTH_REQUIRED', 'suspended';
  perform set_config('request.jwt.claims', '', true);
  delete from auth.users where id = u;
  assert not exists (select 1 from private.village_state where user_id = u) and not exists (select 1 from private.village_events where user_id = u), 'nothing stays after the account';
end $$;
-- A trap that changes nothing is not for sale, alone or with one more that the coins still allow. The great shadow damages one thing here: the lanterns alone, or
-- the bells alone, change nothing; both together stop it, for 135 coins. Thaïs sells them from her forge, embers from its second level.
do $$
declare r jsonb := (select rules from private.village_rules order by version desc limit 1); s jsonb; one jsonb; two jsonb;
begin
  s := (r -> 'neuve') || '{"graine":4,"pieces":140,"ouvert":"2027-01-04","jour":"2027-06-01","batiments":{"tour":3,"remparts":3,"ecurie":3,"infirmerie":3,"renard":3,"marche":2,"forge":2}}';
  s := jsonb_set(s, '{attaque}', (s -> 'attaque') || '{"faites":7,"arrive":"2027-06-01"}');
  s := jsonb_set(s, '{progres}', (s -> 'progres') || '{"dit":"2027-05-30","abime":true}');
  assert (select array_agg(jsonb_array_length(private.titan_village_wave(r, s, t.traps::jsonb) -> 'choses') order by t.n)
    from (values (1, '[]'), (2, '["lanternes"]'), (3, '["clochettes"]'), (4, '["lanternes","clochettes"]')) t(n, traps)) = '{1,1,1,0}', 'only the two together';
  one := private.titan_village_apply(r, s, '{"v":"poser","piege":"lanternes"}') -> 'etat';
  assert one ->> 'pieces' = '90', 'weak alone, useful with the bells: still for sale';
  begin
    perform private.titan_village_apply(r, one, '{"v":"poser","piege":"lanternes"}');
    raise exception 'more lanterns were sold';
  exception when invalid_parameter_value then assert sqlerrm = 'VILLAGE_INUTILE', sqlerrm; end;
  two := private.titan_village_apply(r, one, '{"v":"poser","piege":"clochettes"}') -> 'etat';
  assert two ->> 'pieces' = '5' and jsonb_array_length(private.titan_village_wave(r, two, two #> '{progres,pieges}') -> 'choses') = 0, 'the bells finish the work';
  -- One coin less than both: neither can change anything any more. A trap already laid is still taken back at its price.
  begin
    perform private.titan_village_apply(r, s || '{"pieces":134}', '{"v":"poser","piege":"clochettes"}');
    raise exception 'a useless trap was sold';
  exception when invalid_parameter_value then assert sqlerrm = 'VILLAGE_INUTILE', sqlerrm; end;
  assert private.titan_village_apply(r, one || '{"pieces":0}', '{"v":"retirer","piege":"lanternes"}') #>> '{etat,pieces}' = '50', 'taken back';
  -- Both at once: one gesture, one price, all or none.
  two := private.titan_village_apply(r, s, '{"v":"parer","pieges":["lanternes","clochettes"]}');
  assert two #>> '{etat,pieces}' = '5' and two #> '{etat,progres,pieges}' = '["lanternes","clochettes"]' and two -> 'evenements' = '[{"type":"parer","pieges":["lanternes","clochettes"],"prix":135,"casses":0}]', 'both: ' || (two -> 'evenements')::text;
  declare t record; said text;
  begin
    for t in select * from (values
      ('{"pieces":134}', '["lanternes","clochettes"]', 'PIECES'), -- one coin short: none is laid
      ('{}', '["lanternes"]', 'INUTILE'), ('{"pieces":900}', '["braises","lanternes"]', 'INUTILE'), -- something would still pass; dearer than needed
      ('{"batiments":{"tour":3}}', '["lanternes"]', 'FORGE'), ('{"batiments":{"tour":3,"forge":1}}', '["lanternes","braises"]', 'FORGE'),
      ('{"pause":"2027-06-01"}', '["lanternes","clochettes"]', 'PAUSE'), ('{}', '[]', 'INCONNU'), ('{}', '["filet"]', 'INCONNU'), ('{}', '"braises"', 'INCONNU'), ('{}', '[null]', 'INCONNU'),
      ('{}', '["braises","braises","braises","braises"]', 'INCONNU')) v(more, traps, code) loop
      begin
        perform private.titan_village_apply(r, s || t.more::jsonb, jsonb_build_object('v', 'parer', 'pieges', t.traps::jsonb));
        said := 'ok';
      exception when invalid_parameter_value then said := sqlerrm; end;
      assert said = 'VILLAGE_' || t.code, format('%s %s: %s', t.more, t.traps, said);
    end loop;
    begin
      perform private.titan_village_apply(r, s || '{"batiments":{"tour":3,"forge":1}}', '{"v":"poser","piege":"braises"}');
      said := 'ok';
    exception when invalid_parameter_value then said := sqlerrm; end;
    assert said = 'VILLAGE_FORGE', 'embers wait for the second level: ' || said;
  end;
end $$;

-- Convalescence: one date, for the person alone, erased when they come back. The village rests by its ordinary rule, and its journal does not say why.
do $$
declare u uuid := pg_temp.player(); w uuid := pg_temp.player(); v jsonb; n integer; x record;
begin
  assert not has_function_privilege('anon', 'public.titan_convalescence_v1(boolean)', 'execute') and has_function_privilege('authenticated', 'public.titan_convalescence_v1(boolean)', 'execute'), 'signed in only';
  assert (select array_agg(attname::text order by attnum) from pg_attribute where attrelid = 'private.convalescence'::regclass and attnum > 0) = '{user_id,since}', 'one date, and nothing about the body';
  -- Health data: 15 or more, declared. The others read, end, and have the ordinary rest, but start nothing.
  for x in select * from (values ('{}'::jsonb), ('{"age_band": "13-14"}'), ('{"age_band": null}'), ('{"age_band": ["15+"]}')) q(meta) loop
    perform set_config('request.jwt.claims', '', true);
    update auth.users set raw_user_meta_data = x.meta where id = u;
    perform pg_temp.as_user(u);
    assert pg_temp.err('select public.titan_convalescence_v1(true)') = 'AGE_REQUIRED', 'not alone: ' || x.meta::text;
    assert public.titan_convalescence_v1() = '{"convalescence":null}' and not exists (select 1 from private.convalescence where user_id = u) and not exists (select 1 from private.village_state where user_id = u), 'nothing is written: ' || x.meta::text;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  update auth.users set raw_user_meta_data = '{"age_band": "15+"}' where id in (u, w);
  perform pg_temp.as_user(u);
  assert public.titan_convalescence_v1() = '{"convalescence":null}' and not exists (select 1 from private.village_state where user_id = u), 'reading opens nothing';
  v := public.titan_convalescence_v1(false);
  assert v ->> 'convalescence' is null and v ->> 'told' = '[]' and v #>> '{state,pause}' is null, 'nothing to end';
  v := public.titan_convalescence_v1(true);
  assert v ->> 'convalescence' = pg_temp.today()::text and v #>> '{state,pause}' = pg_temp.today()::text and v #>> '{told,0,type}' = 'pause', 'it rests: ' || v::text;
  n := (select count(*) from private.village_events where user_id = u);
  v := public.titan_convalescence_v1(true);
  assert v ->> 'told' = '[]' and (select count(*) from private.village_events where user_id = u) = n, 'pressed twice';
  assert public.titan_village_v1() ->> 'convalescence' = pg_temp.today()::text, 'the other device knows';
  -- What an ordinary rest writes, and nothing more.
  perform pg_temp.as_user(w);
  perform public.titan_village_v1(), pg_temp.act('{"v":"pause"}');
  assert public.titan_village_v1() ->> 'convalescence' is null, 'a rest is not a convalescence';
  assert (select jsonb_agg(jsonb_build_object('k', kind, 'a', action, 't', told) order by id) from private.village_events where user_id = u and kind = 'act')
       = (select jsonb_agg(jsonb_build_object('k', kind, 'a', action, 't', told) order by id) from private.village_events where user_id = w and kind = 'act'), 'the journal cannot tell them apart';
  assert not exists (select 1 from private.village_state where user_id = u and (state::text ~* 'convalescence|since')), 'nor the village itself';
  assert private.titan_export_extras_v1(u) #>> '{village,convalescence}' = pg_temp.today()::text and private.titan_export_extras_v1(w) #>> '{village,convalescence}' is null, 'the export of the person has it';
  -- Three weeks later.
  update private.convalescence set since = since - 21 where user_id = u;
  update private.village_state set state = jsonb_set(jsonb_set(state, '{progres,repos,0,le}', to_jsonb(pg_temp.today() - 21)), '{progres,repos,0,du}', to_jsonb(pg_temp.today() - 21)) || jsonb_build_object('pause', pg_temp.today() - 21) where user_id = u;
  perform pg_temp.as_user(u);
  v := public.titan_convalescence_v1(false);
  assert v ->> 'convalescence' is null and not exists (select 1 from private.convalescence where user_id = u), 'the date is erased';
  assert v #>> '{state,pause}' is null and v #>> '{told,0,type}' = 'reprendre' and v #>> '{told,0,pieces}' = pg_temp.today()::text, 'the coins are back today: ' || (v ->> 'told');
  -- An age corrected in between: what was kept can always be erased.
  perform public.titan_convalescence_v1(true);
  perform set_config('request.jwt.claims', '', true);
  update auth.users set raw_user_meta_data = '{"age_band": "13-14"}' where id = u;
  perform pg_temp.as_user(u);
  v := public.titan_convalescence_v1(false);
  assert v ->> 'convalescence' is null and not exists (select 1 from private.convalescence where user_id = u), 'erased at any age';
  perform set_config('request.jwt.claims', '', true);
  update auth.users set raw_user_meta_data = '{"age_band": "15+"}' where id = u;
  perform pg_temp.as_user(u);
  -- Back by the button of the village: the same end.
  perform public.titan_convalescence_v1(true), pg_temp.act('{"v":"reprendre"}');
  assert not exists (select 1 from private.convalescence where user_id = u), 'erased too';
  perform set_config('request.jwt.claims', '', true);
  perform pg_temp.as_user(w);
  perform public.titan_convalescence_v1(true);
  delete from auth.users where id = w;
  assert not exists (select 1 from private.convalescence where user_id = w), 'erased with the account';
end $$;

-- An announcement in three languages: written by the administration, read by everybody, and only in its own shape.
do $$
declare a uuid := pg_temp.player(); bad jsonb;
begin
  insert into public.announcements (title, message, placement, starts_at) values ('Avant', 'Une annonce déjà là.', 'all', now());
  assert (select translations from public.announcements where title = 'Avant') = '{}', 'nothing to fill in';
  update public.profiles set role = 'admin' where id = a;
  perform pg_temp.as_user(a);
  perform public.titan_admin_upsert_row_v1('announcements', 'id', '{"title":"Le village ouvre","message":"Bonne visite.","placement":"mailbox","is_active":true,"translations":{"en":{"title":"The village opens","message":"Enjoy."}}}', 'essai');
  assert (select translations #>> '{en,title}' from public.announcements where title = 'Le village ouvre') = 'The village opens', 'kept';
  foreach bad in array array['[]', '"x"', '{"es":{}}', '{"en":"texte"}', '{"de":[]}']::jsonb[] loop
    begin
      update public.announcements set translations = bad where title = 'Avant';
      raise exception 'accepted: %', bad;
    exception when check_violation then null; end;
  end loop;
end $$;
rollback;
