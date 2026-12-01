-- V2.0 (mission A3, 1 December 2026) — the coach's own account export follows the V1.9.1 sharing contract.
--
-- Defect found by the integrated acceptance (sql/tests/300_zz_v2_cross_version.sql, parcours F): the section « coachAssignments » of
-- public.export_own_data() is built by private.titan_export_extras_v131_v1 (20261114170000, in production) from to_jsonb(coach_assignments).
-- For the COACH it carried, after the athlete revoked the link or outside the sport/start date the athlete shares, the athlete's journal
-- id (session_id) and the day the session was done (the « linked » entries of the V1.9.1 history). public.titan_coach_followup_v1 withholds
-- both from the coach (« no journal id for the coach », « outside the contract: linked, nothing more », « revoked: nothing »).
--
-- public.export_own_data() merges that layer after private.titan_export_extras_v1, so the fix wraps the v131 layer (the V1.5 / V1.7.7 / A2
-- wrapper pattern, every section kept): for a proposal the caller exported as
-- coach, the journal id is never exported, and the history keeps its « day » only while the link is active and the linked session is
-- inside the link's contract — exactly what titan_coach_followup_v1 shows the coach. The athlete's export is untouched. The coach keeps
-- everything they wrote (title, instructions, dates, status, versions, the history without the athlete's day).
--
-- Additive and idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: drop function private.titan_export_extras_v131_v1(uuid); drop function private.titan_coach_export_assignment_v1(jsonb);
-- alter function private.titan_export_extras_v131_before_v2_coach_v1(uuid) rename to titan_export_extras_v131_v1;
-- tools/db/postflight-v131.sql reads the sections of the v131 layer in the wrapped function when it exists.

create or replace function private.titan_coach_export_assignment_v1(p_row jsonb)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_a public.coach_assignments%rowtype; v_l public.coach_links%rowtype; v_log public.training_logs%rowtype; v_keep_day boolean := false;
begin
  select * into v_a from public.coach_assignments where id = (p_row->>'id')::uuid;
  if v_a.id is not null then
    select * into v_l from public.coach_links where id = v_a.link_id;
    if v_a.session_id is not null and v_l.id is not null then
      select * into v_log from public.training_logs where id = v_a.session_id;
      v_keep_day := v_l.revoked_at is null and private.titan_coach_link_active(v_l.id) and v_log.id is not null and v_log.archived_at is null
        and (v_l.sport is null or v_l.sport = v_log.sport) and v_log.date >= v_l.since_date::timestamp at time zone 'UTC';
    end if;
  end if;
  return (p_row - 'session_id') || jsonb_build_object('history',
    case when v_keep_day or jsonb_typeof(p_row->'history') is distinct from 'array' then coalesce(p_row->'history', '[]'::jsonb)
         else coalesce((select jsonb_agg(e - 'day' order by i) from jsonb_array_elements(p_row->'history') with ordinality x(e, i)), '[]'::jsonb) end);
end
$function$;
revoke all on function private.titan_coach_export_assignment_v1(jsonb) from public, anon, authenticated;

do $$ begin
  if to_regprocedure('private.titan_export_extras_v131_before_v2_coach_v1(uuid)') is null then
    alter function private.titan_export_extras_v131_v1(uuid) rename to titan_export_extras_v131_before_v2_coach_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v131_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when jsonb_typeof(x->'coachAssignments') = 'array' then jsonb_set(x, '{coachAssignments}', coalesce((
      select jsonb_agg(case when e->>'role' = 'coach' then private.titan_coach_export_assignment_v1(e) else e end order by i)
        from jsonb_array_elements(x->'coachAssignments') with ordinality t(e, i)), '[]'::jsonb))
    else x end
  from (select private.titan_export_extras_v131_before_v2_coach_v1(p_uid) as x) s;
$$;
revoke all on function private.titan_export_extras_v131_before_v2_coach_v1(uuid), private.titan_export_extras_v131_v1(uuid) from public, anon, authenticated;

-- Guard: the wrapper keeps every key of the layer below it, and public.export_own_data still reads that layer.
do $titan_v2_coach_guard$
declare v_uid uuid := gen_random_uuid(); v_lost text[];
begin
  select array_agg(k order by k) into v_lost from jsonb_object_keys(private.titan_export_extras_v131_before_v2_coach_v1(v_uid)) k
   where not private.titan_export_extras_v131_v1(v_uid) ? k;
  if v_lost is not null then raise exception 'coach export privacy wrapper lost sections: %', v_lost; end if;
  if position('private.titan_export_extras_v131_v1(v_uid)' in pg_get_functiondef('public.export_own_data()'::regprocedure)) = 0 then
    raise exception 'public.export_own_data no longer reads the v131 export layer';
  end if;
end $titan_v2_coach_guard$;
