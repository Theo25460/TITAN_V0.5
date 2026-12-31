# Paquet canonique v2-11 — Calculs justes sur le serveur (mission R4) — NON APPLIQUÉ

> **Statut** : préparé par la mission R4 (calculs, 25/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-11` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → **v2-11** → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-10. **À appliquer après la mise en ligne du nouveau site, jamais avant** : le site d'avant refuse le bilan TITAN+ calculé par ce paquet pour une séance faite dans un autre fuseau, ou pour un jour de moins de dix minutes. Le nouveau site et les applications marchent avec et sans ce paquet.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20261226040100_session_day.sql` | R4 | nouvelle migration écrite par R4 | — | One day and one week for the whole product: the zone recorded with the session, Paris otherwise, and an active day from ten minutes of practice. Adds the column `titan_expeditions.day_rule`: an expedition already open keeps its rule. No session is changed. |
| `02-20261226040200_reports_like_the_journal.sql` | R4 | nouvelle migration écrite par R4 | — | The TITAN+ reports leave out the sessions the checks have set aside and read the corrected duration before the one of a file. Read only. |
| `03-20261226040300_corrected_effort.sql` | R4 | nouvelle migration écrite par R4 | — | A correction computes the effort again and never touches the XP. Sessions corrected earlier are not rewritten. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20261226010100`) : `private` 278 fonctions, droits `4580793099e6`, corps `ec37ddefa7ca` ; `public` 389 fonctions, droits `05c54005f851`, corps `65c0203ac8c0`.
2. Les fichiers `01-…` à `03-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 292 fonctions, droits `005e342565d6`, corps `f0e75314c750` ; `public` 389 fonctions, droits `05c54005f851`, corps `855ed4ba6607`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-11.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission R4.