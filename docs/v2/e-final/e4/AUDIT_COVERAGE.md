# Couverture de lecture — E4.1

**La couverture cumulée prouvée n'est pas de 100 %.** E1 a lu intégralement 19 fichiers source sur 1 026 (son
`FINAL_VERDICT`). D'après son manifeste, E2 en a lu 58 intégralement et 28 en partie. E3 décrit sa couverture dans
`e3/COVERAGE.json` et `e3/FILE_REVIEW.csv`. E4.1 n'a pas complété la lecture du code éligible restant. Un test vert ne
compte jamais comme une lecture.

## Manifeste du candidat

`MANIFEST_FILES.csv` donne, pour chaque fichier suivi du SHA du manifeste, son chemin, son blob, sa taille, son nombre
de lignes et s'il est binaire (4 230 fichiers). Il est produit par `tools/e4_manifest.py`, qui ne lit que l'objet Git.

## Lu intégralement dans cette session (`LU_DANS_CETTE_SESSION`)

| Fichier ou diff | Raison |
|---|---|
| `functions/apple-jws.mjs`, `functions/apple-billing.mjs`, `functions/admob-ssv.mjs` | paiements et récompenses, nouveaux en E3 |
| `supabase/proposed/20261208220000_e3_content_moderation.sql`, lignes 160–262 | RPC de modération et droits |
| `supabase/proposed/tests/e3_content_moderation.sql`, lignes 1–30 et 55–90 | défaut E4-02 |
| `sql/tests/300_adventure_quests.sql`, lignes 70–115 | défaut E4-01 |
| `tools/db/test-migrations.sh`, lignes 1–40 | défaut E4-01 |
| `mobile/src/data/logsCache.ts` (entier), `mobile/src/data/hooks.ts` 95–130, `mobile/src/lib/storage.ts` 1–40, `mobile/src/data/drafts.ts` 26–60 | DATA-03, E4-04 |
| `mobile/src/screens/auth/ForgotScreen.tsx` (deux versions et fusion), `mobile/__tests__/forgotPassword.test.tsx` 15–40 | conflit E2/E3 |
| Diffs E2 complets de `functions/play-billing.mjs`, `mobile/src/ads/interstitial.ts`, `drafts.ts`, `logsCache.ts`, `js/core/history-migration.js`, `mobile/src/lib/exportFile.ts` | modifications partagées |
| Diffs de fusion de `mobile/app.config.ts`, `mobile/src/core/session.ts`, `mobile/src/screens/session/SessionDetailScreen.tsx` | fusions automatiques |
| `js/app/semaine.js` 432–530, `tests/e2e/month-report.e2e.mjs` 53–110, `tests/e2e/coach-followup.e2e.mjs` 178–195, `js/app/coaching.js` 585–606 | E4-06, E4-07 |
| `tests/e2e/moment-context-focus.e2e.mjs` 132–142 | E4-05 (cause non établie) |
| `node_modules/@react-native-async-storage/async-storage/android/config.gradle` | origine du plafond de 6 Mio |

## Seulement repéré par une recherche (non compté comme lu)

Les attributs de sécurité (`security definer`, `search_path`, `grant`/`revoke`) de
`20261208210000_e3_app_store_billing.sql` et `20261208230000_e3_ad_reward.sql`. Leur logique n'est couverte que par les
tests SQL rejoués (`test-proposed.sh`). La relecture ligne à ligne reste à faire.

## Héritage

Aucun fichier n'est déclaré `HÉRITÉ_VÉRIFIÉ` par E4.1. Les registres de lecture d'E1, E2 et E3 sont conservés tels quels.
Leur audit ligne à ligne (hash du blob contre le manifeste) est la première tâche de la reprise (`CHECKPOINT.md`).

## À lire en priorité par la reprise

Toutes les zones critiques modifiées depuis D1 qui ne figurent pas dans la table ci-dessus, d'après
`CRITICAL_DIFFS_INDEX.json` (segments E1, E3 et E4.1) : `functions/apple-api.mjs`, `apple-notifications.mjs`,
`apple-reconcile.mjs`, `mobile/src/ads/*` (iOS), `mobile/src/data/auth.tsx`, `mobile/src/data/BillingRecovery.tsx`, et
la migration de facturation Apple en entier.
