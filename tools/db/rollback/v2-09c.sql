-- Undoes the package release-v2-09c (mission F37; migration 20261226000100). NEVER without the written approval of the owner, like a migration.
-- Lost: nothing.
-- Kept: every block, every team, every club. A coach follow-up a block has ended stays ended: only a new invitation starts another one.
-- Note: from then on the previous rules apply again, which protect less. Apply the package again as soon as possible.
-- Undo first: v2-45, v2-44, v2-43, v2-42, v2-39, v2-38, v2-37, v2-36, v2-35, v2-34, v2-32, v2-31, v2-27, v2-23, v2-22, v2-21, v2-20, v2-17, v2-15, v2-14, v2-11. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-09c/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20261226000100') then raise exception 'NOT_APPLIED: release-v2-09c is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_coach_blocked()', '3b699699937e4447bf5162aab5e7a11f'),
    ('private.titan_coach_portal_before_v2_contract_v1(text,jsonb)', '7adab9b8c914e89a61521c7857b1d062'),
    ('private.titan_my_blocks()', 'e53a33a1985c79fbbefbce89e9d10e98'),
    ('public.titan_club_agenda_act_v1(uuid,text,uuid,uuid,text,boolean,timestamp with time zone,uuid,jsonb)', 'd6b19b1a007798f83a3c9ba705b9e440'),
    ('public.titan_club_announce_remove_v1(uuid)', '4c5164716645aa90589703147bb6bad4'),
    ('public.titan_club_announce_v1(uuid,text)', '82bdf4ea94f7f0e5bc976f564331a758'),
    ('public.titan_club_goal_set_v1(uuid,integer)', 'cca4cd031848c01ab7eb0b16d19f50df'),
    ('public.titan_club_leave_v1(uuid)', 'abc9c9cfe7326052f5f0ce45403fb1b8'),
    ('public.titan_club_match_act_v1(uuid,text,text,text,integer,date,uuid,boolean,boolean)', '31b684a1fde5ea03e577660e20c24b1d'),
    ('public.titan_club_member_remove_v1(uuid,uuid)', '64f3a20f49fa074f413c78357084780e'),
    ('public.titan_club_season_act_v1(uuid,text,text,text,integer,date,integer)', '969516bc75f5e0330652348ed680930b'),
    ('public.titan_club_set_v1(uuid,text,text,boolean,boolean)', 'eb3faeddafc016f50accbc26c3398cd7'),
    ('public.titan_get_my_guild()', 'd20e3e6a9594c0c85ff32a98fce78763'),
    ('public.titan_guild_week()', '9ec69dd1844d8fd2054433e21fac2def'),
    ('public.titan_list_guild_messages()', 'c48793fdf707b29a4f0d310f53c52b2c')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-09c left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_my_blocks|titan_coach_blocked)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-09c brought: undo its package first', r.f; end if;
end $titan_guard$;

drop trigger titan_coach_blocked on public.titan_user_blocks;
drop function private.titan_coach_blocked();
alter policy guild_messages_member_select on public.guild_messages
  using (hidden is false and guild_id = (select private.titan_my_guild_id()));
alter policy guild_members_select_same_guild on public.guild_members
  using (user_id = (select auth.uid()) or guild_id = (select private.titan_my_guild_id()));

-- The same lines as in the migration, the other way round: « gets » goes, « has » comes back. The guard above has read every body.
do $lines$
declare
  r record; v_body text;
  c_signed constant text := $t$  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;$t$;
  c_suspended constant text := $t$
  if exists (select 1 from public.profiles p where p.id = v_uid and coalesce(p.is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;$t$;
begin
  for r in select * from (values
    ('public.titan_guild_week()',
      $t$'days', x.days) order by x.minutes desc), '[]'::jsonb),$t$,
      $t$'days', x.days) order by x.minutes desc) filter (where x.user_id <> all (private.titan_my_blocks())), '[]'::jsonb),$t$),
    ('public.titan_get_my_guild()',
      $t$  left join public.profiles p on p.id = gm.user_id
  where gm.guild_id = v_guild.id;$t$,
      $t$  left join public.profiles p on p.id = gm.user_id
  where gm.guild_id = v_guild.id
    and gm.user_id <> all (private.titan_my_blocks());$t$),
    ('public.titan_get_my_guild()',
      $t$      and hidden is false
    order by created_at desc$t$,
      $t$      and hidden is false
      and sender_id <> all (private.titan_my_blocks())
    order by created_at desc$t$),
    ('public.titan_list_guild_messages()',
      $t$    and m.hidden is false
$t$,
      $t$    and m.hidden is false
    and m.sender_id <> all (private.titan_my_blocks())
$t$),
    ('private.titan_coach_portal_before_v2_contract_v1(text,jsonb)',
      $t$if not found or v_invite.coach_id=v_uid then raise exception 'INVITE_UNAVAILABLE';end if;$t$,
      $t$if not found or v_invite.coach_id=v_uid or v_invite.coach_id=any(private.titan_my_blocks()) then raise exception 'INVITE_UNAVAILABLE';end if;$t$),
    ('public.titan_club_leave_v1(uuid)',
      $t$select user_id into v_next from private.titan_club_members where club_id = p_club order by joined_at limit 1;$t$,
      $t$select m.user_id into v_next from private.titan_club_members m left join public.profiles p on p.id = m.user_id where m.club_id = p_club order by coalesce(p.is_suspended, false), m.joined_at limit 1;$t$),
    ('public.titan_club_match_act_v1(uuid,text,text,text,integer,date,uuid,boolean,boolean)',
      $t$  if p_action in ('propose', 'accept', 'join') and exists (select 1 from public.profiles p$t$,
      $t$  if p_action in ('propose', 'accept', 'refuse', 'join', 'stop') and exists (select 1 from public.profiles p$t$),
    ('public.titan_club_season_act_v1(uuid,text,text,text,integer,date,integer)',
      $t$  if p_action in ('create', 'join', 'resume') and exists (select 1 from public.profiles p$t$,
      $t$  if p_action in ('create', 'join', 'resume', 'postpone', 'stop') and exists (select 1 from public.profiles p$t$),
    ('public.titan_club_agenda_act_v1(uuid,text,uuid,uuid,text,boolean,timestamp with time zone,uuid,jsonb)',
      $t$  if (p_action = 'create' or (p_action = 'answer' and p_answer in ('yes', 'maybe')))$t$,
      $t$  if (p_action in ('create', 'move', 'fallback', 'cancel', 'restore', 'cancel_series', 'resume_series', 'new_code') or (p_action = 'answer' and p_answer in ('yes', 'maybe')))$t$),
    ('public.titan_club_announce_v1(uuid,text)', c_signed, c_signed || c_suspended),
    ('public.titan_club_announce_remove_v1(uuid)', c_signed, c_signed || c_suspended),
    ('public.titan_club_set_v1(uuid,text,text,boolean,boolean)', c_signed, c_signed || c_suspended),
    ('public.titan_club_goal_set_v1(uuid,integer)', c_signed, c_signed || c_suspended),
    ('public.titan_club_member_remove_v1(uuid,uuid)', c_signed, c_signed || c_suspended)
  ) as v(f, has, gets) loop
    v_body := pg_catalog.pg_get_functiondef(r.f::regprocedure);
    if (length(v_body) - length(replace(v_body, r.gets, ''))) <> length(r.gets) then raise exception 'UNEXPECTED_BODY: %', r.f; end if;
    execute replace(v_body, r.gets, r.has);
  end loop;
end $lines$;
drop function private.titan_my_blocks();

delete from supabase_migrations.schema_migrations where version in ('20261226000100');
notify pgrst, 'reload schema';
commit;
