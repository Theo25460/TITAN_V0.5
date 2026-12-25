-- Mission R4 (migration 20261226040300) — a correction recomputes the effort and never touches the XP. Synthetic accounts, full rollback.
-- A. 60 minutes corrected to 30: the stored effort is the one of 30 minutes, everything that was granted stays as granted.
-- B. An outing of 180 minutes read from a file, corrected to 120: journal, TITAN+ report, challenge and « Cordée » read the same 120.
-- C. A distance corrected without any duration, then sets: the estimate follows. A note alone changes nothing.
-- D. A correction upwards that the checks would hold at recording keeps the former effort: correcting is not a way around them.
-- E. A session without any stored effort (an old import) does not receive one.
begin;
do $$
declare k text;
begin
  foreach k in array array['a','b'] loop
    perform set_config('titan.ce_'||k, gen_random_uuid()::text, true);
    insert into auth.users(id,raw_user_meta_data) values (current_setting('titan.ce_'||k)::uuid,'{}');
  end loop;
  perform set_config('request.jwt.claims','{"role":"service_role"}',true);
  update public.profiles set created_at = now() - interval '400 days', is_elite = true
   where id in (current_setting('titan.ce_a')::uuid, current_setting('titan.ce_b')::uuid);
end $$;

set local role authenticated;
do $$
declare
  a uuid := current_setting('titan.ce_a')::uuid;
  midi timestamptz := (date_trunc('day', now() at time zone 'Europe/Paris') - interval '12 hours') at time zone 'Europe/Paris';
  s record; avant public.training_logs%rowtype; r jsonb; profil record; apres record; k text;
begin
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
  -- A.
  select * into s from public.titan_submit_training_session('running','cardio',10,'km','{"duration":60,"bio":{"rpe":6}}'::jsonb,midi);
  select * into avant from public.training_logs where id=s.log_id::uuid;
  assert (avant.details#>>'{effort,minutes}')::numeric=60, 'fixture: sixty minutes: '||avant.details::text;
  select p.xp, p.credits, p.level into profil from public.profiles p where p.id=a;
  r := public.titan_update_training_session(avant.id, avant.revision, '{"duration":30}'::jsonb);
  assert (r#>>'{details,effort,minutes}')::numeric=30, 'A: the effort follows the correction: '||(r#>>'{details,effort}');
  assert (r#>>'{details,effort,effort_minutes}')::numeric=(public.titan_effort_v300('running','km',10,'{"duration":30,"bio":{"rpe":6}}')->>'effort_minutes')::numeric, 'A: with the same formula and the same feeling';
  assert (r->>'xp')::numeric=avant.xp and r#>>'{details,effort,xp}'=avant.details#>>'{effort,xp}', 'A: the XP granted stays the XP granted';
  foreach k in array array['requestedXp','requestedCredits','credits','serverReward','rewardEligible','weeklyXpRemaining','balanceProfile'] loop
    assert r#>array['details',k] is not distinct from avant.details->k, 'A: untouched: '||k;
  end loop;
  select p.xp, p.credits, p.level into apres from public.profiles p where p.id=a;
  assert apres=profil, 'A: the profile keeps its XP, credits and level';
  r := public.titan_update_training_session(avant.id, avant.revision+1, '{"duration":60}'::jsonb);
  assert r#>'{details,effort}'=avant.details->'effort' and (r->>'xp')::numeric=avant.xp, 'A: back to sixty, back to the same effort, no XP again';
  -- C. A note alone: the effort is the very same object.
  r := public.titan_update_training_session(avant.id, avant.revision+2, '{"note":"vent de face"}'::jsonb);
  assert r#>'{details,effort}'=avant.details->'effort', 'C: a note changes no effort';

  -- C. A distance alone, estimated.
  select * into s from public.titan_submit_training_session('running','cardio',10,'km','{}'::jsonb,midi - interval '1 day');
  r := public.titan_update_training_session(s.log_id::uuid, 1, '{"val":5}'::jsonb);
  assert (r#>>'{details,effort,minutes}')::numeric=30 and (r#>>'{details,effort,estimated}')::boolean, 'C: five kilometres estimated at the same pace: '||(r#>>'{details,effort}');

  -- B. The outing of the file.
  select * into s from public.titan_submit_training_session('hiking','cardio',12,'km','{"duration":180,"val2":180,"hasGpx":true,"gpxStats":{"movingMinutes":180,"elapsedMinutes":200,"points":300}}'::jsonb,midi - interval '2 days');
  r := public.titan_update_training_session(s.log_id::uuid, 1, '{"duration":120}'::jsonb);
  assert (r#>>'{details,effort,minutes}')::numeric=120, 'B: corrected before the file: '||(r#>>'{details,effort}');
  assert (r#>>'{details,gpxStats,movingMinutes}')::numeric=180 and r#>>'{details,gpxStats,durationSource}'='declared', 'B: the measure of the file is kept, the screens say the duration is by hand: '||(r#>>'{details,gpxStats}');
  perform set_config('titan.ce_sortie', s.log_id, true);
  -- The duration withdrawn: the outing is no longer « by hand ».
  select * into s from public.titan_submit_training_session('hiking','cardio',12,'km','{"duration":180,"val2":180,"hasGpx":true,"gpxStats":{"movingMinutes":180,"points":300}}'::jsonb,midi - interval '3 days');
  r := public.titan_update_training_session(s.log_id::uuid, 1, '{"duration":120}'::jsonb);
  r := public.titan_update_training_session(s.log_id::uuid, 2, '{"duration":null}'::jsonb);
  assert (r#>>'{details,effort,estimated}')::boolean and (r#>'{details,gpxStats}')->'durationSource' is null, 'B: no duration any more, an estimate, nothing by hand: '||(r->>'details');
end $$;
reset role;

-- B. Every reader gives the same 120 minutes.
do $$
declare a uuid := current_setting('titan.ce_a')::uuid; v_id uuid := current_setting('titan.ce_sortie')::uuid; r jsonb; m numeric; e numeric; j jsonb;
begin
  select c.minutes, c.effort_minutes into m, e from private.titan_counted_sessions(a, now()-interval '20 days', now(), '-infinity') c where c.log_id=v_id;
  assert m=120, 'B: challenge and active day: '||coalesce(m::text,'none');
  assert e=(public.titan_effort_v300('hiking','km',12,'{"duration":120}')->>'effort_minutes')::numeric, 'B: « Cordée » reads the effort of 120 minutes: '||e;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('titan.ce_a'),'role','authenticated')::text,true);
set local role authenticated;
do $$
declare j jsonb; n numeric; begin
  select sum((x->>'minutes')::numeric) into n from (select public.titan_practice_report('month',0,'Europe/Paris') j union all select public.titan_practice_report('month',1,'Europe/Paris')) p
    cross join lateral jsonb_array_elements(p.j->'sources') x where x->>'id'=current_setting('titan.ce_sortie');
  assert n=120, 'B: the TITAN+ report reads the same: '||coalesce(n::text,'none');
end $$;

-- D. Two honest hours, then ten kilometres corrected to a pace nobody runs.
do $$
declare b uuid := current_setting('titan.ce_b')::uuid; s record; r jsonb; e jsonb;
  midi timestamptz := (date_trunc('day', now() at time zone 'Europe/Paris') - interval '12 hours') at time zone 'Europe/Paris';
begin
  perform set_config('request.jwt.claims',json_build_object('sub',b,'role','authenticated')::text,true);
  select * into s from public.titan_submit_training_session('yoga','mobilite',20,'min','{"duration":20}'::jsonb,midi);
  select details->'effort' into e from public.training_logs where id=s.log_id::uuid;
  r := public.titan_update_training_session(s.log_id::uuid, 1, '{"duration":45,"val":45}'::jsonb);
  assert (r#>>'{details,effort,minutes}')::numeric=45, 'D: an ordinary correction upwards counts';
  r := public.titan_update_training_session(s.log_id::uuid, 2, '{"duration":1200,"val":1200}'::jsonb);
  assert (r#>>'{details,effort,minutes}')::numeric=45 and (r->>'val')::numeric=1200, 'D: twenty hours: the journal says what the player wrote, the effort does not rise: '||(r#>>'{details,effort}');
  assert (r->>'revision')::int=3, 'D: still one revision';
  r := public.titan_update_training_session(s.log_id::uuid, 3, '{"duration":30,"val":30}'::jsonb);
  assert (r#>>'{details,effort,minutes}')::numeric=30, 'D: and it follows again a plausible value';
end $$;
reset role;
do $$
declare b uuid := current_setting('titan.ce_b')::uuid; v uuid := gen_random_uuid(); r jsonb;
begin
  perform set_config('request.jwt.claims','{"role":"service_role"}',true);
  insert into public.training_logs(id,user_id,sport,category,val,unit,date,xp,details) values (v,b,'running','cardio',5,'km',now()-interval '40 days',0,'{"duration":30,"historical":true}');
  perform set_config('request.jwt.claims',json_build_object('sub',b,'role','authenticated')::text,true);
  r := public.titan_update_training_session(v, 1, '{"duration":25}'::jsonb);
  assert r->'details'->'effort' is null and (r#>>'{details,duration}')::numeric=25, 'E: an old import receives no effort';
end $$;
rollback;
