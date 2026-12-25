# Migrations proposées

Ce dossier est vide depuis le 25/12/2026 (mission R4).

Les huit fichiers qu'il contenait sont **appliqués en production depuis le 09/12/2026** (registre : 177 migrations, tête `20261209180000` ;
`docs/v2/e-final/e5/FINAL_TEST_REPORT.md`). Ils sont rangés dans `supabase/migrations/` sous le numéro que la production a inscrit, sans
changement de contenu, et décrits dans le paquet `supabase/release-v2-09b/`. Leurs essais sont dans `sql/tests/` : `300_ad_reward.sql`,
`300_app_store_billing.sql`, `300_content_reports.sql`, `300_cordee_suite_respond.sql` et `300_daily_activity_batch.sql`.

Une nouvelle migration va directement dans `supabase/migrations/`, avec un numéro de la plage de sa mission, une entrée dans
`tools/db/v2-canonical.mjs` et un essai dans `sql/tests/`. Le paquet généré porte « NON APPLIQUÉ » jusqu'à l'accord écrit du propriétaire.
`tools/db/test-proposed.sh` reste utilisable pour essayer deux fois de suite un fichier posé ici sans l'inscrire au plan.
