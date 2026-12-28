-- Mission F15: the package v2-38 taken out, then applied again (tools/db/rollback/v2-38.sql). In between nobody watches: people leave the group and block each
-- other. The file applied again takes back what they had shown, before anybody can read it. Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
create temporary table qa_crew (id uuid);
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', case when p = '' then '' else json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text end, true) $f$;
create function pg_temp.reads(p text, q text) returns boolean language plpgsql as $f$ begin
  perform pg_temp.be(p); return (select m ? 'figure' from jsonb_array_elements(public.titan_cairn_v1() #> '{cairn,people}') m where m ->> 'id' = pg_temp.w(q)::text); end $f$;
create function pg_temp.all_of() returns text language sql as $f$
  select md5(coalesce((select string_agg(to_jsonb(x)::text, '|' order by to_jsonb(x)::text) from (select to_jsonb(c) from private.titan_cairns c union all select to_jsonb(m) from private.titan_cairn_members m
    union all select to_jsonb(s) from private.titan_cairn_stones s union all select to_jsonb(h) from private.titan_cairn_shares h) x), '')) $f$;
insert into qa_who(n) values ('a'), ('b'), ('c'), ('d');
insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who;
update public.profiles p set username = 'Qa ' || q.n from qa_who q where q.id = p.id;
insert into private.titan_feature_flags(key, enabled, rollout, description) select k, true, 100, 'essai' from unnest(array['screens.cordee_commune', 'screens.cairn']) k on conflict (key) do update set enabled = true, rollout = 100;
do $$
declare k text; x text; v uuid; g uuid; c uuid;
begin
  perform pg_temp.be('a'); perform public.titan_create_guild('Qa', ''); select guild_id into g from public.guild_members where user_id = pg_temp.w('a'); insert into qa_crew values (g);
  perform pg_temp.be(''); insert into public.guild_members(guild_id, user_id, role) select g, id, 'member' from qa_who where n <> 'a';
  foreach k in array array['a', 'b', 'c', 'd'] loop perform pg_temp.be(k); c := (public.titan_cairn_act_v1('choose', '{"sport": "yoga", "measure": "seance"}') #>> '{cairn,id}')::uuid; end loop;
  foreach k in array array['a', 'b', 'c', 'd'] loop
    perform pg_temp.be(k); foreach x in array array['a', 'b', 'c', 'd'] loop if x <> k then perform public.titan_cairn_act_v1('show', jsonb_build_object('person', pg_temp.w(x))); end if; end loop;
    perform pg_temp.be(''); v := gen_random_uuid();
    insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details) values (v, pg_temp.w(k), 'yoga', 30, 'min', 10, now() - interval '1 second', '{"serverReward": true, "duration": 30}');
    perform pg_temp.be(k); perform public.titan_cairn_note_v1(jsonb_build_object('cairn', c, 'logs', jsonb_build_array(v), 'word', 'notee', 'figure', jsonb_build_object('log', v, 'v', 30)));
  end loop;
  assert pg_temp.reads('a', 'b') and pg_temp.reads('c', 'a') and pg_temp.reads('d', 'c'), 'everybody shows everybody';
end $$;
create temporary table qa_before as select pg_temp.all_of() as h;
\ir ../../supabase/migrations/20270105320100_shared_cairn.sql
do $$ begin assert (select h from qa_before) = pg_temp.all_of(), 'applied twice, the file changes nothing that people wrote'; end $$;

-- What the way back leaves: the tables, and no trigger. Then life goes on.
alter table public.guild_members disable trigger titan_cairn_group_left;
alter table public.titan_user_blocks disable trigger titan_cairn_blocked;
do $$ begin
  perform pg_temp.be(''); delete from public.guild_members where user_id = pg_temp.w('d');
  insert into public.titan_user_blocks(blocker_id, blocked_id) values (pg_temp.w('b'), pg_temp.w('c'));
  assert (select count(*) from private.titan_cairn_shares) = 12, 'nobody took anything back';
end $$;
alter table public.guild_members enable trigger titan_cairn_group_left;
alter table public.titan_user_blocks enable trigger titan_cairn_blocked;
\ir ../../supabase/migrations/20270105320100_shared_cairn.sql
do $$ begin
  assert not exists (select 1 from private.titan_cairn_shares where pg_temp.w('d') in (user_id, viewer_id)) and (select left_on is not null and figure is null and word is null from private.titan_cairn_members where user_id = pg_temp.w('d')), 'who left shows nothing any more';
  assert not exists (select 1 from private.titan_cairn_shares where (user_id, viewer_id) in ((pg_temp.w('b'), pg_temp.w('c')), (pg_temp.w('c'), pg_temp.w('b')))), 'nor two people one of whom blocked the other';
  assert pg_temp.reads('a', 'b') and pg_temp.reads('a', 'c') and pg_temp.reads('b', 'a') and pg_temp.reads('c', 'a'), 'the others are as they were';
  assert (select count(*) from private.titan_cairn_stones) = 4, 'no stone falls';
end $$;
rollback;
