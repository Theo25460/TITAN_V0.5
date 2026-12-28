-- Blocking holds in a team and in a coach follow-up, and a suspended account runs no club
-- (supabase/migrations/20261226000100_block_and_suspension.sql). Synthetic identities, full rollback. Never run on production.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
grant select on qa_who to authenticated;
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text, true) $f$;
create function pg_temp.said(p_sql text) returns text language plpgsql as $f$ begin execute p_sql; return 'done'; exception when others then return sqlerrm; end $f$;
insert into qa_who(n) select unnest(array['ana', 'bob', 'cat', 'dan', 'eve', 'fay', 'gus']);
insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who;
set local session_replication_role = replica; -- the guard of the profile would keep the first name
update public.profiles p set username = 'Nom ' || q.n, created_at = now() - interval '40 days' from qa_who q where q.id = p.id;
set local session_replication_role = origin;

-- 1. A team. Ana blocks Bob: neither sees the other, Cat still sees both, and the total of the team does not move.
do $$ declare g uuid; begin
  insert into public.guilds(name, owner_id, code) values ('QA', pg_temp.w('cat'), 'G-QABLOC') returning id into g;
  insert into public.guild_members(guild_id, user_id, role) select g, id, case n when 'cat' then 'owner' else 'member' end from qa_who where n in ('ana', 'bob', 'cat');
  insert into public.guild_messages(guild_id, sender_id, sender_name, content) select g, id, 'Nom ' || n, 'mot de ' || n from qa_who where n in ('ana', 'bob', 'cat');
  insert into public.training_logs(user_id, sport, val, unit, xp, date, details)
    select id, 'running', 5, 'km', 1, now(), '{"serverReward":true,"effort":{"effort_minutes":30}}' from qa_who where n in ('ana', 'bob', 'cat');
end $$;
create function pg_temp.team(p text) returns text language plpgsql as $f$ declare a text; b text; c text; begin
  perform pg_temp.be(p);
  select string_agg(q.n, ' ' order by q.n) into a from jsonb_array_elements(public.titan_guild_week() -> 'members') m join qa_who q on q.id = (m ->> 'id')::uuid;
  select string_agg(q.n, ' ' order by q.n) into b from jsonb_array_elements(public.titan_get_my_guild() -> 'members') m join qa_who q on q.id = (m ->> 'id')::uuid;
  assert a is not distinct from b, format('two lists of the same team: %s, %s', a, b);
  select string_agg(split_part(m ->> 'content', ' ', 3), ' ' order by m ->> 'content') into b from jsonb_array_elements(public.titan_get_my_guild() -> 'messages') m;
  select string_agg(split_part(m.content, ' ', 3), ' ' order by m.content) into c from public.titan_list_guild_messages() m;
  assert b is not distinct from c, format('two lists of the same messages: %s, %s', b, c);
  return concat_ws(' | ', a, b); end $f$;
-- What the tables themselves give to the application, under their policies.
create function pg_temp.rows(p text) returns text language plpgsql as $f$ declare v text; begin
  perform pg_temp.be(p); set local role authenticated;
  select concat_ws(' | ', (select string_agg(q.n, ' ' order by q.n) from public.guild_members m join qa_who q on q.id = m.user_id),
    (select string_agg(split_part(m.content, ' ', 3), ' ' order by m.content) from public.guild_messages m)) into v;
  reset role; return v; end $f$;
do $$ declare v_before jsonb; v_after jsonb; k text; v text; begin
  assert pg_temp.team('ana') = 'ana bob cat | ana bob cat', 'before a block everybody is there: ' || pg_temp.team('ana');
  perform pg_temp.be('ana'); v_before := public.titan_guild_week();
  perform public.titan_block_user(pg_temp.w('bob'), 'qa');
  v_after := public.titan_guild_week();
  assert (v_before ->> 'minutes')::numeric > 0 and v_after - 'members' = v_before - 'members', format('the effort of the team is the same: %s, %s', v_before - 'members', v_after - 'members');
  assert public.titan_get_my_guild() ->> 'weekSessions' = '3', 'the sessions of the team are the same';
  for k, v in select * from (values ('ana', 'ana cat | ana cat'), ('bob', 'bob cat | bob cat'), ('cat', 'ana bob cat | ana bob cat')) x loop
    assert pg_temp.team(k) = v, format('%s reads the team: %s', k, pg_temp.team(k));
    assert pg_temp.rows(k) = v, format('%s reads the tables: %s', k, pg_temp.rows(k));
  end loop;
  -- Nothing tells the person: they still write, and the others read them.
  perform pg_temp.be('bob'); perform public.titan_send_guild_message('encore moi');
  assert public.titan_get_my_guild() ->> 'messages' like '%encore moi%', 'the blocked person writes as before';
  perform pg_temp.be('cat'); assert public.titan_get_my_guild() ->> 'messages' like '%encore moi%', 'the team reads it';
  perform pg_temp.be('ana');
  assert public.titan_get_my_guild() ->> 'messages' not like '%encore moi%' and public.titan_social_overview() ->> 'guild' not like '%Nom bob%', 'the one who blocks does not';
  perform public.titan_unblock_user(pg_temp.w('bob'));
  assert public.titan_guild_week() = v_before, 'unblocking gives everything back';
  assert not has_function_privilege('anon', 'private.titan_my_blocks()', 'EXECUTE'), 'a visitor asks for nothing';
end $$;

-- 2. A coach follow-up ends as when either side ends it, whoever blocks. Nothing is erased, and unblocking does not start it again.
do $$ declare v_ana uuid; v_eve uuid; v_other uuid; r record; v text; begin
  insert into public.coach_links(coach_id, athlete_id, since_date) values (pg_temp.w('dan'), pg_temp.w('ana'), current_date - 30) returning id into v_ana;
  insert into public.coach_links(coach_id, athlete_id, since_date) values (pg_temp.w('dan'), pg_temp.w('eve'), current_date - 30) returning id into v_eve;
  insert into public.coach_links(coach_id, athlete_id, since_date) values (pg_temp.w('dan'), pg_temp.w('fay'), current_date - 30) returning id into v_other;
  insert into public.coach_assignments(link_id, title, sport, planned_date) values (v_ana, 'Proposée', 'running', current_date + 1);
  perform pg_temp.be('ana'); perform public.titan_block_user(pg_temp.w('dan'), 'qa');
  perform pg_temp.be('dan'); perform public.titan_block_user(pg_temp.w('eve'), 'qa');
  for r in select * from public.coach_links where id in (v_ana, v_eve) loop assert r.revoked_at is not null and r.revision = 2, 'a block ends the follow-up'; end loop;
  assert (select revoked_at is null and revision = 1 from public.coach_links where id = v_other), 'the other follow-ups go on';
  assert (select count(*) = 1 from public.coach_assignments where link_id = v_ana and status = 'proposed'), 'what was proposed is kept';
  v := pg_temp.said(format('select public.titan_coach_portal(''sessions'', %L)', jsonb_build_object('link_id', v_ana, 'to_date', current_date)));
  assert v = 'SHARING_UNAVAILABLE', 'the coach reads nothing more: ' || v;
  assert (public.titan_coach_portal('snapshot') ->> 'links') not like '%' || v_ana || '%', 'the follow-up leaves the list of the coach';
  -- Blocked again on a pair that still had a follow-up: it ends too.
  update public.coach_links set revoked_at = null where id = v_ana;
  perform pg_temp.be('ana'); perform public.titan_block_user(pg_temp.w('dan'), 'qa');
  assert (select revoked_at is not null from public.coach_links where id = v_ana), 'blocking again ends it';
end $$;
do $$ declare v_token text := repeat('ab', 24); v text; begin
  insert into private.coach_invites(coach_id, token_hash) values (pg_temp.w('dan'), encode(extensions.digest(v_token, 'sha256'), 'hex'));
  perform pg_temp.be('fay'); assert public.titan_coach_portal('preview', jsonb_build_object('token', v_token)) ->> 'coach_name' = 'Nom dan', 'an invitation opens for somebody else';
  foreach v in array array['ana', 'eve'] loop
    perform pg_temp.be(v);
    assert pg_temp.said(format('select public.titan_coach_portal(''preview'', %L)', jsonb_build_object('token', v_token))) = 'INVITE_UNAVAILABLE', v || ': no invitation between two people one of whom blocked the other';
    assert pg_temp.said(format('select public.titan_coach_portal(''accept'', %L)', jsonb_build_object('token', v_token, 'consent', true, 'since_date', current_date))) = 'INVITE_UNAVAILABLE', v || ': none to accept either';
  end loop;
  perform pg_temp.be('ana'); perform public.titan_unblock_user(pg_temp.w('dan'));
  assert public.titan_coach_portal('preview', jsonb_build_object('token', v_token)) ->> 'coach_name' = 'Nom dan', 'once unblocked, an invitation can be read again';
  assert not exists (select 1 from public.coach_links where athlete_id = pg_temp.w('ana') and revoked_at is null), 'and nothing is shared before it is accepted';
end $$;

-- 3. A suspended account runs no club: it changes nothing, it can leave, and it takes over from nobody while somebody else can.
create function pg_temp.club(p_name text, p_people text[]) returns uuid language plpgsql as $f$ declare v uuid; k text; i integer := 0; begin
  insert into private.titan_clubs(name, join_code, created_by) values (p_name, private.titan_club_code(), pg_temp.w(p_people[1])) returning id into v;
  foreach k in array p_people loop
    insert into private.titan_club_members(club_id, user_id, role, joined_at) values (v, pg_temp.w(k), case i when 0 then 'admin' else 'member' end, now() - interval '30 days' + i * interval '1 day');
    i := i + 1;
  end loop;
  return v; end $f$;
create function pg_temp.suspend(p text, p_on boolean) returns void language plpgsql as $f$ begin
  set local session_replication_role = replica; update public.profiles set is_suspended = p_on where id = pg_temp.w(p); set local session_replication_role = origin; end $f$;
do $$ declare c uuid; a uuid; q text; v text; begin
  c := pg_temp.club('Règles', array['gus', 'fay', 'cat']);
  insert into private.titan_club_announcements(club_id, author_id, body) values (c, pg_temp.w('fay'), 'Une annonce') returning id into a;
  perform pg_temp.suspend('gus', true); perform pg_temp.be('gus');
  foreach q in array array[
    format('select public.titan_club_announce_v1(%L, %L)', c, 'Bonjour'), format('select public.titan_club_announce_remove_v1(%L)', a),
    format('select public.titan_club_set_v1(%L, %L, null, true, true)', c, 'Autre nom'), format('select public.titan_club_goal_set_v1(%L, 600)', c),
    format('select public.titan_club_member_remove_v1(%L, %L)', c, pg_temp.w('fay')),
    format('select public.titan_club_match_act_v1(%L, ''refuse'')', c), format('select public.titan_club_match_act_v1(%L, ''stop'')', c),
    format('select public.titan_club_season_act_v1(%L, ''stop'')', c),
    format('select public.titan_club_agenda_act_v1(%L, ''cancel_series'')', c), format('select public.titan_club_agenda_act_v1(%L, ''cancel'')', c)] loop
    v := pg_temp.said(q); assert v = 'ACCOUNT_SUSPENDED', format('%s: %s', q, v);
  end loop;
  assert (select name = 'Règles' and weekly_goal is null and not discoverable from private.titan_clubs where id = c), 'the club has not moved';
  assert (select count(*) = 3 from private.titan_club_members where club_id = c) and (select removed_at is null from private.titan_club_announcements where id = a), 'nor its people, nor its announcements';
  -- A member who is not an admin and an account in order hear what they heard before.
  perform pg_temp.be('fay'); assert pg_temp.said(format('select public.titan_club_announce_v1(%L, %L)', c, 'Bonjour')) = 'ADMIN_REQUIRED', 'a member is told the same thing';
  perform pg_temp.suspend('gus', false); perform pg_temp.be('gus');
  assert pg_temp.said(format('select public.titan_club_announce_v1(%L, %L)', c, 'Bonjour')) = 'done', 'no longer suspended, the account runs its club again';
  -- Fay joined before Cat, but is suspended: Cat takes over.
  perform pg_temp.suspend('fay', true); assert public.titan_club_leave_v1(c), 'the one who ran it leaves';
  assert (select string_agg(q.n, ' ') = 'cat' from private.titan_club_members m join qa_who q on q.id = m.user_id where m.club_id = c and m.role = 'admin'), 'the first member in order takes over';
  -- Nobody else: the club is not lost, and waits for them.
  c := pg_temp.club('Seule', array['gus', 'fay']); perform public.titan_club_leave_v1(c);
  assert (select m.role = 'admin' and k.archived_at is null from private.titan_club_members m join private.titan_clubs k on k.id = m.club_id where m.club_id = c), 'a club with one suspended member is kept';
  perform pg_temp.be('fay'); assert public.titan_club_leave_v1(c), 'a suspended account can leave';
end $$;
rollback;
