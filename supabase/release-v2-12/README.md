# Paquet canonique v2-12 — Résumé horaire, garde contre les suppressions massives, compteur d'erreurs (mission R6) — NON APPLIQUÉ

> **Statut** : préparé par la mission R6 (fiabilité et sauvegarde, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-12` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → **v2-12** → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-11. Les applications marchent avec et sans ce paquet.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20261226060100_health_summary.sql` | R6 | nouvelle migration écrite par R6 | — | Every hour: sign-ups, e-mail confirmations, sessions received, scheduled tasks in error. The figures stay in `private.titan_health_hourly`; `titan_health_v1` tells the probe « ok » or the codes of what looks broken. No personal data, existing tables only read. |
| `02-20261226060200_shield_guard.sql` | R6 | nouvelle migration écrite par R6 | — | TITAN Shield: one statement cannot delete the data of more than three accounts, nor empty or drop a core table, unless the transaction says so. Every erased account leaves a fingerprint for 45 days, so that a restore never brings it back. The weekly purge of abandoned accounts says so itself. No row is read or changed. See `docs/TITAN_SHIELD.md` §6. |
| `03-20261226060300_app_error_counter.sql` | R6 | nouvelle migration écrite par R6 | — | « Envoyer un rapport » on the application's error screen: day, system, version, screen, kind of error and a number. No message, no account, no exact time; 300 lines a day at most, 90 days. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20261226040300`) : `private` 292 fonctions, droits `005e342565d6`, corps `f0e75314c750` ; `public` 389 fonctions, droits `05c54005f851`, corps `855ed4ba6607`.
2. Les fichiers `01-…` à `03-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 297 fonctions, droits `316e2d0a9695`, corps `d6700e231f3c` ; `public` 391 fonctions, droits `3050b6a61505`, corps `7f5b5f12c3a2`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-12.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission R6.