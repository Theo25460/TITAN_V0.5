# Paquet canonique v2-10 — Moindre privilège sur les tables de réception (mission R1) — NON APPLIQUÉ

> **Statut** : préparé par la mission R1 (sécurité, 25/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-10` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → **v2-10**. Ce paquet suppose : v2-09. En production, les huit migrations de `supabase/proposed` sont déjà passées après v2-09 : les empreintes « avant » et « après » ci-dessous sont celles d'une base sans elles, à remesurer quand elles rejoindront cette suite (mission R4). Ne pas appliquer ce paquet avant.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20261226010100_least_privilege_intake.sql` | R1 | nouvelle migration écrite par R1 | — | Written by R1: the API roles keep only the intake rights an application still uses, the retired combat RPC is closed, and the audience table refuses new rows above 50 MB. No row is read or changed. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20261130106200`) : `private` 273 fonctions, droits `5bd39f4ac6fd`, corps `5cd88ca97e41` ; `public` 372 fonctions, droits `1c3d2fef1a19`, corps `4cd6fcef9a64`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 274 fonctions, droits `64053abdd630`, corps `3a2784b8dba6` ; `public` 372 fonctions, droits `6a7c0e31ea86`, corps `4cd6fcef9a64`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission R1.