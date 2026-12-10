# Migrations proposées, NON appliquées

Les fichiers de ce dossier sont des propositions qui attendent l'accord explicite du propriétaire. Ils ne figurent ni dans
`supabase/migrations/`, ni dans le plan canonique (`tools/db/v2-canonical.mjs`), ni dans un bundle `release-*` : aucun
outil de publication ne les voit.

| Fichier | Mission | Objet | Activation |
|---|---|---|---|
| `20261207110100_guild_message_report.sql` | C2 (V2.1, décision A7, règle Apple 1.2) | Signalement d'un message de guilde (`titan_guild_message_report_v1`), file admin, drapeau `guild_report_v1` éteint | après accord : déplacer dans `supabase/migrations/`, l'inscrire au plan canonique et à un bundle, appliquer, vérifier les droits, puis allumer `guild_report_v1`. Tant que le drapeau est éteint, le chat de guilde est masqué sur iOS et Android garde son comportement actuel. |
| `20261208090000_d1_index_housekeeping.sql` | D1 (performance, 8/12/2026) | 5 index en double supprimés (le jumeau contraint ou créé par les migrations est gardé), 15 index sur les clés étrangères des chemins d'effacement de compte/séance, purge hebdomadaire de `cron.job_run_details` au-delà de 30 jours | après accord : appliquer dans une transaction, exécuter la requête postflight du fichier. Testé sur base locale jetable (structure de production + migrations, sans données) par `tools/perf/test-d1-housekeeping.sh` : 5 groupes de doublons → 0, deuxième passage sans effet. Retour arrière dans l'en-tête du fichier. |
| `20261208150000_d1_sports_catalog_version.sql` | D1 (performance, 8/12/2026, backlog #6) | Version du catalogue `sports` : table privée `private.titan_catalog_versions`, déclencheur d'instruction sur `public.sports` (INSERT/UPDATE/DELETE/TRUNCATE), RPC `titan_catalog_version_v1` lisible par `anon`/`authenticated` | **APPLIQUÉE en production le 08/12/2026** (accord du propriétaire), en une transaction, **hors registre** `supabase_migrations.schema_migrations` : enregistrer une version au-dessus de `20261122090000` aurait placé la tête de production devant les 28 migrations V2 en attente. Le fichier est idempotent : à intégrer au plan canonique V2 (`tools/db/v2-canonical.mjs`) au prochain paquet, où il se rejouera sans effet. Postflight : version `1.1796720670`, déclencheur présent, `anon`/`authenticated` exécutent la RPC mais ne lisent pas la table privée. Le code Web qui l'utilise n'est pas encore publié. Testé sur base jetable par `tools/perf/test-d1-catalog-version.sh` (chaque type de changement fait bouger la version, une lecture non ; `anon` lit la version mais pas la table privée ; deuxième passage sans effet). Retour arrière dans l'en-tête du fichier. |
| `20261208210000_e3_app_store_billing.sql` | E3 (iOS, décision A1, 8/12/2026) | Abonnements App Store dans le registre des droits : source `app_store`, `titan_apply_apple_entitlement_v1`, `titan_apple_checkout_ready_v1`, boîte de réception des notifications Apple, liste des abonnements à relire ; `titan_play_checkout_ready_v1` refuse aussi un abonné App Store | Variables Netlify `APPLE_BILLING_ENABLED`, `APPLE_CHECKOUT_ENABLED` (fermées par défaut) |
| `20261208220000_e3_content_moderation.sql` | E3 (iOS, décision A7, règle Apple 1.2) | Masque de mots (`titan_mask_objectionable`) sur pseudos, Moments, défis, guildes, messages ; signalement d'un joueur ou d'un contenu (`titan_content_report_v1`) ; file privée et deux fonctions d'administration | Drapeau `content_report_v1` (non créé : absent = fermé) ; le masque agit dès l'application |
| `20261208230000_e3_ad_reward.sql` | E3 (iOS, publicité avec récompense) | `titan_ad_reward_grant_v1` (appelée par le serveur après vérification AdMob : 25 crédits, 3 par jour, dans le plafond hebdomadaire, 0 XP, une fois par transaction) et `titan_ad_reward_status_v1` | Variable `ADMOB_SSV_ENABLED` et drapeau `ads.ios.rewarded` |
| `20261209140000_e4_daily_activity_batch.sql` | E4.1 (D1 backlog #12, accord écrit du propriétaire du 09/12/2026 : préparer et tester, ne pas appliquer ; **validée pour le candidat le 09/12/2026 à 18 h 08**) | `titan_import_daily_activity_batch_v1` : les jours de pas lus sur le téléphone en un seul appel au lieu d'un par jour ; mêmes contrôles que la fonction par jour, tout ou rien, même seau de limite compté par jour | Appliquer avec les autres migrations après accord ; l'app retombe sur la fonction par jour tant qu'elle est absente. Test : `tests/e4_daily_activity_batch.sql` |
| `20261209180000_e4_cordee_suite_respond.sql` | E4.1 (V183-07, défaut prouvé par un test ; **validée pour le candidat le 09/12/2026 à 18 h 08**) | `titan_challenge_respond` refuse `SUITE_ALREADY_IN` quand un membre encordé dans une suite démarrée d'une cordée accepte, par l'invitation ordinaire, une autre suite de la même cordée d'origine ; le reste de la fonction est inchangé. Test : `tests/e4_cordee_suite_respond.sql` (scénario V1.8.3). À appliquer après accord écrit du propriétaire. |
| `20261210090000_shield_guard.sql` | TITAN Shield (10/12/2026) | Registre des effacements de comptes (empreinte SHA-256 de l'identifiant, chemin `self`/`auth_admin`/`declared`/`unmarked`, purge à 45 jours) ; refus d'un `DELETE` touchant plus de 3 comptes, de `TRUNCATE` et de `DROP` sur les tables cœur, sauf `titan.shield_allow` déclaré dans la transaction. Aucune ligne existante lue ni modifiée. Test : `tests/shield_guard.sql` ; 165/165 tests canoniques verts avec la garde | Après accord écrit : sauvegarde `premigration` (`docs/TITAN_SHIELD.md` §2), puis application en une transaction. Sans elle, TITAN Shield fonctionne en mode dégradé (seuil de 3 disparitions par jour) |

Contrôle local de toutes les propositions (base jetable, jamais la production) : `bash tools/db/test-proposed.sh` — chaque fichier est rejoué deux fois, puis les tests de `supabase/proposed/tests/` et les tests SQL canoniques.
E3 a corrigé deux propositions antérieures : `20261207110100` ne sème plus son drapeau (un test canonique l'interdit), `20261208150000` active la sécurité par ligne sur sa table privée (la copie déjà appliquée en production ne l'a pas : voir `docs/v2/e-final/e3/IOS_OWNER_HANDOFF.md` §1).


## Décision du propriétaire du 09/12/2026 (18 h 08)

Les deux migrations E4.1 sont validées et font partie du candidat (`integration/e4-candidate`) :

- `20261209140000_e4_daily_activity_batch.sql` ;
- `20261209180000_e4_cordee_suite_respond.sql`.

Elles **ne sont pas appliquées en production**. Leur application reste une opération de mise en production, qui demande un accord écrit séparé.

Elles restent dans ce dossier, et non dans `supabase/migrations/`, pour une raison précise. Les passer dans la chaîne canonique demande trois choses :

- un paquet `release-*` ;
- leur entrée dans le contrôle préalable ;
- une nouvelle passe des tests SQL et unitaires (`tests/production-plan.test.mjs`, `tests/production-bundle.test.mjs`).

Le propriétaire a demandé de ne lancer aucun nouveau chantier ni aucune campagne de tests à la clôture d'E4.1. Ce passage se fera donc en E5. Leur contrôle actuel reste `bash tools/db/test-proposed.sh` (vert le 09/12 : propositions et 165/165 tests canoniques).
