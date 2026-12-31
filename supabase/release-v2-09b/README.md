# Paquet canonique v2-09b — Signalements, catalogue, App Store, publicité récompensée et pas groupés (C2, D1, E3, E4.1) — APPLIQUÉ LE 09/12/2026

> **Statut** : préparé par la mission E5 (livraison du 09/12/2026), depuis `supabase/proposed`, et rangé ici par R4 le 25/12/2026, appliqué en production le 09/12/2026 avec l'accord du propriétaire
> (registre à 177 migrations, tête `20261209180000` ; `docs/v2/e-final/e5/FINAL_TEST_REPORT.md`). **Ne pas le rejouer** : la procédure ci-dessous
> est conservée pour reconstruire une base.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-09b` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → **v2-09b** → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → v2-42 → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-09. Ces huit fichiers gardent le numéro sous lequel la production les a inscrits, y compris ceux dont les minutes sont à zéro.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20261207110100_guild_message_report.sql` | C2 | nouvelle migration écrite par C2 | — | Report of a guild message (Apple rule 1.2) and its team queue. The file does not create the flag `guild_report_v1`: absent = closed. |
| `02-20261208090000_d1_index_housekeeping.sql` | D1 | nouvelle migration écrite par D1 | — | Five duplicate indexes dropped, fifteen foreign-key indexes for the erasure paths, weekly purge of the cron log. Check: `tools/perf/test-d1-housekeeping.sh`. |
| `03-20261208150000_d1_sports_catalog_version.sql` | D1 | nouvelle migration écrite par D1 | — | Version of the sports catalogue (`titan_catalog_version_v1`). Applied alone on 08/12/2026 outside the registry, then replayed without effect and registered on 09/12/2026. Check: `tools/perf/test-d1-catalog-version.sh`. |
| `04-20261208210000_e3_app_store_billing.sql` | E3 | nouvelle migration écrite par E3 | — | App Store source of the entitlement ledger, Apple notification inbox, subscriptions to re-read. Closed by the server variables `APPLE_BILLING_ENABLED` and `APPLE_CHECKOUT_ENABLED`. |
| `05-20261208220000_e3_content_moderation.sql` | E3 | nouvelle migration écrite par E3 | — | Word mask on names, Moments, challenges, guilds and messages; report of a player or a content. The file does not create the flag `content_report_v1`: absent = closed. |
| `06-20261208230000_e3_ad_reward.sql` | E3 | nouvelle migration écrite par E3 | — | Rewarded advertising granted by the server only (25 credits, 3 a day, no XP). Closed by `ADMOB_SSV_ENABLED` and the flag `ads.ios.rewarded`. |
| `07-20261209140000_e4_daily_activity_batch.sql` | E4.1 | nouvelle migration écrite par E4.1 | — | The days of steps read on the phone in one call, same checks as the function by day, all or nothing. |
| `08-20261209180000_e4_cordee_suite_respond.sql` | E4.1 | nouvelle migration écrite par E4.1 | — | The ordinary invitation refuses a second suite of the same cordée (`SUITE_ALREADY_IN`). |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20261130106200`) : `private` 273 fonctions, droits `5bd39f4ac6fd`, corps `5cd88ca97e41` ; `public` 372 fonctions, droits `1c3d2fef1a19`, corps `4cd6fcef9a64`.
2. Les fichiers `01-…` à `08-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 275 fonctions, droits `52cebaf97bf2`, corps `f9115f0d540c` ; `public` 389 fonctions, droits `171e7206d378`, corps `3c6702cfda5d`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export `private.titan_export_extras_v1` sont des enveloppes successives : les retirer dans l'ordre inverse.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par les missions C2, D1, E3, E4.1.