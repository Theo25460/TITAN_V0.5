-- Reports: how long they are kept, and what is left of them when an account is erased (supabase/migrations/20270105240100_report_retention.sql).
-- The three queues that keep a text: a player or a content, a guild message, a club. Synthetic identities, full rollback. Never run on production.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
delete from private.titan_content_reports; delete from private.titan_guild_message_reports; delete from private.titan_club_reports;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text, true) $f$;
-- Everything the three tables hold, to look for a person in it.
create function pg_temp.said() returns text language sql as $f$
  select concat((select string_agg(to_jsonb(r)::text, ' ') from private.titan_content_reports r), (select string_agg(to_jsonb(r)::text, ' ') from private.titan_guild_message_reports r),
    (select string_agg(to_jsonb(r)::text, ' ') from private.titan_club_reports r)) $f$;
-- léo and max are reported; ana and tom report; adm decides.
insert into qa_who(n) values ('leo'), ('max'), ('ana'), ('tom'), ('adm');
insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who;
update public.profiles p set username = 'Nom ' || q.n, created_at = now() - interval '5 days' from qa_who q where q.id = p.id;
update public.profiles set role = 'admin' where id = pg_temp.w('adm');

do $$
declare k text; v_guild uuid; v_club uuid; v_gone uuid; v_max uuid; r jsonb; n integer; ok boolean;
begin
  insert into public.titan_moments(id, user_id, kind, title, visibility) values
    ('00000000-0000-4000-8000-0000000a0001', pg_temp.w('leo'), 'session', 'Texte de leo', 'friends'), ('00000000-0000-4000-8000-0000000a0002', pg_temp.w('max'), 'session', 'Texte de max', 'friends'),
    ('00000000-0000-4000-8000-0000000a0003', pg_temp.w('max'), 'session', 'Ancien texte de max', 'friends');
  insert into public.guilds(name, code, owner_id) values ('Guilde', 'G-QA24', pg_temp.w('ana')) returning id into v_guild;
  insert into private.titan_clubs(name, join_code, created_by) values ('Club', 'QACLUB24', pg_temp.w('adm')) returning id into v_club;
  -- Two people report both players, a Moment, a message and a club; every explanation is signed, to find it again.
  foreach k in array array['ana', 'tom'] loop
    perform pg_temp.be(k);
    perform public.titan_content_report_v1('profile', pg_temp.w('leo'), null, 'other', 'Mot de ' || k || ' sur leo');
    perform public.titan_content_report_v1('profile', pg_temp.w('max'), null, 'other', 'Mot de ' || k || ' sur max');
    perform public.titan_content_report_v1('moment', null, '00000000-0000-4000-8000-0000000a0001', 'spam', 'Mot de ' || k || ' sur leo');
    perform public.titan_content_report_v1('moment', null, '00000000-0000-4000-8000-0000000a0002', 'spam', 'Mot de ' || k || ' sur max');
    insert into private.titan_guild_message_reports(guild_id, sender_id, sender_name, content, reporter_id, reason, details) values
      (v_guild, pg_temp.w('leo'), 'Nom leo', 'Texte de leo', pg_temp.w(k), 'other', 'Mot de ' || k || ' sur leo'), (v_guild, pg_temp.w('max'), 'Nom max', 'Texte de max', pg_temp.w(k), 'other', 'Mot de ' || k || ' sur max');
    insert into private.titan_club_reports(club_id, reporter_id, reason, details) values (v_club, pg_temp.w(k), 'other', 'Mot de ' || k || ' sur le club');
  end loop;
  -- One report of each queue is already decided, with a note of the team.
  perform pg_temp.be('tom'); perform public.titan_content_report_v1('moment', null, '00000000-0000-4000-8000-0000000a0003', 'spam', 'Mot de tom sur max');
  perform pg_temp.be('adm');
  perform public.titan_content_report_resolve_v1((select id from private.titan_content_reports where target_id = '00000000-0000-4000-8000-0000000a0003'), 'dismiss', 'Vu avec tom');
  insert into private.titan_guild_message_reports(guild_id, sender_id, sender_name, content, reporter_id, reason, details, status, handled_at, note)
    values (v_guild, pg_temp.w('max'), 'Nom max', 'Ancien texte de max', pg_temp.w('tom'), 'other', 'Mot de tom sur max', 'dismissed', now(), 'Vu avec tom');

  -- 1. The two reported people leave, one after the other.
  delete from auth.users where id = pg_temp.w('leo');
  assert pg_temp.said() !~ ('leo|' || pg_temp.w('leo')), 'the first erased account leaves a name, a text or an id: ' || pg_temp.said();
  assert pg_temp.said() ~ 'Texte de max' and pg_temp.said() ~ 'Mot de ana sur max', 'the reports about somebody else are whole';
  -- The team still reads the queue, and still sees which reports are about the same person.
  r := public.titan_content_reports_admin_list_v1();
  assert jsonb_array_length(r) = 8 and (select count(*) from jsonb_array_elements(r) x where x ->> 'snapshot' is null) = 4, 'eight open reports, four about someone who left: ' || r::text;
  assert (select count(*) from jsonb_array_elements(r) x where (x ->> 'sameTarget')::int = 2) = 8, 'the reports about one person stay together: ' || r::text;
  select (x ->> 'id')::uuid into v_gone from jsonb_array_elements(r) x where x ->> 'kind' = 'profile' and x ->> 'snapshot' is null limit 1;
  v_max := pg_temp.w('max');
  delete from auth.users where id = v_max;
  assert not exists (select 1 from auth.users where id = v_max), 'the second reported account is erased too';
  assert pg_temp.said() !~ ('max|' || v_max), 'the second erased account leaves a name, a text or an id: ' || pg_temp.said();

  -- 2. Every report still open can be decided: together for one person, never with those of another.
  perform public.titan_content_report_resolve_v1(v_gone, 'hide', 'Compte parti');
  assert (select count(*) from private.titan_content_reports where kind = 'profile' and status = 'hidden') = 2 and (select count(*) from private.titan_content_reports where kind = 'profile' and status = 'open') = 2, 'only the reports about the first person are closed';
  for v_gone in select id from private.titan_content_reports where status = 'open' loop
    if exists (select 1 from private.titan_content_reports where id = v_gone and status = 'open') then perform public.titan_content_report_resolve_v1(v_gone, 'hide', null); end if;
  end loop;
  for v_gone in select id from private.titan_guild_message_reports where status = 'open' loop perform public.titan_guild_message_report_resolve_v1(v_gone, 'hide_message', null); end loop;
  assert jsonb_array_length(public.titan_content_reports_admin_list_v1()) = 0 and jsonb_array_length(public.titan_guild_message_reports_admin_list_v1()) = 0, 'both queues are empty';
  assert (select count(*) from public.profiles where username = 'Agent') = 0, 'no name of anybody else is touched';
end $$;

-- 3. The person who reported leaves. Their id and their words go. A text the team has not read yet is somebody else's: it stays until the decision.
do $$
declare v_guild uuid := (select id from public.guilds where code = 'G-QA24');
begin
  insert into qa_who(n) values ('eva'); insert into auth.users(id, raw_user_meta_data) values (pg_temp.w('eva'), '{}');
  perform set_config('request.jwt.claims', '', true);
  update public.profiles set username = 'Nom eva' where id = pg_temp.w('eva');
  insert into public.titan_moments(id, user_id, kind, title, visibility) values ('00000000-0000-4000-8000-0000000a0004', pg_temp.w('eva'), 'session', 'Texte de eva', 'friends'), ('00000000-0000-4000-8000-0000000a0005', pg_temp.w('eva'), 'session', 'Ancien texte de eva', 'friends');
  perform pg_temp.be('tom');
  perform public.titan_content_report_v1('moment', null, '00000000-0000-4000-8000-0000000a0004', 'spam', 'Mot de tom sur eva');
  perform public.titan_content_report_v1('moment', null, '00000000-0000-4000-8000-0000000a0005', 'spam', 'Mot de tom sur eva');
  insert into private.titan_guild_message_reports(guild_id, sender_id, sender_name, content, reporter_id, reason, details, status, handled_at) values
    (v_guild, pg_temp.w('eva'), 'Nom eva', 'Texte de eva', pg_temp.w('tom'), 'other', 'Mot de tom sur eva', 'open', null), (v_guild, pg_temp.w('eva'), 'Nom eva', 'Ancien texte de eva', pg_temp.w('tom'), 'other', 'Mot de tom sur eva', 'dismissed', now());
  perform pg_temp.be('adm');
  perform public.titan_content_report_resolve_v1((select id from private.titan_content_reports where target_id = '00000000-0000-4000-8000-0000000a0005'), 'dismiss', 'Vu avec tom');
  delete from auth.users where id = pg_temp.w('tom');
  assert pg_temp.said() !~ ('tom|' || pg_temp.w('tom')), 'the person who reported leaves an id or a word: ' || pg_temp.said();
  assert (select count(*) from private.titan_club_reports where status = 'open' and details = 'Mot de ana sur le club') = 1 and (select count(*) from private.titan_club_reports where status = 'open') = 2, 'the reports of the club stay open, the words of the other person too';
  assert (select array_agg(snapshot order by snapshot) from private.titan_content_reports where target_user = pg_temp.w('eva')) = array['Texte de eva', null], 'the text to judge stays, the decided one is emptied';
  assert (select array_agg(content order by content) from private.titan_guild_message_reports where sender_id = pg_temp.w('eva')) = array['Texte de eva', null], 'the same for a guild message';
  assert (public.titan_content_reports_admin_list_v1()) #>> '{0,snapshot}' = 'Texte de eva', 'the team reads it';
end $$;

-- 4. The weekly purge erases several accounts in one statement: one had reported another, a third had decided, in every order. Same result.
do $$
declare k text; v_guild uuid := (select id from public.guilds where code = 'G-QA24'); v_club uuid := (select id from private.titan_clubs where join_code = 'QACLUB24');
begin
  perform set_config('request.jwt.claims', '', true);
  foreach k in array array['un', 'deux', 'trois'] loop
    insert into qa_who(n) values ('lot_' || k); insert into auth.users(id, raw_user_meta_data) values (pg_temp.w('lot_' || k), '{}');
  end loop;
  foreach k in array array['open', 'decided'] loop
    insert into private.titan_content_reports(kind, target_user, target_id, snapshot, reporter_id, reason, details, status, handled_by, handled_at, note)
      select 'moment', pg_temp.w(x.who), gen_random_uuid(), 'Texte de ' || x.who, pg_temp.w(x.by), 'other', 'Mot de ' || x.by, case k when 'open' then k else 'dismissed' end, pg_temp.w(x.judge), now(), 'Note lot_'
        from (values ('lot_un', 'lot_deux', 'lot_trois'), ('lot_deux', 'lot_trois', 'lot_un'), ('lot_trois', 'lot_un', 'lot_deux'), ('lot_un', 'lot_trois', 'lot_deux'), ('lot_deux', 'lot_un', 'lot_trois'), ('lot_trois', 'lot_deux', 'lot_un')) x(who, by, judge);
    insert into private.titan_guild_message_reports(guild_id, sender_id, sender_name, content, reporter_id, reason, details, status, handled_by, handled_at, note)
      select v_guild, pg_temp.w(x.who), 'Nom ' || x.who, 'Texte de ' || x.who, pg_temp.w(x.by), 'other', 'Mot de ' || x.by, case k when 'open' then k else 'dismissed' end, pg_temp.w(x.judge), now(), 'Note lot_'
        from (values ('lot_un', 'lot_deux', 'lot_trois'), ('lot_deux', 'lot_trois', 'lot_un'), ('lot_trois', 'lot_un', 'lot_deux'), ('lot_un', 'lot_trois', 'lot_deux'), ('lot_deux', 'lot_un', 'lot_trois'), ('lot_trois', 'lot_deux', 'lot_un')) x(who, by, judge);
  end loop;
  insert into private.titan_club_reports(club_id, reporter_id, reason, details, status, handled_by, handled_at, note)
    select v_club, pg_temp.w(x.by), 'other', 'Mot de ' || x.by, 'dismissed', pg_temp.w(x.judge), now(), 'Note lot_' from (values ('lot_un', 'lot_trois'), ('lot_trois', 'lot_un')) x(by, judge);
  delete from auth.users where id in (select id from qa_who where n like 'lot\_%');
  assert pg_temp.said() !~ 'lot_' and not exists (select 1 from qa_who where n like 'lot\_%' and pg_temp.said() ~ id::text), 'several accounts erased together leave something: ' || pg_temp.said();
end $$;

-- 5. Two reports by one person whose targets have left are two reports.
do $$
begin
  insert into private.titan_content_reports(kind, target_user, snapshot, reporter_id, reason) values ('profile', pg_temp.w('eva'), 'x', pg_temp.w('ana'), 'other'), ('profile', pg_temp.w('adm'), 'x', pg_temp.w('ana'), 'other');
  update private.titan_content_reports set target_user = null where reporter_id = pg_temp.w('ana') and kind = 'profile' and status = 'open';
end $$;

-- 6. Twelve months after the decision a report goes. One nobody has decided never does, however old.
do $$
declare v_counts jsonb; t text;
begin
  delete from private.titan_content_reports; delete from private.titan_guild_message_reports; delete from private.titan_club_reports;
  insert into private.titan_content_reports(kind, reason, status, created_at, handled_at) values
    ('moment', 'other', 'hidden', now() - interval '3 years', now() - interval '11 months'), ('moment', 'other', 'dismissed', now() - interval '13 months', now() - interval '13 months'), ('moment', 'other', 'open', now() - interval '3 years', null);
  insert into private.titan_guild_message_reports(reason, status, created_at, handled_at) values
    ('other', 'message_hidden', now() - interval '3 years', now() - interval '11 months'), ('other', 'dismissed', now() - interval '13 months', now() - interval '13 months'), ('other', 'open', now() - interval '3 years', null);
  insert into private.titan_club_reports(club_id, reason, status, created_at, handled_at) select c.id, 'other', x.status, now() - interval '3 years', x.at from (select id from private.titan_clubs limit 1) c,
    (values ('club_archived', now() - interval '11 months'), ('dismissed', now() - interval '13 months'), ('open', null)) x(status, at);
  v_counts := private.titan_purge_expired_data_v1();
  assert v_counts @> '{"content_reports": 1, "guild_message_reports": 1, "club_reports": 1}', 'one report of each queue has outlived its rule: ' || v_counts::text;
  foreach t in array array['titan_content_reports', 'titan_guild_message_reports', 'titan_club_reports'] loop
    execute format('select string_agg(case when status = %L then status else %L end, %L order by status = %L) from private.%I', 'open', 'decided', ' ', 'open', t) into t;
    assert t = 'decided open', 'the recent decision and the open report stay: ' || t;
  end loop;
end $$;
rollback;
