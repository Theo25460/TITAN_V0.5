# D1 — Matrice de non-régression

Légende : ✅ passé dans cette session (commande ci-dessous) ; ⏳ à faire hors session ; ❌ échec ; — non applicable.
Un test automatique ne vaut ni recette humaine ni autorisation de publication.

| Correctif | Garantie à préserver | Test automatique | Résultat | Recette humaine / appareil |
|---|---|---|---|---|
| Signature de réconciliation (be4a497) | un contenu changé ou un jour écoulé est renvoyé ; la charge utile garde `updatedAt` | `node --test tests/d1-request-budget.test.mjs` (échoue sur l'ancien code, passe sur le nouveau) | ✅ 4/4 | — |
| Retour d'onglet (59bfdb0) | même compte < 5 min : aucune relecture ; lecture > 5 min, échec, autre compte : lecture complète | `tests/e2e/tab-return-budget.e2e.mjs` (3 tests, échouent sur l'ancien code) | ✅ 3/3 | ⏳ navigateur réel connecté : basculer d'onglet, vérifier séances en attente envoyées |
| Retour d'onglet | séances en attente envoyées immédiatement | contrôle de source `tests/d1-request-budget.test.mjs` | ✅ | ⏳ séance créée hors ligne puis retour d'onglet en ligne |
| File d'envoi silencieuse | annonce `history-updated` dès qu'une séance du compte était en file | contrôle de source + e2e ciblés (reprise de session, file 503, réconciliation d'historique) | voir § Recette e2e ciblée | ⏳ |
| GPS, stockage tamponné (5935683) | trace identique ; écrivain externe relu ; écriture échouée → relecture ; clés supprimées non réécrites | `mobile/__tests__/gpsRecorderIo.test.ts`, `gpsNative.test.ts`, suites GPS existantes | ✅ Jest mobile complet `EXIT:0` | ⏳ sortie réelle Android ≥ 30 min écran éteint ; iOS bloqué (pas de Mac) |
| Indicateur LIVE via cache (805df26) | hors ligne : faux ; invalidation : relu | `mobile/__tests__/liveFlagCache.test.ts` | ✅ | ⏳ |
| `syncNow` itinéraires (39d3fe9) | invalidation dès que la file d'itinéraires a bougé | `mobile/__tests__/syncNowRoutes.test.ts` (échoue sur l'ancien code) | ✅ | ⏳ |
| Migration proposée (non appliquée) | idempotente, aucun doublon restant, aucune table/RLS/droit touché | `tools/perf/test-d1-housekeeping.sh` | ✅ | ⏳ application par le propriétaire + postflight |

## Suites globales

| Suite | Commande | Résultat |
|---|---|---|
| TypeScript mobile | `cd mobile && npx tsc --noEmit` | ✅ exit 0 |
| Jest mobile complet | `cd mobile && npx jest` | ✅ exit 0 (toutes les suites) |
| TypeScript racine | `pnpm run typecheck` | ✅ exit 0 |
| Tests Node racine | `pnpm test` | voir rapport final |
| Build public | `node tools/build-public.mjs` | ✅ 220 fichiers hors ligne |
| Recette e2e ciblée | 14 fichiers (liste dans le rapport final) | voir rapport final |
| Recette e2e complète (150 fichiers) | `pnpm run test:e2e` | ⏳ non terminée dans la session (~2 h 30 dans ce conteneur). La CI (`Qualite`) ne tourne que sur PR ou sur `main` : elle la rejouera quand une PR sera ouverte, sur décision du propriétaire |
| Android émulateur / iOS | — | ⏳ hors session |
