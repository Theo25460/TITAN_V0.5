# Paquet canonique v2-21 — Carte des sorties : zones privées, tracé à partager coupé par le serveur, portions suivies (mission N4) — NON APPLIQUÉ

> **Statut** : préparé par la mission N4 (carte des sorties, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-21` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-18 → v2-19 → **v2-21**. Ce paquet suppose : v2-19 (et v2-20 de F2 s'il est prêt : il passe avant). Les applications marchent avec et sans ce paquet : sans lui, il n'y a pas de zone privée et chaque appareil retire lui-même les 300 m du départ et de l'arrivée, comme avant. Drapeau à créer quand la carte pourra s'ouvrir : screens.carte.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105150100_outing_map.sql` | N4 | nouvelle migration écrite par N4 | — | Written by N4: up to five private zones per account, one function that returns a trace already cut (zones, then 300 m at each end, positions only), up to thirty followed stretches and the caller's own routes that pass near one. Two more sections in the account export. The existing routes are only read. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105130100`) : `private` 308 fonctions, droits `7896fef2006d`, corps `18d6632965b1` ; `public` 398 fonctions, droits `9927334b1032`, corps `329c9f9526ee`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 311 fonctions, droits `f1184d1e4e48`, corps `ee7c3a1d5910` ; `public` 406 fonctions, droits `dd00c01fce11`, corps `ee1bf9a635f6`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission N4.