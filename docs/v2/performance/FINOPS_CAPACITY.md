# D1 — FinOps et capacité (08/12/2026)

Modèle reproductible : `node tools/perf/capacity-model.mjs --out docs/v2/performance/raw/capacity-scenarios.csv`
(108 lignes : avant / après / projection, compression brute / estimée, 6 tailles × 3 profils). Ce document en extrait
le profil central. **Aucun test de charge n'a été lancé sur la production** ; la tenue en pic de la base Free n'est pas
mesurée (INCONNU).

## 1. Quotas vérifiés (plan Free de l'organisation, lu le 08/12/2026)

| Poste | Quota Free | Source |
|---|---|---|
| Egress non mis en cache / mis en cache | 5 Go / 5 Go par mois | docs Supabase « Manage Egress usage » |
| Taille de base | 500 Mo par projet | docs Supabase « About billing » |
| Utilisateurs actifs (Auth) | 50 000 MAU | idem |
| Stockage de fichiers | 1 Go | idem |
| Edge Functions | 500 000 invocations/mois | idem |
| Realtime | 2 M messages/mois, 200 connexions en pointe | idem |
| Dépassement (Free) | notification + délai de grâce (Fair Use Policy), pas de facturation | idem |
| Mise en pause | projet Free peu actif sur 7 jours | docs « Project Pausing » |
| Compute / connexions du plan Free | **à renseigner** (non vérifié) | — |
| Netlify (crédits, bande passante, fonctions) | **à renseigner** : site Netlify inaccessible depuis la session | — |

## 2. Formules

- `DAU = MAU × ratio` (bas 0,10 ; central 0,20 ; haut 0,35).
- Requêtes/DAU/jour = `sessions × (chargement_froid + (pages − 1) × chargement_suivant + retours × par_retour)`,
  chargements et retours **mesurés** par le banc Web (médianes : froid 23 max, suivant 13,3 hors catalogue, retour 6 → 1).
  Profils : bas 1 session/3 pages/2 retours ; central 2/5/3 ; haut 3/8/5 (hypothèses).
- Egress/DAU/jour = `sessions × catalogue + sessions × pages × 15 Ko + sessions × retours × (6 Ko avant | 0,5 Ko après)`.
  Catalogue **mesuré** : 929,9 Ko de JSON (dont `sports` 880 Ko) ; compression de l'API **INCONNUE** → deux colonnes : brut
  et estimation gzip (÷13,6, mesuré sur le catalogue embarqué).
- Débit de pointe = `DAU × requêtes × 15 % / 3 600 s` (heure la plus chargée = 15 % du jour, hypothèse), puis ×3 et ×10.
- Croissance de base = `DAU × 7 Ko × 365` (hypothèse : une séance, ~3 événements d'analyse, un rapport de réconciliation,
  audit ; majorante car les rapports sont purgés à 90 jours).

## 3. Scénarios (profil central ; % du quota Free)

| MAU | DAU | Req./mois avant → après | Pointe ×10 (req/s) | Egress brut avant → après → projection #6 (version) | Egress gzip estimé après → #6 | Base à 1 an |
|---:|---:|---:|---:|---:|---:|---:|
| 50 | 10 | 56 600 → 47 600 | 0,8 → 0,7 | 12 % → 12 % → 6 % | 2 % → 1 % | 12 % |
| 500 | 100 | 566 000 → 476 000 | 7,9 → 6,6 | 117 % → 115 % → 65 % | 17 % → 13 % | 57 % |
| 2 000 | 400 | 2,26 M → 1,90 M | 31 → 26 | 468 % → 461 % → 259 % | 66 % → 52 % | 207 % |
| 5 000 | 1 000 | 5,66 M → 4,76 M | 79 → 66 | 1 171 % → 1 152 % → 648 % | 166 % → 129 % | 506 % |
| 10 000 | 2 000 | 11,3 M → 9,5 M | 157 → 132 | 2 341 % → 2 303 % → 1 296 % | 332 % → 258 % | 1 005 % |
| 50 000 | 10 000 | 56,6 M → 47,6 M | 786 → 661 | 11 706 % → 11 517 % → 6 482 % | 1 658 % → 1 288 % | 4 997 % |

Profils bas et haut : voir le CSV (à 500 MAU, egress brut après 28 % en bas, 316 % en haut).

## 4. Lecture

- **Premier plafond probable : l'egress**, porté à 95 % par la table `sports`. Si l'API ne compresse pas, le quota Free
  de 5 Go est atteint vers **~430 MAU** (profil central) avant comme après les correctifs livrés (ils réduisent les
  requêtes, pas le catalogue) ; avec le backlog #6 tel que codé (version du catalogue, relecture complète au plus une fois
  par semaine et après chaque changement ; projection, migration non appliquée), vers **~770 MAU** (bas ~1 800, haut ~480).
  Si l'API compresse comme gzip, vers ~3 900 MAU. Un plafond de 30 jours au lieu de 7 donnerait ~1 260 MAU (brut).
  *Correction du 08/12/2026 :* la première projection (~3 300 MAU) supposait que `sports` ne serait plus jamais relu ; le
  correctif retenu le relit sur un premier appareil, chaque semaine et après chaque changement (2/mois supposés).
- **Aujourd'hui**, sans utilisateur réel, l'automatisation a lu ~770 fois `sports` en 24 h (agents locaux ~500, headless
  ~270) : à ce rythme, de 1,5 Go (gzip) à ~20 Go (brut) par mois. La consigne du backlog #1 en supprime ~65 %.
- Autre plafond : la **taille de base** (500 Mo), vers ~900 MAU centraux sur un an avec l'hypothèse de 7 Ko/DAU/j — c'est donc le
  premier plafond si l'API compresse —
  hypothèse à remplacer par la croissance réelle mesurée chaque mois (requête d'alerte dans ALERTS.md).
- Les MAU Auth (50 000) ne sont pas un plafond avant les autres. Realtime n'est pas utilisé par les clients.
- Débit : 26 req/s en pointe ×10 à 2 000 MAU, 132 req/s à 10 000 MAU. La tenue de l'instance Free à ces débits est
  **INCONNUE** (pas de test de charge autorisé sur la production ; à mesurer sur une réplique ou un projet de test payant
  après accord).

## 5. Coûts engagés par la mission

0 € : aucune ressource créée, aucun changement de plan, aucune requête hors lecture bornée. CI : dépôt public, runners
standard gratuits.
