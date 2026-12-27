-- N9: fixtures COMMITTED in a disposable titan_test_ database. A coach on Coach Ultra follows two athletes. Run only by
-- tools/db/test-coach-series-concurrency.sh (refuses other databases). cs_ask(kind) is one checked request, ready to send: what the coach read, with the
-- key of each athlete; the runner sends it as many times as a phone could.
do $$
declare c uuid := gen_random_uuid(); a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); inv jsonb; l uuid; x uuid; k text; q jsonb; r jsonb; d date := current_date;
begin
  insert into auth.users(id, raw_user_meta_data) values (c, '{}'), (a, '{}'), (b, '{}');
  foreach k in array array['coach_series', 'coach_followup', 'coachtools'] loop
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.' || k, true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  end loop;
  insert into private.titan_entitlements(source, external_id, user_id, product_id, is_active, ends_at, last_event_at)
    select 'manual', 'qa-cs-' || gen_random_uuid(), c, pp.product_id, true, now() + interval '20 days', now() from private.titan_plan_products pp where pp.plan = 'coach_pro' limit 1;
  create table if not exists public.cs_ids(k text primary key, v uuid);
  create table if not exists public.cs_asks(kind text primary key, ask jsonb);
  insert into public.cs_ids values ('c', c);
  foreach x in array array[a, b] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true); inv := public.titan_coach_portal('invite');
    perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
    l := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 30, 'consent', true))->>'id')::uuid;
    insert into public.cs_ids values (case when x = a then 'la' else 'lb' end, l);
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  foreach k in array array['assign', 'retry', 'tabs', 'message'] loop
    q := jsonb_build_object('kind', case when k = 'message' then 'message' else 'assign' end, 'links', (select jsonb_agg(v) from public.cs_ids where cs_ids.k in ('la', 'lb')));
    q := q || case when k = 'message' then jsonb_build_object('messages', (select jsonb_object_agg(v, 'Bonjour. Comment vas-tu ?') from public.cs_ids where cs_ids.k in ('la', 'lb')))
                   else jsonb_build_object('sessions', jsonb_build_array(jsonb_build_object('title', 'Footing ' || k, 'sport', 'running', 'planned_date', d + 3), jsonb_build_object('title', 'Seuil ' || k, 'sport', 'running', 'planned_date', d + 5))) end;
    d := d + 7; -- a day already taken would change what the coach read
    r := public.titan_coach_series_v1('preview', q);
    insert into public.cs_asks values (k, q || jsonb_build_object('keys', (select jsonb_object_agg(e->>'link_id', e->>'key') from jsonb_array_elements(r->'rows') e)));
  end loop;
  perform set_config('request.jwt.claims', '{}', true);
end $$;
