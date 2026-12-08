# D1 — Réseau, API, Realtime, Storage, Netlify

## API (PostgREST / RPC)

| Flux | Avant | Après | Preuve |
|---|---|---|---|
| Retour d'onglet, même compte (6 pages) | 6 requêtes | 1 (`titan_adventure_snapshot`, backlog #11) | `raw/web-request-budget.{before,after}.json`, `tests/e2e/tab-return-budget.e2e.mjs` |
| Rapport de réconciliation | à chaque synchronisation complète | une fois par contenu et par 24 h | `tests/d1-request-budget.test.mjs` |
| Chargement à froid (6 pages) | 11 à 23 requêtes | inchangé | banc |
| Catalogue `sports` | 880 Ko par démarrage à froid ou toutes les 10 min | avec la migration proposée : version (~30 octets) à chaque démarrage ; table relue au premier passage, après un changement, au plus tard chaque semaine (backlog #6) | journaux edge, table |
| Sessions d'agents (site local non simulé) → production | 2 003 requêtes en 24 h | inchangé (consigne, backlog #1) ; la suite e2e du dépôt n'y contribue pas | journaux edge, recette e2e |
| Mobile : indicateur LIVE au retour dans l'app | 1 RPC par retour | 1 RPC par 10 min (cache partagé) | `mobile/__tests__/liveFlagCache.test.ts` |
| Mobile : `syncNow` sans envoi d'itinéraire | 2 lectures | 0 | `mobile/__tests__/syncNowRoutes.test.ts` |

Compression des réponses API : INCONNUE (les journaux edge ne donnent pas d'octets ; le proxy de la session refuse l'accès
direct au projet). C'est l'inconnue qui fait varier l'egress d'un facteur ~13 (FINOPS_CAPACITY).

## Realtime

Aucun client du dépôt (Web, Android, iOS) n'ouvre de canal Realtime (`.channel(` / `postgres_changes` absents hors bundle
supabase-js). Quotas Realtime Free (200 connexions, 2 M messages) : non consommés.

## Storage

Bucket public `avatars` déjà limité à 2 Mo et aux images (V1.3.1) ; aucun client n'y téléverse plus. Images du site servies
par Netlify, pas par Supabase Storage. Aucune action.

## Netlify

- Le service worker précache **220 fichiers, 5,42 Mo non compressés**, avec `cache: 'reload'` : chaque client qui installe
  une nouvelle version retélécharge tout le précache, même les fichiers inchangés (backlog #13).
- Quotas et consommation Netlify : **INCONNUS** (site netlify.com inaccessible depuis la session ; le connecteur Netlify
  n'expose pas la facturation). À renseigner par le propriétaire.
- Trafic : 0 navigateur réel observé côté API sur 24 h ; 1 496 requêtes de Chrome headless sur titan-app.fr (sonde CI
  toutes les 6 h, audit quotidien, et 1 198 depuis AWS Irlande d'origine inconnue).

## CI

Dépôt public : minutes gratuites. La suite `pnpm run test:e2e` coupe les hôtes externes : elle ne lit pas la production.
