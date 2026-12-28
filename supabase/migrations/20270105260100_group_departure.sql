-- Groups go on when somebody leaves. PREPARED, NOT APPLIED: owner's approval required.
--
--   1. Clubs. When the last person who runs a club leaves, the member who joined first runs it; when nobody is left, the club is archived. That is the
--      rule of titan_club_leave_v1 (20261030090000). It moves to one place, titan_club_successor, and now holds however the person goes. As since
--      20261226000100, a suspended account takes over only when nobody else is there.
--   2. Guilds. The two automatic lines « … a fonde … » and « … a rejoint la guilde. » are not written any more. No application shows them.
--   3. Relays. The keys from a relay and from its turns to their challenge are checked at the end of the transaction, once every key of the row has been
--      cleared: same rule, and same reason, as the two keys to the sessions (20270105170100).
--
-- What changes in existing rows: those two automatic lines are taken out of public.guilds.chat_history, once. Every other line stays, in its order.
-- No club is changed by this file: the clubs that already wait for somebody are counted and repaired apart (docs/human-design-iii/PUBLICATION.md).
-- The applications work with and without this file. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-32.sql. The lines taken out do not come back.

-- 1. Who runs a club. Says what it did: kept, successor, archived, or gone when the club no longer exists.
create or replace function private.titan_club_successor(p_club uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare v_next uuid;
begin
  -- One departure at a time in a club: two people who run it and leave together do not count on each other.
  perform 1 from private.titan_clubs c where c.id = p_club for no key update;
  if not found then return 'gone'; end if;
  if exists (select 1 from private.titan_club_members m where m.club_id = p_club and m.role = 'admin') then return 'kept'; end if;
  loop
    -- A member who is leaving at this very moment is waited for, then the next one is asked.
    select m.user_id into v_next from private.titan_club_members m where m.club_id = p_club
     order by coalesce((select p.is_suspended from public.profiles p where p.id = m.user_id), false), m.joined_at, m.user_id limit 1 for update;
    exit when found or not exists (select 1 from private.titan_club_members m where m.club_id = p_club);
  end loop;
  if v_next is null then
    update private.titan_clubs c set archived_at = pg_catalog.now() where c.id = p_club and c.archived_at is null;
    return 'archived';
  end if;
  update private.titan_club_members m set role = 'admin' where m.club_id = p_club and m.user_id = v_next;
  return 'successor';
end;
$function$;
revoke all on function private.titan_club_successor(uuid) from public, anon, authenticated;

create or replace function private.titan_club_admin_left()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform private.titan_club_successor(old.club_id);
  return null;
end;
$function$;
revoke all on function private.titan_club_admin_left() from public, anon, authenticated;

-- After the triggers of the season, the match and the agenda, as before: they fire in the order of their names.
drop trigger if exists titan_club_members_successor on private.titan_club_members;
create trigger titan_club_members_successor after delete on private.titan_club_members
  for each row when (old.role = 'admin') execute function private.titan_club_admin_left();

-- Body of 20261226000100 without the rule, which the trigger holds now.
create or replace function public.titan_club_leave_v1(p_club uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select role into v_role from private.titan_club_members where club_id = p_club and user_id = v_uid;
  if v_role is null then return false; end if;
  delete from private.titan_club_members where club_id = p_club and user_id = v_uid;
  return true;
end;
$function$;

-- 2. Guilds. Bodies of today without the automatic line; the weekly target is still written down.
create or replace function public.titan_create_guild(p_name text, p_motto text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_motto text;
  v_code text;
  v_guild_id uuid;
  v_cost integer;
  v_credits_after integer;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  if exists (select 1 from public.profiles p where p.id = v_uid and coalesce(p.is_suspended, false) is true) then
    raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501';
  end if;

  if exists (select 1 from public.guild_members gm where gm.user_id = v_uid) then
    return public.titan_get_my_guild();
  end if;

  v_cost := coalesce((public.titan_economy_limits(v_uid) ->> 'guildCreateCost')::integer, 3000);
  v_credits_after := public.titan_charge_credits(v_uid, v_cost, 'guild_create');
  v_name := public.titan_clean_social_text(p_name, 'Escouade Titan', 28);
  v_motto := public.titan_clean_social_text(p_motto, 'Tenir la ligne.', 64);
  v_code := public.titan_generate_guild_code();

  insert into public.guilds(name, owner_id, code, motto, weekly_target, level, xp, boss_hp, boss_max_hp, boss_level, active_quests, chat_history, created_at, updated_at)
  values (
    v_name,
    v_uid,
    v_code,
    v_motto,
    5,
    1,
    0,
    1000,
    1000,
    1,
    '[]'::jsonb,
    '[]'::jsonb,
    now(),
    now()
  )
  returning id into v_guild_id;

  insert into public.guild_members(guild_id, user_id, role)
  values (v_guild_id, v_uid, 'owner')
  on conflict (user_id) do update set guild_id = excluded.guild_id, role = 'owner', joined_at = now();

  update public.profiles
  set guild_id = v_guild_id, updated_at = now()
  where id = v_uid;

  v_result := public.titan_get_my_guild();
  return v_result || jsonb_build_object('economy', jsonb_build_object('cost', v_cost, 'credits_after', v_credits_after));
end;
$function$;

create or replace function public.titan_join_guild(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_code text := public.titan_normalize_guild_code(p_code);
  v_guild public.guilds%rowtype;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  if v_code !~ '^G-[A-Z0-9]{4,10}$' then
    raise exception 'INVALID_GUILD_CODE' using errcode = '22023';
  end if;

  if exists (select 1 from public.profiles p where p.id = v_uid and coalesce(p.is_suspended, false) is true) then
    raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501';
  end if;

  select * into v_guild
  from public.guilds
  where code = v_code
  limit 1;

  if v_guild.id is null then
    raise exception 'GUILD_NOT_FOUND' using errcode = 'P0002';
  end if;

  delete from public.guild_members
  where user_id = v_uid
    and guild_id <> v_guild.id;

  insert into public.guild_members(guild_id, user_id, role)
  values (v_guild.id, v_uid, 'member')
  on conflict (user_id) do update set guild_id = excluded.guild_id, role = 'member', joined_at = now();

  update public.profiles
  set guild_id = v_guild.id, updated_at = now()
  where id = v_uid;

  update public.guilds
  set updated_at = now()
  where id = v_guild.id;

  return public.titan_get_my_guild();
end;
$function$;

update public.guilds g
   set chat_history = coalesce((select jsonb_agg(l.line order by l.n) from jsonb_array_elements(g.chat_history) with ordinality l(line, n)
         where jsonb_typeof(l.line) <> 'string' or (l.line #>> '{}') !~ '^.{1,24} a (rejoint la guilde|fonde .{1,28})\.$'), '[]'::jsonb)
 where jsonb_typeof(g.chat_history) = 'array'
   and exists (select 1 from jsonb_array_elements(g.chat_history) l(line) where jsonb_typeof(l.line) = 'string' and (l.line #>> '{}') ~ '^.{1,24} a (rejoint la guilde|fonde .{1,28})\.$');

-- 3. Relays. What the keys do when a challenge is erased does not change.
alter table private.titan_cordee_relays alter constraint titan_cordee_relays_challenge_id_fkey deferrable initially deferred;
alter table private.titan_cordee_relay_turns alter constraint titan_cordee_relay_turns_challenge_id_fkey deferrable initially deferred;

notify pgrst, 'reload schema';
