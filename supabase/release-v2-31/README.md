# Paquet canonique v2-31 — Le passage de l'ancienne Aventure à l'Atlas (mission N6) — NON APPLIQUÉ

> **Statut** : préparé par la mission N6 (le passage de l'ancienne Aventure à l'Atlas, 27/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-31` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → **v2-31** → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-17 (l'Atlas) et v2-23 (l'ancienne Aventure lue une fois). Les applications marchent avec et sans ce paquet : sans lui, l'ancienne Aventure reste à l'écran, même si le drapeau screens.atlas s'ouvre. Rien ne bouge tant que ce drapeau est fermé, et rien de l'ancienne Aventure n'est modifié.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105250100_atlas_passage.sql` | N6 | nouvelle migration écrite par N6 | — | Written by N6. At the first visit of the Atlas, one line of the journal carries what the account had in the previous adventure: beacons lit in the first region with their paths and works, 6 Élan for a chapter under way, the other worlds, guardians and stories kept by name. Later visits add only what an older application lit since. No table, no existing row changed: private.atlas_events gets lines, public.titan_adventure_evidence counts a day in one world only once the account has passed and while screens.atlas is open. One new function for players, titan_atlas_passage_v1, bounded by the active days of the account. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105240100`) : `private` 389 fonctions, droits `1fb331ceb5b7`, corps `6150fedea568` ; `public` 442 fonctions, droits `d91475b6d62b`, corps `7b9eb27c775c`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 399 fonctions, droits `c01e9c4ebe1b`, corps `02ea500f3e33` ; `public` 443 fonctions, droits `33575d697e5d`, corps `faf2fe281dd5`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-31.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission N6.