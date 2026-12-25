-- E3 (8 December 2026) — PROPOSED, NOT APPLIED. Content written by other members (App Store Review Guideline 1.2; owner decision A7).
-- The audit of C3 (§4 bis) found three gaps on every platform: nothing but a guild-chat message and a club announcement could be
-- reported, blocking was only offered from the friends list, and no objectionable word was filtered. This migration closes the
-- server side of the three, without redefining any existing function:
--   1. public.titan_mask_objectionable(text): a small, pure filter (French, English, German) that replaces an objectionable word by
--      « *** ». Whole words only, after folding accents, usual digit/letter swaps and trailing digits: a filter that catches the
--      obvious, not a promise that nothing passes (reports and the team do the rest).
--   2. BEFORE triggers that apply it to what other members read: usernames, Moments (title, detail), challenge titles, guild names
--      and mottos, guild chat messages. Additive: the existing cleaners and guards run as before, the filter runs after them.
--   3. public.titan_content_report_v1: any signed-in member reports a player (name), a Moment, a challenge or a guild. The server
--      copies the reported text itself (never the client), finds the author itself, refuses a report on oneself, keeps one open
--      report per reporter and target, and limits to 20 reports an hour. The team lists the queue and decides
--      (public.titan_content_reports_admin_list_v1, public.titan_content_report_resolve_v1: dismiss, or hide = Moment hidden, name
--      reset, title or motto neutralised); a decision closes every open report on the same target. Suspending an account stays the
--      existing moderation console's job. A report is never shown to the reported person.
-- Blocking needs nothing new: public.titan_block_user already blocks ANY member (friend or not); the app now offers it everywhere.
-- The client shows « Signaler » on these surfaces only while the server flag content_report_v1 is open (absent = closed; no flag is
-- seeded): the app never calls the new function before the owner applies this file and opens the flag.
-- Commitment published in the community rules: a report is read within 24 hours (owner's process, docs/v2/e-final/e3/MODERATION.md).
-- Additive and idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Application (only after the owner's explicit agreement): apply this file, run supabase/proposed/tests/e3_content_moderation.sql on a
-- replica first, then open the flag: select public.titan_admin_feature_flag_set_v1('content_report_v1', true, 100, null, null, false);
-- Rollback (reverse order): close the flag; drop the five triggers (zz_titan_objectionable_* on public.profiles, public.titan_moments,
--   public.titan_challenges, public.guilds, public.guild_messages) and private.titan_objectionable_filter_trigger();
--   drop function public.titan_content_report_resolve_v1(uuid, text, text), public.titan_content_reports_admin_list_v1(),
--   public.titan_content_report_v1(text, uuid, uuid, text, text), public.titan_mask_objectionable(text);
--   drop table private.titan_content_reports. Texts already masked stay masked.

-- ---- 1. the filter -------------------------------------------------------------------------------------------------------------
-- The list is deliberately short and unambiguous in the three languages of the app. Words that are ordinary in one of them are left
-- out on purpose (« retard » is French for a delay, « negro » is a colour and a place name in Spanish, « fag » is a cigarette).
create or replace function public.titan_mask_objectionable(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  c_terms constant text[] := array[
    -- French
    'connard', 'connasse', 'salope', 'pute', 'putain', 'encule', 'enculer', 'pede', 'pedale', 'tarlouze', 'bougnoule', 'bicot', 'youpin',
    'negre', 'negresse', 'fdp', 'ntm', 'batard', 'pouffiasse', 'petasse', 'trouduc', 'nazi', 'hitler',
    -- English
    'nigger', 'nigga', 'faggot', 'cunt', 'whore', 'slut', 'bitch', 'fuck', 'fucker', 'fucking', 'motherfucker', 'asshole', 'kike', 'spic',
    'chink', 'tranny', 'wanker', 'twat', 'bastard', 'dickhead', 'cocksucker',
    -- German
    'hurensohn', 'fotze', 'schlampe', 'nutte', 'wichser', 'arschloch', 'kanake', 'schwuchtel', 'missgeburt', 'neger', 'spast', 'spasti',
    'fick', 'ficker', 'ficken', 'drecksau', 'hure'
  ];
  v_out text := '';
  v_part text;
  v_key text;
begin
  if p_text is null or p_text = '' then return p_text; end if;
  -- Words and the separators between them, in order: the separators are kept as they are.
  for v_part in select (regexp_matches(p_text, '([^[:space:]]+|[[:space:]]+)', 'g'))[1] loop
    if v_part ~ '^[[:space:]]+$' then
      v_out := v_out || v_part;
      continue;
    end if;
    v_key := lower(v_part);
    v_key := translate(v_key, 'àâäáãåçéèêëîïíìôöóòõùûüúñÿ', 'aaaaaaceeeeiiiiooooouuuuny');
    v_key := replace(replace(v_key, 'ß', 'ss'), 'œ', 'oe');
    -- "connard75": trailing digits are decoration; inside the word a digit or a sign usually stands for a letter.
    v_key := regexp_replace(v_key, '[0-9]+[^a-z0-9]*$', '');
    v_key := translate(v_key, '013457@$!', 'oieasta$i');
    v_key := replace(v_key, '$', 's');
    v_key := regexp_replace(v_key, '[^a-z]', '', 'g');
    if v_key = any (c_terms) or (right(v_key, 1) = 's' and left(v_key, -1) = any (c_terms)) then
      v_out := v_out || '***';
    else
      v_out := v_out || v_part;
    end if;
  end loop;
  return v_out;
end;
$function$;
revoke all on function public.titan_mask_objectionable(text) from public, anon, authenticated;
grant execute on function public.titan_mask_objectionable(text) to service_role;

-- ---- 2. applied to what other members read --------------------------------------------------------------------------------------
create or replace function private.titan_objectionable_filter_trigger()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_column text;
  v_row jsonb := to_jsonb(new);
  v_value text;
  v_masked text;
begin
  -- TG_ARGV names the text columns of this table to filter. Only a changed, non-empty value is looked at.
  foreach v_column in array tg_argv loop
    v_value := v_row ->> v_column;
    if v_value is null or v_value = '' then continue; end if;
    if tg_op = 'UPDATE' and v_value is not distinct from (to_jsonb(old) ->> v_column) then continue; end if;
    v_masked := public.titan_mask_objectionable(v_value);
    if v_masked is distinct from v_value then
      -- A name made only of masked words falls back to the neutral default name of the application.
      if tg_table_name = 'profiles' and v_masked !~ '[[:alnum:]]' then v_masked := 'Agent'; end if;
      new := jsonb_populate_record(new, jsonb_build_object(v_column, v_masked));
    end if;
  end loop;
  return new;
end;
$function$;
revoke all on function private.titan_objectionable_filter_trigger() from public, anon, authenticated;

-- "zz_": after the existing guards and cleaners of each table (triggers fire in name order).
drop trigger if exists zz_titan_objectionable_profiles on public.profiles;
create trigger zz_titan_objectionable_profiles before insert or update of username on public.profiles
  for each row execute function private.titan_objectionable_filter_trigger('username');
drop trigger if exists zz_titan_objectionable_moments on public.titan_moments;
create trigger zz_titan_objectionable_moments before insert or update of title, detail on public.titan_moments
  for each row execute function private.titan_objectionable_filter_trigger('title', 'detail');
drop trigger if exists zz_titan_objectionable_challenges on public.titan_challenges;
create trigger zz_titan_objectionable_challenges before insert or update of title on public.titan_challenges
  for each row execute function private.titan_objectionable_filter_trigger('title');
drop trigger if exists zz_titan_objectionable_guilds on public.guilds;
create trigger zz_titan_objectionable_guilds before insert or update of name, motto on public.guilds
  for each row execute function private.titan_objectionable_filter_trigger('name', 'motto');
drop trigger if exists zz_titan_objectionable_guild_messages on public.guild_messages;
create trigger zz_titan_objectionable_guild_messages before insert or update of content on public.guild_messages
  for each row execute function private.titan_objectionable_filter_trigger('content');

-- ---- 3. reports ------------------------------------------------------------------------------------------------------------------
create table if not exists private.titan_content_reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('profile', 'moment', 'challenge', 'guild')),
  target_user uuid references auth.users(id) on delete set null,
  target_id uuid,
  snapshot text check (snapshot is null or char_length(snapshot) <= 500),
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'other')),
  details text check (details is null or char_length(details) <= 300),
  status text not null default 'open' check (status in ('open', 'dismissed', 'hidden')),
  created_at timestamptz not null default now(),
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  note text check (note is null or char_length(note) <= 300)
);
-- One open report per reporter and target; target_key folds the two possible identities of a target into one comparable value.
alter table private.titan_content_reports add column if not exists target_key text
  generated always as (kind || ':' || coalesce(target_id::text, target_user::text, '')) stored;
create unique index if not exists titan_content_reports_open_uniq on private.titan_content_reports (reporter_id, target_key)
  where status = 'open' and reporter_id is not null;
create index if not exists titan_content_reports_status_idx on private.titan_content_reports (status, created_at);
create index if not exists titan_content_reports_target_idx on private.titan_content_reports (target_key);
create index if not exists titan_content_reports_target_user_idx on private.titan_content_reports (target_user) where target_user is not null;
create index if not exists titan_content_reports_reporter_idx on private.titan_content_reports (reporter_id) where reporter_id is not null;
create index if not exists titan_content_reports_handler_idx on private.titan_content_reports (handled_by) where handled_by is not null;
-- RLS on, no policy, no table privilege for API roles: only the SECURITY DEFINER functions below read or write it.
alter table private.titan_content_reports enable row level security;
revoke all on private.titan_content_reports from public, anon, authenticated;

-- The member's report. Answers true (also for a repeat of an open report); refuses with a code otherwise.
-- p_kind 'profile': p_target_user is the player. Other kinds: p_target_id is the Moment, challenge or guild; its author is read here.
create or replace function public.titan_content_report_v1(p_kind text, p_target_user uuid, p_target_id uuid, p_reason text, p_details text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_details text := nullif(btrim(regexp_replace(regexp_replace(coalesce(p_details, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), '');
  v_author uuid;
  v_snapshot text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  perform private.titan_rate_limit(v_uid, 'content_report', 20);
  if p_kind is null or p_kind not in ('profile', 'moment', 'challenge', 'guild') then raise exception 'BAD_KIND' using errcode = '22023'; end if;
  if p_reason is null or p_reason not in ('spam', 'harassment', 'inappropriate', 'other') then raise exception 'BAD_REASON' using errcode = '22023'; end if;
  if v_details is not null and char_length(v_details) > 300 then raise exception 'BAD_DETAILS' using errcode = '22023'; end if;

  -- The author and the copied text come from the database, never from the request. The same answer for an unknown id whatever the kind.
  if p_kind = 'profile' then
    select p.id, p.username into v_author, v_snapshot from public.profiles p where p.id = p_target_user;
  elsif p_kind = 'moment' then
    select m.user_id, concat_ws(' — ', m.title, m.detail) into v_author, v_snapshot from public.titan_moments m where m.id = p_target_id and m.hidden is not true;
  elsif p_kind = 'challenge' then
    select c.creator_id, c.title into v_author, v_snapshot from public.titan_challenges c where c.id = p_target_id;
  else
    select g.owner_id, concat_ws(' — ', g.name, g.motto) into v_author, v_snapshot from public.guilds g where g.id = p_target_id;
  end if;
  if not found then raise exception 'CONTENT_NOT_FOUND' using errcode = '22023'; end if;
  if p_target_user is not null and v_author is distinct from p_target_user then raise exception 'CONTENT_NOT_FOUND' using errcode = '22023'; end if;
  if v_author = v_uid then raise exception 'CANNOT_REPORT_SELF' using errcode = '22023'; end if;

  insert into private.titan_content_reports (kind, target_user, target_id, snapshot, reporter_id, reason, details)
  values (p_kind, v_author, case when p_kind = 'profile' then null else p_target_id end, left(v_snapshot, 500), v_uid, p_reason, v_details)
  on conflict do nothing;
  return true;
end;
$function$;

-- The team's queue: the 100 oldest open reports, with the copied text and the number of open reports on the same target.
create or replace function public.titan_content_reports_admin_list_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.titan_is_admin(auth.uid()) then raise exception 'ADMIN_REQUIRED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'targetUser', r.target_user, 'targetId', r.target_id, 'snapshot', r.snapshot,
             'reason', r.reason, 'details', r.details, 'at', r.created_at,
             'sameTarget', (select count(*) from private.titan_content_reports o where o.status = 'open' and o.target_key = r.target_key)) order by r.created_at)
      from (select * from private.titan_content_reports where status = 'open' order by created_at limit 100) r), '[]'::jsonb);
end;
$function$;

-- Decisions: dismiss (this report only) | hide (the content leaves the screens; every open report on the same target is closed).
create or replace function public.titan_content_report_resolve_v1(p_report uuid, p_action text, p_note text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_r private.titan_content_reports%rowtype;
  v_note text := nullif(btrim(regexp_replace(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), '');
  v_admin_write text := current_setting('titan.admin_profile_write', true);
begin
  if v_uid is null or not private.titan_is_admin(v_uid) then raise exception 'ADMIN_REQUIRED' using errcode = '42501'; end if;
  if p_action is null or p_action not in ('dismiss', 'hide') then raise exception 'BAD_ACTION' using errcode = '22023'; end if;
  if v_note is not null and char_length(v_note) > 300 then raise exception 'BAD_NOTE' using errcode = '22023'; end if;
  select * into v_r from private.titan_content_reports where id = p_report and status = 'open' for update;
  if not found then raise exception 'REPORT_NOT_FOUND' using errcode = '22023'; end if;
  if p_action = 'dismiss' then
    update private.titan_content_reports set status = 'dismissed', handled_by = v_uid, handled_at = now(), note = v_note where id = v_r.id;
    return true;
  end if;
  if v_r.kind = 'moment' and v_r.target_id is not null then
    update public.titan_moments set hidden = true where id = v_r.target_id;
  elsif v_r.kind = 'challenge' and v_r.target_id is not null then
    update public.titan_challenges set title = '—' where id = v_r.target_id;
  elsif v_r.kind = 'guild' and v_r.target_id is not null then
    update public.guilds set motto = null where id = v_r.target_id;
  elsif v_r.kind = 'profile' and v_r.target_user is not null then
    -- The profile guard only lets an administrator's function write another account, behind this transaction-local setting.
    perform set_config('titan.admin_profile_write', 'on', true);
    update public.profiles set username = 'Agent' where id = v_r.target_user;
    perform set_config('titan.admin_profile_write', coalesce(v_admin_write, ''), true);
  end if;
  update private.titan_content_reports set status = 'hidden', handled_by = v_uid, handled_at = now(), note = v_note
   where status = 'open' and target_key = v_r.target_key;
  return true;
end;
$function$;

revoke all on function public.titan_content_report_v1(text, uuid, uuid, text, text), public.titan_content_reports_admin_list_v1(),
  public.titan_content_report_resolve_v1(uuid, text, text) from public, anon;
grant execute on function public.titan_content_report_v1(text, uuid, uuid, text, text), public.titan_content_reports_admin_list_v1(),
  public.titan_content_report_resolve_v1(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
