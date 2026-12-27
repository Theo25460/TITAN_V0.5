-- Mission F9 (26 December 2026) — an athlete may share the effort they noted with one coach. NOT APPLIED: owner's approval required.
--
-- Before: a coach reads « 57 min » and never knows whether it was hard. The effort (details.bio.rpe, from 1 to 10) leaves the server for no
-- coach, whatever the share.
-- Now: one more setting of the share, coach_links.share_effort, FALSE for every existing and every new follow. The owner agreed on
-- 26 December 2026, with a sentence in the privacy policy.
--
-- The contract:
--   1. closed by default; an agreement (« accept ») always starts closed; the athlete alone opens it, follow by follow (« scope »);
--   2. checked here at every read (« sessions »), in the transaction that holds the follow: taken back, the next read has nothing left;
--   3. it covers the sessions already noted since the start of the share, and the screen says so before the choice;
--   4. the effort alone: neither the note, nor the heart rate, nor anything else of details.bio;
--   5. an application that does not send « share_effort » closes it. The older ones say « never sent »: saving there makes it true again.
-- « snapshot » says « effort: true », so that an application shows the setting only where the server knows it.
-- The export of the account gains the choice in coachLinks. The coach's own export holds no effort.
--
-- The applications work with and without it. No session, no XP, no other share is read or changed by the file itself. The portal and the export
-- are wrapped once more, like 20261130106200 and 20261130106100, whatever wrapped them before. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback (reverse order): drop function private.titan_export_extras_v131_v1(uuid); alter function
-- private.titan_export_extras_v131_before_coach_effort_v1(uuid) rename to titan_export_extras_v131_v1; drop function
-- private.titan_coach_portal(text, jsonb); alter function private.titan_coach_portal_before_effort_v1(text, jsonb) rename to
-- titan_coach_portal; grant execute on function private.titan_coach_portal(text, jsonb) to authenticated; alter table public.coach_links
-- drop column share_effort;

alter table public.coach_links add column if not exists share_effort boolean not null default false;

-- 1. The portal.
do $$ begin
  if to_regprocedure('private.titan_coach_portal_before_effort_v1(text,jsonb)') is null then
    alter function private.titan_coach_portal(text, jsonb) rename to titan_coach_portal_before_effort_v1;
  end if;
end $$;
create or replace function private.titan_coach_portal(p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '8s'
as $function$
declare
  -- Every right, every limit and the lock on the follow are decided there first; a refusal stops everything here.
  v jsonb := private.titan_coach_portal_before_effort_v1(p_action, p_data);
  v_link public.coach_links%rowtype;
begin
  if p_action = 'snapshot' then return v || jsonb_build_object('effort', true); end if;
  if p_action = 'scope' then
    update public.coach_links set share_effort = coalesce((p_data->>'share_effort')::boolean, false)
     where id = (p_data->>'link_id')::uuid and athlete_id = auth.uid() and revoked_at is null;
    return v;
  end if;
  if p_action = 'sessions' and jsonb_typeof(v->'rows') = 'array' then
    select * into v_link from public.coach_links where id = (p_data->>'link_id')::uuid and revoked_at is null;
    if v_link.share_effort is not true then return v; end if;
    -- The same reading of the value as the athlete's own report (20261226040200).
    return jsonb_set(v, '{rows}', coalesce((
      select jsonb_agg(case when n.rpe is null then e else jsonb_set(e, '{details,bio}', jsonb_build_object('rpe', n.rpe)) end order by i)
        from jsonb_array_elements(v->'rows') with ordinality x(e, i)
        left join lateral (
          select case when t.details #>> '{bio,rpe}' ~ '^(10|[1-9])(\.[0-9]{1,2})?$'
                      then case when (t.details #>> '{bio,rpe}')::numeric <= 10 then (t.details #>> '{bio,rpe}')::numeric end end as rpe
            from public.training_logs t where t.id = (e->>'id')::uuid and t.user_id = v_link.athlete_id) n on true), '[]'::jsonb));
  end if;
  return v;
end
$function$;
revoke all on function private.titan_coach_portal_before_effort_v1(text, jsonb) from public, anon, authenticated;
revoke all on function private.titan_coach_portal(text, jsonb) from public, anon;
grant execute on function private.titan_coach_portal(text, jsonb) to authenticated;

-- 2. The export: the choice, next to the other settings of the share (20261114170000 writes them, in this layer).
do $$ begin
  if to_regprocedure('private.titan_export_extras_v131_before_coach_effort_v1(uuid)') is null then
    alter function private.titan_export_extras_v131_v1(uuid) rename to titan_export_extras_v131_before_coach_effort_v1;
  end if;
end $$;
create or replace function private.titan_export_extras_v131_v1(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select x.v || jsonb_build_object('coachLinks', coalesce((
    select jsonb_agg(e || jsonb_build_object('share_effort', coalesce(l.share_effort, false)) order by i)
      from jsonb_array_elements(x.v->'coachLinks') with ordinality t(e, i) left join public.coach_links l on l.id = (e->>'id')::uuid), '[]'::jsonb))
    from (select private.titan_export_extras_v131_before_coach_effort_v1(p_uid) as v) x;
$$;
revoke all on function private.titan_export_extras_v131_before_coach_effort_v1(uuid), private.titan_export_extras_v131_v1(uuid) from public, anon, authenticated;

-- Guard: nothing opened, nothing lost.
do $titan_coach_effort_guard$
declare v_uid uuid := gen_random_uuid(); v_lost text[];
begin
  if (select column_default from information_schema.columns where table_schema = 'public' and table_name = 'coach_links' and column_name = 'share_effort') is distinct from 'false' then
    raise exception 'coach_links.share_effort is not closed by default';
  end if;
  if has_column_privilege('authenticated', 'public.coach_links', 'share_effort', 'UPDATE') or has_column_privilege('anon', 'public.coach_links', 'share_effort', 'SELECT') then
    raise exception 'coach_links privileges are not as expected';
  end if;
  select array_agg(k order by k) into v_lost from jsonb_object_keys(private.titan_export_extras_v131_before_coach_effort_v1(v_uid)) k
   where not private.titan_export_extras_v131_v1(v_uid) ? k;
  if v_lost is not null then raise exception 'coach effort wrapper lost export sections: %', v_lost; end if;
  if not has_function_privilege('authenticated', 'private.titan_coach_portal(text,jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'private.titan_coach_portal_before_effort_v1(text,jsonb)', 'EXECUTE')
     or has_function_privilege('anon', 'private.titan_coach_portal(text,jsonb)', 'EXECUTE') then
    raise exception 'coach portal grants are not as expected';
  end if;
end $titan_coach_effort_guard$;

notify pgrst, 'reload schema';
