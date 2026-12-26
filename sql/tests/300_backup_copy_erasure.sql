-- R7 : tools/db/copie-20261118/ — the manual copy of 18/11/2026 loses every row that names a deleted account, and nothing else moves.
-- The delete script refuses to start with a wrong number (its default), then runs with the right one. Full rollback.
begin;
insert into auth.users (id, email) values
  ('70000000-0000-4000-8000-000000000001', 'vivant@example.test'), ('70000000-0000-4000-8000-000000000002', 'parti@example.test');
create schema titan_backup_20261118;
create table titan_backup_20261118.profiles (id uuid, username text);
create table titan_backup_20261118.training_logs (id uuid, user_id uuid, sport text);
create table titan_backup_20261118.friendships (a uuid, b uuid);
create table titan_backup_20261118.audit_log (details jsonb);
create table titan_backup_20261118.notes_libres (texte text);
insert into titan_backup_20261118.profiles select id, 'Vivante' from auth.users where id <> '70000000-0000-4000-8000-000000000002' and email = 'vivant@example.test';
insert into titan_backup_20261118.profiles values ('70000000-0000-4000-8000-000000000002', 'Partie77');
insert into titan_backup_20261118.training_logs values
  (gen_random_uuid(), '70000000-0000-4000-8000-000000000001', 'course'), (gen_random_uuid(), '70000000-0000-4000-8000-000000000002', 'course'), (gen_random_uuid(), '70000000-0000-4000-8000-000000000002', 'padel');
insert into titan_backup_20261118.friendships values ('70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002');
insert into titan_backup_20261118.audit_log values ('{"qui": "70000000-0000-4000-8000-000000000002"}'), ('{"qui": "70000000-0000-4000-8000-000000000001"}');
insert into titan_backup_20261118.notes_libres values ('merci partie77 !'), ('rien ici');
delete from auth.users where id = '70000000-0000-4000-8000-000000000002';

create temporary table avant on commit drop as select (select count(*) from public.profiles) as profils, (select count(*) from auth.users) as comptes;
\pset format unaligned
\pset tuples_only on
\o /dev/null
\ir ../../tools/db/copie-20261118/1-compter.sql
\o
savepoint sans_nombre;
\echo '    (an ERROR line is expected here: the script refuses without the number of step 1)'
\set ON_ERROR_STOP 0
\ir ../../tools/db/copie-20261118/2-effacer.sql
\set ON_ERROR_STOP 1
rollback to savepoint sans_nombre;
do $$
begin
  assert (select count(*) from titan_backup_20261118.training_logs) = 3, 'counting, then a refusal, change nothing';
end $$;
set local titan.comptes_supprimes = '1';
\ir ../../tools/db/copie-20261118/2-effacer.sql
do $$
begin
  assert (select array_agg(username) from titan_backup_20261118.profiles) = array['Vivante'], 'only the living account stays';
  assert (select count(*) from titan_backup_20261118.training_logs) = 1, 'sessions of the deleted account';
  assert (select count(*) from titan_backup_20261118.friendships) = 0, 'a row shared with a deleted account';
  assert (select count(*) from titan_backup_20261118.audit_log) = 1, 'an id inside a json column';
  assert (select count(*) from titan_backup_20261118.notes_libres) = 2, 'a name in a free text is only counted, for a person to read';
  assert (select (profils, comptes) from avant) = (select ((select count(*) from public.profiles), (select count(*) from auth.users))), 'the live tables do not move';
end $$;
rollback;
