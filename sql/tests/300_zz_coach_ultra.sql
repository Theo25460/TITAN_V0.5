-- N9 (« Coach et Coach Ultra »): the board in one read, what the coach has handled, one gesture for several athletes with its check, its journal
-- and its undo, ready replies, several invitations at once. The same share decides everything, the effort never enters, another account reads
-- nothing, a coach who stops paying loses nothing. Synthetic accounts, full rollback.
begin;
do $$
declare k text; v uuid;
begin
  foreach k in array array['c','d','a','b','e'] loop
    v := gen_random_uuid();
    insert into auth.users(id, raw_user_meta_data) values (v, '{}');
    update public.profiles set username = 'n9_' || k, created_at = now() - interval '400 days' where id = v;
    perform set_config('n9.' || k, v::text, true);
  end loop;
  foreach k in array array['coach_board', 'coach_series', 'coach_invites', 'coach_followup', 'coach_programs', 'coachtools'] loop
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.' || k, true, 100, 'QA') on conflict (key) do update set enabled = true, rollout = 100;
  end loop;
end $$;
create function public.zz_n9_as(p text) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', current_setting('n9.' || p), 'role', 'authenticated')::text, true) $$;
create function public.zz_n9_flag(p text, p_on boolean) returns void language sql security definer set search_path = '' as
  $$ update private.titan_feature_flags set enabled = p_on where key = 'screens.' || p $$;
/** A plan paid by the coach p, or taken away: 'coach', 'coach_pro' or null. */
create function public.zz_n9_plan(p text, p_plan text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update private.titan_entitlements set is_active = false where user_id = current_setting('n9.' || p)::uuid;
  if p_plan is not null then
    insert into private.titan_entitlements(source, external_id, user_id, product_id, is_active, ends_at, last_event_at)
    select 'manual', 'qa-n9-' || gen_random_uuid(), current_setting('n9.' || p)::uuid, pp.product_id, true, now() + interval '20 days', now()
      from private.titan_plan_products pp where pp.plan = p_plan limit 1;
  end if;
end $$;
create function public.zz_n9_follow(p_coach text, p_athlete text, p_more jsonb default '{}') returns uuid language plpgsql as $$
declare inv jsonb; v uuid;
begin
  perform public.zz_n9_as(p_coach); inv := public.titan_coach_portal('invite');
  perform public.zz_n9_as(p_athlete);
  v := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 60, 'consent', true) || p_more)->>'id')::uuid;
  perform public.zz_n9_as(p_coach);
  return v;
end $$;
/** The code of a refusal, or 'ok'. */
create function public.zz_n9_code(p text) returns text language plpgsql as $$
declare r jsonb;
begin execute 'select to_jsonb(' || p || ')' into r; return 'ok'; exception when others then return sqlerrm; end $$;
create function public.zz_n9_days(p_back integer) returns jsonb language sql as
  $$ select jsonb_agg(to_jsonb(d) order by d) from generate_series(date_trunc('day', now()) - make_interval(days => p_back), date_trunc('day', now()) + interval '1 day', interval '1 day') d $$;
create function public.zz_n9_board(p_back integer default 30) returns jsonb language sql as
  $$ select public.titan_coach_board_v1(jsonb_build_object('days', public.zz_n9_days(p_back))) $$;
create function public.zz_n9_task(p_id uuid) returns public.coach_assignments language sql security definer set search_path = '' as $$ select * from public.coach_assignments where id = p_id $$;
create function public.zz_n9_answer(p_athlete text, p_id uuid, p_status text) returns void language plpgsql as $$
begin
  perform public.zz_n9_as(p_athlete);
  perform public.titan_coach_portal('assignment_status', jsonb_build_object('id', p_id, 'revision', (public.zz_n9_task(p_id)).revision, 'status', p_status));
end $$;
create function public.zz_n9_assign(p_link uuid, p_title text, p_in integer, p_text text default '') returns uuid language sql as
  $$ select (public.titan_coach_portal('assign', jsonb_build_object('link_id', p_link, 'title', p_title, 'sport', 'running', 'planned_date', current_date + p_in, 'instructions', p_text))->>'id')::uuid $$;
/** Check, then send what was checked. */
create function public.zz_n9_send(p jsonb, p_op uuid default gen_random_uuid()) returns jsonb language plpgsql as $$
declare v jsonb := public.titan_coach_series_v1('preview', p);
begin
  return public.titan_coach_series_v1('send', p || jsonb_build_object('op_id', p_op, 'keys', (select jsonb_object_agg(r->>'link_id', r->>'key') from jsonb_array_elements(v->'rows') r where r ? 'key')));
end $$;
/** { reference or title: effect } of one athlete. */
create function public.zz_n9_effects(v jsonb, p_link uuid) returns jsonb language sql as
  $$ select coalesce(jsonb_object_agg(coalesce(e#>>'{before,title}', e#>>'{after,title}', e->>'title'), e->>'effect'), '{}') from jsonb_array_elements(v->'rows') r, jsonb_array_elements(r->'effects') e where r->>'link_id' = p_link::text and e->>'effect' <> 'program' $$;
insert into public.training_logs(user_id, sport, val, unit, xp, date, details)
select current_setting('n9.a')::uuid, x.sport, x.val, x.unit, 0, now() - make_interval(days => x.ago), x.details::jsonb
  from (values ('running', 8, 'km', 2, '{"duration":50,"note":"secret note","bio":{"rpe":7.37,"avg_hr":171}}'), ('running', 5, 'km', 2, '{}'), ('running', 45, 'min', 4, '{}'), ('running', 10, 'km', 9, '{"val2":"61.5"}'),
               ('cycling', 1.5, 'h', 3, '{"duration":0}'), ('running', 7, 'km', 12, '{"gpxStats":{"movingMinutes":42}}'), ('running', 7, 'km', 100, '{"duration":700}')) x(sport, val, unit, ago, details);

set local role authenticated;
do $$
declare la uuid; lb uuid; ld uuid; r jsonb; s jsonb; t record; q uuid; u uuid; v uuid; w uuid; x uuid; op uuid := gen_random_uuid(); id uuid; n integer; m integer; base jsonb;
begin
  /* ---------- 1. The board ---------- */
  perform public.zz_n9_plan('c', 'coach'); perform public.zz_n9_plan('d', 'coach');
  la := public.zz_n9_follow('c', 'a'); lb := public.zz_n9_follow('c', 'b', '{"sport":"running"}'); ld := public.zz_n9_follow('d', 'a', '{"sport":"cycling"}');
  perform public.zz_n9_as('c');
  r := public.zz_n9_board();
  assert r->>'owner' = current_setting('n9.c') and (select count(*) from jsonb_object_keys(r->'rows')) = 2, 'my athletes only: ' || r::text;
  -- Day by day, sport by sport: count, minutes, sessions without a duration. The same minutes as the sessions the portal gives.
  assert r #> array['rows', la::text, 'days'] = '[[19,"running",1,42,0],[22,"running",1,61.5,0],[27,"running",1,45,0],[28,"cycling",1,90,0],[29,"running",2,50,1]]'::jsonb, 'sums of a day: ' || (r #> array['rows', la::text, 'days'])::text;
  assert (r #>> array['rows', la::text, 'last', 'date'])::timestamptz = (public.titan_coach_last_sessions_v1()->>(la::text))::timestamptz, 'the same last session as F3';
  assert r #> array['rows', lb::text, 'last'] = 'null'::jsonb and r #> array['rows', lb::text, 'days'] = '[]'::jsonb, 'nobody is given a session of somebody else';
  assert ((r #> array['rows', la::text]) #- '{last,date}')::text !~ 'rpe|7\.37|bio|secret|171|note', 'neither the effort, nor the note, nor the heart rate: ' || (r #> array['rows', la::text])::text;
  perform public.zz_n9_as('d');
  r := public.zz_n9_board();
  assert r #> array['rows', ld::text, 'days'] = '[[28,"cycling",1,90,0]]'::jsonb and not r->'rows' ? la::text, 'the sport of the share decides, and the other coach''s follow stays theirs: ' || r::text;
  -- The effort changes nothing, shared or not, whatever its value.
  perform public.zz_n9_as('c'); base := public.zz_n9_board();
  perform public.zz_n9_as('a');
  perform public.titan_coach_portal('scope', jsonb_build_object('link_id', la, 'revision', 1, 'since_date', current_date - 60, 'share_effort', true, 'share_notes', true, 'share_details', true));
  perform public.zz_n9_as('c');
  assert public.zz_n9_board() = base, 'an effort shared with this coach still does not enter the board';
  assert public.zz_n9_code('public.titan_coach_board_v1(''{}'')') = 'INVALID_INPUT' and public.zz_n9_code('public.titan_coach_board_v1(''{"days":["x","y"]}'')') = 'INVALID_INPUT', 'the days are asked for';
  assert public.zz_n9_code('public.titan_coach_board_v1(''{"days":["2026-01-02T00:00:00Z","2026-01-01T00:00:00Z"]}'')') = 'INVALID_PERIOD', 'in order';
  assert public.zz_n9_code('public.titan_coach_board_v1(''{"days":["2001-01-02T00:00:00Z","2002-01-01T00:00:00Z"]}'')') = 'INVALID_PERIOD', 'and recent';
  -- What is planned: the day the athlete chose, never a cancelled one; how far it goes; the messages waiting and since when.
  q := public.zz_n9_assign(la, 'Footing', -1); u := public.zz_n9_assign(la, 'Côtes', 2, 'secret instruction'); v := public.zz_n9_assign(la, 'Long', 40); w := public.zz_n9_assign(la, 'Annulée', 3);
  perform public.titan_coach_portal('cancel_assignment', jsonb_build_object('id', w, 'revision', 1));
  perform public.zz_n9_answer('a', u, 'accepted');
  perform public.titan_coach_followup_v1('move', jsonb_build_object('id', u, 'revision', (public.zz_n9_task(u)).revision, 'date', current_date + 3));
  perform public.titan_coach_message_send_v1(la, 'Je suis fatigué'); perform public.titan_coach_message_send_v1(la, 'Tu as vu ?');
  perform public.zz_n9_as('c');
  r := public.zz_n9_board() #> array['rows', la::text];
  assert (select jsonb_agg(jsonb_build_array(e->>'title', (e->>'planned_date')::date - current_date, e->>'status') order by e->>'planned_date') from jsonb_array_elements(r->'planned') e)
    = '[["Footing",-1,"proposed"],["Côtes",3,"accepted"]]'::jsonb, 'two weeks around today, on the day that is in force: ' || (r->'planned')::text;
  assert (r->>'until')::date = current_date + 40 and r #>> '{unread,n}' = '2' and (r #>> '{unread,at}')::timestamptz <= now(), 'how far the plan goes, and what waits: ' || r::text;
  assert r::text !~ 'fatigué|secret instruction', 'the message itself is read in the conversation';
  -- « It is handled »: kept for this follow, by this coach only.
  perform public.titan_coach_board_seen_v1(la, 'silence:2027-01-02'); perform public.titan_coach_board_seen_v1(la, 'silence:2027-01-02');
  assert public.zz_n9_board() #> array['rows', la::text, 'seen'] = '["silence:2027-01-02"]'::jsonb, 'once';
  assert public.zz_n9_code(format('public.titan_coach_board_seen_v1(%L, %L)', la, 'Not a <key>')) = 'INVALID_INPUT', 'a key, not a text';
  perform public.titan_coach_board_seen_v1(la, 'silence:2027-01-02', false);
  assert public.zz_n9_board() #> array['rows', la::text, 'seen'] = '[]'::jsonb, 'and taken back';
  perform public.titan_coach_board_seen_v1(la, 'charge:2027-01-04');
  foreach q in array array[la, ld] loop
    perform public.zz_n9_as('a');
    assert public.zz_n9_code(format('public.titan_coach_board_seen_v1(%L, %L)', q, 'silence:jamais')) = 'SHARING_UNAVAILABLE', 'the athlete has no board';
  end loop;
  perform public.zz_n9_as('c');
  assert public.zz_n9_code(format('public.titan_coach_board_seen_v1(%L, %L)', ld, 'silence:jamais')) = 'SHARING_UNAVAILABLE', 'nor another coach';

  /* ---------- 2. One gesture for several athletes ---------- */
  s := jsonb_build_object('kind', 'shift', 'links', jsonb_build_array(la, lb), 'from', current_date, 'to', current_date + 10, 'days', 1);
  assert public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'preview', s)) = 'COACH_ULTRA_ONLY', 'with Coach, no series';
  perform public.zz_n9_plan('c', null);
  assert public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'preview', s)) = 'COACH_ULTRA_ONLY', 'nor without an offer';
  perform public.zz_n9_plan('c', 'coach_pro');
  perform public.zz_n9_assign(la, 'Seuil', 2); q := public.zz_n9_assign(la, 'Footing doux', 5); id := public.zz_n9_assign(la, 'Refusée', 4); perform public.zz_n9_answer('a', id, 'declined');
  perform public.zz_n9_as('c');
  v := public.zz_n9_assign(la, 'Acceptée', 6); perform public.zz_n9_answer('a', v, 'accepted');
  perform public.zz_n9_as('c'); w := public.zz_n9_assign(lb, 'Vélo doux', 1);
  r := public.titan_coach_series_v1('preview', s);
  assert public.zz_n9_effects(r, la) = '{"Côtes":"kept_moved","Seuil":"updated","Footing doux":"updated","Refusée":"kept_declined","Acceptée":"change_proposed"}'::jsonb, 'what each session becomes, before anything is sent: ' || public.zz_n9_effects(r, la)::text;
  assert public.zz_n9_effects(r, lb) = '{"Vélo doux":"updated"}'::jsonb, 'for each athlete';
  assert (select (e->>'clash')::boolean from jsonb_array_elements(r #> '{rows,0,effects}') e where e#>>'{before,title}' = 'Seuil' union all select (e->>'clash')::boolean from jsonb_array_elements(r #> '{rows,1,effects}') e where e#>>'{before,title}' = 'Seuil'), 'Seuil lands on the day the athlete chose for Côtes: said before';
  assert (public.zz_n9_task(q)).planned_date = current_date + 5, 'a check changes nothing';
  -- The coach unticks one session. The check made before no longer stands for this athlete; the other one is sent.
  s := s || jsonb_build_object('skip', jsonb_build_object(la, jsonb_build_array(q)));
  r := public.titan_coach_series_v1('send', s || jsonb_build_object('op_id', op, 'keys', (select jsonb_object_agg(e->>'link_id', e->>'key') from jsonb_array_elements(r->'rows') e)));
  assert (select e->>'error' from jsonb_array_elements(r->'rows') e where e->>'link_id' = la::text) = 'COACH_CONFLICT' and (select e->>'status' from jsonb_array_elements(r->'rows') e where e->>'link_id' = lb::text) = 'sent', 'one athlete to check again, the other sent: ' || r::text;
  assert (public.zz_n9_task(w)).planned_date = current_date + 2 and (public.zz_n9_task(v)).pending_change is null, 'exactly what was said';
  -- A lost answer: the same request changes nothing more.
  r := public.titan_coach_series_v1('send', s || jsonb_build_object('op_id', op, 'keys', '{}'::jsonb));
  assert r->'already' = 'true'::jsonb and (public.zz_n9_task(w)).planned_date = current_date + 2, 'sent once: ' || r::text;
  r := public.zz_n9_send(s || jsonb_build_object('links', jsonb_build_array(la)));
  assert r #>> '{rows,0,status}' = 'sent' and (public.zz_n9_task(q)).planned_date = current_date + 5, 'the unticked session stays';
  assert (public.zz_n9_task(v)).planned_date = current_date + 6 and (public.zz_n9_task(v)).pending_change->>'planned_date' = (current_date + 7)::text, 'an accepted session waits for the athlete''s answer';
  id := (r->>'id')::uuid;
  -- Undone within twenty-four hours.
  r := public.titan_coach_series_v1('undo', jsonb_build_object('id', id));
  assert (public.zz_n9_task(v)).pending_change is null and r #>> '{counts,undone}' = '2', 'both are back: ' || r::text;
  assert public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'undo', jsonb_build_object('id', id))) = 'SERIES_UNDONE', 'once';
  assert (select count(*) = 2 and count(e->>'undone_at') = 1 and count(e->>'until') = 1 from jsonb_array_elements(public.titan_coach_series_v1('list')->'rows') e), 'the journal keeps both: ' || public.titan_coach_series_v1('list')::text;

  -- Lighten: a line the coach wrote, above the instructions; never twice.
  s := jsonb_build_object('kind', 'lighten', 'links', jsonb_build_array(la), 'from', current_date, 'to', current_date + 10, 'percent', 20, 'line', 'Fais 20 % de moins que prévu.', 'note', 'Semaine légère');
  r := public.zz_n9_send(s);
  assert (public.zz_n9_task(q)).instructions = 'Fais 20 % de moins que prévu.', 'the line: ' || (public.zz_n9_task(q)).instructions;
  assert (public.zz_n9_task(u)).pending_change->>'instructions' = E'Fais 20 % de moins que prévu.\nsecret instruction' and (public.zz_n9_task(u)).pending_change->>'note' = 'Semaine légère', 'above the instructions, with the coach''s word';
  assert public.zz_n9_effects(public.titan_coach_series_v1('preview', s), la) @> '{"Footing doux":"kept_already","Côtes":"kept_pending"}'::jsonb, 'never twice, and never over a change that waits';
  id := (r->>'id')::uuid;
  -- The athlete answers, then the coach undoes: what was accepted is asked back, never taken back.
  perform public.zz_n9_as('a');
  perform public.titan_coach_followup_v1('answer_change', jsonb_build_object('id', u, 'revision', (public.zz_n9_task(u)).revision, 'accept', true));
  perform public.zz_n9_answer('a', q, 'accepted');
  perform public.zz_n9_as('c');
  r := public.titan_coach_series_v1('undo', jsonb_build_object('id', id));
  assert (public.zz_n9_task(u)).instructions like 'Fais 20%' and (public.zz_n9_task(u)).pending_change->>'instructions' = 'secret instruction', 'the version in force stays until the athlete answers';
  assert (public.zz_n9_task(q)).pending_change->>'instructions' = '' and r #>> '{counts,asked}' = '2', 'the same for a session accepted since: ' || r::text;

  -- Replace the session of a day; with two of them, only one.
  x := public.zz_n9_assign(lb, 'Ancien', 8); id := public.zz_n9_assign(lb, 'Deuxième', 8);
  s := jsonb_build_object('kind', 'replace', 'links', jsonb_build_array(lb), 'day', current_date + 8, 'session', '{"title":"Piscine <b>","sport":"swimming","instructions":"Doux"}'::jsonb);
  r := public.titan_coach_series_v1('preview', s);
  assert public.zz_n9_effects(r, lb) = '{"Ancien":"updated","Deuxième":"kept_other"}'::jsonb, 'one of the two: ' || public.zz_n9_effects(r, lb)::text;
  r := public.titan_coach_series_v1('preview', s || jsonb_build_object('skip', jsonb_build_object(lb, jsonb_build_array(x))));
  assert public.zz_n9_effects(r, lb) = '{"Ancien":"skipped","Deuxième":"updated"}'::jsonb, 'the coach says which: ' || public.zz_n9_effects(r, lb)::text;
  r := public.zz_n9_send(s);
  assert (public.zz_n9_task(x)).title = 'Piscine b' and (public.zz_n9_task(x)).sport = 'swimming' and (public.zz_n9_task(id)).title = 'Deuxième', 'cleaned like every other session: ' || (public.zz_n9_task(x)).title;

  -- Send new sessions to several athletes: never twice the same, the busy days said.
  s := jsonb_build_object('kind', 'assign', 'links', jsonb_build_array(la, lb), 'sessions', jsonb_build_array(
    jsonb_build_object('title', 'Deuxième', 'sport', 'running', 'instructions', '', 'planned_date', current_date + 8), jsonb_build_object('title', 'Test', 'sport', 'running', 'instructions', '5 km', 'planned_date', current_date + 9)));
  r := public.titan_coach_series_v1('preview', s);
  assert public.zz_n9_effects(r, la) = '{"Deuxième":"created","Test":"created"}'::jsonb and public.zz_n9_effects(r, lb) = '{"Deuxième":"kept_already","Test":"created"}'::jsonb, 'already proposed: ' || r::text;
  r := public.zz_n9_send(s); id := (r->>'id')::uuid;
  select count(*) into n from public.coach_assignments where title = 'Test' and status = 'proposed';
  select a.id into x from public.coach_assignments a where a.title = 'Test' and a.link_id = lb;
  perform public.zz_n9_answer('b', x, 'accepted'); perform public.zz_n9_as('c');
  r := public.titan_coach_series_v1('undo', jsonb_build_object('id', id));
  assert n = 2 and (select count(*) from public.coach_assignments where title = 'Test' and status = 'cancelled') = 2, 'a coach may cancel a session that has not started, accepted or not: ' || r::text;

  -- Messages: one per athlete, with their own words. Said before, and never undone.
  s := jsonb_build_object('kind', 'message', 'links', jsonb_build_array(la, lb), 'messages', jsonb_build_object(la, 'Bonjour A', lb, 'Bonjour B'));
  select count(*) into m from jsonb_array_elements(public.titan_coach_messages_v1(la)->'rows');
  r := public.zz_n9_send(s);
  assert (select count(*) from jsonb_array_elements(public.titan_coach_messages_v1(la)->'rows')) = m + 1 and public.titan_coach_messages_v1(lb) #>> '{rows,0,body}' = 'Bonjour B', 'one each';
  assert public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'undo', jsonb_build_object('id', r->>'id'))) = 'SERIES_LOCKED', 'a message is read, not undone';
  r := public.titan_coach_series_v1('preview', s);
  assert r #>> '{rows,0,effects,0,effect}' = 'kept_already' and r #>> '{rows,1,effects,0,effect}' = 'kept_already', 'the same words within ten minutes are already sent: ' || r::text;
  r := public.zz_n9_send(s);
  assert r->'id' = 'null'::jsonb and r #>> '{rows,0,status}' = 'nothing' and (select count(*) from jsonb_array_elements(public.titan_coach_messages_v1(la)->'rows')) = m + 1, 'and nothing leaves';
  assert public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'preview', s || '{"messages":{}}')) = 'BAD_MESSAGE', 'a message has words';

  /* ---------- 3. Rights ---------- */
  s := jsonb_build_object('kind', 'shift', 'links', jsonb_build_array(ld, lb), 'from', current_date, 'to', current_date + 30, 'days', 1);
  r := public.titan_coach_series_v1('preview', s);
  assert (select e->>'error' from jsonb_array_elements(r->'rows') e where e->>'link_id' = ld::text) = 'SHARING_UNAVAILABLE' and not exists (select 1 from jsonb_array_elements(r->'rows') e where e->>'link_id' = ld::text and (e ? 'effects' or e ? 'athlete_name')), 'the athlete of another coach: nothing, not even a name: ' || r::text;
  perform public.zz_n9_as('d'); perform public.zz_n9_plan('d', 'coach_pro');
  assert public.titan_coach_series_v1('list')->'rows' = '[]'::jsonb and public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'serie', jsonb_build_object('id', id))) = 'SERIES_UNAVAILABLE'
     and public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'undo', jsonb_build_object('id', id))) = 'SERIES_UNAVAILABLE', 'another coach has another journal';
  perform public.zz_n9_as('c');
  -- The offer stops: nothing is lost, a mistake can still be undone, nothing new is sent.
  r := public.zz_n9_send(jsonb_build_object('kind', 'shift', 'links', jsonb_build_array(lb), 'from', current_date, 'to', current_date + 30, 'days', 1));
  id := (r->>'id')::uuid;
  r := public.titan_coach_series_v1('serie', jsonb_build_object('id', id));
  assert r #>> '{rows,0,athlete_name}' = 'n9_b' and r #>> '{rows,0,before,planned_date}' is not null, 'the journal says who and what: ' || r::text;
  perform public.titan_coach_replies_v1('save', '{"body":"Bien joué."}');
  perform public.zz_n9_plan('c', 'coach');
  assert jsonb_array_length(public.titan_coach_series_v1('list')->'rows') >= 5 and public.titan_coach_replies_v1('list') #>> '{rows,0,body}' = 'Bien joué.' and (public.zz_n9_board()->'rows') ? la::text, 'with Coach, read as before';
  assert public.zz_n9_code('public.titan_coach_replies_v1(''save'', ''{"body":"x"}'')') = 'COACH_ULTRA_ONLY' and public.zz_n9_code('public.titan_coach_invites_v1(2)') = 'COACH_ULTRA_ONLY', 'nothing new with Coach';
  perform public.zz_n9_plan('c', null);
  assert jsonb_array_length(public.titan_coach_series_v1('list')->'rows') >= 5 and public.titan_coach_replies_v1('list') #>> '{rows,0,body}' = 'Bien joué.', 'without an offer, the journal and the replies are still there';
  assert public.zz_n9_board()->'rows' = '{}'::jsonb, 'every follow waits: the board is empty';
  assert public.titan_coach_series_v1('undo', jsonb_build_object('id', id)) ? 'counts', 'and undone';
  assert public.zz_n9_code('public.titan_coach_replies_v1(''save'', ''{"body":"x"}'')') = 'COACH_ULTRA_ONLY' and public.zz_n9_code('public.titan_coach_invites_v1(2)') = 'COACH_ULTRA_ONLY', 'nothing new';
  perform public.zz_n9_plan('c', 'coach_pro');
  -- A closed flag closes the server too.
  perform public.zz_n9_flag('coach_series', false); perform public.zz_n9_flag('coach_board', false); perform public.zz_n9_flag('coach_invites', false);
  assert public.zz_n9_code(format('public.titan_coach_series_v1(%L, %L)', 'preview', s)) = 'FEATURE_DISABLED' and public.zz_n9_code('public.zz_n9_board()') = 'FEATURE_DISABLED' and public.zz_n9_code('public.titan_coach_invites_v1(2)') = 'FEATURE_DISABLED', 'closed';
  perform public.zz_n9_flag('coach_series', true); perform public.zz_n9_flag('coach_board', true); perform public.zz_n9_flag('coach_invites', true);
  -- Without the follow-up, the athlete has nowhere to answer a change: an accepted session is left alone.
  perform public.zz_n9_flag('coach_followup', false);
  r := public.titan_coach_series_v1('preview', jsonb_build_object('kind', 'shift', 'links', jsonb_build_array(la), 'from', current_date, 'to', current_date + 10, 'days', 1));
  assert public.zz_n9_effects(r, la)->>'Seuil' = 'updated' and public.zz_n9_effects(r, la)->>'Acceptée' = 'kept_accepted', 'left alone: ' || r::text;
  perform public.zz_n9_flag('coach_followup', true);

  /* ---------- 4. Ready replies, several invitations ---------- */
  r := public.titan_coach_replies_v1('save', '{"body":"  Repose-toi, on reprend lundi.  "}');
  assert r #>> '{reply,body}' = 'Repose-toi, on reprend lundi.', 'kept clean';
  r := public.titan_coach_replies_v1('save', jsonb_build_object('id', r #>> '{reply,id}', 'body', 'Repose-toi.'));
  assert jsonb_array_length(public.titan_coach_replies_v1('list')->'rows') = 2, 'corrected, not doubled';
  perform public.titan_coach_replies_v1('delete', jsonb_build_object('id', r #>> '{reply,id}'));
  assert jsonb_array_length(public.titan_coach_replies_v1('list')->'rows') = 1, 'removed';
  assert public.zz_n9_code('public.titan_coach_replies_v1(''save'', ''{"body":"  "}'')') = 'BAD_MESSAGE', 'words';
  r := public.titan_coach_invites_v1(3);
  assert jsonb_array_length(r->'rows') = 3 and (select bool_and(e->>'token' ~ '^[0-9a-f]{48}$') from jsonb_array_elements(r->'rows') e), 'three codes: ' || r::text;
  assert public.zz_n9_code('public.titan_coach_invites_v1(14)') = 'COACH_CAPACITY', 'never more than the places left (2 athletes, 3 codes, 15 places)';
  assert public.zz_n9_code('public.titan_coach_invites_v1(0)') = 'INVALID_INPUT', 'at least one';
  perform public.zz_n9_as('e');
  assert public.titan_coach_portal('preview', jsonb_build_object('token', r #>> '{rows,1,token}'))->>'coach_name' = 'n9_c', 'each code is an ordinary one';

  /* ---------- 5. The follow ends ---------- */
  perform public.zz_n9_as('a');
  perform public.titan_coach_portal('revoke', jsonb_build_object('link_id', la, 'revision', 2));
  perform public.zz_n9_as('c');
  assert not public.zz_n9_board()->'rows' ? la::text, 'gone from the board at once';
  r := public.titan_coach_series_v1('preview', jsonb_build_object('kind', 'shift', 'links', jsonb_build_array(la), 'from', current_date, 'to', current_date + 10, 'days', 1));
  assert r #>> '{rows,0,error}' = 'SHARING_UNAVAILABLE', 'and out of reach';
  assert not exists (select 1 from jsonb_array_elements(public.titan_coach_series_v1('list')->'rows') e, jsonb_array_elements_text(e->'names') y where y = 'n9_a'), 'the journal no longer names them';
  r := public.export_own_data();
  assert jsonb_array_length(r->'coachSeries') >= 5 and jsonb_array_length(r->'coachReplies') = 1 and position('rpe' in r::text) = 0, 'the coach''s export holds the journal and the replies, never an effort';
end $$;
reset role;
do $$
declare f text;
begin
  foreach f in array array['public.titan_coach_board_v1(jsonb)', 'public.titan_coach_board_seen_v1(uuid,text,boolean)', 'public.titan_coach_series_v1(text,jsonb)', 'public.titan_coach_replies_v1(text,jsonb)', 'public.titan_coach_invites_v1(integer)'] loop
    assert has_function_privilege('authenticated', f, 'EXECUTE') and not has_function_privilege('anon', f, 'EXECUTE'), 'members only: ' || f;
  end loop;
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname ~ '^titan_coach_(series|shared|text)' and has_function_privilege('authenticated', p.oid, 'EXECUTE')), 'the pieces stay inside';
  assert not exists (select 1 from information_schema.table_privileges where table_schema = 'private' and table_name in ('titan_coach_board_seen', 'titan_coach_series', 'titan_coach_series_items', 'titan_coach_replies') and grantee in ('anon', 'authenticated', 'PUBLIC')), 'no table in the open';
end $$;

/* 6. A new version of a programme: what an athlete has like the version sent follows it; what the coach adapted for them stays, and is listed. */
set local role authenticated;
do $$
declare l uuid; m date := date_trunc('week', now())::date + 7; prog uuid; plan uuid; v jsonb; r jsonb; s jsonb; id uuid; x uuid;
begin
  perform public.zz_n9_as('c');
  l := (select k.id from public.coach_links k where k.coach_id = auth.uid() and k.revoked_at is null);
  v := '[{"key":"a","week":1,"day":2,"title":"Seuil","sport":"running","instructions":"3 x 8 min"},{"key":"b","week":1,"day":4,"title":"Footing","sport":"running","instructions":"40 min"},{"key":"c","week":1,"day":6,"title":"Long","sport":"running","instructions":"1 h 20"},{"key":"d","week":2,"day":2,"title":"Côtes","sport":"running","instructions":"10 côtes"},{"key":"e","week":2,"day":4,"title":"Souple","sport":"running","instructions":""}]';
  prog := (public.titan_coach_program_v1('save_program', jsonb_build_object('title', 'Cycle', 'weeks', 2, 'goals', '[]'::jsonb, 'sessions', v)) ->> 'id')::uuid;
  r := public.titan_coach_program_v1('adapt', jsonb_build_object('link_id', l, 'program_id', prog, 'start_date', m));
  plan := (r #>> '{plan,id}')::uuid;
  -- For this athlete: the long run is shorter, and there is one more session.
  r := public.titan_coach_program_v1('edit', jsonb_build_object('id', plan, 'revision', (r #>> '{plan,revision}')::integer, 'sessions',
    jsonb_set(v, '{2,instructions}', '"50 min"') || '[{"key":"z","week":2,"day":6,"title":"Yoga","sport":"yoga","instructions":""}]'::jsonb));
  r := public.titan_coach_program_v1('send', jsonb_build_object('id', plan, 'revision', (r #>> '{plan,revision}')::integer));
  select a.id into id from public.coach_assignments a where a.plan_id = plan and a.plan_key = 'b';
  perform public.zz_n9_answer('b', id, 'accepted'); perform public.zz_n9_as('c');
  assert public.titan_coach_series_v1('list')->'programs' = '[]'::jsonb, 'nothing to follow yet';
  -- The coach corrects the programme: a, b, c change, d leaves, f arrives.
  v := '[{"key":"a","week":1,"day":2,"title":"Seuil","sport":"running","instructions":"4 x 8 min"},{"key":"b","week":1,"day":4,"title":"Footing","sport":"running","instructions":"45 min"},{"key":"c","week":1,"day":7,"title":"Long","sport":"running","instructions":"1 h 30"},{"key":"e","week":2,"day":4,"title":"Souple","sport":"running","instructions":""},{"key":"f","week":3,"day":2,"title":"Test 5 km","sport":"running","instructions":""}]';
  perform public.titan_coach_program_v1('save_program', jsonb_build_object('id', prog, 'version', 1, 'title', 'Cycle', 'weeks', 3, 'goals', '[]'::jsonb, 'sessions', v));
  assert public.titan_coach_series_v1('list')#>>'{programs,0,n}' = '1' and public.titan_coach_series_v1('list')#>>'{programs,0,id}' = prog::text, 'one athlete follows the former version: ' || (public.titan_coach_series_v1('list')->'programs')::text;
  s := jsonb_build_object('kind', 'program', 'links', jsonb_build_array(l), 'program_id', prog);
  r := public.titan_coach_series_v1('preview', s);
  assert public.zz_n9_effects(r, l) = '{"Seuil":"updated","Footing":"change_proposed","Long":"updated","Côtes":"cancelled","Test 5 km":"created","Yoga":"kept_adapted"}'::jsonb, 'every session said: ' || public.zz_n9_effects(r, l)::text;
  assert (select e->'adapted' = '["instructions"]'::jsonb and e #>> '{after,instructions}' = '50 min' and (e #>> '{after,planned_date}')::date = m + 6 from jsonb_array_elements(r #> '{rows,0,effects}') e where e->>'key' = 'c'), 'the long run moves to Sunday and keeps the 50 minutes of this athlete';
  r := public.zz_n9_send(s);
  assert r #>> '{rows,0,status}' = 'sent', 'sent: ' || r::text;
  assert (select jsonb_object_agg(a.plan_key, a.status || ':' || a.instructions) from public.coach_assignments a where a.plan_id = plan)
    = '{"a":"proposed:4 x 8 min","b":"accepted:40 min","c":"proposed:50 min","d":"cancelled:10 côtes","e":"proposed:","f":"proposed:","z":"proposed:"}'::jsonb, 'the accepted one waits: ' || (select jsonb_object_agg(a.plan_key, a.status || ':' || a.instructions) from public.coach_assignments a where a.plan_id = plan)::text;
  assert public.titan_coach_series_v1('list')->'programs' = '[]'::jsonb, 'up to date';
  v := public.titan_coach_program_v1('plan', jsonb_build_object('id', plan));
  assert v #>> '{program,version}' = '2' and v #>> '{weeks}' = '3' and jsonb_array_length(v #> '{versions}') = 2, 'the programme of the athlete says which version it follows: ' || (v->'versions')::text;
  r := public.titan_coach_series_v1('undo', jsonb_build_object('id', r->>'id'));
  assert (select jsonb_object_agg(a.plan_key, a.status || ':' || a.instructions) from public.coach_assignments a where a.plan_id = plan and a.pending_change is null)
    = '{"a":"proposed:3 x 8 min","b":"accepted:40 min","c":"proposed:50 min","d":"proposed:10 côtes","e":"proposed:","f":"cancelled:","z":"proposed:"}'::jsonb and public.titan_coach_series_v1('list')#>>'{programs,0,n}' = '1' and public.titan_coach_series_v1('list')#>>'{programs,0,id}' = prog::text, 'all back: ' || r::text;
  -- Sent again after an undo: a session of this version that was withdrawn does not block its key.
  r := public.zz_n9_send(s);
  assert r #>> '{rows,0,status}' = 'sent' and (select count(*) from public.coach_assignments a where a.plan_id = plan and a.plan_key = 'f' and a.status = 'proposed') = 1, 'and again: ' || r::text;
end $$;
reset role;

/* 7. A place too many: a paused follow is neither on the board nor in a series, and nothing is deleted. */
do $$
declare k text; v uuid;
begin
  perform set_config('request.jwt.claims', '', true);
  foreach k in array array['p1', 'p2', 'p3', 'p4', 'p5'] loop
    v := gen_random_uuid();
    insert into auth.users(id, raw_user_meta_data) values (v, '{}');
    update public.profiles set username = 'n9_' || k where id = v;
    insert into public.coach_links(coach_id, athlete_id, since_date, accepted_at) values (current_setting('n9.c')::uuid, v, current_date - 20, now() + make_interval(secs => right(k, 1)::integer));
  end loop;
end $$;
set local role authenticated;
do $$
declare p uuid; r jsonb;
begin
  perform public.zz_n9_as('c'); perform public.zz_n9_plan('c', 'coach');
  select (k->>'id')::uuid into strict p from jsonb_array_elements(public.titan_coach_portal('snapshot')->'links') k where k->>'athlete_name' = 'n9_p5';
  assert (select count(*) from jsonb_object_keys(public.zz_n9_board()->'rows')) = 5 and not public.zz_n9_board()->'rows' ? p::text, 'five places with Coach';
  assert public.zz_n9_code(format('public.titan_coach_board_seen_v1(%L, %L)', p, 'silence:jamais')) = 'SHARING_UNAVAILABLE', 'paused';
  perform public.zz_n9_plan('c', 'coach_pro');
  r := public.titan_coach_series_v1('preview', jsonb_build_object('kind', 'message', 'links', jsonb_build_array(p), 'messages', jsonb_build_object(p, 'Bonjour')));
  assert r #>> '{rows,0,effects,0,effect}' = 'message' and public.zz_n9_board()->'rows' ? p::text, 'the offer is back, so is the athlete: ' || r::text;
end $$;
reset role;
-- 9. What is too old goes, by itself; the rest stays, and no player can call the purge.
do $$
declare c uuid := current_setting('n9.c')::uuid; s uuid; k uuid := (select id from public.coach_links where coach_id = current_setting('n9.c')::uuid and revoked_at is null limit 1); kept integer; n integer;
begin
  delete from private.titan_coach_board_seen where link_id = k;
  select count(*) into kept from private.titan_coach_series where coach_id = c;
  insert into private.titan_coach_series(coach_id, op_id, kind, params, created_at) values (c, gen_random_uuid(), 'message', '{}', now() - interval '181 days') returning id into s;
  insert into private.titan_coach_series_items(series_id, link_id, effect) values (s, k, 'message');
  insert into private.titan_coach_board_seen(link_id, key, seen_at) values (k, 'silence:vieux', now() - interval '91 days'), (k, 'silence:neuf', now() - interval '89 days');
  n := private.titan_coach_ultra_purge();
  assert n = 2, 'purged: ' || n;
  assert (select count(*) from private.titan_coach_series where coach_id = c) = kept and not exists (select 1 from private.titan_coach_series_items where series_id = s), 'the recent journal stays, the lines of the old one go with it';
  assert (select array_agg(key) from private.titan_coach_board_seen where link_id = k) = array['silence:neuf'], 'only the old mark leaves';
  assert not has_function_privilege('authenticated', 'private.titan_coach_ultra_purge()', 'EXECUTE'), 'closed to players';
end $$;
-- Following athletes comes with a Coach offer: none without an offer, none with TITAN+, five with Coach, fifteen with Coach Ultra. Past the limit, neither
-- the usual code nor the several codes of Coach Ultra opens a place. Being followed stays free: no athlete here pays anything.
do $$
declare n integer; p text; seats integer; f uuid := gen_random_uuid(); inv jsonb; told integer; r jsonb;
begin
  perform set_config('n9.f', f::text, true); insert into auth.users(id, raw_user_meta_data) values (f, '{}');
  for n in 1..16 loop
    perform set_config('n9.f' || n, gen_random_uuid()::text, true); insert into auth.users(id, raw_user_meta_data) values (current_setting('n9.f' || n)::uuid, '{}');
  end loop;
  foreach p in array array['', 'titan_plus', 'coach', 'coach_pro'] loop
    seats := case p when 'coach' then 5 when 'coach_pro' then 15 else 0 end;
    perform public.zz_n9_plan('f', nullif(p, ''));
    assert private.titan_coach_capacity(f) = seats, 'places with « ' || p || ' »: ' || private.titan_coach_capacity(f);
    for n in (select count(*) + 1 from public.coach_links where coach_id = f and revoked_at is null)..seats loop perform public.zz_n9_follow('f', 'f' || n); end loop;
    perform public.zz_n9_as('f');
    assert (public.titan_coach_portal('snapshot') ->> 'capacity')::integer = seats, 'the screen reads the same number';
    assert public.zz_n9_code('public.titan_coach_portal(''invite'')') = 'COACH_CAPACITY', 'one more than ' || seats || ' is refused';
    assert public.zz_n9_code('public.titan_coach_invites_v1(1)') = case when p = 'coach_pro' then 'COACH_CAPACITY' else 'COACH_ULTRA_ONLY' end, 'several codes do not go around it: ' || public.zz_n9_code('public.titan_coach_invites_v1(1)');
    assert (select count(*) from public.coach_links where coach_id = f and revoked_at is null) = seats, 'exactly ' || seats;
  end loop;
  -- The offer ends: every follow waits, whether the coach keeps a TITAN+ or nothing. No link, session, message or journal line leaves.
  perform public.titan_coach_message_send_v1((select id from public.coach_links where coach_id = f order by accepted_at limit 1), 'Bonjour. Belle semaine.');
  update public.coach_links set revoked_at = now() where coach_id = f and athlete_id = current_setting('n9.f15')::uuid; -- a place to invite once more
  inv := public.titan_coach_portal('invite');
  foreach p in array array['titan_plus', ''] loop
    perform public.zz_n9_plan('f', nullif(p, '')); perform public.zz_n9_as('f'); r := public.titan_coach_portal('snapshot');
    assert r -> 'plan' = 'null' and jsonb_array_length(r -> 'links') = 14 and not exists (select 1 from jsonb_array_elements(r -> 'links') l where not (l ->> 'paused')::boolean), 'every follow is paused, none is gone: ' || p;
    assert (select count(*) from private.titan_coach_messages m join public.coach_links l on l.id = m.link_id where l.coach_id = f) = 1, 'the message stays';
    -- The code given before the end opens nothing, and the athlete reads why; it is not used up.
    perform public.zz_n9_as('f16');
    assert public.zz_n9_code(format('public.titan_coach_portal(''accept'', %L::jsonb)', jsonb_build_object('token', inv ->> 'token', 'since_date', current_date, 'consent', true))) = 'COACH_CAPACITY', 'no place to accept';
    -- An athlete still reads the follow, and may leave it.
    perform public.zz_n9_as('f1'); r := public.titan_coach_portal('snapshot');
    assert jsonb_array_length(r -> 'links') = 1 and r #>> '{links,0,paused}' = 'true', 'the athlete sees the pause';
  end loop;
  -- The offer comes back: so do the follows, by themselves, and the code works.
  perform public.zz_n9_plan('f', 'coach_pro'); perform public.zz_n9_as('f'); r := public.titan_coach_portal('snapshot');
  assert not exists (select 1 from jsonb_array_elements(r -> 'links') l where (l ->> 'paused')::boolean), 'every follow resumes';
  perform public.zz_n9_as('f16'); perform public.titan_coach_portal('accept', jsonb_build_object('token', inv ->> 'token', 'since_date', current_date, 'consent', true));
end $$;
rollback;
