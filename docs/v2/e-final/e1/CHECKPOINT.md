# E1 — Point de reprise

Verdict rendu : **PARTIEL** (voir `FINAL_VERDICT.md`). Ce fichier dit exactement où reprendre.

## État

- Branche : `claude/ecstatic-albattani-3drq0m`. Rien n'est fusionné ni publié ; aucune demande de fusion n'existe.
- Commit final du code : `f28ba84` (les commits suivants ne contiennent que des documents).
- Candidat d'entrée : D1 `adf0112`, repris par le commit de fusion `6f89f71`.
- Production : aucun changement de configuration, de modèle, de migration ni de drapeau. Un compte de recette
  (« E1 Audit Test ») y a été créé pour les essais d'e-mail et y est toujours (E1-18).

## Reprendre, dans cet ordre

### 1. Lecture intégrale du code (E1-11)

- Lots : `REVIEW_LOTS.csv` (8 lots disjoints, 257 fichiers). Consigne du lecteur : `REVIEW_BRIEF.md`.
- Déjà lu par des lecteurs arrêtés par la limite d'usage, **constats non vérifiés** :
  - lot J2 : `js/state.js`, `js/training-store.js`, `js/titan-v100.js`, `js/ui.js` — notes `review-notes/J2-state-sync.notes.txt` ;
    reste `js/titan_features.js` ;
  - lot C2 : 15 fichiers de `js/core/` — notes `review-notes/C2-core.notes.md` ; le reste du lot n'est pas lu.
- Ordre conseillé : J2 (état et synchronisation : vérifier d'abord les constats candidats), S1 (serveur et
  configuration), C2 (fin), C1, J1, A1, A2, A3.
- Règle tirée de cette mission : **un lecteur à la fois**, qui écrit son résultat au fil de la lecture.
- Après chaque lot : ajouter ses lignes à `REVIEW_INPUT.csv`, ses constats au registre (`registry-sources/E1-rows.csv`
  et `E1-decisions.csv`), puis :

  ```bash
  python3 docs/v2/e-final/tools/build_coverage.py HEAD
  ```

  ```bash
  python3 docs/v2/e-final/tools/build_registry.py
  ```

### 2. Constats candidats à vérifier puis corriger (lignes E1-R-01 à E1-R-13 du registre)

Les plus sérieux d'après les notes des lecteurs, tous à confirmer par un test avant correction :

- `js/core/live-engine.js:596` : les événements périodiques d'une séance au temps ne se déclenchent jamais (lecteur : confirmé par un script).
- `js/core/month-report.js:17` : les séances refusées ou en erreur de synchronisation comptent dans les bilans.
- `js/core/questions.js:70` et `:143` : allure du vélo filtrée comme une faute de frappe ; charge comparée sur un journal trop jeune.
- `js/state.js:1100-1118, 1246-1260` : le cache `titan_data_cache_v2` garde trois listes du compte sans le nommer ; confirmé à la lecture par le responsable (E1-R-08), correctif décrit dans le registre.
- `js/ui.js:660-717` : rendus `innerHTML` à vérifier (échappement).

### 3. Registre

- 309 lignes du registre sont à la charge de E1 ; 258 n'ont pas été rapprochées du code : elles portent l'état
  « EN COURS » et la mention « Non rapproché ». Les traiter par gravité : `RESIDUAL_CLOSURE.csv`, colonnes
  `owner_mission = E1`, `reconciled_by` vide, `severity` P0 puis P1.
- Deux P1 serveur connus et non faits : inscrire la migration `supabase/proposed/20261208150000_d1_sports_catalog_version.sql`
  au plan canonique (`tools/db/v2-canonical.mjs`, puis `tests/v2-migration-map.test.mjs`) — D1-09, REPO-SUPA-01.

### 4. Autres points ouverts de E1

- E1-16 : lien de confirmation d'inscription à l'épreuve des scanners (page de confirmation au clic).
- E1-17 : erreur de page vue une fois après connexion, non reproduite.
- Même défaut de comptage que celui corrigé dans `publicCardActionsPage` possible dans `deleteAccountPage` et
  `profileExportPage` de `tests/e2e/smoke.e2e.mjs` (même principe « premier appel ») : aucun échec observé en boucle,
  à corriger au premier échec.

## Commandes de contrôle

```bash
pnpm test
```

```bash
pnpm run typecheck
```

```bash
pnpm run test:e2e
```

La suite navigateur demande le Chromium de Playwright 1.56.1 (`PLAYWRIGHT_BROWSERS_PATH` si le navigateur n'est pas à
l'emplacement par défaut). Elle réécrit des captures suivies dans `docs/v191` à `docs/v196` : les remettre en état après
la passe (`git checkout -- docs/v19*`).

Un fichier ou un test seul :

```bash
node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=1 --test-name-pattern="moments" tests/e2e/one-aventure-live.e2e.mjs
```

## Ce que E1 ne doit pas lancer

E2, E3, E4, une fusion, une publication, une migration réelle, un drapeau de production.
