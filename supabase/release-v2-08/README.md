# Paquet canonique v2-08 — Consolidation V2.0 (export complet, hygiène des droits, garde finale) — APPLIQUÉ LE 09/12/2026

> **Statut** : préparé par la mission A2 (fusion V2.0, 26/11/2026), appliqué en production le 09/12/2026 avec l'accord du propriétaire
> (registre à 177 migrations, tête `20261209180000` ; `docs/v2/e-final/e5/FINAL_TEST_REPORT.md`). **Ne pas le rejouer** : la procédure ci-dessous
> est conservée pour reconstruire une base.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-08` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → **v2-08** → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : every package above: it wraps the final export chain and checks that no section was lost.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20261130105900_v2_consolidation.sql` | A2 | nouvelle migration écrite par A2 | — | Written by A2: exports the V1.6.4 import batches and the V1.6.5 source runs, revokes the default grant of the V1.6.5 trigger function, refuses the package if an export section or a grant is lost. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20261130105100`) : `private` 266 fonctions, droits `a9ee695b702f`, corps `2c56e59a3be0` ; `public` 372 fonctions, droits `1c3d2fef1a19`, corps `4cd6fcef9a64`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 267 fonctions, droits `0aeffa8d0135`, corps `ebb8cdcf2f31` ; `public` 372 fonctions, droits `1c3d2fef1a19`, corps `4cd6fcef9a64`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission A2.