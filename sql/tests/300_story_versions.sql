-- Mission F19, the same bridge, two stories (supabase/migrations/20270105350100_story_versions.sql): nothing before one's own choice, nothing without the
-- agreement of the other person, taken back at once; same choice, other choice, friend gone, block, suspension, erased account; words of a closed list; export,
-- cleaning. Closed flag first. Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', case when p = '' then '' else json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text end, true) $f$;
create function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
-- What the story of somebody holds, written as the server confirmed it.
create function pg_temp.told(p text, p_facts jsonb) returns void language sql as $f$
  insert into private.atlas_state(user_id, state, opened)
    select pg_temp.w(p), jsonb_set(s.state, '{regions,aube,faits}', s.state #> '{regions,aube,faits}' || p_facts), current_date
      from (select private.titan_atlas_new(k.pack) as state from private.atlas_packs k where k.region = 'aube' order by k.version desc limit 1) s
  on conflict (user_id) do update set state = jsonb_set(private.atlas_state.state, '{regions,aube,faits}', excluded.state #> '{regions,aube,faits}') $f$;
create function pg_temp.sees(p text) returns jsonb language plpgsql as $f$ begin perform pg_temp.be(p); return public.titan_story_versions_v1('aube'); end $f$;
-- « Sam cordes, Zoé pierre »: the versions of a fork somebody reads, in the order they come.
create function pg_temp.seen(p text, p_fork text default 'ouvrage.pont') returns text language sql as $f$
  select coalesce(string_agg((x.v #>> '{who,name}') || ' ' || (x.v ->> 'choice') || coalesce(' ' || (x.v ->> 'word'), ''), ', ' order by x.n), '') from jsonb_array_elements(pg_temp.sees(p) #> array['forks', p_fork, 'visits']) with ordinality x(v, n) $f$;
create function pg_temp.heard(p text, p_fork text default 'ouvrage.pont') returns text language sql as $f$
  select coalesce(string_agg((x.v #>> '{who,name}') || ' ' || (x.v ->> 'word'), ', ' order by x.n), '') from jsonb_array_elements(pg_temp.sees(p) #> array['forks', p_fork, 'words']) with ordinality x(v, n) $f$;
create function pg_temp.shows(p text, p_on boolean default true) returns text language plpgsql as $f$ begin perform pg_temp.be(p); return pg_temp.err(format('select public.titan_story_show_v1(%L::boolean, ''aube'')', p_on)); end $f$;
create function pg_temp.says(p text, p_host text, p_word text, p_fork text default 'ouvrage.pont') returns text language plpgsql as $f$
begin perform pg_temp.be(p); return pg_temp.err(format('select public.titan_story_word_v1(''aube'', %L, %L::uuid, %L)', p_fork, pg_temp.w(p_host), p_word)); end $f$;
create function pg_temp.joins(p text, p_crew uuid) returns void language plpgsql as $f$ begin perform pg_temp.be(''); insert into public.guild_members(guild_id, user_id, role) values (p_crew, pg_temp.w(p), 'member'); end $f$;
insert into qa_who(n) values ('Lina'), ('Sam'), ('Zoé'), ('Noé'), ('Ailleurs'), ('Seul');
insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who;
update public.profiles p set username = q.n from qa_who q where q.id = p.id;
create temporary table qa_crew (n text primary key, id uuid);
do $$ begin
  perform pg_temp.be('Lina'); perform public.titan_create_guild('Les Lents', ''); insert into qa_crew select 'nous', guild_id from public.guild_members where user_id = pg_temp.w('Lina');
  perform pg_temp.be('Ailleurs'); perform public.titan_create_guild('Les Autres', ''); insert into qa_crew select 'eux', guild_id from public.guild_members where user_id = pg_temp.w('Ailleurs');
  perform pg_temp.joins(x, (select id from qa_crew where n = 'nous')) from unnest(array['Sam', 'Zoé', 'Noé']) x;
end $$;

-- 1. Rights, and every door closed: no table, no inner function, nobody without an account, nothing while one of the three flags is closed.
do $$
declare t text; k text;
begin
  foreach t in array array['titan_story_shares', 'titan_story_words'] loop
    assert (select relrowsecurity from pg_class where oid = ('private.' || t)::regclass), 'row security on ' || t;
    assert not has_table_privilege('authenticated', 'private.' || t, 'SELECT, INSERT, UPDATE, DELETE') and not has_table_privilege('anon', 'private.' || t, 'SELECT') and not has_table_privilege('service_role', 'private.' || t, 'SELECT'), t || ' is closed';
  end loop;
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname ~ '^titan_(story_|export_extras_before_story)' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 'the inner functions are closed';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~ '^titan_story_' and has_function_privilege('anon', p.oid, 'execute')), 'closed to a visitor';
  perform pg_temp.be('');
  assert (select array_agg(distinct pg_temp.err(q)) from unnest(array['select public.titan_story_versions_v1(''aube'')', 'select public.titan_story_show_v1(true, ''aube'')', 'select public.titan_story_show_v1(false, ''aube'')',
    'select public.titan_story_word_v1(''aube'', ''ouvrage.pont'', gen_random_uuid(), ''merci'')', 'select public.titan_story_word_v1(''aube'', ''ouvrage.pont'', gen_random_uuid(), '''')']) q) = array['AUTH_REQUIRED'], 'nobody without an account';
  assert not private.titan_flag_on('screens.deux_histoires'), 'the file opens nothing';
  foreach k in array array['', 'screens.deux_histoires', 'screens.atlas', 'screens.cordee_commune'] loop
    perform pg_temp.be('');
    insert into private.titan_feature_flags(key, enabled, rollout, description) select x, x <> k and k <> '', 100, 'QA' from unnest(array['screens.deux_histoires', 'screens.atlas', 'screens.cordee_commune']) x
      on conflict (key) do update set enabled = excluded.enabled, rollout = 100;
    perform pg_temp.be('Lina');
    assert pg_temp.err('select public.titan_story_versions_v1(''aube'')') = 'FEATURE_DISABLED' and pg_temp.shows('Lina') = 'FEATURE_DISABLED' and pg_temp.says('Lina', 'Sam', 'merci') = 'FEATURE_DISABLED', 'closed without ' || k;
  end loop;
  perform pg_temp.be(''); update private.titan_feature_flags set enabled = true where key in ('screens.deux_histoires', 'screens.atlas', 'screens.cordee_commune');
end $$;

-- 2. The forks: the works built in several ways and the scenes that are paid for, and nothing else. A bridge of the previous adventure is no choice.
do $$
declare p jsonb := (select k.pack from private.atlas_packs k where k.region = 'aube' order by k.version desc limit 1); s jsonb;
begin
  assert (select array_agg(f order by f) from private.titan_story_forks(p) f) = array['ouvrage.archive', 'ouvrage.pont', 'ouvrage.refuge', 'scene.lettres', 'scene.lucioles', 'scene.pierres', 'scene.roue'], 'the seven forks of the first region';
  s := private.titan_atlas_new(p);
  assert private.titan_story_choice(p, s, 'ouvrage.pont') is null, 'not chosen yet';
  s := jsonb_set(s, '{regions,aube,faits,ouvrage.pont}', '"ancien"'); assert private.titan_story_choice(p, s, 'ouvrage.pont') is null, 'an old bridge is not a choice';
  s := jsonb_set(s, '{regions,aube,faits,ouvrage.pont}', '"bois"'); assert private.titan_story_choice(p, s, 'ouvrage.pont') = 'bois', 'chosen';
  -- A second reading: the first one says nothing for it.
  s := jsonb_set(jsonb_set(s, '{regions,aube#2}', private.titan_atlas_new(p) #> '{regions,aube}'), '{region}', '"aube#2"');
  assert private.titan_story_choice(p, s, 'ouvrage.pont') is null, 'read again, chosen again';
end $$;

-- 3. Nothing without the agreement of the other person; nothing before one's own choice, not even that something is there.
do $$
declare r jsonb;
begin
  perform pg_temp.told('Lina', '{}'), pg_temp.told('Sam', '{"ouvrage.pont": "cordes", "scene.roue": "ensemble"}'), pg_temp.told('Zoé', '{"ouvrage.pont": "pierre"}'), pg_temp.told('Noé', '{"ouvrage.pont": "ancien"}'), pg_temp.told('Ailleurs', '{"ouvrage.pont": "bois"}');
  assert pg_temp.sees('Lina') = '{"crew": true, "shows": false, "forks": {}}', 'closed at the start: ' || pg_temp.sees('Lina');
  assert pg_temp.shows('Sam') = 'ok' and pg_temp.shows('Noé') = 'ok' and pg_temp.shows('Ailleurs') = 'ok', 'three people agree';
  -- Lina has not chosen: the answer is the same as when nobody agreed.
  assert pg_temp.sees('Lina') = '{"crew": true, "shows": false, "forks": {}}', 'nothing is told before one''s own choice: ' || pg_temp.sees('Lina');
  assert pg_temp.says('Lina', 'Sam', 'merci') = 'STORY_GONE', 'nor by the refusal of a word';
  -- She chooses. Sam is there; Zoé, who did not agree, and Noé, who did not choose, are not, and nothing says so.
  perform pg_temp.told('Lina', '{"ouvrage.pont": "pierre"}'); r := pg_temp.sees('Lina');
  assert r = jsonb_build_object('crew', true, 'shows', false, 'forks', jsonb_build_object('ouvrage.pont', jsonb_build_object('words', '[]'::jsonb, 'visits', jsonb_build_array(
    jsonb_build_object('who', jsonb_build_object('id', pg_temp.w('Sam'), 'name', 'Sam', 'me', false), 'choice', 'cordes', 'word', null))))), 'one version, and nothing about the others: ' || r;
  assert r::text not like '%roue%', 'the wheel, which she has not decided, is not named';
  assert (select array_agg(distinct pg_temp.says('Lina', x, 'merci')) from unnest(array['Zoé', 'Noé', 'Ailleurs', 'Seul', 'Lina', 'Personne']) x) = array['STORY_GONE'], 'one refusal for every reason';
  assert pg_temp.says('Lina', 'Sam', 'merci', 'scene.roue') = 'STORY_GONE' and pg_temp.says('Lina', 'Sam', 'merci', 'scene.debut') = 'STORY_GONE' and pg_temp.says('Lina', 'Sam', 'merci', null) = 'STORY_GONE', 'only a fork one has decided';
  -- Another crew, or none, reads nothing of this one.
  assert pg_temp.seen('Ailleurs') = '' and pg_temp.sees('Seul') = '{"crew": false, "shows": false, "forks": {}}' and pg_temp.shows('Seul') = 'STORY_ALONE', 'outside the crew';
  -- An unknown region is an empty answer.
  perform pg_temp.be('Lina'); assert public.titan_story_versions_v1('ailleurs') -> 'forks' = '{}' and public.titan_story_versions_v1(null) -> 'forks' = '{}', 'an unknown region';
end $$;

-- 4. Same choice, other choice: both are visited, by name. The words come from the list; one each, changed or taken back.
do $$
begin
  assert pg_temp.shows('Zoé') = 'ok' and pg_temp.shows('Lina') = 'ok', 'two more agree';
  assert pg_temp.seen('Lina') = 'Sam cordes, Zoé pierre' and pg_temp.seen('Sam') = 'Lina pierre, Zoé pierre', 'by name, never by choice: ' || pg_temp.seen('Lina');
  assert pg_temp.seen('Noé') = '', 'an old bridge opens nothing';
  assert pg_temp.says('Lina', 'Sam', 'bien_ici') = 'ok' and pg_temp.seen('Lina') = 'Sam cordes bien_ici, Zoé pierre' and pg_temp.heard('Sam') = 'Lina bien_ici', 'left, and read by the one it is for';
  assert pg_temp.seen('Zoé') = 'Lina pierre, Sam cordes' and pg_temp.heard('Zoé') = '' and pg_temp.sees('Zoé')::text not like '%bien_ici%', 'and by nobody else';
  assert pg_temp.says('Lina', 'Sam', 'pas_pense') = 'ok' and pg_temp.heard('Sam') = 'Lina pas_pense', 'changed: one word each';
  assert pg_temp.says('Lina', 'Sam', 'nul') = 'STORY_INVALID' and pg_temp.says('Lina', 'Sam', 'Viens me voir') = 'STORY_INVALID', 'no text of one''s own';
  assert pg_temp.says('Lina', 'Sam', '') = 'ok' and pg_temp.heard('Sam') = '' and pg_temp.says('Lina', 'Sam', null) = 'ok', 'taken back, twice without harm';
  -- No date, no number, nothing that ranks.
  assert pg_temp.says('Zoé', 'Lina', 'merci') = 'ok' and pg_temp.says('Sam', 'Lina', 'belle_vue') = 'ok' and pg_temp.heard('Lina') = 'Sam belle_vue, Zoé merci', 'by name';
  assert not jsonb_path_exists(pg_temp.sees('Lina'), '$.** ? (@.type() == "number")') and pg_temp.sees('Lina')::text !~ '\d{4}-\d\d-\d\d', 'no number, no date';
  -- A bridge built again another way: what was said of the first one is not said of the second.
  perform pg_temp.told('Lina', '{"ouvrage.pont": "bois"}'); assert pg_temp.heard('Lina') = '' and pg_temp.seen('Sam') = 'Lina bois, Zoé pierre', 'the word leaves with the bridge it was for: ' || pg_temp.seen('Sam');
  assert pg_temp.says('Sam', 'Lina', 'belle_histoire') = 'ok' and pg_temp.heard('Lina') = 'Sam belle_histoire', 'and a new one can be left';
  -- The first bridge again: Zoé's word is about it, and is read again.
  perform pg_temp.told('Lina', '{"ouvrage.pont": "pierre"}'); assert pg_temp.heard('Lina') = 'Zoé merci' and pg_temp.says('Zoé', 'Lina', '') = 'ok' and pg_temp.heard('Lina') = '', 'the same bridge as before';
end $$;

-- 5. Agreement taken back: at once, everywhere, with the words left there; even with the flag closed, the limit reached or the account suspended.
do $$
declare i integer; x text;
begin
  assert pg_temp.says('Lina', 'Sam', 'merci') = 'ok' and pg_temp.says('Sam', 'Lina', 'merci') = 'ok', 'a word each';
  assert pg_temp.shows('Sam', false) = 'ok' and pg_temp.seen('Lina') = 'Zoé pierre' and pg_temp.seen('Zoé') = 'Lina pierre' and pg_temp.says('Lina', 'Sam', 'merci') = 'STORY_GONE', 'gone everywhere: ' || pg_temp.seen('Lina');
  assert pg_temp.sees('Sam') ->> 'shows' = 'false' and pg_temp.seen('Sam') = 'Lina pierre merci, Zoé pierre' and pg_temp.heard('Lina') = 'Sam merci', 'the person still visits, and keeps the words they left';
  assert pg_temp.shows('Sam') = 'ok' and pg_temp.heard('Sam') = '' and pg_temp.shows('Sam', false) = 'ok' and pg_temp.shows('Sam', false) = 'ok', 'agreed again: the words left before do not come back';
  assert pg_temp.shows('Sam', null) = 'ok' and pg_temp.sees('Sam') ->> 'shows' = 'false', 'no answer is not an agreement';
  -- Closed flag: nothing is read, and an agreement can still be taken back.
  perform pg_temp.be(''); update private.titan_feature_flags set enabled = false where key = 'screens.deux_histoires';
  perform pg_temp.be('Zoé'); assert public.titan_story_show_v1(false, 'aube') = '{"crew": false, "shows": false, "forks": {}}', 'taken back while everything is closed';
  assert not exists (select 1 from private.titan_story_shares where user_id = pg_temp.w('Zoé')), 'and nothing is kept';
  assert public.titan_story_word_v1('aube', 'ouvrage.pont', pg_temp.w('Lina'), '') = '{"crew": false, "shows": false, "forks": {}}', 'a word too';
  perform pg_temp.be(''); update private.titan_feature_flags set enabled = true where key = 'screens.deux_histoires';
  for i in 1..40 loop x := pg_temp.shows('Zoé'); exit when x <> 'ok'; end loop;
  assert x = 'RATE_LIMITED' and pg_temp.shows('Zoé', false) = 'ok' and pg_temp.sees('Zoé') ->> 'shows' = 'false', 'agreeing is bounded, taking back is not: ' || x;
  perform pg_temp.be(''); delete from private.titan_rate_events;
end $$;

-- 6. Suspended, blocked, gone, erased: the person leaves every screen, and so do the words, both ways.
do $$
declare nous uuid := (select id from qa_crew where n = 'nous');
begin
  assert pg_temp.shows('Sam') = 'ok' and pg_temp.shows('Zoé') = 'ok' and pg_temp.says('Lina', 'Sam', 'merci') = 'ok' and pg_temp.says('Sam', 'Lina', 'bien_ici') = 'ok' and pg_temp.says('Zoé', 'Lina', 'merci') = 'ok' and pg_temp.says('Lina', 'Zoé', 'merci') = 'ok';
  perform pg_temp.be(''); update public.profiles set is_suspended = true where id = pg_temp.w('Sam');
  assert pg_temp.seen('Lina') = 'Zoé pierre merci' and pg_temp.heard('Lina') = 'Zoé merci' and pg_temp.says('Lina', 'Sam', 'merci') = 'STORY_GONE' and pg_temp.says('Sam', 'Lina', 'merci') = 'ACCOUNT_SUSPENDED' and pg_temp.shows('Sam') = 'ACCOUNT_SUSPENDED', 'suspended';
  assert pg_temp.shows('Sam', false) = 'ok', 'a suspended person takes back what they want';
  perform pg_temp.be(''); update public.profiles set is_suspended = false where id = pg_temp.w('Sam'); assert pg_temp.shows('Sam') = 'ok' and pg_temp.says('Lina', 'Sam', 'merci') = 'ok';
  -- A block, seen from both sides, then lifted: the words are gone for good.
  perform pg_temp.be(''); insert into public.titan_user_blocks(blocker_id, blocked_id) values (pg_temp.w('Sam'), pg_temp.w('Lina'));
  assert pg_temp.sees('Lina')::text not like '%Sam%' and pg_temp.sees('Sam')::text not like '%Lina%' and pg_temp.says('Lina', 'Sam', 'merci') = 'STORY_GONE' and pg_temp.says('Sam', 'Lina', 'merci') = 'STORY_GONE', 'blocked: ' || pg_temp.sees('Lina');
  assert not exists (select 1 from private.titan_story_words where array[author_id, host_id] <@ array[pg_temp.w('Sam'), pg_temp.w('Lina')]), 'no word stays between two people who block each other';
  perform pg_temp.be(''); delete from public.titan_user_blocks;
  if not exists (select 1 from public.guild_members where user_id = pg_temp.w('Sam')) then perform pg_temp.joins('Sam', nous); end if;
  if not exists (select 1 from public.guild_members where user_id = pg_temp.w('Lina')) then perform pg_temp.joins('Lina', nous); end if;
  assert pg_temp.shows('Sam') = 'ok' and pg_temp.shows('Lina') = 'ok' and pg_temp.heard('Lina') !~ 'Sam' and pg_temp.says('Sam', 'Lina', 'merci') = 'ok' and pg_temp.says('Lina', 'Sam', 'merci') = 'ok', 'together again, by choice';
  -- Zoé leaves the crew: her version, her agreement and her words leave with her. Back, she has agreed to nothing.
  assert pg_temp.says('Zoé', 'Lina', 'merci') = 'ok';
  perform pg_temp.be(''); delete from public.guild_members where user_id = pg_temp.w('Zoé');
  assert pg_temp.sees('Lina')::text not like '%Zoé%' and pg_temp.sees('Zoé') = '{"crew": false, "shows": false, "forks": {}}' and pg_temp.says('Lina', 'Zoé', 'merci') = 'STORY_GONE' and pg_temp.says('Zoé', 'Lina', 'merci') = 'STORY_GONE', 'gone';
  assert not exists (select 1 from private.titan_story_shares where user_id = pg_temp.w('Zoé')) and not exists (select 1 from private.titan_story_words where pg_temp.w('Zoé') in (author_id, host_id)), 'nothing of her stays';
  perform pg_temp.joins('Zoé', nous); assert pg_temp.sees('Zoé') ->> 'shows' = 'false' and pg_temp.seen('Lina') = 'Sam cordes merci', 'back, and closed again';
  -- In another crew, the agreement of the first one says nothing.
  assert pg_temp.shows('Zoé') = 'ok'; perform pg_temp.be(''); delete from public.guild_members where user_id = pg_temp.w('Zoé'); perform pg_temp.joins('Zoé', (select id from qa_crew where n = 'eux'));
  assert pg_temp.seen('Ailleurs') = '' and pg_temp.seen('Zoé') = 'Ailleurs bois', 'an agreement is for one crew';
  -- Beyond ten people, an old team has no versions.
  insert into qa_who(n) select 'Q' || i from generate_series(1, 9) i; perform pg_temp.be(''); insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who where n ~ '^Q\d';
  alter table public.guild_members disable trigger user; insert into public.guild_members(guild_id, user_id, role) select nous, id, 'member' from qa_who where n ~ '^Q\d'; alter table public.guild_members enable trigger user;
  assert pg_temp.sees('Lina') -> 'crew' = 'false' and pg_temp.seen('Lina') = '' and pg_temp.shows('Lina') = 'STORY_ALONE', 'twelve people are not a crew';
  perform pg_temp.be(''); delete from public.guild_members where user_id in (select id from qa_who where n ~ '^Q\d');
  assert pg_temp.seen('Lina') = 'Sam cordes merci', 'and ten are';
end $$;

-- 7. Exported without anybody else's name; cleaned after four months; erased with the account.
do $$
declare r jsonb;
begin
  perform pg_temp.be('Lina'); r := public.export_own_data() -> 'storyVersions';
  assert r ->> 'shown_since' is not null and r #>> '{words_left,0,word}' = 'merci' and r #>> '{words_received,0,word}' = 'merci' and r::text not like '%Sam%' and r::text not like '%' || pg_temp.w('Sam') || '%', 'exported, and nobody else is named: ' || r;
  perform pg_temp.be('Seul'); assert public.export_own_data() -> 'storyVersions' = '{"shown_since": null, "words_left": [], "words_received": []}', 'nothing to export is said too';
  perform pg_temp.be(''); update private.titan_story_words set created_at = now() - interval '121 days' where author_id = pg_temp.w('Lina');
  perform private.titan_purge_expired_data_v1();
  assert pg_temp.heard('Sam') = '' and pg_temp.heard('Lina') = 'Sam merci' and pg_temp.seen('Lina') = 'Sam cordes', 'a word stays four months, an agreement as long as it holds';
  perform pg_temp.be('Sam'); perform public.delete_own_account();
  assert not exists (select 1 from private.titan_story_shares where user_id = pg_temp.w('Sam')) and not exists (select 1 from private.titan_story_words where pg_temp.w('Sam') in (author_id, host_id)), 'erased';
  assert pg_temp.sees('Lina')::text not like '%Sam%', 'and named nowhere';
end $$;

-- 8. The real path: the choice goes through the Atlas itself, and opens the versions at once.
do $$
declare r jsonb;
begin
  assert pg_temp.shows('Zoé') in ('ok'), 'Zoé, in the other crew'; perform pg_temp.be(''); insert into qa_who(n) values ('Neuf'); insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who where n = 'Neuf'; perform pg_temp.joins('Neuf', (select id from qa_crew where n = 'eux'));
  perform pg_temp.be('Neuf'); perform public.titan_atlas_v1(null);
  perform pg_temp.be(''); update private.atlas_state set state = jsonb_set(jsonb_set(state, '{elan}', '12'), '{regions,aube,lieu}', '"pont"') where user_id = pg_temp.w('Neuf');
  assert pg_temp.seen('Neuf') = '', 'at the bridge, before';
  r := public.titan_atlas_act_v1(gen_random_uuid(), '{"v": "construire", "ouvrage": "pont", "choix": "cordes"}');
  assert r #>> '{state,regions,aube,faits,ouvrage.pont}' = 'cordes' and pg_temp.seen('Neuf') = 'Ailleurs bois, Zoé pierre', 'and after: ' || pg_temp.seen('Neuf');
end $$;
rollback;
