# Paquet canonique v2-14 — Compléter une séance avec une autre source (mission R9) — NON APPLIQUÉ

> **Statut** : préparé par la mission R9 (imports de montres, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-14` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-10 → v2-11 → v2-12 → v2-13 → **v2-14** → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27. Ce paquet suppose : v2-13 (et le calcul de l'effort de R4, v2-11). Les applications marchent avec et sans ce paquet : sans lui, le choix « Compléter » n'est pas proposé.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20261226090100_complete_session.sql` | R9 | nouvelle migration écrite par R9 | — | Written by R9: fills only the empty distance, elevation and heart rate of a session, with the source of each value. No existing session is changed by the file itself. When an import is split, the distance it had given goes back with it. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20261226080200`) : `private` 296 fonctions, droits `85524d873d7e`, corps `2eda2fddbec0` ; `public` 392 fonctions, droits `f7bf4952dd13`, corps `b428b85c35ab`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 300 fonctions, droits `dddaee3aa682`, corps `a6f36eaec107` ; `public` 394 fonctions, droits `4ccbc8b7387d`, corps `eb5b160fa238`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission R9.