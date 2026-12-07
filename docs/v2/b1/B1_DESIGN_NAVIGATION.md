# B1 — Design et navigation de TITAN Ascent

Mission B1, 7 décembre 2026. Point de départ : SHA A3 `1e20904` (CI verte, `docs/v2/A3_BASELINE_UX_B1.md`).
Branche de travail : `claude/fervent-galileo-mp6xmi`.

> **Statut des livrables, en distinguant les étapes.**
> - **Prévu** : architecture A, règles responsive, plan B2.
> - **Codé** : un prototype HTML/CSS/JS de travail (`docs/v2/b1/prototype/`). Il n'est branché ni au produit ni à `tools/build-public.mjs`, qui ne publie pas `docs/`.
> - **Testé automatiquement** :
>   - 121 captures Playwright aux tailles natives ;
>   - contrôles de débordement, de cibles et de contraste (`captures/report.json`) ;
>   - 42 recherches de sports sur le catalogue réel (`recherche-sports.json`).
>
> **Rien de tout cela n'est** testé sur appareil, fusionné, publié, ni validé par un utilisateur. Une maquette validée par l'agent n'est pas une validation utilisateur.
>
> **Aucun code produit** n'a été modifié : aucun drapeau, route, export ni règle métier.

Sommaire :
1. Skills utilisés
2. Passe 1 : audit U1
3. Carte des destinations
4. Deux architectures comparées par tâches
5. Choix argumenté
6. Prototype
7. Direction visuelle et tokens
8. Règles responsive
9. Carte de conservation
10. Critères d'acceptation
11. Plan B2
12. Arbitrages pour le propriétaire
13. Limites

Documents annexes :
- [`B1_MATRICE.md`](B1_MATRICE.md) : matrice écran × tâche × composant × état × plateforme ;
- [`B1_RECHERCHE_SPORTS.md`](B1_RECHERCHE_SPORTS.md) : recherche de sports ;
- [`B1_CRITIQUE.md`](B1_CRITIQUE.md) : passe 3, critique et itération.

---

## 1. Skills (inventaire, provenance, rôle)

Inventaire fait par lecture des `SKILL.md` installés. Rien n'a été installé ni téléchargé.

| Skill | Version · auteur | Rôle dans B1 | Conflits ou limites |
|---|---|---|---|
| `impeccable` | 4.13.1 · pbakaus | Méthode principale. Lus : `context` (PRODUCT.md, DESIGN.md, plateforme Android), `craft-floor`, `operate` (mode « Operate »), références Android et iOS. A servi de relecteur final (`impeccable-finish-reviewer`) en passe 3. | Prévoit un entretien préalable. Je l'ai remplacé par l'écriture explicite des arbitrages (§ 12), car le prompt était déjà précis. |
| `ui-ux-pro-max` | 2.15.0 · nextlevelbuilder | Règles UX et accessibilité : cibles, contraste, navigation 3 à 5 destinations. | Bibliothèque de styles et de palettes non utilisée : aucune nouvelle charte demandée. |
| `designer-skills` (ui-design, interaction-design, design-systems, visual-critique 1.1.0, prototyping-testing, designer-toolkit) | 1.0.0 · Owl-Listener | Grilles de navigation (`navigation-patterns`), recherche (`search-ux`), états (`map-states`), critique visuelle. | Recouvre `impeccable` sur la critique ; j'ai gardé un seul relecteur pour ne pas diluer. |
| `taste-skill` | 2.5.1 · Leonxlnx | Non invoqué. Ses objectifs anti-clichés sont appliqués à la main. | Conçu pour des sites vitrines : une section par écran, photos, crochet `gate.mjs` à l'arrêt. Incompatible avec une interface d'application. |
| `frontend-design` | — | Lu. | Redondant avec `impeccable`. |
| `mobile-mcp` | 1.0.7 | Non utilisé. | Aucun appareil Android disponible dans le conteneur : aucun test sur appareil. |
| Figma (connecteur) | — | Non utilisé. | Connexion refusée par le proxy (403). Le prompt interdit de toute façon un connecteur graphique. |

## 2. Passe 1 — Audit U1 (produit réel au SHA A3)

Sources :
- captures A3 : `docs/v2/a3/android/*.jpg` (65 écrans) et `docs/v2/a3/web/*` ;
- `web-baseline.json` ;
- lecture du code : `js/app/shell-nav.js`, `shell.js`, `qg.js`, `seance.js`, `aventure.js`, `communaute.js`, `atelier.js`, `coaching.js`, `js/core/sports.js`, `gps-engine.js` ;
- côté Android : `mobile/src/navigation/*`, `lib/webHub.ts`, `lib/liveCompanion.ts`.

Les numéros de ligne cités viennent de ces lectures.

### P0 — bloque une tâche principale
| # | Défaut | Preuve |
|---|---|---|
| P0-1 | **Pas du jour invisibles au premier écran.** Web : aucune carte de pas au QG, ni en invité ni avec 400 séances. Android : pas présents seulement dans la section repliée « Mon suivi personnel » (TodayStrip, `StepsCard` en mode discret) et seulement si le compteur est activé. | A3 § 4 ; `QG_state_steps.jpg` |
| P0-2 | **Le jeu passe avant le sport au QG Android.** La dalle dominante est « Le chapitre 3 est prêt ». L'action sportive est en dessous. | `docs/v2/a3/android/QG*.jpg` |
| P0-3 | **Une sortie GPS en cours n'est remontée nulle part.** `nextAction` (`progress.js:634-690`) ignore les séances GPS et live en cours ; l'onglet Séance ne la signale pas. Le lien `titan://seance-live` est mort (`lib/liveCompanion.ts:43`). | rapport Android |
| P0-4 | **Aucun espace coach natif.** Android renvoie au site par `WebHub` (`lib/webHub.ts:31-37`). Sur le Web, Coaching apparaît pour tous sans distinguer un droit actif. | A3 § 3 ; `coaching.js:1036` |

### P1 — ralentit, cache ou trompe
| # | Défaut | Preuve |
|---|---|---|
| P1-1 | Communauté est secondaire : menu « Plus » sur téléphone Web (2 touchers), pile depuis le QG sur Android. | `shell-nav.js:19-24` |
| P1-2 | L'Atelier est absent des accès principaux (Plus › Atelier, ou Profil › Atelier). Android : « TITAN+ · bientôt » sans issue. | A3 § 4 |
| P1-3 | La recherche de sports ne tolère aucune faute. « badmington », « natatoin » et « marathon » ne donnent rien. Le Web n'affiche que 12 résultats. | § 6.3, `B1_RECHERCHE_SPORTS.md` |
| P1-4 | GPS avant départ : un long texte de confidentialité s'affiche d'emblée. L'import GPX est « sous les mesures ». Routes, RoutePlanner et Places sont inaccessibles depuis Séance (Android). | captures A3 |
| P1-5 | LIVE n'affiche ni la ventilation en mouvement / à l'arrêt / en pause, ni la précision GPS. L'écran GPS n'a pas d'`OfflineBanner`. | rapport Android |
| P1-6 | Le lien « Mes objectifs » arrive sur Semaine, car `TabParams.Progress.tab` est ignoré. | rapport Android |
| P1-7 | Aventure Web : l'onglet Chapitre est presque vide, et le choix de chemin vient avant toute explication. Un novice ne sait pas ce qui fait avancer l'aventure. | `adventure-*-1440.jpg` |
| P1-8 | Coaching Web : le libellé « Mes suivis » n'existe pas (c'est « Je suis sportif »), alors qu'Android l'emploie. | `coaching.js:1036` |

### P2 — finition et cohérence
- **Doublons au QG Android :** EventsTeaser et la ligne d'accès ; l'avatar mène à l'onglet Profil ; le Profil contient trois entrées vers l'Atelier.
- **Charte dispersée :** 226 couleurs hexadécimales dans `css/`. Police « Russo One » codée en dur 14 fois (A3 § 7).
- **Pas de répertoire des fonctions :** seule existe la page publique `/fonctionnalites`.
- **`_redirects` obsolète** à la racine, non déployé (`docs/seo/AUDIT_2026-11-26.md:39`). Il prête à confusion.

## 3. Carte des destinations

Les liens marqués « conservé » ne changent pas. B2 n'ajoute que des entrées, sans retirer de route.

| Destination | Rôle | Drapeaux concernés (défaut : fermé) | États à couvrir | Web aujourd'hui | Android aujourd'hui | Architecture A (choisie) |
|---|---|---|---|---|---|---|
| **QG** | Aujourd'hui : pas, action dominante, semaine, portes | `intents`, `commonquest`, `worldgoal`, `buddy`, `seasons`, `ranking` (rangées repliées) | normal, neuf, invité, chargement, hors ligne, erreur, sortie active, sortie non enregistrée, suivi, retour d'absence | `/aujourdhui` (onglet 1) | onglet QG | onglet 1 ; `/aujourdhui` conservé ; `titan://qg` conservé |
| **Mes pas** | Pas du jour, objectif, historique, sources | `garmin_dailies` | aucune source, données, données anciennes | carte absente | écran `Steps` | carte au QG en première vue → écran Mes pas ; `titan://…/pas` à ajouter (B2) |
| **Journal** | Séances, sources, corrections, export | `activityhub`, `routes`, `gpxterrain`, `gps` | vide, chargement, erreur, hors ligne (file d'envoi), doublon | `/journal` (sous-menu Progrès) | pile (`titan://journal`) | **onglet 2**, avec Progrès en second segment ; `/journal` et `?session=` conservés |
| **Progrès** | Semaine, Records, Carrière, Objectifs, Pas | analyses et bilans TITAN+ vérifiés par le serveur | vide, chargement, erreur, sans TITAN+ | `/stats` (onglet 2), sous-menu | onglet Progrès | segment « Progrès » du Journal ; `/stats`, `/records`, `/carriere`, `/objectifs` conservés ; `titan://progres` ouvre l'onglet Journal sur Progrès ; `titan://objectifs` doit honorer `tab` |
| **Séance** | Enregistrer (saisir, direct, GPX), Prévoir, parcours | `live`, `gps`, `routes`, `activityhub`, `garmin` | sortie active, résultats, aucun résultat, hors ligne | `/training` (onglet central) | onglet central | onglet central ; `/training?sport=&mode=` conservé ; `/sortie`, `/prevoir`, `/seance-live` conservés |
| **GPS LIVE** | Sortie en direct | `gps` (Web), `live` | pause, signal faible, signal perdu, hors ligne, écart de parcours, à l'arrêt, fin | `/sortie` (« bientôt » sous drapeau) | `GpsRecord`, `LiveSession` | écran immersif ; dalle « Revenir à la sortie » au QG et dans Séance ; réparer `titan://seance-live` |
| **Aventure** | Mondes, chapitres, quêtes, Sentiers, Carnet, Camp | — (accès `TitanAdventureAccess`) | novice, en cours, balise prête, monde terminé, accès indisponible, erreur | `/adventure` (onglet 4) | onglet Aventure | onglet 4 ; `?world=` et `#chapitre…` conservés |
| **Communauté** | À traiter, En cours, Moments, Amis, Explorer, Confidentialité, Mes suivis | `friendlinks`, `buddy`, `cordee`, `cordee_suite`, `digest`, `duels`, `clubs`, `club_*`, `factions`, `pantheon`, `consultations` | invité (aperçu sans faux membres), neuf (cercle vide), riche, chargement, erreur | `/social` (Plus) | pile depuis le QG | **onglet 5 avec badge** ; ancres `#moments`… conservées ; `titan://communaute` ouvre l'onglet |
| **Atelier** (« Boutique » du prompt) | Solde, Cadres / Ambiances / Cartes, aperçu, achat en crédits, TITAN+ | — (Play Billing seulement dans l'app) | aperçu, solde insuffisant, achat en cours (double appui bloqué), achat réussi, hors ligne, indisponible, invité | `/boutique` (Plus) | pile depuis Profil | **page dédiée**. Entrées : QG « Autour de ta pratique », Profil, rail Web, recherche « boutique ». `/boutique#…` conservé |
| **Profil** | Identité, statistiques, collection, données, compte, aide | `garmin`, `garmin_dailies` | invité, neuf, riche, offre Coach expirée | `/profile` (onglet 5) | onglet Profil | **bouton avatar persistant** dans la barre du haut (téléphone), « Compte » dans la barre latérale (Web) ; `/profile#…` conservé |
| **Coach** | À décider, Sportifs, places, proposer (aperçu avant envoi), dossier | `coachworkspace`, `coachcalendar`, `coachexport`, `coachanalysis`, `coachtools`, `coach_*` | coach, Coach Ultra, expiré (issue claire), non coach (accès limité) | `/coaching` pour tous (2 onglets) | `WebHub` → Web | **commutateur « Coach »** dans la barre du haut, visible seulement si le serveur confirme le droit (§ 12, A-3) ; groupe « Coaching » du rail Web ; `/coaching` conservé pour tous (côté sportif) |
| **Mes suivis** | Côté sportif : proposition, ce que voit le coach, arrêter | `coach_followup`, `coach_feedback` | sans suivi, suivi actif | `/coaching` « Je suis sportif » | Communauté › Mes suivis | Communauté › Amis › Mes suivis (même libellé sur les deux plateformes) |
| **Toutes les fonctions** | Répertoire et recherche avec synonymes | masque les fonctions sous drapeau fermé | requête, aucun résultat | inexistant | inexistant | **nouveau** : loupe de la barre du haut, touche « / » sur le Web |
| **Aide** | Assistance | — | — | `/service` (Plus) | — | Profil › Aide ; pied du rail Web |

## 4. Deux architectures comparées par tâches

**Architecture A**
- Barre de navigation : QG · Journal · **Séance** · Aventure · Communauté.
- Profil : bouton avatar persistant en haut à droite.
- Coach : commutateur persistant, si le droit est actif.
- Progrès : second segment du Journal.

**Architecture B**
- Barre de navigation : QG · Progrès · **Séance** · Communauté · Profil.
- Aventure : par le QG.
- Journal : onglet de Progrès.
- Coach : même commutateur.

Hypothèse **C** (6 onglets dont Coach) : écartée par mesure. Elle sort de la règle M3 de 3 à 5 destinations. Les libellés sont tronqués dès 360 px (« Commun… ») et l'élément déborde à 320 px. Voir `captures/contre-exemple-6-onglets-{320,360}.jpg`.

Actions comptées en touchers depuis le QG sur téléphone. La saisie de texte compte pour une action.

| Tâche (fréquence estimée) | Aujourd'hui Web tél. | Aujourd'hui Android | **A** | **B** |
|---|---|---|---|---|
| Première séance, compte neuf (une fois, critique) | 4 + confirmation | 4 | **4** : dalle « Enregistrer ma séance » en première vue → sport → Saisir → Enregistrer | 4 |
| Voir ses pas du jour (quotidien) | impossible au QG | 0 si compteur activé, sinon section repliée | **0** : première vue, avec source et fraîcheur | 0 |
| Trouver un sport mal orthographié (« badmington ») | échoue | échoue | **2** : Séance + saisie ; tolérance d'une faute | 2 |
| Reprendre une sortie GPS en cours | aucune entrée | notification seulement | **1** : dalle du QG ; 1 aussi depuis Séance | 1 |
| Retrouver et corriger une séance (hebdo) | 3 (Progrès › Journal › séance) | 3 | **2** : Journal › séance | 3 |
| Voir sa semaine / ses objectifs (hebdo) | 1 / 2 | 1 / 2 (objectifs mal routé) | 1 (« Cette semaine › Progrès » au QG) / 3 | **1 / 2** |
| Répondre à une invitation Communauté (hebdo) | 3 (Plus › Communauté › Rejoindre) | 3 | **2** : onglet avec badge › Rejoindre | 2 |
| Ouvrir l'Atelier (occasionnel) | 2 | 2 | 2 (QG ou Profil) ; 1 sur le Web | 2 |
| Coach : traiter une décision (quotidien, coachs) | 3 | Web uniquement | **2** : commutateur › sportif | 2 |
| Avancer dans l'Aventure, allumer une balise (hebdo) | 2 | 2 | **2** | 3 (QG › Aventure › action) |
| Réglages du compte (rare) | 2 | 2 | 2 (avatar › Réglages) | 2 |

**Bilan.** A gagne sur les tâches fréquentes du sportif : journal, aventure, communauté. B ne gagne que sur Progrès (−1 toucher) et Profil (tâche rare). A garde les trois piliers demandés (sport, communauté, aventure) au premier rang. Le Profil en avatar est une convention connue (Jakob). Le coût de A : Progrès devient un segment du Journal. Je le compense par le lien « Cette semaine › Progrès » du QG et par les deux sens de navigation.

## 5. Choix : architecture A

1. **Le sport d'abord.** Séance au centre, journal à un toucher, pas en première vue.
2. **La Communauté au premier rang**, avec un badge des actions en attente. Les fonctions sous drapeau restent masquées tant que leur drapeau est fermé.
3. **L'Aventure reste un onglet** : c'est un pilier. Elle est reconçue pour qu'un novice comprenne en une vue (§ 6).
4. **Profil et Coach sont des éléments persistants**, pas des onglets. On ne dépasse jamais 5 destinations à 320 px.
5. **Sur grand écran**, tout est visible dans la barre latérale (bureau, 248 px) ou le rail (tablette, 80 px). Groupes : Mon sport, Jeu et entraide, Coaching (si droit), Compte.

Le prototype permet de basculer vers B (`arch=B`) pour la vérifier. Cinq captures `archB-*` sont fournies.

## 6. Prototype (passe 2)

`docs/v2/b1/prototype/index.html` s'ouvre depuis la racine du dépôt, servie en statique, par exemple avec `python3 -m http.server`. Panneau de commande :
- plateforme : Android, Web mobile, tablette, bureau ;
- largeur : 320 / 360 / 390 / 412, 768 / 1024, 1024 / 1280 / 1440 ;
- architecture A ou B ;
- rôle et compte ;
- 18 états ;
- 26 écrans.

Les paramètres d'URL sont partageables. `capture=1` masque le panneau.

Le prototype n'a **pas de châssis de téléphone** : seules la barre d'état et la zone de geste Android occupent leur place réelle. Il **charge le code réel** en lecture seule :
- `js/core/sports-catalog.js` et `sports.js` (260 sports) ;
- `gps-engine.js` (`isGpsSport`) ;
- `js/app/icons.js` et `sport-icons.js` ;
- les ressources approuvées : peintures `assets/renaissance`, blasons Éclaireur à Gardien, `image/titan-mark.svg`.

Il n'utilise aucune image générée ni aucun rendu 3D. Données d'exemple synthétiques (`data.js`), signalées par un bandeau ambre sur chaque vue.

### 6.1 Écrans et intentions
- **QG** : peinture courte, rang, **pas du jour** (valeur, objectif, source, fraîcheur, « ≈ km estimés »), puis **une seule action dominante**. Elle change selon le contexte, dans cet ordre :
  1. sortie en cours ;
  2. sortie non enregistrée ;
  3. première séance ;
  4. proposition du coach ;
  5. jour actif manquant pour tenir la semaine.

  Viennent ensuite la semaine, « Autour de ta pratique » (Aventure, Communauté, Atelier, Toutes les fonctions) et la dernière séance. Sur le bureau, deux colonnes.
- **Séance** :
  - champ de recherche sur les 260 sports, avec tolérance d'une faute et mention « orthographe proche » ;
  - « Mes sports » épinglés (5) ;
  - « Parcourir les 260 sports » par famille, avec effectifs réels (106 / 23 / 44 / 81 / 6) ;
  - filtre Avec GPS / Sans GPS, dérivé de `gps-engine` (aucun filtre intérieur / extérieur, faute de métadonnée) ;
  - Refaire : routines et dernières séances ;
  - Autres façons : sortie GPS, import GPX direct, montre, parcours, Prévoir.

  **Feuille du sport** : trois intentions. Saisir ; direct avec GPS (sports GPS) ou chrono sans GPS ; import GPX. Le GPS n'est jamais imposé. Le direct est désactivé si une sortie est déjà en cours.
- **GPS** :
  - **avant départ** : sport, état du signal, parcours, objectif, réglages ; confidentialité repliée ; « Démarrer » de 64 px ;
  - **LIVE** : noir pur, temps en mouvement à 104 px, distance, allure, temps total et temps à l'arrêt à 62 px, précision du GPS. Un **emplacement d'état fixe** reprend les libellés exacts du produit (signal faible, signal perdu, hors ligne, écart de parcours, pause, à l'arrêt) sans déplacer les chiffres. Sans position fiable, distance figée et allure « — ». Sélecteur de vue et boutons de 72 px en bas de l'écran (une main) ;
  - **fin** : écran immersif, sans onglets, qui oblige à décider ; détail du temps (mouvement, arrêt, pause, sans position fiable) ; barre fixe « Enregistrer la séance » ; GPX ; « Abandonner » en lien.
- **Boucle de motivation** (inspirée de Life Reset : recommencer petit, sans culpabilité) :
  - **retour après séance** : XP confirmée, semaine, chapitre, prochaine étape ; hors ligne, « gardée sur ce téléphone », sans XP affichée ;
  - **cap facultatif** après la première séance : sport, cadence de 1 à 7, objectif daté ; bouton « Plus tard » ;
  - **retour après absence** : « Rien n'est perdu », reprise en un toucher, cadence ajustable, nouvelles du cercle.
- **Journal** :
  - téléphone : liste par mois, filtres, file d'envoi hors ligne, doublon possible ;
  - Web : tableau et détail côte à côte ;
  - correction, export GPX, partage en Moment ;
  - états vide, chargement et erreur.
- **Progrès** :
  - Semaine : jours actifs, minutes, XP, crédits de la semaine avec plafond ;
  - Records en ambre ;
  - Carrière : pas cumulés présentés comme une estimation ;
  - Objectifs ;
  - analyses TITAN+ décrites honnêtement, sans faux graphique.
- **Aventure (reconçue)** :
  - première vue : monde, chapitre, traînée des 9 balises (gardien au bout), objectif chiffré, récompense, action « Enregistrer une séance », et « Ensuite : … » ;
  - version novice : « Comment ça marche » en 3 étapes et « facultative » ;
  - les 4 mondes avec leur état : en cours, terminé, disponible, accès indisponible avec la raison réelle de `adventure-access.js` ;
  - quêtes cosmétiques, gardien, Sentiers, Carnet, Camp ;
  - bureau : deux colonnes.
- **Communauté** :
  - À traiter : invitation à une Grande Cordée, demande d'ami ;
  - En cours : Cordée, Duo, Guilde, Défis ;
  - Moments, Amis (code, lien, Mes suivis), Explorer, Confidentialité (bloquer, signaler) ;
  - **invité : aperçu sans faux membres** ;
  - compte neuf : code ami.
- **Atelier** :
  - solde et plafond de la semaine, onglets Cadres / Ambiances / Cartes, filtres ;
  - **aperçu sans dépense** ;
  - détail du solde avant et après ;
  - états : solde insuffisant (« les crédits ne s'achètent pas »), achat en cours avec double appui bloqué, achat réussi, hors ligne ;
  - TITAN+ : « Tarif affiché par Google Play ».
- **Profil** : identité, statistiques ; sections Moi / Données / Compte ; offre selon le rôle ; issue claire à l'expiration de l'offre Coach.
- **Coach** :
  - téléphone : À décider, Sportifs avec places (« 4 / 5 places · 1 en pause »), lien vers le Web exact ;
  - bureau : liste et dossier côte à côte ;
  - **aperçu avant envoi** avec la garde « destinataire : Nora uniquement » ;
  - phrase canonique du coaching ;
  - accès limité pour un non-coach ;
  - offre expirée : suivis en pause, rien n'est supprimé.
- **Toutes les fonctions** : répertoire avec synonymes. « boutique » mène à l'Atelier, « stats » à Progrès, « export » à Profil › Données. Les fonctions sous drapeau fermé n'apparaissent pas.

### 6.2 Captures et contrôles
`node docs/v2/b1/tools/capture.mjs` produit 121 captures JPEG à l'échelle 1, sans châssis, ainsi que `report.json`.

Résultat final, après la passe 3 :
- 0 erreur JavaScript ;
- 0 cible de moins de 44 px sur téléphone ;
- 0 texte sous le contraste AA, calculé sur les couleurs rendues ;
- 0 chevauchement ;
- seuls échecs, **voulus** : le contre-exemple à 6 onglets, qui déborde à 320 px et tronque « Communauté » à 360 px.

La première série avait relevé :
- des cibles de 36 à 40 px sur la plupart des vues de téléphone (filtres, segments, sélecteurs, commutateur Coach, lien « Réessayer ») ;
- 2 débordements involontaires : recherche du Journal à 320 px, en-tête du Journal sur tablette ;
- 1 contraste à 4,50:1 (méta de la barre latérale).

Tous sont corrigés. La critique indépendante a ensuite montré que le banc ne voyait ni les troncatures ni les chevauchements ; ces deux contrôles ont été ajoutés. Détail dans `B1_CRITIQUE.md`.

### 6.3 Recherche de sports
`node docs/v2/b1/tools/sport-search-eval.mjs` compare 42 requêtes sur le catalogue réel.
- Sans résultat avec la recherche actuelle : **badmington, natatoin, marathon**.
- Avec la proposition B1 : **marathon** seulement. Il faut une expansion « marathon → course à pied » (B2).
- Bruit mesuré de la tolérance : « salle » remonte aussi « Danse classique » et « Sac de sable » ; « padel » remonte « Paddle ». Le bruit est classé après les correspondances exactes et marqué « orthographe proche ». Détail : `B1_RECHERCHE_SPORTS.md`.

## 7. Direction visuelle et tokens

**Pas de nouvelle charte.** Les tokens sont ceux de « Programme » (`DESIGN.md`, `mobile/src/theme/tokens.ts`, `css/ascension.css`) :
- fonds : `#090C10` puis `#0D1116`, `#131920`, `#1A222C`, `#232D39` ;
- textes : `#F1F3EF`, `#AEB7BD`, `#838E97` ;
- couleurs d'espace : QG cyan `#3DD9E8`, Séance lime `#D7F25A`, Progrès azur `#9CC3FF`, Aventure mousse `#7FE0B0`, Profil et Atelier craie `#E9EDE8`, Communauté corail `#FF9B7A` ;
- record : ambre `#F4BB54` ;
- états : ok `#57D39B`, attention `#F0A24A`, erreur `#F2665F` ;
- couleurs de familles ;
- Archivo en trois chasses (texte 100 %, titres 75 %, chiffres 62 %) ;
- rayons 4 / 8 / 12, grille de 4 px.

**Règles d'usage proposées par B1** (à valider, § 12 A-1) :
1. **Titres d'écran de 22 à 26 px sur téléphone**, plus les grands titres de 64 px. La première vue sert les données.
2. **Peinture d'en-tête courte** : 112 px au minimum sur téléphone au QG (la barre du haut y réserve sa hauteur), 148 px pour l'Aventure. Elle reste décorative (`alt=""`) et ne porte jamais l'action. Sur les autres destinations, **champ d'en-tête de l'espace** (DESIGN.md § 4) avec une ligne de contexte : Journal et Progrès en azur, Communauté en corail avec le cercle d'amis, Profil et Atelier en craie, Coach en corail.
3. **Une seule dalle pleine couleur d'espace par écran** : c'est l'action dominante, coupée à 45°. Tout le reste est une rangée (`row`) ou un panneau d'un seul niveau.
4. **Chiffres en chasse 62 %**, maigres (300) en grand, gras (700) en petit. Cyan pour l'XP, ambre pour les records, jamais l'inverse.
5. **Libellés d'onglets en chasse 75 % à 12,5 px**, pour que « Communauté » tienne à 320 px sans troncature (vérifié).
6. **Cibles d'au moins 44 px** partout (48 dp sur Android). Boutons LIVE de 72 px, « Démarrer » de 64 px.
7. **Vérité d'état** : chaque donnée dérivée affiche sa source et sa fraîcheur (pas, synchronisation). L'XP n'est affichée qu'une fois confirmée par le serveur.

Le prompt cite TITAN ONE (`#05070A`, `#0E141A`, `#1B2530`) ; ce sont des tokens antérieurs à « Programme ». B1 ne les réintroduit pas (§ 12 A-1).

## 8. Règles responsive

| Plage | Navigation | Mise en page | Vérifié à |
|---|---|---|---|
| Téléphone < 600 px | barre de 5 onglets (72 px) + barre du haut : loupe, Coach si droit, avatar Profil | 1 colonne, marges de 16 px, rangées « chips » défilantes | 320, 360, 390, 412 |
| Tablette 600–959 px | rail de 80 px, icône et libellé, groupes masqués | 1 colonne ; la recherche de l'en-tête devient une icône sous 900 px | 768 |
| Bureau ≥ 960 px | barre latérale de 248 px, groupes, méta (« 2 380 cr. », « 2 invit. ») | 2 colonnes à partir d'un conteneur de 900 px (`c2`, `split`), contenu limité à 1 200 px | 1024, 1440 |

**Règles transverses**
- Le seuil Web de 960 px est **conservé** (`css/ascension.css:521-540`).
- Les ruptures de composant sont des *container queries* : la carte suit son conteneur, pas l'écran.
- LIVE est immersif : pas de barre d'onglets.
- Les feuilles du bas deviennent des panneaux de 440 px à droite sur grand écran.

## 9. Carte de conservation (aucune fonction retirée)

Chaque fonction relevée par l'audit (rapport Web § 1 à 10, rapport Android) garde une entrée en architecture A.

| Fonction existante | Où aujourd'hui | Où en A | Drapeau |
|---|---|---|---|
| Rendez-vous du jour, Quête commune, Objectif collectif, Saison, Classement entre amis | QG « Autour de ta pratique » (replié) | QG, même section, sous les portes | `intents`, `commonquest`, `worldgoal`, `seasons`, `ranking` |
| TITAN Duo | QG + Communauté | Communauté › En cours | `buddy` |
| Grande Cordée (+ relais, reprise, suite) | Communauté | Communauté › À traiter / En cours | `cordee`, `cordee_*` |
| Défis, Défis par lien, Guilde, Clubs (saison, rencontre, agenda), Factions, Panthéon, Votes | Communauté (+ « Plus loin ») | Communauté › En cours / Explorer | `duels`, `clubs`, `club_*`, `factions`, `pantheon`, `consultations` |
| Moments, partage story 9:16 | Communauté, Journal | Communauté › Moments ; Journal › Partager en Moment | — |
| Amis, code, lien perso, blocage, signalement | Communauté | Communauté › Amis / Confidentialité | `friendlinks` |
| Digest « Depuis ta dernière visite » | Communauté | Communauté (en tête de « En cours ») + retour après absence | `digest` |
| Saisie, routines, favoris, refaire | Séance | Séance | — |
| Hub d'import GPX / Garmin | Séance | Séance › Autres façons ; feuille du sport | `activityhub`, `garmin` |
| LIVE et Camp de base | `/seance-live` | Séance › direct ; Aventure › Camp | `live` |
| Sortie GPS, parcours, planificateur, lieux | `/sortie`, Android `GpsRecord` / `Routes` / `RoutePlanner` / `Places` | Séance › Sortie GPS / Mes parcours et points | `gps`, `routes`, `gpxterrain` |
| Prévoir (semaine, blocs, scénarios) | `/prevoir` | Séance › Prévoir ; QG (semaine) | — |
| Journal, détail, correction, archives, export | `/journal` | onglet Journal | — |
| Semaine, analyses, bilans, vues | `/stats` | Journal › Progrès › Semaine | TITAN+ côté serveur |
| Records, Carrière, Objectifs | sous-menu Progrès | Journal › Progrès | — |
| Pas, sources, objectif local | Android `Steps` | QG › Mes pas ; Profil › Sources | `garmin_dailies` |
| Aventure : mondes, chapitres, gardien, quêtes, pistes, Sentiers, Carnet, Chroniques, indices | `/adventure` | onglet Aventure | accès serveur |
| Atelier : réserve, à venir, tenue, collection, mérite, TITAN+ | `/boutique` | page Atelier | — |
| Profil : personnage, collection, maîtrise, ADN, sources, réglages, fiche publique, compte, identité, cadence, préférences, recours | `/profile`, `/recours` | Profil › Moi / Données / Compte | `garmin` |
| Coaching côté sportif : partages, code, consentement, « Voir exactement ce qu'il voit », programmes, bilans, messages, check-in | `/coaching` « Je suis sportif » | Communauté › Mes suivis (+ `/coaching` conservé) | `coach_followup`, `coach_feedback`, `coachtools` |
| Coaching côté coach : invitations, revue, groupes, décisions, athlètes, calendrier, messages, modèles, programmes, bilans de cycle, séances proposées / partagées, bilan des données, export, retours | `/coaching` « J'accompagne » | Coach (commutateur) ; détails sur le Web | `coachworkspace`, `coachcalendar`, `coachexport`, `coachanalysis`, `coachtools`, `coach_*` |
| Fiche publique d'un sportif | `/u/<slug>` | inchangé | — |
| Assistance, mentions, nouveautés | `/service`, menu Plus | Profil › Aide ; pied du rail | — |
| Animations réduites | menu Plus | Profil › Réglages | — |

Le menu « Plus » du téléphone Web disparaît : ses 4 entrées et ses 3 réglages sont redistribués ci-dessus. **Aucune route n'est supprimée.**

## 10. Critères d'acceptation (pour B2, mesurables)

1. **QG.** À 320 et 412 px, première vue sans défilement : pas du jour (valeur, objectif, source, fraîcheur) et **une seule** dalle d'action. La dalle suit l'ordre du § 6.1. Test e2e sur les 5 contextes.
2. **Navigation.** Au plus 5 destinations dans la barre à toutes les largeurs de téléphone. Aucun libellé tronqué à 320 px (test de troncature sur `.tab .l`). Rail à 600–959 px, barre latérale à partir de 960 px.
3. **Communauté au premier rang** avec badge des actions en attente. Aucun faux membre en invité.
4. **Coach** visible si et seulement si le serveur confirme le droit (§ 12 A-3). Sans droit, le lien profond `/coaching` et `titan://coach` affichent l'état « accès limité » avec une issue. Offre expirée : issue claire, rien n'est supprimé.
5. **Séance.**
   - Les 260 sports sont accessibles par la recherche et par les familles.
   - Les 42 requêtes de `sport-search-eval.mjs` donnent au moins un résultat, sauf « xyzzy ».
   - Les fautes tolérées sont signalées.
   - Il y a trois intentions par sport, et le GPS n'est proposé que si `isGpsSport`.
6. **GPS.** Une sortie en cours est remontée au QG et dans Séance (1 toucher pour revenir). `titan://seance-live` fonctionne. LIVE affiche le temps en mouvement, le temps total, le temps à l'arrêt et la précision. Les quatre bandeaux de signal reprennent les libellés existants. Cibles de 72 px ou plus.
7. **Aventure.** Un novice (compte neuf) voit, sans défilement à 1440 et sans action : le monde, l'objectif chiffré, la récompense, ce qui vient ensuite et le caractère facultatif.
8. **Atelier.** Il est atteignable en 2 touchers depuis le QG et en 1 clic sur le Web. Un double appui ne débite jamais deux fois. Le solde insuffisant indique le manque sans proposer d'achat de crédits.
9. **Accessibilité.**
   - Contraste AA mesuré : 0 échec.
   - Cibles de 44 px ou plus.
   - Ordre du focus conforme à l'ordre visuel.
   - Toutes les icônes seules ont un `aria-label`.
   - `prefers-reduced-motion` respecté.
10. **Conservation.** Toutes les lignes du § 9 sont atteignables. Les tests `shell-nav`, `viewports`, `one-*` et `android-workflows` sont mis à jour sans suppression de cas.

## 11. Plan B2 (non exécuté)

**Ordre proposé.** Chaque étape passe derrière un nouveau drapeau `screens.nav_b1`, fermé par défaut ; son ouverture revient au propriétaire.

1. **Moteurs, sans interface**
   - `js/core/sports.js` : tolérance d'une faute (fonction `searchB1` de `prototype/search-b1.js`), expansion « marathon », 40 résultats.
   - Reporter la copie dans `mobile/src/core/web/sports.js` et l'aligner sur `tests/sport-navigation.test.mjs`.
   - `js/core/progress.js` `nextAction` (lignes 634–690) : remonter la sortie en cours et la sortie non enregistrée.
2. **Navigation Web**
   - `js/app/shell-nav.js` : `TERRITORIES` → qg, journal, seance, aventure, communaute. `SECONDARY` → atelier, coaching (conditionné), aide.
   - Avatar Profil, loupe vers « Toutes les fonctions ».
   - `js/app/shell.js` : `SUBNAV` Journal / Progrès ; menu Plus redistribué ; touche « / ».
   - Nouveau `js/app/fonctions.js`. `css/ascension.css` : barre et rail.
3. **Navigation Android**
   - `mobile/src/navigation/Tabs.tsx` : 5 onglets A ; avatar et commutateur Coach dans l'en-tête.
   - `linking.ts` : `journal`, `communaute`, `seance-live`.
   - `TabParams.Progress.tab` honoré.
4. **QG**
   - Web : `js/app/qg.js` (carte de pas, dalle unique).
   - Android : écran QG (`TodayStrip`, `StepsCard` hors section repliée, EventsTeaser dédoublonné).
5. **Séance et GPS**
   - `js/app/seance.js` : feuille à trois intentions, import direct.
   - Android : `GpsRecord` (confidentialité repliée, `OfflineBanner`), `LiveSession` (ventilation du temps, précision), accès Routes / Places.
6. **Aventure Web** : `js/app/aventure.js`, vue d'accueil reconçue (§ 6.1).
7. **Communauté et Atelier**
   - `js/app/communaute.js` : ordre À traiter / En cours.
   - `js/app/atelier.js` : aperçu.
   - Android : Atelier, « TITAN+ · bientôt » avec issue.
8. **Coach**
   - Écran natif minimal : À décider, Sportifs, places, aperçu avant envoi.
   - Garde serveur. Lien vers `/coaching` pour le reste.
9. **Vérification**
   - `pnpm run verify`, `test:db`, Playwright (`viewports`, `shell-focus`, `one-*`), Jest Android, baseline A3 rejouée.
   - Captures avant / après comparées à `docs/v2/a3`.
   - Test sur Samsung S23 pour GPS et pas.

**Hors B2 sans accord explicite :** ouverture de drapeaux, publication, migration de production, fusion dans `main`.

## 12. Arbitrages pour le propriétaire

| # | Question | Proposition B1 | Pourquoi |
|---|---|---|---|
| A-1 | Charte : TITAN ONE (prompt) ou « Programme » (dépôt) ? | Garder les tokens de « Programme », ne changer que les règles d'usage (§ 7). | Le prompt interdit une nouvelle charte. « Programme » est la charte en production et testée (`css-tokens.test.mjs`). |
| A-2 | « Boutique » (prompt) ou « Atelier » (vocabulaire officiel) ? | Libellé **Atelier**. La route `/boutique` est conservée et le mot « boutique » trouve l'Atelier dans la recherche. | `docs/v131/vocabulaire.md` interdit « Boutique » dans l'interface. |
| A-3 | Quel « droit serveur » ouvre la destination Coach ? L'offre gratuite permet déjà 3 sportifs suivis. | Commutateur visible si **offre Coach / Coach Ultra active, ou au moins un suivi actif en tant que coach**. Sinon, entrée « Accompagner un sportif » dans Toutes les fonctions et Communauté. | Respecte « conditionné au droit » sans retirer la fonction gratuite. La règle exacte doit venir de `titan_coach_portal`. |
| A-4 | Doublon possible : quelle action ? | « Garder les deux » / « Ignorer celle-ci ». La séance ne compte pas tant que rien n'est choisi. **À confirmer dans le code** (`session-match`). | Le prototype montre l'intention ; B1 ne change aucune règle métier. |
| A-5 | Architecture A ou B ? | **A**. B reste disponible dans le prototype. | § 4–5. |
| A-6 | Aventure : faut-il un réglage pour la masquer ? | Non pour l'instant. Elle est présentée comme facultative et un onglet ne s'impose pas. À trancher après un test avec des novices. | Aucun réglage n'existe aujourd'hui. En ajouter un serait une décision produit. |
| A-7 | Expiration de l'offre Coach : ce que voit le coach. | Issue claire, suivis au-delà de la capacité en pause, rien n'est supprimé (prototype `role=expire`). | Formulation alignée sur `COACH_CAPACITY_PAUSED`. Le texte exact est à valider. |
| A-8 | Mode coach : quel onglet est marqué courant ? | Aucun onglet n'est marqué. Le commutateur « Coach » porte l'état actif, et la barre reste celle du sportif. | Relevé par la critique (point 9) et non tranché. Autre option : un 6ᵉ repère temporaire, refusé pour l'instant, car 6 onglets débordent à 320 px. |
| A-9 | Ambre des records et orange d'alerte trop proches. | Garder l'ambre pour les records, et mettre une icône sur chaque alerte pour qu'elle ne dépende pas de la couleur. | Un écart de teinte plus franc toucherait la charte (DESIGN.md) : décision du propriétaire. |

## 13. Limites

- **Aucun test sur appareil** : ni Android ni S23. GPS, pas, arrière-plan, écran verrouillé et batterie ne sont pas mesurés.
- **Aucun test utilisateur** : la lisibilité de l'Aventure pour un novice reste une hypothèse à recetter (B3).
- **Contrôles automatiques internes** : ce ne sont pas des tests axe. `axe-core` est une dépendance de développement non installée dans le conteneur, et je n'ai rien installé. Le contraste est calculé sur les couleurs rendues ; les textes posés sur des images sont ignorés.
- **Captures à l'échelle 1** (poids du dépôt), au format JPEG de qualité 72.
- **Drapeaux** : l'état de production cité vient de la documentation (`tools/visual/flags-production.json`, rapports V20). Il n'a pas été relu en production.
