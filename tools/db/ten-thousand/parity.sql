-- F4: the same answers before and after the package v2-23, for each of the 300 fictitious accounts, at the same instant (one transaction, so one now()).
-- The new functions answer first, tools/db/ten-thousand/rollback.sql brings the previous ones back, and they answer in turn.
\set ON_ERROR_STOP on
do $$ begin
  if current_database() not like 'titan\_test\_%' or inet_server_addr() is not null then raise exception 'Refused: this comparison requires a local titan_test_ disposable database'; end if;
end $$;
begin;
-- « one_in »: the previous shared readings walked through every member; one account in fifteen is enough for them, the total is the same for all.
create temp table reads(sql text primary key, one_in integer not null);
insert into reads values ('public.titan_world_goal_v1()', 15), ('public.titan_common_quest_v1()', 15), ('public.titan_faction_v1()', 15), ('public.titan_expedition_board(null)', 15), ('public.titan_season_v1()', 3), ('public.titan_social_overview()', 3),
  ('public.titan_social_digest_v1(null)', 1), ('public.titan_ranking_v1()', 1), ('public.titan_ranking_v1(''running'')', 1), ('public.titan_adventure_snapshot()', 1), ('public.titan_adventure_quests(''aube'')', 1), ('public.titan_adventure_quests(''marees'')', 1);
create temp table answers(round text, n integer, sql text, answer jsonb, primary key (round, n, sql));
create function titan_load.ask(p_round text) returns void language plpgsql as $f$
declare a record; r record; v jsonb;
begin
  for a in select n, id from titan_load.accounts order by n loop
    perform set_config('request.jwt.claims', json_build_object('sub', a.id, 'role', 'authenticated')::text, true);
    for r in select sql from reads where a.n % one_in = 0 or a.n = 11 loop
      begin execute 'select to_jsonb(' || r.sql || ')' into v; exception when others then v := to_jsonb(sqlerrm); end;
      insert into answers values (p_round, a.n, r.sql, v);
    end loop;
  end loop;
end $f$;
-- The finished season is closed again by each of the two versions.
create function titan_load.reopen() returns void language sql as $f$
  update private.titan_season_members set final_minutes = null, final_days = null; update private.titan_seasons set closed_at = null, result = null $f$;
select titan_load.reopen() \g /dev/null
select private.titan_shared_totals_refresh_v1() \g /dev/null
do $$ begin
  assert (select count(*) from private.titan_shared_totals) >= 3 and (select count(*) from private.titan_seasons where closed_at is not null) >= 1, 'the comparison goes through the stored totals and a closed season: ' || (select count(*) from private.titan_shared_totals);
end $$;
select titan_load.ask('after') \g /dev/null
select titan_load.reopen() \g /dev/null
\i :rollback
select titan_load.ask('before') \g /dev/null
do $$
declare d record; n integer; empty integer; crowded integer;
begin
  -- The one difference wanted: above a hundred friends, the previous ranking kept a hundred of them at random; the new one keeps the player and the best.
  -- Only the account 11, made with two hundred friends, is concerned (sql/tests/300_friend_feed.sql proves the new rule).
  select count(distinct a.n) into crowded from answers a where a.sql like '%ranking%' and jsonb_array_length(a.answer -> 'entries') >= 100;
  assert crowded <= 1 and not exists (select 1 from answers a where a.sql like '%ranking%' and jsonb_array_length(a.answer -> 'entries') >= 100 and a.n <> 11), 'crowded: ' || crowded;
  delete from answers a where a.n = 11 and a.sql like '%ranking%' and exists (select 1 from answers b where b.n = a.n and b.sql = a.sql and jsonb_array_length(b.answer -> 'entries') >= 100);
  select a.sql, a.n, a.answer as after, b.answer as before into d from answers a join answers b on b.round = 'before' and b.n = a.n and b.sql = a.sql where a.round = 'after' and a.answer is distinct from b.answer order by a.sql, a.n limit 1;
  if found then raise exception 'different answer: % for the account %: after %, before %', d.sql, d.n, left(d.after::text, 1500), left(d.before::text, 1500); end if;
  select count(*), count(*) filter (where jsonb_typeof(answer) = 'string') into n, empty from answers where round = 'before';
  assert n >= 2000 and empty = 0, 'every reading answered: ' || n || ', errors ' || empty;
  assert (select sum(jsonb_array_length(answer -> 'moments')) from answers where round = 'before' and sql like '%overview%') > 500
     and (select sum(jsonb_array_length(answer -> 'entries')) from answers where round = 'before' and sql like '%ranking_v1()') > 300
     and (select max((answer ->> 'minutes')::numeric) from answers where round = 'before' and sql like '%world_goal%') > 1000
     and (select count(*) from answers where round = 'before' and sql like '%season%' and jsonb_array_length(answer -> 'archive') > 0) >= 100, 'the comparison holds something';
  raise info 'parity: % réponses identiques avant et après, pour % comptes', n, (select count(*) from titan_load.accounts);
end $$;
rollback;
