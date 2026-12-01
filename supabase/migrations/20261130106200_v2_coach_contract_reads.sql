-- V2.0 (mission A3, 1 December 2026) — every read a coach has of a proposal follows the V1.9.1 sharing contract.
--
-- The independent re-read of 20261130106100 (coach export) found four other ways a coach could read, outside the contract the athlete
-- shares (sport, start date), while the link is paused, or after an unlink, the athlete's journal id or the day a session was done:
--   1. the table itself: public.coach_assignments is readable by both participants (policy coach_assignments_participants of
--      20260913134828, link not revoked) with every column, session_id and history included;
--   2. private.titan_coach_portal('assignments') and ('cancel_assignment') return to_jsonb(coach_assignments) (20261121100000);
--   3. private.titan_coach_followup_row (20261130101400) removes the history days only while a session is linked: after the athlete
--      unlinks, the « linked »/« unlinked » days of an out-of-contract session came back to the coach;
--   4. the export section coachFeedback (private.titan_export_extras_v1, 20261130101600) gave the coach session_day after revocation
--      and outside the contract, which titan_coach_feedback_v1 withholds (« out_of_scope »).
--
-- Rule applied everywhere for the COACH (the athlete's own reads are unchanged): the journal id and the days stay visible only while
-- the link is active (not revoked, not paused) and the linked session is inside the contract (same test as titan_coach_followup_row);
-- otherwise session_id is null and the history entries lose their « day ». In-contract reads are unchanged (the V1.9.2 feedback flow
-- still finds the linked session).
--   1. Column privileges: authenticated keeps SELECT on every column of public.coach_assignments except session_id and history (no
--      client reads the table directly: both go through the portal and titan_coach_followup_v1).
--   2. The portal is wrapped (private.titan_coach_portal_before_v2_contract_v1 keeps the old body): assignments/cancel_assignment rows
--      are projected for the coach.
--   3. titan_coach_followup_row is wrapped: for the coach, the history keeps its days only while linked.in_scope is true.
--   4. The export chain is wrapped once more: coachFeedback.session_day follows the same rule for the coach.
--
-- Additive and idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback (reverse order): drop function private.titan_export_extras_v1(uuid); alter function
-- private.titan_export_extras_before_v2_contract_v1(uuid) rename to titan_export_extras_v1; drop function
-- private.titan_coach_followup_row(public.coach_assignments, public.coach_links, text); alter function
-- private.titan_coach_followup_row_before_v2_contract_v1(public.coach_assignments, public.coach_links, text) rename to
-- titan_coach_followup_row; drop function private.titan_coach_portal(text, jsonb); alter function
-- private.titan_coach_portal_before_v2_contract_v1(text, jsonb) rename to titan_coach_portal; grant execute on function
-- private.titan_coach_portal(text, jsonb) to authenticated; drop function private.titan_coach_assignment_for_v1(jsonb, uuid);
-- revoke select on public.coach_assignments from authenticated; grant select on public.coach_assignments to authenticated (anon and PUBLIC
-- have no grant in production).

-- The projection of one proposal row (to_jsonb(coach_assignments)) for the caller: unchanged for the athlete; for the coach, the journal id
-- and the history days only inside the contract of an active link.
create or replace function private.titan_coach_assignment_for_v1(p_row jsonb, p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_a public.coach_assignments%rowtype; v_l public.coach_links%rowtype; v_log public.training_logs%rowtype; v_in boolean := false;
begin
  if p_row is null or jsonb_typeof(p_row) <> 'object' or coalesce(p_row->>'id', '') !~ '^[0-9a-f-]{36}$' then return p_row; end if;
  select * into v_a from public.coach_assignments where id = (p_row->>'id')::uuid;
  if v_a.id is null then return p_row; end if;
  select * into v_l from public.coach_links where id = v_a.link_id;
  if v_l.id is not null and v_l.athlete_id = p_uid then return p_row; end if;
  if v_a.session_id is not null and v_l.id is not null then
    select * into v_log from public.training_logs where id = v_a.session_id;
    v_in := v_l.revoked_at is null and private.titan_coach_link_active(v_l.id) and v_log.id is not null and v_log.archived_at is null
      and (v_l.sport is null or v_l.sport = v_log.sport) and v_log.date >= v_l.since_date::timestamp at time zone 'UTC';
  end if;
  if v_in then return p_row; end if;
  return p_row || jsonb_build_object('session_id', null, 'history',
    case when jsonb_typeof(p_row->'history') = 'array'
         then coalesce((select jsonb_agg(e - 'day' order by i) from jsonb_array_elements(p_row->'history') with ordinality x(e, i)), '[]'::jsonb)
         else coalesce(p_row->'history', '[]'::jsonb) end);
end
$function$;
revoke all on function private.titan_coach_assignment_for_v1(jsonb, uuid) from public, anon, authenticated;

-- 1. Column privileges on the table.
do $$
declare v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'coach_assignments' and column_name not in ('session_id', 'history');
  -- From every API role and PUBLIC, table-level and column-level: a replica built on a Supabase stack gets ALL through the default
  -- privileges of the schema (production has only authenticated SELECT, 20260913134828), and the guard below checks the result.
  revoke select on public.coach_assignments from public, anon, authenticated;
  revoke select (session_id, history) on public.coach_assignments from public, anon, authenticated;
  execute format('grant select (%s) on public.coach_assignments to authenticated', v_cols);
end $$;

-- 2. The portal.
do $$ begin
  if to_regprocedure('private.titan_coach_portal_before_v2_contract_v1(text,jsonb)') is null then
    alter function private.titan_coach_portal(text, jsonb) rename to titan_coach_portal_before_v2_contract_v1;
  end if;
end $$;
create or replace function private.titan_coach_portal(p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s'
as $function$
declare v jsonb := private.titan_coach_portal_before_v2_contract_v1(p_action, p_data); v_uid uuid := auth.uid();
begin
  if p_action = 'assignments' and jsonb_typeof(v->'rows') = 'array' then
    return jsonb_set(v, '{rows}', coalesce((select jsonb_agg(private.titan_coach_assignment_for_v1(e, v_uid) order by i)
      from jsonb_array_elements(v->'rows') with ordinality t(e, i)), '[]'::jsonb));
  elsif p_action in ('cancel_assignment', 'assignment_status') and jsonb_typeof(v) = 'object' and v ? 'link_id' then
    return private.titan_coach_assignment_for_v1(v, v_uid);
  end if;
  return v;
end
$function$;
revoke all on function private.titan_coach_portal_before_v2_contract_v1(text, jsonb) from public, anon, authenticated;
revoke all on function private.titan_coach_portal(text, jsonb) from public, anon;
grant execute on function private.titan_coach_portal(text, jsonb) to authenticated;

-- 3. The follow-up row.
do $$ begin
  if to_regprocedure('private.titan_coach_followup_row_before_v2_contract_v1(public.coach_assignments,public.coach_links,text)') is null then
    alter function private.titan_coach_followup_row(public.coach_assignments, public.coach_links, text) rename to titan_coach_followup_row_before_v2_contract_v1;
  end if;
end $$;
create or replace function private.titan_coach_followup_row(a public.coach_assignments, l public.coach_links, p_role text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare v jsonb := private.titan_coach_followup_row_before_v2_contract_v1(a, l, p_role);
begin
  if p_role = 'athlete' or coalesce(v->'linked'->>'in_scope', 'false') = 'true' or jsonb_typeof(v->'history') is distinct from 'array' then return v; end if;
  return jsonb_set(v, '{history}', coalesce((select jsonb_agg(e - 'day' order by i) from jsonb_array_elements(v->'history') with ordinality x(e, i)), '[]'::jsonb));
end
$function$;
revoke all on function private.titan_coach_followup_row_before_v2_contract_v1(public.coach_assignments, public.coach_links, text),
  private.titan_coach_followup_row(public.coach_assignments, public.coach_links, text) from public, anon, authenticated;

-- 4. The export: coachFeedback.session_day for the coach.
do $$ begin
  if to_regprocedure('private.titan_export_extras_before_v2_contract_v1(uuid)') is null then
    alter function private.titan_export_extras_v1(uuid) rename to titan_export_extras_before_v2_contract_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.titan_export_extras_before_v2_contract_v1(p_uid) || jsonb_build_object(
    'coachFeedback', coalesce((
      select jsonb_agg(jsonb_build_object('link_id', f.link_id, 'assignment_id', f.assignment_id, 'message_id', f.message_id,
        'session_day', case when l.athlete_id = p_uid or (l.revoked_at is null and private.titan_coach_link_active(l.id) and t.id is not null
                              and t.archived_at is null and (l.sport is null or l.sport = t.sport) and t.date >= l.since_date::timestamp at time zone 'UTC')
                            then f.session_day else null end,
        'adjustment', f.adjustment, 'adjustment_state', f.adjustment_state, 'answered_at', f.answered_at, 'read_at', f.read_at, 'created_at', f.created_at)
        order by f.created_at)
      from private.titan_coach_feedback f join public.coach_links l on l.id = f.link_id left join public.training_logs t on t.id = f.session_id
      where p_uid in (l.coach_id, l.athlete_id)), '[]'::jsonb));
$$;
revoke all on function private.titan_export_extras_before_v2_contract_v1(uuid), private.titan_export_extras_v1(uuid) from public, anon, authenticated;

-- Guard: nothing lost, nothing opened.
do $titan_v2_contract_guard$
declare v_uid uuid := gen_random_uuid(); v_lost text[];
begin
  select array_agg(k order by k) into v_lost from jsonb_object_keys(private.titan_export_extras_before_v2_contract_v1(v_uid)) k
   where not private.titan_export_extras_v1(v_uid) ? k;
  if v_lost is not null then raise exception 'coach contract wrapper lost export sections: %', v_lost; end if;
  if has_column_privilege('authenticated', 'public.coach_assignments', 'session_id', 'SELECT')
     or has_column_privilege('authenticated', 'public.coach_assignments', 'history', 'SELECT')
     or not has_column_privilege('authenticated', 'public.coach_assignments', 'status', 'SELECT')
     or has_table_privilege('anon', 'public.coach_assignments', 'SELECT') then
    raise exception 'coach_assignments column privileges are not as expected';
  end if;
  if not has_function_privilege('authenticated', 'private.titan_coach_portal(text,jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'private.titan_coach_portal_before_v2_contract_v1(text,jsonb)', 'EXECUTE')
     or has_function_privilege('anon', 'private.titan_coach_portal(text,jsonb)', 'EXECUTE') then
    raise exception 'coach portal grants are not as expected';
  end if;
end $titan_v2_contract_guard$;
