# Paquet canonique v2-44 — Les pièces de TITAN à la date du village — NON APPLIQUÉ

> **Statut** : préparé par la mission le village de l'onglet Aventure, lot G (29/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-44` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → **v2-44** → v2-45. Ce paquet suppose : v2-43 (le village), dont il lit la date des pièces. Les applications marchent avec et sans ce paquet : tant que cette date est vide, aucun montant ne change.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105380100_coins.sql` | le village, lot G | nouvelle migration écrite par le village, lot G | — | Seven functions replaced and five added. Every amount is read in one place, private.titan_gains_v1, before and from the day of private.village_settings, any day of the week. From that day, a session gives its XP and no credit (the village pays the active days), a level gives half, a held week gives 25, and twelve coins can be taken once a day, by an optional ad or without any for TITAN+, once in all whatever the device. The achievements stay and give no coin. While the village rests, nothing gives a coin. Balances already earned never move. One column and one unique index on private.titan_ad_rewards: the day of the person, so that the base itself refuses a second gain. No existing row changes. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105370100`) : `private` 477 fonctions, droits `fc205ea7e820`, corps `4b33e159ff61` ; `public` 466 fonctions, droits `6c6d7ce5700d`, corps `562934f73fa1`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 483 fonctions, droits `777440d6648e`, corps `b25bb1e4e657` ; `public` 467 fonctions, droits `a400b1de2fed`, corps `501b30a6e360`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-44.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission le village, lot G.