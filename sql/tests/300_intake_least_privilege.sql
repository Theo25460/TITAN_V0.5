-- R1: the audience table stops accepting rows once it takes more than 50 MB on disk: its size stays bounded whatever happens.
-- Synthetic rows only. The table is truncated INSIDE the transaction: the filler lives in a new file that the
-- rollback deletes, and the other tests find the original table again.
begin;
do $$ begin
  assert current_database() like 'titan\_test\_%' escape '\', 'disposable database required';
end $$;
do $$ declare a uuid := gen_random_uuid(); begin
  insert into auth.users(id, email, email_confirmed_at, is_anonymous, raw_user_meta_data) values (a, 'qa-intake@example.test', now(), false, '{}');
  perform set_config('titan.ip_a', a::text, true);
end $$;

-- 1. The guard itself: private, pinned search_path, out of reach of the client roles, one statement-level trigger, 50 MB.
do $$
declare f regprocedure := to_regprocedure('private.titan_intake_size_guard_v1()'); d text; r text;
begin
  assert f is not null, 'the size guard exists';
  assert (select proconfig from pg_proc where oid = f) = array['search_path=""'], 'its search_path is pinned to nothing';
  foreach r in array array['anon', 'authenticated'] loop
    assert not has_function_privilege(r, f, 'EXECUTE'), r || ' cannot call the guard';
  end loop;
  select pg_get_triggerdef(oid) into d from pg_trigger where tgrelid = 'public.analytics_events'::regclass and tgfoid = f and not tgisinternal;
  assert d ilike '%BEFORE INSERT ON public.analytics_events FOR EACH STATEMENT%', 'one check per statement, before the insert: ' || coalesce(d, 'none');
  assert d like '%''52428800''%', 'the ceiling is 50 MB';
end $$;

truncate public.analytics_events;
alter table public.analytics_events alter column metadata set storage external;

-- 2. Below the ceiling, ordinary measurement passes for a visitor and for a player.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into public.analytics_events(event_name, page, metadata) values ('dynamic_page_opened', '/dynamic-page', '{"consent":"anonymous","v":300}');
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('titan.ip_a'), 'role', 'authenticated')::text, true);
insert into public.analytics_events(user_id, event_name, page, metadata) values (auth.uid(), 'first_session', '/stats', '{"consent":"granted","v":300}');
reset role;

-- 3. Rows pile up to the ceiling: 60 batches of about 1 MB, sent one after the other as separate statements.
do $$
declare i integer; stopped integer := null; before bigint;
begin
  for i in 1..60 loop
    begin
      insert into public.analytics_events(event_name, page, metadata)
        select 'filler', '/x', jsonb_build_object('blob', repeat('x', 7900)) from generate_series(1, 128);
    exception when sqlstate 'PT429' then
      assert sqlerrm = 'INTAKE_FULL', sqlerrm;
      stopped := i; exit;
    end;
  end loop;
  assert stopped is not null, 'nothing stops the rows';
  before := pg_total_relation_size('public.analytics_events');
  assert before > 52428800 and before < 52428800 + 4 * 1024 * 1024, 'stopped just above 50 MB, at ' || pg_size_pretty(before);
end $$;

-- 4. Above it, neither client role adds a row, alone or in a batch, and nothing already stored is lost.
do $$
declare r text; n bigint := (select count(*) from public.analytics_events); refused boolean;
begin
  foreach r in array array['anon', 'authenticated'] loop
    perform set_config('request.jwt.claims', case r when 'anon' then '{"role":"anon"}'
      else json_build_object('sub', current_setting('titan.ip_a'), 'role', 'authenticated')::text end, true);
    execute format('set local role %I', r);
    refused := false;
    begin insert into public.analytics_events(event_name, page, metadata) values ('dynamic_page_opened', '/dynamic-page', '{"consent":"anonymous","v":300}');
    exception when sqlstate 'PT429' then refused := true; end;
    assert refused, r || ' still adds a row above the ceiling';
    refused := false;
    begin insert into public.analytics_events(event_name, page, metadata)
      select 'dynamic_page_opened', '/dynamic-page', '{"consent":"anonymous","v":300}'::jsonb from generate_series(1, 500);
    exception when sqlstate 'PT429' then refused := true; end;
    assert refused, r || ' still sends a batch above the ceiling';
    reset role;
  end loop;
  assert (select count(*) from public.analytics_events) = n, 'the refusal changes nothing already stored';
end $$;

-- 5. Only the measurement stops: help still arrives, and the measurement comes back once the table is emptied.
set local role service_role;
do $$ begin
  assert public.titan_support_accept_v300(current_setting('titan.ip_a')::uuid, gen_random_uuid(), 'bug', 'Question de test pendant que la mesure est pleine.', false)->>'reference' is not null,
    'help requests still arrive';
end $$;
reset role;
truncate public.analytics_events;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into public.analytics_events(event_name, page, metadata) values ('dynamic_page_opened', '/dynamic-page', '{"consent":"anonymous","v":300}');
reset role;
rollback;
