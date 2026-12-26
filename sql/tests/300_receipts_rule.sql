-- F4: receipts older than ninety days. The rule is ready and SWITCHED OFF: nothing changes. Once on (in this test only), the sending again of an old session still
-- gives the first answer, a different content is still refused, the credits already won still count. Synthetic accounts, full rollback.
begin;
create temp table t0(old_event uuid, new_event uuid, d timestamptz, body jsonb, first jsonb);
insert into t0 values (gen_random_uuid(), gen_random_uuid(), now() - interval '3 hours', null, null);
update t0 set body = jsonb_build_object('client_event_id', old_event, 'duration', 45, 'val2', 45, 'timezone', 'Europe/Paris', 'source', 'web', 'note', 'Une note « fictive »', 'bio', '{"rpe":6,"feeling":4,"sleep":3}'::jsonb);
do $$
declare
  u uuid := gen_random_uuid(); t t0%rowtype; r jsonb; again jsonb; before public.training_receipts%rowtype; after public.training_receipts%rowtype; credits bigint; code text;
begin
  assert not has_table_privilege('authenticated', 'private.titan_receipt_rule', 'select') and not has_function_privilege('authenticated', 'private.titan_receipts_compact(integer)', 'execute')
     and not has_function_privilege('anon', 'private.titan_receipts_compact(integer)', 'execute') and not has_function_privilege('authenticated', 'private.titan_receipt_digest(jsonb)', 'execute'), 'closed to the API';
  assert (select not enabled and keep = interval '90 days' from private.titan_receipt_rule), 'the rule is delivered switched off';
  insert into auth.users (id, raw_user_meta_data) values (u, '{}');
  update public.profiles set created_at = now() - interval '200 days' where id = u;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  select * into t from t0;
  select to_jsonb(s) into r from public.titan_submit_training_session('running', 'endurance', 7.5, 'km', t.body, t.d) s;
  perform public.titan_submit_training_session('yoga', 'souplesse', 30, 'min', jsonb_build_object('client_event_id', t.new_event, 'duration', 30), t.d - interval '5 hours');
  update public.training_receipts set created_at = now() - interval '91 days' where client_event_id = t.old_event;
  select * into before from public.training_receipts where client_event_id = t.old_event;
  select sum((x.response ->> 'credits')::integer) into credits from public.training_receipts x where x.user_id = u;

  -- Off: it says what it would do, and does nothing.
  again := private.titan_receipts_compact();
  assert again ->> 'enabled' = 'false' and (again ->> 'waiting')::integer >= 1 and (again ->> 'compacted')::integer = 0, 'off: ' || again::text;
  select * into after from public.training_receipts where client_event_id = t.old_event;
  assert after = before, 'off: the receipt has not moved';

  -- On, in this transaction only.
  update private.titan_receipt_rule set enabled = true;
  again := private.titan_receipts_compact();
  assert again ->> 'enabled' = 'true' and (again ->> 'compacted')::integer >= 1 and (again ->> 'waiting')::integer = 0, 'on: ' || again::text;
  select * into after from public.training_receipts where client_event_id = t.old_event;
  assert after.request = private.titan_receipt_digest(before.request) and after.response = before.response and after.created_at = before.created_at, 'the request becomes its fingerprint, the answer stays';
  assert pg_column_size(after.request) < pg_column_size(before.request) / 2, 'it takes less room';
  assert (select x.request ->> 'sport' from public.training_receipts x where x.client_event_id = t.new_event) = 'yoga', 'a recent receipt does not move';
  assert (private.titan_receipts_compact() ->> 'compacted')::integer = 0, 'twice: nothing more';
  assert (select count(*) from public.training_receipts x where x.user_id = u) = 2 and (select sum((x.response ->> 'credits')::integer) from public.training_receipts x where x.user_id = u) = credits, 'no receipt is erased, no credit is lost';

  -- A phone that was off for three months sends its session again.
  select to_jsonb(s) into again from public.titan_submit_training_session('running', 'endurance', 7.5, 'km', t.body, t.d) s;
  assert again = r, 'the first answer again: ' || again::text || ' / ' || r::text;
  assert (select count(*) from public.training_logs l where l.user_id = u) = 2, 'the session is not recorded twice';
  begin
    perform public.titan_submit_training_session('running', 'endurance', 8.5, 'km', t.body, t.d);
    raise exception 'unreachable';
  exception when unique_violation then get stacked diagnostics code = message_text; end;
  assert code = 'EVENT_CONTENT_CONFLICT', 'another content under the same number is refused: ' || code;
  -- The recent one, whose receipt is whole: unchanged rule.
  begin
    perform public.titan_submit_training_session('yoga', 'souplesse', 31, 'min', jsonb_build_object('client_event_id', t.new_event, 'duration', 30), t.d - interval '5 hours');
    raise exception 'unreachable';
  exception when unique_violation then get stacked diagnostics code = message_text; end;
  assert code = 'EVENT_CONTENT_CONFLICT', 'same rule for a whole receipt: ' || code;
  -- Never under ninety days.
  begin update private.titan_receipt_rule set keep = interval '30 days'; raise exception 'unreachable'; exception when check_violation then null; end;
end $$;
rollback;
