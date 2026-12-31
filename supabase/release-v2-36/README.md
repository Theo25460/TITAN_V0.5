# Paquet canonique v2-36 — La même séance, chacun son sport — NON APPLIQUÉ

> **Statut** : préparé par la mission F18 (la même séance, 27/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-36` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → **v2-36** → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-27 (N8), dont il reprend les amis, les avis, les signalements et la réponse aux défis. Les applications marchent avec et sans ce paquet. Rien ne se voit tant que les drapeaux « screens.meme_seance » et « screens.cordee_commune » ne sont pas ouverts tous les deux.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105300100_shared_session.sql` | F18 | nouvelle migration écrite par F18 | — | Written by F18: one more kind of public.titan_challenges and one private table with the four numbers of a shape of effort (minutes, hard moments, their length, the easy time between). Sent to one to ten friends, three days to do it, seven more if late. The others read a count, the names of their own friends who did it and their sport; never the minutes, the effort, the hour or the place, and the sender never learns who declined. Three functions for players, one more list in titan_waiting_v1 once the flag is open, one more section in the account export (sharedSessions), one more retention rule (thirty days after the end). Two constraints of public.titan_challenges are written again, wider. No existing row changed. No XP, no credit, no rank. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105290100`) : `private` 406 fonctions, droits `5e5a96ca1b15`, corps `288e22c95c54` ; `public` 445 fonctions, droits `57a26300398e`, corps `4fdf07a3d0ed`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 413 fonctions, droits `2f3934e24553`, corps `404e0ddeca30` ; `public` 448 fonctions, droits `e3bf7dc41d13`, corps `9fd216eeadc7`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-36.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F18.