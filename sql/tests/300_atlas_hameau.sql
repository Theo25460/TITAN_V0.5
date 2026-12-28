-- Mission F24 — the village a person arranged follows them from one device to another. The rule itself is compared move by move with the shared module in
-- sql/tests/300_atlas_parity.sql. Synthetic accounts, full rollback.
begin;
create function pg_temp.player() returns uuid language plpgsql as $f$
declare u uuid := gen_random_uuid(); begin insert into auth.users(id, raw_user_meta_data) values (u, '{}'); return u; end $f$;
create function pg_temp.as_user(u uuid) returns void language sql as $f$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $f$;
create function pg_temp.err(q text) returns text language plpgsql as $f$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $f$;
insert into private.titan_feature_flags(key, enabled, rollout, description) values ('screens.atlas', true, 100, 'essai') on conflict (key) do update set enabled = true, rollout = 100;

do $$
declare
  a uuid := pg_temp.player(); b uuid := pg_temp.player(); r jsonb; before jsonb; k uuid := gen_random_uuid();
  v constant jsonb := '{"nom": "Val Clair", "decors": {"rive": "banc", "source": "ruche"}}';
begin
  perform pg_temp.as_user(b);
  perform public.titan_atlas_v1();
  perform pg_temp.as_user(a);
  before := public.titan_atlas_v1();
  assert before -> 'hameau' = 'true'::jsonb and not before -> 'state' ? 'hameau', 'the server says it keeps the village, and nothing is invented';
  r := public.titan_atlas_act_v1(k, jsonb_build_object('v', 'equiper', 'hameau', v));
  assert r #> '{state,hameau}' = v, 'kept as sent';
  assert (r -> 'state') - 'hameau' = before -> 'state' and r -> 'journal' = before -> 'journal', 'no Élan spent, no line in the chronicle, nothing else moved';
  assert public.titan_atlas_v1() #> '{state,hameau}' = v, 'read again from another device';
  assert (public.titan_atlas_act_v1(k, jsonb_build_object('v', 'equiper', 'hameau', v)) -> 'replayed')::boolean, 'sent twice, counted once';
  r := public.titan_atlas_act_v1(gen_random_uuid(), '{"v": "equiper", "hameau": {"nom": "", "decors": {}}}');
  assert r #> '{state,hameau}' = '{"nom": "", "decors": {}}', 'the last arrangement replaces the whole village';
  assert pg_temp.err(format('select public.titan_atlas_act_v1(%L, %L)', gen_random_uuid(), '{"v": "equiper", "hameau": {"nom": "<b>", "decors": {}}}')) = 'ATLAS_INCONNU', 'nothing that reads as code';
  perform public.titan_atlas_act_v1(gen_random_uuid(), jsonb_build_object('v', 'equiper', 'hameau', v));
  assert private.titan_atlas_rebuild(a) = (select state from private.atlas_state where user_id = a), 'the journal alone gives the same state';
  -- The person's own copy, and nobody else's.
  assert private.titan_export_extras_v1(a)::text like '%Val Clair%', 'in the export of the account';
  perform pg_temp.as_user(b);
  assert public.titan_atlas_v1()::text not like '%Val Clair%', 'nobody else reads it';
  -- The account goes, and the village with it.
  perform set_config('request.jwt.claims', '', true);
  delete from auth.users where id = a;
  assert not exists (select 1 from private.atlas_state where state::text like '%Val Clair%') and not exists (select 1 from private.atlas_events where action::text like '%Val Clair%'), 'erased with the account';
end $$;
do $$ begin
  assert not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname like 'titan_atlas%'
    and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))), 'the inner functions are closed';
end $$;
rollback;
