# Paquet canonique v2-24 — L'effort ressenti, partagé avec un coach si le sportif le choisit (mission F9) — NON APPLIQUÉ

> **Statut** : préparé par la mission F9 (le coach va plus vite, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-24` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → **v2-24**. Ce paquet suppose : v2-09, dont il enveloppe le portail du coach. Les applications marchent avec et sans ce paquet : sans lui, l'effort ne sort jamais du serveur et l'interrupteur n'est pas montré. Avec lui, il reste fermé pour chaque suivi. Aucun drapeau.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105180100_coach_effort.sql` | F9 | nouvelle migration écrite par F9 | — | Written by F9: one more setting of the coach share, coach_links.share_effort, false for every existing and new follow. Only the athlete opens it, follow by follow; the portal checks it at every read of the sessions and gives the effort alone. An application that does not send it closes it. The choice is in the account export. No session, no XP and no other share is read or changed by the file itself. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105140100`) : `private` 325 fonctions, droits `4d055b8ace54`, corps `8bc9c4bee8fa` ; `public` 400 fonctions, droits `6ac59e7ad583`, corps `eb45eff8a1dd`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 327 fonctions, droits `2f15e77d2e42`, corps `9dd0eef021a4` ; `public` 400 fonctions, droits `6ac59e7ad583`, corps `eb45eff8a1dd`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F9.