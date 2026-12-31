-- What people write with each package, through the functions the applications call, then what must still be true once the package is undone.
-- Fictitious accounts, disposable database only. Read by tools/db/rollback/run.sh.
do $$ begin
  if current_database() not like 'titan\_test\_%' or inet_server_addr() is not null then raise exception 'Refused: a local titan_test_ disposable database only'; end if;
end $$;
create schema rollback_test;
create function rollback_test.who(p text) returns uuid language sql immutable as $$ select ('00b40000-0000-4000-8000-00000000000' || p)::uuid $$;
create function rollback_test.be(p text) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', rollback_test.who(p), 'role', 'authenticated')::text, true) $$;
create function rollback_test.session(p_sport text, p_category text, p_value numeric, p_unit text, p_details jsonb, p_when timestamptz) returns uuid language plpgsql as $$
declare v uuid; begin
  select log_id::uuid into v from public.titan_submit_training_session(p_sport, p_category, p_value, p_unit, jsonb_build_object('client_event_id', gen_random_uuid()) || p_details, p_when);
  return v; end $$;
create function rollback_test.trace(p_hr boolean) returns jsonb language sql as $$
  select jsonb_build_object('v', 2, 't0', 1793600000000, 'segs', '[[[4500000, 600000, 0, 1000], [4500100, 600100, 10, 1000], [4500200, 600200, 20, 1000]]]'::jsonb)
    || case when p_hr then '{"hr": [120, 121, 122]}'::jsonb else '{}'::jsonb end $$;

create function rollback_test.structure() returns jsonb language sql immutable as
  $$ select '{"v": 1, "parts": [{"sport": "muscu_gym", "blocks": [{"ex": "squat", "name": "Squat", "sets": [{"plan": {"reps": 6, "kg": 80}, "done": {"reps": 6, "kg": 82.5}}], "rest": 150}]}]}'::jsonb $$;

create function rollback_test.fill(p text) returns void language plpgsql as $f$
declare k text; v uuid; r jsonb; s record;
begin
  if p = 'before' then
    foreach k in array array['1', '2', '3', '4'] loop
      insert into auth.users(id, raw_user_meta_data) values (rollback_test.who(k), '{}');
      update public.profiles set username = 'rollback_' || k, created_at = now() - interval '400 days' where id = rollback_test.who(k);
    end loop;
    perform rollback_test.be('1');
    perform rollback_test.session('running', 'cardio', 8, 'km', '{"duration": 45}', now() - interval '26 hours');
    perform rollback_test.session('swimming', 'cardio', 40, 'min', '{"duration": 40, "extras": {"distance_m": 1500}}', now() - interval '50 hours');
    perform rollback_test.session('yoga', 'autre', 9, 'min', '{"duration": 9}', now() - interval '4 hours');
    perform public.titan_set_source_consent_v1('health_connect', true);
    perform rollback_test.be('3'); r := public.titan_coach_portal('invite');
    perform rollback_test.be('1');
    perform public.titan_coach_portal('accept', jsonb_build_object('token', r ->> 'token', 'since_date', current_date - 60, 'consent', true, 'share_details', true));
    insert into public.titan_expeditions(id, title, story, guardian, starts_at, ends_at, collective_goal, personal_days, personal_minutes, daily_cap, reward_title, published)
      values ('essai-retour', 'Expedition fictive', 'Une expedition d''essai.', 'Essai', now() - interval '20 days', now() + interval '15 days', 90000, 12, 600, 90, 'Essai', true);
    insert into public.titan_expedition_members(expedition_id, user_id, joined_at) values ('essai-retour', rollback_test.who('1'), now() - interval '10 days');
  elsif p = 'v2-12' then
    perform private.titan_health_refresh_v1();
    perform public.titan_report_app_error_v1('android', '2.1.0 (431)', 'Compare', 'TypeError:RecordTable');
    delete from auth.users where id = rollback_test.who('4');
    assert (select count(*) from private.titan_shield_erasures) = 1, 'v2-12: the erasure is written down';
  elsif p = 'v2-13' then
    insert into public.analytics_events(event_name, page, metadata) values ('guest_first_session', '/stats', '{"consent": "anonymous", "v": 300, "family": "endurance"}');
  elsif p = 'v2-14' then
    perform rollback_test.be('1');
    r := public.titan_import_activity_v1('health_connect', 'rb-1', 'running', date_trunc('minute', now()) - interval '9 hours', 50);
    perform public.titan_complete_session_v1((r ->> 'log_id')::uuid, (select revision from public.training_logs where id = (r ->> 'log_id')::uuid),
      '{"distance": {"value": 10.02, "source": "fit"}, "avg_hr": {"value": 148, "source": "fit"}}', 'fit:1790000000:10020:2700');
  elsif p = 'v2-15' then
    perform rollback_test.be('1');
    r := public.titan_session_library_save_v1(jsonb_build_array(
      jsonb_build_object('do', 'template', 'id', rollback_test.who('a'), 'title', 'Jambes', 'structure', '{"v": 1, "parts": [{"sport": "running", "plan": {"min": 30}}]}'::jsonb, 'at', extract(epoch from now() - interval '9 minutes')::bigint * 1000),
      jsonb_build_object('do', 'exercise', 'id', rollback_test.who('b'), 'name', 'Presse', 'muscle', 'jambes', 'equipment', 'machine', 'kind', 'weighted', 'note', '', 'at', extract(epoch from now() - interval '9 minutes')::bigint * 1000)));
    assert r -> 'refused' = '[]'::jsonb, 'v2-15: a template and an exercise are kept: ' || r::text;
    perform rollback_test.session('muscu_gym', 'force', 495, 'kg', jsonb_build_object('duration', 45, 'structure', rollback_test.structure()), now() - interval '7 hours');
  elsif p = 'v2-16' then
    perform rollback_test.be('1');
    perform public.titan_route_save_v1('retour-0001', 'running', now() - interval '2 days', 100, 20, null, rollback_test.trace(true));
  elsif p = 'v2-17' then
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.atlas', true, 100, 'essai') on conflict (key) do update set enabled = true;
    perform rollback_test.be('1');
    perform public.titan_atlas_v1();
    perform public.titan_atlas_act_v1(rollback_test.who('c'), '{"v": "allumer"}');
    update private.titan_feature_flags set enabled = false where key = 'screens.atlas';
  elsif p in ('v2-18', 'v2-23') then
    perform private.titan_health_refresh_v1();
    if p = 'v2-23' then perform private.titan_shared_totals_refresh_v1(); perform private.titan_run_risk_analysis(0, 300); end if;
  elsif p = 'v2-21' then
    perform rollback_test.be('1');
    perform public.titan_private_zone_save_v1(null, 'Maison', 45.9, 6.12, 200);
    perform public.titan_stretch_save_v1('retour-portion-01', 'La côte', 'running', '[[4590000, 612000], [4590500, 612000], [4591000, 612100]]');
  elsif p = 'v2-22' then
    perform rollback_test.be('1');
    perform public.titan_lab_layout_save_v1('{"v": 1, "sports": {"running": {"ordre": ["charge"], "semaines": 12, "quand": 5}}, "compositions": [], "bilan": null, "oubliees": []}', 0);
    update private.titan_routes set event_id = 'retour-aaaa-0001' where user_id = rollback_test.who('1');
    perform public.titan_lab_summaries_save_v1('[{"event": "retour-aaaa-0001", "resume": {"v": 1, "secondes": 3600, "metres": 10200, "efforts": {}, "puissance": null, "pente": null, "coeur": {"fc": 140, "vit": 2.9, "sxx": 1, "sxy": 1, "n": 4, "part": 1}}}]');
  elsif p = 'v2-24' then
    perform rollback_test.be('1');
    perform public.titan_coach_portal('scope', jsonb_build_object('link_id', l.id, 'revision', l.revision, 'since_date', current_date - 60, 'share_details', true, 'share_effort', true)) from public.coach_links l where l.athlete_id = rollback_test.who('1');
    assert (select share_effort from public.coach_links), 'v2-24: the athlete opened the effort';
  elsif p = 'v2-26' then
    perform rollback_test.be('1');
    perform rollback_test.session('volleyball', 'collectif', 60, 'min', '{"duration": 60, "extras": {"match_result": "Nul"}}', now() - interval '12 hours');
    perform rollback_test.session('tennis', 'raquette', 60, 'min', '{"duration": 60, "extras": {"match_result": "Nul"}}', now() - interval '14 hours');
    perform rollback_test.session('athletics', 'cardio', 30, 'min', '{"duration": 30, "extras": {"event": "Course", "race_distance_m": 400}}', now() - interval '16 hours');
    perform rollback_test.session('rowing_machine', 'cardio', 20, 'min', '{"duration": 20, "extras": {"distance_m": 5000}}', now() - interval '18 hours');
  elsif p = 'v2-27' then
    -- « Ecrit1 » marks every text of the first person: none may be left once their account is erased.
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'essai') on conflict (key) do update set enabled = true;
    foreach k in array array['2', '3'] loop
      perform rollback_test.be('1'), set_config('titan.friendship_insert', 'invite', true);
      insert into public.friendships(user_id_1, user_id_2, status) values (rollback_test.who('1'), rollback_test.who(k), 'accepted');
    end loop;
    perform public.titan_create_guild('Ecrit1', '');
    r := public.titan_crew_act_v1('invite', jsonb_build_object('user', rollback_test.who('2')));
    perform rollback_test.be('2'); perform public.titan_crew_act_v1('answer', jsonb_build_object('crew', r #>> '{crew,id}', 'yes', true));
    perform rollback_test.be('1');
    perform public.titan_crew_act_v1('invite', jsonb_build_object('user', rollback_test.who('3')));
    perform public.titan_crew_act_v1('start', '{"work": "four"}');
    perform public.titan_crew_act_v1('inscription', '{"text": "Ecrit1 pierre"}');
    r := public.titan_outing_save_v1(jsonb_build_object('sport', 'course', 'area', 'Ecrit1 lac', 'place', 'Ecrit1 port', 'startsAt', now() + interval '2 days', 'minutes', 90, 'pace', 'tranquille',
      'seats', 3, 'note', 'Ecrit1 eau', 'guests', jsonb_build_array(rollback_test.who('2'))));
    perform public.titan_proposal_v1('send', jsonb_build_object('to', rollback_test.who('2'), 'sport', 'course', 'day', current_date + 2, 'minutes', 40));
    perform public.titan_sport_profile_save_v1('{"sports": ["course"], "area": "Ecrit1", "visible": true}');
    perform public.titan_notice_prefs_v1('{"perDay": 2}');
    perform public.titan_device_v1('ExponentPushToken[retour0retour0]', 'android');
    perform public.titan_defi_create_v1(jsonb_build_object('format', 'jours', 'weeks', 2, 'days', 3, 'friends', jsonb_build_array(rollback_test.who('2'))));
    insert into private.atlas_marks(user_id, region, place, kind) values (rollback_test.who('1'), 'aube', 'pont', 'cairn') on conflict do nothing;
    perform public.titan_cairn_word_v1('aube', 'pont', 'courage');
    perform rollback_test.be('2');
    perform public.titan_outing_act_v1((r #>> '{0,id}')::uuid, 'going');
    perform public.titan_proposal_v1('send', jsonb_build_object('to', rollback_test.who('1'), 'sport', 'yoga', 'day', current_date + 3, 'minutes', 30));
    insert into public.titan_moments(user_id, kind, title, visibility) values (rollback_test.who('2'), 'session', 'Sortie', 'friends') returning id into v;
    perform rollback_test.be('1'); r := public.titan_reply_v1(v, 'Ecrit1 bravo');
    perform rollback_test.be('2'); perform public.titan_content_report_v1('reply', null, (r #>> '{0,id}')::uuid, 'other', null);
    assert (select count(*) from private.titan_notices) > 0, 'v2-27: a notice waits for the phone';
    update private.titan_feature_flags set enabled = false where key = 'screens.cordee_commune';
  elsif p = 'v2-28' then
    -- A coach on Coach Ultra: a series of sessions, a series of messages, a ready reply, a signal seen, two invitations.
    insert into private.titan_feature_flags(key, enabled, rollout, description) select 'screens.' || x, true, 100, 'essai'
      from unnest(array['coach_board', 'coach_invites', 'coach_series', 'coach_followup', 'coachtools']) x on conflict (key) do update set enabled = true, rollout = 100;
    insert into private.titan_entitlements(source, external_id, user_id, product_id, is_active, ends_at, last_event_at)
      select 'manual', 'retour-coach-ultra', rollback_test.who('3'), pp.product_id, true, now() + interval '20 days', now() from private.titan_plan_products pp where pp.plan = 'coach_pro' limit 1;
    select l.id into v from public.coach_links l where l.coach_id = rollback_test.who('3') and l.revoked_at is null;
    perform rollback_test.be('3');
    foreach r in array array[jsonb_build_object('kind', 'assign', 'sessions', jsonb_build_array(jsonb_build_object('title', 'Footing', 'sport', 'running', 'planned_date', current_date + 3))),
                             jsonb_build_object('kind', 'message', 'messages', jsonb_build_object(v::text, 'Bonjour. Comment vas-tu ?'))] loop
      r := r || jsonb_build_object('links', jsonb_build_array(v));
      r := r || jsonb_build_object('op_id', gen_random_uuid(), 'keys', jsonb_build_object(v::text, public.titan_coach_series_v1('preview', r) #>> '{rows,0,key}'));
      assert public.titan_coach_series_v1('send', r) #>> '{rows,0,status}' = 'sent', 'v2-28: the series is sent';
    end loop;
    perform public.titan_coach_replies_v1('save', '{"body": "Belle semaine, continue comme ça."}');
    perform public.titan_coach_board_seen_v1(v, 'silence:' || current_date, true);
    perform public.titan_coach_invites_v1(2);
    update private.titan_feature_flags set enabled = false where key in ('screens.coach_board', 'screens.coach_invites', 'screens.coach_series');
  elsif p = 'v2-30' then
    -- A name, a guild message and a club are reported; one report is decided.
    perform rollback_test.be('2'), public.titan_content_report_v1('profile', rollback_test.who('1'), null, 'other', 'Ecrit2');
    perform rollback_test.be('3'), public.titan_content_report_v1('profile', rollback_test.who('1'), null, 'spam', null);
    insert into private.titan_guild_message_reports(sender_id, sender_name, content, reporter_id, reason) values (rollback_test.who('1'), 'rollback_1', 'Ecrit1', rollback_test.who('3'), 'other');
    insert into private.titan_guild_message_reports(sender_id, sender_name, content, reporter_id, reason, status, handled_at) values (rollback_test.who('3'), 'rollback_3', 'Ecrit3', rollback_test.who('1'), 'other', 'dismissed', now());
  elsif p = 'v2-31' then
    -- One person had begun the Atlas and the previous adventure; another one arrives with three beacons; a third one comes from a device without an account.
    set local session_replication_role = replica;
    insert into public.adventure_profiles(user_id) select rollback_test.who(x) from unnest(array['1', '2']) x on conflict do nothing;
    insert into public.adventure_progress(user_id, world_id, chapter, started_at, main_objective) values (rollback_test.who('1'), 'aube', 3, now(), '{"days": 2, "effort": 30}'),
      (rollback_test.who('2'), 'aube', 4, now(), '{"days": 2, "effort": 30}'), (rollback_test.who('2'), 'forge', 2, now(), '{"days": 2, "effort": 30}');
    insert into public.adventure_rewards(user_id, world_id, chapter, source_ids) select rollback_test.who('2'), 'aube', n, '{}' from generate_series(1, 3) n;
    set local session_replication_role = origin;
    update private.titan_feature_flags set enabled = true where key = 'screens.atlas';
    foreach k in array array['1', '2'] loop perform rollback_test.be(k); perform public.titan_atlas_v1(); end loop;
    perform public.titan_atlas_act_v1(rollback_test.who('d'), '{"v": "voyager", "chemin": "hameau~pont"}');
    perform public.titan_atlas_act_v1(rollback_test.who('e'), '{"v": "construire", "ouvrage": "pont", "choix": "cordes"}');
    perform rollback_test.be('3');
    perform rollback_test.session('running', 'cardio', 5, 'km', '{"duration": 30}', now() - interval '20 hours');
    perform public.titan_atlas_passage_v1('{"aube": {"n": 1}}');
    assert (select count(distinct user_id) from private.atlas_events where action ? 'passage') = 3, 'v2-31: three passages';
    update private.titan_feature_flags set enabled = false where key = 'screens.atlas';
  elsif p = 'v2-32' then
    -- The first person runs a club with somebody, and another one alone.
    perform rollback_test.be('1');
    r := jsonb_build_array(public.titan_club_create_v1('Club à deux', 'Deux mots', true), public.titan_club_create_v1('Club seul', null, false));
    insert into private.titan_club_members(club_id, user_id, role) select c.id, rollback_test.who('2'), 'member' from private.titan_clubs c where c.name = 'Club à deux';
    assert (select g.chat_history::text !~ 'rollback_1' from public.guilds g where g.name = 'Ecrit1'), 'v2-32: the guild names nobody any more';
  elsif p = 'v2-34' then
    -- Two friends encourage each other for the week each one shows.
    perform set_config('request.jwt.claims', '', true);
    update public.profiles set privacy = coalesce(privacy, '{}') || '{"showStats": true}' where id in (rollback_test.who('1'), rollback_test.who('2'));
    foreach k in array array['1', '2'] loop perform rollback_test.be(k); perform rollback_test.session('running', 'cardio', 5, 'km', '{"duration": 30}', now() - interval '1 minute'); end loop;
    perform public.titan_week_cheer_v1(rollback_test.who('1'));
    perform rollback_test.be('1');
    r := public.titan_week_cheer_v1(rollback_test.who('2'));
    assert jsonb_array_length(r -> 'given') = 1 and jsonb_array_length(r -> 'received') = 1, 'v2-34: one each way: ' || r;
  elsif p = 'v2-35' then
    update private.titan_feature_flags set enabled = true where key = 'screens.atlas';
    perform rollback_test.be('1');
    perform public.titan_atlas_act_v1(rollback_test.who('f'), '{"v": "equiper", "hameau": {"nom": "Val Clair", "decors": {"rive": "banc"}}}');
    update private.titan_feature_flags set enabled = false where key = 'screens.atlas';
  elsif p = 'v2-36' then
    -- One shape, two people, done by both: the one from the card, the other chosen by hand.
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'essai'), ('screens.meme_seance', true, 100, 'essai') on conflict (key) do update set enabled = true;
    perform rollback_test.be('1');
    r := public.titan_meme_seance_create_v1(jsonb_build_object('min', 45, 'times', 5, 'seconds', 240, 'friends', jsonb_build_array(rollback_test.who('2'))));
    perform rollback_test.session('running', 'cardio', 6, 'km', jsonb_build_object('duration', 45, 'together', r #>> '{0,id}'), now());
    perform rollback_test.be('2'); perform public.titan_challenge_respond((r #>> '{0,id}')::uuid, 'join');
    perform rollback_test.session('cycling', 'cardio', 20, 'km', '{"duration": 45}', now());
    -- These people have trained all day: their overlapping sessions wait for a day before they count. That day has gone by.
    update private.titan_reward_holds set status = 'released', settled_at = now() where status = 'held' and user_id in (rollback_test.who('1'), rollback_test.who('2'));
    r := public.titan_meme_seance_done_v1((r #>> '{0,id}')::uuid, (select l.id from public.training_logs l where l.user_id = rollback_test.who('2') and l.sport = 'cycling' order by l.date desc limit 1));
    assert (r #>> '{0,done}')::int = 2, 'v2-36: two people, two sports: ' || r::text;
    update private.titan_feature_flags set enabled = false where key in ('screens.cordee_commune', 'screens.meme_seance');
  elsif p = 'v2-37' then
    -- A year of history from a journey, then a session of a watch: each one with the zone of its place.
    perform rollback_test.be('1');
    r := public.titan_import_batch_open_v1('strava_csv', '00000000000000a1', 1, 'essai.csv');
    r := public.titan_import_batch_rows_v1((r ->> 'id')::uuid, jsonb_build_array(jsonb_build_object('row', 2, 'id', 'strava-retour', 'sport', 'running', 'startedAt', now() - interval '80 days',
      'minutes', 40, 'km', 8, 'timezone', 'Pacific/Tahiti', 'zoneSource', 'chosen', 'deviceZone', 'Europe/Paris')));
    assert (r -> 'counts' ->> 'added')::int = 1, 'v2-37: the history: ' || r;
    r := public.titan_import_activity_v2('health_connect', 'hc-retour', 'cycling', now() - interval '60 days', 50, 20, '{"timezone": "Indian/Reunion", "zoneSource": "file", "deviceZone": "Europe/Paris"}');
    assert r ->> 'status' = 'imported', 'v2-37: the watch: ' || r;
  elsif p = 'v2-38' then
    -- The two people of the group each note their measure; each shows a figure to the other.
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cairn', true, 100, 'essai') on conflict (key) do update set enabled = true;
    update private.titan_feature_flags set enabled = true where key = 'screens.cordee_commune';
    foreach k in array array['1', '2'] loop
      perform rollback_test.be(k); perform public.titan_cairn_act_v1('choose', jsonb_build_object('sport', 'yoga', 'measure', 'seance') || case k when '1' then '{"exercise": "Ecrit1"}' else '{}'::jsonb end);
    end loop;
    foreach k in array array['1', '2'] loop
      perform rollback_test.be(k); perform public.titan_cairn_act_v1('show', jsonb_build_object('person', rollback_test.who(case k when '1' then '2' else '1' end)));
      v := rollback_test.session('yoga', 'autre', 9, 'min', '{"duration": 9}', now() - interval '1 minute');
      r := public.titan_cairn_note_v1(jsonb_build_object('cairn', public.titan_cairn_v1() #> '{cairn,id}', 'logs', jsonb_build_array(v), 'word', 'notee', 'figure', jsonb_build_object('log', v, 'v', 9)));
    end loop;
    assert (r #>> '{cairn,stones}')::int = 2 and (select count(*) from jsonb_array_elements(r #> '{cairn,people}') m where m ? 'figure') = 1, 'v2-38: two stones, one figure shown: ' || r::text;
    delete from private.titan_feature_flags where key = 'screens.cairn';
    update private.titan_feature_flags set enabled = false where key = 'screens.cordee_commune';
  elsif p = 'v2-39' then
    -- A carnet gives back a strength session with its exercises, and one of this week.
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.carnet', true, 100, 'essai') on conflict (key) do update set enabled = true;
    perform rollback_test.be('1');
    r := public.titan_carnet_open_v1('00000000000000b1', 2, 'carnet.json');
    r := public.titan_carnet_rows_v1((r ->> 'id')::uuid, jsonb_build_array(
      jsonb_build_object('row', 2, 'id', 'titan-retour-1', 'sport', 'muscu_gym', 'startedAt', now() - interval '90 days', 'minutes', 45, 'value', 495, 'unit', 'kg', 'details', jsonb_build_object('structure', rollback_test.structure())),
      jsonb_build_object('row', 3, 'id', 'titan-retour-2', 'sport', 'yoga', 'startedAt', now() - interval '70 hours', 'minutes', 30, 'value', 30, 'unit', 'min')), public.titan_carnet_mark_v1());
    assert (r -> 'counts' ->> 'added')::int = 2, 'v2-39: the carnet: ' || r::text;
    update private.titan_feature_flags set enabled = false where key = 'screens.carnet';
  elsif p = 'v2-42' then
    -- The first outing gets a trace of six kilometres from the private zone of v2-21, then is shared with it, by somebody of 15 or over.
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.traces_amis', true, 100, 'essai') on conflict (key) do update set enabled = true;
    update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || '{"age_band": "15+"}' where id = rollback_test.who('1');
    perform rollback_test.be('1'); select id into strict v from public.training_logs where user_id = rollback_test.who('1') and sport = 'running' and val = 8 order by date limit 1;
    perform public.titan_route_save_v1('retour-trace-0001', 'running', now() - interval '26 hours', 6200, 1860, null,
      jsonb_build_object('v', 1, 't0', 1793600000000, 'segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4590000 + g * 20, 612000 + g * 5, g * 6, 4500) order by g) from generate_series(0, 300) g))));
    perform public.titan_route_link_v1('retour-trace-0001', (select client_event_id::text from public.training_logs where id = v));
    r := public.titan_moment_share_trace_v1('Ecrit1', '8 km', 'running', v);
    assert public.titan_moment_traces_v1(array[(r ->> 'id')::uuid]) <> '{}' and r ->> 'detail' ~ '^[4-5](,\d)? km$', 'v2-42: a trace is shown: ' || r::text;
    -- The route of an outing goes when a zone comes on its way, and the answer says it. The zone goes again: the one of v2-21 is enough.
    insert into private.titan_outings(host_id, sport, area, place, starts_at, minutes, pace, seats, line, distance_m) values (rollback_test.who('1'), 'running', 'Ecrit1', 'Ecrit1', now() + interval '3 days', 60, 'libre', 3, '{"segs": [[[4700000, 612000], [4700000, 640000]]]}', 20000);
    r := public.titan_private_zone_save_v1(null, 'Ecrit1 en route', 47, 6.25, 300);
    assert r -> 'outings' = '1' and (select line is null and distance_m = 20000 from private.titan_outings where area = 'Ecrit1' and place = 'Ecrit1' and distance_m = 20000), 'v2-42: the zone takes the route back: ' || r::text;
    perform public.titan_private_zone_delete_v1((r ->> 'id')::uuid);
    delete from private.titan_feature_flags where key = 'screens.traces_amis';
  elsif p = 'v2-43' then
    -- The first person builds with the credits of the account, on a day they moved.
    insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.village', true, 100, 'essai') on conflict (key) do update set enabled = true;
    perform rollback_test.be('1');
    r := public.titan_village_v1();
    r := public.titan_village_act_v1(rollback_test.who('f'), '{"v": "visite"}');
    perform public.titan_village_seen_v1('{"vues": {"mouettes": "2027-01-04"}}');
    assert r #> '{state,progres,habitants}' ? 'isaure', 'v2-43: the village is open: ' || r::text;
    assert public.titan_village_memory_v1('{"masquer": ["seance rollback"]}') -> 'masques' = '["seance rollback"]', 'v2-43: a memory is hidden';
    assert public.titan_convalescence_v1(true) ->> 'convalescence' is not null, 'v2-43: the village rests';
    delete from private.titan_feature_flags where key = 'screens.village';
  elsif p = 'v2-44' then
    -- From that day: an ad for the first person, then the date is taken away, as the rollback asks.
    update private.village_settings set paid_from = (now() at time zone 'Europe/Paris')::date - 1; -- any day of the week
    assert public.titan_ad_reward_grant_v1(rollback_test.who('1'), 'txn-rollback-44', null, 'essai', 1) in ('granted', 'not_eligible'), 'v2-44: the coins of the day';
    update private.village_settings set paid_from = null;
  elsif p = 'v2-45' then
    -- The first person wears the fox.
    perform rollback_test.be('1');
    r := public.titan_adventure_action('avatar', null, 'rhythm', 'fox', (public.titan_adventure_snapshot() ->> 'revision')::int, null, 'Europe/Paris');
    assert r ->> 'avatar' = 'fox', 'v2-45: the fox is worn: ' || r::text;
  end if;
end $f$;

-- Once the package p is undone: what people wrote is still there, and what they do every day still works.
create function rollback_test.undone(p text) returns void language plpgsql as $f$
declare l record; r jsonb; n integer; t text; u text;
  kept constant jsonb := '{"v2-12": ["titan_shield_erasures"], "v2-15": ["titan_session_templates", "titan_custom_exercises"], "v2-17": ["atlas_state", "atlas_events", "atlas_elan"],
    "v2-21": ["titan_private_zones", "titan_followed_stretches", "titan_zone_key"], "v2-22": ["titan_lab_layouts"],
    "v2-27": ["titan_crew_workers", "titan_crew_invites", "titan_outings", "titan_outing_guests", "titan_session_proposals", "titan_moment_replies", "titan_sport_profiles", "titan_notice_prefs", "atlas_works", "atlas_marks"],
    "v2-28": ["titan_coach_series", "titan_coach_series_items", "titan_coach_replies", "titan_coach_board_seen"],
    "v2-31": ["atlas_state", "atlas_events", "atlas_elan"], "v2-34": ["titan_week_cheers"], "v2-35": ["atlas_state", "atlas_events", "atlas_elan"],
    "v2-38": ["titan_cairns", "titan_cairn_members", "titan_cairn_stones", "titan_cairn_shares"], "v2-39": ["titan_carnet_accounts"],
    "v2-42": ["titan_moment_traces", "titan_place_keys"], "v2-43": ["village_state", "village_events", "village_memory"]}';
begin
  for t in select jsonb_array_elements_text(kept -> p) loop
    execute format('select count(*) from private.%I', t) into n;
    assert n > 0, p || ': ' || t || ' keeps what was written';
    -- Kept, but out of reach: no right for an application, and no function left that speaks of it (the works, the marks and the journeys belong to the Atlas, v2-17).
    assert not has_any_column_privilege('anon', 'private.' || t, 'select, insert, update') and not has_any_column_privilege('authenticated', 'private.' || t, 'select, insert, update'), p || ': ' || t || ' is closed';
    if t not in ('atlas_works', 'atlas_marks') and not (p in ('v2-31', 'v2-35') and t like 'atlas%') then
      select string_agg(f.oid::regprocedure::text, ', ') into u from pg_proc f join pg_namespace s on s.oid = f.pronamespace where s.nspname in ('public', 'private') and f.prosrc ~ ('\m' || t || '\M');
      assert u is null, p || ': ' || t || ' is still read by ' || u;
    end if;
  end loop;
  delete from private.titan_training_rate_state;      -- a real athlete does not correct seventeen times in two minutes
  perform rollback_test.be('1');
  -- Every session of the athlete can still be corrected, whatever the package had added to it.
  for l in select id, revision, sport from public.training_logs where user_id = rollback_test.who('1') and archived_at is null order by date loop
    begin perform public.titan_update_training_session(l.id, l.revision, jsonb_build_object('note', 'corrigée après ' || p));
    exception when others then raise exception '%: the % session can no longer be corrected: %', p, l.sport, sqlerrm; end;
  end loop;
  assert (select count(*) from public.training_logs where user_id = rollback_test.who('1') and details ->> 'note' = 'corrigée après ' || p) >= 3, p || ': the sessions are corrected';
  r := public.export_own_data();
  assert jsonb_array_length(r -> 'trainingLogs') >= 3, p || ': the export answers';
  assert p <> 'v2-27' or (r::text || public.titan_social_overview()::text) !~ 'Ecrit1 ', p || ': nothing kept is answered to an application';
  perform public.titan_social_overview(), public.titan_expedition_board(null), public.titan_season_v1(), public.titan_ranking_v1(), public.titan_cadence_week_status_v1(), public.titan_adventure_snapshot();
  -- The zones already written stay with their sessions, and an import still works without them.
  assert p <> 'v2-37' or (select array_agg(x.details ->> 'timezone' order by x.date) = array['Pacific/Tahiti', 'Indian/Reunion'] from public.training_logs x
    where x.user_id = rollback_test.who('1') and x.details ? 'zoneSource' and not x.details ? 'restored'), 'v2-37: the sessions keep their zone';
  -- What a carnet gave back stays, worth nothing, and its file can still be withdrawn.
  assert p <> 'v2-39' or (select count(*) = 2 and sum(x.xp) = 0 from public.training_logs x where x.user_id = rollback_test.who('1') and x.details ->> 'restored' = 'true')
    and public.titan_import_batches_v1()::text ~ '00000000000000b1', 'v2-39: the sessions of the carnet stay';
  -- The function that saves a zone is the one of before, and the circles are drawn as before.
  if p = 'v2-42' then
    r := public.titan_private_zone_save_v1(null, 'Ecrit1 encore', 47, 6.25, 300);
    assert (select array_agg(k order by k) from jsonb_object_keys(r) k) = array['created', 'id'] and public.titan_private_zone_delete_v1((r ->> 'id')::uuid), 'v2-42: a zone is saved as before: ' || r::text;
    assert private.titan_place_key_v1(rollback_test.who('1')) = (select k.key from private.titan_place_keys k where k.user_id = rollback_test.who('1')), 'v2-42: the same circle';
  end if;
  r := public.titan_coach_portal('snapshot');
  assert jsonb_array_length(r -> 'links') = 1, p || ': the athlete still sees the coach';
  perform private.titan_purge_expired_data_v1(), public.delete_inactive_users();
  -- A session can be recorded, and an account erased with everything it wrote. Then nothing of this is kept: the next rollback starts from the same accounts.
  begin
    -- A real athlete does not write the sessions of every mission within the hour: these were written two days ago. The limit of twelve an hour stays as it is.
    perform set_config('session_replication_role', 'replica', true);
    update public.training_logs set created_at = created_at - interval '2 days' where user_id = rollback_test.who('1');
    perform set_config('session_replication_role', 'origin', true);
    perform rollback_test.session('running', 'cardio', 5, 'km', '{"duration": 30}', now() - interval '30 hours');
    perform public.delete_own_account();      -- as the person does it: without its first line, the relations cannot be erased
    for t in select x from jsonb_each(kept) k, jsonb_array_elements_text(k.value) x where x not in ('titan_shield_erasures', 'titan_zone_key') and to_regclass('private.' || x) is not null loop
      execute format('select count(*) from private.%I x where to_jsonb(x)::text ~ $1', t) into n using rollback_test.who('1') || '|Ecrit1';
      assert n = 0, p || ': the erased account leaves nothing in ' || t;
    end loop;
    -- What a coach writes belongs to the follow-up or to the coach: it goes with the athlete, then with the coach.
    if to_regclass('private.titan_coach_series') is not null then
      assert not exists (select 1 from private.titan_coach_series_items) and not exists (select 1 from private.titan_coach_board_seen), p || ': the erased athlete leaves nothing with the coach';
      perform rollback_test.be('3'); perform public.delete_own_account();
      assert not exists (select 1 from private.titan_coach_series) and not exists (select 1 from private.titan_coach_replies), p || ': the erased coach leaves nothing';
    end if;
    raise exception 'ROLLBACK_TEST_UNDO';
  exception when others then if sqlerrm <> 'ROLLBACK_TEST_UNDO' then raise; end if; end;
end $f$;
