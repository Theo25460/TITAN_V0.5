-- Undoes the package release-v2-32 (migration 20270105260100). NEVER without the written approval of the owner, like a migration.
-- Lost: nothing. The automatic lines the package had taken out of the guilds do not come back, and no application shows them.
-- Kept: every club and every guild, with their people. Whoever took over a club still runs it, and an archived club stays archived.
-- Note: from then on the previous rules apply again, which do less than the page « Supprimer mon compte » says. Apply the package again as soon as possible.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-32/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105260100') then raise exception 'NOT_APPLIED: release-v2-32 is not in the registry'; end if;
  for r in select v.f, v.body, md5(p.prosrc) as now from (values
    ('private.titan_club_successor(uuid)', 'da8a74feba67b81436947d0ade25a1a5'),
    ('private.titan_club_admin_left()', '252df64e3ba3aa61d4f1e2a0e7d73949'),
    ('public.titan_club_leave_v1(uuid)', 'fc86131841fbf5cad3f85f7b1285d4ab'),
    ('public.titan_create_guild(text, text)', '78be1e421ec3c5c39fd72ab3e752cf37'),
    ('public.titan_join_guild(text)', '3b34a6e6ac8894b87d66b08aecb988c4')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-32 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
  end loop;
end $titan_guard$;

alter table private.titan_cordee_relays alter constraint titan_cordee_relays_challenge_id_fkey not deferrable;
alter table private.titan_cordee_relay_turns alter constraint titan_cordee_relay_turns_challenge_id_fkey not deferrable;
drop trigger titan_club_members_successor on private.titan_club_members;
drop function private.titan_club_admin_left();
drop function private.titan_club_successor(uuid);

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION public.titan_club_leave_v1(p_club uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_next uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select role into v_role from private.titan_club_members where club_id = p_club and user_id = v_uid;
  if v_role is null then return false; end if;
  delete from private.titan_club_members where club_id = p_club and user_id = v_uid;
  if v_role = 'admin' and not exists (select 1 from private.titan_club_members where club_id = p_club and role = 'admin') then
    select m.user_id into v_next from private.titan_club_members m left join public.profiles p on p.id = m.user_id where m.club_id = p_club order by coalesce(p.is_suspended, false), m.joined_at limit 1;
    if v_next is null then update private.titan_clubs set archived_at = now() where id = p_club;
    else update private.titan_club_members set role = 'admin' where club_id = p_club and user_id = v_next; end if;
  end if;
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_create_guild(p_name text, p_motto text DEFAULT ''::text)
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
    jsonb_build_array(public.titan_clean_social_text((select username from public.profiles where id = v_uid), 'Agent', 24) || ' a fonde ' || v_name || '.'),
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

CREATE OR REPLACE FUNCTION public.titan_join_guild(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_code text := public.titan_normalize_guild_code(p_code);
  v_guild public.guilds%rowtype;
  v_member_name text;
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

  v_member_name := public.titan_clean_social_text((select username from public.profiles where id = v_uid), 'Agent', 24);

  update public.guilds
  set chat_history = jsonb_build_array(v_member_name || ' a rejoint la guilde.') || coalesce(chat_history, '[]'::jsonb),
      updated_at = now()
  where id = v_guild.id;

  return public.titan_get_my_guild();
end;
$function$;

delete from supabase_migrations.schema_migrations where version in ('20270105260100');
notify pgrst, 'reload schema';
commit;
