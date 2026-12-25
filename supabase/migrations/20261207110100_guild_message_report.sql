-- NON APPLIQUÉE — accord explicite du propriétaire requis (C2)
--
-- C2 (V2.1, 7 December 2026) — reporting a message of the guild chat (App Store rule 1.2, iOS anomaly P1-1, owner decision A7
-- « compléter le chat de guilde »). The guild chat (public.guild_messages, 20260519062541 and 20260520061717) is text written by other
-- people: it already has filtering on sending (public.titan_clean_economy_message, 5 messages a minute, suspended accounts refused,
-- 72 h expiry) and blocking (public.titan_block_user); it lacked a way to report one message to the TITAN team. Same model as
-- public.titan_club_report_v1 (20261030100000) and public.titan_coach_message_report_v1 (20261102100000, 20261121100000):
--   * a member of the guild reports one message of their own guild, never their own message, with a reason from the short list and at
--     most 300 characters of explanation; one open report per account and message (a repeat is accepted and changes nothing);
--     20 reports per hour (private.titan_rate_limit, bucket guild_report);
--   * the report keeps a copy of the sender's name and of the text: the message itself is deleted after 72 h by
--     public.titan_purge_expired_social_messages, and the team must still be able to read what was reported;
--   * the team (private.titan_is_admin) lists the open reports and decides: dismiss, or hide the message (guild_messages.hidden, which
--     public.titan_list_guild_messages already filters out); hiding closes every open report on the same message;
--   * a report is never shown to the guild nor to the reported person; the reporter's id is kept for the team only and removed (not the
--     report) when the reporter erases their account (on delete set null), as is the sender's id.
-- The client shows « Signaler » only while the server flag guild_report_v1 is on (absent = closed): the app never calls this function
-- before the owner applies the migration and opens the flag. No XP, no credit, no notification.
-- Additive and idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Application (only after the owner's explicit agreement): apply this file, check the grants below with the postflight queries of the
-- package, then open the flag: select public.titan_admin_feature_flag_set_v1('guild_report_v1', true, 100, null, null, false);
-- Rollback (reverse order):
--   select public.titan_admin_feature_flag_set_v1('guild_report_v1', false, 100, null, null, false);  -- the app hides « Signaler » again
--   drop function if exists public.titan_guild_message_report_resolve_v1(uuid, text, text);
--   drop function if exists public.titan_guild_message_reports_admin_list_v1();
--   drop function if exists public.titan_guild_message_report_v1(uuid, text, text);
--   drop table if exists private.titan_guild_message_reports;
-- (A message hidden by a decision stays hidden: set public.guild_messages.hidden = false by hand only if the decision was wrong.)

create table if not exists private.titan_guild_message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid references public.guild_messages(id) on delete set null,
  guild_id uuid references public.guilds(id) on delete set null,
  sender_id uuid references auth.users(id) on delete set null,
  sender_name text check (sender_name is null or char_length(sender_name) <= 40),
  content text check (content is null or char_length(content) <= 500),
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'other')),
  details text check (details is null or char_length(details) <= 300),
  status text not null default 'open' check (status in ('open', 'dismissed', 'message_hidden')),
  created_at timestamptz not null default now(),
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  note text check (note is null or char_length(note) <= 300)
);
create unique index if not exists titan_guild_message_reports_open_uniq on private.titan_guild_message_reports (reporter_id, message_id)
  where status = 'open' and reporter_id is not null and message_id is not null;
create index if not exists titan_guild_message_reports_status_idx on private.titan_guild_message_reports (status, created_at);
create index if not exists titan_guild_message_reports_message_idx on private.titan_guild_message_reports (message_id) where message_id is not null;
create index if not exists titan_guild_message_reports_reporter_idx on private.titan_guild_message_reports (reporter_id) where reporter_id is not null;
create index if not exists titan_guild_message_reports_sender_idx on private.titan_guild_message_reports (sender_id) where sender_id is not null;
create index if not exists titan_guild_message_reports_guild_idx on private.titan_guild_message_reports (guild_id) where guild_id is not null;
create index if not exists titan_guild_message_reports_handler_idx on private.titan_guild_message_reports (handled_by) where handled_by is not null;
-- RLS on, no policy, no table privilege for API roles: only the SECURITY DEFINER functions below read or write it.
alter table private.titan_guild_message_reports enable row level security;
revoke all on private.titan_guild_message_reports from public, anon, authenticated;

-- The member's report. Answers true (also for a repeat of an open report); refuses with a code otherwise.
create or replace function public.titan_guild_message_report_v1(p_message uuid, p_reason text, p_details text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_details text := nullif(btrim(regexp_replace(regexp_replace(coalesce(p_details, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), '');
  v_msg record;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(v_uid, 'guild_report', 20);
  if p_reason is null or p_reason not in ('spam', 'harassment', 'inappropriate', 'other') then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  if v_details is not null and char_length(v_details) > 300 then raise exception 'BAD_DETAILS' using errcode = '22023'; end if;
  -- Only a message of the caller's own guild, still visible: the same answer for an unknown id and another guild's message.
  select m.id, m.guild_id, m.sender_id, m.sender_name, m.content into v_msg
    from public.guild_messages m
   where m.id = p_message and m.hidden is false
     and exists (select 1 from public.guild_members gm where gm.guild_id = m.guild_id and gm.user_id = v_uid);
  if not found then raise exception 'MESSAGE_NOT_FOUND' using errcode = '22023'; end if;
  if v_msg.sender_id = v_uid then raise exception 'CANNOT_REPORT_SELF' using errcode = '22023'; end if;
  insert into private.titan_guild_message_reports (message_id, guild_id, sender_id, sender_name, content, reporter_id, reason, details)
  values (v_msg.id, v_msg.guild_id, v_msg.sender_id, left(v_msg.sender_name, 40), left(v_msg.content, 500), v_uid, p_reason, v_details)
  on conflict do nothing;
  return true;
end;
$function$;

-- The team's queue: the 100 oldest open reports, with the copied text and the number of open reports on the same message.
create or replace function public.titan_guild_message_reports_admin_list_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.titan_is_admin(auth.uid()) then raise exception 'ADMIN_REQUIRED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'messageId', r.message_id, 'guildId', r.guild_id, 'sender', r.sender_name, 'content', r.content,
             'reason', r.reason, 'details', r.details, 'at', r.created_at,
             'sameTarget', (select count(*) from private.titan_guild_message_reports o where o.status = 'open' and o.message_id is not distinct from r.message_id
                              and (r.message_id is not null or o.id = r.id))) order by r.created_at)
      from (select * from private.titan_guild_message_reports where status = 'open' order by created_at limit 100) r), '[]'::jsonb);
end;
$function$;

-- Decisions: dismiss (this report only) | hide_message (the message leaves the chat; every open report on it is closed).
create or replace function public.titan_guild_message_report_resolve_v1(p_report uuid, p_action text, p_note text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_r private.titan_guild_message_reports%rowtype;
  v_note text := nullif(btrim(regexp_replace(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), '');
begin
  if v_uid is null or not private.titan_is_admin(v_uid) then raise exception 'ADMIN_REQUIRED' using errcode = '42501'; end if;
  if p_action is null or p_action not in ('dismiss', 'hide_message') then raise exception 'BAD_ACTION' using errcode = '22023'; end if;
  if v_note is not null and char_length(v_note) > 300 then raise exception 'BAD_NOTE' using errcode = '22023'; end if;
  select * into v_r from private.titan_guild_message_reports where id = p_report and status = 'open' for update;
  if not found then raise exception 'REPORT_NOT_FOUND' using errcode = '22023'; end if;
  if p_action = 'hide_message' then
    if v_r.message_id is not null then update public.guild_messages set hidden = true where id = v_r.message_id; end if;
    update private.titan_guild_message_reports set status = 'message_hidden', handled_by = v_uid, handled_at = now(), note = v_note
     where status = 'open' and (id = v_r.id or (v_r.message_id is not null and message_id = v_r.message_id));
  else
    update private.titan_guild_message_reports set status = 'dismissed', handled_by = v_uid, handled_at = now(), note = v_note where id = v_r.id;
  end if;
  return true;
end;
$function$;

revoke all on function public.titan_guild_message_report_v1(uuid, text, text), public.titan_guild_message_reports_admin_list_v1(),
  public.titan_guild_message_report_resolve_v1(uuid, text, text) from public, anon;
grant execute on function public.titan_guild_message_report_v1(uuid, text, text), public.titan_guild_message_reports_admin_list_v1(),
  public.titan_guild_message_report_resolve_v1(uuid, text, text) to authenticated;

-- The client's switch is the server flag guild_report_v1: « Signaler » appears only once the owner opens it (absent or false = hidden, see
-- mobile/src/data/flags.ts). E3 (8 December 2026): the flag is NOT seeded here any more. The canonical contract
-- (sql/tests/300_feature_flags.sql) is that no migration seeds a flag — nothing changes until an administrator sets one — and that
-- test failed once this file was replayed on a replica. An absent flag reads as closed, exactly like the seeded closed row did.
