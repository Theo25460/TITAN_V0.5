# Paquet canonique v2-12 — Première semaine d'un inscrit (mission R8) — NON APPLIQUÉ

> **Statut** : préparé par la mission R8 (première semaine, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-12` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-10 → v2-11 → **v2-12**. Ce paquet suppose : v2-11. Les applications marchent avec et sans ce paquet.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20261226080100_analytics_first_week.sql` | R8 | nouvelle migration écrite par R8 | — | Two product events: one opening of « Progrès » a day, and the first session of a visitor without account. Every earlier name is kept. |
| `02-20261226080200_admin_first_weeks.sql` | R8 | nouvelle migration écrite par R8 | — | The first weeks of an account in six figures, read by an administrator only. Counts, no account. Read only. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20261226040300`) : `private` 290 fonctions, droits `35080c75c455`, corps `135ad8966202` ; `public` 389 fonctions, droits `05c54005f851`, corps `3a117227c98c`.
2. Les fichiers `01-…` à `02-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 291 fonctions, droits `00e3885c9368`, corps `e449170db867` ; `public` 390 fonctions, droits `e54a9ea27e76`, corps `b5187907ba36`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission R8.