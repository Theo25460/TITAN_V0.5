-- Undoes the package release-v2-26 (mission F6; migration 20270105200100). NEVER without the written approval of the owner, like a migration.
-- Lost: nothing.
-- Kept: the values already written in the sessions; « Nul » in eight racket sports, because removing it would refuse the correction of a session
--   that says it.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-26/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105200100') then raise exception 'NOT_APPLIED: release-v2-26 is not in the registry'; end if;
end $titan_guard$;

update public.sports s set updated_at = now(), extra_fields = (select coalesce(jsonb_agg(f.value order by f.ord), '[]'::jsonb)
    from jsonb_array_elements(s.extra_fields) with ordinality f(value, ord)
    where not (f.value ->> 'id' in ('race_distance_m', 'jump_type', 'throw_type', 'venue') or (s.id = 'rowing_machine' and f.value ->> 'id' = 'distance_m')
      or (f.value ->> 'id' = 'match_result' and f.value ->> 'label' like 'Résultat d%')))
  where jsonb_typeof(s.extra_fields) = 'array' and exists (select 1 from jsonb_array_elements(s.extra_fields) f(value)
    where f.value ->> 'id' in ('race_distance_m', 'jump_type', 'throw_type', 'venue') or (s.id = 'rowing_machine' and f.value ->> 'id' = 'distance_m')
      or (f.value ->> 'id' = 'match_result' and f.value ->> 'label' like 'Résultat d%'));

delete from supabase_migrations.schema_migrations where version in ('20270105200100');
notify pgrst, 'reload schema';
commit;
