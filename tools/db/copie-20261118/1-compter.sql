-- R7, étape 1 sur 2 : COMPTER. Lecture seule, rien n'est modifié.
-- La copie faite à la main le 18/11/2026 (schéma titan_backup_20261118) garde des lignes de comptes supprimés depuis. Cette requête donne, par
-- table, le nombre de lignes qui citent un de ces comptes. Elle n'affiche ni identifiant, ni pseudo, ni texte.
--
-- Ordre à suivre, après l'accord écrit du propriétaire (rien ici ne s'exécute tout seul) :
--   1. ce fichier : noter « comptes supprimés » (première ligne) ;
--   2. 2-effacer.sql, avec ce nombre ; puis ce fichier de nouveau : toutes les lignes « à effacer » doivent être à zéro ;
--   3. si la copie doit encore servir : l'exporter chiffrée hors de Supabase (clé age de docs/TITAN_SHIELD.md) ;
--   4. drop schema titan_backup_20261118 cascade;
-- Règle : une copie faite à la main vit 30 jours au plus, et chaque suppression de compte y est rejouée. Celle-ci a dépassé ce délai.
with supprimes as (
  select b.id::text as id, nullif(trim(b.username), '') as pseudo
  from titan_backup_20261118.profiles b
  where not exists (select 1 from auth.users u where u.id = b.id)
), tables as (
  select c.relname as nom
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'titan_backup_20261118' and c.relkind = 'r'
), comptes as (
  select t.nom,
    (xpath('/row/n/text()', query_to_xml(format(
      'select count(*) as n from titan_backup_20261118.%I x where exists (select 1 from titan_backup_20261118.profiles b
         where not exists (select 1 from auth.users u where u.id = b.id) and strpos(x::text, b.id::text) > 0)', t.nom), false, true, '')))[1]::text::bigint as a_effacer,
    (xpath('/row/n/text()', query_to_xml(format(
      'select count(*) as n from titan_backup_20261118.%I x where exists (select 1 from titan_backup_20261118.profiles b
         where not exists (select 1 from auth.users u where u.id = b.id) and char_length(trim(b.username)) >= 4 and strpos(lower(x::text), lower(trim(b.username))) > 0)
       and not exists (select 1 from titan_backup_20261118.profiles b
         where not exists (select 1 from auth.users u where u.id = b.id) and strpos(x::text, b.id::text) > 0)', t.nom), false, true, '')))[1]::text::bigint as pseudo_seul
  from tables t
)
select 0 as ordre, 'comptes supprimés' as table_de_la_copie, (select count(*) from supprimes) as a_effacer, null::bigint as pseudo_seul_a_relire
union all
select 1, nom, a_effacer, pseudo_seul from comptes where a_effacer > 0 or pseudo_seul > 0
order by 1, 3 desc nulls last, 2;
