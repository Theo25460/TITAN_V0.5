# D1 — Baseline de performance et de sobriété (08/12/2026)

SHA de départ : `710ee76619c52287ed0afa9133c34b32484856b6` (C2 final, vérifié sur GitHub). Branche de travail :
`claude/titan-performance-v2-rpwaw6` (le nom `perf/v2-resource-efficiency` demandé par le prompt n'est pas autorisé dans cette
session : seule cette branche peut être poussée). Aucune PR ouverte, aucune fusion, aucun déploiement, aucune migration appliquée.

Toutes les données brutes sont dans `raw/` (JSON lisibles par machine) ; chaque chiffre ci-dessous renvoie à son fichier.
« INCONNU » signifie que la mesure n'a pas pu être faite ; rien n'est extrapolé sans être nommé comme hypothèse.

## 1. Sources, période, biais

| Source | Période / conditions | Fichier | Biais connus |
|---|---|---|---|
| Journaux edge Supabase (ClickHouse, lecture seule, agrégats) | 24 h avant ~07:50 UTC le 08/12/2026 | `raw/production-readings.json` | pas d'octets de réponse dans les journaux ; 24 h seulement (plan Free : pas plus) |
| `pg_stat_statements` (lecture seule) | cumul depuis le 26/11/2025 (~377 j), suivi `top` | idem | cumul : mélange anciennes versions du client et tests ; pas de fenêtre récente |
| Catalogue système (tailles, index, clés étrangères, pg_cron) | instantané 08/12/2026 | idem | — |
| Banc Web `tools/perf/web-request-budget.mjs` | Chromium local 390×844, boucle locale sans latence, 10 répétitions, 6 pages, 3 retours d'onglet | `raw/web-request-budget.before.json` / `.after.json` | chiffres de labo : comparent deux commits, ce ne sont pas des données terrain ; Supabase simulé localement (rien n'atteint la production) |
| Banc GPS `mobile/__tests__/gpsRecorderIo.test.ts` | Jest (Node), magasin clé-valeur compteur, sorties de 2 h et 4 h à 1 point/2 s | `raw/gps-recorder-io.json` | CPU = Node sur le conteneur, pas un téléphone ; AsyncStorage réel non mesuré |
| Historique GitHub Actions (API REST) | 08/11 → 08/12/2026, 426 exécutions, 219 jobs détaillés | — (résumé §5) | dépôt public : minutes non facturées |
| Quotas Supabase Free | documentation officielle lue le 08/12/2026 | `raw/production-readings.json` › `quotas_free_plan` | connexions/compute Free non vérifiées → INCONNU |
| Quotas Netlify | — | — | **INCONNU** : netlify.com inaccessible depuis la session (politique réseau) ; à renseigner depuis la page de facturation Netlify |

## 2. Production : qui consomme réellement

Plan Supabase : **Free** (organisation), région eu-west-1, Postgres 17.6. Base : 36 Mo sur 500 Mo.

Requêtes edge sur 24 h : **3 576**, dont **aucune issue d'un navigateur réel** :

| Origine (Referer / User-Agent) | Requêtes | Part | Latence origine moyenne |
|---|---:|---:|---:|
| Sessions d'agents (réseau « Anthropic, PBC ») ouvrant le site sur `http://127.0.0.1:<port>` sans simuler Supabase : 7 rafales le 07/12 entre 09:52 et 16:58 UTC (330 à 647 requêtes en ~5 min) | 2 003 | 56 % | 111 ms |
| titan-app.fr en Chrome headless — AWS Irlande (4 IP, origine exacte INCONNUE : agents/robots) | 1 198 | 33 % | 153 ms |
| titan-app.fr en Chrome headless — Microsoft/GitHub (sonde `probe-prod` toutes les 6 h, `audit-live` quotidien) | 298 | 8 % | 153 ms |
| Scripts serveur sans Referer | 72 | 2 % | 632 ms |
| Autres | 5 | <1 % | — |

Chemins dominants de ces rafales : `achievements_config` 502, `sports` 501, `global_config` 500,
`titan_feature_flags_v1` 498 — ~500 chargements de page anonymes lisant le catalogue en production. L'outil exact qui les a
lancés est **INCONNU** ; ce n'est pas la suite e2e du dépôt : ses 149 fichiers coupent déjà tout hôte non local (vérifié :
un garde posé dans le préchargement e2e n'a répondu à aucun appel Supabase sur les 9 premiers fichiers, 77 tests, `raw/e2e-guard-probe.tsv`).
`sports` pèse **880 Ko** de JSON par lecture (277 lignes) — 95 % des octets d'un démarrage à froid.

Conséquence FinOps : ~770 lectures de `sports` sur ces 24 h (agents locaux + headless) ≈ **678 Mo/jour non compressés**
(~20 Go/mois, 4× le quota Free de 5 Go d'egress non mis en cache) ou ≈ 50 Mo/jour si l'API compresse comme `gzip -9`
(≈1,5 Go/mois, 30 % du quota). Le taux de compression réellement appliqué par la passerelle est **INCONNU** : le
propriétaire doit lire la page Usage du tableau de bord (décision D-1 du rapport final).

## 3. Base de données (pg_stat_statements, cumul)

| Requête (rôles API) | Appels | Temps total | Moyenne |
|---|---:|---:|---:|
| Préambule `set_config` de PostgREST (chaque requête) | 786 606 075 | 26 866 s | 0,03 ms |
| `pg_timezone_names` (métadonnées PostgREST/tableau de bord) | 491 | 312 s | 635 ms |
| `sports` select * | 2 925 | 72 s | 24,6 ms |
| PostgREST, cache de schéma (2 requêtes) | 979 | 61 s | 63 ms |
| `titan_adventure_snapshot()` | 1 005 | 39 s | 38,9 ms |
| `titan_submit_cache_reconciliation` | 798 | 20 s | 25,0 ms |
| `titan_feature_flags_v1()` | 2 870 | 13,8 s | 4,8 ms |
| `titan_social_overview()` | 155 | 13,5 s | 87,1 ms |

Taux de cache 100 % sur toutes les requêtes API listées : la base n'est pas un goulot aujourd'hui. Les 786 M appels du
préambule (~24/s en moyenne sur un an) sont du bruit de plateforme non attribuable avec les outils en lecture seule
(INCONNU : Realtime n'est utilisé par aucun client du dépôt).

Hygiène : 5 index ordinaires en double (hors `auth`), 23 clés étrangères sans index dans `private` (dont 15 sur les
chemins d'effacement d'un compte ou d'une séance), `cron.job_run_details` sans purge (7 732 lignes, 2,5 Mo, ~110/jour).

## 4. Client Web (banc, commit de départ, médianes sur 10 répétitions)

| Page | Requêtes Supabase au chargement à froid | Par retour d'onglet | DOMContentLoaded |
|---|---:|---:|---:|
| aujourdhui | 19 | 6 | 178 ms |
| journal | 12 | 6 | 219 ms |
| stats | 14 | 6 | 296 ms |
| training | 11 | 6 | 182 ms |
| profile | 19 | 6 | 155 ms |
| social | 23 | 6 | 157 ms |

Les 6 requêtes d'un retour d'onglet (même compte, rien de nouveau) : `profiles`, `titan_atelier`,
`titan_submit_cache_reconciliation`, `training_logs`, `titan_get_progression_snapshot`, `titan_adventure_snapshot`.
Cause : supabase-js émet `SIGNED_IN` à chaque retour visible ; l'écouteur relance une lecture complète du compte, la file
d'envoi annonce `titan:history-updated` même vide, ce qui relance les lecteurs de chaque écran.

## 5. Client mobile (Android / iOS, code partagé)

| Mesure | Avant | Fichier |
|---|---|---|
| Sortie GPS de 2 h : volume relu sur l'appareil | 3 601 lectures, **543,7 Mo** relus et re-parsés | `raw/gps-recorder-io.json` |
| Sortie GPS de 4 h : volume relu | 7 201 lectures, **2 171 Mo** | idem |
| CPU (Node, pas un téléphone) | 5,5 s (2 h) / 19,9 s (4 h) | idem |
| Indicateur LIVE au retour dans l'app | 1 RPC `titan_feature_flags_v1` par retour | `mobile/__tests__/liveFlagCache.test.ts` |
| `syncNow` | relit les listes d'itinéraires à chaque synchronisation, même sans envoi | `mobile/__tests__/syncNowRoutes.test.ts` |

Non mesuré sur appareil réel (pas d'appareil dans la session) : démarrage à froid, mémoire, batterie, jank → INCONNU.

## 6. CI (GitHub Actions, 30 jours)

426 exécutions (295 sur PR, 87 planifiées). Jobs les plus longs : Playwright 28 × 20,0 min (560 min), émulateur Android
26 × 17,0 min, APK/AAB 31 × 11,8 min. Dépôt public : runners standard gratuits → coût monétaire 0 €. La suite e2e ne lit pas la production (hôtes externes coupés). Le job Qualité tourne aussi sur les PR qui ne touchent que la documentation.
