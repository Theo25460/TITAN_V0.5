# Paquet canonique v2-22 — Le laboratoire de performances suit le compte (mission N7) — NON APPLIQUÉ

> **Statut** : préparé par la mission N7 (laboratoire de performances, 26/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-22` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → **v2-22** → v2-23 → v2-24 → v2-25 → v2-26 → v2-28. Ce paquet suppose : v2-16, dont il lit la fréquence cardiaque des traces, et v2-15, dont il complète l'export. Les applications marchent avec et sans ce paquet : sans lui, l'ordre des analyses, les compositions et les résumés des traces restent sur l'appareil. Le drapeau `screens.laboratoire` n'est ni créé ni ouvert.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105160100_performance_lab.sql` | N7 | nouvelle migration écrite par N7 | — | Written by N7: two private tables erased with the account, the arrangement of the laboratory (compositions and report with TITAN+ only) and the few numbers taken from a trace, without any position; they follow the trace and lose its heart rate when it does. The weekly sleep given to a coach is read back to the athlete only. No existing row read or changed by the file itself. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105150100`) : `private` 328 fonctions, droits `22cfe51f46de`, corps `b20b03878e76` ; `public` 408 fonctions, droits `861686dcddbd`, corps `1047108d0466`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 331 fonctions, droits `a6fc7cb029dc`, corps `7edf9b6ee161` ; `public` 412 fonctions, droits `841a59becd19`, corps `6c1700918a6a`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission N7.