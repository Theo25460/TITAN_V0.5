# Paquet canonique v2-27 — La communauté et la Cordée de deux à dix (mission N8) — NON APPLIQUÉ

> **Statut** : préparé par la mission N8 (la communauté et la Cordée, 27/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-27` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → **v2-27**. Ce paquet suppose : v2-11 (le jour d'une séance), v2-17 (l'Atlas : atlas_works, atlas_marks, atlas_packs), v2-21 (les zones privées, pour couper un parcours partagé) et v2-23 (la liste des relations). Les applications marchent avec et sans ce paquet. Tout reste fermé tant que le drapeau screens.cordee_commune n'est pas ouvert, sauf le relais d'une Grande Cordée, corrigé pour une séance faite sans réseau. Retour arrière : `tools/db/crew/rollback.sql`.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105210100_community_crew.sql` | N8 | nouvelle migration écrite par N8 | — | Written by N8. The Cordée is the existing row of public.guilds; its work uses private.atlas_works (empty until now), whose crew_id becomes a link to that row. New private tables for stones, invitations, outings, proposals, replies, common challenges, sport profiles, phones and notices: no policy, no right, read and written by functions only. Three triggers on guild_members, titan_user_blocks and auth.users do nothing while the flag is closed or nothing was built. Extends the kinds of reports and challenges, the relay by the real hour of a session, and the account export. No existing row is changed by the file itself. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105200100`) : `private` 342 fonctions, droits `5cd095de83db`, corps `94e6979ebd08` ; `public` 414 fonctions, droits `d7ffdf919ab2`, corps `f7b643013ecd`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 373 fonctions, droits `210c0ea5ba1c`, corps `af85269341ac` ; `public` 437 fonctions, droits `15de9a248490`, corps `8adeb8e73e74`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission N8.