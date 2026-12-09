# E4.1 — Verdict technique provisoire (Opus, 09/12/2026)

**Verdict : NO GO production. Pas de GO conditionnel pour pilote. E4.1 : PARTIEL.**

Le verdict porte sur un seul candidat intégré, la branche locale `integration/e4-candidate`. Elle est remise dans le lot
Git `titan-e4-candidate.bundle`, car l'écriture GitHub a été refusée à la session. Son SHA est donné dans
`FINAL_RELEASE_MANIFEST.json`. E4.2 (Fable) tranche ensuite sur les preuves de ce SHA exact.

## Ce qui est acquis

- **Un seul candidat.** Il contient E1 `63cb8e4`, E2 `536d409` et `694453e`, C3 `4094de0` et E3 `76345cca`. La filiation est
  vérifiée par `git merge-base --is-ancestor`. E3 a été reçu du propriétaire dans `titan-e3-ios.bundle` (sha256 `887f44d9…8f69f09`).
- **Fusions sans perte.** Les trois conflits sont résolus en gardant les deux comportements. Les fusions automatiques des
  fichiers partagés ont été relues (voir `CRITICAL_DIFFS_INDEX.json`).
- **Six défauts démontrés et corrigés**, chacun avec une preuve d'échec avant le correctif : DATA-03 (journal Android
  plafonné à 6 Mio), banc SQL hors UTC (E4-01, trouvé aussi par E3 en E3-09), assertion de modération toujours vraie
  (E4-02), tests « mot de passe oublié » incohérents après la fusion (E4-03), focus perdu sur le titre du mois ou de
  l'année (E4-06, défaut déjà présent dans E1), et test du suivi coach qui dépendait de la date du jour (E4-07).
- **Reprise du 09/12 après-midi** : vingt autres lignes corrigées avec un test rouge sans le correctif, dont trois défauts
  trouvés en E4.1 : centre des sources en français sur Android EN/DE (E4-11), « Signaler » un message coach toujours
  refusé sur le site (E4-12), brouillon illisible qui bloquait les saisies (E4-04). Les trois tests intermittents du
  navigateur (E4-05, E4-08, E4-09) sont réglés ou non reproduits ; la suite Jest se termine sans `--forceExit`.
- **Suites rejouées sur le candidat** : 1 411 tests racine, 1 768 tests mobiles, 163 tests SQL canoniques et les tests
  des migrations proposées. S'y ajoutent le typage Web et mobile, le build, l'audit, le contrôle de sortie, le contrôle
  des traductions, le pré-contrôle iOS de configuration et le contrôle du fichier AdMob iOS. Navigateur : **1 352 / 1 355**
  sur `e9082211`. Sur `9e54ec8a` (reprise) : racine **1 411 / 1 411**, mobile **1 802 / 1 802** (212 suites, sans
  `--forceExit`), navigateur complet **1 356 / 1 356**. CI de la PR #169 sur `bd48661` : parcours émulateur Android
  **5/5** verts, navigateur, tests, migrations, APK/AAB et iPhone non signé verts. Rien de cela ne remplace un téléphone réel.

## Pourquoi NO GO

1. **Portes bloquantes sans preuve** : récupération de compte prouvée sur Gmail seulement (Outlook et iCloud manquent,
   nouveaux modèles non appliqués). Aucun achat bac à sable Play ou Apple. Aucune recette S23 ni iPhone. Aucune
   pub de test vue sur appareil. Aucune relecture humaine EN/DE. Aucun pilote.
2. **Résidus du registre** : **plus aucune ligne « EN COURS »** (reprise E4.1-bis du 09/12 après-midi). Les 417 lignes ouvertes ont été traitées une à une :
   64 défauts réels corrigés avec un test, 81 points déjà résolus prouvés, 23 vérifications documentaires, 252 blocages qui
   demandent réellement le propriétaire (appareil, console, vrai serveur, décision de produit, Google Doc d'un autre onglet,
   migration à autoriser). Registre : 1 028 lignes — 167 CORRIGÉ ET RETESTÉ, 122 DÉJÀ RÉSOLU, 8 NON APPLICABLE,
   731 BLOCAGE EXTERNE RÉEL, 0 EN COURS. Décisions du propriétaire du 09/12 (18 h 08) : relecture intégrale du code
   restant abandonnée (E1-11, E3-13), défaut E1-25 accepté temporairement, les deux migrations E4 validées pour le
   candidat sans application en production. E4.1 terminé ; E4.2 n'est pas poursuivi séparément (corrections de Fable en E5).
3. **E3-26 corrigé (reprise du 09/12, `d114b6ec`)** : le récit live est en anglais et en allemand (802 phrases). La relecture
   humaine reste à faire. Les phrases composées par le moteur (récapitulatif, seuils) suivent la langue de l’app : E4-10 corrigé (`2041834`).
   Le dernier AAB vérifié est celui d'E2 (`2e01d77`, arbre `f5f9438`). Ce n'est pas ce candidat.

## Par plateforme

| Plateforme | Code et tests automatiques | Recette | Publication |
|---|---|---|---|
| Web | Suites vertes sur le candidat (navigateur : voir rapport) | Gmail seulement pour l'e-mail | Rien publié ; `main` = `0dae9af` |
| Android | Jest et typage verts ; AAB non reconstruit | Aucune (S23 manquant) | Non |
| iOS | Jest, pré-contrôle de configuration et fichier AdMob verts | Aucune (compte Apple, Mac et iPhone manquants) | Non |

Statuts distincts : « code et preuves techniques clos » **non** ; « prêt pour recette » **non** (build de recette à
produire) ; « prêt pour pilote autorisé », « prêt à publier » et « gel six mois accepté » **non**.

## Ce que doit faire la suite

- **Opus** : rien de technique réalisable en autonomie ne reste ouvert. Deux migrations sont prêtes et testées, non
  appliquées : `supabase/proposed/20261209140000_e4_daily_activity_batch.sql` et `20261209180000_e4_cordee_suite_respond.sql`.
- **Théo** : suivre `OWNER_CHECKLIST.md`.
- **E4.2** : contre-expertise sur le SHA du manifeste avec `FABLE_HANDOFF.md`.
