# Migrations proposées, NON appliquées

Les fichiers de ce dossier sont des propositions qui attendent l'accord explicite du propriétaire. Ils ne figurent ni dans
`supabase/migrations/`, ni dans le plan canonique (`tools/db/v2-canonical.mjs`), ni dans un bundle `release-*` : aucun
outil de publication ne les voit.

| Fichier | Mission | Objet | Activation |
|---|---|---|---|
| `20261207110100_guild_message_report.sql` | C2 (V2.1, décision A7, règle Apple 1.2) | Signalement d'un message de guilde (`titan_guild_message_report_v1`), file admin, drapeau `guild_report_v1` éteint | après accord : déplacer dans `supabase/migrations/`, l'inscrire au plan canonique et à un bundle, appliquer, vérifier les droits, puis allumer `guild_report_v1`. Tant que le drapeau est éteint, le chat de guilde est masqué sur iOS et Android garde son comportement actuel. |
| `20261208090000_d1_index_housekeeping.sql` | D1 (performance, 8/12/2026) | 5 index en double supprimés (le jumeau contraint ou créé par les migrations est gardé), 15 index sur les clés étrangères des chemins d'effacement de compte/séance, purge hebdomadaire de `cron.job_run_details` au-delà de 30 jours | après accord : appliquer dans une transaction, exécuter la requête postflight du fichier. Testé sur base locale jetable (structure de production + migrations, sans données) par `tools/perf/test-d1-housekeeping.sh` : 5 groupes de doublons → 0, deuxième passage sans effet. Retour arrière dans l'en-tête du fichier. |
