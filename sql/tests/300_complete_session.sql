-- Mission R9 (migration 20261226090100) — « Compléter la séance existante ». Synthetic accounts, full rollback.
-- A. The watch arrives first through Santé Connect, without a distance, then its file: the journal keeps ONE session, now with the distance,
--    the elevation and the heart rate of the file, each with its source. The XP does not move.
-- B. The file first, then Santé Connect: the same total, one session, nothing left to fill.
-- C. A value the player wrote is never replaced, zero included.
-- D. The distance of a linked import: read on the server, never from the caller. Split afterwards, it leaves the session it had filled: the
--    kilometres are not counted twice. A value corrected since then is the player's and stays.
-- E. A pool is measured in metres; « distance inconnue » is a gap; a sport without distance, a strength session and an archived one have none.
-- F. Another account, an old revision, a value out of bounds, an unknown source: refused, nothing written.
-- G. A distance nobody runs in that time is written, but the effort does not rise with it.
begin;
do $$
declare k text;
begin
  foreach k in array array['a','b','c','d','e'] loop
    perform set_config('titan.cs_'||k, gen_random_uuid()::text, true);
    insert into auth.users(id,raw_user_meta_data) values (current_setting('titan.cs_'||k)::uuid,'{}');
  end loop;
  update public.profiles set created_at = now() - interval '400 days' where id::text in (select current_setting('titan.cs_'||x) from unnest(array['a','b','c','d','e']) x);
end $$;

set local role authenticated;
do $$
declare k text;
begin
  foreach k in array array['a','b','c','d','e'] loop
    perform set_config('request.jwt.claims',json_build_object('sub',current_setting('titan.cs_'||k),'role','authenticated')::text,true);
    perform public.titan_set_source_consent_v1('health_connect',true);
  end loop;
end $$;

-- A and B: the same outing in both orders.
do $$
declare a uuid := current_setting('titan.cs_a')::uuid; b uuid := current_setting('titan.cs_b')::uuid; t0 timestamptz := date_trunc('minute', now()) - interval '5 hours';
  r jsonb; g jsonb; v_id uuid; avant public.training_logs%rowtype; profil record; apres record; s record; n int; km_a numeric; km_b numeric; ref text := 'fit:1790000000:10020:2700';
begin
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
  r := public.titan_import_activity_v1('health_connect','cs-a','running',t0,50);
  v_id := (r->>'log_id')::uuid;
  assert r->>'status'='imported', 'A: the watch arrives first: '||r;
  g := public.titan_session_gaps_v1(v_id);
  assert g='["distance", "elevation", "avg_hr"]'::jsonb, 'A: what this session lacks: '||coalesce(g::text,'null');
  select * into avant from public.training_logs where id=v_id;
  select p.xp, p.credits, p.level into profil from public.profiles p where p.id=a;
  r := public.titan_complete_session_v1(v_id, avant.revision, '{"distance":{"value":10.02,"source":"fit"},"elevation":{"value":121.6,"source":"fit"},"avg_hr":{"value":148,"source":"fit"}}'::jsonb, ref);
  assert (r->>'val')::numeric=10.02 and r->>'unit'='km' and (r#>>'{details,val1}')::numeric=10.02 and not (r->'details' ? 'unitOverride' and r#>>'{details,unitOverride}'<>'km'), 'A: the distance counts: '||r;
  assert (r#>>'{details,elevation}')::numeric=122 and (r#>>'{details,extras,avg_hr}')::numeric=148 and (r#>>'{details,duration}')::numeric=50, 'A: elevation, heart rate; the duration does not move: '||(r->>'details');
  assert r#>>'{details,completed,distance,source}'='fit' and r#>>'{details,completed,distance,ref}'=ref and (r#>>'{details,completed,elevation,value}')::numeric=122
     and (r#>>'{details,completed,avg_hr,value}')::numeric=148, 'A: each value keeps its source: '||(r#>>'{details,completed}');
  assert (r->>'revision')::int=avant.revision+1, 'A: one revision';
  perform set_config('titan.cs_log_a', v_id::text, true);
  assert (r->>'xp')::numeric=avant.xp and r#>'{details,effort,xp}'=avant.details#>'{effort,xp}', 'A: the XP granted stays the XP granted';
  assert (r#>>'{details,effort,effort_minutes}')::numeric=(public.titan_effort_v300('running','km',10.02,'{"duration":50}')->>'effort_minutes')::numeric, 'A: the effort is the one of the completed session';
  select p.xp, p.credits, p.level into apres from public.profiles p where p.id=a;
  assert apres=profil, 'A: the profile does not move';
  assert public.titan_session_gaps_v1(v_id)='[]'::jsonb, 'A: nothing left to fill';
  begin
    perform public.titan_complete_session_v1(v_id, avant.revision+1, '{"distance":{"value":12,"source":"gpx"}}'::jsonb, 'gpx:1:2:3');
    assert false, 'A: a second file must not replace the first';
  exception when others then assert sqlerrm='NOTHING_TO_COMPLETE', 'A: '||sqlerrm; end;
  r := public.titan_import_activity_v1('health_connect','cs-a','running',t0,50);
  assert r->>'status'='duplicate', 'A: the watch again adds nothing';
  select count(*), sum(val) into n, km_a from public.training_logs where user_id=a and archived_at is null;
  assert n=1, 'A: one session, found '||n;

  perform set_config('request.jwt.claims',json_build_object('sub',b,'role','authenticated')::text,true);
  select * into s from public.titan_submit_training_session('running','cardio',10.02,'km',jsonb_build_object('duration',49,'val2',49,'elevation',122,'hasGpx',true,'extras',jsonb_build_object('avg_hr',148),'gpxFingerprint',ref),t0);
  r := public.titan_import_activity_v1('health_connect','cs-b','running',t0,50,10.1);
  assert r->>'status'='linked' and r->>'log_id'=s.log_id, 'B: the watch joins the file: '||r;
  assert public.titan_session_gaps_v1(s.log_id::uuid)='[]'::jsonb, 'B: the file had everything';
  select count(*), sum(val) into n, km_b from public.training_logs where user_id=b and archived_at is null;
  assert n=1 and km_a=km_b, 'both orders give one session and the same total: '||km_a||' and '||km_b;
end $$;

-- C.
do $$
declare c uuid := current_setting('titan.cs_c')::uuid; t0 timestamptz := date_trunc('minute', now()) - interval '6 hours'; s record; r jsonb;
begin
  perform set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  select * into s from public.titan_submit_training_session('running','cardio',45,'min','{"duration":45,"unitOverride":"min","note":"Sous la pluie","elevation":0,"extras":{"avg_hr":131}}'::jsonb,t0);
  assert public.titan_session_gaps_v1(s.log_id::uuid)='["distance"]'::jsonb, 'C: an elevation of zero and a heart rate were written: '||public.titan_session_gaps_v1(s.log_id::uuid);
  r := public.titan_complete_session_v1(s.log_id::uuid, 1, '{"distance":{"value":8,"source":"gpx"},"elevation":{"value":300,"source":"gpx"},"avg_hr":{"value":170,"source":"gpx"}}'::jsonb, 'gpx:1790000000:8000:900');
  assert (r->>'val')::numeric=8 and (r#>>'{details,elevation}')::numeric=0 and (r#>>'{details,extras,avg_hr}')::numeric=131 and r#>>'{details,note}'='Sous la pluie', 'C: only the empty value is filled: '||r;
  assert (select count(*) from jsonb_object_keys(r#>'{details,completed}'))=1, 'C: and only that one has a new source';
  -- The heart rate alone, on a session that already has its distance.
  select * into s from public.titan_submit_training_session('cycling','cardio',30,'km','{"duration":70}'::jsonb,t0 - interval '1 day');
  r := public.titan_complete_session_v1(s.log_id::uuid, 1, '{"avg_hr":{"value":139,"source":"manual"}}'::jsonb);
  assert (r->>'val')::numeric=30 and (r#>>'{details,extras,avg_hr}')::numeric=139 and r#>>'{details,completed,avg_hr,source}'='manual', 'C: '||r;
end $$;

-- D.
do $$
declare d uuid := current_setting('titan.cs_d')::uuid; t0 timestamptz := date_trunc('minute', now()) - interval '7 hours'; s record; r jsonb; m jsonb; n int; km numeric; v_xp numeric;
begin
  perform set_config('request.jwt.claims',json_build_object('sub',d,'role','authenticated')::text,true);
  select * into s from public.titan_submit_training_session('running','cardio',45,'min','{"duration":45,"unitOverride":"min"}'::jsonb,t0);
  select xp into v_xp from public.training_logs where id=s.log_id::uuid;
  r := public.titan_import_activity_v1('health_connect','cs-d','running',t0 + interval '1 minute',44,8.2);
  assert r->>'status'='linked', 'D: '||r;
  begin
    perform public.titan_complete_session_v1(s.log_id::uuid, 1, '{"distance":{"source":"health_connect"}}'::jsonb, 'cs-other');
    assert false, 'D: an import that is not linked to this session gives nothing';
  exception when others then assert sqlerrm='MATCH_UNKNOWN', 'D: '||sqlerrm; end;
  r := public.titan_complete_session_v1(s.log_id::uuid, 1, '{"distance":{"value":99,"source":"health_connect"}}'::jsonb, 'cs-d');
  assert (r->>'val')::numeric=8.2 and r->>'unit'='km' and r#>>'{details,completed,distance,source}'='health_connect', 'D: the distance of the source, not the one of the caller: '||r;
  m := public.titan_resolve_session_match_v1('health_connect','cs-d','distinct');
  select count(*), sum(case when unit='km' then val end) into n, km from public.training_logs where user_id=d and archived_at is null;
  assert n=2 and km=8.2, 'D: split, the kilometres are counted once: '||n||' sessions, '||km||' km';
  select to_jsonb(l) into r from public.training_logs l where id=s.log_id::uuid;
  assert r->>'unit'='min' and (r->>'val')::numeric=45 and r#>>'{details,unitOverride}'='min' and not (r->'details' ? 'completed') and (r->>'xp')::numeric=v_xp and (r->>'revision')::int=3, 'D: the typed session is again what it was: '||r;
  assert public.titan_session_gaps_v1(s.log_id::uuid) @> '["distance"]'::jsonb, 'D: and its distance is a gap again';
  -- Rejoined, completed again, then corrected by hand: that value is the player's.
  m := public.titan_resolve_session_match_v1('health_connect','cs-d','same');
  r := public.titan_complete_session_v1(s.log_id::uuid, 3, '{"distance":{"source":"health_connect"}}'::jsonb, 'cs-d');
  r := public.titan_update_training_session(s.log_id::uuid, 4, '{"val":8.4}'::jsonb);
  m := public.titan_resolve_session_match_v1('health_connect','cs-d','distinct');
  select to_jsonb(l) into r from public.training_logs l where id=s.log_id::uuid;
  assert (r->>'val')::numeric=8.4 and r->>'unit'='km' and (r->>'revision')::int=5, 'D: a corrected value stays: '||r;
end $$;

-- E.
do $$
declare e uuid := current_setting('titan.cs_e')::uuid; t0 timestamptz := date_trunc('minute', now()) - interval '8 hours'; s record; r jsonb;
begin
  perform set_config('request.jwt.claims',json_build_object('sub',e,'role','authenticated')::text,true);
  r := public.titan_import_activity_v1('health_connect','cs-e','swimming',t0,40);
  r := public.titan_complete_session_v1((r->>'log_id')::uuid, 1, '{"distance":{"value":1.5,"source":"tcx"},"elevation":{"value":40,"source":"tcx"}}'::jsonb, 'tcx:1790000000:1500:0');
  assert (r->>'val')::numeric=1500 and r->>'unit'='m' and r#>'{details,elevation}' is null and (r#>>'{details,completed,distance,value}')::numeric=1500 and r#>>'{details,completed,distance,unit}'='m', 'E: metres in a pool, no elevation: '||r;
  select * into s from public.titan_submit_training_session('hiking','cardio',90,'min','{"duration":90,"unitOverride":"min","extras":{"distance_unknown":true}}'::jsonb,t0 - interval '1 day');
  r := public.titan_complete_session_v1(s.log_id::uuid, 1, '{"distance":{"value":7,"source":"gpx"}}'::jsonb, 'gpx:1790000000:7000:90');
  assert (r->>'val')::numeric=7 and not (r#>'{details,extras}' ? 'distance_unknown'), 'E: the distance is known now: '||r;
  select * into s from public.titan_submit_training_session('yoga','mobilite',30,'min','{"duration":30}'::jsonb,t0 - interval '2 days');
  assert not (public.titan_session_gaps_v1(s.log_id::uuid) ?| array['distance','elevation']), 'E: yoga has no distance';
  r := public.titan_update_training_session(s.log_id::uuid, 1, '{"archived":true}'::jsonb);
  assert public.titan_session_gaps_v1(s.log_id::uuid)='[]'::jsonb, 'E: an archived session is not completed';
end $$;

-- F.
do $$
declare e uuid := current_setting('titan.cs_e')::uuid; a uuid := current_setting('titan.cs_a')::uuid; s record; c record; avant jsonb; apres jsonb; t0 timestamptz := date_trunc('minute', now()) - interval '4 days';
begin
  perform set_config('request.jwt.claims',json_build_object('sub',e,'role','authenticated')::text,true);
  select * into s from public.titan_submit_training_session('running','cardio',45,'min','{"duration":45,"unitOverride":"min"}'::jsonb,t0);
  select to_jsonb(l) into avant from public.training_logs l where id=s.log_id::uuid;
  for c in select * from (values
    ('SESSION_VERSION_CONFLICT', 7, '{"distance":{"value":8,"source":"gpx"}}'::jsonb, 'gpx:1:2:3'),
    ('VALUES_INVALID', 1, '{"distance":{"value":0,"source":"gpx"}}', 'gpx:1:2:3'),
    ('VALUES_INVALID', 1, '{"distance":{"value":1001,"source":"gpx"}}', 'gpx:1:2:3'),
    ('VALUES_INVALID', 1, '{"distance":{"value":"8","source":"gpx"}}', 'gpx:1:2:3'),
    ('VALUES_INVALID', 1, '{"distance":{"value":8,"source":"gpx"},"elevation":{"value":12001,"source":"gpx"}}', 'gpx:1:2:3'),
    ('VALUES_INVALID', 1, '{"distance":{"value":8,"source":"strava"}}', 'gpx:1:2:3'),
    ('VALUES_INVALID', 1, '{"distance":{"value":8,"source":"gpx"}}', 'gpx:1:2:3; drop'),
    ('VALUES_INVALID', 1, '{"duration":{"value":8,"source":"gpx"}}', 'gpx:1:2:3'),
    ('VALUES_INVALID', 1, '[]', null),
    ('VALUES_INVALID', 1, '{"elevation":{"source":"health_connect"}}', 'cs-e'),
    ('EXTRAS_INVALID', 1, '{"avg_hr":{"value":900,"source":"gpx"}}', 'gpx:1:2:3'),
    ('NOTHING_TO_COMPLETE', 1, '{"elevation":{"value":100,"source":"gpx"}}', 'gpx:1:2:3')) x(code, revision, valeurs, ref)
  loop
    begin
      perform public.titan_complete_session_v1(s.log_id::uuid, c.revision, c.valeurs, c.ref);
      assert false, 'F: accepted: '||c.valeurs;
    exception when others then assert sqlerrm=c.code, 'F: '||c.valeurs||' answers '||sqlerrm||' instead of '||c.code; end;
  end loop;
  select to_jsonb(l) into apres from public.training_logs l where id=s.log_id::uuid;
  assert avant=apres, 'F: nothing was written';
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
  assert public.titan_session_gaps_v1(s.log_id::uuid) is null, 'F: another account learns nothing';
  begin
    perform public.titan_complete_session_v1(s.log_id::uuid, 1, '{"distance":{"value":8,"source":"gpx"}}'::jsonb, 'gpx:1:2:3');
    assert false, 'F: another account must not complete it';
  exception when others then assert sqlerrm='SESSION_NOT_FOUND', 'F: '||sqlerrm; end;
end $$;
-- G.
do $$
declare c uuid := current_setting('titan.cs_c')::uuid; t0 timestamptz := date_trunc('minute', now()) - interval '3 days'; s record; r jsonb; e jsonb;
begin
  perform set_config('request.jwt.claims',json_build_object('sub',c,'role','authenticated')::text,true);
  select * into s from public.titan_submit_training_session('running','cardio',60,'min','{"duration":60,"unitOverride":"min"}'::jsonb,t0);
  select details->'effort' into e from public.training_logs where id=s.log_id::uuid;
  r := public.titan_complete_session_v1(s.log_id::uuid, 1, '{"distance":{"value":90,"source":"gpx"}}'::jsonb, 'gpx:1790000000:90000:900');
  assert (r->>'val')::numeric=90 and (r#>>'{details,effort,effort_minutes}')::numeric<=(e->>'effort_minutes')::numeric, 'G: '||e||' then '||(r#>>'{details,effort}');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.training_revisions where log_id=current_setting('titan.cs_log_a')::uuid and snapshot->>'unit'='min' and (snapshot->>'val')::numeric=50)=1, 'A: the session as it was before is kept';
  assert not has_function_privilege('anon','public.titan_session_gaps_v1(uuid)','execute') and not has_function_privilege('anon','public.titan_complete_session_v1(uuid,integer,jsonb,text)','execute'), 'F: a visitor calls neither';
  assert not has_function_privilege('authenticated','private.titan_session_uncomplete(uuid,uuid,text,text)','execute'), 'F: the way back belongs to the server';
end $$;
rollback;
