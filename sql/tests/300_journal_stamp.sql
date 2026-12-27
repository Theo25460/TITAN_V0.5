-- F14 (« Un carnet léger et une panne calme »): the stamp of the journal. The device computes the same value over its own copy: equal means
-- nothing else is read, so the stamp must move with every change a session can go through on the server, and never speak of another account.
-- The first journal below is the one of tests/history-window.test.mjs, with the same expected value: both sides must agree to the byte.
-- Full rollback.
begin;
do $$ begin
  assert current_database() like 'titan\_test\_%' escape '\', 'disposable database required';
end $$;
create function public.zz_f14_as(p_user uuid) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true) $$;
insert into auth.users(id, raw_user_meta_data) values ('f1400000-0000-4000-8000-00000000000a', '{}'), ('f1400000-0000-4000-8000-00000000000b', '{}');
insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details, revision, archived_at, status, is_suspicious) values
  ('ffffffff-0000-4000-8000-000000000001', 'f1400000-0000-4000-8000-00000000000a', 'running', 5, 'km', 0, '2026-12-01T07:00:00Z', '{"duration":30}', 1, null, 'validated', false),
  ('0a000000-0000-4000-8000-000000000002', 'f1400000-0000-4000-8000-00000000000a', 'running', 6, 'km', 0, '2026-12-02T07:00:00Z', '{"duration":30}', 4, '2026-12-03T08:09:10.123456Z', 'validated', false),
  ('9a000000-0000-4000-8000-000000000003', 'f1400000-0000-4000-8000-00000000000a', 'cycling', 20, 'km', 0, '2026-12-04T07:00:00Z', '{"duration":60}', 1, '2026-12-05T08:09:10Z', 'flagged', true);

set local role authenticated;
do $$
declare a uuid := 'f1400000-0000-4000-8000-00000000000a'; b uuid := 'f1400000-0000-4000-8000-00000000000b'; r jsonb;
begin
  perform public.zz_f14_as(a);
  r := public.titan_journal_stamp_v1();
  assert r = jsonb_build_object('owner', a, 'count', 3, 'stamp', '04edbc47496fd28a21a9bf51a9e336f0ae5b3ed20b314447a9d3f407df9b15a8'), 'the value the device computes over the same rows: ' || r::text;
  -- A journal without a session has its own answer, and the owner always says whose journal it is.
  perform public.zz_f14_as(b);
  r := public.titan_journal_stamp_v1();
  assert r ->> 'owner' = b::text and (r ->> 'count')::integer = 0 and r ->> 'stamp' = encode(sha256(''), 'hex'), 'an empty journal: ' || r::text;
end $$;
reset role;

-- Whatever the time zone of the connection, the date of an archive is written as the API writes it for that connection.
do $$
declare r jsonb; mine text; zone text;
begin
  perform public.zz_f14_as('f1400000-0000-4000-8000-00000000000a');
  foreach zone in array array['UTC', 'Europe/Paris'] loop
    perform set_config('timezone', zone, true);
    select encode(sha256(convert_to(string_agg(concat_ws('|', l ->> 'id', l ->> 'revision', coalesce(l ->> 'archived_at', ''), l ->> 'status', case when (l ->> 'is_suspicious')::boolean then '1' else '0' end), E'\n' order by l ->> 'id'), 'UTF8')), 'hex')
      into mine from (select row_to_json(m) l from (select id, revision, archived_at, status, is_suspicious from public.training_logs where user_id = 'f1400000-0000-4000-8000-00000000000a') m) x;
    r := public.titan_journal_stamp_v1();
    assert r ->> 'stamp' = mine, 'the lines the API sends give the same stamp (' || zone || ')';
  end loop;
  perform set_config('timezone', 'UTC', true);
end $$;

-- Every way a session changes moves the stamp, and coming back to the same journal gives the same stamp.
create function public.zz_f14_stamp() returns text language sql as $$ select public.titan_journal_stamp_v1() ->> 'stamp' $$;
do $$
declare a uuid := 'f1400000-0000-4000-8000-00000000000a'; one uuid := 'ffffffff-0000-4000-8000-000000000001'; seen text[]; s text; first text; step text;
begin
  perform public.zz_f14_as(a);
  first := public.zz_f14_stamp(); seen := array[first];
  foreach step in array array['correction', 'archive', 'restore', 'review', 'suspicion', 'another device', 'removal'] loop
    case step
      when 'correction' then perform public.titan_update_training_session(one, 1, '{"note":"corrigée ailleurs"}'::jsonb);
      when 'archive' then perform public.titan_update_training_session(one, 2, '{"archived":true}'::jsonb);
      when 'restore' then perform public.titan_update_training_session(one, 3, '{"archived":false}'::jsonb);
      when 'review' then update public.training_logs set status = 'flagged' where id = one;
      when 'suspicion' then update public.training_logs set is_suspicious = true where id = one;
      when 'another device' then insert into public.training_logs(id, user_id, sport, val, unit, xp, date, details) values ('5a000000-0000-4000-8000-000000000004', a, 'running', 7, 'km', 0, '2019-01-01T07:00:00Z', '{"duration":30}');
      when 'removal' then delete from public.training_logs where id = '9a000000-0000-4000-8000-000000000003';
    end case;
    s := public.zz_f14_stamp();
    assert s <> all (seen), step || ': the stamp moves';
    seen := seen || s;
  end loop;
  assert public.zz_f14_stamp() = seen[cardinality(seen)], 'nothing changed: the same stamp';
  -- As many sessions as before, and yet not the same ones.
  assert (public.titan_journal_stamp_v1() ->> 'count')::integer = 3 and s <> first, 'one removed and one added: the count is the same, the stamp is not';
  -- Another account trains: nothing moves here.
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details) values ('f1400000-0000-4000-8000-00000000000b', 'running', 5, 'km', 0, now() - interval '1 hour', '{"duration":30}');
  perform public.zz_f14_as(a);
  assert public.zz_f14_stamp() = s, 'the session of another account changes nothing';
end $$;

-- An administrator may read every session of the table: the stamp stays the one of their own journal.
select set_config('request.jwt.claims', '', true) \g /dev/null
update public.profiles set is_admin = true, role = 'admin' where id = 'f1400000-0000-4000-8000-00000000000b';
do $$ begin assert private.titan_is_admin('f1400000-0000-4000-8000-00000000000b'), 'this account administers TITAN'; end $$;
set local role authenticated;
do $$ begin
  perform public.zz_f14_as('f1400000-0000-4000-8000-00000000000b');
  assert (public.titan_journal_stamp_v1() ->> 'count')::integer = 1, 'an administrator reads their own journal only';
end $$;
reset role;

-- A visitor has no journal here, and the function gives no right its caller does not have.
do $$ begin
  assert not has_function_privilege('anon', 'public.titan_journal_stamp_v1()', 'execute') and has_function_privilege('authenticated', 'public.titan_journal_stamp_v1()', 'execute'), 'signed-in accounts only';
  assert (select not prosecdef and provolatile = 's' from pg_proc where oid = 'public.titan_journal_stamp_v1()'::regprocedure), 'a plain reading, with the rights of its caller';
end $$;

-- 10 000 sessions: one small answer, well under a second. The hourly limit of the journal is not what this file tries.
set local session_replication_role = replica;
do $$
declare t timestamptz; ms numeric; r jsonb;
begin
  perform set_config('request.jwt.claims', '', true);
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details) select 'f1400000-0000-4000-8000-00000000000b', 'running', 5, 'km', 0, now() - make_interval(hours => i), '{"duration":30}' from generate_series(2, 10000) i;
  perform set_config('session_replication_role', 'origin', true);
  analyze public.training_logs;
  perform public.zz_f14_as('f1400000-0000-4000-8000-00000000000b'); perform set_config('role', 'authenticated', true);
  t := clock_timestamp(); r := public.titan_journal_stamp_v1(); ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  perform set_config('role', 'none', true);
  raise notice 'F14: stamp of % sessions in % ms, % characters', r ->> 'count', ms, length(r::text);
  assert (r ->> 'count')::integer = 10000 and ms < 1000 and length(r::text) < 200, 'the stamp of 10 000 sessions took ' || ms || ' ms';
end $$;
rollback;
