# V20_UX_DESIGN_REVIEW — B2, implémentation UX/UI (TITAN Ascent)

Date : 7 décembre 2026. Branche : `claude/fervent-galileo-mp6xmi`. SHA de départ : `3e3bce8` (fin de B1, même base que les captures A3) ; vague 1 close à `bcb23ee` ; vagues 2 à 4 intégrées ensuite (voir § 14). Aucune fusion dans `main`, aucune publication, aucune migration, aucun drapeau ouvert.

## 0. Ce qui est vrai à la fin de B2 (à lire en premier)

| Niveau | État |
|---|---|
| Conçu | B1 (architecture A, prototypes, critères § 10) repris sans refonte. |
| Codé | **Les 18 SIM sont codées** sur le Web et sur Android (détail et exceptions au § 3) ; résidus nommés au § 13. |
| Intégré au candidat | Oui, sur la branche ci-dessus. Pas dans `main`. |
| Testé automatiquement | Web : tests unitaires, typecheck, **suite e2e complète du dépôt (148 fichiers)** ; Android : Jest complet, `tsc`. Chiffres exacts au § 8.2. Contraste et cibles mesurés sur pages rendues (`B2_CONTRASTE.json`), chargement mesuré à froid et à chaud (`B2_PERF.json`). |
| Testé sur appareil / par un humain | **Non.** Aucun émulateur ni téléphone dans le conteneur : pas de capture Android réelle, pas de TalkBack, pas de mesure de démarrage, pas de test utilisateur. |
| Fusionné / publié | Non / non. |
| Migrations / drapeaux en production | **Aucune migration.** Aucun drapeau ouvert ou créé côté serveur. `screens.nav_b1` est nouveau et **fermé par défaut** (D-3) ; drapeau fermé, la navigation est identique à avant (testé Web et Android). Les écrans sociaux Android lisent désormais leurs drapeaux existants (FF-05), comme le Web. |

Un test automatique ne vaut ni validation humaine ni autorisation de publication.

## 1. Skills utilisés (installés, aucun coût, aucune installation)

| Skill | Usage dans B2 |
|---|---|
| `impeccable` (critique, craft floor) | Règles de finition des nouveaux écrans (`/fonctions`, ligne de pas, dalle du QG), vérification par captures aux largeurs livrées. |
| `superpowers` (TDD, vérification avant fin, revue) | Tests écrits avec chaque changement ; aucune déclaration sans sortie de test. |
| `interaction-design:search-ux`, `navigation-patterns` | Répertoire « Toutes les fonctions » : synonymes, état vide honnête, raccourcis facultatifs. |
| `design:accessibility-review` / `visual-critique:critique-ux` | Passe critique indépendante (§ 12), menée par un agent séparé sans mes conclusions. |
| `ui-ux-pro-max`, `taste-skill`, `frontend-design`, `designer-skills` | Lus en B1 ; non rejoués : B2 réutilise les tokens et composants existants, sans nouvelle direction visuelle. |

Aucune bibliothèque graphique, aucune 3D, aucune image générée, aucun connecteur graphique.

## 2. Registre fonctionnel (SIM-01)

`docs/v2/b2/B2_REGISTRE_FONCTIONS.md` : 269 fonctions (F-001 à F-269), 13 familles, une ligne par fonction avec route Web, écran Android, point d'entrée, droit/drapeau, données, futur accès. Étiquettes : 265 « Code », 4 « À tester », 0 « Observé » (le registre a été établi par lecture du code à `3e3bce8`). § 3 : liens profonds ; § 4 : 44 drapeaux ; § 5 : 15 fiches de faille (FF-01 à FF-15).

## 3. Couverture des SIM

État à la fin de B2 (vagues 1 à 4). « Codé, testé auto » = code intégré à la branche et couvert par des tests qui passent ; jamais vu sur appareil.

| SIM | Sujet | État B2 | Preuve principale |
|---|---|---|---|
| 01 | Registre et navigation A | **Codé, testé auto** Web + Android (navigation A sous `screens.nav_b1` fermé ; Android : titre et zone sûre de Journal et Communauté, Profil sur chaque onglet, segment Journal / Progrès — R-14, R-15) | `shell-nav.test.mjs`, `nav-b1.e2e.mjs`, `navB1.test.tsx`, `b2Tabs.test.tsx` |
| 02 | « Toutes les fonctions », synonymes, 3 raccourcis | **Codé, testé auto** Web + Android (raccourcis Android par appareil et par compte, D-2 ; une épingle masquée par un drapeau est gardée) | `directory.test.mjs`, `nav-b1.e2e.mjs`, `b2Pins.test.tsx` |
| 03 | Arrivée directe à la séance, états d'auth | **Codé, testé auto** Web + Android : l'arrivée s'ouvre sur « Par quoi commences-tu ? » (séance terminée, démarrer, importer) ; les 4 étapes restent à un toucher ; cap facultatif après la première séance (Web) ; liens expirés, adresse non confirmée, annulation Google. **Exception :** cap Android non fait | `arrivee-b2.e2e.mjs`, `onboarding-resume.e2e.mjs`, `onboardingFirstSession.test.tsx`, `firstVisit.test.tsx` |
| 04 | QG qui reflète l'état réel | **Codé, testé auto** Web + Android (sport du jour avant un chapitre prêt, R-2 ; lecture des pas en échec expliquée, R-9 ; vérification ouverte annoncée, FF-08) | `qg-resume.test.mjs`, `qg-context.e2e.mjs`, `b2Steps.test.tsx`, `b2Review.test.tsx` |
| 05 | Recherche de sports | **Codé, testé auto** (40 résultats, une faute tolérée sur les mots courants) ; Séance Android : sortie et LIVE en tête | `sport-search-tolerance.test.mjs`, `recordB2.test.tsx` |
| 06 | Formulaires de saisie | **Codé, testé auto** Web : virgule décimale (défaut réel « 5,2 » → 52 corrigé), section repliée ouverte sur l'erreur, plage rappelée | `seance-b2.e2e.mjs` |
| 07 | Refaire | **Codé, testé auto** Web : séance d'origine en référence, date du jour, ni trace ni XP ni note recopiées | `seance-b2.e2e.mjs` |
| 08 | GPS et LIVE | **Codé, testé auto** Web + Android : raison repliée, Démarrer ≥ 64, commandes ≥ 72, temps en mouvement / à l'arrêt / en pause et précision ; LIVE GPS Android ; trois façons d'enregistrer un sport. **Exception :** notification GPS Android à un toucher (FF-15) impossible sans modifier le module natif | `seance-b2.e2e.mjs`, `sortie-gps.e2e.mjs`, `gpsRecordB2.test.tsx`, `liveGpsB2.test.tsx` |
| 09 | Imports | **Codé, testé auto** Web + Android : aperçu de ce qui a été lu, « non fournie » jamais inventée, format attendu nommé, sélecteur ouvert directement (R-5) | `seance-b2.e2e.mjs`, `gpxImportB2.test.tsx` |
| 10 | Journal | **Codé, testé auto** Web + Android : filtres visibles et retirables, retour avec filtres et position, lien vers séance absente (chargement, hors ligne, introuvable), portée des exports, mots d'action et archivage restaurable | `b2-journal-progres-compte.e2e.mjs`, `journalFilters.test.tsx`, `b2SessionDetail.test.tsx` |
| 11 | Progrès | **Codé, testé auto** : période et source de chaque chiffre, « — » avec sa raison, lien vers les séances de la semaine, pas cumulés dits estimation | `b2-journal-progres-compte.e2e.mjs`, `careerScreen.test.tsx` |
| 12 | RPG / Aventure | **Codé, testé auto** Web : premier écran lisible, règles en 3 étapes avant le choix, état réel des mondes, contraste des plaques | `b2-aventure-communaute-atelier-coaching.e2e.mjs`, `accessibilite-b2.e2e.mjs` |
| 13 | Communauté | **Codé, testé auto** : « À traiter » puis « En cours », pastille (navigation A), règles à un toucher (FF-12), écrans sociaux Android derrière leurs drapeaux (FF-05), lien de rendez-vous (FF-07) | même fichier e2e, `nav-community-badge.test.mjs`, `b2Duels.test.tsx`, `b2Rdv.test.tsx`, `b2Doors.test.tsx` |
| 14 | Coaching | **Codé, testé auto** : « Mes suivis », accès coach réel (A-3/A-7, aucun paywall ajouté), suivis en pause dits, destinataire nommé ; Android : arrêter un partage, rejoindre par code (FF-09), espace coach natif en lecture seule (P0-4) | même fichier e2e, `b2Coach.test.tsx`, `b2CoachFollows.test.tsx` |
| 15 | Compte / Profil | **Codé, testé auto** Web : huit catégories, aide près des blocages, export complet et `/recours` conservés, `/fonctions` atteignable drapeau fermé | `b2-journal-progres-compte.e2e.mjs` |
| 16 | États et fiabilité | **Codé, testé auto** : vocabulaire d'état, un seul envoi par « Réessayer », messages qui disent ce qui est gardé. **Exception :** le mot « indisponible » absent d'Android (module partagé non modifié) | mêmes fichiers |
| 17 | Accessibilité, performance | **Mesuré et corrigé** : contraste 5 → 0 textes sous le seuil, cibles < 44 px au téléphone 54 → 0, < 24 px au bureau 30 → 0 ; chargement mesuré (relatif, pas un téléphone) | `accessibilite-b2.e2e.mjs`, `B2_CONTRASTE.json`, `B2_PERF.json` |
| 18 | Migration et continuité | **Codé, testé auto** : anciennes routes et `titan://` conservés ; 6 liens morts réparés (vague 1) ; portes vers le site corrigées (FF-06, FF-11, FF-14) ; `_redirects` racine marqué non publié (FF-13) | `nav-b1.e2e.mjs`, `href.test.ts`, `deep-links-b2.test.mjs`, `redirects-unpublished.test.mjs` |

## 4. Inventaire avant / après (route, écran, droit)

| Élément | Avant (A3, `3e3bce8`) | Après B2 | Droit / drapeau |
|---|---|---|---|
| QG Web, pas du jour | absents du QG (A3 : `mentionsSteps=false` à toutes les largeurs) | ligne « Pas du jour » en première vue, tous états (invité, vide, ancien, aujourd'hui) | aucun |
| QG Android, pas du jour | dans « Mon suivi personnel », replié | `TodayStrip` en première vue | aucun |
| QG, reprise | faux brouillon dès le choix d'un sport (OBS-04) ; sortie GPS ignorée | ordre : sortie en cours / en pause → sortie arrêtée non enregistrée → brouillon **rempli** (sport, date, heure de modification, Reprendre / Écarter) → suite inchangée | aucun |
| QG Web, ordre | rang, puis action | rang, pas du jour, puis action (B1 § 6.1), **le tout en première vue** : peinture raccourcie (232 → 156 px sur téléphone, 400 → 320 px sur bureau) ; « Pourquoi mon niveau monte ? » et le lien Profil suivent la dalle (D-1) | aucun |
| Navigation Web | QG · Progrès · Séance · Aventure · Profil ; Plus = Communauté, Coaching, Atelier, Assistance | **drapeau fermé : identique.** Drapeau ouvert : Accueil · Journal · Séance · Aventure · Communauté ; Profil = avatar ; loupe → `/fonctions` (masquée sous 360 px) ; Plus = Atelier — Personnalisation, Coaching, Assistance, Toutes les fonctions. Aucun raccourci à une touche | `screens.nav_b1` |
| Navigation Android | QG · Progrès · Séance · Aventure · Profil | **drapeau fermé : identique.** Drapeau ouvert : Accueil · Journal · Séance · Aventure · Communauté ; Progrès et Profil restent des onglets **sans bouton** (liens conservés) | `screens.nav_b1` |
| Répertoire | inexistant | `/fonctions` (Web, noindex, en cache hors ligne) ; écran `Fonctions` + `titan://fonctions` (Android) | entrées masquées si leur drapeau est fermé |
| Recherche de sports | aucune faute tolérée | une faute (≥ 5 lettres), résultats signalés « nom proche » | aucun |
| Notification LIVE | `titan://seance-live` → aucune route → QG | `titan://seance-live/<sport>` → LIVE **seulement si `screens.live` est ouvert** pour le compte (sinon onglet Séance) ; l'ancienne URL → onglet Séance | `screens.live` inchangé, vérifié par l'écran |

| Arrivée Web / Android | 4 étapes obligatoires avant la première séance ; visite guidée Android imposée | « Par quoi commences-tu ? » (séance terminée, démarrer, importer) ; 4 étapes à un toucher (`?again` conservé) ; visite guidée proposée ; touches de l'accueil au formulaire : 4 → 2 | aucun (D-4) |
| Séance Web | formulaire du sport, import GPX en bas | rangée « Saisir · En direct · Importer » au-dessus du formulaire ; bandeau de sortie en attente ; aperçu GPX ; virgule décimale | aucun (D-4) |
| Séance Android | toucher un sport → formulaire | drapeau fermé : identique ; drapeau ouvert : feuille à trois intentions ; sortie et LIVE en tête de l'onglet ; « Importer un fichier GPX » ouvre le sélecteur | `screens.nav_b1` (feuille) |
| Journal Web | filtres peu visibles, export sans portée | filtres actifs retirables, retour avec position, encart « séance introuvable » vérifié, portée d'export dite | aucun |
| Communauté | sections dans l'ordre historique | « À traiter » → « En cours » → reste ; pastille de l'onglet (navigation A) | `screens.nav_b1` (pastille) |
| Écrans sociaux Android | visibles quel que soit le drapeau serveur (FF-05) | lisent `screens.intents`, `ranking`, `clubs`, `commonquest`, `seasons`, `worldgoal`, `duels` comme le Web (ouverts en production selon le registre) | drapeaux existants |
| Coach Android | aucun écran ; « Mes suivis » sans révocation ni code | `Coach` (`titan://coach`, lecture seule, décisions sur le site) ; arrêter un partage (confirmé), rejoindre par code (aperçu, portée, consentement) | `screens.coach_followup` pour « À décider » |
| Coaching Web | « Je suis sportif » | « Mes suivis » ; bloc « Accès limité » ajouté au-dessus des outils (aucun outil retiré) ; suivis en pause dits | aucun |

Aucune route supprimée. Aucun drapeau modifié côté serveur.

## 5. Les deux navigations sur les mêmes tâches

Comptage en touchers depuis l'Accueil, téléphone, données A3. « Avant » = navigation actuelle (drapeau fermé), « A » = drapeau ouvert. Compté sur le code et les captures automatiques, **pas en test utilisateur**.

| Tâche | Web avant | Web A | Android avant | Android A |
|---|---|---|---|---|
| Voir ses pas du jour | impossible au QG → **0** | 0 | 1 + données | 0 |
| Reprendre une sortie GPS | aucune entrée → **1** | 1 | notification seulement → **1** | 1 |
| Ouvrir le journal | 2 (Progrès › Journal) | **1** | 2 | **1** |
| Ouvrir la Communauté | 2 (Plus › Communauté) | **1** | 1 (porte du QG) | 1 |
| Voir sa semaine (Progrès) | 1 | 2 (Journal › Semaine) ; 1 depuis la tuile du QG | 1 | 1 (tuile du QG) |
| Profil | 1 | 1 (avatar) | 1 | 1 (avatar du QG) |
| Atelier | 2 | 2 (Plus) ; 1 sur le rail bureau | 2 (Profil › Atelier) | 2 (Fonctions › Atelier) |
| Trouver une fonction par un mot (« boutique ») | impossible | 1 + saisie | impossible | 1 + saisie |
| Réglages | 2 | 2 | 2 | 2 |

Bilan : A gagne sur le journal, la communauté et la recherche ; perd un toucher sur Progrès depuis une page autre que l'Accueil. Conforme à l'analyse B1 § 4.

## 6. Captures réelles

Web (Chromium sans tête, `dist/` local, réseau coupé, horloge 30/11/2026, mêmes données qu'A3) :
- avant : `docs/v2/a3/web/*` (106 fichiers) ;
- après : `docs/v2/b2/web/` — 108 captures (18 pages × invité / 400 séances × 320 / 390 / 1440, pleine page + première vue) + 4 contextes de reprise du QG, `report*.json` (outil `tools/v2/b2-ux-capture.mjs`, **refait à la fin des vagues 2 à 4** : 0 erreur JS, 0 débordement, 0 violation axe) ; contraste et cibles : `B2_CONTRASTE.json` ; chargement : `B2_PERF.json` ;
- navigation A / fermée, répertoire : `docs/v2/b2/web/b1nav-*.jpg` (outil `tools/v2/b2-nav-capture.mjs`).

Android : **bloqué** — pas d'émulateur ni d'appareil (`adb` absent). Les états Android sont prouvés par tests Jest de rendu, pas par capture.

## 7. Différences avant / après mesurées (Web, 390 et 1440 px)

| Mesure | A3 | B2 |
|---|---|---|
| Pas mentionnés au QG | non (A3 : `mentionsSteps=false` partout) | oui, en première vue : 6/6 cas (invité, 400 séances × 320/390/1440) + 4 contextes de reprise |
| Dalle d'action entièrement en première vue (après D-1) | (A3) | **oui, 10/10 cas** : invité 320 / 390 / 1440 → bas à 690 / 646 / 762 px ; 400 séances → 680 / 652 / 800 px ; 4 contextes de reprise à 390 → 613 à 697 px (première vue : 776 px téléphone, 900 px bureau) |
| Cibles < 44 px au QG | 1 à 2 | 0 |
| Violations axe (108 captures, 18 pages) | 0 | 0 |
| Erreurs JS / débordement horizontal (108 captures) | 0 / 0 | 0 / 0 |
| Libellés tronqués à 320 px, navigation A (onglets et barre du haut) | — | 0 (e2e) |

Mesures de la vague 4 (outils `tools/v2/b2-contrast.mjs` et `tools/v2/b2-perf.mjs`, 18 pages × 390 / 1440 px, invité) :

| Mesure | Avant (`bcb23ee`) | Après |
|---|---|---|
| Textes sous le seuil de contraste (10e centile des pixels rendus, 4,5:1 ou 3:1 grand texte) | 5 sur 1 562 | **0** sur 1 560 (49 textes non mesurables, comptés à part) |
| Cibles < 44 px au téléphone (390) | 54 | **0** |
| Cibles < 24 px au bureau | 30 | **0** (79 restent entre 24 et 44 px à la souris : règle produit EQ-016, conforme WCAG 2.5.8) |
| Icônes seules sans nom / animations sous « réduire » | 0 / 0 | 0 / 0 |
| Chargement (`dist/` local, médiane de 5) | — | QG 390 : FCP/LCP 84/84 ms ; Journal 390 : 84/232 ms ; à chaud 0,2 kB transférés ; +3 kB par page, même nombre de requêtes que `bcb23ee` |
| Recherche de sports (42 requêtes, 260 sports) | — | médiane 0,4 ms, p95 1 ms |

Ces durées sont relatives (Chromium de bureau, réseau local) et ne valent pas une mesure sur téléphone.

Avec l'ordre B1 § 6.1 rétabli (J-1), la dalle sortait de la première vue (bas à 807 / 777 / 932 px avec 400 séances). La décision D-1 tient les deux exigences de B1 (§ 6.1 l'ordre, § 10.1 la première vue) ; test e2e ajouté à 320 et 390 px.

## 8. Tests et exceptions justifiées

Commandes : `pnpm test` (1 328 réussis, 0 échec) ; `pnpm run typecheck` ; `cd mobile && npx tsc --noEmit && npx jest` (1 419 réussis, 159 suites) ; e2e : `qg-context`, `steps-card`, `sortie-gps`, `qg-shortcuts`, `nav-b1` (réussis), ensemble large voir § 8.1.

Tests modifiés (aucun retiré, aucun affaibli pour obtenir du vert) :
1. `tests/e2e/qg-context.e2e.mjs` : l'assertion « rang au-dessus de l'action » avait été inversée en citant B1 ; la critique (C-09) a montré que B1 § 6.1 dit l'inverse. **Le test est revenu à sa version de départ** (identique à `3e3bce8`) et passe.
2. `tests/release-safety.test.mjs` : la liste de pages du montage reflète `APP_PAGES` ; `fonctions` ajoutée.
3. `mobile/__tests__/navigationMotion.test.tsx` : la barre d'onglets lit désormais un drapeau serveur ; le test le simule fermé (valeur par défaut).
4. `tests/e2e/smoke.e2e.mjs` (« assistance labels ») : le test compte les pages qui chargent le shell (19 → 20 avec `fonctions.html`), comme V1.7.7 l'avait fait pour `sortie`. La boucle vérifie désormais aussi `/fonctions`.

### 8.1 Passe e2e large

Ensemble `csp-browser`, `smoke`, `shell-focus`, `viewports`, `one-*`, `qg-context`, `qg-shortcuts`, `steps-card` : **424 réussis, 3 échecs** au premier passage. Analyse :
- 2 échecs Profil (`one-profil-atelier`, 320 et 1440 px) : `dist/` avait été reconstruit pendant l'exécution ; après `pnpm run build`, le fichier relancé seul passe. **Bruit, pas un défaut.**
- 1 échec « assistance labels » : réel, dû à la nouvelle page (compteur 19 → 20, voir exception 4). Corrigé ; relancé : réussi.
Relance `one-profil-atelier` + `smoke` après correction : tous réussis.

Après les corrections de la critique (§ 12) : `qg-context`, `steps-card`, `qg-shortcuts`, `nav-b1` → **35 réussis, 0 échec** ; `nav-b1` couvre désormais l'absence de raccourci « / », les titres non tronqués à 320 px, le focus des raccourcis, l'import masqué drapeau fermé et le focus après « Écarter ». `pnpm test` 1 328/1 328 ; typecheck OK. Android : 1 420/1 420 (dont le verrou LIVE et la remise à zéro du chronomètre).

Après D-1 : `qg-context`, `steps-card`, `qg-shortcuts`, `nav-b1`, `one-*`, `viewports` en un seul passage → **63 réussis, 1 échec** : « Profil at 1440 px » (`one-profil-atelier`). Cet échec est **préexistant** : sur la base `3e3bce8`, sans aucun changement B2, le même test échoue 4 fois sur 10 (mesuré dans une copie de travail à ce SHA) ; la page Profil se redessine une dizaine de fois au chargement et le test mesure parfois un nœud déjà remplacé. Test non modifié ; à stabiliser dans un lot dédié (R-18). Tous les autres tests de l'ensemble passent, (dont le nouveau test « première vue » à 320 et 390 px). Un sélecteur de `qg-context` suit le déplacement de l'explication du niveau (`.qg-ascent details` → `.qg-ascent-foot details`) ; ses trois assertions (même nœud, ouvert, focus) sont inchangées. `pnpm test` 1 328/1 328. Captures refaites : 108, 0 erreur JS, 0 débordement, 0 violation axe.

Non exécutés dans ce lot : les autres fichiers e2e du dépôt (séance, social, aventure, coach, paiement), non touchés par B2 ; à rejouer avant toute fusion.

### 8.2 Vérification finale (vagues 2 à 4)

Voir § 14 pour les chiffres exacts de la passe finale. Tests existants modifiés pendant les vagues 2 à 4, chacun parce que le comportement change volontairement, assertions conservées (aucun cas supprimé) :
- `sortie-gps.e2e.mjs`, `gpsRecordScreen.test.tsx` : la raison de la position est repliée ; le test l'ouvre puis vérifie le même texte.
- `smoke.e2e.mjs` (libellé GPX) : le sélecteur suit le déplacement du choix de fichier dans la rangée d'intentions.
- `recordPaths.test.tsx` : « Importer un fichier GPX » ouvre le sélecteur directement (`importGpx: true`) ; `repeatLast.test.tsx` : simulation du drapeau fermé.
- `onboarding-resume.e2e.mjs`, `activation.e2e.mjs`, `one-entree.e2e.mjs`, `firstVisit.test.tsx`, `onboardingFirstSession.test.tsx`, `screens.test.tsx` : l'arrivée s'ouvre sur les intentions ; les tests entrent dans les 4 étapes d'un toucher ; un cas de reprise de visite ajouté.
- `clubAgenda`, `clubMatch`, `clubSeason`, `communityLot8`, `events` (Jest) : les drapeaux sociaux sont simulés ouverts (FF-05) ; cas « fermé » ajoutés.
- `activation.e2e.mjs` : le lien Profil est cherché sous la dalle, où D-1 l'a placé ; même assertion.
- `gpxImportB2.test.tsx`, `recordB2.test.tsx` (tests de la vague) : `.xml` refusé, chrono proposé sans GPS (constats C2-11, C2-15).

## 9. Journal d'arbitrage

| # | Décision | Raison | Validée ? |
|---|---|---|---|
| J-1 | Essai « action avant le rang » au QG Web **annulé** : ordre B1 § 6.1 rétabli, test e2e d'origine rétabli | la critique C-09 a montré que je citais B1 à contresens | oui (B1) ; conséquence sur la première vue : R-13 |
| J-2 | Libellé « Reprendre le brouillon » conservé | compatibilité des tests e2e existants ; le titre dit le sport et la date | non |
| J-3 | Sur le Web, une sortie vue depuis l'Accueil n'est jamais dite « en cours » | la page tient le GPS ; hors d'elle, rien ne mesure | non (vérité du texte) |
| J-4 | « Accueil » uniquement sous `screens.nav_b1` ; « Ton QG » reste le titre de la page | consigne : Accueil fonctionnel, QG dans l'univers | oui (prompt) |
| J-5 | Progrès et Profil Android cachés mais enregistrés | aucun lien profond ne casse | non |
| J-6 | Raccourcis épinglés stockés sur l'appareil, par compte (`titan_pins_v1:<id>`), non synchronisés | pas de migration serveur dans ce lot | **tranché : D-2** |
| J-7 | Raccourcis non livrés sur Android | temps ; Web d'abord | non |
| J-8 | Raccourci « / » **retiré** (Web et page `/fonctions`) | WCAG 2.1.4 (niveau A) : raccourci à une touche sans moyen de le couper ; il faisait aussi quitter une sortie GPS en cours (C-02) | correctif |
| J-12 | Barre du haut de `/fonctions` : « Fonctions » ; le titre de la page reste « Toutes les fonctions » ; loupe masquée sous 360 px | « Toutes les fonctions » ne tient pas en 100 px à 320 px (C-03) | non |
| J-13 | Écran LIVE Android : vérifie lui-même `screens.live` (le lien `titan://` est public) ; drapeau non encore lu → écran neutre, rien ne démarre | C-01 (bloquant) | correctif |
| J-9 | Correspondances approximatives du répertoire : « Importer mon historique » → `/journal`, « Quêtes et événements » Web → `/social`, « Mes données » → `/profile#compte` | pas de page dédiée côté Web | non |
| J-10 | Correction : les drapeaux en cache d'un visiteur n'étaient jamais relus (`flagsOwner` initial = `null` = visiteur) | défaut préexistant trouvé en testant | non (correctif) |
| J-14 | Lien de la notification GPS Android non changé : `expo-location` n'accepte ni URL ni extras ; ajouter `sortie/:sport` à `linking.ts` aurait ouvert un lien public sans utilisateur | FF-15 reste ouvert ; après un arrêt de l'appli : QG → « Revenir à la sortie » (2 touchers) | non |
| J-15 | LIVE sans GPS : aucune ventilation du temps affichée | le moteur LIVE n'a qu'un temps actif ; une pause calculée serait fausse | non (vérité) |
| J-16 | `sync-state.js` (partagé) non modifié pour le mot « indisponible » | module haché copié sur Android, utilisé par l'export ; libellés déjà identiques sur les deux plateformes | non |
| J-17 | FF-05 : les écrans sociaux Android lisent leurs drapeaux (fermés tant qu'inconnus) | aligner sur le Web ; registre : ouverts en production, donc rien ne disparaît en ligne ; hors ligne, ces écrans n'avaient rien à afficher | non |
| J-18 | R-2 : la cadence et le plan du jour passent avant un chapitre prêt (cas découverte conservé) ; seule modification de `js/core/progress.js`, avec tests | B1 § 6.1 | non |
| J-19 | Entrée Coaching visible pour tous | `/coaching` est aussi l'espace du sportif suivi | non |
| J-11 | « Neuf axes » interprétés comme les neuf destinations du prompt (Accueil, Journal, Séance, Aventure, Progrès, Communauté, Coaching, Profil, Réglages) | le prompt ne les liste pas ailleurs | **non — à confirmer** |

### 9.1 Décisions déléguées par le propriétaire (« choisis le plus adapté »), 7 décembre 2026

| # | Question | Décision | Raison |
|---|---|---|---|
| D-1 | R-13 : ordre du QG (B1 § 6.1) contre première vue (B1 § 10.1) | **Garder l'ordre B1 et tenir la première vue** : la peinture se raccourcit (232 → 156 px téléphone, 400 → 320 px bureau) ; « Pourquoi mon niveau monte ? » et « Profil » passent juste sous la dalle. Rien n'est retiré | SIM-04 de l'onglet : « L'illustration et le niveau s'adaptent à l'espace restant. » C'est la seule option qui respecte les deux paragraphes de B1. Mesuré : 10/10 cas en première vue |
| D-2 | J-6 : raccourcis épinglés par appareil ou synchronisés | **Par appareil et par compte**, comme livré. La synchronisation est reportée à un lot qui aura une migration approuvée ; Android recevra les raccourcis sur le même modèle (R-8) | Trois raccourcis facultatifs ne justifient pas une migration de production, interdite sans accord explicite. Le stockage est isolé par compte, donc rien ne fuit d'un compte à l'autre |
| D-4 | Constats C2-02 et C2-03 (seconde critique) : mettre l'arrivée « Par quoi commences-tu ? », la visite proposée et la rangée d'intentions du Web derrière `screens.nav_b1` | **Non suivis.** Ces changements ne suppriment ni route ni fonction et laissent tout à un toucher ; sur le Web, toucher un sport ouvre toujours le formulaire (la rangée s'ajoute au-dessus) ; la visite Android se décide avant la connexion, sans compte donc sans drapeau lisible ; rien n'est publié sans fusion et publication par le propriétaire | Le drapeau porte la navigation A ; la feuille Android, qui change le geste « toucher un sport », reste derrière lui |
| D-3 | Ouverture de `screens.nav_b1` | **Reste fermé.** Conditions d'ouverture : R-14 à R-16 corrigés, passe sur appareil Android (R-1), puis ouverture sur un compte de test avant tout déploiement progressif | C-10 et C-11 touchent l'Android drapeau ouvert ; rien n'a été vu sur appareil ; ouvrir un drapeau de production reste une action à confirmer au moment de le faire |

## 10. Verdict par page et plateforme

Tout est « testé automatiquement » seulement : rien n'a été vu sur un téléphone ni par un utilisateur.

| Page | Web | Android |
|---|---|---|
| Arrivée | **Amélioré** (intentions, 4 étapes à un toucher, cap facultatif, états d'auth) | **Amélioré** (intentions, visite proposée) ; cap non fait |
| Accueil / QG | **Amélioré** (rang, pas et dalle en première vue ; reprise réelle ; sport avant chapitre) | **Amélioré** (pas expliqués en échec, reprise, vérification ouverte, raccourcis sous navigation A) |
| Navigation | **Codée derrière drapeau fermé** (D-3) ; pastille Communauté | **Codée derrière drapeau fermé** ; R-14 et R-15 codés, non vus sur appareil |
| Toutes les fonctions | **Nouveau** | **Nouveau**, avec raccourcis |
| Séance (recherche, saisie, refaire) | **Amélioré** | **Amélioré** (sortie et LIVE en tête ; feuille sous navigation A) |
| GPS / LIVE | **Amélioré** | **Amélioré** ; notification à un toucher impossible (FF-15) |
| Imports | **Amélioré** | **Amélioré** |
| Journal | **Amélioré** | **Amélioré** (filtres, fiche séance) |
| Progrès | **Amélioré** | **Amélioré** (pas cumulés) |
| Aventure | **Amélioré** | inchangé (hors lots Android) |
| Communauté | **Amélioré** | **Amélioré** (drapeaux, rendez-vous, règles) |
| Coaching | **Amélioré** | **Nouveau** espace coach en lecture seule ; Mes suivis complété |
| Atelier | **Amélioré** (un débit par appui, hors ligne dit) | inchangé |
| Profil / Compte | **Amélioré** | inchangé, sauf portes vers le site |

## 11. Mesures des neuf axes (interprétation J-11)

Accès depuis l'Accueil (touchers), drapeau fermé → ouvert, Web téléphone / Android :

| Axe | Web | Android | Accès par « Toutes les fonctions » |
|---|---|---|---|
| Accueil | 0 → 0 | 0 → 0 | oui |
| Journal | 2 → 1 | 2 → 1 | oui |
| Séance | 1 → 1 | 1 → 1 | oui |
| Aventure | 1 → 1 | 1 → 1 | oui |
| Progrès | 1 → 2 (1 par la tuile) | 1 → 1 (tuile) | oui |
| Communauté | 2 → 1 | 1 → 1 | oui |
| Coaching | 2 → 2 | via WebHub (inchangé) | oui |
| Profil | 1 → 1 | 1 → 1 | oui |
| Réglages | 2 → 2 | 2 → 2 | oui |

## 12. Critique indépendante

Agent séparé, sans mes conclusions : `docs/v2/b2/B2_CRITIQUE_INDEPENDANTE.md` — 26 constats (1 bloquant, 11 majeurs, 14 mineurs). Verdict de l'agent : ne pas ouvrir `screens.nav_b1` en l'état ; corriger C-01 avant toute diffusion Android.

| Constat | Suite |
|---|---|
| C-01 bloquant : `titan://seance-live/<sport>` ouvrait LIVE drapeau fermé | **Corrigé** (J-13), test Jest |
| C-02 raccourci « / » (WCAG 2.1.4, quitte une sortie) | **Corrigé** : retiré (J-8), e2e |
| C-03 titres tronqués à 320 px, drapeau ouvert | **Corrigé** (J-12), e2e |
| C-04 bascule de navigation au chargement | **Corrigé** : le cache du compte sert de valeur tant que les drapeaux ne sont pas lus ; non re-mesuré avec un compte réel |
| C-05 focus des raccourcis | **Corrigé**, e2e |
| C-06 Android : « Écarter » laissait le chronomètre | **Corrigé**, test Jest |
| C-07 « Lecture en cours… » sans fin | **Corrigé** : l'échec est dit |
| C-08 import sans drapeau dans le répertoire | **Corrigé**, e2e |
| C-09 ordre rang / action | **Corrigé** : ordre B1 rétabli (J-1) ; conséquence R-13 |
| C-10 Android : onglets Journal / Communauté sans en-tête | **Ouvert** (R-14), à voir sur appareil |
| C-11 Android : Profil seulement depuis le QG ; Progrès pas segment du Journal | **Ouvert** (R-15) |
| C-12 focus après « Écarter » (Web) | **Corrigé**, e2e |
| C-13 à C-26 mineurs | Corrigés : sous-titre du répertoire (« Les fonctions de TITAN, rangées par usage »), indice Garmin des sources. Ouverts : R-16 |

Critères B1 § 10 revendiqués mais non tenus, selon la critique : badge Communauté (§ 10.3), sortie remontée dans Séance (§ 10.6), e2e sur les 5 contextes du QG (§ 10.1 — 4 contextes de reprise + états de base couverts, pas « proposition du coach »). Ils sont reportés en R-17.

### 12.1 Seconde critique indépendante (vagues 2 à 4)

Agent séparé, lecture seule, sans mes conclusions : `docs/v2/b2/B2_CRITIQUE_INDEPENDANTE_2.md` — 17 constats (0 bloquant, 7 majeurs, 10 mineurs).

| Constat | Suite |
|---|---|
| C2-01 compte commencé sur le Web, accueil imposé sur Android | **Corrigé** : le mode « start » écrit `onboardedAt` avant de partir ; Android l'écrivait déjà (tests des deux côtés) |
| C2-02, C2-03 changements du premier geste hors drapeau | **Non suivis, décision D-4** |
| C2-04 lien vers une séance dit « introuvable » trop tôt, textes faux hors ligne | **Corrigé** : attente de l'historique, recherche par `client_event_id`, « Impossible de vérifier hors ligne » |
| C2-05 « Exporter tout » sur un historique partiel | **Corrigé** : libellé et note disent « historique incomplet » |
| C2-06 pastille : focus perdu, compte différent | **Corrigé** : seule la pastille change ; une seule règle de compte (écart hors `/social` documenté) |
| C2-07 rangée d'intentions redessinée à chaque retour | **Corrigé** : redessinée seulement si elle change, focus rendu |
| C2-08 à C2-17 mineurs | **Corrigés**, sauf la formulation exacte du message de format GPX Android (sens identique, R-29) |

## 13. Défauts résiduels et actions précises

État à la fin de B2. Les résidus R-2 à R-9, R-11, R-12, R-14 à R-18 du premier passage sont **résolus** (§ 3, § 12, § 14) ; R-13 est résolu par D-1. Restent :

| # | Défaut | Action |
|---|---|---|
| R-1 | Rien n'a été vu sur un appareil Android (captures, TalkBack, 200 %, démarrage), ni testé par un utilisateur | Passe sur le Samsung S23 de B1, drapeau ouvert sur un compte de test (condition D-3). |
| R-10 | Rail bureau : « Atelier — Personnalisation » sur deux lignes | Accepté pour la lisibilité ; à revoir avec le propriétaire. |
| R-19 | FF-15 : la notification GPS Android n'ouvre pas la sortie en un toucher (module natif `expo-location`) | Modifier le service natif ou ajouter une notification propre ; décision technique à part. |
| R-20 | Cap facultatif après la première séance absent d'Android ; « Plus tard » du cap gardé sur l'appareil | Écran de résultat Android ; champ de préférence de compte (sans migration si un champ existant convient). |
| R-21 | Le mot « indisponible » (état hors ligne) absent d'Android | Modifier `sync-state.js` partagé dans un lot dédié, avec ses tests d'export. |
| R-22 | Pastille Communauté : hors `/social` et QG, ne compte que Cordée et Duo ; rendez-vous de club non comptés | Exposer un compteur serveur léger si le propriétaire le souhaite. |
| R-23 | Aventure à 1440 × 900 : « Commencer » sous la ligne de flottaison (le reste demandé est au-dessus) | Resserrer l'en-tête de l'Aventure. |
| R-24 | Messages de coaching : destinataire nommé, sans aperçu en deux temps | À trancher avec le propriétaire. |
| R-25 | Séance Web : « En direct » ne détecte pas un LIVE ouvert ailleurs ; un temps peut apparaître deux fois dans la vue sortie | Lot correctif Séance. |
| R-26 | GPS Android : emplacement d'état vide de 32 dp en vues Carte et Mixte ; avertissement de permission au-dessus des chiffres | Lot correctif GPS, à voir sur appareil. |
| R-27 | Import de parcours Android (`RoutesScreen`) sans contrôle de format ; brouillons GPS sans distance de fichier ; empreinte GPX Android sur la distance corrigée (écart préexistant avec le Web) | Lot correctif imports. |
| R-28 | Contraste : 49 textes non mesurables (couverts ou hors champ) ; performance mesurée en relatif seulement ; poids non compressé ~2,2 Mo antérieur à B2 | Mesure sur appareil ; compression à évaluer. |
| R-29 | Message de format GPX Android : ancienne formulation du Web (même sens) | Aligner en changeant l'assertion du test, comportement voulu. |
| R-30 | Puces de filtre Android sur une ligne : un nom long peut être coupé à l'écran (libellé lu complet) | À voir sur appareil. |
| R-31 | J-11 (« neuf axes ») toujours à confirmer par le propriétaire | — |
| R-32 | `screens.nav_b1` reste fermé (D-3) : R-14 à R-16 sont faits ; restent la passe sur appareil (R-1) et l'ouverture sur un compte de test | Décision du propriétaire. |

## 14. Intégration des vagues 2 à 4 et vérification finale

Six lots parallèles (chacun dans sa copie de travail, à partir de `bcb23ee`), puis intégration commit par commit sur la branche, relecture de chaque diff (aucune fonction retirée, aucun drapeau ouvert, aucune migration, tests existants modifiés seulement pour un comportement voulu), synchronisation du cœur Web vers Android avec le SHA complet après chaque changement de `js/core`, seconde critique et ses corrections.

| Lot | Contenu |
|---|---|
| Séance Web | SIM-05 (fin), 06, 07, 08 Web, 09 Web, bandeau de sortie, trois intentions |
| Séance / GPS / LIVE Android | SIM-05, 08, 09 Android, R-5, R-6 |
| Aventure, Communauté, Atelier, Coaching Web | SIM-12, 13, 14 Web, FF-12 |
| Communauté, coach, compte Android | R-2, R-8, R-9, R-14, R-15, FF-05 à FF-09, FF-11 à FF-14, P0-4 |
| Journal, Progrès, Compte | SIM-10, 11, 15, 16, R-16, R-18 ; fiche séance Android complétée par l'intégrateur |
| Inscription, accessibilité, performance | SIM-03, SIM-17 |

Régressions trouvées par la passe e2e complète et corrigées par l'intégrateur (tests inchangés) : le bouton « Exporter cette séance (CSV) » élargissait la fiche à 403 px (`routes-library`) ; le redessin de la pastille Communauté perdait le focus clavier (`shell-focus`, trouvé par bissection) ; le test `activation` cherchait le lien Profil à son ancienne place (sélecteur suivi, D-1).

Chiffres de la passe finale (sur le dernier code, avant ce commit de documentation) :

| Vérification | Résultat |
|---|---|
| `pnpm test` (Web, unitaires) | **1 347 réussis, 0 échec** |
| `pnpm run typecheck`, `pnpm run build` | réussis (220 fichiers hors ligne) |
| e2e, **les 148 fichiers de `test:e2e`**, un seul passage, `--test-concurrency=1` | **1 322 réussis sur 1 324** ; les 2 échecs (« aventure : … a beacon is a 44 px target », smoke « public card actions: bearer stays A during SDK rollover ») passent seuls 3 fois sur 3 : instabilité, non vérifiée sur la base. Passage précédent (avant les corrections de la seconde critique) : 1 308 / 1 314, dont 2 régressions réelles corrigées (voir ci-dessus) |
| Android `tsc --noEmit` | réussi |
| Android Jest complet | **1 527 réussis, 174 suites, 0 échec** (machine au repos ; `coachCycles` échouait seulement sous charge parallèle) |
| Captures Web (`b2-ux-capture`, 18 pages × invité / 400 séances × 320 / 390 / 1440) | 108 captures + 4 contextes : 0 erreur JS, 0 débordement, 0 violation axe ; dalle du QG en première vue 10 / 10 (bas à 690 / 646 / 762 et 680 / 652 / 800 px) |
| Captures de navigation (`b2-nav-capture`) | refaites, 0 erreur |

Rien de tout cela n'a été exécuté sur un téléphone, ni par un utilisateur.

