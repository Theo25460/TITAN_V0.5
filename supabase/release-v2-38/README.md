# Paquet canonique v2-38 — La mesure choisie et le cairn — NON APPLIQUÉ

> **Statut** : préparé par la mission F15 (le défi à égalité, 28/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-38` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → **v2-38** → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-27 (N8), dont il lit la Cordée et la pause, et v2-34 (F11), dont il prolonge l'export du compte. Les applications marchent avec et sans ce paquet : sans lui, ou tant que le drapeau screens.cairn est fermé, rien ne se voit. Sans la Cordée ouverte, chacun a son cairn, seul.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105320100_shared_cairn.sql` | F15 | nouvelle migration écrite par F15 | — | Written by F15: four private tables and three functions. For four weeks, each person of a group of two to ten notes one measure of their own sport; one stone a day, the same for every result. The others read one word (noted, equalled, improved). The figure is stored and sent only while the person shows it to somebody, and only to that person; taking it back, leaving, a block or an erased account forgets it, by the tables themselves. No goal, no count per person, no order but the names, no notice, no XP, no rank. Deleted after 120 days. The account export gets one more section, cairns. Two triggers are added to the tables of groups and blocks. No existing row read or changed by the file itself. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105310100`) : `private` 415 fonctions, droits `2ead7c7c3be9`, corps `57f3b7b03416` ; `public` 449 fonctions, droits `69638932081c`, corps `8a54acb08d58`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 425 fonctions, droits `8cb263d43aad`, corps `3ab6d8ae3b98` ; `public` 452 fonctions, droits `3e219ccd600a`, corps `1cc85f480305`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-38.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F15.