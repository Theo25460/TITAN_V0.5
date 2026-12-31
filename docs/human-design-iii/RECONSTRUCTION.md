# Reconstruction de l'interface : où en est-on

Ce fichier permet à une autre session de reprendre le travail. Il est mis à jour à chaque lot.
L'ordre de mission est [09](09-master-prompt-implementation.md) ; les décisions de l'audit ne se rouvrent pas.

## État des lots

| Lot | État | PR | Branche |
|---|---|---|---|
| Intégration `design/hd3` → `main` | **Fusionnée et en ligne le 31/12/2026**, avec l'accord de Théo | [175](https://github.com/Theo25460/TITAN_V0.5/pull/175) | `design/hd3` |
| L0 Fondations | Terminé, fusionné dans `design/hd3` le 24/12/2026 | [176](https://github.com/Theo25460/TITAN_V0.5/pull/176) | `claude/admiring-dirac-ehhfqg` |
| L1 Navigation et réglages | Terminé, fusionné dans `design/hd3` le 24/12/2026. Deux critères attendent un vrai iPhone et de vraies personnes | [177](https://github.com/Theo25460/TITAN_V0.5/pull/177) | `design/hd3-l1-navigation` |
| L2 Séance | Terminé, fusionné dans `design/hd3` le 24/12/2026. Le GPS, la voix et le clavier attendent de vrais téléphones | [178](https://github.com/Theo25460/TITAN_V0.5/pull/178) | `design/hd3-l2-seance` |
| L3 Progrès | Terminé, fusionné dans `design/hd3` le 24/12/2026 | [179](https://github.com/Theo25460/TITAN_V0.5/pull/179) | `design/hd3-l3-progres` |
| L5 Aventure | Terminé, fusionné dans `design/hd3` le 25/12/2026 ; journal : `lots/L5.md` | [181](https://github.com/Theo25460/TITAN_V0.5/pull/181) | `design/hd3-l5-aventure` |
| L6 Communauté | Terminé, fusionné dans `design/hd3` le 25/12/2026 ; journal : `lots/L6.md` | [182](https://github.com/Theo25460/TITAN_V0.5/pull/182) | `design/hd3-l6-communaute` |
| L7 Profil, TITAN+ et aide | Terminé, fusionné dans `design/hd3` le 24/12/2026 ; journal : `lots/L7.md` | [180](https://github.com/Theo25460/TITAN_V0.5/pull/180) | `design/hd3-l7-profil` |
| L9, première partie : connexion, inscription, premier écran, gabarits publics | Terminé, fusionné dans `design/hd3` le 25/12/2026 ; journal : `lots/L9.md` | [184](https://github.com/Theo25460/TITAN_V0.5/pull/184) | `design/hd3-l9-entree` |
| L4 Accueil et planning | Terminé, fusionné dans `design/hd3` le 25/12/2026 ; journal : `lots/L4.md` | [183](https://github.com/Theo25460/TITAN_V0.5/pull/183) | `design/hd3-l4-accueil` |
| L8 Coaching | Terminé, fusionné dans `design/hd3` le 25/12/2026 ; journal : `lots/L8.md` | [185](https://github.com/Theo25460/TITAN_V0.5/pull/185) | `design/hd3-l8-coaching` |
| L9, seconde partie : vraies captures du produit sur le site public, page TITAN+ publique | Terminé, fusionné dans `design/hd3` le 25/12/2026 ; contient `main` du 24/12/2026 (textes sur la publicité Android). Journal : `lots/L9.md` | [186](https://github.com/Theo25460/TITAN_V0.5/pull/186) | `design/hd3-l9b-images` |
| L10 Finitions | Terminé, fusionné dans `design/hd3` le 25/12/2026, tous les contrôles verts. Relu par un second agent, seize points repris. Contient la PR 188 (droits de la base, chaîne de livraison), fusionnée entre-temps par le propriétaire. Journaux : `lots/L10.md` (première partie), `lots/L10-fin.md` (seconde partie, avec les treize points de « Terminé »). Table des fonctions : `FONCTIONS.md`. Preuves du registre : `PREUVES.md`. Images de tout le chantier : `captures/l10/` | [187](https://github.com/Theo25460/TITAN_V0.5/pull/187) | `design/hd3-l10b-fin` ; `design/hd3-l10-fonctions` prépare le prochain envoi |

**L'apparence change avec F39** (28/12/2026) : nouvelle mise en page, toujours sombre et cyan, liste des écrans et déplacements dans [ALLURE](ALLURE.md).

**`main` avance aussi.** Une autre session y a envoyé, le 24/12/2026, les textes vrais sur la publicité de l'application Android (décision du
propriétaire : elle reste ouverte ; politique 20, CGU 12, fiche Play). `design/hd3` les reçoit par la seconde partie de L9, mot pour mot ; notre
politique devient la version 21, pour le seul nom du bouton « Gérer la mesure d'audience ». **Avant chaque fusion d'un lot, et avant la
publication** : `git fetch origin main && git log origin/design/hd3..origin/main`. S'il y a du nouveau, `main` se réunit dans le lot suivant.
Aide : `outils/mots-juridiques.py` compare le texte de deux versions d'une page.

**Le nouveau site est en ligne depuis le 31/12/2026, 18 h 13 (heure de Paris)**, commit `48e930ee`, village fermé. `main` et `design/hd3` portent la même version. À la
question « Tu es d'accord pour que je mette le nouveau site en ligne ce soir, puis que j'applique toutes les mises à jour de la vraie base, sans essai de
restauration avant ? », Théo a répondu le même jour : « Oui mais active toi pour les apps quon sorte le village rapidement ». La sonde de production et tous les contrôles de `main` sont verts sur ce commit. Restent
la base, les deux applications et l'ouverture du village : [SORTIE.md](../SORTIE.md) et [PUBLICATION.md](PUBLICATION.md).

**`design/hd3` contient aussi une autre mission**, entrée après L10 : les lots R1 à R12, N2, N3, N4, N5, N7, F1, F2, F3, F4, F5, F7, F13, F9, F14, F6, F12, F8, N8, N9, N6, N10, F11, F22, F23, F24, F27, F15, F37, F21, F36, F38, F28, F39, F18, F20, F25, F41 et le village vu de dessus (demande 263, état du 31/12/2026). Ils changent des
chiffres affichés, les textes légaux et la règle d'âge de la publicité, et préparent quarante-quatre migrations **non appliquées**, en trente-trois paquets (`v2-09c`, la première, le blocage dans une équipe ; `v2-30` règle la durée et l'effacement des signalements ; `v2-32`, un groupe qui continue quand quelqu'un part ; `v2-34`, l'encouragement de la semaine ; `v2-35`, le village arrangé qui suit la personne ; `v2-36`, la même séance dans plusieurs sports ; `v2-37`, le jour des séances importées ; `v2-38`, la mesure choisie et le cairn ; `v2-39`, les séances qu'un carnet rend ; `v2-42`, le tracé montré aux amis ; `v2-43`, le village ; `v2-44`, les gains de TITAN à la date des pièces ; `v2-45`, la dernière, les cinq portraits du village). Le guide de publication en tient
compte. À chaque nouveau lot, relire son tableau « Ce qui change » et sa section « La base de données ». Chaque paquet non appliqué a son retour arrière
essayé, `tools/db/rollback/` ; un paquet nouveau apporte le sien, sinon les tests échouent.
Le même essai cherche aussi un compte effacé dans toutes les tables (`tools/db/rollback/identity.sql`) : une table nouvelle y entre seule.

## Décisions du propriétaire

| N° | Décision | Date |
|---|---|---|
| D1 | On garde la charte : fond noir, couleurs, Archivo, logo, paysages | 23/12/2026 |
| D2 | Cinq entrées : Accueil, Progrès, Séance, Aventure, Communauté, partout | 23/12/2026 |
| D7 | Sans réponse au début de L0. Colonne « Sans réponse » appliquée : les PR 172, 131, 147, 156, 157, 158 et 160 ne sont pas touchées | L0 |
| D3 | Oui, l'aventure démarre toute seule | 24/12/2026 |
| D8 | La publicité garde ses emplacements actuels. Au début de L2, sans réponse : colonne « Sans réponse » appliquée, les emplacements et les règles restaient déjà, dont le plein écran au toucher de « Terminer » sur Android | L2, confirmé le 24/12/2026 |
| D4 | Sans réponse au début de L4 : rien n'est effacé, une fonction retirée d'un écran garde ses données et peut revenir | L4 |
| D5 | Sans réponse au début de L9 : le titre public actuel reste, dans la nouvelle mise en page | L9 |
| D6 | Sans réponse au début de L7 : l'offre TITAN+ n'est pas affichée sur iPhone, son code et son drapeau restent | L7 |

Demandent un accord écrit, action par action : fusionner dans `main`, publier sur Netlify ou une boutique, appliquer une migration,
ouvrir un drapeau de production, changer la charte.

## Travail en parallèle (demande du propriétaire, 24/12/2026)

L3 se termine pendant que L5, L6 et L7 avancent, puis la première partie de L9 dès qu'une place se libère. Trois agents codent au plus.

- Un lot, une branche, une copie du dépôt, une PR vers `design/hd3`. Les branches partent de `design/hd3-l3-progres` ; leur PR s'ouvre quand
  L3 est fusionné, pour ne montrer que leur lot.
- Chaque lot tient son propre journal, `docs/human-design-iii/lots/L5.md`, `L6.md`, `L7.md` : ce qui est fait, les choix, ce qui reste. Il se
  lit avant de reprendre un lot interrompu. Son contenu rejoint ce document à la fusion.
- Fichiers communs, changés par la session principale ou avec son accord : `js/textes/fr.js` hors du bloc réservé au lot, `js/ui/*`,
  `css/titan/{jetons,composants,coquille}.css`, `design/jetons.json`, `package.json` et ses listes de tests, `tests/fixtures/ecriture-plafonds.json`,
  `js/core/*`, `js/app/shell*.js`, `js/app/data.js`, `sw.js`, `netlify.toml`, `tools/seo/*`, `tools/visual/{fixture-connected,profils}.mjs`,
  `mobile/src/{ui,theme,core,navigation}/*`, ce document.
- Un seul lot se fusionne à la fois, quand tous ses contrôles sont verts sur sa version finale. Les autres branches reçoivent `design/hd3` après
  chaque fusion. Une seule suite navigateur complète à la fois sur la machine.

Ordre des fusions, suivi : L3, L7, L5, L6, L4. Puis L9 première partie, L8 (qui la contient), L9 seconde partie, et L10 en dernier. Après L5, le bloc provisoire du Profil (« Lettres à moi-même », jalons) se retire :
l'ordre exact est à la fin de `lots/L7.md`. L6 garde pour la fin le retrait de `#consultations`, `#factions` et `#pantheon` de la Communauté,
une fois L5 et L7 fusionnés.

**Machines Mac.** Les essais « Safari iOS (simulateur) » et « Simulateur iOS (lancement) » demandent une machine `macos-26`. Le 24/12/2026, GitHub
n'en a pas trouvé, deux fois de suite (« The job was not acquired by Runner of type hosted », sans aucune étape jouée) : la tâche finit
« cancelled » après quinze minutes. Ce n'est ni un échec du code ni une preuve. L'étiquette ne change pas ; l'essai se rejoue avec l'envoi suivant,
et le lot attend qu'il soit vert.

## L0 : ce qui existe

| Quoi | Où |
|---|---|
| La charte, une seule source | `design/jetons.json`. `tools/build-jetons.mjs` en tire `css/titan/jetons.css` et `mobile/src/theme/tokens.ts` ; `--check` refuse un écart |
| Composants Web | `css/titan/composants.css`, `js/ui/{base,commandes,graphiques,feuille}.js`, tout sur `window.TitanUI` |
| Retour (PLT-01) | `js/ui/retour.js`, chargé avant `js/app/shell.js` sur les pages de l'application. Une page qui change l'historique passe par `reculer()` ou `surLaPage()` ; une page qui part depuis une feuille passe par `quitter()` |
| Textes | `js/textes/fr.js` (Web, français), `mobile/src/i18n/messages/ui.ts` (trois langues) |
| Composants natifs | `mobile/src/ui/`, à côté des anciens. Chaque écran refait les adopte ; les anciens partent en L10 |
| Démonstration | Web : `design/demonstration/`, copiée dans `/apercu/composants.html` des préversions Netlify seulement. Native : `mobile/demo/`, versions d'essai seulement |
| Contrôles | `tests/jetons.test.mjs` (aucune couleur, taille ou rayon hors charte), `tools/ecriture.mjs` (mots interdits, douze mots, volets, listes), `tests/noir-unique.test.mjs`, `tests/formats.test.mjs` |
| Profils simulés | `tools/visual/profils.mjs` : nouveau, occasionnel, régulier, avancé, abonné, coach, avec les niveaux calculés par la règle de l'application |

## Choix faits en L0

- **Nombre et unité** : une espace insécable les tient ensemble. `TitanUI.ecrire()` l'ajoute sur le Web, `Txt` dans l'application, d'après
  la même table (`tests/fixtures/formats.json`). Un texte pour lecteur d'écran ou une valeur saisie n'est pas retouché.
- **Couleurs de famille** : force et technique se distinguent mal pour certains yeux. La couleur va donc toujours avec l'icône ou le nom.
- **Allure** : la courbe est inversée, plus vite monte. Les points sur la ligne suivent le texte de la mission ; la maquette ne les montre pas.
- **Anciens fichiers** : `tests/fixtures/ecriture-plafonds.json` fixe un plafond par fichier, qui ne peut que baisser
  (`node tools/ecriture.mjs --baisser`). Les nouveaux fichiers sont à zéro. Tout doit être à zéro en L10.
- **Écran de démarrage natif** : il garde son fond #05070A, qui appartient à l'image du logo.
- **Profils de l'audit** : l'ancien profil « nouveau » montrait à tort un niveau 14 et des pas. Les mesures de l'audit faites avec lui sont
  à lire avec cette réserve.

## L1 : ce qui existe

| Quoi | Web | Android et iPhone |
|---|---|---|
| Cinq entrées | `js/app/shell-nav.js` (`ENTREES`), dessinées avant le contenu ; `css/titan/coquille.css` | `navigation/Tabs.tsx`, sans drapeau |
| Barre du haut | Cloche, portrait ; la roue sur le Profil | `navigation/TabTop.tsx` ; la roue dans l'en-tête du Profil |
| Progrès | `/journal`, `/stats`, `/records`, trois liens dans la page | `screens/progress/ProgressTab.tsx`, trois vues gardées en mémoire |
| Réglages | `/reglages`, `js/app/reglages.js`. `#sources` ou `#cadence` ouvre la feuille | `SettingsScreen.tsx`, puis une page ou une feuille par réglage |
| Notifications | `/notifications`, `js/app/notifications.js` | `screens/inbox/InboxScreen.tsx`, `data/inbox.ts` |
| Anciennes adresses | `netlify.toml`, `tools/seo/manifest.json` ; les fragments du Profil dans `js/app/profil-adresses.js` | `navigation/linking.ts`, `navigation/href.ts` |

Essais : `navigation.e2e.mjs` (cinq entrées, titres au même pixel, 75 caractères, les seize parcours), `cloche-reglages.e2e.mjs` (lectures
ratées, lentes, ou compte arrivé après la page), `tests/reglages.test.mjs`, `tests/notifications.test.mjs` ; dans l'application, `fiveTabs`,
`linkingRoutes`, `rootNavigation`, `aboveWork`, `settingsGroups`, `inbox`, `navigationWords`.

## Choix faits en L1

- **Réglages du Web** : ni « Notifications » ni « Langue ». Le site n'envoie aucune notification et n'a que le français une fois connecté ;
  PRF-07 interdit de renvoyer vers un autre appareil.
- **La cloche** : un point, jamais un nombre. Le nombre est dit aux lecteurs d'écran. Elle ne demande rien au serveur : elle relit ce que
  l'appareil sait déjà. Les bravos sont dans la liste et n'allument pas le point.
- **`/fonctions`** : la page existe encore, plus aucun lien de la navigation n'y mène. Elle part en L10, avec ses raccourcis.
- **La carte publique** garde l'écusson : elle est la face visible du Profil (DES-13).
- **Une montée de niveau** montre le chiffre du niveau, sans écusson.
- **« QG »** reste dans les conditions d'utilisation, le journal des versions et la description de `/debuter-titan` : ce sont des textes datés
  ou suivis par le bouclier SEO. Les pages « Supprimer mon compte » et « Confidentialité » disent encore « Profil → Compte et données » ;
  l'ancienne adresse conduit au bon endroit. Leur version, leur date et leur empreinte changent ensemble : à regrouper en L10.
- **Une lecture ratée n'est jamais « Rien ne t'attend »** : l'écran montre ce qui est arrivé, dit que tout n'a pas pu être chargé et propose de
  réessayer. La cloche garde ce qu'elle savait. Une lecture sans réponse compte comme ratée après douze secondes.
- **Une visite dure trente minutes** : ouvrir une nouvelle puis revenir montre encore les autres.
- **Application, un lien ou la visite guidée s'ouvre par-dessus** ce qui est en cours : le retour y ramène, une saisie n'est pas perdue.
- **Application** : `webHub.ts` garde `/profile#compte`. L'adresse marche sur le site d'aujourd'hui comme sur celui de `design/hd3`.

- **Le point de la cloche sur l'Accueil** : il s'allume avec ce que l'appareil a déjà lu (Communauté, Aventure). La lecture de l'Accueil
  arrive avec l'Accueil lui-même (section 5 de la mission, une seule lecture de `titan_social_overview` partagée).

## L2, site : ce qui existe

| Quoi | Où |
|---|---|
| Nouvelle séance | `js/app/nouvelle-seance.js` : la feuille ouverte par le bouton central, sur toutes les pages connectées ; la même vue dans `/training` |
| Saisie | `js/app/seance.js` (données, brouillon, contrôles, envoi) et `js/app/seance-vues.js` (ce qui se dessine), `css/titan/seance.css` |
| En direct | `js/app/en-direct.js`, une vue de la saisie. `/seance-live` ne sert qu'à retrouver une séance en cours. Les moteurs n'ont pas changé |
| Avec GPS | `/sortie` et `js/app/sortie.js`, ouverts par le même « Démarrer » quand `screens.gps` est ouvert (fermé en production) |
| Résultat | `js/app/moment.js` ; la balise qui s'allume dans `js/app/balise.js`, chargé seulement quand il sert |
| Camp de base | `js/app/camp.js`, repris tel quel de l'ancien `live.js`, à `/seance-live?vue=camp`. Il part dans le Carnet en L6 |

Essais : `saisie`, `en-direct`, `resultat`, `seance-b2`, `activity-hub`, `gpx-analysis`, `sport-measures`, `session-match`, `v131-web-ux`,
`one-seance-progres` (navigateur) ; `nouvelle-seance`, `seance-vues`, `en-direct`, `resultat` (unitaires). Les gestes communs sont dans
`tests/e2e/_seance.mjs`. `live-web.e2e.mjs` est retiré avec l'écran qu'il suivait (préparation, vue aventure, rapport) ; ce qu'il protégeait
est dans `en-direct.e2e.mjs`.

## Choix faits en L2, site et application

- **Rien ne se remplit seul.** La mission demande une distance « préremplie avec la dernière fois » dans « Terminer ». Avec un autre temps,
  elle donnerait un faux record. Elle est donc proposée en gris, et reprise d'un toucher.
- **Une mesure hors limite le dit** sous son champ. Le site la ramenait à la limite sans prévenir (dénivelé, charge, mesures du sport).
- **Un brouillon ne s'efface plus** en touchant la flèche de retour : il attend en tête de « Nouvelle séance ».
- **L'XP d'une séance non confirmée** s'écrit « 312 XP à confirmer », jamais avec un « + ».
- **La balise gagnée se valide seule**, par l'appel qui existait déjà. Si le serveur ne répond pas, rien n'est fêté et l'Aventure garde le bouton.
- **« Séance à reprendre »** : une sortie GPS n'enregistre plus hors de sa page sur le site. Elle n'est jamais dite « en cours » ailleurs.
- **Publicité (D8)** : mêmes emplacements. Le plein écran de « Terminer » ne se montrait déjà pas après un record ; il ne se montre pas non
  plus juste après une balise allumée, pour ne pas enchaîner deux écrans.
- **Missions du mode en direct.** Avant, trois missions au plus étaient proposées pendant l'effort ; les réussir donnait 5 éclats chacune et 10 de
  plus, pour les deux premières séances en direct du jour. L'écran calme de la mission n'en propose plus : une séance part « sans objectif ni
  parcours, soit exactement la valeur par défaut d'aujourd'hui ». Le règlement du serveur, l'XP et les essences ne changent pas. À revoir en
  L6 si le propriétaire veut garder ce gain, sur l'écran du résultat.
- **Une réussite d'escalade notée sans cotation** a sa ligne, « Sans cotation », et reste dans le total.
- **`/onboarding`** ouvre `/training` : le sport se choisit d'abord, « En direct » ensuite. Le reste de l'écran est en L4.

## L2, application Android et iPhone : ce qui existe

| Quoi | Où |
|---|---|
| Nouvelle séance | `screens/session/NewSession.tsx` (feuille native, route `NewSession`), `AllSportsScreen.tsx` (les 260 sports), `lib/tiles.ts` |
| Saisie | `screens/session/SessionFormScreen.tsx`, `ExerciseEditor.tsx`, `ClimbingEditor.tsx`, `lib/entry.ts`, `lib/grades.ts` |
| En direct | `screens/live/*` : un seul écran d'effort, `useOuting.ts` (GPS ou chronomètre), `Finish.tsx` (« Terminer »), `lib/directDraft.ts` |
| Résultat | `screens/session/SessionResultScreen.tsx`, `lib/result.ts`, `components/RouteTrace.tsx`, `components/BeaconMoment.tsx` |
| Feuilles sur iPhone | `ui/modalTurn.ts` : une feuille attend la fermeture de la précédente |
| Aperçu de tous les résultats | `preview/ResultCases.ts`, `#SessionResult?eventId=record`, `route`, `beacon`, `pending`, `guest`, `refused`… |

Essais : `newSession`, `tiles`, `sessionForm`, `live`, `liveIntents`, `gpsRecordScreen`, `result`, `sessionAdventureImpact`, `beaconMoment`, `beaconClaim`,
`sheetTurn`, `rootNavigation`.

## Choix faits en L2, application

- **Un seul écran d'effort** remplace les trois vues. La carte est une option ; elle s'ouvre d'office pour suivre un parcours ou revenir au départ.
- **Rien ne se remplit seul** : la dernière fois est en gris ou à un toucher, dans la saisie comme dans « Terminer ».
- **Balise allumée** : le nom du monde est sous le titre. Aucune étiquette au-dessus d'un titre (DES-09).
- **Visiteur** : son compte de découverte est connu du serveur. « 312 XP, Sur cet appareil » tant que la séance attend, puis « +312 XP ».
- **Un changement de compte ferme tout** : la pile repart de l'Accueil (`RootNavigator.tsx`).
- **Retirés du résultat** : la semaine en barres, la maîtrise, les crédits, le bloc d'aventure, le règlement affiché, « Et maintenant ».
- **Course à pied** : pas de bouton « + Dénivelé », le contrat de ce sport n'en a pas.

## L3, site : ce qui existe

| Quoi | Où |
|---|---|
| Les réponses, communes au site et à l'application | `js/core/reponses.js` : choisit les courbes selon le sport et la période, sans aucune formule nouvelle. Copie contrôlée dans `mobile/src/core/web/` |
| Ce que les trois vues partagent (filtre gardé, phrases, courbes, totaux) | `js/app/progres.js`, `css/titan/progres.css`, textes `progres` de `js/textes/fr.js` |
| Séances | `/journal` : `js/app/seances.js` (liste, recherche, archives, période), `calendrier.js` |
| Détail d'une séance | `/journal?session=…` : `js/app/detail-seance.js`, `fiche.js` ; la correction dans `corriger-seance.js`. À droite de la liste dès 1 100 px, en page ailleurs |
| Statistiques | `/stats` : `js/app/statistiques.js` ; une page par mesure à `/stats?mesure=…` ; « Comparer », « Bilan » et « Mes vues » dans `analyses.js` et `vues.js` |
| Analyse par discipline | `/stats?mesure=discipline` : `js/app/discipline.js` |
| Records | `/records` : `js/app/records.js`, une page par record |
| Prévu, réalisé, bilan de la semaine, blocs | `/prevoir`, repris tels quels. Leur nouvelle forme arrive avec le Planning, en L4 |
| « Comment sont calculés les chiffres » | `/comprendre-mes-donnees`, ouverte depuis l'Aide |

Essais : `progres`, `seances`, `fiche-seance`, `records`, `analyses`, `vues`, `discipline-analysis`, `month-report`, `week-focus` (navigateur) ;
`reponses`, `progres`, `textes-cles` (unitaires). Les gestes communs sont dans `tests/e2e/_progres.mjs`.

## Choix faits en L3, site et application

- **Une seule page d'aide pour la méthode.** `/comprendre-mes-donnees` existait déjà et expliquait la moitié des calculs. Elle reçoit les règles
  retirées des écrans ; aucune adresse n'est ajoutée ni changée.
- **« Contre N avant »** garde la règle gratuite d'aujourd'hui : quatre semaines entières contre les quatre d'avant, en 3 et 6 mois seulement.
  Ailleurs, la phrase donne une moyenne.
- **La semaine prévue et son bilan quittent Statistiques pour `/prevoir`.** Rien n'est retiré.
- **La quête de la semaine et le chapitre du monde quittent Progrès** (PRO-10). Ils restent dans l'Aventure.
- **`/carriere` mène à `/stats?periode=tout`.** L'échelle des rangs n'était que là : elle revient avec le Profil et le Carnet (L6, L8).
- **Le détail d'une séance ouvre le support** avec le sport, la date et la référence déjà écrits. L'écran, lui, ne montre plus aucune référence.
- **Archiver est immédiat**, « Annuler » est dans le message.
- **Le filtre de sport** ne s'applique ni aux Archives ni à une période ouverte par un lien.
- **Sur grand écran, `/journal` ouvre la dernière séance à droite** : la page demande donc son tracé et ses sources en arrivant.

**Essais retirés, et où est passé ce qu'ils protégeaient** : `comparison-recovery-focus`, `report-recovery-focus`, `report-pagination` → `analyses` ;
`views-recovery-focus`, `views-validation` → `vues` ; `records-detail-context` → `records` et `fiche-seance` ; `journal-calendar-filters` →
`seances` ; 34 essais de `smoke`, 15 de `b2-journal-progres-compte` et 4 de `one-seance-progres` → les nouveaux fichiers ci-dessus.

## L3, application Android et iPhone : ce qui existe

| Quoi | Où |
|---|---|
| Trois vues gardées en mémoire | `screens/progress/ProgressTab.tsx` ; le filtre commun dans `lib/progresFiltre.ts` et `Filtres.tsx` |
| Séances et calendrier | `JournalScreen.tsx`, `Calendrier.tsx`, `lib/ligneSeance.ts` |
| Détail | `screens/session/SessionDetailScreen.tsx`, `lib/detailSeance.ts` |
| Statistiques | `ProgressScreen.tsx`, `Reponse.tsx`, `lib/progresPhrases.ts` ; une page par mesure dans `MeasureScreen.tsx` ; `CompareScreen.tsx`, `DisciplineScreen.tsx`, `MomentsScreen.tsx` |
| Records | `RecordsScreen.tsx`, `RecordPageScreen.tsx`, `lib/recordPhrases.ts` |
| Pas : les sources | `screens/settings/CompteurPas.tsx`, dans Réglages |

- **« Comparer » est gratuit dans l'application**, comme avant ce lot. Il fait partie de TITAN+ sur le site, comme avant aussi.
- **Records montre un sport à la fois.** L'XP n'est plus sur les lignes de Séances, ni les crédits dans le détail.
- **Statistiques fait 1,8 écran**, pour un plafond de 2,5 dans l'application (PRO-09) et de 1,5 visé partout.

## À faire le jour de la publication

- Ajouter `reglages` et `notifications` à la liste `APP` de `tools/audit-live.mjs`. Ce contrôle interroge le **site en ligne** et se lance dès
  qu'une PR touche ce fichier : avant la publication, il échoue forcément, puisque ces deux pages n'existent pas encore sur titan-app.fr.
- Dans le même fichier, `/carriere` ne répond plus 200 mais 301 vers les Statistiques : remplacer le cas 404 par ce cas. Essayé en L3, puis
  retiré pour la même raison.

## Écarts avec les maquettes

| Écart | Raison |
|---|---|
| Points sur les courbes | Demandés par le texte de la mission |
| L2 : pas d'image d'insigne sur la balise allumée, le mot « Insigne gagné » seul | Les insignes se dessinent en L6 |
| L2 : l'icône du sport à la place du tracé quand la séance n'a pas de parcours | La maquette montre une course avec tracé |
| iPhone : la barre d'onglets est pleine au lieu d'être translucide, et le titre garde sa taille au défilement | Les deux demandent un module natif de plus et se jugent à l'œil sur un vrai iPhone, qu'aucune session n'a eu. À reprendre avec la recette sur iPhone (PLT-02) |
| Aucun autre écart connu sur la page de démonstration | Comparée à saisie, muscu, accueil-long et stats-long |

## Défauts trouvés en chemin

| Défaut | Suite |
|---|---|
| Essai Chrome Android 34 : le 25/12, ce Chrome 113 s'est arrêté devant la page nue (sans TITAN), et l'essai a compté l'arrêt comme un appui réussi. Vert à la relance | L'essai dit maintenant que Chrome s'est arrêté, montre le journal du téléphone et reprend la mesure une seule fois. Un arrêt devant une feuille de TITAN reste un échec |
| Sur Safari, la page sautait à son ancienne position quand une feuille se fermait après un changement de la page | Corrigé dans `retour.js`, avec deux essais |
| `coaching-forms.e2e.mjs` tentait de joindre la vraie base, six fois par passage. Dans les sessions d'agents, le réseau l'a refusé ; sur GitHub, il a pu aboutir | Chromium est maintenant lancé hors ligne pour tous les essais (`tools/lib/hors-ligne.mjs`), preuve dans `reseau-coupe.e2e.mjs`. WebKit n'a pas cette option : `retour.e2e.mjs` y passe par un proxy mort |
| Trouvé par la relecture du lot : le retour fermait une feuille pendant un envoi (suppression du compte, défi, partage, coaching) | Corrigé : le retour pose à la feuille la même question qu'Échap |
| Trouvé par la relecture : dans le Journal sur ordinateur, une recherche ou les archives changées avec une séance ouverte se perdaient | Corrigé : le panneau n'a plus qu'une seule étape, et l'adresse s'écrit sur celle de la page |
| Trouvé par la relecture : recharger avec une feuille ouverte remontait en haut ; après « Effacer la découverte », le retour ramenait au profil | Corrigés, avec un essai chacun |
| `accessibilite-b2.e2e.mjs` échouait par moments : la page redessinait ses plaques entre deux temps de lecture | Essai corrigé, même exigence |
| `coach-group.e2e.mjs` échouait par moments, avant comme après L0 : « Créer un groupe » répondait avant l'arrivée de la liste, et la feuille s'ouvrait sans aucun sportif à cocher | Corrigé : le bouton attend la liste. Essai ajouté, puis 20 passages sur 20 sous charge |
| Trouvé par le navigateur de GitHub, dans le nouveau code du retour : un appui juste après la fermeture d'une feuille n'enlevait que l'étape de cette feuille, et il fallait appuyer deux fois (6 fois sur 24, machine chargée ; jamais avant L0) | Corrigé dans `retour.js`, trois essais ajoutés |
| Après un rechargement, la page glissait d'une dizaine de pixels quand la police Archivo arrivait | Corrigé : la position est tenue jusqu'à l'arrivée des polices |
| Natif, plus grand texte du téléphone : « Importer » et « Composants » coupés en plein mot | Corrigé : `ButtonRow` empile les boutons, `ScreenHead` et `Txt` laissent un mot long rétrécir juste ce qu'il faut |
| Natif : le dernier point d'une courbe était rogné à droite | Corrigé dans `Charts.tsx`, avec un essai |
| Natif, plus grand texte : dans deux champs côte à côte, le point final d'une erreur restait seul sur sa ligne, et les filtres se touchaient | Corrigés dans `Controls.tsx` : `FieldRow` met les champs l'un sous l'autre, `Chip` garde son écart ; un essai chacun |
| Trouvé sur le vrai Safari d'iPhone, dans le nouveau code du retour : Safari n'y annonce jamais qu'une page va partir (`beforeunload`). Recharger avec une feuille ouverte remontait en haut, et « Se déconnecter » ou « Vider le cache » pouvaient rester sur place, le départ étant annulé par le retrait de la confirmation | Corrigé : la place se note à l'ouverture puis à chaque arrêt du défilement ; ces deux actions passent par `TitanUI.quitter()`. Trois essais ajoutés, et tous les essais du retour sont rejoués sans cette annonce (`TITAN_IPHONE=1`) |
| Sur iPhone, un appui un peu long sélectionnait le texte d'un bouton au lieu de l'actionner | Corrigé dans `composants.css`, avec un essai |
| Natif, Android : à mi-hauteur, le bouton principal d'une feuille restait sous le bord de l'écran | Corrigé dans `Sheet.tsx` ; `demonstration-android.sh` vérifie sa place, à mi-hauteur puis feuille relevée |
| Natif, iPhone, présent aussi dans `main` : les parties teintées des icônes de sport étaient pleines, et le dessin disparaissait (« Bloc », « Muscu ») | Corrigé dans `Icon.tsx` : `react-native-svg` oublie la transparence d'une couleur héritée, la couleur est donc nommée |
| Essai de base `300_zz_v2_cross_version.sql`, présent aussi dans `main` : rouge entre minuit et 1 h à Paris, car sa course « d'il y a une heure » tombait la veille du départ de l'aventure | L'essai choisit un fuseau où c'est encore le soir ; la règle du serveur est juste et n'est pas touchée |
| Essai de base `300_club_agenda.sql`, présent aussi dans `main` : rouge entre 2 h et 3 h à Paris, car la séance tombait le lendemain de la sortie du club | La séance prend l'heure de la sortie. Les 165 essais SQL sont ensuite passés à toutes les demi-heures d'une journée |
| Parcours Android `02-progress-adventure`, même cause : à 0 h 25, une course de 30 minutes « maintenant » commence la veille | `run-emulator.sh` donne au téléphone un fuseau où c'est encore le soir |
| HD3-ENT-04, présent aussi dans `main` : à la première visite, le bandeau de mesure d'audience recouvre le premier sport de `/sports` sur téléphone. Selon les polices, `seo-render.e2e.mjs` passait ou échouait | Le bandeau se refait en **L9**. D'ici là, le contrôle juge le bouton après défilement : couvert malgré tout, il bloque (P1) ; couvert seulement au premier regard, il est noté (P2, `render-cta-first-view`) |
| `csp-browser.e2e.mjs` échouait par moments (3 fois sur 28, machine chargée) : le serveur d'essai fermait une connexion inactive au moment où l'essai la réutilisait, et l'essai taisait l'erreur | Corrigé dans `tools/serve-public.mjs`, puis 32 passages sur 32 |
| L6 : une lecture tardive effaçait le message d'erreur d'une feuille ouverte (défi, club) | Corrigé : la feuille ne se redessine que si son contenu change, et garde le refus affiché |
| L6 : toucher le sport déjà choisi vidait l'objectif du défi ; son propre portrait n'arrivait pas | Corrigés |
| L4, trouvé par la relecture, dans la feuille « Prévoir » : « chaque semaine » effaçait sans le dire la séance habituelle du même jour ; deux appareils ou un nouveau programme pouvaient effacer une séance prévue une seule fois ; « Répéter chaque semaine » était proposé dans une semaine de programme, où il ne changeait rien ; « Ignorer », « Retirer » et « C’est celle-ci » ne s'annulaient pas | Corrigés dans `week-plan.js` et `prevision.js` : une séance prévue à la main a sa propre place (`weeks[lundi].poses`), et chaque décision reste attachée à la sienne. Aucun planning existant ne se lit autrement : comparaison au hasard avec l'ancien module, plus de 11 000 plannings, aucune différence. Le rappel de l'application lit maintenant ce que le Planning montre |
| L4, trouvé par la relecture : une séance du soir ne comptait que le lendemain sur l'Accueil de l'application ; un carnet ou des objectifs illisibles donnaient un squelette sans fin ou l'écran d'un débutant ; « Bravo » pouvait retirer un bravo déjà donné ; une cible à virgule était arrondie ; un objectif en jours comptait deux fois un jour déjà fait ; un écart nul se disait « en retard » ; le mois n'avait ni la ligne du lundi, ni la pause | Corrigés, un essai chacun, vu en échec avant |
| Essais : après minuit, une séance de 44 minutes a commencé la veille, et TITAN dit « hier » avec raison ; le vendredi, la semaine compte une séance de plus. Douze parcours supposaient « aujourd'hui » ou un jeudi | Chaque parcours part du même instant, le 24/12/2026 à midi, à Paris, dans l'essai et dans la page (`_no-consent-banner.mjs`). `INSTANT_ESSAI=2026-12-28T00:20` le rejoue un autre jour |
| Essais sur émulateur Android : autour de minuit, le fuseau écrit juste avant le redémarrage d'Android se perdait, et la première balise ne s'allumait pas | `run-emulator.sh` le règle après le redémarrage et le relit ; un mauvais fuseau arrête l'essai |
| Essais : recharger une page dans la milliseconde où une feuille se ferme. La feuille retire son entrée par un retour dans l'historique, et le navigateur abandonnait le rechargement (un parcours GPX, une fois sur GitHub, reproduit ici) | `reload` et `goto` attendent la fin de ce retour (`_no-consent-banner.mjs`, preuve dans `reseau-coupe.e2e.mjs`). Une personne ne peut pas aller si vite |
| Essais : après la fusion de L10, le parcours du navigateur a échoué deux fois sur GitHub, sur une version sans changement du site. Un fichier relu par le navigateur se perdait quand la page se fermait (`portes`) ; la séance du coach arrive juste après le reste de la semaine (`planning`). D'autres essais lisaient l'écran entre la fermeture d'une feuille et son retrait | Lecture commune hors du navigateur (`_completer.mjs`) et attente commune (`_no-consent-banner.mjs`), prouvées dans `reseau-coupe.e2e.mjs`. Méthode à garder : rejouer la suite sur une copie de `dist/` où l'événement « close » d'une feuille est traité 100 ms plus tard ; elle a montré quatre autres essais trop pressés, corrigés |
| Contrôle « Chrome Android 36 » : trente minutes sans rien dire, puis arrêté par GitHub. Playwright lance Chrome sur le téléphone et attend sa réponse sans aucune limite ; Chrome avait démarré, sans jamais répondre | Chaque attente a sa limite et dit où elle s'est arrêtée (`tests/mobiles/releve.mjs`, `borner`). Un démarrage muet est décrit, puis repris une seule fois, avant toute page de TITAN ; plus loin, c'est un échec |
| Contrôle « Chrome Android 34 », le 26/12 : Chrome arrêté au démarrage. Sur l'émulateur à peine allumé, il a mis plus de cinq secondes à répondre ; Android l'a jugé bloqué et, sans fenêtre à montrer (notre réglage du 25/12), l'a arrêté dix secondes après | L'essai attend que Chrome soit à l'écran et ouvre une page vide, puis lit le journal d'Android : un blocage à ce moment est décrit et repris une seule fois, avant toute page de TITAN (`sansBlocage`). Plus tard, il reste un échec |
| Contrôle « Chrome Android 36 », le 26/12 : un « retour » sans effet sur l'écran complet. La capture montre l'historique de Chrome (« Show full history ») par-dessus la page : le téléphone, très lent, avait pris l'appui précédent pour un appui long | L'essai règle le téléphone pour qu'un appui long dure cinq secondes. TITAN n'a rien à changer |
| Contrôle « Chrome Android 34 », le 27/12 : Chrome disparaît au milieu de l'essai. Sur un téléphone neuf, les services Google redémarrent une fois, 47 à 69 secondes après leur départ (huit téléphones simulés sur huit) ; Android arrête avec eux les applications qui s'en servent, et Chrome 113 y prend ses polices. L'essai passait quand il finissait avant | L'essai commence après ce redémarrage (`servicesRedemarres`) et, en cas d'échec, montre d'abord qui Android a arrêté et pourquoi. Attendre que le téléphone se dise au repos ne suffit pas : le redémarrage arrive souvent après. TITAN n'a rien à changer |
| Parcours, lot 10, le 27/12 : « panne du serveur » sur le profil. L'horloge simulée sautait dix secondes d'un coup, plus que les huit secondes laissées au serveur pour répondre ; le site prenait alors son autre chemin, et l'essai attendait le premier | L'essai avance seconde par seconde et laisse arriver les réponses en route (`carnet-leger.e2e.mjs`). La page se remettait seule dans tous les cas |
| Parcours, lot 7, le 26/12 (vu sur la demande 216) : au changement de compte, quatre lignes de l'Aventure encore là. TITAN les avait bien effacées ; une lecture normale du compte, encore en route, les a remises à bon droit, car l'essai n'avait changé que le propriétaire du relevé | L'essai laisse finir cette lecture d'abord. Sans la vérification du propriétaire dans `aventure.js`, il échoue toujours |
| Parcours, lot 8, le 26/12 (vu sur la demande 216) : « le serveur local a démarré » en échec après dix secondes. Le port, tiré au hasard, servait déjà | Le système choisit le port et `tools/serve-public.mjs` l'annonce |
| Tests de l'application : « retirer une note » (`coachCycles`) a échoué sur GitHub, sans défaut de l'application. Tant qu'un élément est encore là, `expect(élément).toBeNull()` écrivait toute la structure de l'écran dans son message : plus d'une seconde par question, et l'attente de 5 secondes expirait. Le modèle existe 39 fois, dans 29 fichiers | L'échec nomme l'élément en une ligne, la règle ne change pas (`mobile/jest.setup-attentes.js`, prouvé par `attentes.test.tsx`). L'essai passe de 8 s à 1,7 s sur une machine chargée |
| Essais du Planning : sur un appareil neuf, la réponse « as-tu un coach ? » arrive après l'affichage et remplace les jours, une fois. Un essai qui lisait la couleur d'un jour à cet instant lisait un élément déjà remplacé (`planning`, DES-01) | L'ouverture d'un compte attend cette réponse, pour tous les essais (`_progres.mjs`, `coachSu`). Vu en échec, puis en réussite, sur une copie où les jours sont remplacés toutes les 10 ms jusqu'à la réponse : 322 essais sur 322 |
| Site, « mouvement réduit » : chaque changement de style arrivait une image trop tard (un soixantième de seconde). La règle commune donnait une transition de 0,01 ms à toutes les propriétés, et une transition, même si courte, garde l'ancienne valeur jusqu'à l'image suivante. Vu par `navigation` (NAV-20) : la flèche de retour était là, sa place pas encore | La transition dure 0 s (`css/ascension.css`). Aucun script n'attend la fin d'une transition. Preuve : l'essai « mouvement réduit » de `navigation.e2e.mjs`, vu en échec puis en réussite |
| Site, fichier GPX perdu sans message : la page se redessine quand le journal ou les réglages du serveur arrivent, et remplaçait le champ de fichier. Un fichier choisi à cet instant partait dans un champ qui n'existait plus (16 fois sur 40 sur une machine surchargée). Venu du lot L2 pour la saisie ; déjà dans `main` pour « Mes parcours » | `TitanUI.redessiner(el, html)` (`js/ui/base.js`) garde les champs de fichier : à utiliser pour tout écran redessiné qui en contient un. Deux essais avec la vraie fenêtre de choix, vus en échec puis en réussite (`gpx-analysis`, `routes-library`) |
| Essai de l'Aventure « première visite à 1440 × 900 » (1 échec sur 1 900 sur GitHub, vu par la PR 189) : il marquait un monde comme terminé en mémoire seulement. Sans compte, la page relit l'état de l'appareil 150 ms après l'ouverture ou une mise à jour du journal, et effaçait cette modification. Le site n'est pas en cause : chaque action y est enregistrée sur l'appareil avant d'être affichée | Le monde fini est écrit sur l'appareil, puis relu comme par le site ; l'essai vérifie en plus qu'il reste terminé après une autre relecture. Preuve, sur une copie où cette relecture revient toutes les 20 ou 60 ms : 22 échecs sur 24 avant, aucun après |
| Essai de l'Accueil « les séances sans compte se lisent après les règles de l'aventure » : même origine. La relecture normale de la page arrivait après la demande de l'Accueil, et le faux moteur de l'essai ne répondait qu'à la dernière demande | Il répond à toutes. L'Accueil doit toujours attendre l'aventure pour proposer les séances à réunir. Sur la même copie : 10 échecs sur 12 avant, aucun après |
| Essais du partage d'une séance et du coaching (`moment-share-session`, `coaching-forms`, `coaching-context`) : ils comptaient les lectures de la session, ou ne libéraient que la dernière. L'Aventure lit aussi la session quand elle se met à jour | L'essai du partage se règle sur la demande elle-même, et chaque lecture retenue reçoit sa réponse. Avec une relecture forcée toutes les 40 ms : 48 sur 50 avant, 50 sur 50 après. Si le site cessait d'imposer le jeton de l'auteur, l'essai du partage le signalerait toujours (vérifié) |
| Essai `resultat.test.mjs` : il serait tombé tout seul le 23/01/2027, trente jours après la date écrite dedans | Il vit maintenant à une date fixe. Vérifié avec une horloge simulée jusqu'en 2029. Les essais de base qui dépendaient de l'heure ou du dimanche sont corrigés par la #198 |
| Essai du bravo sur l'Accueil : il tombait au hasard. Il datait les partages un par un, et une milliseconde d'écart changeait leur ordre | Les partages gardent l'ordre du serveur, une minute entre chacun. Vérifié avec une horloge qui avance à chaque lecture |
| Méthode : la suite complète lancée ici sur une machine surchargée (quatre fichiers à la fois, deux boucles vides) trouve les essais fragiles avant GitHub : 1 896 sur 1 898 le 25/12/2026. Chaque échec se lit d'abord comme un défaut possible du site | `journal-long-duration` attend la copie entière de l'appareil ; l'autre échec était le fichier perdu, ci-dessus |
| L4, trouvé par le parcours sur émulateur : dans l'application, le nombre de séances en attente, sur l'onglet Progrès, se voyait sans être annoncé par un lecteur d'écran | Corrigé : le nom de l'onglet le dit. Le parcours hors ligne suit le nouvel Accueil, où la séance dit elle-même « Sur cet appareil » |
| L4 : à 320 px, la date d'une autre semaine passait sous « Aujourd'hui » | Corrigé dans `planning.css`, avec un essai |
| L7 : sur Profil, le bouton de partage glissait parfois sous la cloche. Une zone vidée, affichée, puis remplie garde l'ancien style quand une règle `:not(:empty)` et une règle `:has()` la visent ensemble : 250 fois sur 250 dans Chrome 141, une fois la suite d'événements connue | La règle ne dépend plus du vide. Les autres règles `:empty` de l'Accueil, du Planning, de Progrès et de Communauté sont contrôlées une à une : aucune n'est touchée |
| L4 : à 320 px, « Communauté » pouvait passer à la ligne et sortir de la barre du bas, selon la version de Chrome | Corrigé ; l'essai passe avec Chrome 141 et avec la version de Playwright |
| Contrôles sur téléphone : une lecture coupée au départ de la page comptait comme une erreur (moteur de Safari) ; un autre onglet pouvait être devant (Chrome Android) | Les essais distinguent ces deux cas ; rien n'est ignoré d'autre |

| L1, trouvé par les deux relectures : vingt et un défauts, dont le lien du mot de passe depuis Réglages (il ne s'ouvrait que dans le navigateur qui l'avait demandé), la question de fréquentation sous une feuille (impossible d'y répondre), et un lien qui fermait une saisie dans l'application | Corrigés, avec un essai vu en échec d'abord. L'invitation après un partage, sur iPhone, attend un essai sur un vrai téléphone |
| `smoke.e2e.mjs` (« cache confirmation ») échouait par moments : le navigateur annonce la fermeture d'une fenêtre un instant après, et l'essai la rouvrait avant | Essai corrigé, cause prouvée : 0 fenêtre dans la même tâche, 1 après 50 ms |
| `run-emulator.sh` installait TITAN avant que le téléphone virtuel ait fini de redémarrer | Le script attend le vrai redémarrage |
| L2, trouvé par les essais : « Recommencer » disparaissait d'un brouillon retrouvé ; une correction déjà commencée reposait une question ; une page pouvait rester « en chargement » ; « Terminer » se refermait quand le doigt se levait (Chrome 141) | Corrigés, avec un essai chacun |
| L2, trouvé par la relecture : une séance en direct oubliée depuis plus de deux jours bloquait « Démarrer » ; « Terminer » refermée pendant l'envoi perdait le résultat et le règlement ; ce qui y était tapé ne se gardait pas ; « Retirer les non cochées » vidait l'écran avant l'enregistrement ; une réussite d'escalade sans cotation s'effaçait ; quatre défauts plus petits | Corrigés, avec un essai vu en échec d'abord. Le défaut d'escalade l'est aussi dans l'application |
| L2, trouvé par le parcours sur émulateur : dans l'application, le brouillon restait sur l'Accueil après « Ce sont deux séances », ou si l'on enregistrait avant que la dernière frappe soit écrite | Défaut déjà présent dans l'application publiée ; corrigé dans `drafts.ts` et `SessionFormScreen.tsx`, essais ajoutés |
| L2, trouvé par le parcours sur émulateur : sur Android, taper « 20 » dans la durée donnait « 0 ». Le champ sélectionnait encore son texte après le premier chiffre | Défaut du nouveau champ, jamais publié ; corrigé dans `Controls.tsx`. Deux essais ajoutés, et le parcours relit maintenant la durée tapée |
| L2, trouvé en vérifiant les chiffres du rapport : `pnpm test` suit une liste écrite à la main dans `package.json`, et quatre fichiers d'essais n'y étaient pas. Ils passaient ici et ne tournaient pas sur GitHub | Liste complétée ; `tests/essais-listes.test.mjs` échoue dès qu'un fichier d'essais manque |
| L3, trouvé par les deux relectures, site : le total des pas d'un compte pouvait s'afficher pour un autre ; une feuille restait ouverte et des chiffres restaient affichés pendant un changement de compte ; une correction acceptait « 5O » à la place de 50 ; un lien vers le bilan du mois ouvrait une feuille vide avant l'arrivée des séances ; `/stats` ne disait ni l'attente ni l'échec ; le clavier ne changeait pas la période à partager ; la régularité comptait des semaines d'avant la première séance ; sept défauts plus petits | Corrigés, avec quatorze essais vus en échec sur l'ancien code |
| L3, trouvé par les relectures, application : une question s'ouvrait par-dessus une feuille (iPhone la perd) ; les records d'un bilan annuel ne regardaient que l'année ; un rappel et une notification ouvraient l'ancien écran ; Séances et Comparer restaient blancs sans rien à montrer ; huit défauts plus petits | Corrigés, avec un essai chacun |
| L3, trouvé par la suite complète : la page « Pas » attendait les séances, alors qu'elle n'en a pas besoin. Si elles n'arrivaient jamais, elle restait vide | Corrigé : elle se dessine dès que le compte est là. L'essai existait (`steps-card`) et l'a vu |
| L3 : le temps total des Statistiques comptait des durées estimées sans le dire | La phrase le dit : « 2 séances, 1 h estimées, faute de durée notée ». Le calcul n'a pas changé |
| L3 : l'ancienne page Records datait un record du **dernier** jour où il était égalé | Elle le date du jour où il est tombé. Les valeurs ne changent pas |
| L4, trouvé par le parcours sur émulateur : dans l'application, le nombre de séances en attente se voyait sur l'onglet Progrès sans être annoncé par un lecteur d'écran | Corrigé (`Tabs.tsx`, essai `b2Tabs`) ; le parcours `03-offline` lit le nouvel Accueil |
| Essais : chaque soir de 22 h à minuit UTC, un essai du Carnet calculait la veille d'une date que la page affichait juste | L'essai et la page vivent à l'heure de Paris (`_no-consent-banner.mjs`), et `reseau-coupe.e2e.mjs` le prouve |
| Ancienne page Communauté : quand le navigateur annonçait l'ancre en retard, elle reprenait le clavier à une personne déjà entrée dans la partie | Corrigé dans L5 ; L6 a remplacé la page |
| Essais : le fil de la Communauté se redessine quand son propre portrait arrive ; un essai tenait l'ancien article | Lu en une fois (`communaute.e2e.mjs`) |
| Présents aussi dans `main` : « Refaire » recopiait l'ancien ressenti ; « Vider le cache » effaçait une séance en direct en cours, une sortie GPS et une récompense en attente ; « Vider le cache » et « Se déconnecter » effaçaient un point ou un parcours jamais parti au serveur | Corrigés en **L10**, avec un essai chacun (`reglages.js`, `uniques()`) |
| Présent aussi dans `main`, laissé tel quel : deux onglets ouverts sur la même séance en direct s'écrasent | À reprendre après la publication |
| Présent aussi dans `main`, laissé tel quel : quand le serveur retire la connexion sans que la personne l'ait demandé, `titanEndLostSession` (`js/state.js`) efface un point ou un parcours jamais parti | La mission interdit de changer ce fichier. À reprendre après la publication |
| Présent aussi dans `main` : « Préférences locales à vérifier » s'affichait sans rien à décider : pendant l'envoi d'un réglage, après une page quittée avant la réponse du serveur, ou avec plusieurs onglets ouverts. Dans les deux derniers cas, les réglages suivants ne partaient plus | Corrigé (PR 196 : `js/state.js`, 5 lignes ; `profile-sync-backoff.test.mjs`, `profile-sync.e2e.mjs`). Ce fichier est protégé par la mission : le propriétaire a donné son accord écrit le 26/12/2026 pour la fusion dans `design/hd3` |
| L10, trouvé par la relecture finale : à 200 %, « Maintenant » couvrait « Hier » dans la feuille Quand, et « Arrêter » se coupait dans la séance en direct. Les essais ne touchaient ni la saisie ni une séance commencée | Corrigé (`seance.css`) ; les essais ouvrent maintenant les feuilles de 46 écrans et démarrent une séance |
| L10, trouvé en relisant le retrait des « · » : le nom d'un groupe écrit par le coach perdait le sien, et le nom de l'athlète pouvait être traduit sur l'image partagée de l'application (ancien défaut) | Corrigés : seules les phrases de TITAN sont récrites, un nom s'affiche comme il a été tapé |
| Mots allemands trop longs pour leur place : « Ausstehend » (Communauté, 320 px), « Obsidianschmieden » (Aventure, 360 et 390 px) | À reprendre avec leurs écrans, en **L4** et **L5** |
| Essais SQL : une validation attend le disque et rien ne peut l'interrompre. Un disque arrêté une dizaine de secondes sur la machine de GitHub faisait rougir un essai de concurrence juste (28/12, `test-support-concurrency.py`) | La base jetable n'attend plus le disque. Un seul fichier la démarre, `tools/db/throwaway-postgres.sh` : il refuse tout ce qui n'est pas un dossier `/tmp/titan-pg…` qu'il a créé lui-même (`base-jetable.test.mjs`) |
| Essais : un lot de parcours restait muet jusqu'à sa limite de 25 minutes (lot 8, 28/12). L'essai du catalogue retenait un script et attendait `document.fonts.ready`, que Chrome 141 garde parfois jusqu'à la fin du chargement | L'essai attend la police elle-même. Bloqué 4 fois sur 24 avant, 0 sur 201 après. **Ne jamais attendre `document.fonts.ready` quand l'essai retient une réponse** |
| Essais : « composer » (Laboratoire) lisait le titre dès le changement d'adresse, un instant avant l'écran | L'essai attend le titre. 10 rouges sur 54 avant, machine chargée ; 0 sur 81 après |
| Essais SQL : `300_community_crew.sql` cherchait le nom « Q4 » dans toute la réponse, où le code d'invitation tiré au sort peut le contenir (vu par F21 : G-KQ4KW6) | Cherché comme mot entier. Quatre codes piégés passent, trois fuites écrites exprès rougissent. Les 210 autres essais SQL relus : aucun autre cas. **Un nom court d'essai se cherche comme mot entier (`\m…\M`)** |
| Essais : « aucune position ne reste » se cherchait aussi dans l'heure gardée à côté (`laboratoire-donnees.test.mjs`, vu : 1798445001698 contient 4500 ; `sortie-gps.e2e.mjs`, « 37.750 » passe pour une longitude) | L'heure est mise à part, tout le reste est cherché comme avant. **Une suite de chiffres ne se cherche jamais dans un texte qui contient une heure, un identifiant ou un code** |
| `tools/db/v2-replica-rehearsal.sh`, qu'aucun contrôle ne lançait, ne connaissait pas ce qu'ajoutent v2-26, v2-27, v2-30 et v2-34 : rouge, sans aucune perte | À jour, et lancée par le contrôle « Retours arriere des paquets ». Les anciennes mesures des sports sont comparées une par une. **Un nouveau paquet qui ajoute une règle ou un réglage la fait rougir : le message dit quelle liste compléter** |
| F21 : le site refusait son propre export « toutes mes données » (« Ce JSON ne contient pas de séances »). L'application, elle, le relisait | Corrigé, sans drapeau, avec un essai (`history-migration.test.mjs`) |
| F21, trouvé en lisant les 98 fonctions de la base qui lisent les séances. Trois endroits comptent aussi une séance importée d'un ancien fichier : la carte publique, le total de séances montré aux amis, et le critère des pionniers. Déjà vrai pour tout import CSV | Laissés tels quels. Un carnet n'y donne rien de plus qu'un import ordinaire. À décider avec leurs écrans |

## Ce que font les navigateurs seuls (mesuré sur une page nue, sans TITAN)

- **Chrome 113 sur Android 14** (2023) : devant toute boîte de dialogue ouverte, le premier appui sur « retour » se perd. Il en faut deux.
  Sur **Chrome 133**, un seul suffit. `chrome-android.mjs` mesure la page nue d'abord et n'accepte jamais plus d'appuis pour TITAN.
- **WebKit de Playwright** : toute navigation après « retour » puis « avancer » se fige, même sur une page nue. WebKitGTK 2.50 et 2.52 le
  font dix fois sur dix. Les essais ne mêlent donc pas « avancer » et rechargement.
- **Safari** remet la page à sa place pendant qu'elle s'allonge, et s'arrête si l'historique bouge. `retour.js` retient donc lui-même la
  position quand on recharge avec une feuille ouverte.
- **Deux reculs dans la même instruction** : le moteur de Safari les fond en un seul, même sur une page nue ; une tâche plus tard, les deux
  comptent. Un essai qui simule un appui rapide laisse donc passer au moins une tâche.
- **Chrome Android, premier lancement** : il montre parfois sa grille d'onglets à la place de la page, et le premier « retour » ferme cette grille.
  `chrome-android.mjs` attend donc de voir la barre d'adresse avant d'appuyer.
- **Safari dans un simulateur neuf** : il s'ouvre pendant que l'iPhone finit de s'installer, et `safaridriver` abandonne au bout de trente
  secondes. `safari-ios.mjs` lui fait d'abord charger une page vide, puis essaie six fois avec un pilote neuf.
- **`safaridriver` sur iOS 26 oublie le défilement** : l'appui tombe plus haut, d'autant de points que la page a défilé. `safari-ios.mjs` fait
  noter à la page où chaque appui arrive, corrige l'écart mesuré et ne compte que les clics reçus. Un appui trop long y sélectionne du texte.
  Il garde aussi pour lui le dernier temps d'un geste : le doigt restait posé jusqu'à l'appui suivant. L'essai finit donc par une pause, puis
  relâche tout (`DELETE /actions`).
- **Machines Mac de GitHub** : il en manque souvent. Un contrôle iPhone « annulé » après quinze minutes n'a rien testé ; relancer le contrôle
  (`gh api -X POST repos/…/actions/runs/<exécution>/rerun-failed-jobs`), sans nouvel envoi.
- **Safari sur iPhone et iPad n'envoie jamais `beforeunload`.** Un script qui change de page depuis une feuille passe toujours par
  `TitanUI.quitter(() => …)`. Depuis iOS 26.2, l'interface `navigation` protège aussi un oubli ; avant, rien ne le fait.
- **Chrome 161 et les transitions entre pages** : la page qui n'accepte pas les transitions reçoit maintenant elle-même le refus du navigateur, comme
  une erreur (200 fois sur 200 ; jamais avec Chrome 141). `passage.js` y répond ; une page ouverte par un essai le charge donc, démonstration comprise.
- **Entrées sans toucher** : les navigateurs sautent une étape d'historique ajoutée sans geste. Un essai doit donc toucher la page avant.
- **Chrome 141 se bloque parfois tout seul pendant l'ouverture d'une page** : `page.goto` attend trente secondes et la page ne répond plus. Vu quatre
  fois en deux jours sur GitHub, puis saisi trois fois sur 81 000 ouvertures de `/journal`. Zéro processeur consommé, aucun script de TITAN sur la
  pile : le fil principal attend la fin d'un affichage (`cc::LayerTreeHost::WaitForCommitCompletion`), pendant que les trois fils de travail
  attendent ce fil principal pour vider la mémoire (`v8::internal::CollectionBarrier::AwaitCollectionBackground`). Rien à corriger dans
  TITAN. Les essais utilisent depuis Chrome 161 (Playwright 1.66.1) : aucune page figée sur 139 398 ouvertures, là où Chrome 141 en aurait donné cinq
  environ (Chrome 159 : aucune sur 24 645). C'est très probable, pas certain : si un essai dit encore « page muette », rouvrir la question.

## Reprendre le travail

1. Lire ce fichier, puis la section du lot dans la mission.
2. `pnpm install`, puis `pnpm test`. **`pnpm test` et `pnpm run build` reconstruisent `dist/`** : ne pas les lancer pendant les parcours navigateur.
   Le plus sûr est de jouer les parcours dans une copie : `git worktree add --detach <dossier>`, lien vers `node_modules`, construction, essais.
3. Navigateur local : `PW_CHROMIUM=/opt/pw-browsers/chromium` et `--import ./tests/e2e/_no-consent-banner.mjs`.
4. Démonstration Web : `PORT=4173 node tools/local-static-server.mjs`, puis `/design/demonstration/index.html#<espace>/<vue>`, avec
   `qg`, `seance`, `progres`, `aventure`, `cercle` ou `profil`, et `commandes`, `contenu` ou `graphiques`.
   GitHub utilise le Chrome que Playwright 1.66.1 télécharge, la version 161.0.8219.4. Une autre version peut cacher un défaut ou en inventer un. Prendre
   la même dans `storage.googleapis.com/chrome-for-testing-public/161.0.8219.4/linux64/` : `chrome-headless-shell-linux64.zip` pour `PW_CHROMIUM`, et
   `chrome-linux64.zip` pour `PW_CHROMIUM_COMPLET`, dont l'essai du bouton Retour (`entree.e2e.mjs`) a besoin.
5. Safari peut se vérifier sans Mac avec WebKitGTK (`apt install webkit2gtk-driver xvfb`) ; la preuve qui compte reste `web-mobiles.yml`,
   sur le simulateur d'iPhone.

6. `coach-group.e2e.mjs` réécrit `docs/v196/*.png` : `git checkout -- docs/v196` avant de valider.
7. **Parcours sur émulateur (`mobile/e2e/*.yaml`)** : le composant de texte commun met une espace insécable devant « ? », « : » et entre un nombre et son
   unité. Un parcours écrit `.{1,2}` à cet endroit ; `maestroFlows.test` le vérifie sans émulateur. Android et iPhone se lancent aussi seuls :
   `gh api -X POST repos/<dépôt>/actions/workflows/android-native.yml/dispatches -f ref=<branche> -f 'inputs[signing]=throwaway' -f 'inputs[ads]=off'`.
8. Photos natives : elles sont écrites dans le journal des contrôles « Android natif » et « iOS natif » (`mobile/e2e/captures-dans-le-journal.py`).

## Preuves de L0

Version `b310e28f`, sur GitHub, le 24/12/2026 : tous les contrôles verts.

| Contrôle | Résultat |
|---|---|
| Tests unitaires, application | 1 503 et 1 862, aucun échec |
| Parcours navigateur | 1 453, aucun échec |
| Moteur de Safari | 66, puis 48 en imitant l'iPhone, aucun échec |
| PLT-01 sur Chrome Android (deux versions) et Safari iOS (simulateur) | Réussi |
| Applications Android (émulateur) et iPhone (simulateur) | Réussi, photos regardées |
| Bouclier SEO | P0 0, P1 0 |

## Preuves de L1

Version `2db16003`, sur GitHub, le 24/12/2026 : tous les contrôles verts. L'envoi suivant ne change que ce document et des images.

| Contrôle | Résultat |
|---|---|
| Tests unitaires, application | 1 525 et 1 972, aucun échec |
| Parcours navigateur | 1 482, aucun échec |
| Moteur de Safari | 66, puis 48 en imitant l'iPhone, aucun échec |
| Retour sur Chrome Android (deux versions) et Safari iOS (simulateur) | Réussi |
| Application Android sur émulateur, cinq parcours avec une copie locale du serveur | 5 sur 5 |
| Application iPhone sur simulateur | Lancement réussi, photos regardées |
| Base : migrations et essais SQL sur une copie vide | Réussi, aucune migration ajoutée |
| Bouclier SEO | P0 0, P1 0 |

Images avant et après : `captures/l1/`. Celles de l'application viennent d'un rendu de contrôle dans un navigateur, pas d'un téléphone.

**Deux critères restent ouverts, à faire avant la publication** (section 11 de la mission) :

- PLT-02 : la recette sur un iPhone réel (glissé retour, feuille, clavier, zones sûres). Seul le simulateur a été utilisé.
- NAV-07 : une personne à qui l'on demande « tes statistiques de course » y arrive en deux touchers, sans hésiter.

La barre iOS translucide et le grand titre qui se réduit ne sont pas faits : ils demandent un module de plus (`expo-blur`). Décidé en L10 : pas ajoutés, voir « Écarts avec les maquettes ».

## Preuves de L2

Version `9dda92ea`, sur GitHub, le 24/12/2026. L'envoi suivant n'ajoute que quatre fichiers à la liste de `pnpm test`, un contrôle de cette
liste et ce document.

| Contrôle | Résultat |
|---|---|
| Tests unitaires : site, puis application | 1 582 sur 1 582 et 2 064 sur 2 064 |
| Parcours navigateur, Chrome 141 | 1 525 sur 1 525 |
| Moteur de Safari | 66 sur 66, puis 48 sur 48 en imitant l'iPhone |
| Retour sur Chrome Android (deux versions) et Safari iOS (simulateur) | Réussi |
| Application Android sur émulateur, avec une copie locale du serveur | 5 parcours sur 5 |
| Application iPhone sur simulateur | Lancement réussi |
| Base : migrations et essais SQL sur une copie vide | Réussi, aucune migration ajoutée |
| Bouclier SEO | P0 0, P1 0 |

Images avant et après : `captures/l2/`. Celles de l'application viennent d'un rendu de contrôle dans un navigateur, pas d'un téléphone.

**À faire sur de vrais téléphones, avant la publication** : le GPS, la voix, le service Android pendant une sortie, le clavier, l'enchaînement
des feuilles sur iPhone.

## Preuves de L3

| Contrôle | Résultat |
|---|---|
| Tests unitaires : site, puis application | 1 641 sur 1 641 et 2 165 sur 2 165 |
| Parcours navigateur, Chrome 141 | 1 470 sur 1 471 ; l'échec était un vrai défaut, corrigé (ligne suivante), puis les deux fichiers concernés rejoués : 26 sur 26. La suite entière est rejouée par GitHub sur la version finale |
| Requêtes au serveur, six pages | Autant qu'à la fin de L2, une de moins sur Statistiques |
| Carnet de 10 000 séances, réseau faible (`bench-web.mjs`) | La première ligne arrive en 2 s ; une vieille séance s'ouvre en 0,4 s |
| Bouclier SEO, audit, types | Verts, P0 0, P1 0 |
| Moteur de Safari, la liste après un retour | Un échec sur GitHub : l'essai mesurait la place avant que l'outil fasse défiler la page (le bandeau de consentement couvrait la ligne). Rejoué hors ligne avec WebKitGTK : 511 px avant, 511 px après. L'essai mesure maintenant la place au moment du toucher |
| Safari iPhone, « Un écran complet » (PR 175, 26/12/2026) | Un échec sur 24 passages terminés : l'appui tombait 40 points trop haut, sur « Une feuille ». Le pilote de Safari se sert du défilement affiché, en retard sur la page que l'essai venait de déplacer de 190 à 150. Reproduit avec un faux pilote. La page ne bouge plus avant cet appui, et une capture d'écran attend l'affichage avant chaque appui. Le site n'est pas en cause |
| Règles de style retirées après la suite complète | Trente écrans comparés au pixel, avant et après : aucune différence |

Images avant et après : `captures/l3/`. Celles de l'application viennent d'un rendu de contrôle dans un navigateur, pas d'un téléphone.

## Preuves de L5

Suites jouées sur la version réunie avec L3 et L7.

| Vérification | Résultat |
|---|---|
| Tests de l'application | 2 236 sur 2 236 |
| Tests du site | 1 666 sur 1 667. Le rouge venait des anciennes règles de style de l'Aventure, qui citaient une couleur disparue : elles sont retirées, l'essai passe |
| Parcours dans le navigateur | 1 555 sur 1 557, puis les deux rouges corrigés et rejoués. Un message court restait affiché sous une souris immobile et couvrait un bouton : défaut réel, corrigé. L'essai de l'aide hors ligne comptait les questions avant l'arrivée de la page entière : il l'attend. La suite est rejouée en entier par GitHub sur la version finale |
| Lectures au serveur, `/adventure` | 28 avant, 19 après |
| Règles de style des anciens écrans Aventure, Profil et Atelier | 2 100 lignes retirées ; quatorze pages comparées au pixel sur téléphone et ordinateur, avant et après : aucune différence due au style |
| Images avant et après | `captures/l5/` |

Pas vérifié ici : la carte sur un vrai téléphone (fluidité, retour tactile), le départ de l'aventure avec un vrai compte.

## Preuves de L7

| Vérification | Résultat |
|---|---|
| Parcours dans le navigateur | 1 516 sur 1 517. Le rouge était l'essai de la limite de 2,5 secondes : son horloge simulée avançait toute seule entre deux gestes. L'horloge est maintenant arrêtée pendant la mesure, et l'essai passe trois fois de suite sur la machine chargée |
| Tests de l'application | 2 203 sur 2 203 |
| Lectures au serveur | Profil 19 puis 18, Statistiques 15 puis 14, Personnaliser 20 et 20, Aide 0 |
| Référencement | P0 0, P1 0 |
| Images avant et après | `captures/l7/` |

Pas vérifié ici : l'offre TITAN+ avec un vrai compte Google Play ou App Store, la feuille « Choisir les chiffres » de l'application en photo.

## Preuves de L6

| Vérification | Résultat |
|---|---|
| Parcours dans le navigateur | 1 580 sur 1 584, puis les quatre rouges corrigés et rejoués avec leurs voisins (253 sur 253). L'un était un vrai défaut : une lecture tardive effaçait le message d'erreur d'une feuille ouverte. Les trois autres allaient plus vite que la page : appui sous la barre du bas, réponse donnée avant l'enregistrement, bouton couvert par un message court |
| Tests de l'application | 2 259 sur 2 259 |
| Tests du site | 1 667 sur 1 667 |
| Lectures au serveur | `/social` 23 puis 13, `/aujourdhui` 21 puis 17 |
| Images avant et après | `captures/l6/` |

Pas vérifié ici : la feuille de partage d'un vrai téléphone, un défi et un club avec de vrais comptes.

## Preuves de L4

Suites jouées sur la version réunie avec L3, L5, L6 et L7.

| Vérification | Résultat |
|---|---|
| Parcours dans le navigateur | 1 584 sur 1 586 ici, l'horloge placée un vendredi. Les deux rouges dépendaient du jour et sont verts à l'instant commun. Statistiques affiche 84 mots ce jour-là, pour 80 prévus : réduit en L10 |
| Tests de l'application | 2 365 sur 2 365 |
| Tests du site | 1 817 sur 1 817 |
| Référencement | P0 0, P1 0 |
| Lectures au serveur | `/aujourdhui` 20 à la fin de L3, puis 14 ; `/prevoir` 14 |
| Images avant et après | `captures/l4/` |

Pas vérifié ici : l'Accueil sur un vrai téléphone, la montre, les rappels.

## Preuves de L9, première partie

| Vérification | Résultat |
|---|---|
| Tests de l'application | 2 399 sur 2 399 |
| Tests du site | 1 820 sur 1 820 |
| Référencement | P0 0, P1 0 sur 272 adresses. Titres, descriptions, adresses canoniques et données structurées inchangés, sauf la description de `/onboarding` |
| Accueil public à 390 px | 5 559 px de haut avant, 2 917 après |
| Liens internes | aucune page ne perd plus de 30 % de ses liens sortants, sauf la page introuvable (30 puis 9, voulu par NAV-26) |
| Images avant et après | `captures/l9/` |

Pas vérifié ici : une vraie inscription, un vrai compte Google, l'e-mail de confirmation.

## Preuves de L8

| Vérification | Résultat |
|---|---|
| Parcours dans le navigateur | 1 698 sur 1 700, puis les deux rouges expliqués et rejoués. TITAN n'était pas en cause : l'essai de la cloche notait la colonne avant l'arrivée du portrait ; l'essai des doublons demandait « Retour » avant que la feuille ait rendu son entrée d'historique. La protection commune des essais attend maintenant ce moment pour `page.goBack()` aussi (`reseau-coupe.e2e`). GitHub rejoue la suite entière sur la version finale |
| Tests de l'application | 2 478 sur 2 478 |
| Tests du site | 1 861 sur 1 861 |
| Référencement | P0 0, P1 0 |
| Lectures du coaching, site | Mon coach 9 puis 4 ; Espace coach 11 puis 7 ; personne sans coach 1 et 1 |
| Images avant et après | `captures/l8/` |

L'application lit plus qu'avant (Mon coach 1 puis 4, Espace coach 1 puis 2) : messages, séances proposées et point de la semaine n'étaient que
sur le site. Pas vérifié ici : deux vrais comptes, coach et sportif, sur le vrai serveur.

**Comment compter les mots.** Le plafond porte sur les mots visibles, comptés par la règle de l'audit (`/[\p{L}\p{N}]+/gu`). Avec les mots
réservés aux lecteurs d'écran, le nombre est plus grand. À la fin de L4, sur le site : Accueil 71 à 81 mots visibles (108 à 122 en tout), pour
120 permis ; Planning 100 à 115 (126 à 147 en tout), pour 90 permis. L10 ramène le Planning sous 90 mots visibles.

## Preuves de L9, seconde partie

| Vérification | Résultat |
|---|---|
| Parcours dans le navigateur, sur GitHub | 1 713 sur 1 713, aucun sauté |
| Tests du site | 1 870 sur 1 870 |
| Référencement | P0 0, P1 0 sur 272 adresses |
| Image principale (4G lente, processeur ralenti quatre fois) | Accueil 1 720 puis 1 488 ms ; anglais 1 608 puis 1 292 ; allemand 1 564 puis 1 260 |
| Page TITAN+ à 390 px | 8 738 px de haut, puis environ 8 000 |
| Images avant et après | `captures/l9/` |

## Preuves de L10

| Vérification | Résultat |
|---|---|
| Tests du site | 1 907 sur 1 907 (`pnpm run verify`, dans une vraie copie git, avec la PR 188 réunie) |
| Tests de l'application | 2 641 sur 2 641 |
| Parcours complet sur l'émulateur Android | vert sur GitHub, sur `96c88dc8` |
| Référencement | P0 0, P1 0 |
| Accessibilité | aucune faute axe sur 55 écrans, trois comptes, 390 et 1440 px |
| Texte à 200 % | 46 pages et leurs feuilles, à 320, 360 et 390 px |
| Fonctions | 76 lignes vérifiées, aucune perdue (`FONCTIONS.md`) |
| Registre | 226 points faits sur 238 (`PREUVES.md`) : 8 demandent une personne ou un vrai téléphone, 2 en partie (DES-05, PLT-07), 2 restent |
| Retrait des anciens styles | 3 078 vues comparées avant et après, aucun écart de style |
| Images du chantier | `captures/l10/` : téléphone, ordinateur, application |

La suite complète des parcours du navigateur, rejouée en local sur une machine ralentie : 1 887 sur 1 887. Sur GitHub, la version finale de la PR 187
(`401c3412`) est verte partout : parcours du navigateur, Chrome Android 34 et 36, moteur de Safari, Safari sur iPhone simulé, parcours de l'application
sur l'émulateur Android, lancement sur iPhone simulé, base vide.

## Appels au serveur : `main`, puis la nouvelle interface

Première ouverture sur un appareil neuf, `tools/perf/web-request-budget.mjs`, médiane de trois passages, le 25/12/2026.

| Page | Avant | Après |
|---|---|---|
| Accueil | 21 | 14 |
| Séances | 13 | 12 |
| Statistiques | 15 | 12 |
| Records | 12 | 11 |
| Nouvelle séance | 12 | 11 |
| Aventure | 27 | 18 |
| Communauté | 24 | 12 |
| Profil | 21 | 16 |
| Mon coach | 13 à 14 | 13 |
| Planning | 12 | 13, puis 12 |

Le Planning lit en plus les objectifs, affichés sous la semaine, et cherche une fois par appareil s'il y a un coach, pour montrer son portrait :
c'est l'appel de plus du premier passage. Ailleurs, un passage peut compter un `titan_adventure_snapshot` de plus, dans `main` aussi. La demande
de vérification de l'équipe n'est plus lue que par l'Accueil et Réglages, soit un appel de moins sur les autres pages.

## Mon carnet (F21)

| Quoi | Où |
|---|---|
| Écrire, sceller, relire un carnet | `js/core/carnet-scelle.js`, copié dans l'application. Une liste blanche choisit ce qui entre : un champ nouveau de l'export n'entre pas seul |
| La signature | `functions/carnet-sceau.mjs` (Ed25519). Elle lit elle-même le compte et ne signe jamais ce qu'un appareil envoie. Fermée sans `TITAN_CARNET_KEY` |
| Les clés publiques | `js/core/carnet-cles.js`. Vide aujourd'hui : aucun carnet n'est scellé. `tools/carnet-cle.mjs` fabrique une paire |
| La page qui lit | `lire-mon-carnet.html`, `js/carnet/`, et sa copie en un seul fichier (`tools/build-carnet.mjs`). Ses règles de sécurité lui interdisent toute requête |
| Enregistrer | Site : Réglages, Mes données, Exporter (`js/app/carnet.js`). Application : `MonCarnetScreen.tsx` |
| Reprendre | `js/app/migration.js`, `CarnetImport.tsx`, et la migration `20270105330100` (`v2-39`) |

- **Le sceau dit deux choses** : ce fichier vient de TITAN, il n'a pas changé. Jamais qu'une séance a eu lieu. Le cachet est un dessin tiré de
  l'empreinte ; la phrase à côté est la vérité, et un carnet non scellé n'a aucun cachet.
- **La base ne vérifie pas le sceau** : PostgreSQL ne sait pas lire une signature Ed25519. Le site et l'application le font. La base garantit que rien
  n'est gagné, quelle que soit la demande. Pas de second secret partagé avec Netlify.
- **Le dernier mois** ne revient que dans le compte d'où vient le carnet. Le compte se reconnaît à un numéro tiré au hasard, écrit dans le sceau.
- **Ce qui ne revient pas** : les corrections, l'aventure, le niveau et l'XP se lisent dans le fichier, et l'écran dit qu'ils n'en sortent pas.
- **Ce qui n'y est pas** : aucun tracé GPS, ami, message, membre de cordée ni note de coach. Une note écrite par la personne y entre telle quelle.
- **Limites connues** : les noms de sport sont en français dans le fichier, dans les trois langues. Dans l'application, lire un carnet ouvre la page du
  site ; enregistrer passe par la feuille de partage du téléphone, qui ne dit pas si le fichier a été gardé : l'écran dit donc « prêt ».

## Reste à faire

- `icons.css`, `design-system.css` et `tracking.css` : 134 Ko de règles sans usage visible. `/dynamic-page` affiche du HTML écrit en base, que le dépôt
  ne montre pas : une lecture par le propriétaire dit si elles peuvent partir (fin de `lots/L10.md`).
- Le test des trois secondes (DES-06) et le test avec cinq personnes demandent de vraies personnes : une session ne peut pas les faire.
- À décider par le propriétaire : « Parcours », « Créer un parcours » et « Mes points » sont ouverts dans l'application sans fond de carte, car
  aucun fournisseur de cartes n'est branché en production.
- Une semaine du Planning changée dans un onglet ne se voit dans l'autre qu'après rechargement. Présent aussi dans `main`.
- Beaucoup de petits scripts par page, constat du 28/12/2026, rien de commencé. Première visite, cache vide, Chrome 161, processeur ralenti quatre fois,
  « 4G lente » (150 ms, 1,6 Mbit/s), HTTP/2 et brotli sur un serveur local, médiane de sept ouvertures. « Réunis » : les mêmes scripts en un fichier par suite.

  | Page | Scripts | Poids envoyé | Premier affichage, séparés puis réunis | Page prête, séparés puis réunis |
  |---|---|---|---|---|
  | `/journal` | 72 | 638 Ko, puis 552 | 3,6 s, puis 1,3 s | 4,4 s, puis 4,0 s |
  | `/adventure` | 68 | 510 Ko, puis 441 | 3,0 s, puis 1,3 s | 3,8 s, puis 3,4 s |
  | `/training` | 55 | 531 Ko, puis 482 | 3,0 s, puis 1,5 s | 3,8 s, puis 3,6 s |
  | `/profile` | 53 | 433 Ko, puis 389 | 2,6 s, puis 1,3 s | 3,3 s, puis 3,2 s |

  Sans limite de réseau, réunir gagne 70 à 110 ms avant que la page soit prête. L'accueil public n'a que 4 scripts : rien à y gagner. À vérifier avant d'en
  faire une mission : l'ordre d'envoi du vrai serveur, qui pèse sur le premier affichage, et les visites suivantes, où le cache garde déjà ces fichiers.
- Vrais téléphones : aucun n'a été utilisé jusqu'ici, seulement des émulateurs et des simulateurs.
