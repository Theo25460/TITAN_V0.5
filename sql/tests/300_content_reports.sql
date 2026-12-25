-- E3: word filter, reporting a player or their content, the team's queue and decisions
-- (supabase/migrations/20261208220000_e3_content_moderation.sql). Synthetic identities, full rollback. Never run on production.
begin;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); adm uuid := gen_random_uuid();
begin
  -- 1. The filter: whole words, folded accents and usual disguises, separators kept, ordinary words of the three languages untouched.
  assert public.titan_mask_objectionable('Belle sortie de 12 km') = 'Belle sortie de 12 km', 'ordinary text is untouched';
  assert public.titan_mask_objectionable('Quel connard !') = 'Quel *** !', 'a French insult is masked';
  assert public.titan_mask_objectionable('C0NNARD75') = '***', 'digits standing for letters and trailing digits do not hide a word';
  assert public.titan_mask_objectionable('sale  enculé,   va') = 'sale  ***   va', 'accents are folded; the spaces between words are kept';
  assert public.titan_mask_objectionable('stupid f@ggots') = 'stupid ***', 'plural and sign-for-letter';
  assert public.titan_mask_objectionable('Du Hurensohn') = 'Du ***', 'a German insult is masked';
  assert public.titan_mask_objectionable('En retard sur le Rio Negro, fag end of the ride') = 'En retard sur le Rio Negro, fag end of the ride', 'words that are ordinary in one of the languages are left alone';
  assert public.titan_mask_objectionable('Scunthorpe, Essex, assessment, Pedestre, Putaux') = 'Scunthorpe, Essex, assessment, Pedestre, Putaux', 'no match inside a longer word';
  assert public.titan_mask_objectionable(null) is null and public.titan_mask_objectionable('') = '', 'empty input';
  assert not has_function_privilege('authenticated', 'public.titan_mask_objectionable(text)', 'execute'), 'the filter is not an API';

  insert into auth.users(id, raw_user_meta_data) values (a, '{}'), (b, '{}'), (adm, '{}');
  update public.profiles set created_at = now() - interval '5 days' where id in (a, b, adm);
  update public.profiles set role = 'admin' where id = adm;
  update public.profiles set username = 'Marc du 39' where id = a; -- E4.1: a known name, so the dismissed report can be checked for real
  perform set_config('titan.cm_a', a::text, true); perform set_config('titan.cm_b', b::text, true); perform set_config('titan.cm_adm', adm::text, true);
  assert not has_table_privilege('authenticated', 'private.titan_content_reports', 'select'), 'no API grant on the table';
  assert (select relrowsecurity from pg_class where oid = 'private.titan_content_reports'::regclass), 'RLS is on';

  -- 2. The filter reaches what other members read (direct writes here; the application's functions write the same tables).
  update public.profiles set username = 'Connard75' where id = b;
  assert (select username from public.profiles where id = b) = 'Agent', 'a name made only of a masked word falls back to the default name: ' || (select username from public.profiles where id = b);
  update public.profiles set username = 'Léa du 25' where id = b;
  assert (select username from public.profiles where id = b) = 'Léa du 25', 'an ordinary name is kept';
  insert into public.titan_moments(id, user_id, kind, title, detail, visibility) values ('00000000-0000-4000-8000-00000000e301', b, 'session', 'Sortie avec ce connard', 'un vrai hurensohn', 'friends');
  assert (select title || '|' || detail from public.titan_moments where id = '00000000-0000-4000-8000-00000000e301') = 'Sortie avec ce ***|un vrai ***', 'Moment title and detail are filtered';
end $$;

set local role authenticated;
do $$
declare ok boolean; r jsonb; rid uuid;
  a uuid := current_setting('titan.cm_a')::uuid; b uuid := current_setting('titan.cm_b')::uuid; adm uuid := current_setting('titan.cm_adm')::uuid;
  m uuid := '00000000-0000-4000-8000-00000000e301';
begin
  -- 3. Reporting: a player, a Moment; refusals with a code.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  assert public.titan_content_report_v1('profile', b, null, 'harassment', '  Pseudo <b>injurieux</b>  '), 'a player is reported';
  assert public.titan_content_report_v1('profile', b, null, 'spam', 'encore'), 'a second report on the same target is absorbed, not an error';
  assert public.titan_content_report_v1('moment', null, m, 'inappropriate', null), 'a Moment is reported; its author is found by the server';
  ok := false; begin perform public.titan_content_report_v1('profile', b, null, 'nope', null); exception when others then ok := sqlerrm = 'BAD_REASON'; end; assert ok, 'the reason comes from a short list';
  ok := false; begin perform public.titan_content_report_v1('story', b, null, 'spam', null); exception when others then ok := sqlerrm = 'BAD_KIND'; end; assert ok, 'the kind comes from a short list';
  ok := false; begin perform public.titan_content_report_v1('profile', a, null, 'spam', null); exception when others then ok := sqlerrm = 'CANNOT_REPORT_SELF'; end; assert ok, 'nobody reports themselves';
  ok := false; begin perform public.titan_content_report_v1('moment', null, gen_random_uuid(), 'spam', null); exception when others then ok := sqlerrm = 'CONTENT_NOT_FOUND'; end; assert ok, 'an unknown Moment';
  ok := false; begin perform public.titan_content_report_v1('moment', a, m, 'spam', null); exception when others then ok := sqlerrm = 'CONTENT_NOT_FOUND'; end; assert ok, 'a Moment cannot be pinned on another author';
  ok := false; begin perform public.titan_content_report_v1('profile', gen_random_uuid(), null, 'spam', null); exception when others then ok := sqlerrm = 'CONTENT_NOT_FOUND'; end; assert ok, 'an unknown player';
  ok := false; begin perform public.titan_content_report_v1('profile', b, null, 'other', repeat('x', 301)); exception when others then ok := sqlerrm = 'BAD_DETAILS'; end; assert ok, 'details are bounded';
  ok := false; begin perform public.titan_content_reports_admin_list_v1(); exception when others then ok := sqlerrm = 'ADMIN_REQUIRED'; end; assert ok, 'only the team lists reports';
  ok := false; begin perform public.titan_content_report_resolve_v1(gen_random_uuid(), 'hide', null); exception when others then ok := sqlerrm = 'ADMIN_REQUIRED'; end; assert ok, 'only the team decides';

  -- The reported person sees nothing and may report back.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.titan_content_reports_admin_list_v1(); exception when others then ok := sqlerrm = 'ADMIN_REQUIRED'; end; assert ok, 'the reported person cannot read the queue';
  assert public.titan_content_report_v1('profile', a, null, 'other', null), 'reporting back is a separate report';

  -- 4. The team: the queue carries the server's copy of the text, without tags; decisions.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  r := public.titan_content_reports_admin_list_v1();
  assert jsonb_array_length(r) = 3, 'three open reports (the repeat was absorbed): ' || jsonb_array_length(r);
  assert r->0->>'kind' = 'profile' and r->0->>'snapshot' = 'Léa du 25' and r->0->>'details' = 'Pseudo binjurieux/b', 'copy made by the server, tags removed: ' || (r->0)::text;
  assert r->1->>'kind' = 'moment' and r->1->>'snapshot' = 'Sortie avec ce *** — un vrai ***' and (r->1->>'targetUser')::uuid = b, 'the Moment and its author: ' || (r->1)::text;
  rid := (r->1->>'id')::uuid;
  ok := false; begin perform public.titan_content_report_resolve_v1(rid, 'delete', null); exception when others then ok := sqlerrm = 'BAD_ACTION'; end; assert ok, 'actions come from a short list';
  assert public.titan_content_report_resolve_v1(rid, 'hide', 'injure'), 'the Moment is hidden';
  ok := false; begin perform public.titan_content_report_resolve_v1(rid, 'dismiss', null); exception when others then ok := sqlerrm = 'REPORT_NOT_FOUND'; end; assert ok, 'a decided report is closed';
  assert public.titan_content_report_resolve_v1((r->0->>'id')::uuid, 'hide', null), 'the name is reset';
  assert public.titan_content_report_resolve_v1((r->2->>'id')::uuid, 'dismiss', 'rien à signaler'), 'a report is dismissed';
  assert jsonb_array_length(public.titan_content_reports_admin_list_v1()) = 0, 'the queue is empty';
end $$;
reset role;
do $$
declare a uuid := current_setting('titan.cm_a')::uuid; b uuid := current_setting('titan.cm_b')::uuid;
begin
  assert (select hidden from public.titan_moments where id = '00000000-0000-4000-8000-00000000e301'), 'the hidden Moment left the screens';
  assert (select username from public.profiles where id = b) = 'Agent', 'the reported name was reset by the decision';
  assert (select username from public.profiles where id = a) = 'Marc du 39', 'the dismissed report changed nothing: ' || (select username from public.profiles where id = a);
  assert (select count(*) from private.titan_content_reports where status = 'open') = 0, 'no open report left';
  -- Erasing the reporter keeps the report (for the team) without its author.
  delete from auth.users where id = a;
  assert (select count(*) from private.titan_content_reports where reporter_id is null and kind = 'profile' and target_user = b) = 1, 'the report survives its reporter, anonymously';
end $$;
rollback;
