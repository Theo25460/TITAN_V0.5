-- D1 (performance, 08/12/2026) — APPLIQUÉE EN PRODUCTION le 08/12/2026 (hors registre, voir supabase/proposed/README.md).
-- Version du catalogue `public.sports`.
--
-- Pourquoi : le Web relit `public.sports` en entier (277 lignes, ~880 Ko de JSON) dès que sa copie locale a plus de 10 minutes.
-- `extra_fields` (480 Ko) et `tracking_summary` (112 Ko) sont lus par le client : réduire les colonnes ne gagne presque rien. On
-- donne donc au client une version courte du catalogue : il ne relit la table que si cette version a changé.
-- `updated_at` ne suffit pas : aucun déclencheur ne le tient à jour et au moins une migration (20261028020000) a modifié des
-- sports sans le toucher. La version est donc tenue par un déclencheur d'instruction qui voit tout changement (INSERT, UPDATE,
-- DELETE, TRUNCATE), quel qu'en soit l'auteur.
--
-- Effet tant que la migration n'est pas appliquée : aucun. Le client reçoit « fonction absente » et relit la table comme avant.
--
-- Retour arrière :
--   drop trigger if exists titan_sports_catalog_version on public.sports;
--   drop function if exists public.titan_catalog_version_v1();
--   drop function if exists private.titan_bump_catalog_version();
--   drop table if exists private.titan_catalog_versions;
--   notify pgrst, 'reload schema';
-- Après retour arrière, le client relit la table comme avant (même chemin que « fonction absente »).

create schema if not exists private;

create table if not exists private.titan_catalog_versions (
  catalog text primary key,
  version bigint not null default 1,
  changed_at timestamptz not null default now()
);
-- E3 (8 December 2026): row security on, like every private table (sql/tests/300_admin_surface.sql refused this table without it once the
-- file was replayed on a replica). No policy and no privilege: only the SECURITY DEFINER functions below read or write it. The copy
-- applied in production on 8 December 2026 predates this line: run this single statement there with the owner's agreement.
alter table private.titan_catalog_versions enable row level security;
revoke all on table private.titan_catalog_versions from public, anon, authenticated;
insert into private.titan_catalog_versions (catalog) values ('sports') on conflict (catalog) do nothing;

create or replace function private.titan_bump_catalog_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into private.titan_catalog_versions as v (catalog, version, changed_at)
  values (tg_argv[0], 1, now())
  on conflict (catalog) do update set version = v.version + 1, changed_at = now();
  return null;
end;
$function$;
revoke all on function private.titan_bump_catalog_version() from public, anon, authenticated;

drop trigger if exists titan_sports_catalog_version on public.sports;
create trigger titan_sports_catalog_version
  after insert or update or delete or truncate on public.sports
  for each statement execute function private.titan_bump_catalog_version('sports');

-- Version lisible par tous (le catalogue est public). Chaîne opaque « compteur.époque » : une table recréée repart à 1 mais avec
-- une autre époque, donc une autre version.
create or replace function public.titan_catalog_version_v1()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(jsonb_object_agg(v.catalog, v.version::text || '.' || floor(extract(epoch from v.changed_at))::bigint::text), '{}'::jsonb)
  from private.titan_catalog_versions v;
$function$;
revoke all on function public.titan_catalog_version_v1() from public;
grant execute on function public.titan_catalog_version_v1() to anon, authenticated;

notify pgrst, 'reload schema';

-- Postflight (lecture seule) :
--   select public.titan_catalog_version_v1();                        -- {"sports": "1.<époque>"}
--   select tgname from pg_trigger where tgrelid = 'public.sports'::regclass and not tgisinternal;  -- titan_sports_catalog_version
