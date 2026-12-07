# V20_UX_DESIGN_REVIEW — B2, implémentation UX/UI (TITAN Ascent)

Date : 7 décembre 2026. Branche : `claude/fervent-galileo-mp6xmi`. SHA de départ : `3e3bce8` (fin de B1, même base que les captures A3). Aucune fusion dans `main`, aucune publication, aucune migration, aucun drapeau ouvert.

## 0. Ce qui est vrai à la fin de B2 (à lire en premier)

| Niveau | État |
|---|---|
| Conçu | B1 (architecture A, prototypes, critères § 10) repris sans refonte. |
| Codé | Vague 1 complète (SIM-01, 02, 04, 05) ; SIM-18 partiel (6 liens morts réparés) ; vagues 2 à 4 **non traitées**, sauf ces liens et l'accessibilité des nouveaux écrans. |
| Intégré au candidat | Oui, sur la branche ci-dessus. Pas dans `main`. |
| Testé automatiquement | Web : 1 328 tests unitaires, typecheck, e2e (voir § 8). Android : 1 420 tests Jest (159 suites), `tsc`. |
| Testé sur appareil / par un humain | **Non.** Aucun émulateur ni téléphone dans le conteneur : pas de capture Android réelle, pas de TalkBack, pas de mesure de démarrage. |
| Fusionné / publié | Non / non. |
| Drapeaux | `screens.nav_b1` est **nouveau et fermé par défaut** ; le code ne le crée pas côté serveur. Drapeau fermé, la navigation est identique à avant (testé Web et Android). Ouverture = décision du propriétaire. |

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

| SIM | Sujet | État B2 | Preuve |
|---|---|---|---|
| 01 | Registre et navigation | **Codé, testé auto** (navigation A sous drapeau Web + Android, registre) | `tests/shell-nav.test.mjs`, `tests/e2e/nav-b1.e2e.mjs`, `mobile/__tests__/navB1.test.tsx` |
| 02 | « Toutes les fonctions », synonymes, 3 raccourcis | **Codé, testé auto** (Web : recherche + 3 raccourcis ; Android : recherche, **sans raccourcis**) | `tests/directory.test.mjs`, `nav-b1.e2e.mjs`, `navB1.test.tsx` |
| 03 | Inscription / arrivée directe au formulaire | **Non traité** (OBS-01/02) | — |
| 04 | QG qui reflète l'état réel | **Codé, testé auto** Web + Android | `tests/qg-resume.test.mjs`, `qg-context.e2e.mjs`, `screens.test.tsx` (4 cas SIM-04) |
| 05 | Recherche de sports tolérante | **Codé, testé auto** Web + Android | `tests/sport-search-tolerance.test.mjs` |
| 06–10 | Saisie, refaire, GPS/LIVE, imports, journal | **Non traités**, sauf : lien de notification LIVE réparé (FF-01), `/training?mode=hub` (FF-02), `/journal?log=` (FF-03), `/journal?sport=` (FF-10) | `linkingInvite.test.ts`, `tests/deep-links-b2.test.mjs` |
| 11–15 | Progrès, RPG, communauté, coach, compte | **Non traités**, sauf « Mes objectifs » Android (FF-04) et l'ancre `#maitrise` (FF-10) | `screens.test.tsx`, `deep-links-b2.test.mjs` |
| 16 | États et fiabilité | Partiel : brouillon réel / écarter avec confirmation ; sortie non enregistrée signalée | idem SIM-04 |
| 17 | Accessibilité, performance | Partiel : nouveaux écrans seulement (cibles ≥ 44 px, libellés, `aria-pressed`, annonce du nombre de résultats). Aucune mesure de performance, aucun TalkBack | e2e (troncature à 320 px), captures |
| 18 | Migration et continuité | Partiel : anciennes routes et `titan://` conservés sous les deux navigations ; 6 liens morts réparés | `nav-b1.e2e.mjs`, `navB1.test.tsx`, `href.test.ts` |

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
- après : `docs/v2/b2/web/` — 108 captures (18 pages × invité / 400 séances × 320 / 390 / 1440, pleine page + première vue) + 4 contextes de reprise du QG, `report*.json` (outil `tools/v2/b2-ux-capture.mjs`, refait sur la version finale : 0 erreur JS, 0 débordement, 0 violation axe) ;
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
| J-11 | « Neuf axes » interprétés comme les neuf destinations du prompt (Accueil, Journal, Séance, Aventure, Progrès, Communauté, Coaching, Profil, Réglages) | le prompt ne les liste pas ailleurs | **non — à confirmer** |

### 9.1 Décisions déléguées par le propriétaire (« choisis le plus adapté »), 7 décembre 2026

| # | Question | Décision | Raison |
|---|---|---|---|
| D-1 | R-13 : ordre du QG (B1 § 6.1) contre première vue (B1 § 10.1) | **Garder l'ordre B1 et tenir la première vue** : la peinture se raccourcit (232 → 156 px téléphone, 400 → 320 px bureau) ; « Pourquoi mon niveau monte ? » et « Profil » passent juste sous la dalle. Rien n'est retiré | SIM-04 de l'onglet : « L'illustration et le niveau s'adaptent à l'espace restant. » C'est la seule option qui respecte les deux paragraphes de B1. Mesuré : 10/10 cas en première vue |
| D-2 | J-6 : raccourcis épinglés par appareil ou synchronisés | **Par appareil et par compte**, comme livré. La synchronisation est reportée à un lot qui aura une migration approuvée ; Android recevra les raccourcis sur le même modèle (R-8) | Trois raccourcis facultatifs ne justifient pas une migration de production, interdite sans accord explicite. Le stockage est isolé par compte, donc rien ne fuit d'un compte à l'autre |
| D-3 | Ouverture de `screens.nav_b1` | **Reste fermé.** Conditions d'ouverture : R-14 à R-16 corrigés, passe sur appareil Android (R-1), puis ouverture sur un compte de test avant tout déploiement progressif | C-10 et C-11 touchent l'Android drapeau ouvert ; rien n'a été vu sur appareil ; ouvrir un drapeau de production reste une action à confirmer au moment de le faire |

## 10. Verdict par page et plateforme

| Page | Web | Android |
|---|---|---|
| Accueil / QG | **Amélioré, testé auto** (rang, pas et dalle en première vue à 320, 390 et 1440 px ; reprise réelle) | **Amélioré, testé auto** (pas, reprise, écarter) — non vu sur appareil |
| Navigation | **Codée derrière drapeau fermé** ; reste fermé (D-3) jusqu'à R-16 | **Codée derrière drapeau fermé** ; ouverture déconseillée avant R-1, R-14, R-15 |
| Toutes les fonctions | **Nouveau, testé auto** | **Nouveau, testé auto** (sans raccourcis) |
| Séance / recherche de sports | **Amélioré** (faute tolérée) | **Amélioré** |
| Séance / saisie, GPS, LIVE, import | inchangé (non traité) | lien LIVE réparé et verrouillé par `screens.live` ; reste inchangé |
| Journal, Progrès | liens `?log=`, `?sport=` réparés ; reste inchangé | inchangé |
| Aventure, Communauté, Atelier, Coaching, Profil | inchangés (non traités) | « Mes objectifs » réparé ; reste inchangé |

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

## 13. Défauts résiduels et actions précises

| # | Défaut | Action |
|---|---|---|
| R-1 | Android non vu sur appareil (captures, TalkBack, 200 %, démarrage) | Rejouer sur le Samsung S23 de B1 avec le drapeau ouvert sur un compte de test. |
| R-2 | P0-2 : au QG, « chapitre prêt » peut encore passer avant l'action sportive | Appliquer l'ordre B1 § 6.1 dans `nextAction` (le chapitre après la séance du jour) ; décision produit. |
| R-3 | P0-4 : pas d'espace coach natif ; règle de droit A-3 non tranchée | Trancher A-3 puis écran minimal (B1 § 11.8). |
| R-4 | SIM-03 : arrivée directe au formulaire (OBS-01/02) | À faire en vague suivante. |
| R-5 | Import GPX Android en deux étapes (CODE-10) | Ouvrir le sélecteur directement depuis la feuille du sport. |
| R-6 | LIVE sans ventilation du temps ni précision (P1-5) ; pas d'`OfflineBanner` au GPS | SIM-08. |
| R-7 | FF-05 à FF-09, FF-11 à FF-14 du registre | Traiter dans l'ordre de sévérité du registre § 5. |
| R-8 | Raccourcis épinglés absents d'Android | Porter sur le modèle D-2 (par appareil et par compte). |
| R-9 | Android : la ligne de pas disparaît si la lecture échoue (`StepsCardView` renvoie `null`) ; le Web affiche « dernière valeur connue » | Aligner sur le Web. |
| R-10 | Rail bureau : « Atelier — Personnalisation » passe sur deux lignes | Accepté pour la lisibilité ; à revoir avec le propriétaire. |
| R-11 | Aucune mesure de performance (SIM-17) | Rejouer `tools/v2/a3-ux-baseline.mjs` complet et mesurer sur appareil. |
| R-12 | Vagues 2 à 4 non traitées | Voir § 3 ; M1 non commencé, comme demandé. |
| R-13 | ~~QG : la dalle sortait de la première vue avec l'ordre B1~~ | **Résolu par D-1** ; reste à vérifier à 320 × 568 (petit téléphone) et sur Android. |
| R-14 | Android, navigation A : onglets Journal et Communauté sans en-tête ni marge haute (C-10) | Ajouter l'en-tête de pile ou `SafeAreaView` aux enveloppes `JournalTab` / `CommunityTab` ; vérifier sur appareil. |
| R-15 | Android, navigation A : Profil accessible depuis le QG seulement ; Progrès pas segment de Journal (C-11) | Avatar dans l'en-tête des onglets ; segment Journal / Progrès. |
| R-16 | Mineurs de la critique : `aria-pressed` + libellé changeant ; « nom proche » non annoncé à TalkBack ; lien « détail des pas » vers un pli fermé ; écouteur `storage` du QG ; `titan://communaute` vers la pile ; « courrir » sans résultat ; limite 12 (B1 : 40) ; `/fonctions` accessible drapeau fermé ; avatar 40 px ; raccourcis d'un visiteur non repris à l'inscription | Un lot correctif, liste détaillée dans `B2_CRITIQUE_INDEPENDANTE.md`. |
| R-17 | Critères B1 § 10.3 et 10.6 non tenus (§ 10.1 couvert par D-1 et son test) | Vague suivante. |
| R-18 | Test e2e « Profil at 1440 px » instable, déjà sur `3e3bce8` (4 échecs sur 10) : la page Profil se redessine ~10 fois au chargement | Rendre le rendu du Profil idempotent (ne pas remplacer `.pf-ways` si rien n'a changé), puis vérifier 20 passages. |
