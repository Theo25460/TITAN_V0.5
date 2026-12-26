-- TITAN Shield: registry of erasures and guard against bulk destruction (supabase/migrations/20261226060200_shield_guard.sql).
-- Synthetic accounts only, full rollback.
begin;
do $$
declare ids uuid[] := array(select gen_random_uuid() from generate_series(1, 6)); u uuid; ok boolean; err text;
begin
  foreach u in array ids loop
    insert into auth.users (id, raw_user_meta_data) values (u, '{}');
    insert into public.profiles (id, username) values (u, 'shield_' || left(u::text, 8)) on conflict (id) do nothing;
  end loop;
  -- Forty sessions of one member, inserted without the anti-cheat rate triggers (synthetic setup).
  set local session_replication_role = replica;
  insert into public.training_logs (user_id, sport, val, xp) select ids[1], 'course', 5, 10 from generate_series(1, 40);
  set local session_replication_role = origin;
  perform set_config('titan.sg_ids', array_to_string(ids, ','), true);

  -- One account's rows, even many of them, go: an erasure always concerns one account.
  delete from public.training_logs where user_id = ids[1];
  assert not exists (select 1 from public.training_logs where user_id = ids[1]), 'one account''s sessions can be deleted';

  -- A statement touching more than three accounts is refused, and nothing is deleted.
  ok := false;
  begin delete from public.profiles where id = any (ids[1:5]); exception when others then ok := true; err := sqlerrm; end;
  assert ok and err = 'SHIELD_BULK_DELETE', 'bulk delete of profiles refused: ' || coalesce(err, 'accepted');
  assert (select count(*) from public.profiles where id = any (ids)) = 6, 'nothing deleted by the refused statement';
  ok := false; err := null;
  begin delete from auth.users where id = any (ids[1:4]); exception when others then ok := true; err := sqlerrm; end;
  assert ok and err = 'SHIELD_BULK_DELETE', 'bulk delete of accounts refused: ' || coalesce(err, 'accepted');

  -- TRUNCATE of a core table is refused.
  ok := false; err := null;
  begin truncate public.user_achievements; exception when others then ok := true; err := sqlerrm; end;
  assert ok and err = 'SHIELD_TRUNCATE', 'truncate refused: ' || coalesce(err, 'accepted');

  -- DROP of a core table is refused (the local bench runs as a superuser, so the event trigger exists).
  assert exists (select 1 from pg_event_trigger where evtname = 'titan_shield_drop_guard'), 'drop guard installed';
  ok := false; err := null;
  begin execute 'drop table public.inventory'; exception when others then ok := true; err := sqlerrm; end;
  assert ok and err = 'SHIELD_DROP', 'drop refused: ' || coalesce(err, 'accepted');
  assert to_regclass('public.inventory') is not null, 'table still there';

  -- The registry is not readable from the Data API roles, and the retention job purges it.
  assert not has_table_privilege('authenticated', 'private.titan_shield_erasures', 'select'), 'members cannot read the registry';
  assert not has_table_privilege('anon', 'private.titan_shield_erasures', 'select'), 'visitors cannot read the registry';
  assert not exists (select 1 from private.titan_retention_rules where id like 'shield%'), 'the shared retention matrix is untouched';
end $$;

-- The member's own erasure (delete_own_account) goes through every guard and is recorded as 'self'.
set local role authenticated;
do $$
declare u uuid := split_part(current_setting('titan.sg_ids'), ',', 1)::uuid; r jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  r := public.delete_own_account();
  assert (r->'deleted'->>'auth_users')::int = 1, 'account erased: ' || r::text;
end $$;
reset role;
do $$
declare ids uuid[] := string_to_array(current_setting('titan.sg_ids'), ',')::uuid[]; ok boolean; err text;
begin
  perform set_config('request.jwt.claims', '', true);
  assert (select via from private.titan_shield_erasures where user_hash = encode(sha256(convert_to(ids[1]::text, 'UTF8')), 'hex')) = 'self',
    'self-service erasure recorded as self';
  assert not exists (select 1 from private.titan_shield_erasures where user_hash like '%' || ids[1]::text || '%'), 'no account id kept';

  -- An SQL deletion with a stated reason is 'declared', a silent one 'unmarked' (the daily backup alerts on it).
  perform set_config('titan.erasure_reason', 'RGPD test #1', true);
  delete from auth.users where id = ids[2];
  perform set_config('titan.erasure_reason', '', true);
  delete from auth.users where id = ids[3];
  assert (select via || '|' || reason from private.titan_shield_erasures where user_hash = encode(sha256(convert_to(ids[2]::text, 'UTF8')), 'hex')) = 'declared|RGPD test #1', 'declared';
  assert (select via from private.titan_shield_erasures where user_hash = encode(sha256(convert_to(ids[3]::text, 'UTF8')), 'hex')) = 'unmarked', 'unmarked';
  -- Rows older than 45 days go at the next erasure.
  insert into private.titan_shield_erasures (user_hash, deleted_at, via) values (repeat('a', 64), now() - interval '46 days', 'self');
  perform set_config('titan.shield_allow', 'on', true);
  delete from auth.users where id = ids[6];
  perform set_config('titan.shield_allow', '', true);
  assert not exists (select 1 from private.titan_shield_erasures where user_hash = repeat('a', 64)), 'expired registry rows purged';

  -- The weekly purge of abandoned sign-ups removes several accounts at once: it goes through, and the backup of the next day
  -- finds them explained.
  insert into auth.users (id, raw_user_meta_data, created_at, email_confirmed_at)
    select ('0f0f0f0f-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, '{}', now() - interval '40 days', null from generate_series(1, 5) g;
  assert public.delete_inactive_users() >= 5, 'the retention purge still runs';
  assert not exists (select 1 from auth.users where id::text like '0f0f0f0f-%'), 'abandoned sign-ups removed';
  assert (select count(*) from generate_series(1, 5) g join private.titan_shield_erasures e
            on e.user_hash = encode(sha256(convert_to('0f0f0f0f-0000-4000-8000-' || lpad(g::text, 12, '0'), 'UTF8')), 'hex')
          where e.via = 'declared' and e.reason like 'Conservation%') = 5, 'purged accounts recorded as declared';
  ok := false; err := null;
  insert into auth.users (id, raw_user_meta_data) select ('0e0e0e0e-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, '{}' from generate_series(1, 5) g;
  begin delete from auth.users where id::text like '0e0e0e0e-%'; exception when others then ok := true; err := sqlerrm; end;
  assert ok and err = 'SHIELD_BULK_DELETE', 'the purge leaves the guard closed behind it: ' || coalesce(err, 'accepted');

  -- A deliberate bulk operation declares itself in its transaction.
  perform set_config('titan.shield_allow', 'on', true);
  delete from public.profiles where id = any (ids[4:5]) or id = any (ids[1:3]);
  perform set_config('titan.shield_allow', '', true);
  assert not exists (select 1 from public.profiles where id = any (ids)), 'allowed bulk delete went through';
end $$;
rollback;
