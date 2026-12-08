# D1 — Rapport final : optimisation intégrale et sobriété des ressources

Date : 08/12/2026. Exécutant : Claude Code (session cloud Linux), modèle claude-opus-5-5.
SHA de départ : `710ee76619c52287ed0afa9133c34b32484856b6`. Branche : `claude/titan-performance-v2-rpwaw6` (poussée, **non
fusionnée**, aucune PR ouverte : la session n'ouvre de PR que sur demande explicite). SHA final : celui de la branche après le
commit de ce rapport, reporté dans la ligne STATUT du document de suivi.

**Verdict : PARTIEL.** Les gaspillages sont mesurés de bout en bout et cinq correctifs sont codés et testés automatiquement.
Rien n'est fusionné, publié ni appliqué en production. Ni recette sur appareil (Android, iOS) ni recette e2e complète n'ont
été faites. Le premier plafond (egress, catalogue `sports`) a un correctif conçu mais non codé.

## 1. Statut par niveau

| Élément | Conçu | Codé | Sur la branche | Testé auto | Testé appareil/humain | Fusionné `main` | Publié | Prod (migration/drapeau) |
|---|---|---|---|---|---|---|---|---|
| Web : signature de réconciliation | oui | oui | be4a497 | oui | non | non | non | — |
| Web : retour d'onglet + file silencieuse | oui | oui | 59bfdb0 | oui (unitaire + e2e) | non | non | non | — |
| Mobile : enregistreur GPS (révision) | oui | oui | 5935683 | oui (Jest complet) | non | non | non | — |
| Mobile : indicateur LIVE via cache | oui | oui | 805df26 | oui | non | non | non | — |
| Mobile : `syncNow` itinéraires | oui | oui | 39d3fe9 | oui | non | non | non | — |
| SQL : doublons, index FK, purge pg_cron | oui | fichier proposé | e6dbc1d | base jetable | — | non | — | **non appliquée** |
| Catalogue `sports` : version (#6, addendum 2) | oui | oui (Web) + SQL | voir addendum 2 | oui (unitaire + e2e, base jetable) | non | non | non | **migration appliquée en production le 08/12/2026 (hors registre)** ; Web non publié : aucun effet avant publication |
| Consigne agents / robots headless (#1, #7) | oui | — | — | — | — | — | — | décision propriétaire |

## 2. Parcours : avant / après / delta / preuve / limites

| Parcours | Avant | Après | Delta | Preuve | Limites |
|---|---:|---:|---:|---|---|
| Web, requêtes par retour d'onglet (6 pages, médiane) | 6 | 1 | −83 % | `raw/web-request-budget.*.json`, `tests/e2e/tab-return-budget.e2e.mjs` | labo, Supabase simulé |
| Web, rapports de réconciliation par synchronisation sans changement | 1 | 0 (≤ 1/24 h) | −100 % | `tests/d1-request-budget.test.mjs` | — |
| Web, requêtes au chargement à froid | 11–23 | 11–23 | 0 | banc | non visé |
| Web, DCL | 155–296 ms | 153–181 ms | non attribué | banc | bruit de machine, voir WEB_MOBILE_REPORT |
| Mobile, GPS 2 h, volume relu | 543,67 Mo | 0,06 Mo | −99,99 % | `raw/gps-recorder-io.json` | Node, pas un téléphone |
| Mobile, GPS 4 h, volume relu | 2 171,45 Mo | 0,12 Mo | −99,99 % | idem | idem |
| Mobile, GPS 4 h, CPU (Node) | 19,9 s | 11,7 s | −41 % | idem | idem |
| Mobile, RPC LIVE pour 10 retours | 10 | 1 | −90 % | `liveFlagCache.test.ts` | — |
| Base, doublons d'index (hors `auth`) | 5 | 0 | −5 | `tools/perf/test-d1-housekeeping.sh` | base jetable, non appliqué |
| Egress estimé à 500 MAU central (brut) | 117 % du quota | 115 % | −2 pts ; −50 pts avec #6 (projection, addendum 2) | `raw/capacity-scenarios.csv` | compression API inconnue, hypothèses nommées |

## 3. Top 10 des gaspillages prouvés

1. 56 % des requêtes de production en 24 h viennent de sessions d'agents qui ouvrent le site localement sans simuler Supabase (2 003, réseau « Anthropic, PBC », 7 rafales le 07/12).
2. 0 navigateur réel sur 24 h. Le reste du trafic vient de Chrome headless : 1 198 requêtes depuis AWS Irlande, d'origine inconnue, et 298 de la sonde et de l'audit CI.
3. `sports` : 880 Ko relus à chaque démarrage à froid (95 % des octets), alors que le site embarque déjà un catalogue.
4. Chaque retour d'onglet relisait tout le compte (6 requêtes) et réannonçait l'historique à 8 écrans.
5. Le rapport de réconciliation était renvoyé à chaque synchronisation (798 appels à 25 ms).
6. L'enregistreur GPS relisait et re-parsait toute la trace toutes les 2 s (543 Mo pour 2 h).
7. L'enregistreur GPS réécrit aussi toute la trace toutes les 2 s (544 Mo pour 2 h). Non corrigé : backlog #8.
8. Le précache du service worker est rechargé entièrement à chaque version (220 fichiers, 5,42 Mo non compressés).
9. Mobile : une RPC LIVE à chaque retour dans l'app ; `syncNow` relisait les itinéraires sans raison.
10. 5 index en double, 15 clés étrangères sans index sur les effacements, historique pg_cron sans purge.

## 4. Capacité

Plan Supabase Free (quotas sourcés, FINOPS_CAPACITY §1).

**Premier plafond probable : l'egress** (5 Go/mois), atteint vers ~430 MAU (profil central) si l'API ne compresse pas. Les correctifs livrés n'y changent presque rien. Le backlog #6 tel que codé (addendum 2) le repousse vers ~770 MAU une fois sa migration appliquée (projection ; la première estimation de ~3 300 MAU supposait que `sports` ne serait plus jamais relu).

Si l'API compresse, le plafond suivant est la taille de base (500 Mo), vers ~900 MAU sur un an. Ce chiffre repose sur une hypothèse à remplacer par la croissance mesurée.

La tenue en pic n'a pas été mesurée, faute d'autorisation de test de charge.

## 5. Tests réellement passés dans la session

| Suite | Résultat |
|---|---|
| `pnpm test` (racine, 1 364 tests, dont `tests/d1-request-budget.test.mjs`) | 1 364/1 364 |
| `pnpm run typecheck` · `pnpm run audit` · `pnpm run release-check` · build public | exit 0 |
| Mobile `npx tsc --noEmit` · Jest complet | exit 0 · exit 0 |
| E2E ciblé : 14 fichiers, 411 tests (tab-return-budget, authenticated-session-resume, profile-sync, sync-state, history-reconcile, queue-503-retry, catalog-cache, smoke, csp-browser, first-session-confirmation, b2-journal-progres-compte, session-match, history-migration, auth-google) | 410/411. L'échec « public card actions: stale preflight session starts no mutation » passe 3/3 seul ; voir l'addendum en fin de fichier pour la relance de `smoke` |
| `tools/perf/test-d1-housekeeping.sh` | OK |
| E2E complet (150 fichiers) · émulateur Android · iOS · appareil physique | **non faits** |

## 6. Rollback

- Chaque correctif est un commit atomique, réversible par `git revert <sha>`. Côté Web, mettre `TITAN_SAME_ACCOUNT_RESYNC_MS` à 0 désactive la réutilisation sans revert.
- La migration n'est pas appliquée. Son retour arrière est écrit dans l'en-tête du fichier.
- Aucun drapeau, secret ou ressource n'a été modifié.

## 7. Déploiement progressif proposé (sur accord)

1. Ouvrir une PR depuis la branche ; la CI rejoue l'e2e complet, l'émulateur Android et les migrations.
2. Recette humaine Web : retour d'onglet, séance hors ligne puis retour en ligne, changement de compte.
3. Recette Android : sortie GPS ≥ 30 min, écran éteint, puis reprise. Recette iOS dès qu'un Mac est disponible.
4. Fusion, puis publication Web.
5. Mesure à J+7 : requêtes par retour (journaux edge), egress (page Usage).
6. Appliquer la migration proposée, puis la requête postflight.
7. Backlog #6 : appliquer `supabase/proposed/20261208150000_d1_sports_catalog_version.sql` (le code Web est prêt et sans effet tant qu'elle manque), puis vérifier dans les journaux que `sports` n'est plus lu qu'au premier passage, chaque semaine et après un changement.

## 8. Blocages et décisions

| Prio | Blocage / décision |
|---|---|
| P0 | Lire l'egress réel sur la page Usage. L'automatisation seule peut représenter de 30 % à 400 % du quota mensuel ; la compression de l'API est inconnue |
| P0 | Consigne aux sessions d'agents : ne jamais ouvrir le site local contre la production sans simuler Supabase (modèle : `tools/perf/web-request-budget.mjs`) |
| P1 | Identifier les 1 198 requêtes headless/jour depuis AWS Irlande |
| P1 | Accord pour la PR, la fusion, la recette appareil (Android ; iOS bloqué faute de Mac) |
| P2 | Accord pour appliquer `supabase/proposed/20261208090000_d1_index_housekeeping.sql` |
| P3 | Quotas Netlify à renseigner (site inaccessible depuis la session) |

Coûts engagés : 0 €.

## Addendum — relance de `smoke` (08/12/2026)

`tests/e2e/smoke.e2e.mjs` a été relancé seul, sur un `dist/` reconstruit depuis la branche, sans autre processus touchant `dist/` : **356/356, 0 échec, code de sortie 0**, y compris « public card actions: stale preflight session starts no mutation ». L'unique échec de l'e2e ciblé est donc instable, pas une régression. Une relance précédente, invalide parce que `dist/` a été reconstruit pendant l'exécution, a été arrêtée et n'est pas comptée.

## Addendum 2 — catalogue `sports` (backlog #6, 08/12/2026)

Demande du propriétaire après le premier rapport. Codé, testé automatiquement, **non fusionné, non publié, migration non appliquée**.

- **Constat mesuré (production, lecture seule) :** 277 lignes, 880 Ko de JSON. `extra_fields` (480 Ko) et `tracking_summary` (112 Ko) sont lus par le client : réduire les colonnes ne gagne presque rien. `updated_at` n'est pas fiable : aucun déclencheur, et la migration 20261028020000 a modifié des sports sans le toucher. La copie embarquée (`js/core/sports-catalog.js`) ne contient ni formules ni règles : elle ne peut pas remplacer la table.
- **SQL proposé (64375240) :** `supabase/proposed/20261208150000_d1_sports_catalog_version.sql`. Déclencheur d'instruction sur `public.sports` (INSERT, UPDATE, DELETE, TRUNCATE) qui fait avancer une version privée ; RPC `titan_catalog_version_v1` lisible par `anon` et `authenticated`. `tools/perf/test-d1-catalog-version.sh` sur base jetable : chaque type de changement fait bouger la version, y compris un UPDATE sans `updated_at` ; une lecture ne la bouge pas ; `anon` lit la version, pas la table privée ; deuxième passage sans effet.
- **Web (a2c457f4) :** au-delà des 10 minutes existantes, `loadServerData` lit la version (~30 octets) *avant* la table et garde la copie locale si la version est identique et si la dernière lecture complète a moins de 7 jours. Tout doute (pas de version, erreur, délai de 2,5 s, page admin, copie sans version) relit la table comme avant. Sans la migration, rien ne change ; la fonction absente est mémorisée un jour pour ne pas coûter une requête par page.
- **Tests :** `catalog-cache.e2e.mjs` 9/9 (7 nouveaux, dont 5 échouent sur l'ancien code ; les deux autres vérifient des relectures qui existaient déjà) ; `tests/d1-request-budget.test.mjs` 5/5 ; `pnpm test` 1 365/1 365 ; typecheck, audit, release-check OK. E2E ciblé de 14 fichiers relancé : les échecs relevés venaient d'un `dist/` reconstruit avant la dernière modification et d'une exécution concurrente des tests unitaires ; relancés seuls sur le `dist/` à jour : `authenticated-session-resume` 6/6, `catalog-cache` 9/9, le test instable de `smoke` 3/3.
- **Gain attendu (projection, pas mesure) :** par visite d'un appareil qui a déjà la copie, 880 Ko → ~30 octets. Les visiteurs sans copie (premier passage, agents, audits headless sur un profil vierge) lisent toujours la table une fois. Capacité centrale, API non compressée : ~430 → ~770 MAU avant le plafond d'egress (bas ~1 800, haut ~480 ; avec gzip ~3 900). La première projection (~3 300) supposait que `sports` ne serait plus jamais relu : corrigée dans FINOPS_CAPACITY.
- **Décision propriétaire :** relecture de sécurité tous les 7 jours (choix prudent). 30 jours porteraient le plafond central vers ~1 260 MAU ; à n'envisager qu'après avoir vu en production la version bouger à chaque changement du catalogue.
- **Mise à jour du 08/12/2026, après accord du propriétaire :** migration appliquée en production en une transaction, hors registre des migrations : une version au-dessus de `20261122090000` aurait placé la tête de production devant les 28 migrations V2 en attente. Le fichier est idempotent et sera repris dans le plan canonique V2. Vérifications préalables : aucun objet existant, aucun déclencheur sur `sports`, dernière modification du catalogue le 03/11/2026. Postflight : version `1.1796720670`, déclencheur `titan_sports_catalog_version` présent, `anon` et `authenticated` exécutent la RPC mais ne lisent ni la table privée ni la fonction de déclencheur ; 277 lignes inchangées. Les conseillers de sécurité signalent la RPC dans « fonction SECURITY DEFINER exécutable par anon/authenticated », comme `titan_feature_flags_v1` : c'est le modèle du dépôt pour une lecture publique. **L'économie reste nulle tant que le code Web n'est pas publié.**
