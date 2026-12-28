-- Blocking holds everywhere two people can meet, and a suspended account runs no club. PREPARED, NOT APPLIED: owner's approval required.
--
--   1. Teams. Two people one of whom has blocked the other do not see each other in their team: neither in the list of its members, nor in its
--      messages. Everybody else sees both. The effort, the sessions and the target of the team stay those of everybody, and the blocked person is told nothing.
--   2. Coach follow-ups. Blocking somebody ends the follow-up between the two, as when either side ends it: nothing is erased, what was proposed is
--      kept, and a new follow-up asks for a new invitation and a new consent. No invitation opens between them as long as the block lasts.
--   3. Clubs. A suspended account changes nothing in a club; it can still leave it. When the last person who runs a club leaves it, the first member
--      in order who is not suspended takes over; if they are all suspended, the club is kept and the first one runs it once back.
--
-- What changes in existing rows: nothing. The pairs already blocked that still have a follow-up are counted apart (docs/human-design-iii/PUBLICATION.md).
-- The applications work with and without this file, and it needs none of the later packages: it can be applied first, alone.
-- Each function below keeps the body it has, but for the lines written here; a body that is not the expected one refuses the whole file.
-- Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-09c.sql.

-- The people the caller has blocked, or who have blocked the caller. Only the caller's own; read once per query by the policies below.
create or replace function private.titan_my_blocks()
returns uuid[]
language sql
stable security definer
set search_path = ''
as $function$
  select coalesce(array_agg(case when b.blocker_id = (select auth.uid()) then b.blocked_id else b.blocker_id end), '{}')
    from public.titan_user_blocks b
   where b.blocker_id = (select auth.uid()) or b.blocked_id = (select auth.uid());
$function$;
revoke all on function private.titan_my_blocks() from public, anon, authenticated;
grant execute on function private.titan_my_blocks() to authenticated;

-- 1. Teams: the tables…
alter policy guild_messages_member_select on public.guild_messages
  using (hidden is false and guild_id = (select private.titan_my_guild_id()) and sender_id <> all ((select private.titan_my_blocks())::uuid[]));
alter policy guild_members_select_same_guild on public.guild_members
  using (user_id = (select auth.uid()) or (guild_id = (select private.titan_my_guild_id()) and user_id <> all ((select private.titan_my_blocks())::uuid[])));

-- 2. Coach follow-ups.
create or replace function private.titan_coach_blocked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare v_coach uuid;
begin
  for v_coach in
    update public.coach_links l set revoked_at = pg_catalog.now(), revision = l.revision + 1
     where l.revoked_at is null
       and ((l.coach_id = new.blocker_id and l.athlete_id = new.blocked_id) or (l.coach_id = new.blocked_id and l.athlete_id = new.blocker_id))
    returning l.coach_id
  loop
    perform private.titan_coach_sync_seats(v_coach);
  end loop;
  return null;
end;
$function$;
revoke all on function private.titan_coach_blocked() from public, anon, authenticated;
drop trigger if exists titan_coach_blocked on public.titan_user_blocks;
create trigger titan_coach_blocked after insert or update on public.titan_user_blocks for each row execute function private.titan_coach_blocked();

-- … and the functions. One line for each change: the function, the line it has, the line it gets.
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
    continue when strpos(v_body, r.gets) > 0;
    if (length(v_body) - length(replace(v_body, r.has, ''))) <> length(r.has) then raise exception 'UNEXPECTED_BODY: % is not the one this file was written for', r.f; end if;
    execute replace(v_body, r.has, r.gets);
  end loop;
end $lines$;

notify pgrst, 'reload schema';
