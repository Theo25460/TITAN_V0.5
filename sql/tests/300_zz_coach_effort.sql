-- F9 (« Le coach va plus vite »): the effort an athlete notes (details.bio.rpe) reaches a coach only while that athlete shares it with that
-- coach. Closed by default, chosen follow by follow by the athlete alone, checked by the server at every read, cut off at once. An older
-- application, which says « never sent », can only switch it off. Synthetic accounts, full rollback.
begin;
do $$
declare k text; v uuid;
begin
  foreach k in array array['a','c','d','s'] loop
    v := gen_random_uuid();
    insert into auth.users(id, raw_user_meta_data) values (v, '{}');
    update public.profiles set username = 'f9_' || k, created_at = now() - interval '400 days' where id = v;
    perform set_config('f9.' || k, v::text, true);
  end loop;
  -- Following somebody comes with a Coach offer (decision of 27 December 2026).
  insert into private.titan_entitlements(source, external_id, user_id, product_id, is_active, ends_at, last_event_at)
    select 'manual', 'qa-coach-f9-' || x, current_setting('f9.' || x)::uuid, pp.product_id, true, now() + interval '20 days', now() from private.titan_plan_products pp, unnest(array['c', 'd']) x where pp.plan = 'coach';
  -- Six sessions already noted: two runs with an effort, one ride, one run before the start of the share, one value from an old import, one false.
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details)
  select current_setting('f9.a')::uuid, x.sport, 8, 'km', 0, now() - make_interval(days => x.ago), x.details::jsonb
    from (values ('running', 2, '{"duration":57,"note":"secret note","bio":{"rpe":8,"avg_hr":171}}'), ('running', 4, '{"duration":40,"bio":{"rpe":"6.5"}}'),
                 ('cycling', 5, '{"duration":60,"bio":{"rpe":3}}'), ('running', 90, '{"duration":30,"bio":{"rpe":9}}'),
                 ('running', 6, '{"duration":31,"rpe":4}'), ('running', 7, '{"duration":32,"bio":{"rpe":"14"}}')) x(sport, ago, details);
end $$;
create function public.zz_f9_as(p text) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', current_setting('f9.' || p), 'role', 'authenticated')::text, true) $$;
create function public.zz_f9_rev(p uuid) returns integer language sql security definer set search_path = '' as $$ select revision from public.coach_links where id = p $$;
/** What the coach p reads: { duration: effort or null }. */
create function public.zz_f9_reads(p text, p_link uuid) returns jsonb language plpgsql as $$
begin
  perform public.zz_f9_as(p);
  return (select coalesce(jsonb_object_agg(r #>> '{details,duration}', r #> '{details,bio,rpe}'), '{}') from jsonb_array_elements(
    public.titan_coach_portal('sessions', jsonb_build_object('link_id', p_link, 'from_date', current_date - 100, 'to_date', current_date))->'rows') r);
end $$;
create function public.zz_f9_scope(p_link uuid, p_more jsonb) returns jsonb language sql as
  $$ select public.titan_coach_portal('scope', jsonb_build_object('link_id', p_link, 'revision', public.zz_f9_rev(p_link), 'since_date', current_date - 60) || p_more) $$;
grant execute on function public.zz_f9_as(text), public.zz_f9_rev(uuid), public.zz_f9_reads(text, uuid), public.zz_f9_scope(uuid, jsonb) to authenticated;

set local role authenticated;
do $$
declare inv jsonb; lc uuid; ld uuid; r jsonb; failed boolean; rev integer;
begin
  perform public.zz_f9_as('c'); inv := public.titan_coach_portal('invite');
  perform public.zz_f9_as('a');
  -- 1. Closed by default, even for an agreement that would ask for it: the athlete opens it later, on its own.
  lc := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 60, 'consent', true, 'share_details', true, 'share_effort', true))->>'id')::uuid;
  perform public.zz_f9_as('d'); inv := public.titan_coach_portal('invite');
  perform public.zz_f9_as('a');
  ld := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 60, 'consent', true))->>'id')::uuid;
  r := public.titan_coach_portal('snapshot');
  assert r->'effort' = 'true'::jsonb, 'the server says it knows this share: ' || r::text;
  assert not exists (select 1 from jsonb_array_elements(r->'links') l where l->'share_effort' is distinct from 'false'::jsonb), 'closed for both coaches: ' || (r->'links')::text;
  assert public.zz_f9_reads('c', lc) = '{"57":null,"40":null,"60":null,"31":null,"32":null}'::jsonb, 'nothing before the choice';
  perform public.zz_f9_as('c');
  r := public.titan_coach_portal('sessions', jsonb_build_object('link_id', lc, 'from_date', current_date - 100, 'to_date', current_date));
  assert position('rpe' in r::text) = 0 and position('bio' in r::text) = 0, 'the word itself never leaves: ' || r::text;

  -- 2. The coach cannot open it, neither by the portal nor by the table; nor can a stranger.
  failed := false; begin perform public.zz_f9_scope(lc, '{"share_effort":true}'); exception when others then failed := sqlerrm = 'ATHLETE_ONLY'; end;
  assert failed, 'a coach never changes the share';
  failed := false; begin update public.coach_links set share_effort = true where id = lc; exception when insufficient_privilege then failed := true; end;
  assert failed, 'nor writes the table';
  perform public.zz_f9_as('s');
  failed := false; begin perform public.zz_f9_scope(lc, '{"share_effort":true}'); exception when others then failed := sqlerrm = 'SHARING_UNAVAILABLE'; end;
  assert failed, 'a stranger has no follow';
  perform public.zz_f9_as('a');
  failed := false; begin update public.coach_links set share_effort = true where id = lc; exception when insufficient_privilege then failed := true; end;
  assert failed, 'the athlete goes through the portal, like everything else of the share';
  failed := false; begin perform public.titan_coach_portal('scope', jsonb_build_object('link_id', lc, 'revision', 99, 'since_date', current_date - 60, 'share_effort', true)); exception when others then failed := sqlerrm = 'COACH_CONFLICT'; end;
  assert failed, 'an old version of the share changes nothing';
  assert public.zz_f9_reads('c', lc)->'57' = 'null'::jsonb, 'and nothing was opened by any of these';

  -- 3. Opened for one coach: the sessions already noted since the start of the share are there too. The other coach reads nothing more.
  perform public.zz_f9_as('a'); rev := public.zz_f9_rev(lc);
  perform public.zz_f9_scope(lc, '{"share_effort":true}');
  assert public.zz_f9_rev(lc) = rev + 1, 'one change, one version: the coach''s screen reads again';
  assert public.zz_f9_reads('c', lc) = '{"57":8,"40":6.5,"60":3,"31":null,"32":null}'::jsonb, 'the effort as it was noted, from 1 to 10, nothing guessed: ' || public.zz_f9_reads('c', lc)::text;
  assert public.zz_f9_reads('d', ld)->'57' = 'null'::jsonb, 'follow by follow';
  perform public.zz_f9_as('c');
  r := public.titan_coach_portal('sessions', jsonb_build_object('link_id', lc, 'from_date', current_date - 100, 'to_date', current_date));
  -- 171 is the heart rate, as a value: an identifier drawn at random may hold these three digits. The two witnesses say what the search still catches.
  assert '{"avg": 171, "id": "51b5bcfd-0903-4db1-a13b-01710928bb1a"}' ~ '[^0-9a-f.-]171[^0-9a-f-]' and '{"avg":"171"}' ~ '[^0-9a-f.-]171[^0-9a-f-]'
    and '{"id": "51b5bcfd-0171-4db1-a13b-01710928bb1a", "at": "06:19:57.171"}' !~ '[^0-9a-f.-]171[^0-9a-f-]', 'the search itself';
  assert position('secret note' in r::text) = 0 and r::text !~ '[^0-9a-f.-]171[^0-9a-f-]' and position('avg_hr' in r::text) = 0, 'the effort alone: neither the note nor the heart rate comes with it: ' || r::text;
  -- What the athlete checks in « La liste exacte » is what the coach reads.
  assert public.zz_f9_reads('a', lc) = public.zz_f9_reads('c', lc), 'the athlete sees exactly the same list';
  -- The sport of the share still decides.
  perform public.zz_f9_as('a'); perform public.zz_f9_scope(lc, '{"share_effort":true,"sport":"running"}');
  assert public.zz_f9_reads('c', lc) = '{"57":8,"40":6.5,"31":null,"32":null}'::jsonb, 'a ride out of the share stays out';
  -- The export: the athlete finds the choice; the coach's own copy never holds the athlete's effort.
  perform public.zz_f9_as('a');
  assert exists (select 1 from jsonb_array_elements(public.export_own_data()->'coachLinks') l where l->>'id' = lc::text and l->'share_effort' = 'true'::jsonb), 'the choice is in the athlete''s export';
  perform public.zz_f9_as('c');
  assert position('rpe' in public.export_own_data()::text) = 0, 'the coach''s export holds no effort';

  -- 4. Taken back: the very next read has nothing left, past sessions included.
  perform public.zz_f9_as('a'); perform public.zz_f9_scope(lc, '{"share_effort":false}');
  assert public.zz_f9_reads('c', lc)->'57' = 'null'::jsonb, 'cut off at once';
  -- 5. An older application does not know this setting and says « never sent »: saving there closes it, never opens it.
  perform public.zz_f9_as('a'); perform public.zz_f9_scope(lc, '{"share_effort":true}'); perform public.zz_f9_scope(lc, '{"share_notes":true}');
  assert public.zz_f9_reads('c', lc)->'57' = 'null'::jsonb, 'an older application closes it';
  -- 6. The end of the follow, then a new one: it starts closed again.
  perform public.zz_f9_as('a'); perform public.zz_f9_scope(lc, '{"share_effort":true}');
  perform public.titan_coach_portal('revoke', jsonb_build_object('link_id', lc, 'revision', public.zz_f9_rev(lc)));
  failed := false; begin perform public.zz_f9_reads('c', lc); exception when others then failed := sqlerrm = 'SHARING_UNAVAILABLE'; end;
  assert failed, 'a follow that is over reads nothing';
  perform public.zz_f9_as('c'); inv := public.titan_coach_portal('invite');
  perform public.zz_f9_as('a');
  lc := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 60, 'consent', true))->>'id')::uuid;
  assert public.zz_f9_reads('c', lc)->'57' = 'null'::jsonb, 'the new follow starts closed';
  -- 7. The other actions answer as before.
  perform public.zz_f9_as('c');
  r := public.titan_coach_portal('assign', jsonb_build_object('link_id', lc, 'title', 'Footing', 'sport', 'running', 'planned_date', current_date + 7));
  assert r->>'status' = 'proposed', 'a coach still proposes a session';
  assert (public.titan_coach_portal('assignments', jsonb_build_object('link_id', lc))->>'total')::integer = 1, 'and reads it back';
end $$;
reset role;

do $$ begin
  assert not has_function_privilege('anon', 'private.titan_coach_portal(text,jsonb)', 'EXECUTE'), 'no visitor';
  assert not has_function_privilege('authenticated', 'private.titan_coach_portal_before_effort_v1(text,jsonb)', 'EXECUTE'), 'the former portal cannot be called around the new one';
  assert not has_function_privilege('authenticated', 'private.titan_export_extras_v131_v1(uuid)', 'EXECUTE'), 'nor the export of somebody else';
end $$;
/* 8. No other way out. The effort is a number seen nowhere else (7.37), on a session tied to a suggestion. Everything a coach can read is read:
   the portal, the follow-up and its card, the feedback, the cycle, the week, the programs, the groups, the messages, the check-ins, the export. */
do $$
declare k text;
begin
  foreach k in array array['followup', 'feedback', 'cycle_report', 'review', 'programs', 'groups'] loop
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.coach_' || k, true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  end loop;
  insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.coachtools', true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  perform public.zz_f9_as('s');
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details)
  values (current_setting('f9.s')::uuid, 'running', 8, 'km', 0, now() - interval '2 days', '{"duration":44,"note":"word","bio":{"rpe":7.37}}');
end $$;
/** { call: what the coach p receives }. An answer « refused » is kept, so that a call that stops working is seen below. */
create function public.zz_f9_everything(p text, p_link uuid, p_task uuid) returns jsonb language plpgsql as $$
declare v jsonb := '{}'; c record; r jsonb; q text := quote_literal(p_link); t text := quote_literal(p_task);
begin
  perform public.zz_f9_as(p);
  for c in select * from (values
    ('snapshot', 'public.titan_coach_portal(''snapshot'')'), ('assignments', 'public.titan_coach_portal(''assignments'', jsonb_build_object(''link_id'', ' || q || '))'),
    ('sessions', 'public.titan_coach_portal(''sessions'', jsonb_build_object(''link_id'', ' || q || ', ''from_date'', current_date - 60, ''to_date'', current_date))'),
    ('last', 'public.titan_coach_last_sessions_v1()'),
    ('queue', 'public.titan_coach_followup_v1(''queue'')'), ('list', 'public.titan_coach_followup_v1(''list'', jsonb_build_object(''link_id'', ' || q || '))'),
    ('detail', 'public.titan_coach_followup_v1(''detail'', jsonb_build_object(''id'', ' || t || '))'),
    ('compose', 'public.titan_coach_feedback_v1(''compose'', jsonb_build_object(''id'', ' || t || '))'), ('feedback', 'public.titan_coach_feedback_v1(''list'', jsonb_build_object(''link_id'', ' || q || '))'),
    ('cycle', 'public.titan_coach_cycle_v1(''link'', jsonb_build_object(''link_id'', ' || q || '))'), ('week', 'public.titan_coach_review_v1(''week'')'),
    ('programs', 'public.titan_coach_program_v1(''link'', jsonb_build_object(''link_id'', ' || q || '))'), ('groups', 'public.titan_coach_group_v1(''groups'')'),
    ('messages', 'public.titan_coach_messages_v1(' || q || ', null)'), ('unread', 'public.titan_coach_unread_v1()'), ('checkins', 'public.titan_coach_checkins_v1(' || q || ')'),
    ('export', 'public.export_own_data()'),
    ('table', '(select jsonb_agg(to_jsonb(l)) from public.training_logs l where l.user_id <> auth.uid())')) x(name, call) loop
    begin execute 'select to_jsonb(' || c.call || ')' into r; exception when others then r := jsonb_build_object('refused', sqlerrm); end;
    v := v || jsonb_build_object(c.name, r);
  end loop;
  return v;
end $$;
/** The calls whose answer holds the effort, or its name. */
create function public.zz_f9_leaks(v jsonb) returns text[] language sql as
  $$ select coalesce(array_agg(key order by key), '{}') from jsonb_each(v) where value::text ~ '7\.37|"rpe"|"bio"' $$;
grant execute on function public.zz_f9_everything(text, uuid, uuid), public.zz_f9_leaks(jsonb) to authenticated;
set local role authenticated;
do $$
declare inv jsonb; l uuid; t jsonb; v jsonb; n integer;
begin
  perform public.zz_f9_as('d'); inv := public.titan_coach_portal('invite');
  perform public.zz_f9_as('s');
  l := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 60, 'consent', true, 'share_details', true, 'share_notes', true))->>'id')::uuid;
  perform public.zz_f9_as('d');
  t := public.titan_coach_portal('assign', jsonb_build_object('link_id', l, 'title', 'Footing', 'sport', 'running', 'planned_date', current_date - 2));
  perform public.zz_f9_as('s');
  t := public.titan_coach_portal('assignment_status', jsonb_build_object('id', t->>'id', 'revision', t->'revision', 'status', 'accepted'));
  t := public.titan_coach_portal('assignment_status', jsonb_build_object('id', t->>'id', 'revision', t->'revision', 'status', 'completed',
    'session_id', (select id from public.training_logs where user_id = auth.uid())));
  v := public.zz_f9_everything('d', l, (t->>'id')::uuid);
  assert not exists (select 1 from jsonb_each(v) where key <> 'table' and value ? 'refused'), 'every call answers, or this proves nothing: ' || (select jsonb_object_agg(key, value) from jsonb_each(v) where value ? 'refused')::text;
  assert v->'table' = 'null'::jsonb or v->'table' ? 'refused', 'a coach never reads the table of the sessions';
  assert v #>> '{sessions,rows,0,details,note}' = 'word' and v->'detail' @> '{}' and t->>'session_id' is not null, 'the session itself is shared and tied: ' || (v->'sessions')::text;
  assert public.zz_f9_leaks(v) = '{}', 'closed: the effort leaves by no way at all: ' || public.zz_f9_leaks(v)::text;
  perform public.zz_f9_as('s'); perform public.zz_f9_scope(l, '{"share_details":true,"share_notes":true,"share_effort":true}');
  v := public.zz_f9_everything('d', l, (t->>'id')::uuid);
  assert public.zz_f9_leaks(v) = '{sessions}', 'opened: by one way only, which is the one that checks: ' || public.zz_f9_leaks(v)::text;
  perform public.zz_f9_as('s'); perform public.zz_f9_scope(l, '{"share_details":true,"share_notes":true,"share_effort":false}');
  v := public.zz_f9_everything('d', l, (t->>'id')::uuid);
  assert public.zz_f9_leaks(v) = '{}', 'closed again: nothing is left anywhere: ' || public.zz_f9_leaks(v)::text;
end $$;
reset role;
-- A function written later that gives the effort to a coach has to say so here.
do $$
declare v text[];
begin
  select coalesce(array_agg(p.proname::text order by p.proname), '{}') into v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.proname !~ '^zz_' and p.prosrc ~ 'coach_links' and p.prosrc ~* '\mrpe\M';
  assert v = '{titan_coach_portal}', 'one function reads the effort for a coach: ' || v::text;
  assert not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'training_logs' and coalesce(qual, '') ~* 'coach'), 'and no rule opens the table';
end $$;
rollback;
