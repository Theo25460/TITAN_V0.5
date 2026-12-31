-- The pictures of the village as portraits (supabase/migrations/20270105390100_village_portraits.sql). Synthetic accounts, full rollback.
begin;
create or replace function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
create or replace function pg_temp.wear(name text) returns text language sql as $f$
  select pg_temp.err(format('select public.titan_adventure_action(''avatar'', null, ''rhythm'', %L, (public.titan_adventure_snapshot() ->> ''revision'')::int, null, ''Europe/Paris'')', name)) $f$;
do $$
declare u uuid := gen_random_uuid(); s jsonb; r record; painted text[] := array['ranger', 'keeper', 'artisan', 'navigator', 'sentinel'];
begin
  insert into auth.users(id, raw_user_meta_data) values (u, '{}');
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- 1. The server says which names it accepts, and starts with the mountain.
  s := public.titan_adventure_snapshot();
  assert s ->> 'avatar' = 'scout' and s -> 'portraits' = private.titan_portrait_levels_v1(), 'the snapshot carries the pictures: ' || (s -> 'portraits')::text;
  assert (select count(*) = 5 from jsonb_object_keys(s -> 'portraits')), 'five pictures';

  -- 2. Each one opens at its level, not before. From the lowest: the guard of public.profiles refuses a level that jumps too far at once.
  for r in select key, value::int as level from jsonb_each_text(s -> 'portraits') order by value::int loop
    update public.profiles set level = r.level - 1 where id = u and r.level > 1;
    if r.level > 1 then assert pg_temp.wear(r.key) = 'AVATAR_LOCKED', r.key || ' is closed one level before'; end if;
    update public.profiles set level = r.level where id = u;
    assert pg_temp.wear(r.key) = 'ok', r.key || ' opens at its level: ' || pg_temp.wear(r.key);
    assert public.titan_adventure_snapshot() ->> 'avatar' = r.key, r.key || ' is worn';
  end loop;

  -- 3. A painted portrait is still accepted (an application of before offers it), and a session changes nothing to the one that is worn.
  update public.profiles set level = 15 where id = u;
  for i in 1..5 loop assert pg_temp.wear(painted[i]) = 'ok', painted[i] || ' is still accepted'; end loop;
  assert pg_temp.wear('scout') = 'ok', 'back to the mountain';

  -- 4. Any other name is refused, by the function and by the table.
  assert pg_temp.wear('dragon') = 'AVATAR_LOCKED' and pg_temp.wear('') = 'AVATAR_LOCKED', 'an unknown name';
  assert pg_temp.err(format('update public.adventure_profiles set avatar = ''dragon'' where user_id = %L', u)) like '%adventure_profiles_avatar_check%', 'the table refuses it too';
end $$;

-- 5. Rights: the list is read by a signed-in player, and by nobody without an account.
do $$ begin
  assert has_function_privilege('authenticated', 'private.titan_portrait_levels_v1()', 'execute') and not has_function_privilege('anon', 'private.titan_portrait_levels_v1()', 'execute'), 'signed in only';
end $$;
set local role authenticated;
select public.titan_adventure_snapshot() -> 'portraits';
rollback;
