# Point de reprise E4.1 (Opus) — 09/12/2026

**Statut : PARTIEL.** La reprise se fait avec Opus. La dette ne passe pas à Fable : E4.2 ne fait que la contre-expertise.

## Où en est le candidat

- Branche locale `integration/e4-candidate`, remise dans `titan-e4-candidate.bundle`. SHA dans
  `FINAL_RELEASE_MANIFEST.json` (`candidate.sha`).
- Filiation : E1 `63cb8e4`, E2 `536d409` et `694453e`, C3 `4094de0` et E3 `76345cca` sont tous ancêtres du candidat.
- Commits E4.1 dans l'ordre : fusion C3 `190e9e0`, banc SQL en UTC `8bb0935`, DATA-03 `eab6889`, fusion E3 `fe5f28c`,
  test « mot de passe oublié » `a952804`, test de modération `20a9629`, focus des titres de période et test du suivi coach `e908221`, puis les livrables documentaires.

## Reprendre

```bash
git fetch titan-e4-candidate.bundle integration/e4-candidate:integration/e4-candidate
git checkout integration/e4-candidate
pnpm install --frozen-lockfile && (cd mobile && npm ci --ignore-scripts)
bash docs/v2/e-final/e4/VERIFY.sh          # contrôles rapides, codes retour attendus dans le fichier
```

## Ordre de travail (réalisable sans Théo)

1. **Faits le 09/12 (reprise)** : E3-26 (`3afad004`, `d114b6ec`), E4-10 (`2041834`), format GPX B2-20/22, REPO-B2-12/17,
   E2A-R-27/29 (`0e97d3f`), REPO-B1-20 (`b1651e6`), REPO-B1-19 partie QG (`14cd916`, Profil : décision du propriétaire),
   E2A-DATA-04 (`e5393d9`), E4-04 (`8bcd409`), parcours émulateur REPO-C3-09 (`4c4e005`, `397819b`, `bd48661` : 5/5 parcours verts en CI),
   V162-06 (`6dca6d77`), E4-11 centre des sources EN/DE (`a2e7ad8e`), V172-04 (`c66c94ad`), B2-06 / E2A-R-21 (`f0adf205`),
   E2A-R-30 (`785caaf7`), D1-30 partie client (`609b79d4`), REPO-B2-30 (`1f31838b`), E4-12 signalement coach du site
   (`3a00fa97`), E4-05 (`cf2a5af0`) ; relus et classés : V165-06, V165-11, REPO-B1-18, REPO-C3-20 (déjà résolus),
   B2-19 / E2A-R-26 (mesure appareil), D1-30 regroupement (migration).
2. **Restants réalisables** : B2-05 / REPO-B2-04 / E2A-R-20 (cap facultatif après la première séance, à porter depuis
   `js/app/onboarding.js:163` ; choix à faire : « Plus tard » par appareil comme le site ou par compte comme REPO-B2-04),
   REPO-B2-21 établi (SIM-12/15 : décision), REPO-B2-27 stable. Faits aussi : V155-07 (`9e54ec8a`,
   Jest sans --forceExit), V154-08 (mesuré sous charge).
3. **Registre E1** : 283 lignes « EN COURS » attribuées à E1, jamais rapprochées du code. Les traiter dans l'ordre de
   gravité : P0, puis P1, puis P2. Pour chacune : lire le code, corriger avec un test ou classer avec une preuve.
4. **Couverture** : auditer `e1|e2|e3/FILE_REVIEW.csv` contre `MANIFEST_FILES.csv` (même blob ou relecture), puis
   relire les zones critiques listées dans `AUDIT_COVERAGE.md` § « À lire en priorité ».
5. Après toute correction de code : rejouer **toutes** les suites de `FINAL_TEST_REPORT.md` sur le nouveau SHA, puis
   régénérer le manifeste (`tools/e4_manifest.py`) et le registre (`tools/e4_sources.py` puis
   `../tools/build_registry.py`).

## Limites d'environnement constatées

- Écriture GitHub refusée (lecture seule) : livraison par lot Git.
- Téléchargement des navigateurs Playwright refusé par le proxy : la suite navigateur tourne avec
  `PW_CHROMIUM=/usr/bin/google-chrome`, version 158, plus récente que la version épinglée.
- Pas de SDK Android, pas de KVM, pas de macOS : aucun AAB, aucun émulateur, aucun build iOS.

## Registre au moment du point

Au point de 13 h 45 : 1 028 lignes, dont 417 EN COURS.

Après la reprise E4.1-bis du 09/12 après-midi : 167 CORRIGÉ ET RETESTÉ, 122 DÉJÀ RÉSOLU, 5 NON APPLICABLE, 734 BLOCAGE EXTERNE RÉEL et **0 EN COURS**.

Pour les 417 lignes reprises, chaque ligne porte sa catégorie dans la colonne `evidence` :

| Catégorie | Lignes |
|---|---|
| [DÉFAUT CORRIGÉ] | 64 |
| [DÉJÀ RÉSOLU] | 81 |
| [VÉRIF. DOCUMENTAIRE] | 23 |
| [BLOCAGE PROPRIÉTAIRE] | 252 |

Voir `../RESIDUAL_SUMMARY.json`.
