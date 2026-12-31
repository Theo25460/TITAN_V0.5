# Paquet canonique v2-43 — Le village — NON APPLIQUÉ

> **Statut** : préparé par la mission le village de l'onglet Aventure (29/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-43` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → **v2-43** → v2-44 → v2-45. Ce paquet suppose : v2-42 (F41), dont il prolonge l'export du compte. Les applications marchent avec et sans ce paquet : sans lui, ou tant que le drapeau screens.village est fermé, l'onglet Aventure reste comme avant. Aucune pièce n'est donnée tant que la date de private.village_settings est vide.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105370100_village.sql` | le village | nouvelle migration écrite par le village | — | Six private tables, one column on public.announcements (its English and German) and six functions called by the applications. The state of a village, the names of the letters and pages received and of the memories hidden, one date of convalescence erased when the person comes back, a journal written once, the published numbers, and the day, any day, from which active days give coins, empty here. The rules are those of js/core/village-moteur.js, played on both sides by the same games. One balance: profiles.credits, read under its lock and written back. A gesture sent twice counts once; its day is never before the last one seen nor after today. The base refuses that day until a later migration takes the credits of the sessions away. What has been seen is kept as names and dates. Nothing is sold, TITAN+ changes nothing. No existing row changes. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105360100`) : `private` 441 fonctions, droits `e74808eecd33`, corps `e54b30f7016e` ; `public` 460 fonctions, droits `efdaa498d366`, corps `cfb249f1a3f5`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 477 fonctions, droits `fc205ea7e820`, corps `4b33e159ff61` ; `public` 466 fonctions, droits `6c6d7ce5700d`, corps `dec1c0f155dd`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-43.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission le village.