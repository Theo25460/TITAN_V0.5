-- V2.0 A3 — every read a coach has of a proposal follows the V1.9.1 sharing contract (migrations 20261130106100 and 20261130106200,
-- package release-v2-09). Written from the independent re-read's reproduction: a running-only link, the coach proposes a run and a ride,
-- the athlete links both sessions (the ride is outside the contract), then unlinks the ride, narrows the contract to swimming and
-- revokes. Synthetic accounts only, full rollback.
begin;
do $$
declare k text; v uuid;
begin
  foreach k in array array['a','c'] loop
    v := gen_random_uuid();
    insert into auth.users(id, raw_user_meta_data) values (v, '{}');
    update public.profiles set username = 'xc_' || k, created_at = now() - interval '400 days' where id = v;
    perform set_config('xc.' || k, v::text, true);
  end loop;
  -- Following somebody comes with a Coach offer (decision of 27 December 2026).
  insert into private.titan_entitlements(source, external_id, user_id, product_id, is_active, ends_at, last_event_at)
    select 'manual', 'qa-coach-xc', current_setting('xc.c')::uuid, pp.product_id, true, now() + interval '20 days', now() from private.titan_plan_products pp where pp.plan = 'coach';
  foreach k in array array['screens.coach_followup','screens.coach_feedback','screens.coach_review','screens.coach_programs','screens.coach_cycle_report','screens.coach_groups'] loop
    insert into private.titan_feature_flags(key, enabled, rollout, description) values (k, true, 100, 'xc') on conflict (key) do update set enabled = true, rollout = 100;
  end loop;
end $$;
create function public.zz_xc_as(p_user uuid) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true) $$;
create function public.zz_xc_arev(p_id uuid) returns integer language sql security definer set search_path = '' as $$ select revision from public.coach_assignments where id = p_id $$;
create function public.zz_xc_lrev(p_link uuid) returns integer language sql security definer set search_path = '' as $$ select revision from public.coach_links where id = p_link $$;
grant execute on function public.zz_xc_as(uuid), public.zz_xc_arev(uuid), public.zz_xc_lrev(uuid) to authenticated;
set local role authenticated;
do $$
declare
  failed boolean; n bigint;
  a uuid := current_setting('xc.a')::uuid; c uuid := current_setting('xc.c')::uuid;
  inv jsonb; la uuid; run record; ride record; asg jsonb; asg2 jsonb; r jsonb; fb uuid; ex jsonb; run_day date; ride_day date;
begin
  perform public.zz_xc_as(a);
  select * into run from public.titan_submit_training_session('running','cardio',8,'km',jsonb_build_object('duration',40),date_trunc('minute', now()) - interval '3 hours');
  select * into ride from public.titan_submit_training_session('cycling','cardio',30,'km',jsonb_build_object('duration',60),date_trunc('minute', now()) - interval '5 hours');
  run_day := (now() - interval '3 hours') at time zone 'Europe/Paris'; ride_day := (now() - interval '5 hours') at time zone 'Europe/Paris';
  perform public.zz_xc_as(c); inv := public.titan_coach_portal('invite');
  perform public.zz_xc_as(a);
  la := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 60, 'consent', true, 'share_details', true))->>'id')::uuid;
  -- athlete shares running only
  perform public.titan_coach_portal('scope', jsonb_build_object('link_id', la, 'revision', public.zz_xc_lrev(la), 'since_date', current_date - 60, 'sport', 'running', 'share_details', true));
  perform public.zz_xc_as(c);
  asg := public.titan_coach_portal('assign', jsonb_build_object('link_id', la, 'title', 'Footing', 'sport', 'running', 'planned_date', run_day, 'instructions', 'x'));
  asg2 := public.titan_coach_portal('assign', jsonb_build_object('link_id', la, 'title', 'Velo', 'sport', 'cycling', 'planned_date', ride_day, 'instructions', 'y'));
  perform public.zz_xc_as(a);
  perform public.titan_coach_portal('assignment_status', jsonb_build_object('id', asg->>'id', 'revision', 1, 'status', 'accepted'));
  perform public.titan_coach_portal('assignment_status', jsonb_build_object('id', asg2->>'id', 'revision', 1, 'status', 'accepted'));
  r := public.titan_coach_followup_v1('link', jsonb_build_object('id', asg->>'id', 'revision', public.zz_xc_arev((asg->>'id')::uuid), 'session_id', run.log_id));
  assert (r->>'ok')::boolean, 'fixture: the run is linked: '||r::text;
  r := public.titan_coach_followup_v1('link', jsonb_build_object('id', asg2->>'id', 'revision', public.zz_xc_arev((asg2->>'id')::uuid), 'session_id', ride.log_id));
  assert (r->>'ok')::boolean, 'fixture: the ride is linked by the athlete: '||r::text;
  n := (select count(*) from public.coach_assignments where link_id = la);
  assert n = 2, 'the athlete still reads her proposals (columns other than session_id and history)';

  perform public.zz_xc_as(c);
  r := public.titan_coach_feedback_v1('compose', jsonb_build_object('id', asg->>'id'));
  r := public.titan_coach_feedback_v1('give', jsonb_build_object('id', asg->>'id', 'session_key', r->>'session_key', 'observation', 'ok'));
  fb := coalesce(r->>'id', r->'feedback'->>'id')::uuid;
  assert fb is not null, 'fixture: a feedback on the run';
  r := public.titan_coach_followup_v1('detail', jsonb_build_object('id', asg2->>'id'));
  assert r->'linked' = '{"in_scope": false}'::jsonb and not exists (select 1 from jsonb_array_elements(r->'history') e where e ? 'day'), 'C1 follow-up: outside the contract, linked and nothing more: '||r::text;
  failed := false;
  begin perform session_id from public.coach_assignments where id = (asg2->>'id')::uuid; exception when insufficient_privilege then failed := true; end;
  assert failed, 'C2 the coach cannot read session_id from the table';
  failed := false;
  begin perform history from public.coach_assignments where id = (asg2->>'id')::uuid; exception when insufficient_privilege then failed := true; end;
  assert failed, 'C2 nor the history';
  r := (select x from jsonb_array_elements(public.titan_coach_portal('assignments', jsonb_build_object('link_id', la))->'rows') x where x->>'id' = asg2->>'id');
  assert r->>'session_id' is null and not exists (select 1 from jsonb_array_elements(r->'history') e where e ? 'day') and r->>'status' = 'completed', 'C3 portal: the ride outside the contract carries no journal id and no day: '||r::text;
  r := (select x from jsonb_array_elements(public.titan_coach_portal('assignments', jsonb_build_object('link_id', la))->'rows') x where x->>'id' = asg->>'id');
  assert r->>'session_id' = run.log_id::text, 'C3 portal: the run inside the contract keeps its link (the V1.9.2 feedback flow reads it): '||r::text;
  ex := public.export_own_data();
  assert position(ride.log_id::text in ex::text) = 0 and position(run.log_id::text in (ex->'coachAssignments')::text) = 0, 'C4 the coach export carries no journal id';

  -- athlete unlinks the ride (wrong match)
  perform public.zz_xc_as(a);
  r := public.titan_coach_followup_v1('unlink', jsonb_build_object('id', asg2->>'id', 'revision', public.zz_xc_arev((asg2->>'id')::uuid)));
  perform public.zz_xc_as(c);
  r := public.titan_coach_followup_v1('detail', jsonb_build_object('id', asg2->>'id'));
  assert not exists (select 1 from jsonb_array_elements(r->'history') e where e ? 'day'), 'C5 after the unlink, the days of the out-of-contract ride do not come back: '||r::text;
  r := (select x from jsonb_array_elements(public.titan_coach_portal('assignments', jsonb_build_object('link_id', la))->'rows') x where x->>'id' = asg2->>'id');
  assert not exists (select 1 from jsonb_array_elements(r->'history') e where e ? 'day'), 'C5 nor through the portal: '||r::text;

  -- athlete narrows scope so the run (feedback) is outside: since_date = tomorrow not allowed; use sport swimming
  perform public.zz_xc_as(a);
  perform public.titan_coach_portal('scope', jsonb_build_object('link_id', la, 'revision', public.zz_xc_lrev(la), 'since_date', current_date - 60, 'sport', 'swimming', 'share_details', true));
  perform public.zz_xc_as(c);
  ex := public.export_own_data();
  assert jsonb_array_length(ex->'coachFeedback') = 1 and ex->'coachFeedback'->0->'session_day' = 'null'::jsonb, 'C7 export: no session day once the run is outside the contract: '||(ex->'coachFeedback')::text;
  assert not exists (select 1 from jsonb_array_elements(ex->'coachAssignments') x, jsonb_array_elements(x->'history') h where x->>'id' = asg->>'id' and h ? 'day'), 'C7 nor the day of the run';
  -- revoke
  perform public.zz_xc_as(a);
  perform public.titan_coach_portal('revoke', jsonb_build_object('link_id', la, 'revision', public.zz_xc_lrev(la)));
  perform public.zz_xc_as(c);
  ex := public.export_own_data();
  assert ex->'coachFeedback'->0->'session_day' = 'null'::jsonb and ex->'coachFeedback'->0->>'message_id' is not null, 'C8 after the revocation: the coach keeps the feedback they wrote, not the athlete''s day';
  assert position(run.log_id::text in ex::text) = 0 and not exists (select 1 from jsonb_array_elements(ex->'coachAssignments') x, jsonb_array_elements(x->'history') h where h ? 'day'),
    'C8 and no journal id nor day in the proposals';
  assert (select count(*) from public.coach_assignments) = 0, 'C9 the table shows the coach nothing after the revocation';
  -- The athlete's own export keeps everything.
  perform public.zz_xc_as(a);
  ex := public.export_own_data();
  assert ex->'coachFeedback'->0->>'session_day' = run_day::text, 'C10 the athlete keeps the day of her session in her export';
  assert exists (select 1 from jsonb_array_elements(ex->'coachAssignments') x where x->>'session_id' = run.log_id::text), 'C10 and her link';
end $$;
rollback;
