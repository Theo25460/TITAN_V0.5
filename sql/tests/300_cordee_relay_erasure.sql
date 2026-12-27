-- F4: an account that took part in a relay can be erased whatever the numbers PostgreSQL gave to the keys of the relay.
-- The internal triggers of the foreign keys fire in the order of their NAMES (« RI_ConstraintTrigger_a_99998 » comes after « …_a_100001 »), so
-- the order depends on how many objects the database had created before: this test plays both orders by renaming them. Full rollback.
begin;
set local allow_system_table_mods = on;
create function pg_temp.play(p_name text) returns void language plpgsql as $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); la uuid := gen_random_uuid(); lb uuid := gen_random_uuid(); r private.titan_cordee_relays%rowtype;
begin
  update pg_catalog.pg_trigger t set tgname = p_name || '_' || t.oid from pg_catalog.pg_constraint k
   where k.oid = t.tgconstraint and k.conrelid = 'private.titan_cordee_relays'::regclass and t.tgrelid = 'auth.users'::regclass;
  -- The renamed triggers are read again.
  alter table auth.users set (fillfactor = 100);
  insert into auth.users (id, raw_user_meta_data) values (a, '{}'), (b, '{}');
  insert into public.training_logs (id, user_id, sport, val, unit, xp, date, details) values
    (la, a, 'running', 5, 'km', 10, now() - interval '2 days', '{"serverReward":true}'), (lb, b, 'yoga', 30, 'min', 10, now() - interval '1 day', '{"serverReward":true}');
  insert into public.titan_challenges (id, creator_id, title, metric, target, starts_at, ends_at, kind, route, pace)
    values (c, a, 'Cordée fictive', 'pitches', 10, now() - interval '3 days', now() + interval '10 days', 'cordee', 'aube', 'douce');
  -- b holds the relay and confirmed it: two keys of the same line towards the same account, one towards one of its sessions.
  insert into private.titan_cordee_relays (challenge_id, opened_by, opened_log, opened_day, opened_family, opened_at, confirmed_by, confirmed_log, confirmed_day, confirmed_family, confirmed_at, holder_id)
    values (c, a, la, current_date - 2, 'endurance', now() - interval '2 days', b, lb, current_date - 1, 'mobilite', now() - interval '1 day', b);
  delete from auth.users where id = b;
  set constraints all immediate;
  select * into r from private.titan_cordee_relays where challenge_id = c;
  assert r.challenge_id = c and r.confirmed_by is null and r.confirmed_log is null and r.holder_id is null and r.confirmed_at is not null and r.confirmed_family = 'mobilite',
    p_name || ': the step stays, without a name nor a session: ' || to_jsonb(r)::text;
  assert r.opened_by = a and r.opened_log = la, p_name || ': the other half of the relay is untouched';
  assert not exists (select 1 from public.training_logs where user_id = b), p_name || ': the sessions of the account are gone';
  set constraints all deferred;
  delete from auth.users where id = a;
  set constraints all immediate;
  assert not exists (select 1 from private.titan_cordee_relays where challenge_id = c), p_name || ': the cordée leaves with its creator';
end $$;
savepoint numbers;
select pg_temp.play('RI_ConstraintTrigger_a_0');      -- before the key of the sessions: what happens from 100000 on
rollback to savepoint numbers;
select pg_temp.play('RI_ConstraintTrigger_a_9');      -- after it: what happens below 100000
rollback;
