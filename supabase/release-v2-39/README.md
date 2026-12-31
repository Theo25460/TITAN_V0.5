# Paquet canonique v2-39 — Un carnet rend les séances qui manquent — NON APPLIQUÉ

> **Statut** : préparé par la mission F21 (le Carnet scellé, 28/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-39` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → **v2-39** → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-37 (F27), qui garde le fuseau d'une séance importée. Les applications marchent avec et sans ce paquet : sans lui, un carnet se relit et se réimporte comme un ancien export, sans exercices ni trente derniers jours. Drapeau : `screens.carnet`, fermé.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105330100_carnet_scelle.sql` | F21 | nouvelle migration écrite par F21 | — | Written by F21: three functions bring back, whole, the sessions of a carnet that are missing from the journal. Worth nothing whatever the client sends: xp 0, historical, never counted by a quest, a rank, a challenge, a club or a guild. No double (the file, the session it came from, the same effort). 5 000 sessions and 40 MB a day, by packets, resumed after a cut. One private table: a random mark for each account, deleted with it, and a counter of the day. The two guards of a new session let these through with their own limit; three weekly reads other people see leave historical sessions out. PostgreSQL does not check the seal: the applications do, and the seal gives nothing. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105320100`) : `private` 425 fonctions, droits `8cb263d43aad`, corps `3ab6d8ae3b98` ; `public` 452 fonctions, droits `3e219ccd600a`, corps `1cc85f480305`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 427 fonctions, droits `50a25cec0318`, corps `b7cb49320597` ; `public` 455 fonctions, droits `a9a18e70bf94`, corps `f1c6d3eb19cc`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-39.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F21.