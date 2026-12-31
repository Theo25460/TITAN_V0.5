# Paquet canonique v2-23 — Un serveur prêt à grandir : 10 000 comptes (mission F4) — NON APPLIQUÉ

> **Statut** : préparé par la mission F4 (un serveur prêt à grandir, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-23` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → **v2-23** → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-11 (le jour des séances), v2-12 (le résumé horaire) et v2-18 (les achats), dont il reprend des fonctions. Les applications marchent avec et sans ce paquet.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105170100_relay_erasure.sql` | F4 | nouvelle migration écrite par F4 | — | Written by F4: the two keys of a cordée relay towards its sessions wait for the end of the transaction. Erasing an account that had confirmed its own relay failed when PostgreSQL ran its two internal triggers in the other order. |
| `02-20270105170200_shared_totals.sql` | F4 | nouvelle migration écrite par F4 | — | Written by F4: the totals of the world goal, common quest, factions and expeditions count every member (only the first 5,000 before) and are recomputed every 15 minutes above 200 members. Finished seasons are closed by the same task. Same answers, no account in the stored lines. |
| `03-20270105170300_friend_feed.sql` | F4 | nouvelle migration écrite par F4 | — | Written by F4: the feed, the bell and the ranking start from the list of friends instead of reading everybody's lines. Same answers. |
| `04-20270105170400_adventure_once.sql` | F4 | nouvelle migration écrite par F4 | — | Written by F4: the adventure counts each proof once instead of four times. Same answers. |
| `05-20270105170500_risk_resume.sql` | F4 | nouvelle migration écrite par F4 | — | Written by F4: the nightly analysis starts again where it stopped and says how many accounts wait. It changes no account and no reward. Replaces the index training_logs_user_date_idx, covered by training_history_page, with one on the date of recording. |
| `06-20270105170600_receipts_rule.sql` | F4 | nouvelle migration écrite par F4 | — | Written by F4: the rule that lightens the receipts older than ninety days, delivered SWITCHED OFF. No receipt changes; no task is scheduled. Switching it on needs the written consent of the owner. |
| `07-20270105170700_capacity_gauge.sql` | F4 | nouvelle migration écrite par F4 | — | Written by F4: « Est-ce que tout tient ? », five lines for administrators only, and the codes `capacity` and `totals_late` of the hourly summary. Counts and sizes only. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105160100`) : `private` 338 fonctions, droits `4dd1d284ce7e`, corps `5b6035d44a84` ; `public` 412 fonctions, droits `a6e8d1f54aff`, corps `bfda18282f98`.
2. Les fichiers `01-…` à `07-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 347 fonctions, droits `89f3346497a2`, corps `01f8710b8322` ; `public` 413 fonctions, droits `537a2589d7b5`, corps `ac09b8726c83`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-23.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F4.