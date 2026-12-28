-- Mission F19: the package v2-41 taken out, then applied again (tools/db/rollback/v2-41.sql). In between nobody watches: people leave the group and block
-- each other. The file applied again takes back what they had shown and written, before anybody can read it. Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', case when p = '' then '' else json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text end, true) $f$;
create function pg_temp.all_of() returns text language sql as $f$
  select md5(coalesce((select string_agg(x.v, '|' order by x.v) from (select to_jsonb(s)::text as v from private.titan_story_shares s union all select to_jsonb(w)::text from private.titan_story_words w) x), '')) $f$;
create function pg_temp.seen(p text) returns text language plpgsql as $f$ begin
  perform pg_temp.be(p); return (select coalesce(string_agg(replace(v #>> '{who,name}', 'Qa ', '') || coalesce(' ' || (v ->> 'word'), ''), ', '), '') from jsonb_array_elements(public.titan_story_versions_v1('aube') #> '{forks,ouvrage.pont,visits}') v); end $f$;
insert into qa_who(n) values ('a'), ('b'), ('c'), ('d');
insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who;
update public.profiles p set username = 'Qa ' || q.n from qa_who q where q.id = p.id;
insert into private.titan_feature_flags(key, enabled, rollout, description) select k, true, 100, 'essai' from unnest(array['screens.atlas', 'screens.cordee_commune', 'screens.deux_histoires']) k on conflict (key) do update set enabled = true, rollout = 100;
insert into private.atlas_state(user_id, state, opened) select q.id, jsonb_set(private.titan_atlas_new(k.pack), '{regions,aube,faits,ouvrage.pont}', '"bois"'), current_date
  from qa_who q, (select pack from private.atlas_packs where region = 'aube' order by version desc limit 1) k;
do $$
declare k text; x text; g uuid;
begin
  perform pg_temp.be('a'); perform public.titan_create_guild('Qa', ''); select guild_id into g from public.guild_members where user_id = pg_temp.w('a');
  perform pg_temp.be(''); insert into public.guild_members(guild_id, user_id, role) select g, id, 'member' from qa_who where n <> 'a';
  foreach k in array array['a', 'b', 'c', 'd'] loop perform pg_temp.be(k); perform public.titan_story_show_v1(true, 'aube'); end loop;
  foreach k in array array['a', 'b', 'c', 'd'] loop perform pg_temp.be(k); foreach x in array array['a', 'b', 'c', 'd'] loop if x <> k then perform public.titan_story_word_v1('aube', 'ouvrage.pont', pg_temp.w(x), 'merci'); end if; end loop; end loop;
  assert pg_temp.seen('a') = 'b merci, c merci, d merci', 'everybody visits everybody: ' || pg_temp.seen('a');
end $$;
create temporary table qa_before as select pg_temp.all_of() as h;
\ir ../../supabase/migrations/20270105350100_story_versions.sql
do $$ begin assert (select h from qa_before) = pg_temp.all_of(), 'applied twice, the file changes nothing that people wrote'; end $$;

-- What the way back leaves: the tables, and no trigger. Then life goes on.
alter table public.guild_members disable trigger titan_story_group_left;
alter table public.titan_user_blocks disable trigger titan_story_blocked;
do $$ begin
  perform pg_temp.be(''); delete from public.guild_members where user_id = pg_temp.w('d');
  insert into public.titan_user_blocks(blocker_id, blocked_id) values (pg_temp.w('b'), pg_temp.w('c'));
  assert (select count(*) from private.titan_story_words) = 12 and (select count(*) from private.titan_story_shares) = 4, 'nobody took anything back';
end $$;
alter table public.guild_members enable trigger titan_story_group_left;
alter table public.titan_user_blocks enable trigger titan_story_blocked;
\ir ../../supabase/migrations/20270105350100_story_versions.sql
do $$ begin
  assert not exists (select 1 from private.titan_story_shares where user_id = pg_temp.w('d')) and not exists (select 1 from private.titan_story_words where pg_temp.w('d') in (host_id, author_id)), 'who left shows nothing and says nothing any more';
  assert not exists (select 1 from private.titan_story_words where array[host_id, author_id] <@ array[pg_temp.w('b'), pg_temp.w('c')]), 'nor two people one of whom blocked the other';
  assert pg_temp.seen('a') = 'b merci, c merci' and pg_temp.seen('b') = 'a merci' and pg_temp.seen('c') = 'a merci' and pg_temp.seen('d') = '', 'the others are as they were: ' || pg_temp.seen('b');
end $$;
rollback;
