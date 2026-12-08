# D1 — Seuils et plan d'alertes (60 / 80 / 90 %)

Rien n'est activé par cette mission (aucun drapeau, aucune ressource, aucune intégration créée). Ce plan donne, pour chaque
quota, la requête ou l'écran de lecture, les seuils et l'action attendue. Mesure hebdomadaire recommandée (lundi), en lecture
seule.

| Indicateur | Lecture | 60 % | 80 % | 90 % |
|---|---|---|---|---|
| Egress non mis en cache (5 Go/mois Free) | tableau de bord › Organization › Usage › Egress | vérifier la part de l'automatisation (requête A) et la compression | faire le backlog #6 (catalogue), couper les robots headless inutiles | passer en Pro **après accord** ou geler les sondes ; prévenir |
| Taille de base (500 Mo) | requête B | identifier les tables qui croissent | purges/rétention (règles `private.titan_retention_rules`) ; migration proposée D1 | plan supérieur **après accord** |
| MAU Auth (50 000) | Usage › Monthly Active Users | — | — | prévoir le plan |
| Requêtes headless/automatisées | requête A | revoir la sonde `probe-prod` | identifier l'émetteur AWS Irlande | bloquer à la source (pas en désactivant une sécurité) |
| Temps base cumulé d'une RPC | requête C | profiler la RPC | index/réécriture testés sur base jetable | — |
| `cron.job_run_details` | requête D | — | appliquer la purge proposée | — |
| Mise en pause du projet Free | courriel Supabase « inactivity » | — | — | réagir sous 7 jours |

Requêtes (lecture seule) :

```sql
-- A. Part de l'automatisation, journaux edge (24 h, ClickHouse via query_logs)
select multiIf(log_attributes['request.headers.referer'] like 'http://127.0.0.1%', 'local',
               log_attributes['request.headers.user_agent'] like '%HeadlessChrome%', 'headless', 'navigateur') as origine,
       count() as n
from logs where source = 'edge_logs' group by origine order by n desc;

-- B. Taille de base et plus grosses tables
select pg_size_pretty(pg_database_size(current_database())) as base,
       round(100.0 * pg_database_size(current_database()) / (500 * 1024 * 1024), 1) as pct_quota_free;
select relid::regclass, pg_size_pretty(pg_total_relation_size(relid)) from pg_stat_user_tables
order by pg_total_relation_size(relid) desc limit 10;

-- C. RPC les plus coûteuses (temps cumulé)
select left(query, 120), calls, round(total_exec_time) as total_ms, round(mean_exec_time::numeric, 1) as mean_ms
from extensions.pg_stat_statements order by total_exec_time desc limit 15;

-- D. Historique pg_cron
select count(*), min(start_time), pg_size_pretty(pg_total_relation_size('cron.job_run_details')) from cron.job_run_details;
```

Seuils client (tests automatiques, déjà dans le dépôt) : `tests/e2e/tab-return-budget.e2e.mjs` échoue si un retour d'onglet
refait la lecture du compte ; `mobile/__tests__/gpsRecorderIo.test.ts` borne la relecture GPS ; `mobile/__tests__/liveFlagCache.test.ts`
borne les RPC de l'indicateur LIVE.
