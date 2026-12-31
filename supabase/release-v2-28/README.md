# Paquet canonique v2-28 — Coach et Coach Ultra : qui attend, un geste pour plusieurs, les réponses prêtes et les invitations (mission N9) — NON APPLIQUÉ

> **Statut** : préparé par la mission N9 (coach et Coach Ultra, 27/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-28` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → **v2-28** → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-08 (les programmes et la suite des séances proposées) et v2-09, dont il lit les messages et les suivis. Les applications marchent avec et sans ce paquet : sans lui, l'espace coach d'avant reste. **Il change une règle dès son application** : suivre des sportifs demande une offre Coach (5 places) ou Coach Ultra (15) ; ni un compte gratuit (3 avant) ni TITAN+ (20 avant) n'en donne. À appliquer après la mise en ligne du nouveau site, jamais avant : l'ancien promettrait des places que la base refuse. Les drapeaux `screens.coach_board`, `screens.coach_series`, `screens.coach_invites` et `screens.coach_reports` ne sont ni créés ni ouverts.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105220100_coach_ultra.sql` | N9 | nouvelle migration écrite par N9 | — | Written by N9: four private tables erased with the follow or the account and five functions. The places to follow athletes come from a Coach offer only (none before without one: 3, or 20 with TITAN+). One read of every athlete a coach follows, from what each one shares, with the rights checked at each call; how hard a session felt is never in it. A series keeps what it sent and can be undone for 24 hours, only where the athlete has not answered. Ready replies and several invitation codes at once. No existing row read or changed by the file itself. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105210100`) : `private` 381 fonctions, droits `3a2933210c22`, corps `42f36f3bb8ad` ; `public` 437 fonctions, droits `a349f8e3d324`, corps `2e39d9e8285a`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 389 fonctions, droits `1fb331ceb5b7`, corps `db8ead8b7d67` ; `public` 442 fonctions, droits `d91475b6d62b`, corps `7b9eb27c775c`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-28.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission N9.