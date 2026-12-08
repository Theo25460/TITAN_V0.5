# D1 — Rapport SQL (plans, index, migrations)

Lecture seule bornée de la production (catalogue système, `pg_stat_statements`), données brutes dans
`raw/production-readings.json`. Aucune migration appliquée. Aucune politique RLS, aucun droit, aucune fonction touchés.

## 1. Constats

- Base : 36 Mo / 500 Mo (Free). Toutes les requêtes API ont un taux de cache de 100 % : pas de lecture disque, pas de
  requête lente due à un index manquant observée. Le coût base est dominé par des requêtes courtes et fréquentes.
- RPC les plus coûteuses en temps cumulé : `titan_adventure_snapshot` (38,9 ms en moyenne, 1 005 appels),
  `titan_submit_cache_reconciliation` (25 ms, 798), `titan_social_overview` (87 ms, 155), `titan_atelier` (29 ms, 204).
  Les deux premières sont des appels répétés par le client Web (retours d'onglet, synchronisations) : le correctif le
  moins risqué est côté client (fait pour la réconciliation et la relecture du compte, backlog #11 pour l'aventure),
  pas une réécriture SQL.
- `sports select *` : 24,6 ms et 880 Ko par appel — coût réseau (egress), pas coût base. Correctif : backlog #6.
- Rapports de réconciliation : déjà plafonnés à 20/compte/24 h par un déclencheur et purgés à 90 jours (migration
  `20261116100000_v131_abuse_bounds.sql`) ; le correctif client D1 évite de les envoyer pour rien (la plupart des appels
  étaient ignorés par ce plafond, mais coûtaient la requête et 25 ms de base).

## 2. Index

| Constat | Détail | Proposition |
|---|---|---|
| 5 index ordinaires en double | même table, mêmes colonnes, même ordre, sans prédicat (liste dans la migration) | supprimer le jumeau non contraint ; garder l'index de contrainte ou celui créé par les migrations |
| 15 clés étrangères sans index sur les chemins d'effacement | tables `private.*` qui référencent `auth.users` (cascade / set null) ou `training_logs` | index simples ; chaque effacement de compte cesse de parcourir ces tables |
| 8 autres clés étrangères sans index | vers de petites tables de référence (voies, mondes, factions, configurations) | laissées : aucune suppression de ces références en pratique |
| `auth.custom_oauth_providers` en double | schéma géré par Supabase | ne pas toucher |

## 3. Migration proposée

`supabase/proposed/20261208090000_d1_index_housekeeping.sql` (NON APPLIQUÉE, accord explicite requis) :
suppression des 5 doublons (chacune seulement si le jumeau existe et a la même clé), 15 index de clés étrangères,
job pg_cron hebdomadaire `titan_purge_cron_history` (garde 30 jours de `cron.job_run_details`).

Test : `tools/perf/test-d1-housekeeping.sh` rejoue la structure de production (`tools/db/baseline`, sans données) et toutes
les migrations sur un Postgres 16 local jetable, applique la proposition deux fois, chacune dans une transaction :

```
before: duplicate index groups=5, D1 foreign-key indexes=0, indexes=607
after:  duplicate index groups=0, D1 foreign-key indexes=15, indexes=617
OK: idempotent, no duplicate left, 15 foreign-key indexes
```

Limites : Postgres 16 local contre 17.6 en production ; pg_cron absent en local (la section 3 se saute) ; tables vides
(le temps de verrou n'est pas mesuré, mais les tables de production font de 0 à quelques centaines de lignes).
Retour arrière : en tête du fichier.

## 4. Non fait volontairement

Aucun `EXPLAIN ANALYZE` sur la production de RPC qui écrivent ; aucune modification de RLS ; aucun index sur les tables
d'événements (volumes trop faibles pour justifier le coût d'écriture).
