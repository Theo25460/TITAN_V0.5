# E5 — Clôture : retours Fable, écarts ouverts, preuves réutilisées

## Filiation

| Élément | Valeur |
|---|---|
| Point de départ | `integration/e4-candidate` = PR #169 (brouillon, ouverte, non fusionnée), tête `0b2c468` « E4.1 clos » |
| Branche Fable | `claude/practical-goodall-9hi5ns` @ `27e39feb01e0a6c68b40e1db072c2a25b354af42` (SHA attendu, vérifié par `git ls-remote`) |
| Candidat E5 | `integration/e5-release-candidate` (PR brouillon [#170](https://github.com/Theo25460/TITAN_V0.5/pull/170), ne pas fusionner), créé à partir de `0b2c468`. Les branches d'origine ne sont pas modifiées ; le clone local Codex d'E4.1 n'est pas touché (travail dans un clone séparé) |
| Intégration Fable | Fusion `fee6ca5` de `27e39fe`. Un seul conflit, dans `package.json` (liste de `pnpm test`), résolu par l'union : les tests E4.1 `auth-next-url`, `sw-precache` et `user-text-escaped`, plus le test Fable `redirects-unpublished` |

Les quatre commits de correction demandés sont présents dans le candidat : `7a936ab`, `3c035dd`, `8e7c0bc` et `6c36270`.

## Retours Fable (RO-E42-xx)

| ID | Sujet | État E5 | Preuve |
|---|---|---|---|
| RO-E42-01 | Réabonnement Apple depuis un autre compte | **Intégré** (`7a936ab`) | `tests/apple-billing.test.mjs` dans `pnpm test` ; `supabase/proposed/tests/e3_app_store_billing.sql` repassé sur base jetable (`test-proposed.sh` : OK, 165/165 tests canoniques ensuite) |
| RO-E42-02 | Erreur 404 passagère d'Apple qui retirait l'accès | **Intégré** (`7a936ab`) | Mêmes preuves |
| RO-E42-03 | Manifeste et rapports en retard sur la tête de branche | **Fermé** | Manifeste, index des diffs et rapport de tests produits sur le SHA final E5 (`RELEASE_ARTIFACTS.json`, `FINAL_TEST_REPORT.md`). La phrase « docs uniquement » n'est plus employée. Identifiants des exécutions CI cités |
| RO-E42-04 | Blocages externes en réalité levables par la CI | **Fermé, avec tri** | Voir ci-dessous |
| RO-E42-05 | Empreinte du manifeste | **Fermé** | Outil Fable (LF) utilisé pour régénérer le manifeste sur le SHA final |
| RO-E42-06 | Test orphelin | **Intégré** (`3c035dd`) | `redirects-unpublished` est lancé par `pnpm test` |
| RO-E42-07 | REPO-TODO-14 paraissait déjà résolu | **Confirmé** | Registre « DÉJÀ RÉSOLU SUR LE CANDIDAT » (SECURITY INVOKER depuis `20260604150942`) |
| RO-E42-08 | Semaine type perdue après un conflit | **Intégré** (`8e7c0bc`) | `weekDecisionConflict.test.ts` (Jest mobile vert) |
| RO-E42-09 | Santé Connect encore dit « Connecté » | **Intégré** (`6c36270`) | `sourceCenter.test.tsx` et `stepsAccount.test.tsx` (verts) |

### RO-E42-04 : tri des 76 lignes « ni téléphone, ni KVM, ni SDK » / « ni Mac »

Les 76 lignes se répartissent ainsi : 3 P0, 28 P1, 34 P2, 11 P3 ; 53 Android, 17 iOS, 6 toutes plateformes.

- **Levables par la CI du candidat** : parcours émulateur Android Maestro vert (C3-07), suite e2e Web complète et Android sur le candidat (C2-15, REPO-C2-16), build Android de recette produit (B3-07 et REPO-B3-65 pour la partie « produit »).
  - Elles se ferment par les exécutions CI de la PR E5 (`FINAL_TEST_REPORT.md` § CI).
  - L'installation sur S23 et la recette restent au propriétaire.
- **Réellement physiques**, elles restent en blocage externe :
  - S23 ou téléphone modeste ;
  - TalkBack ou VoiceOver réels, police à 200 % ou AX5 ;
  - GPS réel (écran verrouillé, appel, mode avion) ;
  - temps de démarrage, mémoire et batterie mesurés sur appareil ;
  - droits sur appareil, signature.

  Un émulateur ou un simulateur ne prouve pas ces points. Ils sont regroupés sans doublon dans `OWNER_UPLOAD_CHECKLIST.md` § 1.

## Défauts trouvés et corrigés par E5 (au-delà des demandes E5)

| Sévérité | Défaut | Correction |
|---|---|---|
| **P1 (CI)** | Sur le SHA final d'E4 (`0b2c468`), la CI « Qualité » échouait au typage racine : `js/core/month-report.js` lisait `syncStatus`, absent du type `JournalLog`. `pnpm test`, build, audit et release-check **n'avaient donc jamais tourné en CI** sur ce SHA. Les rapports E4 annonçaient tout vert d'après une exécution locale | `8161d03` : typage corrigé ; suites rejouées (`FINAL_TEST_REPORT.md`) |
| P1 (CI) | Le même run avait « Parcours navigateur (Playwright) » en échec. Le journal n'est pas lisible sans compte GitHub | Campagne locale fichier par fichier, puis CI E5 (`FINAL_TEST_REPORT.md`) |
| P2 | `ios:ads:check` et 3 outils `tools/` ne s'exécutaient jamais sous Windows (faux PASS en sortie 0) | `9bcd250` (`pathToFileURL`) |
| P2 | Texte de la politique modifié sans nouvelle version | Version 16 du 9 décembre 2026, historique complété (`8161d03`) |
| P2 | Après l'ajout des pas iPhone, risque de renvois Santé Connect sur iPhone (QG, Pas, Sources) | Masqués sur iPhone, tests par plateforme (`f53a0a4`) |

## Contrôles ciblés des zones à risque (diff seulement)

| Zone | Contrôle |
|---|---|
| Paiements Apple (diff Fable) | Tests Node et SQL ci-dessus. `APPLE_BILLING_ENABLED` reste fermé par défaut |
| Paiements Play et Web, Storage, Realtime, RLS, RPC | Aucun fichier modifié depuis `0b2c468`, hors fusion Fable (Apple et planning mobile). Les preuves E4.1 et Fable restent valables ; sentinelles et bancs SQL rejoués (`test-migrations.sh` et `test-proposed.sh` verts) |
| Isolation des comptes | Le compteur de pas iPhone est stocké par compte, effacé à la suppression, sans import antérieur à l'activation ; testé |
| Permissions | Une seule nouvelle permission : « Mouvements et forme », demandée volontairement (`IOS_STEPS_PERMISSIONS.md`) |
| Publicité | Identifiants iOS réels ; règles E3 inchangées (210 s, jamais pendant une séance, jamais pour un compte sans publicité, SSV) |
| SEO | Aucun gabarit public, URL, titre ni méta modifié hors politique. Bouclier : P0 0, P1 0, P2 24, tous antérieurs |

## Preuves E4.1 et Fable réutilisées (encore valables)

Elles sont réutilisées parce que ni le code, ni les dépendances, ni la configuration de leur zone n'ont changé :
- E-mails et récupération du mot de passe : modèles vérifiés par `build-email-templates --check`, dans `pnpm test` ;
- matrice des paiements Play (contre-audit Fable, `7b019f4`) ;
- performance D1 et budgets réseau (`tests/d1-request-budget.test.mjs`, dans `pnpm test`) ;
- décisions du propriétaire du 09/12 (18 h 08).

## Écarts réellement ouverts

- **Techniques réalisables : aucun P0 ni P1 restant**, sous réserve du verdict de la CI de la PR E5. Voir `FINAL_VERDICT.md`.
- **Portes externes** (propriétaire) : `OWNER_UPLOAD_CHECKLIST.md`.
- **Limites** :
  - WebKit/Safari non testé sur poste (recette Web sur iPhone dans la checklist) ;
  - note visuelle humaine NON MESURÉE ;
  - compilation Swift seulement par la CI macOS.
