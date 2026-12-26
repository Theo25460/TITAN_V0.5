-- R7, étape 2 sur 2 : EFFACER, dans la copie du 18/11/2026, les lignes qui citent un compte supprimé. NE PAS EXÉCUTER sans l'accord écrit du
-- propriétaire. Lire d'abord 1-compter.sql, puis exécuter ensemble, avec le nombre de
-- « comptes supprimés » qu'il a donné :   set titan.comptes_supprimes = '8';   suivi de tout ce fichier. Sans ce nombre, il refuse.
-- Seul le schéma titan_backup_20261118 est touché : ni public, ni private, ni auth. Une ligne partagée avec un compte encore vivant (une amitié,
-- un message) part aussi : la base active l'a déjà perdue. Tout passe ou rien ne passe.
do $$
declare
  attendu constant integer := coalesce(nullif(current_setting('titan.comptes_supprimes', true), '')::integer, -1); -- le nombre lu à l'étape 1
  ids text[]; t record; n bigint; total bigint := 0;
begin
  if to_regclass('titan_backup_20261118.profiles') is null then raise exception 'La copie titan_backup_20261118 n''existe pas : rien à faire.'; end if;
  if not exists (select 1 from auth.users) then raise exception 'auth.users est vide : refus, tous les comptes sembleraient supprimés.'; end if;
  select coalesce(array_agg(b.id::text), '{}') into ids from titan_backup_20261118.profiles b where not exists (select 1 from auth.users u where u.id = b.id);
  if cardinality(ids) <> attendu then raise exception 'Comptes supprimés trouvés : %, attendus : %. Relire l''étape 1.', cardinality(ids), attendu; end if;
  -- profiles en dernier : c'est elle qui dit quels comptes effacer.
  for t in select c.relname as nom from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'titan_backup_20261118' and c.relkind = 'r' order by (c.relname = 'profiles'), c.relname loop
    execute format('delete from titan_backup_20261118.%I x where exists (select 1 from unnest($1) i where strpos(x::text, i) > 0)', t.nom) using ids;
    get diagnostics n = row_count;
    if n > 0 then raise notice '% : % ligne(s) effacée(s)', t.nom, n; end if;
    total := total + n;
  end loop;
  raise notice 'Total : % ligne(s) effacée(s) pour % compte(s).', total, cardinality(ids);
end $$;
