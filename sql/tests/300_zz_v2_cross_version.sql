-- A3 — Recette intégrée V2.0 (consolidated candidate: V1.5 adventure, V1.6 journal/imports/sources, V1.7 GPS, V1.8 cordée/clubs,
-- V1.9 coaching). Cross-chain invariants on the consolidated schema, through the real RPCs, with synthetic accounts only. Full rollback.
-- Named 300_zz_* so tools/db/test-migrations.sh runs it after every other 300_* test.
-- A/C. Data truth across chains: a typed session and the same effort read by Health Connect count once (rows, XP, credits); the athlete
--      splits, rejoins, splits again and archives — XP and credits move only by the normal rules, never twice; an old session and the
--      same effort in a history file (V1.6.4 batch) count once and the history earns nothing; the account export carries each session
--      exactly once with its link, its batch, its revisions.
-- E. An adventure chapter claimed on an effort that was typed then imported is rewarded once; a replayed claim changes nothing.
-- F. A coach linked to the athlete reads what the V1.9.1–V1.9.6 RPCs allow (follow-up, feedback and thread, weekly review, programme,
--    cycle report, group) on a session that was typed then imported; once the athlete revokes, every coach read refuses or returns nothing
--    private, while the athlete keeps her own read-only view.
-- IDOR. An unrelated account calls the V2 RPCs with the athlete's ids (journal changes, match review, history batch, source centre, GPS
--    routes and places, cordée relay/turn/suite, club season/match/agenda, every coach RPC): refused or empty, and nothing of hers moves.
--    The anonymous role executes none of the V2 RPCs.
-- J. Scale: 10 000 sessions over six years and twelve sports, 5 000 staging rows of a history batch; the read paths the clients use
--    (V1.6.6 manifest and keyed pages, insights, analysis views, source centre, batch report, export) answer within 5 s each, coherently.
-- NOT COVERED: the Garmin push as the duplicate source (titan_garmin_ingest_v1 is service-role only, its matching is the same import core;
--   see 300_source_center.sql D); a GPX file as a journal import (no server RPC: V1.7 GPX/routes feed the route library, not the journal);
--   the V1.5.1–V1.5.5 arc actions replayed (branches, guardian, campaign, quests, chronicles: their own 300_adventure_* tests); concurrent
--   double calls (tools/db/test-*-concurrency runners); the PostgREST/network overhead of the timings (SQL time only); a six-year insights
--   report (titan_training_insights accepts 366 days at most and 5 years back, by design — asserted below).
begin;

-- ---------------------------------------------------------------------------------------------------------------------------- fixtures
do $$
declare k text; v uuid;
begin
  foreach k in array array['a','b','c','e','j'] loop
    v := gen_random_uuid();
    insert into auth.users(id, raw_user_meta_data) values (v, '{}');
    update public.profiles set username = 'qa_xv_' || k, created_at = now() - interval '400 days' where id = v;
    perform set_config('titan.xv_' || k, v::text, true);
  end loop;
  update public.profiles set username = 'Coach XV' where id = current_setting('titan.xv_c')::uuid;
  update public.profiles set username = 'Athlète XV' where id = current_setting('titan.xv_a')::uuid;
  -- Following somebody comes with a Coach offer (decision of 27 December 2026).
  insert into private.titan_entitlements(source, external_id, user_id, product_id, is_active, ends_at, last_event_at)
    select 'manual', 'qa-coach-xv', current_setting('titan.xv_c')::uuid, pp.product_id, true, now() + interval '20 days', now() from private.titan_plan_products pp where pp.plan = 'coach';
  foreach k in array array['screens.coach_followup','screens.coach_feedback','screens.coach_review','screens.coach_programs','screens.coach_cycle_report',
                           'screens.coach_groups','screens.gps','screens.cordee','screens.cordee_relay','screens.cordee_reprise','screens.cordee_suite',
                           'screens.club_season','screens.club_match','screens.club_match_versus','screens.club_agenda'] loop
    insert into private.titan_feature_flags(key, enabled, rollout, description) values (k, true, 100, 'QA A3') on conflict (key) do update set enabled = true, rollout = 100;
  end loop;
end $$;

-- What the account holds, read as the table owner: counted rows, all rows, XP on the journal and on the profile, credits.
create function public.zz_xv_ledger(p_user uuid) returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'counted', (select count(*) from public.training_logs where user_id = p_user and archived_at is null),
    'rows', (select count(*) from public.training_logs where user_id = p_user),
    'log_xp', (select coalesce(sum(xp), 0) from public.training_logs where user_id = p_user),
    'xp', p.xp, 'total_xp', p.total_xp, 'credits', p.credits,
    'held_xp', (select coalesce(sum(h.xp), 0) from private.titan_reward_holds h where h.user_id = p_user and h.status = 'held'),
    'held_credits', (select coalesce(sum(h.credits), 0) from private.titan_reward_holds h where h.user_id = p_user and h.status = 'held'))
  from public.profiles p where p.id = p_user
$$;
create function public.zz_xv_as(p_user uuid) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true) $$;
create function public.zz_xv_err(p_sql text) returns text language plpgsql as
  $$ begin execute p_sql; return 'ok'; exception when others then return sqlerrm; end $$;
create function public.zz_xv_val(p_sql text) returns jsonb language plpgsql as
  $$ declare r jsonb; begin execute p_sql into r; return r; exception when others then return jsonb_build_object('error', sqlerrm); end $$;
create function public.zz_xv_lrev(p_link uuid) returns integer language sql security definer set search_path = '' as $$ select revision from public.coach_links where id = p_link $$;
create function public.zz_xv_arev(p_id uuid) returns integer language sql security definer set search_path = '' as $$ select revision from public.coach_assignments where id = p_id $$;
grant execute on function public.zz_xv_ledger(uuid), public.zz_xv_as(uuid), public.zz_xv_err(text), public.zz_xv_val(text), public.zz_xv_lrev(uuid), public.zz_xv_arev(uuid) to authenticated;

set local role authenticated;

-- ---------------------------------------------------------------------------------------------- Parcours A/C: one effort, counted once
do $$
declare
  a uuid := current_setting('titan.xv_a')::uuid;
  t1 timestamptz := date_trunc('minute', now()) - interval '3 hours';
  told timestamptz := date_trunc('minute', now()) - interval '45 days';
  typed record; old record; r jsonb; m jsonb; l0 jsonb; l1 jsonb; l2 jsonb; v_split uuid; bid uuid; ride uuid; row public.training_logs%rowtype;
  ex jsonb; n int;
begin
  perform public.zz_xv_as(a);
  perform public.titan_set_source_consent_v1('health_connect', true);

  -- A recent run typed by the athlete: it earns under the normal rules.
  select * into typed from public.titan_submit_training_session('running','cardio',8,'km',jsonb_build_object('duration',40,'note','Footing du matin'),t1);
  l0 := public.zz_xv_ledger(a);
  assert (l0->>'counted')::int = 1 and (l0->>'log_xp')::int = typed.xp and typed.xp > 0, 'A0: one typed run that earned XP: '||l0::text||' / xp '||typed.xp;

  -- The watch brings the same effort: linked, counted once, no reward.
  r := public.titan_import_activity_v1('health_connect','xv-hc-run','running',t1 + interval '2 minutes',41,8.1);
  assert r->>'status'='linked' and r->>'log_id'=typed.log_id, 'A1: the import joins the typed run: '||r::text;
  l1 := public.zz_xv_ledger(a);
  assert l1 = l0, 'A1: same rows, same XP, same credits after the link: '||l0::text||' → '||l1::text;
  r := public.titan_import_activity_v1('health_connect','xv-hc-run','running',t1 + interval '2 minutes',41,8.1);
  assert r->>'status'='duplicate' and public.zz_xv_ledger(a) = l0, 'A1: a replayed import changes nothing: '||r::text;
  assert (select count(*) from public.training_logs where user_id=a and archived_at is null) = 1, 'A1: the journal the client reads shows one session';

  -- Split (« séparer »): one new session, earned under the normal rules — once.
  m := public.titan_resolve_session_match_v1('health_connect','xv-hc-run','distinct');
  v_split := (m->>'log_id')::uuid;
  assert m->>'status'='imported' and v_split <> typed.log_id::uuid, 'A2: split: '||m::text;
  l1 := public.zz_xv_ledger(a);
  assert (l1->>'counted')::int = 2 and (l1->>'rows')::int = 2 and (l1->>'log_xp')::bigint >= (l0->>'log_xp')::bigint, 'A2: two counted sessions after the split: '||l1::text;
  assert (l1->>'xp')::bigint + (l1->>'held_xp')::bigint - (l0->>'xp')::bigint - (l0->>'held_xp')::bigint = (l1->>'log_xp')::bigint - (l0->>'log_xp')::bigint,
    'A2: profile XP + held XP moved exactly by what the split session earned: '||l0::text||' → '||l1::text;
  -- Rejoin: the split session is archived, no reward moves either way.
  m := public.titan_resolve_session_match_v1('health_connect','xv-hc-run','same');
  l2 := public.zz_xv_ledger(a);
  assert m->>'status'='linked' and (l2->>'counted')::int = 1 and (l2->>'rows')::int = 2, 'A3: rejoined, counted once: '||l2::text;
  assert l2 - 'counted' = l1 - 'counted', 'A3: rejoin grants and removes nothing (journal XP, profile, holds): '||l1::text||' → '||l2::text;
  -- Split again: the same session comes back, no second reward.
  m := public.titan_resolve_session_match_v1('health_connect','xv-hc-run','distinct');
  assert (m->>'log_id')::uuid = v_split, 'A4: the same split session is restored';
  l2 := public.zz_xv_ledger(a);
  assert l2 = l1, 'A4: splitting twice rewards once: '||l1::text||' → '||l2::text;
  -- Archive the split session from the journal (V1.6.3), then restore it: rows move, rewards never.
  select * into row from public.training_logs where id = v_split;
  r := public.titan_update_training_session(row.id, row.revision, '{"archived":true}'::jsonb);
  l2 := public.zz_xv_ledger(a);
  assert (l2->>'counted')::int = 1 and l2 - 'counted' = l1 - 'counted', 'A5: archived: counted once, rewards unchanged: '||l2::text;
  r := public.titan_update_training_session(row.id, row.revision + 1, '{"archived":false}'::jsonb);
  l2 := public.zz_xv_ledger(a);
  assert l2 = l1, 'A5: restored without a second reward: '||l2::text;
  -- Final state of the scenario: the athlete decides they are one effort.
  m := public.titan_resolve_session_match_v1('health_connect','xv-hc-run','same');
  assert (select count(*) from public.training_logs where user_id=a and archived_at is null) = 1, 'A6: one counted session at the end';
  assert (select string_agg(e->>'action', ',') from jsonb_array_elements(m->'events') e) = 'linked,split,rejoined,split,rejoined', 'A6: every decision journaled: '||(m->'events')::text;

  -- C. An old ride typed long ago, then the history file (V1.6.4) brings the same ride and another one: linked once, the other added, no XP.
  select * into old from public.titan_submit_training_session('cycling','cardio',40,'km',jsonb_build_object('duration',95),told);
  l0 := public.zz_xv_ledger(a);
  r := public.titan_import_batch_open_v1('csv_profile','abcdef0123456789',2,'historique.csv');
  bid := (r->>'id')::uuid;
  r := public.titan_import_batch_rows_v1(bid, jsonb_build_array(
    jsonb_build_object('row',2,'id','xv-csv-ride','sport','cycling','startedAt',(told + interval '3 minutes')::text,'minutes',94,'km',40),
    jsonb_build_object('row',3,'id','xv-csv-swim','sport','swimming','startedAt',(told + interval '2 days')::text,'minutes',40,'km',1.5)));
  assert (r->'counts'->>'linked')::int = 1 and (r->'counts'->>'added')::int = 1 and r->>'status' = 'done', 'C1: the file: one linked, one added: '||r::text;
  l1 := public.zz_xv_ledger(a);
  assert (l1->>'counted')::int = (l0->>'counted')::int + 1 and l1->>'log_xp' = l0->>'log_xp' and l1->>'xp' = l0->>'xp' and l1->>'credits' = l0->>'credits',
    'C1: only the swim is new, and the history earns nothing: '||l0::text||' → '||l1::text;
  -- The same file again (lost answer, another device): the same batch, nothing twice.
  r := public.titan_import_batch_open_v1('csv_profile','abcdef0123456789',2,'historique.csv');
  assert (r->>'resumed')::boolean and (r->>'id')::uuid = bid, 'C2: the same file resumes its batch: '||r::text;
  r := public.titan_import_batch_rows_v1(bid, jsonb_build_array(jsonb_build_object('row',2,'id','xv-csv-ride','sport','cycling','startedAt',(told + interval '3 minutes')::text,'minutes',94,'km',40)));
  assert public.zz_xv_ledger(a) = l1, 'C2: a replayed row changes nothing: '||r::text;
  -- The ride the file linked is the typed one; its match list says so.
  assert exists (select 1 from jsonb_array_elements(public.titan_session_matches_v1(old.log_id::uuid)) x where x->>'external_id' = 'xv-csv-ride' and x->>'status' = 'linked'),
    'C3: the file row is a link of the typed ride: '||public.titan_session_matches_v1(old.log_id::uuid)::text;

  -- The account export: each session exactly once, with its link, its batch and its revisions.
  ex := public.export_own_data();
  assert jsonb_array_length(ex->'trainingLogs') = (select count(*) from public.training_logs where user_id = a), 'X1: the export holds every row of the journal';
  assert (select count(*) from jsonb_array_elements(ex->'trainingLogs') l where l->>'id' = typed.log_id) = 1, 'X1: the typed run once';
  assert (select count(*) from jsonb_array_elements(ex->'trainingLogs') l where l->>'id' = v_split::text and l->>'archived_at' is not null) = 1, 'X1: the split session once, archived';
  assert (select count(*) from jsonb_array_elements(ex->'trainingLogs') l where l->>'id' = old.log_id) = 1, 'X1: the old ride once';
  assert (select count(distinct l->>'id') from jsonb_array_elements(ex->'trainingLogs') l) = jsonb_array_length(ex->'trainingLogs'), 'X1: no row twice in the export';
  assert (select count(*) from jsonb_array_elements(ex->'trainingLogs') l where l->>'archived_at' is null) = 3, 'X1: three counted sessions in the export (run, ride, swim)';
  assert (select count(*) from jsonb_array_elements(ex->'importedActivities') i where i->>'external_id' = 'xv-hc-run' and i->>'log_id' = typed.log_id) = 1, 'X2: the watch link once, on the typed run';
  assert (select count(*) from jsonb_array_elements(ex->'importedActivities') i where i->>'external_id' = 'xv-csv-ride' and i->>'log_id' = old.log_id) = 1, 'X2: the file link once, on the typed ride';
  assert (select count(*) from jsonb_array_elements(ex->'importBatches') b where b->>'id' = bid::text) = 1, 'X3: the batch once: '||(ex->'importBatches')::text;
  -- One snapshot per server change of the split session: rejoin, split, journal archive, journal restore, rejoin.
  assert jsonb_array_length(ex->'trainingRevisions') = 5 and (select bool_and(x->>'log_id' = v_split::text) from jsonb_array_elements(ex->'trainingRevisions') x),
    'X4: the five changes of the split session are in the revisions, and only they: '||(select string_agg(x->>'log_id', ',') from jsonb_array_elements(ex->'trainingRevisions') x);
  assert jsonb_array_length(ex->'sourceConsents') = 1, 'X5: the consent';
  perform set_config('titan.xv_typed', typed.log_id, true);
  perform set_config('titan.xv_old', old.log_id, true);
  perform set_config('titan.xv_batch', bid::text, true);
  perform set_config('titan.xv_split', v_split::text, true);
end $$;

-- The hold of the split session comes due after the rejoin: the release job credits nothing for an effort counted once.
reset role;
do $$
declare a uuid := current_setting('titan.xv_a')::uuid; v_split uuid := current_setting('titan.xv_split')::uuid; l0 jsonb; l1 jsonb;
begin
  l0 := public.zz_xv_ledger(a);
  assert exists (select 1 from private.titan_reward_holds where log_id = v_split and status = 'held'), 'A7: fixture: the split session reward is held';
  update private.titan_reward_holds set release_at = now() - interval '1 second' where user_id = a and status = 'held';
  perform private.titan_release_due_reward_holds();
  l1 := public.zz_xv_ledger(a);
  assert (select status from private.titan_reward_holds where log_id = v_split) = 'cancelled', 'A7: the rejoined (archived) split session is not credited';
  assert l1->>'xp' = l0->>'xp' and l1->>'credits' = l0->>'credits' and (l1->>'held_xp')::int = 0, 'A7: profile unchanged by the release: '||l0::text||' → '||l1::text;
end $$;
set local role authenticated;

-- ---------------------------------------------------------------------------------------------- Parcours E: an adventure reward, once
do $$
declare
  e uuid := current_setting('titan.xv_e')::uuid; s jsonb; r jsonb; typed record; before jsonb; rev int; err text;
  -- The effort is one hour old and an adventure counts from the day it starts: just after midnight in Paris that hour belongs to the day before,
  -- so the adventure and its session (R4: a day is read on the clock of the session) then follow a clock where it is still the evening.
  -- The server rule itself is not touched.
  tz text := case when extract(hour from now() at time zone 'Europe/Paris') < 2 then 'America/New_York' else 'Europe/Paris' end;
begin
  perform public.zz_xv_as(e);
  perform public.titan_set_source_consent_v1('health_connect', true);
  s := public.titan_adventure_action('start','aube','rhythm',null,0,null,tz);
  rev := (s->>'revision')::int;
  -- The effort is typed, then the watch brings it: one session, one day of evidence.
  select * into typed from public.titan_submit_training_session('running','cardio',5,'km',jsonb_build_object('duration',30,'timezone',tz),date_trunc('minute', now()) - interval '1 hour');
  r := public.titan_import_activity_v1('health_connect','xv-e-run','running',date_trunc('minute', now()) - interval '58 minutes',30,5);
  assert r->>'status' = 'linked', 'E1: linked: '||r::text;
  assert (public.titan_adventure_evidence('aube')->>'days')::int = 1, 'E1: one day of evidence for one effort: '||public.titan_adventure_evidence('aube')::text;
  before := public.zz_xv_ledger(e);
  s := public.titan_adventure_action('claim','aube','rhythm',null,rev,1,tz);
  assert jsonb_array_length(s->'rewards') = 1, 'E2: one reward: '||s::text;
  assert public.zz_xv_ledger(e) = before, 'E2: the chapter mints no XP and no credit';
  -- Replays: the same request (stale revision), then the current revision for the same chapter.
  err := public.zz_xv_err(format('select public.titan_adventure_action(%L,%L,%L,null,%s,1,%L)', 'claim','aube','rhythm', rev, tz));
  assert err = 'ADVENTURE_CONFLICT', 'E3: a replayed claim is refused: '||err;
  err := public.zz_xv_err(format('select public.titan_adventure_action(%L,%L,%L,null,%s,1,%L)', 'claim','aube','rhythm', (s->>'revision')::int, tz));
  assert err = 'ADVENTURE_CONFLICT', 'E3: a claim of the same chapter with the fresh revision is refused: '||err;
  assert (select count(*) from public.adventure_rewards where user_id = e) = 1, 'E3: still one reward';
  assert public.zz_xv_ledger(e) = before, 'E3: no XP and no credit moved by the replays';
  assert (public.titan_adventure_evidence('aube')->>'days')::int = 0, 'E4: the consumed effort cannot advance the next chapter';
end $$;

-- ------------------------------------------------------------------- Parcours F (part 1): the coach reads what the link allows
do $$
declare
  a uuid := current_setting('titan.xv_a')::uuid; c uuid := current_setting('titan.xv_c')::uuid; typed uuid := current_setting('titan.xv_typed')::uuid;
  wk date := date_trunc('week', (now() at time zone 'Europe/Paris')::date)::date; run_day date;
  inv jsonb; la uuid; asg jsonb; r jsonb; fb uuid; draft uuid; prog uuid; plan uuid; rep uuid; grp uuid; ses jsonb;
begin
  perform public.zz_xv_as(c); inv := public.titan_coach_portal('invite');
  perform public.zz_xv_as(a);
  select (date at time zone 'Europe/Paris')::date into run_day from public.training_logs where id = typed;  -- read as A (own row)
  la := (public.titan_coach_portal('accept', jsonb_build_object('token', inv->>'token', 'since_date', current_date - 60, 'consent', true, 'share_details', true))->>'id')::uuid;

  -- The portal's session list: the run typed then imported is one row; the split session archived by the rejoin is not there.
  perform public.zz_xv_as(c);
  ses := public.titan_coach_portal('sessions', jsonb_build_object('link_id', la, 'from_date', current_date - 60, 'to_date', current_date));
  assert (ses->>'total')::int = 3 and (select count(*) from jsonb_array_elements(ses->'rows') x where x->>'id' = typed::text) = 1
     and not exists (select 1 from jsonb_array_elements(ses->'rows') x where x->>'id' = current_setting('titan.xv_split')),
     'F1: the coach sees the run, the ride and the swim, each once: '||ses::text;

  -- V1.9.1: a proposal on the run's day, accepted and linked by the athlete to the session the watch joined.
  asg := public.titan_coach_portal('assign', jsonb_build_object('link_id', la, 'title', 'Footing 40 min', 'sport', 'running', 'planned_date', run_day, 'instructions', 'Aisance'));
  perform public.zz_xv_as(a);
  perform public.titan_coach_portal('assignment_status', jsonb_build_object('id', asg->>'id', 'revision', 1, 'status', 'accepted'));
  r := public.titan_coach_followup_v1('link', jsonb_build_object('id', asg->>'id', 'revision', public.zz_xv_arev((asg->>'id')::uuid), 'session_id', typed));
  assert (r->>'ok')::boolean and r->'row'->>'state' = 'linked', 'F2: the athlete links her session: '||r::text;
  perform public.zz_xv_as(c);
  r := public.titan_coach_followup_v1('detail', jsonb_build_object('id', asg->>'id'));
  assert r->>'state' = 'linked' and (r->'linked'->>'val')::numeric = 8, 'F2: the coach reads the linked activity: '||r::text;
  assert jsonb_array_length(public.titan_coach_followup_v1('list', jsonb_build_object('link_id', la))->'rows') = 1, 'F2: and lists the proposal';

  -- V1.9.2: feedback on the session read, and the thread.
  r := public.titan_coach_feedback_v1('compose', jsonb_build_object('id', asg->>'id'));
  assert (r->>'linked')::boolean and r->>'session_key' is not null, 'F3: the composer reads the session: '||r::text;
  r := public.titan_coach_feedback_v1('give', jsonb_build_object('id', asg->>'id', 'session_key', r->>'session_key', 'observation', 'Belle régularité'));
  fb := coalesce(r->>'id', r->'feedback'->>'id')::uuid;
  assert fb is not null, 'F3: feedback given: '||r::text;
  assert public.titan_coach_feedback_v1('detail', jsonb_build_object('id', fb))->>'observation' = 'Belle régularité', 'F3: the coach reads the feedback';
  assert public.titan_coach_messages_v1(la, null)::text like '%Belle régularité%', 'F3: and the thread: '||public.titan_coach_messages_v1(la, null)::text;

  -- V1.9.3: the weekly review card and a draft.
  r := public.titan_coach_review_v1('week', jsonb_build_object('link_id', la, 'filter', 'all'));
  assert jsonb_array_length(r->'cards') = 1, 'F4: one card in the weekly review: '||r::text;
  r := public.titan_coach_review_v1('prepare', jsonb_build_object('link_id', la, 'title', 'Sortie longue', 'sport', 'running', 'planned_date', current_date + 2));
  draft := (r->'draft'->>'id')::uuid;
  assert draft is not null, 'F4: a draft: '||r::text;

  -- V1.9.4: a one-week programme adapted for the athlete and sent.
  r := public.titan_coach_program_v1('save_program', jsonb_build_object('title', 'Semaine A3', 'weeks', 1,
         'sessions', jsonb_build_array(jsonb_build_object('key', 'w1-tue', 'week', 1, 'day', 2, 'title', 'Fractionné', 'sport', 'running', 'instructions', '6 × 400 m'))));
  prog := (r->>'id')::uuid;
  r := public.titan_coach_program_v1('adapt', jsonb_build_object('link_id', la, 'program_id', prog, 'start_date', wk + 7));
  plan := (r->'plan'->>'id')::uuid;
  r := public.titan_coach_program_v1('send', jsonb_build_object('id', plan, 'revision', (r->'plan'->>'revision')::int));
  assert r#>>'{plan,state}' = 'sent', 'F5: the programme is sent: '||r::text;
  assert public.titan_coach_program_v1('plan', jsonb_build_object('id', plan))->>'id' = plan::text, 'F5: the coach reads the programme';
  assert jsonb_array_length(public.titan_coach_program_v1('link', jsonb_build_object('link_id', la))->'plans') = 1, 'F5: and the link''s programmes';

  -- V1.9.5: the cycle report of that programme.
  r := public.titan_coach_cycle_v1('start', jsonb_build_object('plan_id', plan));
  rep := (r->'report'->>'id')::uuid;
  assert rep is not null and public.titan_coach_cycle_v1('report', jsonb_build_object('id', rep))->>'id' = rep::text, 'F6: the coach opens and reads the report: '||r::text;
  assert jsonb_array_length(public.titan_coach_cycle_v1('link', jsonb_build_object('link_id', la))->'reports') = 1, 'F6: and the link''s reports';

  -- V1.9.6: a group holding the athlete.
  grp := (public.titan_coach_group_v1('create_group', jsonb_build_object('title', 'Groupe A3', 'link_ids', jsonb_build_array(la)))->>'id')::uuid;
  r := public.titan_coach_group_v1('review', jsonb_build_object('id', grp));
  assert r->'members'->0->>'name' = 'Athlète XV' and r->'members'->0->>'link_state' = 'active' and r->'members'->0 ? 'review', 'F7: the group names the athlete and her review: '||r::text;

  perform set_config('titan.xv_la', la::text, true); perform set_config('titan.xv_asg', asg->>'id', true); perform set_config('titan.xv_fb', fb::text, true);
  perform set_config('titan.xv_draft', draft::text, true); perform set_config('titan.xv_plan', plan::text, true); perform set_config('titan.xv_rep', rep::text, true);
  perform set_config('titan.xv_grp', grp::text, true); perform set_config('titan.xv_prog', prog::text, true);
end $$;

-- ------------------------------------------------------------------- IDOR: an unrelated account with the athlete's identifiers
do $$
declare
  a uuid := current_setting('titan.xv_a')::uuid; b uuid := current_setting('titan.xv_b')::uuid;
  typed uuid := current_setting('titan.xv_typed')::uuid; bid uuid := current_setting('titan.xv_batch')::uuid;
  la uuid := current_setting('titan.xv_la')::uuid; asg uuid := current_setting('titan.xv_asg')::uuid; fb uuid := current_setting('titan.xv_fb')::uuid;
  draft uuid := current_setting('titan.xv_draft')::uuid; plan uuid := current_setting('titan.xv_plan')::uuid; rep uuid := current_setting('titan.xv_rep')::uuid;
  grp uuid := current_setting('titan.xv_grp')::uuid; prog uuid := current_setting('titan.xv_prog')::uuid;
  run uuid := gen_random_uuid(); rid uuid; pid uuid; cid uuid; club uuid; code text; ecode text; ev uuid; season jsonb; r jsonb; ledger jsonb; sql text; err text;
begin
  -- The athlete's own objects in the other chains: a source run, a route and a place, a cordée, a club with a season and an event.
  perform public.zz_xv_as(a);
  r := public.titan_source_run_v1('health_connect', jsonb_build_object('id', run, 'started_at', now() - interval '5 minutes', 'kind', 'read', 'outcome', 'running',
         'window_from', now() - interval '7 days', 'window_to', now()));
  rid := (public.titan_route_save_v2('xv-route-0001', 'running', now() - interval '2 hours', 8000, 2400, 40,
           jsonb_build_object('v', 1, 't0', 1793600000000, 'segs', jsonb_build_array((select jsonb_agg(jsonb_build_array(4885000 + i * 4, 235000, i * 2, 1000 + i)) from generate_series(0, 9) i))),
           'Boucle du matin', 'imported', null)->>'id')::uuid;
  pid := (public.titan_place_save_v1('xv-place-01', 'Fontaine', 'food', 45.1, 5.7, '')->>'id')::uuid;
  cid := (public.titan_cordee_create_v1('aube', 'reguliere', 14, array[]::uuid[])->>'id')::uuid;
  club := public.titan_club_create_v1('Club A3 privé', null, false);
  code := (select x->>'code' from jsonb_array_elements(public.titan_club_my_v1()) x where x->>'id' = club::text);
  season := public.titan_club_season_act_v1(club, 'create', 'Saison A3', 'reguliere', 4, (now() at time zone 'Europe/Paris')::date, null);
  r := public.titan_club_agenda_act_v1(club, 'create', null, null, null, null, null, null,
         jsonb_build_object('title', 'Sortie du mardi', 'area', 'Parc A3', 'place', 'Portail nord', 'durationMin', 60, 'capacity', 4, 'recurrence', 'once',
           'occurrences', 1, 'startsAt', date_trunc('minute', now()) + interval '2 days'));
  ev := (r->'upcoming'->0->>'id')::uuid; ecode := r->'upcoming'->0->>'code';
  assert ev is not null, 'fixture: an event in A''s club: '||r::text;
  ledger := public.zz_xv_ledger(a);
  perform set_config('titan.xv_route', rid::text, true); perform set_config('titan.xv_place', pid::text, true);
  perform set_config('titan.xv_cordee', cid::text, true); perform set_config('titan.xv_club', club::text, true); perform set_config('titan.xv_run', run::text, true);

  perform public.zz_xv_as(b);
  -- V1.6.2 / V1.6.3 / V1.6.6: the journal.
  assert public.titan_session_changes_v1(typed) = '[]'::jsonb, 'I1: B reads no change of A''s session';
  assert public.titan_session_matches_v1(typed) = '[]'::jsonb, 'I1: B reads no link of A''s session';
  assert not exists (select 1 from jsonb_array_elements(public.titan_session_matches_v1()) x where x->>'external_id' like 'xv-%'), 'I1: B lists none of A''s links';
  assert public.zz_xv_err(format('select public.titan_update_training_session(%L, 1, %L)', typed, '{"archived":true}')) = 'SESSION_NOT_FOUND', 'I1: B cannot archive A''s session';
  assert public.zz_xv_err(format('select public.titan_update_training_session(%L, 1, %L)', typed, '{"elevation":100}')) = 'SESSION_NOT_FOUND', 'I1: nor correct it';
  assert public.zz_xv_err(format('select public.titan_resolve_session_match_v1(%L, %L, %L)', 'health_connect', 'xv-hc-run', 'distinct')) = 'MATCH_UNKNOWN', 'I1: nor decide on A''s link';
  assert (select count(*) from public.training_logs where user_id = a) = 0, 'I1: B reads no manifest line of A';
  -- V1.6.4: A's history batch.
  assert public.zz_xv_err(format('select public.titan_import_batch_v1(%L)', bid)) = 'IMPORT_BATCH_UNKNOWN', 'I2: B cannot read A''s batch report';
  assert public.zz_xv_err(format('select public.titan_import_batch_rows_v1(%L, %L)', bid,
           jsonb_build_array(jsonb_build_object('row', 2, 'id', 'xv-csv-evil', 'sport', 'running', 'startedAt', (now() - interval '60 days')::text, 'minutes', 30, 'km', 5)))) = 'IMPORT_BATCH_UNKNOWN', 'I2: nor write into it';
  assert public.zz_xv_err(format('select public.titan_import_batch_withdraw_v1(%L, false)', bid)) = 'IMPORT_BATCH_UNKNOWN', 'I2: nor preview its withdrawal';
  assert public.zz_xv_err(format('select public.titan_import_batch_withdraw_v1(%L, true)', bid)) = 'IMPORT_BATCH_UNKNOWN', 'I2: nor withdraw it';
  assert jsonb_array_length(public.titan_import_batches_v1()) = 0, 'I2: B lists no batch';
  r := public.titan_import_batch_open_v1('csv_profile', 'abcdef0123456789', 2, 'historique.csv');
  assert not (r->>'resumed')::boolean and (r->>'id')::uuid <> bid, 'I2: the same file hash opens B''s own batch, never A''s: '||r::text;
  -- V1.6.5: the source centre.
  r := public.titan_source_center_v1();
  assert jsonb_array_length(r->'sources') = 0 and position(a::text in r::text) = 0 and position(bid::text in r::text) = 0, 'I3: B''s centre holds nothing of A: '||r::text;
  perform public.titan_set_source_consent_v1('health_connect', true);
  assert public.zz_xv_err(format('select public.titan_source_run_v1(%L, %L)', 'health_connect',
           jsonb_build_object('id', run, 'kind', 'read', 'outcome', 'failed', 'error_code', 'NETWORK'))) = 'SOURCE_RUN_INVALID', 'I3: B cannot close A''s run';
  -- V1.7: GPS routes and places.
  assert public.zz_xv_err(format('select public.titan_route_get_v2(%L)', rid)) = 'ROUTE_NOT_FOUND', 'I4: B cannot read A''s route';
  assert not public.titan_route_rename_v1(rid, 'Volé') and not public.titan_route_delete_v1(rid) and not public.titan_place_delete_v1(pid), 'I4: nor rename or delete A''s route and place';
  assert jsonb_array_length(public.titan_routes_v2()) = 0 and jsonb_array_length(public.titan_places_v1()) = 0, 'I4: B lists nothing of A';
  -- V1.8.1–V1.8.3: the cordée.
  assert not exists (select 1 from jsonb_array_elements(public.titan_cordees_v1()->'cordees') x where x->>'id' = cid::text), 'I5: B does not see A''s cordée';
  assert public.zz_xv_err(format('select public.titan_cordee_relay_v1(%L, %L)', cid, 'transmit')) = 'CHALLENGE_NOT_FOUND', 'I5: B cannot open its relay';
  assert public.zz_xv_err(format('select public.titan_cordee_relay_v1(%L, %L)', cid, 'confirm')) = 'CHALLENGE_NOT_FOUND', 'I5: nor confirm it';
  assert public.zz_xv_err(format('select public.titan_cordee_relay_turn_v1(%L, %L)', cid, 'take')) = 'CHALLENGE_NOT_FOUND', 'I5: nor take a turn';
  assert public.zz_xv_err(format('select public.titan_cordee_relay_turn_v1(%L, %L, %L)', cid, 'handover', b)) = 'CHALLENGE_NOT_FOUND', 'I5: nor hand it over';
  assert public.zz_xv_err(format('select public.titan_cordee_suite_v1(%L, %L, null, %L, %L, 14)', cid, 'propose', 'forge', 'reguliere')) = 'CHALLENGE_NOT_FOUND', 'I5: nor propose its sequel';
  -- V1.8.4–V1.8.6: the club.
  assert public.zz_xv_err(format('select public.titan_club_season_v1(%L)', club)) = 'CLUB_NOT_FOUND', 'I6: B reads no season of A''s club';
  assert public.zz_xv_err(format('select public.titan_club_season_act_v1(%L, %L, null, null, null, null, null)', club, 'join')) = 'CLUB_NOT_FOUND', 'I6: nor joins it';
  assert public.zz_xv_err(format('select public.titan_club_season_act_v1(%L, %L, null, null, null, null, null)', club, 'stop')) = 'CLUB_NOT_FOUND', 'I6: nor stops it';
  assert public.zz_xv_err(format('select public.titan_club_match_v1(%L)', club)) = 'CLUB_NOT_FOUND', 'I6: B reads no match';
  assert public.zz_xv_err(format('select public.titan_club_match_preview_v1(%L, %L)', club, code)) = 'CLUB_NOT_FOUND', 'I6: nor previews one with the club''s code';
  assert public.zz_xv_err(format('select public.titan_club_match_act_v1(%L, %L, null, null, null, null, null, null, null)', club, 'join')) = 'CLUB_NOT_FOUND', 'I6: nor joins one';
  assert public.zz_xv_err(format('select public.titan_club_agenda_v1(%L)', club)) = 'CLUB_NOT_FOUND', 'I6: B reads no agenda';
  assert public.zz_xv_err(format('select public.titan_club_agenda_act_v1(%L, %L, %L, null, %L, null, null, null, null)', club, 'answer', ev, 'yes')) = 'CLUB_NOT_FOUND', 'I6: nor answers an event';
  assert public.zz_xv_err(format('select public.titan_club_agenda_act_v1(%L, %L, null, null, null, null, null, null, %L)', club, 'create',
           jsonb_build_object('title', 'Intrusion', 'area', 'Ailleurs', 'durationMin', 60, 'capacity', 4, 'recurrence', 'once', 'occurrences', 1,
             'startsAt', date_trunc('minute', now()) + interval '3 days'))) = 'CLUB_NOT_FOUND', 'I6: nor creates one';
  assert public.titan_club_agenda_invite_v1(ecode) = '{"status": "unavailable"}'::jsonb, 'I6: the event''s own link opens nothing to a non-member';
  assert public.titan_club_agenda_invite_v1(code) = '{"status": "unavailable"}'::jsonb, 'I6: nor does the club code';
  -- V1.9.1–V1.9.6: every coach RPC, with the link, proposal, feedback, draft, programme, report and group of A and C.
  foreach sql in array array[
    format('select public.titan_coach_followup_v1(%L, %L)', 'detail', jsonb_build_object('id', asg)),
    format('select public.titan_coach_followup_v1(%L, %L)', 'list', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_followup_v1(%L, %L)', 'link', jsonb_build_object('id', asg, 'revision', 3, 'session_id', typed)),
    format('select public.titan_coach_feedback_v1(%L, %L)', 'detail', jsonb_build_object('id', fb)),
    format('select public.titan_coach_feedback_v1(%L, %L)', 'list', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_feedback_v1(%L, %L)', 'compose', jsonb_build_object('id', asg)),
    format('select public.titan_coach_messages_v1(%L, null)', la),
    format('select public.titan_coach_review_v1(%L, %L)', 'prepare', jsonb_build_object('link_id', la, 'title', 'x', 'sport', 'running')),
    format('select public.titan_coach_review_v1(%L, %L)', 'send', jsonb_build_object('id', draft, 'revision', 1)),
    format('select public.titan_coach_program_v1(%L, %L)', 'plan', jsonb_build_object('id', plan)),
    format('select public.titan_coach_program_v1(%L, %L)', 'link', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_program_v1(%L, %L)', 'program', jsonb_build_object('id', prog)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'report', jsonb_build_object('id', rep)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'link', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'export', jsonb_build_object('id', rep)),
    format('select public.titan_coach_group_v1(%L, %L)', 'group', jsonb_build_object('id', grp)),
    format('select public.titan_coach_group_v1(%L, %L)', 'review', jsonb_build_object('id', grp)),
    format('select public.titan_coach_portal(%L, %L)', 'sessions', jsonb_build_object('link_id', la, 'to_date', current_date)),
    format('select public.titan_coach_portal(%L, %L)', 'assignments', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_portal(%L, %L)', 'revoke', jsonb_build_object('link_id', la, 'revision', public.zz_xv_lrev(la))),
    format('select public.titan_coach_checkins_v1(%L)', la)
  ] loop
    err := public.zz_xv_err(sql);
    -- SHARING_UNAVAILABLE: not a party to the link; COACH_ONLY: B coaches nobody (groups); PROGRAM_UNAVAILABLE: a template is its coach's.
    assert err in ('SHARING_UNAVAILABLE', 'COACH_ONLY', 'PROGRAM_UNAVAILABLE'), 'I7: B reaches A''s coaching through '||sql||' → '||coalesce(public.zz_xv_val(sql)::text, err);
  end loop;
  assert jsonb_array_length(public.titan_coach_review_v1('week', jsonb_build_object('link_id', la, 'filter', 'all'))->'cards') = 0, 'I7: B''s weekly review holds no card of A';

  -- Nothing of A moved.
  perform public.zz_xv_as(a);
  assert public.zz_xv_ledger(a) = ledger, 'I8: A''s journal and economy unchanged by B''s attempts';
  assert public.titan_route_get_v2(rid)->>'name' = 'Boucle du matin' and jsonb_array_length(public.titan_places_v1()) = 1, 'I8: A''s route and place are intact';
  assert (public.titan_import_batch_v1(bid)->>'done_rows')::int = 2, 'I8: A''s batch is intact';
  assert public.titan_coach_portal('snapshot')->'links' @> jsonb_build_array(jsonb_build_object('id', la, 'revision', 1)), 'I8: the link is still active, at its first revision';
end $$;

-- ------------------------------------------------------------------- Parcours F (part 2): the athlete revokes
do $$
declare
  a uuid := current_setting('titan.xv_a')::uuid; c uuid := current_setting('titan.xv_c')::uuid; typed uuid := current_setting('titan.xv_typed')::uuid;
  la uuid := current_setting('titan.xv_la')::uuid; asg uuid := current_setting('titan.xv_asg')::uuid; fb uuid := current_setting('titan.xv_fb')::uuid;
  draft uuid := current_setting('titan.xv_draft')::uuid; plan uuid := current_setting('titan.xv_plan')::uuid; rep uuid := current_setting('titan.xv_rep')::uuid;
  grp uuid := current_setting('titan.xv_grp')::uuid; r jsonb; sql text; err text; ex jsonb;
begin
  perform public.zz_xv_as(a);
  perform public.titan_coach_portal('revoke', jsonb_build_object('link_id', la, 'revision', public.zz_xv_lrev(la)));

  perform public.zz_xv_as(c);
  foreach sql in array array[
    format('select public.titan_coach_followup_v1(%L, %L)', 'detail', jsonb_build_object('id', asg)),
    format('select public.titan_coach_followup_v1(%L, %L)', 'list', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_feedback_v1(%L, %L)', 'detail', jsonb_build_object('id', fb)),
    format('select public.titan_coach_feedback_v1(%L, %L)', 'list', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_feedback_v1(%L, %L)', 'compose', jsonb_build_object('id', asg)),
    format('select public.titan_coach_messages_v1(%L, null)', la),
    format('select public.titan_coach_review_v1(%L, %L)', 'prepare', jsonb_build_object('link_id', la, 'title', 'x', 'sport', 'running')),
    format('select public.titan_coach_review_v1(%L, %L)', 'send', jsonb_build_object('id', draft, 'revision', 1)),
    format('select public.titan_coach_program_v1(%L, %L)', 'plan', jsonb_build_object('id', plan)),
    format('select public.titan_coach_program_v1(%L, %L)', 'link', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'report', jsonb_build_object('id', rep)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'report', jsonb_build_object('plan_id', plan)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'link', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'export', jsonb_build_object('id', rep)),
    format('select public.titan_coach_portal(%L, %L)', 'sessions', jsonb_build_object('link_id', la, 'from_date', current_date - 60, 'to_date', current_date)),
    format('select public.titan_coach_portal(%L, %L)', 'assignments', jsonb_build_object('link_id', la))
  ] loop
    err := public.zz_xv_err(sql);
    assert err = 'SHARING_UNAVAILABLE', 'F8: after the revocation the coach reads nothing through '||sql||' → '||coalesce(public.zz_xv_val(sql)::text, err);
  end loop;
  assert public.zz_xv_err(format('select public.titan_coach_checkins_v1(%L)', la)) = 'SHARING_UNAVAILABLE', 'F8: nor her check-ins';
  r := public.titan_coach_followup_v1('queue');
  assert not exists (select 1 from jsonb_array_elements(r->'rows') e where e->>'link_id' = la::text), 'F8: the follow-up queue forgets the link: '||r::text;
  r := public.titan_coach_review_v1('week', jsonb_build_object('link_id', la, 'filter', 'all'));
  assert jsonb_array_length(r->'cards') = 0, 'F8: no card in the weekly review: '||r::text;
  r := public.titan_coach_group_v1('review', jsonb_build_object('id', grp));
  assert not (r->'members'->0 ? 'name') and not (r->'members'->0 ? 'review') and r->'members'->0->>'link_state' = 'revoked'
     and position('Athlète XV' in r::text) = 0 and position(typed::text in r::text) = 0, 'F8: the group keeps an unnamed « suivi arrêté », nothing private: '||r::text;
  r := public.titan_coach_group_v1('groups');
  assert not exists (select 1 from jsonb_array_elements(r->'links') x where x->>'link_id' = la::text), 'F8: the link is no longer offered to the groups';
  r := public.titan_coach_portal('snapshot');
  assert position(la::text in r::text) = 0 and position('Athlète XV' in r::text) = 0, 'F8: the portal snapshot no longer carries the link: '||r::text;

  -- A3 defect, fixed by 20261130106100_v2_coach_export_privacy (package release-v2-09): the coach's own account export used to hand the
  -- coach, after the revocation and whatever the sharing scope, the athlete's journal id (session_id) and the day the session was done
  -- (history « linked » entries), which titan_coach_followup_v1 withholds (« no journal id for the coach », « revoked: nothing »).
  ex := public.export_own_data();
  assert position(typed::text in (ex->'coachAssignments')::text) = 0, 'F8: the coach export no longer carries the athlete journal id: '||(ex->'coachAssignments')::text;
  assert not exists (select 1 from jsonb_array_elements(ex->'coachAssignments') x, jsonb_array_elements(x->'history') h where x->>'id' = asg::text and h ? 'day'),
    'F8: nor the day the session was done: '||(ex->'coachAssignments')::text;
  assert exists (select 1 from jsonb_array_elements(ex->'coachAssignments') x where x->>'id' = asg::text and x->>'role' = 'coach' and x ? 'title'),
    'F8: the coach keeps the proposal they wrote';
  assert position(a::text in ex::text) = 0 and position('Athlète XV' in ex::text) = 0, 'F8: the coach export names no athlete';

  -- The athlete keeps her own read-only view and her session.
  perform public.zz_xv_as(a);
  r := (select e from jsonb_array_elements(public.titan_coach_followup_v1('athlete')->'rows') e where e->>'id' = asg::text);
  assert r->>'link_state' = 'revoked' and not (r->>'can_act')::boolean and r->'linked'->>'session_id' = typed::text, 'F9: the athlete keeps her proposal and her session: '||r::text;
  assert (select count(*) from public.training_logs where id = typed and archived_at is null) = 1, 'F9: her journal is untouched';
end $$;

-- The athlete's export after every chain: each object of hers once, nothing of the others.
do $$
declare a uuid := current_setting('titan.xv_a')::uuid; ex jsonb; k text;
begin
  perform public.zz_xv_as(a);
  ex := public.export_own_data();
  assert (select count(distinct l->>'id') from jsonb_array_elements(ex->'trainingLogs') l) = jsonb_array_length(ex->'trainingLogs')
     and (select count(*) from jsonb_array_elements(ex->'trainingLogs') l where l->>'id' = current_setting('titan.xv_typed')) = 1, 'X6: still each session once';
  assert jsonb_array_length(ex->'sourceRuns') = 1 and ex->'sourceRuns'->0->>'outcome' = 'running' and ex->'sourceRuns'->0->>'error_code' is null,
    'X6: her source run (V2.0 consolidation), still open: B''s attempt to close it left no trace: '||(ex->'sourceRuns')::text;
  assert jsonb_array_length(ex->'routes') = 1 and ex->'routes'->0->>'name' = 'Boucle du matin' and jsonb_array_length(ex->'places') = 1
     and ex->'places'->0->>'client_place_id' = 'xv-place-01', 'X6: her route and her place, untouched by B';
  assert (select count(*) from jsonb_array_elements(ex->'coachAssignments') r where r->>'id' = current_setting('titan.xv_asg')) = 1, 'X6: the coach proposal she received';
  foreach k in array array['qa_xv_b', current_setting('titan.xv_b'), current_setting('titan.xv_e'), current_setting('titan.xv_j')] loop
    assert position(k in ex::text) = 0, 'X6: nothing of another account in the export: '||k;
  end loop;
end $$;

-- ---------------------------------------------------------------- Parcours J: 10 000 sessions over six years, 5 000 staging rows
reset role;
do $$
declare j uuid := current_setting('titan.xv_j')::uuid; n int; bid uuid;
begin
  assert (select count(*) from public.sports where id in ('running','cycling','swimming','trail','walking','hiking','yoga','muscu_gym','climbing','football','tennis','rowing')) = 12,
    'J0: twelve sports of the catalogue';
  set local session_replication_role = replica;
  -- One row every ~5 h 15 over six years, twelve sports, each in its unit and with a plausible value; the oldest half came from a history file.
  insert into public.training_logs(user_id, sport, category, val, unit, xp, date, details, created_at, client_event_id)
  select j, s.id, s.category,
         case s.unit when 'km' then 5 + (i % 20) when 'm' then 1000 + (i % 20) * 100 when 'kg' then 2000 + (i % 30) * 50 else 30 + (i % 60) end,
         s.unit, case when i > 5000 then 0 else 10 + (i % 40) end, d, jsonb_build_object('duration', 30 + (i % 60)) || case when i > 5000 then '{"historical":true}'::jsonb else '{}'::jsonb end,
         case when i > 5000 then now() - interval '30 days' else d end, gen_random_uuid()
    from generate_series(1, 10000) i
    cross join lateral (select now() - make_interval(secs => i * (6 * 365.25 * 86400 / 10000.0)) as d) x
    join (select id, category, unit, row_number() over (order by id) - 1 as k from public.sports
           where id in ('running','cycling','swimming','trail','walking','hiking','yoga','muscu_gym','climbing','football','tennis','rowing')) s on s.k = i % 12;
  -- The history batch that brought the 5 000 oldest sessions: its staging rows and its links, as titan_import_batch_rows_v1 leaves them.
  insert into private.titan_import_batches(user_id, format, file_hash, file_name, total_rows, status, finished_at)
    values (j, 'titan_csv', '00112233aabbccdd', 'export-6-ans.csv', 5000, 'done', now() - interval '30 days') returning id into bid;
  insert into private.titan_import_batch_rows(batch_id, row_no, outcome, external_id, log_id, log_revision, at)
  select bid, 1 + row_number() over (order by l.date, l.id), 'added', 'xv-j-' || row_number() over (order by l.date, l.id), l.id, 1, now() - interval '30 days'
    from public.training_logs l where l.user_id = j and l.details ? 'historical';
  insert into private.titan_imported_activities(user_id, source, external_id, log_id, status, sport, started_at, duration_minutes, batch_id, batch_row, imported_at)
  select j, 'archive', r.external_id, r.log_id, 'imported', l.sport, l.date, (l.details->>'duration')::numeric, bid, r.row_no, r.at
    from private.titan_import_batch_rows r join public.training_logs l on l.id = r.log_id where r.batch_id = bid;
  -- Insights are a Titan+ screen: the long-history athlete subscribes.
  update public.profiles set is_elite = true, elite_ends_at = now() + interval '30 days', elite_refunded_at = null where id = j;
  set local session_replication_role = origin;
  select count(*) into n from public.training_logs where user_id = j;
  assert n = 10000, 'J0: 10 000 sessions, found '||n;
  assert (select count(*) from private.titan_import_batch_rows where batch_id = bid) = 5000, 'J0: 5 000 staging rows';
  assert (select count(distinct sport) from public.training_logs where user_id = j) = 12
     and (select max(date) - min(date) from public.training_logs where user_id = j) > interval '5 years 11 months', 'J0: twelve sports over six years';
  perform set_config('titan.xv_jbatch', bid::text, true);
  analyze public.training_logs; analyze private.titan_import_batch_rows; analyze private.titan_imported_activities;
end $$;

set local role authenticated;
do $$
declare
  j uuid := current_setting('titan.xv_j')::uuid; bid uuid := current_setting('titan.xv_jbatch')::uuid;
  t timestamptz; ms numeric; lim constant numeric := 5000; pages int; got int; total int; last_id uuid; last_date timestamptz; ids uuid[] := '{}'; page uuid[];
  r jsonb; ex jsonb; row public.training_logs%rowtype; kd timestamptz;
begin
  perform public.zz_xv_as(j);

  -- V1.6.6 manifest (id, revision, archived_at, status, is_suspicious), by id, 1 000 lines a page, as js/core/history-window.js readManifest.
  t := clock_timestamp(); pages := 0; got := 0; last_id := null; ids := '{}';
  select count(*) into total from public.training_logs where user_id = j;
  loop
    select array_agg(id order by id) into page from (
      select id from public.training_logs where user_id = j and (last_id is null or id > last_id) order by id limit 1000) q;
    exit when page is null;
    pages := pages + 1; got := got + cardinality(page); ids := ids || page; last_id := page[cardinality(page)];
    exit when cardinality(page) < 1000;
  end loop;
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J1 manifest: % lines in % pages, % ms', got, pages, ms;
  assert total = 10000 and got = 10000 and (select count(distinct x) from unnest(ids) x) = 10000, 'J1: the manifest holds every session once: '||got;
  assert ms < lim, 'J1: manifest read in '||ms||' ms';

  -- Keyed pages of the journal (date desc, id desc), 500 rows a page, as readAll.
  t := clock_timestamp(); pages := 0; got := 0; last_date := null; last_id := null; ids := '{}';
  loop
    select array_agg(q.id order by q.date desc, q.id desc), min(q.date) into page, kd
      from (select l.id, l.date from public.training_logs l
             where l.user_id = j and (last_date is null or (l.date, l.id) < (last_date, last_id))
             order by l.date desc, l.id desc limit 500) q;
    exit when page is null;
    pages := pages + 1; got := got + cardinality(page); ids := ids || page;
    last_id := page[cardinality(page)]; last_date := kd;
    exit when cardinality(page) < 500;
  end loop;
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J2 journal pages: % rows in % pages, % ms', got, pages, ms;
  assert got = 10000 and (select count(distinct x) from unnest(ids) x) = 10000, 'J2: every session once across the keyed pages: '||got;
  assert ms < lim, 'J2: journal read in '||ms||' ms';

  -- A correction of the oldest session (V1.6.6): one revision, the manifest line moves, nothing else.
  select * into row from public.training_logs where user_id = j order by date, id limit 1;
  t := clock_timestamp();
  r := public.titan_update_training_session(row.id, row.revision, '{"duration":61}'::jsonb);
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J3 correction of a six-year-old session: % ms', ms;
  assert (r->>'revision')::int = row.revision + 1 and (select count(*) from public.training_logs where user_id = j and revision > 1) = 1, 'J3: one manifest line moved';
  assert ms < lim, 'J3: correction in '||ms||' ms';

  -- Insights (Titan+): the widest window the RPC allows (366 days), on the last year and on the oldest year it accepts (5 years back).
  t := clock_timestamp();
  r := public.titan_training_insights(now() - interval '366 days', now(), null, 'Europe/Paris');
  assert (r#>>'{periods,current,sessions}')::int = (select count(*) from public.training_logs where user_id = j and archived_at is null and date >= now() - interval '366 days' and date <= now())
     and (r#>>'{periods,current,sessions}')::int = (select sum((x->>'sessions')::int) from jsonb_array_elements(r->'sports') x) and jsonb_array_length(r->'sports') = 12,
     'J4: the last year''s insights count the journal''s sessions, by sport: '||(r#>>'{periods,current}');
  r := public.titan_training_insights(now() - interval '5 years' + interval '1 minute', now() - interval '4 years', null, 'Europe/Paris');
  assert (r#>>'{periods,current,sessions}')::int = (select count(*) from public.training_logs where user_id = j and archived_at is null
                                                     and date >= now() - interval '5 years' + interval '1 minute' and date <= now() - interval '4 years'),
     'J4: and so do those of the oldest window accepted (sessions imported from the history file): '||(r#>>'{periods,current}');
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J4 training insights, two 366-day windows: % ms', ms;
  assert r is not null and ms < lim, 'J4: insights in '||ms||' ms';
  assert public.zz_xv_err(format('select public.titan_training_insights(%L, %L)', now() - interval '6 years', now())) = 'INVALID_REPORT_PERIOD', 'J4: a six-year window is refused by design (366 days at most)';

  -- Analysis views.
  t := clock_timestamp();
  r := public.titan_analysis_views();
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J5 analysis views: % ms', ms;
  assert r is not null and ms < lim, 'J5: analysis views in '||ms||' ms';

  -- Source centre, batch list and the 5 000-row batch report (first page and last page).
  t := clock_timestamp();
  r := public.titan_source_center_v1();
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J6 source centre: % ms', ms;
  assert ms < lim, 'J6: source centre in '||ms||' ms';
  t := clock_timestamp();
  r := public.titan_import_batches_v1();
  assert jsonb_array_length(r) = 1, 'J6: one batch listed';
  r := public.titan_import_batch_v1(bid, null, 0, 200);
  assert jsonb_array_length(r->'rows') = 200 and (r->>'done_rows')::int = 5000, 'J6: first page of the report: '||left(r::text, 300);
  r := public.titan_import_batch_v1(bid, null, 4900, 200);
  assert jsonb_array_length(r->'rows') = 100, 'J6: last page of the report';
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J7 batch list + two report pages: % ms', ms;
  assert ms < lim, 'J7: batch report in '||ms||' ms';
  t := clock_timestamp();
  r := public.titan_session_matches_v1();
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J8 match list: % ms (% links)', ms, jsonb_array_length(r);
  assert ms < lim, 'J8: match list in '||ms||' ms';

  -- The account export: every session once, the batch with its 5 000 rows.
  t := clock_timestamp();
  ex := public.export_own_data();
  ms := round(extract(epoch from clock_timestamp() - t) * 1000, 1);
  raise notice 'J9 account export: % ms (% MB)', ms, round(octet_length(ex::text) / 1048576.0, 1);
  assert jsonb_array_length(ex->'trainingLogs') = 10000 and (select count(distinct l->>'id') from jsonb_array_elements(ex->'trainingLogs') l) = 10000, 'J9: every session once in the export';
  assert jsonb_array_length(ex->'importedActivities') = 5000, 'J9: the 5 000 links of the batch';
  assert jsonb_array_length(ex->'importBatches'->0->'rows') = 5000, 'J9: the batch with its 5 000 rows';
  assert ms < lim, 'J9: export in '||ms||' ms';
end $$;

-- ---------------------------------------------------------------- Anonymous: no V2 RPC is executable without an account
reset role;
do $$
declare f regprocedure; n int := 0; names text[] := array[
  'titan_session_matches_v1','titan_resolve_session_match_v1','titan_session_changes_v1','titan_update_training_session','titan_import_activity_v1',
  'titan_submit_training_session','export_own_data',
  'titan_import_batch_open_v1','titan_import_batch_rows_v1','titan_import_batch_v1','titan_import_batch_withdraw_v1','titan_import_batches_v1',
  'titan_source_center_v1','titan_source_run_v1','titan_garmin_ingest_v1','titan_garmin_deregister_v1',
  'titan_coach_portal','titan_coach_followup_v1','titan_coach_feedback_v1','titan_coach_messages_v1','titan_coach_review_v1','titan_coach_program_v1',
  'titan_coach_cycle_v1','titan_coach_group_v1','titan_coach_checkins_v1',
  'titan_route_save_v2','titan_routes_v2','titan_route_get_v2','titan_route_rename_v1','titan_route_delete_v1','titan_place_save_v1','titan_places_v1',
  'titan_place_delete_v1','titan_route_plan_quota_v1','titan_poi_quota_v1',
  'titan_adventure_branch_snapshot_v1','titan_adventure_branch_action_v1','titan_adventure_guardian_snapshot_v1','titan_adventure_guardian_action_v1',
  'titan_adventure_consequences_v1','titan_adventure_consequence_action_v1','titan_adventure_campaign_snapshot_v1','titan_adventure_campaign_action_v1',
  'titan_adventure_quests_v1','titan_adventure_quest_action_v1','titan_adventure_chronicles_v1','titan_adventure_chronicle_action_v1',
  'titan_adventure_action','titan_adventure_evidence',
  'titan_cordee_relay_v1','titan_cordee_relay_turn_v1','titan_cordee_suite_v1','titan_cordees_v1','titan_social_digest_v1',
  'titan_club_season_v1','titan_club_season_act_v1','titan_club_match_v1','titan_club_match_preview_v1','titan_club_match_act_v1',
  'titan_club_agenda_v1','titan_club_agenda_act_v1','titan_club_agenda_invite_v1','titan_training_insights','titan_analysis_views'];
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = any(names) loop
    n := n + 1;
    assert not has_function_privilege('anon', f, 'execute'), 'Z1: anonymous can execute '||f::text;
  end loop;
  assert n >= cardinality(names), 'Z1: every V2 RPC exists ('||n||' signatures for '||cardinality(names)||' names)';
end $$;
set local role anon;
do $$
declare q text; refused int := 0; la text := current_setting('titan.xv_la'); ok boolean := false;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  foreach q in array array[
    format('select public.titan_session_matches_v1(%L)', current_setting('titan.xv_typed')),
    format('select public.titan_session_changes_v1(%L)', current_setting('titan.xv_typed')),
    format('select public.titan_import_batch_v1(%L)', current_setting('titan.xv_batch')),
    'select public.titan_source_center_v1()',
    format('select public.titan_route_get_v2(%L)', current_setting('titan.xv_route')),
    'select public.titan_cordees_v1()',
    format('select public.titan_club_agenda_v1(%L)', current_setting('titan.xv_club')),
    format('select public.titan_coach_followup_v1(%L, %L)', 'list', jsonb_build_object('link_id', la)),
    format('select public.titan_coach_cycle_v1(%L, %L)', 'link', jsonb_build_object('link_id', la)),
    'select public.export_own_data()'
  ] loop
    begin execute q; exception when insufficient_privilege then refused := refused + 1; end;
  end loop;
  assert refused = 10, 'Z2: anonymous calls refused by the grants: '||refused||' of 10';
  begin perform 1 from public.training_logs limit 1; exception when insufficient_privilege then ok := true; end;
  assert ok, 'Z2: anonymous has no grant on the journal (manifest) table';
end $$;
reset role;

rollback;
