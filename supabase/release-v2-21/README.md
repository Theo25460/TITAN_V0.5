# Paquet canonique v2-21 — Carte des sorties : zones privées, tracé à partager coupé par le serveur, portions suivies (mission N4) — NON APPLIQUÉ

> **Statut** : préparé par la mission N4 (carte des sorties, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-21` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → **v2-21** → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-20 et les paquets qui le précèdent. Les applications marchent avec et sans ce paquet : sans lui, il n'y a pas de zone privée et chaque appareil coupe lui-même, avec la même règle, 300 m au moins au départ et à l'arrivée. Drapeau à créer quand la carte pourra s'ouvrir : screens.carte.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105150100_outing_map.sql` | N4 | nouvelle migration écrite par N4 | — | Written by N4: up to five private zones per account, one function that returns a trace already cut (private zones, then 300 m at least around the start, the end and every long stop, positions only), up to thirty followed stretches and the caller's own routes that pass near one. Two more sections in the account export. The existing routes are only read. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105140100`) : `private` 327 fonctions, droits `0f0a6e39a926`, corps `cf70b3f166cd` ; `public` 400 fonctions, droits `6ac59e7ad583`, corps `c5c5eca0beaf`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 335 fonctions, droits `ecbc6b1086c2`, corps `e61eda68f2e7` ; `public` 408 fonctions, droits `991344fe4af0`, corps `13993e99f63b`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-21.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission N4.