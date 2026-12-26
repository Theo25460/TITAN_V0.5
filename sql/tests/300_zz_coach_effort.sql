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
  assert position('secret note' in r::text) = 0 and position('171' in r::text) = 0 and position('avg_hr' in r::text) = 0, 'the effort alone: neither the note nor the heart rate comes with it: ' || r::text;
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
rollback;
