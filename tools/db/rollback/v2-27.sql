-- Undoes the package release-v2-27 (mission N8; migration 20270105210100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.cordee_commune ».
-- Lost: the phones registered for notices and the notices waiting, useless and risky without the functions that forget them; the common challenges and
--   their results, which the previous screen would show as broken ones; the stones of a person who erases their account while the package is out: they go
--   with their line, and the goal of the work goes down when the package comes back. With the package in place, they stay in the total, without a name.
-- Kept: the works and their stones, the outings, the session proposals, the replies, the sport profiles, the choices of notices, the words left on
--   cairns, and the reports about them. Nobody can read any of it: closed tables, no function. All of it is found again when the package comes back.
--   Meanwhile « Exporter toutes mes données » does not list it: add it by hand to the export of a person who asks. The deletion of an account still
--   removes what that person wrote: each inscription waits on the line of its author. Teams, members, codes, messages, relations and blocks are not
--   touched.
-- Note: if the last message speaks of auth.users, one function that does nothing stays in the schema private: 00-check-before.sql then counts one too
--   many. The package is undone all the same, and can be applied again.
-- Undo first: v2-44, v2-43, v2-42, v2-39, v2-38, v2-36, v2-34. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-27/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105210100') then raise exception 'NOT_APPLIED: release-v2-27 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_blocked_between(uuid,uuid)', 'ee173febb8106384b8cec89de17f6065'),
    ('private.titan_cordee_relay_late(uuid,uuid,date,timestamp with time zone,timestamp with time zone,interval)', '9a883c3384c97dfd044129f54efdb8aa'),
    ('private.titan_cordee_relay_offline(uuid,uuid)', '560928194b0be0fd1493f7f407cfd4e8'),
    ('private.titan_cordee_relay_state(uuid,uuid)', 'a7723502dc6c4221b31f7e183c13cc66'),
    ('private.titan_cordee_state(uuid,uuid)', 'c3eea3335ec2d9353a02a8b8be93878a'),
    ('private.titan_crew_apart(uuid,uuid)', 'a3eb70f28714831b9a5f8f8e2a9a71a9'),
    ('private.titan_crew_before_account_delete()', '6e5a758d51611a691bf4ab58e447af70'),
    ('private.titan_crew_blocked()', '79830461d7b252a92501e4235592f06c'),
    ('private.titan_crew_catalogue(text)', '59d41adf6da4e040c8697d91a0767b43'),
    ('private.titan_crew_enter_guard()', 'bd753d6dc8042a359556dc55e3f931e4'),
    ('private.titan_crew_expel(uuid,uuid)', 'ffc1474f0622f96cd40b934d375c5920'),
    ('private.titan_crew_goal(uuid)', '57d256cbac5f0109f7ebd412be671f6e'),
    ('private.titan_crew_member_moved()', '5c35c7af6022e9c6bb0488243c1bf466'),
    ('private.titan_crew_of(uuid)', 'd07aa7c4fda22e91d11fa47f2aa4b5b3'),
    ('private.titan_crew_part(uuid,uuid)', 'f7383cfa0f01cd58a2f19181e89697e8'),
    ('private.titan_crew_person(uuid,uuid)', '82179f1bc93a66b249706ff7342f0d75'),
    ('private.titan_crew_regular(uuid,integer)', '9f46ee8c83b3c7d8a450676e289db054'),
    ('private.titan_crew_resting(uuid)', '9f234e3335978d4469d08f78dd37428e'),
    ('private.titan_crew_settle(uuid)', 'cd73c922ea0926c091bdb90effae3c1c'),
    ('private.titan_crew_stones(uuid,date,date)', '4d73a3142a9ad77a1430b68ad29eff57'),
    ('private.titan_crew_text(text,integer)', 'b4697b342ae635d09433fa823b689ae1'),
    ('private.titan_crew_uid(boolean)', '6a0f43f38888edcdff8bb1579a0421b1'),
    ('private.titan_crew_unfriended()', '68edc61ec79cea9e0cf241c944f4c370'),
    ('private.titan_crew_view(uuid)', '074aacc662ee4cc3a70c0c7df35f2750'),
    ('private.titan_crew_work_view(uuid,uuid)', '313bb110980971f15cfca6f1d9fe30e7'),
    ('private.titan_defi_progress(uuid,uuid)', '3327797073a6bb5f623598213cf5a4f1'),
    ('private.titan_defis_view(uuid)', 'b8571a0699be876dd9eba38485e7a69e'),
    ('private.titan_export_extras_before_crew_v1(uuid)', '374ca7813299bea2429203b50f9b9785'),
    ('private.titan_export_extras_v1(uuid)', '53928e424870498cf9f117a11bf9b6e4'),
    ('private.titan_moment_open(uuid,uuid)', 'cec076e65504141a1a836a7c04db68a2'),
    ('private.titan_notice(uuid,text,uuid)', '05019152454b10ab88a4e8d7a9300a8d'),
    ('private.titan_notice_coach()', '47966616929079080f3f1a2f5b8437f2'),
    ('private.titan_outing_view(uuid,uuid)', '1f376e3bc5add87bfaacb92da69817d0'),
    ('private.titan_outings_view(uuid)', 'a7223cb22135191ad83c25340462772b'),
    ('private.titan_replies_view(uuid,uuid)', '8681ec7b65f372c857aae08c4cebc3c5'),
    ('public.titan_buddy_v1()', 'd12564d582210e272e10b2673e8d09b7'),
    ('public.titan_cairn_word_v1(text,text,text)', '35a5fd465cf7de39762d24c8c800125a'),
    ('public.titan_club_refuge_v1(uuid)', '041c2b43fbefcfff811ac854a258208c'),
    ('public.titan_content_report_resolve_v1(uuid,text,text)', '176287896ca797207da9377a52c911a3'),
    ('public.titan_content_report_v1(text,uuid,uuid,text,text)', '6eae16252632cbcc3ae1bf4ab1ee47b6'),
    ('public.titan_cordee_relay_v1(uuid,text)', '694b2bd2f063ca81e0e2e70ec1a16298'),
    ('public.titan_crew_act_v1(text,jsonb)', 'ed01336431a2ba03418a0c7f6a6c598a'),
    ('public.titan_crew_v1()', 'af1d6c7e6110848bff483727d67b4a7a'),
    ('public.titan_defi_create_v1(jsonb)', '26b867d3b0f2d67b4de00b8738233a20'),
    ('public.titan_defi_result_v1(uuid,jsonb)', 'eafbea7773e03f9061253efbcd194145'),
    ('public.titan_defis_v1()', 'fe7433f5e951b9b4b3163566c101fa0c'),
    ('public.titan_device_v1(text,text,text)', '3de5b2ddaa01259a0340a0fe044d0d0b'),
    ('public.titan_feed_v1(timestamp with time zone)', '4b408ae0e95688587d838957bba8be23'),
    ('public.titan_friend_cairns_v1(text)', 'cb3b866d858506e65c4f008db3c6c1b0'),
    ('public.titan_guild_week()', '64bbdd24a8429111ce01886b01b88ff2'),
    ('public.titan_notice_prefs_v1(jsonb)', '96ef1349338cf28e9a3532768dab4605'),
    ('public.titan_notices_due_v1(integer)', '493f69538c8a914937997c71e29440d8'),
    ('public.titan_notices_sent_v1(uuid[],text[])', '77778fbad809234f92bfc4af3522b3a0'),
    ('public.titan_outing_act_v1(uuid,text,uuid)', '831761deafc6af175bc7578bea566044'),
    ('public.titan_outing_save_v1(jsonb)', 'c526fb78ebdb36f3b13ca0e1c3955661'),
    ('public.titan_outings_v1()', 'b976345001e487380e6d56706258a7b2'),
    ('public.titan_proposal_v1(text,jsonb)', '16f2f76363f7a1b9da2926470f092c92'),
    ('public.titan_proposals_v1()', '17541c4d283178c3b0e3483f7ab5c5f3'),
    ('public.titan_ranking_v1(text)', '3426ef1e17682bddc2628eb19d313c6c'),
    ('public.titan_regularity_v1()', 'f93d90911a07e7e23a1d8148113bddd6'),
    ('public.titan_reply_v1(uuid,text,uuid)', 'c4850b289b59311ff0deda34f70ba4fe'),
    ('public.titan_social_overview()', '4e70f8bd22ad144e788b2d40abf4131f'),
    ('public.titan_sport_profile_save_v1(jsonb)', '0ff5d9960f4815c57bb6e08b39b60e1c'),
    ('public.titan_sport_profile_v1(uuid)', '994366e19e07e92ec10d796d2a06116f'),
    ('public.titan_waiting_v1()', 'cd4fe5bb999328d8bc53dfd9083cde38')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-27 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ ('\m(titan_blocked_between|titan_cairn_word_v1|titan_club_refuge_v1|titan_common_challenges|titan_common_results|titan_cordee_relay_late|'
      || 'titan_cordee_relay_offline|titan_crew_act_v1|titan_crew_apart|titan_crew_before_account_delete|titan_crew_blocked|titan_crew_catalogue|'
      || 'titan_crew_enter_guard|titan_crew_expel|titan_crew_goal|titan_crew_invites|titan_crew_member_moved|titan_crew_of|titan_crew_part|titan_crew_person|'
      || 'titan_crew_regular|titan_crew_resting|titan_crew_settle|titan_crew_stones|titan_crew_text|titan_crew_uid|titan_crew_unfriended|titan_crew_v1|'
      || 'titan_crew_view|titan_crew_work_view|titan_crew_workers|titan_defi_create_v1|titan_defi_progress|titan_defi_result_v1|titan_defis_v1|titan_defis_view|'
      || 'titan_device_v1|titan_export_extras_before_crew_v1|titan_feed_v1|titan_friend_cairns_v1|titan_moment_open|titan_moment_replies|titan_notice|'
      || 'titan_notice_coach|titan_notice_prefs|titan_notice_prefs_v1|titan_notices|titan_notices_due_v1|titan_notices_sent_v1|titan_outing_act_v1|'
      || 'titan_outing_guests|titan_outing_save_v1|titan_outing_view|titan_outings|titan_outings_v1|titan_outings_view|titan_proposal_v1|titan_proposals_v1|'
      || 'titan_push_devices|titan_regularity_v1|titan_replies_view|titan_reply_v1|titan_session_proposals|titan_sport_profile_save_v1|titan_sport_profile_v1|'
      || 'titan_sport_profiles|titan_waiting_v1)\M')
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-27 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop trigger titan_crew_enter_guard on public.guild_members;
drop trigger titan_crew_member_moved on public.guild_members;
drop trigger titan_crew_unfriended on public.friendships;
drop trigger titan_crew_blocked on public.titan_user_blocks;
drop trigger titan_notice_coach on private.titan_coach_messages;
-- auth.users belongs to Supabase. If this role may not take a trigger away from it, the trigger stays and its function does nothing any more.
do $$ begin
  drop trigger aa_titan_crew_before_account_delete on auth.users;
  drop function private.titan_crew_before_account_delete();
exception when insufficient_privilege then
  create or replace function private.titan_crew_before_account_delete() returns trigger language plpgsql security definer set search_path to '' as 'begin return old; end';
  raise notice 'auth.users keeps the trigger aa_titan_crew_before_account_delete (%): it does nothing any more', sqlerrm;
end $$;

-- What the previous constraints and the previous screen cannot hold.
delete from public.titan_challenges where kind = 'commun';
delete from private.titan_retention_rules where id in ('notices', 'notices_waiting');
alter table public.titan_challenges drop constraint titan_challenges_metric_check, drop constraint titan_challenges_kind_check;
alter table public.titan_challenges add constraint titan_challenges_metric_check CHECK ((metric = ANY (ARRAY['effort_minutes'::text, 'active_days'::text, 'distance_km'::text, 'sessions'::text, 'pitches'::text])));
alter table public.titan_challenges add constraint titan_challenges_kind_check CHECK ((((kind = 'individual'::text) AND (metric <> 'pitches'::text) AND (route IS NULL) AND (pace IS NULL) AND (summited_at IS NULL)) OR ((kind = 'cordee'::text) AND (metric = 'pitches'::text) AND (route = ANY (ARRAY['aube'::text, 'marees'::text, 'forge'::text, 'aurores'::text])) AND (pace = ANY (ARRAY['douce'::text, 'reguliere'::text, 'soutenue'::text])))));

-- The functions of before, word for word, as PostgreSQL wrote them down just before the package.
CREATE OR REPLACE FUNCTION private.titan_cordee_relay_state(p_challenge uuid, p_viewer uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c public.titan_challenges%rowtype;
  v_r private.titan_cordee_relays%rowtype;
  v_o private.titan_cordee_relay_turns%rowtype;
  v_my text;
  v_active boolean;
  v_status text;
  v_can text := null;
  v_hint text;
  v_has boolean;
  v_flag boolean;
  v_reprise boolean;
  v_holder uuid;
  v_for_me boolean := false;
  v_turn jsonb := '[]'::jsonb;
  v_handover jsonb := null;
  v_choices jsonb := null;
  v_others integer;
begin
  select * into v_c from public.titan_challenges where id = p_challenge and kind = 'cordee';
  if not found or v_c.route <> 'aube' then return null; end if;
  select * into v_r from private.titan_cordee_relays where challenge_id = p_challenge;
  v_flag := private.titan_flag_on('screens.cordee_relay');
  -- Closed flag: a relay already played stays readable, an unplayed one is not shown.
  if v_r.challenge_id is null and not v_flag then return null; end if;
  v_reprise := private.titan_flag_on('screens.cordee_reprise');
  select status into v_my from public.titan_challenge_members where challenge_id = p_challenge and user_id = p_viewer;
  v_active := v_c.summited_at is null and now() <= v_c.ends_at;
  v_status := case when v_r.confirmed_at is not null then 'confirmed' when v_r.challenge_id is not null then 'opened' else 'waiting' end;
  if v_status = 'opened' and v_active then
    v_holder := private.titan_cordee_relay_holder(p_challenge);
    select * into v_o from private.titan_cordee_relay_offer(p_challenge);
    if v_o.id is not null and p_viewer is distinct from v_o.from_user and v_my = 'joined'
       and (v_o.to_user is null or v_o.to_user = p_viewer)
       and private.titan_cordee_relay_can_take(p_challenge, p_viewer, v_r.opened_by, v_o.from_user) then
      v_for_me := true;
    end if;
  end if;
  if v_status = 'confirmed' then
    v_hint := 'done';
  elsif not v_active then
    v_hint := 'closed';
  elsif v_my is distinct from 'joined' then
    v_hint := 'join';
  elsif v_status = 'waiting' then
    v_has := exists (select 1 from private.titan_cordee_relay_session(p_challenge, p_viewer, null, null));
    v_hint := case when v_has then 'transmit' else 'session' end;
    if v_has and v_flag then v_can := 'transmit'; end if;
  elsif v_r.opened_by = p_viewer then
    -- The group became too small to pass the relay: nobody else is roped in (eligibility is not disclosed, only presence).
    select count(*)::integer into v_others from public.titan_challenge_members m
     where m.challenge_id = p_challenge and m.status = 'joined' and m.user_id <> p_viewer;
    v_hint := case when v_others = 0 then 'alone' else 'own' end;
  elsif v_holder is not null and v_holder <> p_viewer then
    v_hint := case when v_for_me then 'offered' else 'held' end;
  else
    v_has := exists (select 1 from private.titan_cordee_relay_session(p_challenge, p_viewer, v_r.opened_day, v_r.opened_at));
    if v_holder = p_viewer then
      v_hint := case when v_o.id is not null then 'paused' when v_has then 'holder' else 'holder_session' end;
    else
      v_hint := case when v_has then 'confirm' else 'other_day' end;
    end if;
    if v_has and v_flag and (v_holder is null or v_holder = p_viewer)
       and private.titan_cordee_relay_can_take(p_challenge, p_viewer, v_r.opened_by, null) then
      v_can := 'confirm';
    end if;
  end if;
  -- The optional turn actions: take a free relay, hand it over, withdraw one's offer, accept an offer. Nothing else is ever prompted.
  if v_status = 'opened' and v_active and v_my = 'joined' then
    if v_holder = p_viewer and v_o.id is not null and v_o.from_user = p_viewer then
      v_turn := '["withdraw"]'::jsonb;
    elsif v_reprise and v_for_me then
      v_turn := '["accept"]'::jsonb;
    elsif v_reprise and v_holder = p_viewer then
      v_turn := '["handover"]'::jsonb;
      select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(nullif(p.username, ''), 'Athlète'))
                                order by lower(coalesce(p.username, '')), m.user_id), '[]'::jsonb)
        into v_choices
        from public.titan_challenge_members m left join public.profiles p on p.id = m.user_id
       where m.challenge_id = p_challenge and m.status = 'joined' and m.user_id <> p_viewer
         and private.titan_cordee_relay_can_take(p_challenge, m.user_id, v_r.opened_by, p_viewer)
         and private.titan_member_named(p_viewer, m.user_id, p_challenge);
    elsif v_reprise and v_holder is null and private.titan_cordee_relay_can_take(p_challenge, p_viewer, v_r.opened_by, null) then
      v_turn := '["take"]'::jsonb;
    end if;
  end if;
  -- A pending handover: everyone roped in sees that it is pending; whom it is offered to only its author and its recipient. No reason.
  if v_o.id is not null and v_my = 'joined' then
    v_handover := jsonb_build_object('pending', true, 'mine', v_o.from_user = p_viewer, 'forMe', v_for_me,
      'open', case when v_o.from_user = p_viewer or v_for_me then v_o.to_user is null end,
      'to', case when v_o.from_user = p_viewer and v_o.to_user is not null then private.titan_cordee_relay_person(p_challenge, p_viewer, v_o.to_user, null) end,
      'expiresAt', v_o.expires_at);
  end if;
  return jsonb_build_object(
    'step', 'sentinelle', 'status', v_status, 'active', v_active, 'can', v_can, 'hint', v_hint,
    'opener', case when v_r.challenge_id is null then null else private.titan_cordee_relay_person(p_challenge, p_viewer, v_r.opened_by, v_r.opened_family) end,
    'receiver', case when v_r.confirmed_at is null then null else private.titan_cordee_relay_person(p_challenge, p_viewer, v_r.confirmed_by, v_r.confirmed_family) end,
    'holder', case when v_holder is null then null else private.titan_cordee_relay_person(p_challenge, p_viewer, v_holder, null) end,
    'holdUntil', case when v_holder is null then null else (select r.hold_until from private.titan_cordee_relays r where r.challenge_id = p_challenge) end,
    'handover', v_handover, 'turn', v_turn, 'choices', v_choices);
end;
$function$;

CREATE OR REPLACE FUNCTION private.titan_cordee_state(p_challenge uuid, p_viewer uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c public.titan_challenges%rowtype;
  v_share integer; v_cap integer; v_joined integer; v_target integer;
  v_sum integer := 0; v_families jsonb := '[]'::jsonb; v_bonus integer; v_total integer; v_contributors integer := 0; v_pending integer;
  v_members jsonb := '[]'::jsonb; v_me jsonb := null; v_my_status text;
  v_kept integer := 0; v_kept_members integer := 0; v_kept_target integer := 0;
  r record; m jsonb; v_named boolean; v_counted integer;
begin
  select * into v_c from public.titan_challenges where id = p_challenge and kind = 'cordee';
  if not found then return null; end if;
  select status into v_my_status from public.titan_challenge_members where challenge_id = p_challenge and user_id = p_viewer;
  v_share := greatest(1, round(v_c.target))::integer;
  v_cap := ceil(v_share * 1.5)::integer;
  select count(*)::integer into v_joined from public.titan_challenge_members where challenge_id = p_challenge and status = 'joined';
  -- An invited friend who has not answered yet already counts in the target during the first 48 hours (the time to answer, in which no
  -- cordée summits): nobody summits alone while friends are on the way (declining lowers it at once). After that only joined members
  -- count, so a silent invitation never blocks the summit. A cordée formed alone, with no invitation, stays a solo climb.
  select count(*)::integer into v_pending from public.titan_challenge_members where challenge_id = p_challenge and status = 'invited'
     and now() < v_c.starts_at + interval '48 hours';
  for r in select mm.user_id, mm.status, p.username from public.titan_challenge_members mm left join public.profiles p on p.id = mm.user_id
            where mm.challenge_id = p_challenge and mm.status in ('joined', 'invited') order by mm.status, mm.joined_at nulls last, mm.user_id loop
    v_named := private.titan_member_named(p_viewer, r.user_id, p_challenge);
    if r.status = 'joined' then
      m := private.titan_cordee_member(p_challenge, r.user_id);
      v_counted := least(v_cap, (m->>'pitches')::integer);
      v_sum := v_sum + v_counted;
      if v_counted > 0 then v_contributors := v_contributors + 1; end if;
      select coalesce(jsonb_agg(distinct f), '[]'::jsonb) into v_families
        from (select jsonb_array_elements_text(v_families) as f union select jsonb_array_elements_text(m->'families')) u;
    else
      m := jsonb_build_object('pitches', 0, 'days', 0, 'families', '[]'::jsonb); v_counted := 0;
    end if;
    if r.user_id = p_viewer then
      v_me := jsonb_build_object('pitches', (m->>'pitches')::integer, 'counted', v_counted, 'days', (m->>'days')::integer,
        'families', m->'families', 'strand', v_counted >= v_share);
    end if;
    v_members := v_members || jsonb_build_array(case when v_named then jsonb_build_object(
        'id', r.user_id, 'name', coalesce(nullif(r.username, ''), 'Athlète'), 'status', r.status, 'me', r.user_id = p_viewer,
        'pitches', v_counted, 'strand', v_counted >= v_share, 'families', m->'families')
      -- Someone the viewer may not see (not a friend, not a link partner, or blocked): present, nothing personal.
      else jsonb_build_object('id', null, 'name', 'Membre de la cordée', 'status', r.status, 'me', false) end);
  end loop;
  -- V1.8.2: members who left (recorded departures only) keep what they brought before leaving; their part of the target is that much.
  for r in select mm.user_id, mm.left_at from public.titan_challenge_members mm
            where mm.challenge_id = p_challenge and mm.status = 'left' and mm.left_at is not null and mm.left_at > v_c.starts_at loop
    m := private.titan_cordee_member_until(p_challenge, r.user_id, r.left_at);
    v_counted := least(v_cap, (m->>'pitches')::integer);
    if v_counted > 0 then
      v_kept := v_kept + v_counted;
      v_kept_members := v_kept_members + 1;
      v_kept_target := v_kept_target + least(v_share, v_counted);
      v_sum := v_sum + v_counted;
      v_contributors := v_contributors + 1;
      select coalesce(jsonb_agg(distinct f), '[]'::jsonb) into v_families
        from (select jsonb_array_elements_text(v_families) as f union select jsonb_array_elements_text(m->'families')) u;
    end if;
  end loop;
  v_target := v_share * greatest(1, v_joined + v_pending) + v_kept_target;
  v_bonus := least(8, 2 * greatest(0, jsonb_array_length(v_families) - 1));
  v_total := v_sum + v_bonus;
  return jsonb_build_object(
    'id', v_c.id, 'title', v_c.title, 'route', v_c.route, 'pace', v_c.pace, 'startsAt', v_c.starts_at, 'endsAt', v_c.ends_at,
    'days', greatest(1, round(extract(epoch from (v_c.ends_at - v_c.starts_at)) / 86400))::integer,
    'status', case when v_c.summited_at is not null then 'summited' when now() > v_c.ends_at then 'ended' else 'active' end,
    'summitedAt', v_c.summited_at, 'mine', v_c.creator_id = p_viewer, 'myStatus', v_my_status,
    'share', v_share, 'cap', v_cap, 'target', v_target, 'longueurs', v_sum, 'variety', v_bonus, 'total', least(v_total, v_target),
    'pending', v_pending, 'contributors', v_contributors,
    -- With friends in it (joined, invited in the first 48 hours, or gone after bringing a longueur), two members must have brought one.
    'needs', least(2, v_joined + v_pending + v_kept_members),
    'kept', v_kept,
    'percent', least(100, floor(100.0 * v_total / greatest(1, v_target)))::integer,
    'camps', least(4, floor(4.0 * v_total / greatest(1, v_target)))::integer,
    'families', v_families, 'joined', v_joined, 'members', v_members, 'me', v_me,
    'title_key', 'cordee:' || v_c.route,
    'earned', v_c.summited_at is not null and exists (select 1 from private.titan_challenge_results x where x.challenge_id = v_c.id and x.user_id = p_viewer and x.reached));
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_guild_week()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds%rowtype;
  v_monday date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_from timestamptz := v_monday::timestamp at time zone 'Europe/Paris';
  v_members jsonb;
  v_total numeric;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select g.* into v_guild from public.guild_members gm join public.guilds g on g.id = gm.guild_id where gm.user_id = v_uid limit 1;
  if v_guild.id is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'name', x.name, 'role', x.role, 'minutes', round(x.minutes), 'days', x.days) order by x.minutes desc) filter (where x.user_id <> all (private.titan_my_blocks())), '[]'::jsonb),
         coalesce(sum(x.minutes), 0)
    into v_members, v_total
    from (
      select gm.user_id, gm.role, coalesce(p.username, 'Athlète') as name,
             coalesce(sum(d.minutes), 0) as minutes, count(*) filter (where d.active)::integer as days
      from public.guild_members gm
      left join public.profiles p on p.id = gm.user_id
      left join lateral private.titan_day_totals(gm.user_id, v_monday, v_monday + 7, v_from - interval '1 day') d on true
      where gm.guild_id = v_guild.id
      group by gm.user_id, gm.role, p.username
    ) x;
  return jsonb_build_object('guild_id', v_guild.id, 'week_start', v_from, 'target', v_guild.weekly_effort_target,
    'minutes', round(v_total), 'members', v_members);
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_buddy_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_b private.titan_buddies%rowtype;
  v_partner uuid;
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_mine integer := 0;
  v_theirs integer := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_b from private.titan_buddies b where (b.inviter_id = v_uid or b.invitee_id = v_uid) and b.status in ('pending', 'active') limit 1;
  if found and not private.titan_buddy_live(v_b.id) then
    -- The relationship has lapsed (period over, friendship gone, a block, a suspension): it ends here; a completed period is frozen.
    perform private.titan_buddy_close(v_b.id);
    v_b := null;
  end if;
  if v_b.id is null then
    return jsonb_build_object('status', 'none', 'last', private.titan_buddy_last(v_uid), 'friends', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Ami')) order by p.username)
        from public.friendships f join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
       where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and coalesce(f.status, 'accepted') = 'accepted' and not coalesce(p.is_suspended, false)
         and private.titan_are_friends(v_uid, p.id)
         and not exists (select 1 from private.titan_buddies x where x.status in ('pending', 'active') and p.id in (x.inviter_id, x.invitee_id))), '[]'::jsonb));
  end if;
  v_partner := case when v_b.inviter_id = v_uid then v_b.invitee_id else v_b.inviter_id end;
  if v_b.status = 'pending' then
    return jsonb_build_object('status', 'pending', 'id', v_b.id, 'role', case when v_b.inviter_id = v_uid then 'inviter' else 'invitee' end,
      'partner', jsonb_build_object('id', v_partner, 'name', coalesce((select p.username from public.profiles p where p.id = v_partner), 'Ami')));
  end if;
  v_mine := private.titan_buddy_days(v_uid, v_b.starts_on, v_b.ends_on, v_b.accepted_at);
  v_theirs := private.titan_buddy_days(v_partner, v_b.starts_on, v_b.ends_on, v_b.accepted_at);
  return jsonb_build_object('status', 'active', 'id', v_b.id, 'role', case when v_b.inviter_id = v_uid then 'inviter' else 'invitee' end,
    'partner', jsonb_build_object('id', v_partner, 'name', coalesce((select p.username from public.profiles p where p.id = v_partner), 'Ami')),
    'startsOn', v_b.starts_on, 'endsOn', v_b.ends_on, 'daysLeft', greatest(0, v_b.ends_on - v_today + 1), 'target', v_b.target_days,
    'myDays', v_mine, 'partnerDays', v_theirs, 'together', v_mine + v_theirs,
    'nudgedToday', exists (select 1 from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_uid and n.day = v_today),
    'nudgesReceived', (select count(*) from private.titan_buddy_nudges n where n.buddy_id = v_b.id and n.from_user = v_partner));
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_content_report_resolve_v1(p_report uuid, p_action text, p_note text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

CREATE OR REPLACE FUNCTION public.titan_content_report_v1(p_kind text, p_target_user uuid, p_target_id uuid, p_reason text, p_details text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

CREATE OR REPLACE FUNCTION public.titan_cordee_relay_v1(p_id uuid, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_c public.titan_challenges%rowtype;
  v_r private.titan_cordee_relays%rowtype;
  v_s record;
  v_holder uuid;
  v_changed boolean := false;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = v_uid and coalesce(is_suspended, false)) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if not private.titan_flag_on('screens.cordee_relay') then raise exception 'FEATURE_DISABLED' using errcode = '42501'; end if;
  if p_id is null or p_action is null or p_action not in ('transmit', 'confirm') then raise exception 'RELAY_INVALID' using errcode = '22023'; end if;
  -- Only a joined member reaches the cordée at all (an invitee, a former member or a stranger reads « not found »).
  if not exists (select 1 from public.titan_challenge_members m join public.titan_challenges c on c.id = m.challenge_id
                  where m.challenge_id = p_id and m.user_id = v_uid and m.status = 'joined' and c.kind = 'cordee') then
    raise exception 'CHALLENGE_NOT_FOUND' using errcode = 'P0002';
  end if;
  perform private.titan_cordee_settle(p_id);
  -- The row lock serialises every relay action on this cordée (and its summit): one opener, one receiver, one holder.
  select * into v_c from public.titan_challenges where id = p_id for update;
  if v_c.route <> 'aube' then raise exception 'RELAY_NOT_ON_ROUTE' using errcode = '22023'; end if;
  perform private.titan_cordee_relay_tidy(p_id);
  select * into v_r from private.titan_cordee_relays where challenge_id = p_id;
  if p_action = 'transmit' then
    if v_r.challenge_id is not null then
      if v_r.opened_by is distinct from v_uid then raise exception 'RELAY_ALREADY_OPEN' using errcode = '22023'; end if;
    else
      if v_c.summited_at is not null or now() > v_c.ends_at then raise exception 'CHALLENGE_ENDED' using errcode = '22023'; end if;
      select * into v_s from private.titan_cordee_relay_session(p_id, v_uid, null, null);
      if v_s.log_id is null then raise exception 'RELAY_NO_SESSION' using errcode = '22023'; end if;
      insert into private.titan_cordee_relays (challenge_id, opened_by, opened_log, opened_day, opened_family)
      values (p_id, v_uid, v_s.log_id, v_s.day, v_s.family) on conflict (challenge_id) do nothing;
      v_changed := found;
    end if;
  else
    if v_r.challenge_id is null then raise exception 'RELAY_NOT_OPEN' using errcode = '22023'; end if;
    if v_r.confirmed_at is not null then
      if v_r.confirmed_by is distinct from v_uid then raise exception 'RELAY_ALREADY_CONFIRMED' using errcode = '22023'; end if;
    else
      -- The first member alone can never pass and receive the same relay.
      if v_r.opened_by = v_uid then raise exception 'RELAY_OWN' using errcode = '22023'; end if;
      if v_c.summited_at is not null or now() > v_c.ends_at then raise exception 'CHALLENGE_ENDED' using errcode = '22023'; end if;
      if v_r.opened_by is not null and exists (select 1 from public.titan_user_blocks k
           where (k.blocker_id = v_uid and k.blocked_id = v_r.opened_by) or (k.blocker_id = v_r.opened_by and k.blocked_id = v_uid)) then
        raise exception 'RELAY_UNAVAILABLE' using errcode = '22023';
      end if;
      -- V1.8.2: a held relay is received by its holder only.
      v_holder := private.titan_cordee_relay_holder(p_id);
      if v_holder is not null and v_holder <> v_uid then raise exception 'RELAY_HELD' using errcode = '22023'; end if;
      select * into v_s from private.titan_cordee_relay_session(p_id, v_uid, v_r.opened_day, v_r.opened_at);
      if v_s.log_id is null then
        if exists (select 1 from private.titan_cordee_relay_session(p_id, v_uid, null, v_r.opened_at)) then
          raise exception 'RELAY_OTHER_DAY' using errcode = '22023';
        end if;
        raise exception 'RELAY_NO_SESSION' using errcode = '22023';
      end if;
      update private.titan_cordee_relays
         set confirmed_by = v_uid, confirmed_log = v_s.log_id, confirmed_day = v_s.day, confirmed_family = v_s.family, confirmed_at = now()
       where challenge_id = p_id and confirmed_at is null;
      v_changed := found;
      update private.titan_cordee_relay_turns set status = 'closed', resolved_at = now() where challenge_id = p_id and status = 'pending';
    end if;
  end if;
  return private.titan_cordee_relay_state(p_id, v_uid) || jsonb_build_object('changed', v_changed);
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_ranking_v1(p_sport text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '10s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_sport text := nullif(btrim(coalesce(p_sport, '')), '');
  v_in boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if v_sport is not null and v_sport !~ '^[a-z0-9_]{1,40}$' then raise exception 'SPORT_INVALID' using errcode = '22023'; end if;
  select exists (select 1 from private.titan_ranking_optin o where o.user_id = v_uid) into v_in;
  if not v_in then return jsonb_build_object('optedIn', false, 'formula', 1); end if;
  return jsonb_build_object('optedIn', true, 'formula', 1, 'sport', v_sport, 'entries', coalesce((
    select jsonb_agg(jsonb_build_object('rank', x.rnk, 'name', x.name, 'score', x.score, 'activeDays', x.active_days, 'progressPct', x.progress_pct, 'me', x.is_me) order by x.rnk, x.active_days desc, x.name)
      from (select r.*, rank() over (order by r.score desc) as rnk
              from (select p.id, coalesce(p.username, 'Ami') as name, (p.id = v_uid) as is_me, s.score, s.active_days, s.progress_pct
                      from (select v_uid as id union all select f.id from private.titan_friend_ids(v_uid) f) a
                      join private.titan_ranking_optin o on o.user_id = a.id
                      join public.profiles p on p.id = a.id
                      cross join lateral private.titan_fair_score(p.id, v_sport) s
                     where not coalesce(p.is_suspended, false)) r
             -- A hundred lines at most: mine, then the best ones, with their rank among all.
             order by r.is_me desc, r.score desc limit 100) x), '[]'::jsonb),
    'me', (select jsonb_build_object('score', s.score, 'activeDays', s.active_days, 'recentMinutes', s.recent_minutes, 'previousMinutes', s.previous_minutes, 'progressPct', s.progress_pct)
             from private.titan_fair_score(v_uid, v_sport) s));
end;
$function$;

CREATE OR REPLACE FUNCTION public.titan_social_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '8s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_code text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_me from public.profiles where id = v_uid;
  v_code := v_me.friend_code;
  if v_code is null or v_code !~ '^TN-[A-Z2-9]{4,8}$' then
    v_code := public.titan_generate_friend_code();
    update public.profiles set friend_code = v_code where id = v_uid;
  end if;
  return jsonb_build_object(
    'me', jsonb_build_object('id', v_uid, 'friend_code', v_code, 'findable', coalesce((v_me.privacy ->> 'publicProfile')::boolean, false)),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name', coalesce(p.username, 'Athlète'),
        'avatar', coalesce(ap.avatar, 'scout'),
        'level', case when coalesce((p.privacy ->> 'showStats')::boolean, false) then p.level end,
        'week_days', case when coalesce((p.privacy ->> 'showStats')::boolean, false) then (
          -- Their own week, on their own clock: the days their cadence shows.
          select count(*) from (
            select 1 from (select date_trunc('week', private.titan_user_today(p.id))::date as monday) w
            join public.training_logs l on l.user_id = p.id and l.archived_at is null and l.is_suspicious is not true
              and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
              and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
            where private.titan_session_day(l.date, l.details) >= w.monday
            group by private.titan_session_day(l.date, l.details)
            having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details)))) d) end,
        'last_active', case when coalesce((p.privacy ->> 'socialPresence')::boolean, false) then (
          select private.titan_session_day(l.date, l.details) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and l.date <= now() order by l.date desc limit 1) end
      ) order by p.username)
      from public.friendships f
      join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
      left join public.adventure_profiles ap on ap.user_id = p.id
      where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and coalesce(f.status, 'accepted') = 'accepted'
        and not coalesce(p.is_suspended, false)
        and private.titan_are_friends(v_uid, p.id)), '[]'::jsonb),
    'requests_in', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_1
      left join public.adventure_profiles ap on ap.user_id = p.id
      where f.user_id_2 = v_uid and f.status = 'pending' and not coalesce(p.is_suspended, false)
        and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'requests_out', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_2
      where f.user_id_1 = v_uid and f.status = 'pending' and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'moments', coalesce((
      select jsonb_agg(m.j order by m.created_at desc) from (
        select mo.created_at, jsonb_build_object(
          'id', mo.id, 'kind', mo.kind, 'title', mo.title, 'detail', mo.detail, 'sport', mo.sport,
          'created_at', mo.created_at, 'mine', mo.user_id = v_uid, 'visibility', mo.visibility,
          'author', jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout')),
          'cheers', (select count(*) from public.titan_moment_cheers c where c.moment_id = mo.id),
          'cheered', exists (select 1 from public.titan_moment_cheers c where c.moment_id = mo.id and c.user_id = v_uid)) as j
        from (select v_uid as id union all select f.id from private.titan_friend_ids(v_uid) f) a
        -- The last forty of each, through the index (user_id, created_at): nobody else's moment is read.
        cross join lateral (
          select * from public.titan_moments x
          where x.user_id = a.id and not x.hidden and x.created_at > now() - interval '30 days' and (x.visibility = 'friends' or a.id = v_uid)
          order by x.created_at desc limit 40) mo
        join public.profiles p on p.id = mo.user_id
        left join public.adventure_profiles ap on ap.user_id = p.id
        order by mo.created_at desc limit 40) m), '[]'::jsonb),
    'challenges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'metric', c.metric, 'sport', c.sport, 'target', c.target,
        'starts_at', c.starts_at, 'ends_at', c.ends_at, 'mine', c.creator_id = v_uid, 'my_status', me.status,
        'status', case when now() > c.ends_at then 'ended' else 'active' end,
        -- A member is named (id, name, progress) only for themselves, for their accepted, unblocked friends, and for the two players
        -- of an invitation link (the one who created it and the one who used it both agreed to that duel, unless one has since
        -- blocked the other); everyone else is a nameless participant: same keys, no id, no progress.
        'members', (select coalesce(jsonb_agg(
            case when v.shown then jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'status', mm.status,
                   'progress', case when mm.status = 'joined' then private.titan_challenge_progress(c.id, mm.user_id) end)
                 else jsonb_build_object('id', null, 'name', 'Participant', 'status', mm.status, 'progress', null) end
            order by v.shown desc, case when v.shown then p.username end, mm.status), '[]'::jsonb)
          from public.titan_challenge_members mm join public.profiles p on p.id = mm.user_id
          cross join lateral (select (mm.user_id = v_uid or private.titan_are_friends(v_uid, mm.user_id) or (
              exists (select 1 from private.titan_challenge_invites i
                       where i.challenge_id = c.id and i.used_at is not null
                         and ((i.created_by = v_uid and i.used_by = mm.user_id) or (i.created_by = mm.user_id and i.used_by = v_uid)))
              and not exists (select 1 from public.titan_user_blocks k
                               where (k.blocker_id = v_uid and k.blocked_id = mm.user_id) or (k.blocker_id = mm.user_id and k.blocked_id = v_uid)))) as shown) v
          where mm.challenge_id = c.id and mm.status in ('joined', 'invited'))
      ) order by c.ends_at desc)
      from public.titan_challenges c
      join public.titan_challenge_members me on me.challenge_id = c.id and me.user_id = v_uid and me.status in ('joined', 'invited')
      where c.ends_at > now() - interval '14 days' and c.kind = 'individual'), '[]'::jsonb),
    'expedition', public.titan_expedition_board(null),
    'guild', public.titan_guild_week()
  );
end;
$function$;

drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_crew_v1(uuid) rename to titan_export_extras_v1;

drop function private.titan_blocked_between(uuid,uuid),
  private.titan_cordee_relay_late(uuid,uuid,date,timestamp with time zone,timestamp with time zone,interval),
  private.titan_cordee_relay_offline(uuid,uuid), private.titan_crew_apart(uuid,uuid), private.titan_crew_blocked(), private.titan_crew_catalogue(text),
  private.titan_crew_enter_guard(), private.titan_crew_expel(uuid,uuid), private.titan_crew_goal(uuid), private.titan_crew_member_moved(),
  private.titan_crew_of(uuid), private.titan_crew_part(uuid,uuid), private.titan_crew_person(uuid,uuid), private.titan_crew_regular(uuid,integer),
  private.titan_crew_resting(uuid), private.titan_crew_settle(uuid), private.titan_crew_stones(uuid,date,date), private.titan_crew_text(text,integer),
  private.titan_crew_uid(boolean), private.titan_crew_unfriended(), private.titan_crew_view(uuid), private.titan_crew_work_view(uuid,uuid),
  private.titan_defi_progress(uuid,uuid), private.titan_defis_view(uuid), private.titan_moment_open(uuid,uuid), private.titan_notice(uuid,text,uuid),
  private.titan_notice_coach(), private.titan_outing_view(uuid,uuid), private.titan_outings_view(uuid), private.titan_replies_view(uuid,uuid),
  public.titan_cairn_word_v1(text,text,text), public.titan_club_refuge_v1(uuid), public.titan_crew_act_v1(text,jsonb), public.titan_crew_v1(),
  public.titan_defi_create_v1(jsonb), public.titan_defi_result_v1(uuid,jsonb), public.titan_defis_v1(), public.titan_device_v1(text,text,text),
  public.titan_feed_v1(timestamp with time zone), public.titan_friend_cairns_v1(text), public.titan_notice_prefs_v1(jsonb),
  public.titan_notices_due_v1(integer), public.titan_notices_sent_v1(uuid[],text[]), public.titan_outing_act_v1(uuid,text,uuid),
  public.titan_outing_save_v1(jsonb), public.titan_outings_v1(), public.titan_proposal_v1(text,jsonb), public.titan_proposals_v1(),
  public.titan_regularity_v1(), public.titan_reply_v1(uuid,text,uuid), public.titan_sport_profile_save_v1(jsonb), public.titan_sport_profile_v1(uuid),
  public.titan_waiting_v1();

drop table private.titan_push_devices, private.titan_notices, private.titan_common_results, private.titan_common_challenges;

-- An inscription was emptied by the trigger on auth.users when its author's account was erased. Without it, the words wait on a line that goes with
-- the account; the package puts them back on the work when it is applied again.
alter table private.titan_crew_workers add column inscription text;
update private.titan_crew_workers k set inscription = w.inscription from private.atlas_works w
 where w.inscription is not null and k.id = (select x.id from private.titan_crew_workers x where x.work_id = w.id and x.user_id = w.inscribed_by order by x.from_day desc, x.id limit 1);
update private.atlas_works set inscription = null, inscribed_by = null where inscription is not null;

-- Only if the owner accepts, in writing, to lose what the players built and wrote: take away « --ERASE » and the space.
--ERASE drop table private.titan_crew_workers, private.titan_crew_invites, private.titan_outing_guests, private.titan_outings, private.titan_session_proposals, private.titan_moment_replies, private.titan_sport_profiles, private.titan_notice_prefs;
--ERASE delete from private.titan_content_reports where kind in ('reply', 'outing', 'work');
--ERASE alter table private.titan_content_reports drop constraint titan_content_reports_kind_check;
--ERASE alter table private.titan_content_reports add constraint titan_content_reports_kind_check CHECK ((kind = ANY (ARRAY['profile'::text, 'moment'::text, 'challenge'::text, 'guild'::text])));
--ERASE delete from private.atlas_works;
--ERASE drop index private.atlas_works_running_idx, private.atlas_works_inscribed_idx, private.atlas_works_crew_idx;
--ERASE alter table private.atlas_works drop constraint atlas_works_crew_fkey, drop column weeks, drop column starts_on, drop column decor, drop column fire_on, drop column closed_at, drop column inscribed_by;
--ERASE alter table private.atlas_works drop column kept_stones, drop column kept_share, drop column kept_people, alter column crew_id set not null;
--ERASE alter table private.atlas_marks drop column word;

delete from supabase_migrations.schema_migrations where version in ('20270105210100');
notify pgrst, 'reload schema';
commit;
