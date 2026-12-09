# Performances et coûts — état E4.1

**Non remesuré sur le SHA final.** Les mesures D1 (`docs/v2/performance/FINAL.md`, `FINOPS_CAPACITY.md`) portent sur
`adf0112` et restent la dernière référence. Une mesure par agent sans appareil ne remplace pas les budgets B3 sur S23
et iPhone.

## Ce qu'E4.1 a contrôlé

| Contrôle | Résultat |
|---|---|
| Budget de requêtes du retour d'onglet (`tests/e2e/tab-return-budget.e2e.mjs`, D1) | dans la suite navigateur, voir `FINAL_TEST_REPORT.md` |
| `tests/d1-request-budget.test.mjs` | vert (`pnpm test`) |
| Version du catalogue des sports (`catalog-cache.e2e.mjs`) | dans la suite navigateur |
| Effet de DATA-03 (E4.1) | un plafond de 32 Mio s'ajoute sans coût réseau. La base locale peut occuper jusqu'à 32 Mio sur le téléphone. L'écriture ne réécrit que les blocs modifiés (V1.6.6, inchangé) |

## Ce qui reste à mesurer (appareil ou console)

Démarrage froid ≤ 4 s et chaud ≤ 2 s sur S23 (10 répétitions, médiane et p95). Mémoire, frame pacing et batterie
pendant une sortie GPS de 2 h. Journal de 10 000 séances sur téléphone. Quotas réels Supabase et Netlify du mois.
Coût par utilisateur actif. Lignes du registre : B3-10, REPO-B3-49, REPO-B3-50, REPO-D1-32, D1-23.

## Coûts engagés par E4.1

0 € : aucune ressource créée, aucune requête vers la production, aucun service payant.
