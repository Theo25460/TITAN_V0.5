-- Mission N8: the package v2-27 taken out, then applied again (tools/db/rollback/v2-27.sql). In between nobody watches: people block each other, leave
-- the group, join it, a report is answered. The file applied again puts all of it in order. Disposable database only; full rollback.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
create temporary table qa_is (k text primary key, id uuid);
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', case when p = '' then '' else json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text end, true) $f$;
insert into qa_who(n) values ('a'), ('b'), ('c'), ('d'), ('e'), ('f'), ('g');
insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who;
update public.profiles p set username = 'Qa ' || q.n from qa_who q where q.id = p.id;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.cordee_commune', true, 100, 'essai') on conflict (key) do update set enabled = true, rollout = 100;
do $$
declare r jsonb; k text; v uuid;
begin
  foreach k in array array['b', 'c', 'd', 'e', 'f'] loop
    perform pg_temp.be('a'), set_config('titan.friendship_insert', 'invite', true);
    insert into public.friendships(user_id_1, user_id_2, status) values (pg_temp.w('a'), pg_temp.w(k), 'accepted');
  end loop;
  perform public.titan_create_guild('Qa', '');
  foreach k in array array['b', 'c'] loop
    perform pg_temp.be('a'); r := public.titan_crew_act_v1('invite', jsonb_build_object('user', pg_temp.w(k)));
    perform pg_temp.be(k); perform public.titan_crew_act_v1('answer', jsonb_build_object('crew', r #>> '{crew,id}', 'yes', true));
  end loop;
  perform pg_temp.be('a');
  r := public.titan_crew_act_v1('start', '{"work": "four"}'); insert into qa_is values ('work', (r #>> '{crew,work,id}')::uuid), ('crew', (r #>> '{crew,id}')::uuid);
  assert (r #>> '{crew,work,goal}')::int = 12, 'three people, two weeks';
  perform public.titan_crew_act_v1('inscription', '{"text": "Pierre à pierre"}');
  perform public.titan_crew_act_v1('invite', jsonb_build_object('user', pg_temp.w('d')));
  perform public.titan_crew_act_v1('invite', jsonb_build_object('user', pg_temp.w('e')));
  perform public.titan_crew_act_v1('invite', jsonb_build_object('user', pg_temp.w('f')));
  r := public.titan_outing_save_v1(jsonb_build_object('sport', 'course', 'area', 'Le lac', 'place', 'Le port', 'startsAt', now() + interval '2 days', 'minutes', 60, 'pace', 'tranquille', 'seats', 4,
    'guests', jsonb_build_array(pg_temp.w('b'), pg_temp.w('d'), pg_temp.w('e'))));
  insert into qa_is values ('outing', (r #>> '{0,id}')::uuid);
  foreach k in array array['b', 'd', 'e'] loop perform pg_temp.be(k); perform public.titan_outing_act_v1((r #>> '{0,id}')::uuid, 'going'); end loop;
  perform pg_temp.be('a');
  foreach k in array array['d', 'e'] loop perform public.titan_proposal_v1('send', jsonb_build_object('to', pg_temp.w(k), 'sport', 'course', 'day', current_date + 2, 'minutes', 40)); end loop;
  insert into public.titan_moments(user_id, kind, title, visibility) values (pg_temp.w('a'), 'session', 'Sortie', 'friends') returning id into v;
  perform pg_temp.be('b'); r := public.titan_reply_v1(v, 'Une phrase de trop'); insert into qa_is values ('reply', (r #>> '{0,id}')::uuid);
  perform pg_temp.be('a'); perform public.titan_content_report_v1('reply', null, (r #>> '{0,id}')::uuid, 'other', null);
  perform pg_temp.be('c'), set_config('titan.friendship_insert', 'invite', true);
  insert into public.friendships(user_id_1, user_id_2, status) values (pg_temp.w('c'), pg_temp.w('g'), 'accepted');
  perform public.titan_crew_act_v1('invite', jsonb_build_object('user', pg_temp.w('g')));
  perform pg_temp.be('');
end $$;

-- Applied again with nothing new: nothing moves.
create function pg_temp.all_of() returns text language sql as $f$ select md5(concat(
  (select string_agg(to_jsonb(x)::text, ',' order by x.id) from private.atlas_works x), (select string_agg(to_jsonb(x)::text, ',' order by x.id) from private.titan_crew_workers x),
  (select string_agg(to_jsonb(x)::text, ',' order by x.crew_id, x.user_id) from private.titan_crew_invites x), (select string_agg(to_jsonb(x)::text, ',' order by x.outing_id, x.user_id) from private.titan_outing_guests x),
  (select string_agg(to_jsonb(x)::text, ',' order by x.id) from private.titan_session_proposals x), (select string_agg(to_jsonb(x)::text, ',' order by x.id) from private.titan_moment_replies x))) $f$;
create temporary table qa_before as select pg_temp.all_of() as h;
\ir ../../supabase/migrations/20270105210100_community_crew.sql
do $$ begin assert (select h from qa_before) = pg_temp.all_of(), 'applied twice, the file changes nothing that people wrote'; end $$;

-- What the rollback leaves: no trigger, and the inscription on the line of its author. Then life goes on.
alter table public.guild_members disable trigger user;
alter table public.friendships disable trigger user;
alter table public.titan_user_blocks disable trigger user;
alter table private.titan_crew_workers add column inscription text;
update private.titan_crew_workers set inscription = 'Pierre à pierre' where user_id = pg_temp.w('a');
update private.atlas_works set inscription = null, inscribed_by = null where id = (select id from qa_is where k = 'work');
insert into public.titan_user_blocks(blocker_id, blocked_id) values (pg_temp.w('d'), pg_temp.w('a'));
delete from public.friendships where user_id_2 = pg_temp.w('e');
delete from public.guild_members where user_id = pg_temp.w('c');
insert into public.guild_members(guild_id, user_id) select i.id, pg_temp.w(x) from qa_is i, unnest(array['e', 'f']) x where i.k = 'crew';
update private.titan_content_reports set status = 'hidden' where target_id = (select id from qa_is where k = 'reply');
alter table public.guild_members enable trigger user;
alter table public.friendships enable trigger user;
alter table public.titan_user_blocks enable trigger user;
\ir ../../supabase/migrations/20270105210100_community_crew.sql
do $$
declare v_work uuid := (select id from qa_is where k = 'work'); v_outing uuid := (select id from qa_is where k = 'outing'); r jsonb;
begin
  assert (select array_agg(q.n order by q.n) from private.titan_outing_guests g join qa_who q on q.id = g.user_id where g.outing_id = v_outing) = array['a', 'b'], 'someone who blocked, or who is no longer a relation, does not keep the place of an outing';
  assert not exists (select 1 from private.titan_crew_invites where user_id in (pg_temp.w('d'), pg_temp.w('e'), pg_temp.w('f'))), 'nor an invitation; who joined is no longer invited';
  assert not exists (select 1 from private.titan_crew_invites where user_id = pg_temp.w('g')), 'nor the invitation of somebody who left the group';
  assert not exists (select 1 from private.titan_session_proposals where to_id in (pg_temp.w('d'), pg_temp.w('e'))), 'nor a proposal';
  assert (select array_agg(q.n order by q.n) from private.titan_crew_workers k join qa_who q on q.id = k.user_id where k.work_id = v_work and k.left_day is null) = array['a', 'b', 'e', 'f'], 'who left no longer builds, who joined does';
  assert (select left_day is not null from private.titan_crew_workers where work_id = v_work and user_id = pg_temp.w('c')), 'the part of someone who left is closed, not erased';
  assert (select goal from private.atlas_works where id = v_work) <= 12, 'the goal never rises';
  assert (select inscription = 'Pierre à pierre' and inscribed_by = pg_temp.w('a') from private.atlas_works where id = v_work), 'the inscription is back, with its author';
  assert not exists (select 1 from pg_attribute where attrelid = 'private.titan_crew_workers'::regclass and attname = 'inscription' and not attisdropped), 'and waits nowhere else';
  assert (select hidden from private.titan_moment_replies where id = (select id from qa_is where k = 'reply')), 'a reply hidden by the moderation does not come back';
  perform pg_temp.be('d'); assert public.titan_outings_v1() = '[]', 'the person who blocked sees nothing';
  perform pg_temp.be('b'); r := public.titan_crew_v1(); assert (r #>> '{crew,count}')::int = 4 and r #>> '{crew,work,inscription}' is not null, 'the Cordée answers: ' || r::text;
  perform pg_temp.be('a'); perform public.delete_own_account(); perform pg_temp.be('');
  assert not exists (select 1 from private.atlas_works where inscription is not null and id = v_work), 'the words go with the account';
end $$;
rollback;
