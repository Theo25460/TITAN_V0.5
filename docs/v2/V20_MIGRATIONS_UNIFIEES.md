# V2.0 — Migrations unifiées (état après recette A3)

Document de sortie V2.0. La séquence canonique a été **construite par A2** (détail complet, correspondance ancien SHA/nom → nouveau
fichier, empreintes, ordre prouvé : [`MIGRATIONS_V2.md`](MIGRATIONS_V2.md)). A3 l’a **rejouée** sur le candidat, sans rien réécrire.
Aucune migration n’est appliquée en production ; aucune ne doit l’être sans accord explicite du propriétaire, sauvegarde et fenêtre.

## 1. Historique réel de production (point de départ)

- 141 migrations appliquées, tête `20261122090000` (lecture seule A1, 26/11/2026) ; les 141 fichiers du candidat sont identiques
  octet pour octet à ceux de `main` (`tests/v2-migration-map.test.mjs`, PASS en A3).
- Aucune migration de V1.5 à V1.9 ni du partage n’est en production.
- A3 n’a fait **aucune lecture ni écriture** sur la base de production (pas de test mutatif) : la photographie A1 n’a pas été
  revérifiée faute de besoin ; elle doit l’être juste avant la fenêtre de migration (étape 1 ci-dessous).

## 2. Ordre canonique (9 paquets, 28 migrations, versions uniques `20261130HHMM00`)

| Ordre | Paquet | Lots | Versions |
|---|---|---|---|
| 1 | `supabase/release-v2-01` | V1.6.2, V1.6.3, V1.6.4, V1.6.6 | `20261130100100` → `20261130100400` |
| 2 | `supabase/release-v2-02` | V1.6.5 | `20261130100500` |
| 3 | `supabase/release-v2-03` | V1.9.1 → V1.9.6 | `20261130101100` → `20261130101600` |
| 4 | `supabase/release-v2-04` | V1.7.7 | `20261130102100` |
| 5 | `supabase/release-v2-05` | V1.5.0 → V1.5.5 | `20261130103100` → `20261130103600` |
| 6 | `supabase/release-v2-06` | V1.8.1 → V1.8.6 | `20261130104100` → `20261130104600` |
| 7 | `supabase/release-v2-07` | T1 partage | `20261130105100` |
| 8 | `supabase/release-v2-08` | consolidation A2 | `20261130105900` |
| 9 | `supabase/release-v2-09` | **correctifs A3** (anomalie A3-01) : chaque lecture du coach suit le contrat de partage V1.9.1 — export de compte (`106100`) ; colonnes `session_id`/`history` de `public.coach_assignments` retirées des droits API, portail et ligne de suivi projetés, `coachFeedback.session_day` conditionné (`106200`) | `20261130106100`, `20261130106200` |

V1.6.1 et V1.7.1 → V1.7.6 n’ont pas de migration (calculs côté client). Collisions d’origine (`20261123090000` ×2,
`20261124090000` ×3, paquets `release-v21`–`v26` revendiqués par plusieurs chaînes) : toutes résolues, aucune migration appliquée
modifiée.

## 3. Résultats rejoués par A3 sur le candidat (01/12/2026)

| Contrôle | Environnement | Résultat |
|---|---|---|
| `pnpm run test:db` — base **vierge** : structure de production + 28 migrations + 162 fichiers SQL `300_*` (dont les deux tests A3) + portes preflight/postflight + **26 contrats de concurrence** à deux connexions réelles (économie, droits, aventure, gardien, bifurcation, sources, coach ×5, cordée ×3, club ×3, etc.) | PostgreSQL 16.15 local (conteneur) | **PASS** sur le SHA A2 (233 s) et sur le candidat A3 avec v2-09 complet (224 s) |
| `RELEASE_SQL=supabase/release-300.sql` — bundle historique + migrations correctives | idem | **PASS** |
| `tools/db/v2-replica-rehearsal.sh` — **réplique synthétique** de production (141 migrations, 4 comptes synthétiques semés dans 114 tables, lien coach réel), paquets fichier par fichier, postflights v11/v13/v131, rejeu refusé, aucune ligne perdue/modifiée, export conservé, ancien client/nouveau serveur, RLS/GRANT des 38 nouvelles tables, IDOR, drapeaux | idem | 8 paquets : **94 contrôles, 0 échec** ; 9 paquets (v2-09 complet) : **100 contrôles, 0 échec** |
| Job CI « Migrations sur une réplique vide (Postgres 17.6) » | GitHub Actions, image `postgres:17.6` épinglée | voir la PR de consolidation (résultat reporté dans le compte rendu A3) |
| Tests A3 `sql/tests/300_zz_v2_cross_version.sql` (parcours A/C/E/F/J, IDOR et `anon` sur 64 RPC V2, 10 000 séances, 5 000 lignes d’import) et `300_zz_v2_coach_contract.sql` (les cinq lectures du coach) | idem | **PASS** dans `test:db` ; chacun échoue sans la migration qui le concerne |

Limite : la version locale est 16 (pas de binaire 17 dans le conteneur) ; la compatibilité 17.6 est portée par la CI.
Aucune copie anonymisée de production n’a été utilisée (aucune donnée utilisateur exportée) : la réplique est synthétique.

## 4. Procédure de production (à exécuter seulement avec l’accord du propriétaire)

1. Relire le registre de production (`supabase_migrations.schema_migrations`) : tête attendue `20261122090000`, 141 lignes. Sinon,
   arrêter.
2. Sauvegarde complète (PITR Supabase ou `pg_dump` hors site) ; noter l’horodatage de restauration.
3. Pour chaque paquet dans l’ordre : `00-check-before.sql` (doit être tout vrai, lecture seule) → fichiers `01…NN` (une transaction
   gardée par migration ; un rejeu est refusé sans effet) → `99-check-after.sql` (tout vrai). Arrêt au premier faux.
4. Après le paquet 9 : postflights `tools/db/postflight-v11.sql`, `postflight-v13.sql`, `postflight-production.sql`.
5. Publier ensuite les clients (Web puis AAB), sauf contrainte inverse V1.8.2/V1.8.3 documentée dans `A2_CLIENT_SERVER_COMPAT.md`.
6. Drapeaux : aucun drapeau de lot n’est créé par les migrations ; chaque ouverture est une décision du propriétaire (page
   « Drapeaux » du centre de contrôle), lot par lot, après la recette correspondante.

## 5. Retour arrière

| Situation | Action |
|---|---|
| Un `00-check-before` est faux | ne rien appliquer ; l’état de production a changé : refaire la mesure des empreintes |
| Échec dans un fichier `NN` | la transaction de ce fichier est annulée seule ; les fichiers précédents restent ; corriger ou revenir en arrière paquet par paquet |
| Régression fonctionnelle après application | fermer les drapeaux (aucun n’est ouvert par défaut) ; republier le Web précédent (`6afec02bcf8ca878e98133e6`, rollback Netlify en un clic) ; les anciens clients restent compatibles |
| Corruption ou perte de données | restauration de la sauvegarde de l’étape 2 (PITR) ; jamais de correction manuelle des données pour masquer un défaut |
| Retrait d’un paquet | en-tête « Rollback » de chaque fichier, ordre inverse ; les enveloppes de `private.titan_export_extras_v1` se retirent de la plus récente à la plus ancienne |

Les compensations éventuelles sont des **nouvelles** migrations (version > `20261130106200`), jamais une réécriture.

`tools/db/postflight-v131.sql` lit désormais les sections de la couche d’export v131 dans la fonction enveloppée par v2-09 quand elle existe (même invariant, et l’enveloppe doit être fermée à `anon`/`authenticated`) ; avant v2-09, il lit la fonction d’origine comme avant.
