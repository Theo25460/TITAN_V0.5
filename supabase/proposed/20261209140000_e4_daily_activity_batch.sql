-- E4.1 (D1 backlog #12, D1-30 / REPO-D1-11; owner's written approval 09/12/2026: prepare and test, do not apply).
-- One call imports the days the phone read (Health Connect gives the last 7 days) instead of one RPC per day.
-- Same checks as titan_import_daily_activity_v1 (20261110152800), applied to every day of the batch, in one transaction:
-- account not suspended, consent given and not withdrawn, the same rate-limit bucket counted once per day imported, the same
-- day and step bounds. All or nothing: one invalid day refuses the whole batch and imports none of it. The per-day function stays:
-- the app falls back to it while this function is absent.
-- Rollback: drop function if exists public.titan_import_daily_activity_batch_v1(text, jsonb);
create or replace function public.titan_import_daily_activity_batch_v1(p_source text, p_days jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_day date;
  v_steps integer;
  v_seen date[] := '{}';
  v_out jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_source is distinct from 'health_connect' then raise exception 'SOURCE_UNKNOWN' using errcode = '22023'; end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) = 0 or jsonb_array_length(p_days) > 14 then
    raise exception 'BATCH_INVALID' using errcode = '22023';
  end if;
  perform 1 from public.profiles p where p.id = v_uid and not coalesce(p.is_suspended, false) for share;
  if not found then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  perform 1 from private.titan_source_consents c
   where c.user_id = v_uid and c.source = p_source and c.revoked_at is null for share;
  if not found then raise exception 'CONSENT_REQUIRED' using errcode = '42501'; end if;
  for v_item in select value from jsonb_array_elements(p_days) loop
    begin
      v_day := (v_item->>'day')::date;
      v_steps := (v_item->>'steps')::integer;
    exception when others then
      raise exception 'BATCH_INVALID' using errcode = '22023';
    end;
    if v_day is null or v_day > current_date + 1 or v_day < current_date - 400 then raise exception 'DAY_OUT_OF_RANGE' using errcode = '22023'; end if;
    if v_steps is null or v_steps < 0 or v_steps > 200000 then raise exception 'STEPS_OUT_OF_RANGE' using errcode = '22023'; end if;
    if v_day = any(v_seen) then raise exception 'BATCH_INVALID' using errcode = '22023'; end if;
    v_seen := v_seen || v_day;
    perform private.titan_rate_limit(v_uid, 'daily_import', 600);
    insert into private.titan_daily_activity as d (user_id, source, day, steps)
    values (v_uid, p_source, v_day, v_steps)
    on conflict (user_id, source, day) do update set steps = excluded.steps, updated_at = now();
    v_out := v_out || jsonb_build_array(jsonb_build_object('day', v_day, 'steps', v_steps));
  end loop;
  return v_out;
end;
$function$;

revoke all on function public.titan_import_daily_activity_batch_v1(text, jsonb) from public, anon;
grant execute on function public.titan_import_daily_activity_batch_v1(text, jsonb) to authenticated;

notify pgrst, 'reload schema';
