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

1. **E3-26** : traduire le récit live en EN et DE. Cela fait environ 753 phrases uniques et 6 600 mots, dans
   `js/core/live-voies.js` (VOIES 413, FIELD_MISSIONS 134, CURIOS 80, SIGNATURES 66, CALM 60). Passer par le mécanisme
   `LiveText` et les clés `live.voie.*` / `live.engine.*` de `mobile/src/i18n/messages/live.ts`. Ajouter un test qui
   échoue si une phrase du module n'a pas de clé EN/DE. La relecture humaine reste à faire ensuite.
2. **P2 et P3 Android réalisables** (lignes « EN COURS » avec l'action « Reprise Opus E4.1-bis ») : V162-06, V165-06,
   V165-11, V172-04, B2-05 / REPO-B2-04, B2-06, B2-19 / REPO-B2-11, B2-20 / REPO-B2-12 (format et taille d'un parcours
   importé, E2A-R-27), B2-22 / REPO-B2-17, D1-30 / REPO-D1-11, REPO-B1-18, REPO-B1-19, REPO-B1-20, REPO-B2-21,
   REPO-B2-27, REPO-B2-30, REPO-C3-20, E2A-DATA-04, E2A-R-20, E2A-R-21, E2A-R-26, E2A-R-29, E2A-R-30, E4-04, E4-05, E4-08, E4-09, V154-08, V155-07.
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

1 024 lignes : 76 CORRIGÉ ET RETESTÉ, 12 DÉJÀ RÉSOLU, 4 NON APPLICABLE, 479 BLOCAGE EXTERNE RÉEL et 453 EN COURS. Voir
`../RESIDUAL_SUMMARY.json`.
