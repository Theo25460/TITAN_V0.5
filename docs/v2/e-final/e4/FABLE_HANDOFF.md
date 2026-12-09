# Passation E4.1 → E4.2 (Fable, contre-expertise courte)

## Ce qui est à contrôler

- **Candidat** : branche `integration/e4-candidate` sur GitHub (PR #169, brouillon). Après la reprise E4.1-bis, le SHA du
  code est `4a782252c4a7acd2525605284a94ae43ad3948a2` et l'arbre `bc3d3f370c450587bf9d1004d00cfbcde401b747`, repris
  dans `FINAL_RELEASE_MANIFEST.json`. Les commits postérieurs ne touchent que `docs/`. Avant la reprise, le SHA était
  `e90822111c72ed41dca4b517b218df2bce671dec`, livré dans `titan-e4-candidate.bundle`. E4.2 n'est pas poursuivi séparément :
  les corrections de Fable seront intégrées en E5 (décision du propriétaire du 09/12, 18 h 08).
- **Filiation** : E1 `63cb8e4`, E2 `536d409` et `694453e` (arbre testé E2 `f5f9438`), C3 `4094de0`, E3 `76345cca` (lot
  du propriétaire, sha256 `887f44d9…8f69f09`). Vérification : `VERIFY.sh` étape `ancestry`.
- **Verdict Opus provisoire** : NO GO production, E4.1 PARTIEL (`FINAL_GO_NO_GO.md`).

## Preuves, et qui les a produites

| Preuve | Origine | Où |
|---|---|---|
| Suites racine, typage, build, audit, release-check, SQL (banc et propositions), Jest mobile, contrôles iOS | **Opus E4.1** sur ce SHA | `FINAL_TEST_REPORT.md`. Journaux bruts hors dépôt, non publiés (empreintes dans le rapport) |
| Suite navigateur complète | **Opus E4.1** | `FINAL_TEST_REPORT.md` |
| Gmail réel, AAB `2e01d77`, sondes E2, pré-contrôle iOS 36/39 | **héritées** (E1, E2, E3) | rapports `e1/`, `e2/`, `e3/` |
| Appareils, achats bac à sable, Outlook/iCloud, pilote | **non effectués** | `OWNER_CHECKLIST.md` |

## À regarder en priorité (fichier, lignes)

1. `mobile/src/screens/auth/ForgotScreen.tsx` (entier) : fusion E2 + E3. Le verrou passe par un ref, l'adresse est
   normalisée, et le renvoi utilise `receiptEmail`.
2. `mobile/src/data/logsCache.ts` 57–90 et `mobile/plugins/with-async-storage-size.js` : DATA-03. Le test est
   `mobile/__tests__/storageQuota.test.ts`.
3. `tools/db/test-migrations.sh` 21–24 : base jetable en UTC.
4. `supabase/proposed/tests/e3_content_moderation.sql` 22 et 87 : l'assertion est devenue réelle.
5. `mobile/__tests__/forgotPassword.test.tsx` 29–33 : l'attente a changé après la fusion. Vérifier que ce n'est pas un
   masquage : `src/data/auth.tsx:220` normalise l'adresse de la même façon.
6. `js/app/semaine.js` 432–465 : le focus du titre de mois et d'année est conservé (E4-06). Contrôler aussi
   `tests/e2e/month-report.e2e.mjs` (nouveau test) et `tests/e2e/coach-followup.e2e.mjs` 185–189 (E4-07, sans masquage).
7. `docs/v2/e-final/registry-sources/E4-decisions.csv` : 143 décisions. Échantillonner les classements « BLOCAGE
   EXTERNE RÉEL » des lignes E2 (appareil ou décision) contre le texte de l'obligation.

Index machine-lisible : `CRITICAL_DIFFS_INDEX.json` (fichiers critiques par segment) et `MANIFEST_FILES.csv` (blobs).

## Commandes rapides

`bash docs/v2/e-final/e4/VERIFY.sh` : code 0 attendu. Chaque étape affiche OK et son résultat attendu (≈ 15 min).
`python3 docs/v2/e-final/tools/build_registry.py --check` : « register up to date: 1025 rows ».

## Résidus, exclusions et limites

- Registre (après la reprise E4.1-bis du 09/12) : 1 028 lignes, **0 EN COURS**, 167 CORRIGÉ ET RETESTÉ, 122 DÉJÀ RÉSOLU,
  8 NON APPLICABLE, 731 BLOCAGE EXTERNE RÉEL (dont 252 décisions ou actions du propriétaire classées dans la reprise,
  `OWNER_CHECKLIST.md`). Rien de réalisable en autonomie n'est transmis à Fable.
- Couverture de lecture incomplète (`AUDIT_COVERAGE.md`). E3-26 corrigé le 09/12 (`d114b6ec`, à contrôler : `mobile/src/core/live.ts` fin du fichier, `mobile/__tests__/liveStoryI18n.test.ts`) ; E4-10 corrigé (`2041834`).
- La suite navigateur tourne avec Chromium 158 et non la version épinglée (téléchargement refusé). Pas d'AAB, d'IPA ni
  d'émulateur.

## Décisions réversibles prises par E4.1

Plafond AsyncStorage à 32 Mio (on revient en arrière en retirant le plugin). Copie récupérable du journal supprimée
quand le disque est plein. E-mail normalisé dans l'appel de l'écran mobile. Version du 9/12 gardée pour
`e2/FINAL_VERDICT.md`.

## Actions de Théo

Voir `OWNER_CHECKLIST.md`. Elles ne sont pas à refaire par E4.2.
