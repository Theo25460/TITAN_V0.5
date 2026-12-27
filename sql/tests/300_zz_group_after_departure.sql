-- A group once somebody has left: a club always has somebody to run it, the automatic lines of a guild name nobody, and a relay holds nobody back
-- (supabase/migrations/20270105260100_group_departure.sql). Synthetic identities, full rollback. Never run on production.
begin;
do $$ begin assert current_database() like 'titan\_test\_%', 'disposable database required'; end $$;
create temporary table qa_who (n text primary key, id uuid not null default gen_random_uuid());
create function pg_temp.w(p text) returns uuid language sql as $f$ select id from qa_who where n = p $f$;
create function pg_temp.be(p text) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.w(p), 'role', 'authenticated')::text, true) $f$;
insert into qa_who(n) select unnest(array['ana', 'tom', 'leo', 'max', 'zoe', 'ida', 'bob', 'kim', 'lou', 'sam', 'eva', 'ugo']);
insert into auth.users(id, raw_user_meta_data) select id, '{}' from qa_who;
set local session_replication_role = replica; -- the guard of the profile would keep the first name and the first credits
update public.profiles p set username = 'Nom ' || q.n, credits = 90000, created_at = now() - interval '40 days' from qa_who q where q.id = p.id;
set local session_replication_role = origin;
do $$ begin assert (select count(*) = 12 from public.profiles p join qa_who q using (id) where p.username = 'Nom ' || q.n), 'twelve people with a name to look for'; end $$;
-- A club and its people, in the order they came; « * » marks who runs it.
create function pg_temp.club(p_name text, p_people text[]) returns uuid language plpgsql as $f$
declare v uuid; k text; i integer := 0; begin
  insert into private.titan_clubs(name, join_code, created_by, discoverable) values (p_name, private.titan_club_code(), pg_temp.w(ltrim(p_people[1], '*')), true) returning id into v;
  foreach k in array p_people loop
    i := i + 1;
    insert into private.titan_club_members(club_id, user_id, role, joined_at) values (v, pg_temp.w(ltrim(k, '*')), case when k like '*%' then 'admin' else 'member' end, now() - interval '30 days' + i * interval '1 day');
  end loop;
  return v; end $f$;
create function pg_temp.state(p_name text) returns text language sql as $f$
  select concat_ws(' ', (select string_agg(q.n || case when m.role = 'admin' then '*' else '' end, ' ' order by m.joined_at) from private.titan_club_members m join qa_who q on q.id = m.user_id where m.club_id = c.id),
    case when c.archived_at is not null then '(archived)' end) from private.titan_clubs c where c.name = p_name $f$;

-- 1. Clubs, when an account is erased: the rule of titan_club_leave_v1. Every case, then what it must give.
do $$
declare r jsonb; v text; v_expected text := 'Both: leo* max | Left alone: (archived) | Nobody ran it: max zoe | One statement: zoe* | Only one ran it: tom* max | Whole: (archived)';
begin
  perform pg_temp.club('Only one ran it', array['*ana', 'tom', 'max']);
  perform pg_temp.club('Both', array['*ana', '*leo', 'max']);
  perform pg_temp.club('Left alone', array['*ana']);
  perform pg_temp.club('One statement', array['*ida', 'bob', 'zoe']);
  perform pg_temp.club('Whole', array['*ida', 'bob']);
  -- A club nobody ran already: a member who leaves does not decide who runs it.
  perform pg_temp.club('Nobody ran it', array['bob', 'max', 'zoe']);
  delete from auth.users where id = pg_temp.w('ana');
  delete from auth.users where id in (pg_temp.w('ida'), pg_temp.w('bob'));
  select string_agg(c.name || ': ' || pg_temp.state(c.name), ' | ' order by c.name) into v from private.titan_clubs c where c.name in ('Only one ran it', 'Both', 'Left alone', 'One statement', 'Whole', 'Nobody ran it');
  assert v = v_expected, 'clubs after an erased account: ' || coalesce(v, 'none');
  perform pg_temp.be('kim'); r := public.titan_club_discover_v1();
  assert r::text not like '%Left alone%' and r::text not like '%Whole%', 'an empty club is not proposed any more';
end $$;

-- 2. Clubs, when somebody leaves or is removed: nothing changes for them.
do $$
declare a uuid; b uuid; c uuid; v text;
begin
  a := pg_temp.club('Leaves', array['*kim', 'lou', 'sam']); b := pg_temp.club('Leaves last', array['*kim']); c := pg_temp.club('Removed', array['*kim', 'lou', 'sam']);
  perform pg_temp.be('kim'); perform public.titan_club_member_remove_v1(c, pg_temp.w('lou'));
  assert public.titan_club_leave_v1(a) and public.titan_club_leave_v1(b) and not public.titan_club_leave_v1(b), 'leaving says yes once';
  perform pg_temp.be('sam'); assert public.titan_club_leave_v1(a), 'a member leaves';
  v := concat_ws(' | ', pg_temp.state('Leaves'), pg_temp.state('Leaves last'), pg_temp.state('Removed'));
  assert v = 'lou* | (archived) | kim* sam', 'clubs after a departure: ' || v;
  delete from private.titan_clubs where id = c;   -- a club deleted with its people asks for nobody
end $$;

-- 3. Guilds: the automatic lines name nobody, whoever founds, joins or is erased. The weekly target is still written down.
do $$
declare v_code text; v_log jsonb;
begin
  perform pg_temp.be('eva'); v_code := public.titan_create_guild('Guilde QA', 'Devise') ->> 'code';
  perform pg_temp.be('ugo'); assert (public.titan_join_guild(v_code) ->> 'code') = v_code, 'ugo is in the guild';
  perform pg_temp.be('eva'); perform public.titan_set_guild_target(7);
  select chat_history into v_log from public.guilds where code = v_code;
  assert v_log::text not like '%Nom %', 'the lines of a guild name somebody: ' || v_log::text;
  assert v_log = '["Objectif hebdo ajuste a 7 seances."]', 'the lines of a guild: ' || v_log::text;
  delete from auth.users where id = pg_temp.w('eva');
  assert (select g.owner_id = pg_temp.w('ugo') and to_jsonb(g)::text not like '%Nom %' from public.guilds g where g.code = v_code), 'the guild goes on without a name';
end $$;

-- 4. Relays: whoever made the challenge, opened the relay and still holds it can be erased, by the administration as by the purge of old accounts.
do $$
declare v_id uuid := gen_random_uuid(); r record;
begin
  set local session_replication_role = replica;   -- the situation, without the days it takes to get there
  insert into public.titan_challenges(id, creator_id, title, metric, target, kind, route, pace, starts_at, ends_at)
    values (v_id, pg_temp.w('max'), 'Relais QA', 'pitches', 5, 'cordee', 'aube', 'reguliere', now(), now() + interval '7 days');
  insert into private.titan_cordee_relays(challenge_id, step, opened_by, opened_day, opened_at, holder_id) values (v_id, 'sentinelle', pg_temp.w('max'), current_date, now(), pg_temp.w('max'));
  set local session_replication_role = origin;
  -- The order in which the keys of a row are cleared depends on the age of the database: what counts is when the last one is checked.
  for r in select c.conrelid::regclass as t, c.condeferrable and c.condeferred as last from pg_constraint c
    where c.contype = 'f' and c.conrelid in ('private.titan_cordee_relays'::regclass, 'private.titan_cordee_relay_turns'::regclass) and c.confrelid = 'public.titan_challenges'::regclass loop
    assert r.last, format('%s: the challenge is checked before every place of the row is cleared', r.t);
  end loop;
end $$;

-- 5. What was already there. In a guild: only the two automatic lines go, the rest stays in its order. No club is touched: that is decided by a person.
insert into public.guilds(name, code, owner_id, chat_history) values
  ('Ancienne', 'G-QA32', pg_temp.w('lou'), '["Nom sam a rejoint la guilde.", "Objectif hebdo ajuste a 4 seances.", {"auteur": "x", "texte": "Nom sam a rejoint la guilde."}, "Samedi au parc", "Avec Nom sam et tous les autres on se dit que Nom lou a fonde une belle guilde.", "Nom lou a fonde Ancienne."]'),
  ('Muette', 'G-QA33', pg_temp.w('sam'), null);
do $$ begin perform pg_temp.club('Waiting', array['lou', 'sam']); insert into private.titan_clubs(name, join_code) values ('Waiting, empty', private.titan_club_code()); end $$;
create temporary table qa_before as select id, updated_at, chat_history from public.guilds;
\ir ../../supabase/migrations/20270105260100_group_departure.sql
do $$
declare v text;
begin
  select chat_history::text into v from public.guilds where code = 'G-QA32';
  assert v::jsonb = '["Objectif hebdo ajuste a 4 seances.", {"auteur": "x", "texte": "Nom sam a rejoint la guilde."}, "Samedi au parc", "Avec Nom sam et tous les autres on se dit que Nom lou a fonde une belle guilde."]', 'the lines left in a guild: ' || v;
  assert (select count(*) from public.guilds g join qa_before b using (id) where g.chat_history is distinct from b.chat_history or g.updated_at <> b.updated_at) = 1, 'the other guilds are not touched';
  assert pg_temp.state('Waiting') = 'lou sam' and pg_temp.state('Waiting, empty') = '', 'a club that waited for somebody still waits';
  assert private.titan_club_successor((select id from private.titan_clubs where name = 'Waiting')) = 'successor' and pg_temp.state('Waiting') = 'lou* sam', 'asked for, the repair names the oldest member';
  assert private.titan_club_successor((select id from private.titan_clubs where name = 'Waiting')) = 'kept', 'asked for twice, it changes nothing';
end $$;
do $$ begin assert not exists (select 1 from pg_proc p, unnest(array['anon', 'authenticated']) r where p.proname in ('titan_club_successor', 'titan_club_admin_left') and has_function_privilege(r, p.oid, 'execute')), 'nobody but the server names who runs a club'; end $$;
rollback;
