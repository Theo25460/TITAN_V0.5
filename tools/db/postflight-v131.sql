-- Read-only. Run alongside postflight-v13.sql after the authorized migration window.
-- Every row must be true before exposing the corresponding services.
with versions(version) as (values
  ('20261110140000'), ('20261110142656'), ('20261110152700'), ('20261110152800'), ('20261110152900'), ('20261114160000'), ('20261114170000'), ('20261114180000'), ('20261116100000'), ('20261116110000')
), restricted(signature) as (values
  ('private.titan_coach_plan(uuid)'),
  ('private.titan_coach_capacity(uuid)'),
  ('private.titan_coach_seat_write(uuid,uuid,boolean,timestamptz)'),
  ('private.titan_coach_sync_seats(uuid)'),
  ('private.titan_coach_seats_sweep()'),
  ('private.titan_entitlements_coach_hook()'),
  ('public.titan_garmin_ingest_dailies_v1(jsonb)'),
  ('public.titan_garmin_ingest_v1(text,jsonb)'),
  ('public.titan_apply_play_entitlement_v1(uuid,text,boolean,text,text,timestamptz,boolean,text,text,text,timestamptz,timestamptz,boolean)'),
  ('public.titan_play_checkout_ready_v1(uuid)'),
  ('public.titan_play_entitlements_due_v1(integer)')
), expected_plans(product_id, plan) as (values
  ('titan01', 'titan_plus'), ('titan02', 'coach'), ('titan03', 'coach_pro')
), api_roles(role_name) as (values
  ('public'), ('anon'), ('authenticated')
), hardened(signature, marker, player_rpc) as (values
  -- 20261114160000: the body carries the rule (marker), runs with an empty search_path, is closed to anonymous callers
  -- and, for the functions players call, stays open to signed-in players.
  ('public.titan_guard_friendship_delete()', 'titan.friendship_delete', false),
  ('public.delete_own_account()', 'titan.friendship_delete', true),
  ('public.titan_block_user(uuid,text)', 'titan.friendship_delete', true),
  ('public.titan_block_user(uuid,text)', 'titan_challenge_members', true),
  ('public.titan_create_social_challenge(uuid,text,numeric)', 'titan_are_friends', true),
  ('public.titan_social_overview()', '''Participant''', true),
  ('public.titan_challenge_link_accept_v1(text)', 'm.user_id = k.blocker_id', true),
  ('public.titan_social_request(text)', 'unique_violation', true),
  ('public.titan_admin_role(uuid)', 'ADMIN_REQUIRED', true),
  ('public.titan_is_admin(uuid)', 'current_user', true),
  ('private.titan_friendship_status_guard()', 'current_user', false)
)
select 'ledger:' || v.version as "check", exists (
  select 1 from supabase_migrations.schema_migrations m where m.version = v.version
) as ok from versions v
union all
select 'friendships:direct insert blocked', coalesce(
  not has_table_privilege('authenticated', to_regclass('public.friendships'), 'INSERT')
  and not has_any_column_privilege('authenticated', to_regclass('public.friendships'), 'INSERT'), false
)
union all
select 'friendships:direct write blocked:' || a.role_name, coalesce(
  not has_table_privilege(a.role_name, to_regclass('public.friendships'), 'INSERT')
  and not has_any_column_privilege(a.role_name, to_regclass('public.friendships'), 'INSERT')
  and not has_table_privilege(a.role_name, to_regclass('public.friendships'), 'UPDATE')
  and not has_any_column_privilege(a.role_name, to_regclass('public.friendships'), 'UPDATE'), false
) from api_roles a
union all
select 'friendships:no write policy', not exists (
  select 1 from pg_policy p where p.polrelid = to_regclass('public.friendships') and p.polcmd in ('a', 'w', '*')
)
union all
select 'friendships:status pending or accepted, validated', exists (
  select 1 from pg_constraint c where c.conrelid = to_regclass('public.friendships') and c.conname = 'friendships_status_check'
    and c.contype = 'c' and c.convalidated and pg_get_constraintdef(c.oid) like '%pending%' and pg_get_constraintdef(c.oid) like '%accepted%'
)
union all
select 'friendships:status never null, pending by default', coalesce((
  select a.attnotnull and pg_get_expr(d.adbin, d.adrelid) = '''pending''::text'
    from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
   where a.attrelid = to_regclass('public.friendships') and a.attname = 'status'), false)
union all
select 'friendships:status guard runs as the writing role', exists (
  select 1 from pg_trigger t join pg_proc f on f.oid = t.tgfoid
   where t.tgrelid = to_regclass('public.friendships') and t.tgname = 'titan_friendships_status_guard' and t.tgenabled = 'O'
     and (t.tgtype & 2) = 2 and (t.tgtype & 4) = 4 and (t.tgtype & 16) = 16
     and f.oid = to_regprocedure('private.titan_friendship_status_guard()') and not f.prosecdef
)
union all
select 'hardened:' || h.signature || ':' || h.marker, coalesce((
  select position(h.marker in f.prosrc) > 0
     and exists (select 1 from unnest(f.proconfig) c where c = 'search_path=""')
     and not has_function_privilege('anon', f.oid, 'EXECUTE')
     and (not h.player_rpc or has_function_privilege('authenticated', f.oid, 'EXECUTE'))
    from pg_proc f where f.oid = to_regprocedure(h.signature)), false
) from hardened h
union all
select 'rpc:' || r.signature, coalesce(
  not has_function_privilege('anon', to_regprocedure(r.signature), 'EXECUTE')
  and not has_function_privilege('authenticated', to_regprocedure(r.signature), 'EXECUTE')
  and (r.signature like 'private.%' or has_function_privilege('service_role', to_regprocedure(r.signature), 'EXECUTE')), false
) from restricted r
union all
select 'play-plan:' || p.product_id, exists (
  select 1 from private.titan_plan_products configured where configured.product_id = p.product_id and configured.plan = p.plan
) from expected_plans p
union all
-- 20261114170000 (docs/v131/lot1-securite.md): no function of the application schemas keeps a caller-controlled search_path.
select 'search_path:every application function pinned', not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private')
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
)
union all
select 'intent day check:stable, empty search_path, closed to API roles', coalesce((
  select f.provolatile = 's' and exists (select 1 from unnest(f.proconfig) c where c = 'search_path=""')
     and not has_function_privilege('anon', f.oid, 'EXECUTE') and not has_function_privilege('authenticated', f.oid, 'EXECUTE')
    from pg_proc f where f.oid = to_regprocedure('private.titan_intent_day_ok(date)')), false)
union all
-- The body retyped on production had lost these two keys: jsonb_build_object then fails for a Garmin link or a buddy pair.
select 'export:' || k.label, coalesce((
  select position(k.marker in f.prosrc) > 0 and position(k.broken in f.prosrc) = 0
    from pg_proc f where f.oid = to_regprocedure('private.titan_export_extras_before_rpg_v1(uuid)')), false)
  from (values
    ('garmin link names last_event_at', $m$'last_event_at', g.last_event_at$m$, 'g.revoked_at, g.last_event_at)'),
    ('buddy pair names ended_at', $m$'ended_at', b.ended_at$m$, 'b.ends_on, b.ended_at)')
  ) as k(label, marker, broken)
union all
select 'export:sections added, internal functions closed', coalesce((
  select position($m$'coachLinks'$m$ in f.prosrc) > 0 and position($m$'appeals'$m$ in f.prosrc) > 0 and position($m$'entitlements'$m$ in f.prosrc) > 0
     and exists (select 1 from unnest(f.proconfig) c where c = 'search_path=""')
     and not has_function_privilege('anon', f.oid, 'EXECUTE') and not has_function_privilege('authenticated', f.oid, 'EXECUTE')
     and position('private.titan_export_extras_v1(v_uid) || private.titan_export_extras_v131_v1(v_uid)' in e.prosrc) > 0
     and has_function_privilege('authenticated', e.oid, 'EXECUTE') and not has_function_privilege('anon', e.oid, 'EXECUTE')
    from pg_proc f, pg_proc e
   -- V2.0 A3 (20261130106100): the v131 layer may be wrapped (coach export privacy); its sections then live in the wrapped function,
   -- and the wrapper must be closed too.
   where f.oid = coalesce(to_regprocedure('private.titan_export_extras_v131_before_v2_coach_v1(uuid)'), to_regprocedure('private.titan_export_extras_v131_v1(uuid)'))
     and e.oid = to_regprocedure('public.export_own_data()')
     and not has_function_privilege('anon', 'private.titan_export_extras_v131_v1(uuid)', 'EXECUTE')
     and not has_function_privilege('authenticated', 'private.titan_export_extras_v131_v1(uuid)', 'EXECUTE')), false)
union all
select 'bug reports:anonymous intake bounded by a restrictive policy', exists (
  select 1 from pg_policy p where p.polrelid = to_regclass('public.bug_reports') and p.polname = 'bug_reports_intake_bounds_v131'
     and not p.polpermissive and p.polcmd = 'a'
     and pg_get_expr(p.polwithcheck, p.polrelid) like '%admin_note IS NULL%' and pg_get_expr(p.polwithcheck, p.polrelid) like '%octet_length%'
)
union all
-- 20261114180000: an import is matched to the session already saved for the same effort instead of creating a second one.
select 'import dedupe:a session saved now is matched by its end, empty search_path, closed to API roles', coalesce((
  -- V2.0 (A2): V1.6.2 moved the V15 reading, unchanged, into private.titan_session_shared_minutes, which the import core calls.
  select ((position('l.created_at - l.date between' in f.prosrc) > 0 and position($m$'hasGpx'$m$ in f.prosrc) > 0)
       or ((position('private.titan_session_shared_minutes(' in f.prosrc) > 0
            -- V1.6.4: the seven-argument core delegates to the eight-argument one (history batches), which holds the matching.
            or (position('private.titan_import_core(' in f.prosrc) > 0 and position('private.titan_session_shared_minutes(' in
                coalesce((select g.prosrc from pg_proc g where g.oid = to_regprocedure('private.titan_import_core(uuid,text,text,text,timestamptz,numeric,numeric,jsonb)')
                           and g.prosecdef and exists (select 1 from unnest(g.proconfig) c where c = 'search_path=""')
                           and not has_function_privilege('anon', g.oid, 'EXECUTE') and not has_function_privilege('authenticated', g.oid, 'EXECUTE')), '')) > 0))
           and exists (
             select 1 from pg_proc h where h.oid = to_regprocedure('private.titan_session_shared_minutes(public.training_logs,timestamptz,numeric)')
                and position('p_log.created_at - p_log.date between' in h.prosrc) > 0 and position($m$'hasGpx'$m$ in h.prosrc) > 0
                and exists (select 1 from unnest(h.proconfig) c where c = 'search_path=""')
                and not has_function_privilege('anon', h.oid, 'EXECUTE') and not has_function_privilege('authenticated', h.oid, 'EXECUTE'))))
     and f.prosecdef and exists (select 1 from unnest(f.proconfig) c where c = 'search_path=""')
     and not has_function_privilege('anon', f.oid, 'EXECUTE') and not has_function_privilege('authenticated', f.oid, 'EXECUTE')
    from pg_proc f where f.oid = to_regprocedure('private.titan_import_core(uuid,text,text,text,timestamptz,numeric,numeric)')), false)
union all
-- 20261116100000 (D11, D8): start-up diagnostics capped per account and day and kept 90 days; avatars bucket bounded.
select 'diagnostics:daily cap trigger, closed to API roles', exists (
  select 1 from pg_trigger t join pg_proc f on f.oid = t.tgfoid
   where t.tgrelid = to_regclass('public.titan_cache_reconciliation_reports') and t.tgname = 'titan_cache_reconciliation_daily_cap'
     and t.tgenabled = 'O' and (t.tgtype & 2) = 2 and (t.tgtype & 4) = 4
     and exists (select 1 from unnest(f.proconfig) c where c = 'search_path=""')
     and not has_function_privilege('anon', f.oid, 'EXECUTE') and not has_function_privilege('authenticated', f.oid, 'EXECUTE')
)
union all
select 'diagnostics:kept 90 days', exists (
  select 1 from private.titan_retention_rules r where r.id = 'cache_reconciliation' and r.keep = interval '90 days'
    and r.relation = 'public.titan_cache_reconciliation_reports'
)
union all
select 'storage:avatars bucket limited to 2 MB images', coalesce((
  select b.file_size_limit <= 2097152 and b.allowed_mime_types <@ array['image/png', 'image/jpeg', 'image/webp']
    from storage.buckets b where b.id = 'avatars'), to_regclass('storage.buckets') is null)
union all
select 'friend code lookup:rate limited, still open to players only', coalesce((
  select position('friend_code_lookup' in f.prosrc) > 0 and f.provolatile = 'v'
     and has_function_privilege('authenticated', f.oid, 'EXECUTE') and not has_function_privilege('anon', f.oid, 'EXECUTE')
    from pg_proc f where f.oid = to_regprocedure('public.titan_find_profile_by_friend_code(text)')), false)
order by ok, "check";
