# Paquet canonique v2-35 — Le village arrangé suit la personne (mission F24) — NON APPLIQUÉ

> **Statut** : préparé par la mission F24 (le hameau prend vie, 27/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-35` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → **v2-35** → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-17 (l'Atlas) et v2-31 (le passage). Les applications marchent avec et sans ce paquet : sans lui, le nom du village et les décors restent sur l'appareil. Aucun drapeau créé ni ouvert ; il ne sert que lorsque `screens.hameau` et `screens.atlas` sont ouverts.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105290100_atlas_hameau.sql` | F24 | nouvelle migration écrite par F24 | — | Written by F24. The state of the Atlas gets one more key, « hameau » (the name of the village and at most four decorations), written by the action « equiper » of titan_atlas_act_v1, for no Élan and without a line of the chronicle. titan_atlas_v1 and titan_atlas_act_v1 answer « hameau »: true. No table, no right, no existing row changed. Only the person reads it; the export and the erasure of the account already cover the whole state. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105280100`) : `private` 404 fonctions, droits `7e8e907050c7`, corps `1bc57dc0c584` ; `public` 445 fonctions, droits `57a26300398e`, corps `4fdf07a3d0ed`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 406 fonctions, droits `5e5a96ca1b15`, corps `288e22c95c54` ; `public` 445 fonctions, droits `57a26300398e`, corps `4fdf07a3d0ed`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-35.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F24.