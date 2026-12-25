# Preuves : un essai, ou une raison, pour chaque problème du registre

Le registre (`03-registre-des-problemes.md`) compte 238 problèmes. Leur état : fait 226, à confirmer 8, reste 2, en partie 2.

Ce tableau est produit par `node docs/human-design-iii/outils/preuves.mjs`, à rejouer quand un essai change de nom. Le script cherche le numéro
du problème dans le titre des essais. Il garde un essai du site, un essai de l'application, ou les deux, selon la plateforme du problème.
Chaque ligne a ensuite été relue avec le critère « Validé quand » du registre. Les corrections sont dans `donnees/preuves.json` ; le script
s'arrête si un essai cité n'existe plus. Il ne dit pas si l'essai est vert : les nombres joués sont dans les journaux des lots.

| État | Ce qu'il veut dire |
|---|---|
| fait | l'essai cité vérifie le critère du registre |
| en partie | le critère tient quelque part, pas partout : la note dit où il manque |
| à confirmer | c'est fait dans le code, mais le critère demande aussi une personne, un vrai téléphone ou un lecteur d'écran |
| reste | pas fait, avec la raison |

Un essai `….e2e.mjs` est un parcours du site (`tests/e2e/`), `….test.mjs` un essai du site (`tests/`), `….test.tsx` ou `….test.ts` un essai de
l'application (`mobile/__tests__/`). Un titre avec `${…}` est joué plusieurs fois, une fois par valeur.

| Numéro | Priorité | Lot | État | Preuve | Note |
|---|---|---|---|---|---|
| NAV-01 | P0 | L1 | fait | `navigation.e2e.mjs` « les seize parcours se font avec les seuls éléments visibles » ; `shell-nav.test.mjs` « NAV-01, NAV-02 : la barre du téléphone a cinq entrées, dans l'ordre, et aucun bouton de menu n'existe » |  |
| NAV-02 | P0 | L1 | fait | `navigation.e2e.mjs` « les cinq mêmes entrées, dans le même ordre, sur le téléphone, la tablette et l'ordinateur ; Planning ne s'ajoute que dans la colonne » ; `fiveTabs.test.tsx` « the same marks as the website: home, chart, plus, compass, group » |  |
| NAV-03 | P0 | L1 | fait | `navigation.e2e.mjs` « Réglages : un toucher depuis le Profil, un titre, aucun volet ; quatre groupes, chaque réglage en trois touchers » |  |
| NAV-04 | P1 | L1 | fait | `shell-nav.test.mjs` « NAV-04 : la colonne d'un ordinateur contient le bouton, cinq entrées, Réglages et le portrait, rien d'autre » |  |
| NAV-05 | P1 | L1 | fait | `shell-nav.test.mjs` « NAV-05, NAV-06, NAV-07 : Progrès a un titre et trois segments, écrits dans la page, et rien d'autre n'y mène » |  |
| NAV-06 | P1 | L1 | fait | `navigation.e2e.mjs` « l'onglet, la barre et le titre disent « Progrès » ; la vue est nommée par le segment » |  |
| NAV-07 | P1 | L1 | à confirmer | `parcours.e2e.mjs` « savoir si l'on progresse en course : deux touchers, puis le choix du sport » | Deux touchers prouvés. « Sans hésiter » demande un testeur. |
| NAV-08 | P1 | L10 | fait | `shell-nav.test.mjs` « NAV-08 : l'annuaire « Toutes les fonctions » n'existe plus, et rien de publié n'y mène » ; `nav-b1.e2e.mjs` « NAV-08 : l'annuaire des fonctions a laissé la place à l'Aide ; ce que la personne avait épinglé n'est pas effacé » | Chaque fonction garde sa porte : portes.e2e, un essai par ligne. |
| NAV-09 | P1 | L10 | fait | `portes.test.tsx` « NAV-09, NAV-10 : aucun annuaire ni « TITAN sur le web » dans l'application, et aucun écran ne se dit moins complet que le site » |  |
| NAV-10 | P1 | L10 | fait | `portes.test.tsx` « NAV-09, NAV-10 : aucun annuaire ni « TITAN sur le web » dans l'application, et aucun écran ne se dit moins complet que le site » |  |
| NAV-11 | P1 | L1 | fait | `communityInvite.test.tsx` « Communauté is a tab, it stays mounted: a link is applied once then taken off the route, so the same link works again (NAV-11) » |  |
| NAV-12 | P1 | L9 | fait | `premiereSeance.test.tsx` « a new account: a sport, two fields, « Enregistrer »: four » ; `aboveWork.test.tsx` « NAV-12: Aide opened over a text, and back returns to where the person was; no visit is left to open » |  |
| NAV-13 | P1 | L1 | fait | `shell-nav.test.mjs` « NAV-13 : la barre du haut n'a que deux cibles, une cloche et un portrait, chacune nommée ; ni niveau, ni pastille, ni écusson » ; `navigation.e2e.mjs` « la barre du haut : une cloche et un portrait, 44 px chacun, sans niveau ni écusson » |  |
| NAV-14 | P2 | L1 | fait | `navigation.e2e.mjs` « « Mon coach » d'un côté, « Espace coach » de l'autre : le lien, le titre et l'adresse disent la même chose, et le retour les relie » |  |
| NAV-15 | P2 | L1 | fait | `portes.e2e.mjs` « NAV-08 : « ${nom} » garde sa porte, à ${plafond} toucher${plafond > 1 ? "s" : ""} de l'Accueil » | La ligne « Atelier, personnalisation » : le lien et le titre disent « Personnaliser ». |
| NAV-16 | P2 | L1 | fait | `ecriture.test.mjs` « les anciens fichiers ne font que s'améliorer » | Relevé des textes des deux produits : « QG », zéro fois. |
| NAV-17 | P2 | L4 | fait | `planning.e2e.mjs` « NAV-17 : l'écran s'appelle « Planning » partout où il s'ouvre » ; `planningTextes.test.ts` « NAV-17 : la phrase française est celle du site » |  |
| NAV-18 | P2 | L5 | fait | `aventure-noms.test.mjs` « ${ou} : le catalogue, les rencontres, les récits, les indices et la sortie GPS donnent les mêmes noms » ; `adventureMap.test.tsx` « the four worlds have one name in the three languages, everywhere the map says it » |  |
| NAV-19 | P2 | L1 | fait | `reglages.test.mjs` « PRF-07 : aucun réglage ne renvoie à un autre appareil ; NAV-03 : aucun volet ; NAV-19 : les animations sont ici » |  |
| NAV-20 | P2 | L1 | fait | `navigation.e2e.mjs` « NAV-20 : les titres de toutes les pages commencent au même pixel, à chaque largeur et à la même hauteur ; aucune ligne de texte au-delà de 75 caractères » ; `regles-ecrans.e2e.mjs` « deux gabarits, 720 et 1 160 px » |  |
| NAV-21 | P2 | L1 | fait | `navigation.e2e.mjs` « le rail est là de 700 à 1 099 px, la barre du bas seulement en dessous ; deux colonnes à partir de 1 000 px » ; `navigation.e2e.mjs` « NAV-20 : les titres de toutes les pages commencent au même pixel, à chaque largeur et à la même hauteur ; aucune ligne de texte au-delà de 75 caractères » |  |
| NAV-22 | P2 | L10 | fait | `regles-ecrans.e2e.mjs` « aucun chiffre coupé, aucune page qui déborde, dès 320 px » |  |
| NAV-23 | P2 | L3 | fait | `statistiques.test.tsx` « NAV-23, PRO-10, PRO-31, PRO-32 : ni sous-onglet, ni aventure, ni méthode, ni maîtrise » |  |
| NAV-24 | P2 | L1 | fait | `navigation.e2e.mjs` « une demande d'ami se traite en deux touchers depuis l'Accueil et depuis la Communauté » |  |
| NAV-25 | P3 | L9 | fait | `public-gabarits.e2e.mjs` « NAV-25 : l'icône du menu est centrée au pixel près, fermé et ouvert, à ${taille[0]} px » |  |
| NAV-26 | P3 | L9 | fait | `public-gabarits.e2e.mjs` « NAV-26 : la page introuvable tient en un écran, sans pied de page, à ${taille.join(" × ")}${reponse ? "" : ", question posée"} » |  |
| ACC-01 | P0 | L4 | fait | `accueil.e2e.mjs` « ACC-01 : « Démarrer » est visible sans défiler et lance la séance prévue en un toucher, avec sa durée pour objectif » |  |
| ACC-02 | P1 | L4 | fait | `accueil.e2e.mjs` « ACC-02, ACC-03, ACC-04, ACC-12, ACC-15 : l'ordre, les plafonds et une seule fois chaque chose, à 390 × 844 » |  |
| ACC-03 | P1 | L4 | fait | `accueil.e2e.mjs` « ACC-02, ACC-03, ACC-04, ACC-12, ACC-15 : l'ordre, les plafonds et une seule fois chaque chose, à 390 × 844 » |  |
| ACC-04 | P1 | L4 | fait | `accueil.e2e.mjs` « ACC-02, ACC-03, ACC-04, ACC-12, ACC-15 : l'ordre, les plafonds et une seule fois chaque chose, à 390 × 844 » |  |
| ACC-05 | P1 | L4 | fait | `accueil-vues.test.mjs` « ACC-05, ACC-06, ACC-13, ACC-14, ACC-21 : ni volet, ni « Pourquoi ? », ni pas comptés ailleurs, ni règle de calcul, ni bloc de réserve dans l'écran » |  |
| ACC-06 | P1 | L4 | fait | `accueil-vues.test.mjs` « ACC-05, ACC-06, ACC-13, ACC-14, ACC-21 : ni volet, ni « Pourquoi ? », ni pas comptés ailleurs, ni règle de calcul, ni bloc de réserve dans l'écran » |  |
| ACC-07 | P1 | L4 | fait | `accueil.e2e.mjs` « ACC-07 : l'Accueil et l'Aventure citent la même mission et la même balise » |  |
| ACC-08 | P1 | L4 | fait | `accueil.e2e.mjs` « ACC-08 : sur un ordinateur, tout tient dans 1440 × 900, en deux colonnes, avec un vrai tableau » |  |
| ACC-09 | P1 | L4 | fait | `accueil.e2e.mjs` « ACC-09 : une séance, « Ton premier sommet », un écran, aucun chiffre répété, la suite proposée » |  |
| ACC-10 | P1 | L4 | fait | `accueil-vues.test.mjs` « ACC-10, ACC-11 : la semaine en un chiffre, jamais un zéro présenté comme un résultat » |  |
| ACC-11 | P2 | L4 | à confirmer | `accueil.e2e.mjs` « ACC-11 : toucher le chiffre règle les jours visés ; une semaine en pause se dit, et le retour ferme la feuille » | « Compris sans explication » demande un testeur. |
| ACC-12 | P2 | L4 | fait | `accueil.e2e.mjs` « ACC-02, ACC-03, ACC-04, ACC-12, ACC-15 : l'ordre, les plafonds et une seule fois chaque chose, à 390 × 844 » | L'Accueil ne cite plus de record. |
| ACC-13 | P2 | L4 | fait | `accueil-vues.test.mjs` « ACC-05, ACC-06, ACC-13, ACC-14, ACC-21 : ni volet, ni « Pourquoi ? », ni pas comptés ailleurs, ni règle de calcul, ni bloc de réserve dans l'écran » | Il n'y a plus de pas sur l'Accueil du site, avec ou sans source. |
| ACC-14 | P2 | L4 | fait | `accueil-vues.test.mjs` « ACC-05, ACC-06, ACC-13, ACC-14, ACC-21 : ni volet, ni « Pourquoi ? », ni pas comptés ailleurs, ni règle de calcul, ni bloc de réserve dans l'écran » ; `aide.e2e.mjs` « Aide : le calcul de l’XP y est, avec les règles et les nombres que l’Accueil donnait (ACC-14) » |  |
| ACC-15 | P2 | L4 | fait | `accueil.e2e.mjs` « ACC-02, ACC-03, ACC-04, ACC-12, ACC-15 : l'ordre, les plafonds et une seule fois chaque chose, à 390 × 844 » |  |
| ACC-16 | P2 | L4 | fait | `accueil.e2e.mjs` « ACC-09 : une séance, « Ton premier sommet », un écran, aucun chiffre répété, la suite proposée » ; `accueil.e2e.mjs` « Première visite : une phrase, un bouton, aucun chiffre ; rien ne se dit avant que les séances soient arrivées » ; `accueil.e2e.mjs` « Retour après une absence : une séance courte, sans dire combien de temps a passé ; l'objectif de la semaine sans zéro » | Première séance, régulier et retour essayés ; un compte de plusieurs années garde l'écran du régulier. |
| ACC-17 | P2 | L4 | fait | `accueil.test.tsx` « ACC-17 : première visite, une phrase, un bouton, une crête en pointillé ; aucun chiffre inventé » |  |
| ACC-18 | P2 | L4 | fait | `accueil.test.tsx` « ACC-18, ACC-19 : ni pas, ni volet, ni conseil ; la séance d'il y a un an tient en une rangée » |  |
| ACC-19 | P2 | L4 | fait | `accueil.test.tsx` « ACC-18, ACC-19 : ni pas, ni volet, ni conseil ; la séance d'il y a un an tient en une rangée » |  |
| ACC-20 | P3 | L4 | fait | `accueil.test.tsx` « ACC-20 : pendant la lecture du carnet, aucun texte et aucun chiffre » |  |
| ACC-21 | P3 | L4 | fait | `accueil-vues.test.mjs` « ACC-05, ACC-06, ACC-13, ACC-14, ACC-21 : ni volet, ni « Pourquoi ? », ni pas comptés ailleurs, ni règle de calcul, ni bloc de réserve dans l'écran » ; `accueil-compte.e2e.mjs` « ACC-21 : une séance refusée se dit dans le bandeau, une seule fois, avec un chemin pour la corriger » |  |
| SEA-01 | P1 | L2 | fait | `nouvelle-seance.test.mjs` « SEA-01 : une seule feuille, sans onglet : Refaire, les sports, Tous, Importer. Chaque choix est une vraie adresse » |  |
| SEA-02 | P1 | L2 | fait | `saisie.e2e.mjs` « SEA-02 : refaire une séance identique, de l'Accueil à « enregistrée », en trois touchers » |  |
| SEA-03 | P1 | L2 | fait | `saisie.e2e.mjs` « SEA-03 et le drapeau : « En direct » n'existe pas quand il est fermé ; ouvert, la sélection se lit sans la couleur » |  |
| SEA-04 | P1 | L2 | fait | `saisie.e2e.mjs` « SEA-04 : à 360 × 640, clavier ouvert, aucun champ ne passe sous le bouton d'enregistrement » |  |
| SEA-05 | P1 | L2 | fait | `seance-vues.test.mjs` « SEA-05 : la saisie de la course au repos tient en 35 mots et 14 commandes » |  |
| SEA-06 | P1 | L2 | fait | `seance-vues.test.mjs` « SEA-06 : aucune borne au repos » ; `sessionForm.test.tsx` « SEA-06: no bound is written before it is passed, then only under its field » |  |
| SEA-07 | P1 | L2 | fait | `saisie.e2e.mjs` « SEA-07 et SEA-09 : cocher une série vide recopie la dernière fois et lance le repos ; les séries non cochées se retirent sur demande » ; `lastPerformance.test.tsx` « the editor shows the last time on its line, and one touch on it fills the set (SEA-07) » |  |
| SEA-08 | P1 | L2 | fait | `saisie.e2e.mjs` « SEA-08 et ACS-04 : cases de 48 px, valeur choisie à l'ouverture, en-têtes de colonnes, Entrée passe à la case suivante » ; `sessionForm.test.tsx` « SEA-08: cells are typed on a number pad, and their value is selected when they open » |  |
| SEA-09 | P2 | L2 | fait | `saisie.e2e.mjs` « SEA-07 et SEA-09 : cocher une série vide recopie la dernière fois et lance le repos ; les séries non cochées se retirent sur demande » ; `sessionForm.test.tsx` « SEA-09: a tick copies the last time in an empty line and starts the rest, outside what scrolls; ± 15 s; unticking stops it » |  |
| SEA-10 | P2 | L2 | fait | `sessionForm.test.tsx` « SEA-10: exercises are suggested in the search only » |  |
| SEA-11 | P2 | L2 | fait | `saisie.e2e.mjs` « SEA-11 : dix blocs de trois cotations en moins de douze touchers » |  |
| SEA-12 | P2 | L2 | fait | `saisie.e2e.mjs` « SEA-12 : sur un ordinateur, le bouton termine la colonne du formulaire et Entrée enregistre » |  |
| SEA-13 | P2 | L2 | fait | `seance-vues.test.mjs` « SEA-13 : le ressenti est un curseur, jamais dix boutons » |  |
| SEA-14 | P0 | L2 | fait | `en-direct.e2e.mjs` « SEA-14 : de l'Accueil au chronomètre qui tourne, quatre touchers la première fois, trois ensuite, sans décompte » |  |
| SEA-15 | P0 | L2 | fait | `en-direct.e2e.mjs` « SEA-15 : plein écran à ${width} px : aucune barre, le temps en grand, trois boutons à portée » |  |
| SEA-16 | P1 | L2 | fait | `en-direct.test.mjs` « SEA-15 : pour les 260 sports, quatre mesures au plus sous le temps, trois boutons, aucun mot du jeu » ; `liveIntents.test.tsx` « what the engine asks to say is said in plain words, or not at all: no sentence of the world reaches the effort (SEA-16) » |  |
| SEA-17 | P1 | L2 | fait | `resultat.e2e.mjs` « un écran, dans l'ordre : le sport, la mesure, la phrase, l'XP, « Terminer », puis l'Accueil » ; `en-direct.e2e.mjs` « SEA-17 : sous une minute, TITAN demande avant de garder ou d'effacer » |  |
| SEA-18 | P1 | L2 | fait | `en-direct.e2e.mjs` « SEA-20 : drapeau GPS ouvert, la course part du même bouton « Démarrer », position en plus, sans rien redemander » | L'essai vérifie aussi qu'aucun choix de sport ne reste à l'écran. |
| SEA-19 | P2 | L2 | fait | `en-direct.test.mjs` « SEA-15 : pour les 260 sports, quatre mesures au plus sous le temps, trois boutons, aucun mot du jeu » ; `live.test.tsx` « « Démarrer »: the clock runs at once, « Atteindre » without a goal by default, and no word of the game on the screen » | Dans l'application, `LiveTrail.tsx` n'est plus employé : à retirer avec les anciens fichiers. |
| SEA-20 | P2 | L2 | fait | `en-direct.e2e.mjs` « SEA-20 : drapeau GPS ouvert, la course part du même bouton « Démarrer », position en plus, sans rien redemander » |  |
| SEA-21 | P1 | L2 | fait | `resultat.test.mjs` « SEA-21, SEA-22 : le premier chiffre est une mesure du sport ; trois autres au plus, jamais le ressenti » ; `result.test.ts` « SEA-21, SEA-22: the first figure is a measure of the sport; three others at most, never the effort just given » |  |
| SEA-22 | P1 | L2 | fait | `resultat.test.mjs` « SEA-21, SEA-22 : le premier chiffre est une mesure du sport ; trois autres au plus, jamais le ressenti » |  |
| SEA-23 | P1 | L2 | à confirmer | `sessionAdventureImpact.test.tsx` « SEA-23, SEA-24: one filled button, « Terminer », and the share as an icon with a name » ; `sessionAdventureImpact.test.tsx` « no game word, no week, no advice: 45 words at most » | Contenu et nombre de mots essayés. La hauteur de 360 × 740 se regarde sur l'aperçu ; l'essai de hauteur n'existe que sur le site. |
| SEA-24 | P1 | L2 | fait | `resultat.test.mjs` « SEA-24 : un seul bouton plein, le partage en icône, le compte en une ligne pour les visiteurs » |  |
| SEA-25 | P2 | L2 | fait | `resultat.test.mjs` « SEA-25 : un record se dit d'abord, avec l'ancien » ; `result.test.ts` « SEA-25: a record is said first, with the previous one » |  |
| SEA-26 | P2 | L2 | fait | `saisie.e2e.mjs` « SEA-26 et SEA-27 : un GPX s'importe en trois touchers ; un autre format se refuse par son nom, seulement quand on l'essaie » |  |
| SEA-27 | P2 | L2 | fait | `saisie.e2e.mjs` « SEA-26 et SEA-27 : un GPX s'importe en trois touchers ; un autre format se refuse par son nom, seulement quand on l'essaie » ; `sessionForm.test.tsx` « the GPX file is in « Autre », and nothing there lists refused formats (SEA-27) » |  |
| SEA-28 | P2 | L2 | fait | `nouvelle-seance.test.mjs` « SEA-28 : trois lettres suffisent pour trouver un sport rare ; un nom mal écrit propose les plus proches » ; `newSession.test.tsx` « a rare sport is found with three letters and opens its form » |  |
| SEA-29 | P2 | L2 | fait | `rootNavigation.test.tsx` « SEA-29: the centre button opens Nouvelle séance as a native sheet over the current screen, which has not moved » |  |
| SEA-30 | P2 | L10 | fait | `routePlannerScreen.test.tsx` « SEA-30: a loop of three points with the finger, no coordinate typed, saved and read back as it was drawn » |  |
| SEA-31 | P3 | L10 | fait | `routesMap.test.tsx` « mes parcours et mes points sur la même carte ; toucher un point ouvre sa fiche, où il se renomme et se supprime » |  |
| SEA-32 | P3 | L2 | fait | `gpsRecordB2.test.tsx` « before the start: one large button, no explanation block (SEA-32), and every choice one touch away in the settings » |  |
| SEA-33 | P3 | L2 | fait | `reglages.test.mjs` « SEA-33 : « Mes sports » montre les siens d'abord ; un favori sorti du catalogue garde son nom et se retire » |  |
| PRO-01 | P0 | L3 | fait | `seances.e2e.mjs` « PRO-01 : la 40e séance s'ouvre sur sa page, le retour rend la même liste au pixel près » |  |
| PRO-02 | P0 | L3 | fait | `progres.e2e.mjs` « PRO-02 et PRO-03 : trois réponses, la première courbe visible sans défiler, sous les plafonds de l'écran » |  |
| PRO-03 | P0 | L3 | fait | `progres.e2e.mjs` « PRO-02 et PRO-03 : trois réponses, la première courbe visible sans défiler, sous les plafonds de l'écran » |  |
| PRO-04 | P1 | L3 | fait | `progres.e2e.mjs` « PRO-02 et PRO-03 : trois réponses, la première courbe visible sans défiler, sous les plafonds de l'écran » | Le même essai cherche ces quatre mots dans les Statistiques. Le Planning garde « non faite », en gris, comme la mission le demande. |
| PRO-05 | P1 | L3 | fait | `progres.e2e.mjs` « PRO-05 : sans assez de séances, un exemple marqué, une phrase et un bouton, en un écran » |  |
| PRO-06 | P1 | L3 | fait | `analyses.e2e.mjs` « sans TITAN+ : une phrase et un bouton, après le toucher seulement ; sans compte : le compte » |  |
| PRO-07 | P1 | L3 | fait | `uiCharts.test.tsx` « PRO-07: a bar starts from zero, so a value half as large is half as high; the scale says 0 » ; `ui-composants.test.mjs` « les barres partent de zéro, avec trois repères d'axe ronds au plus » |  |
| PRO-08 | P1 | L3 | fait | `progres.test.ts` « PRO-08 et PRO-13 : douze mots au plus dans les trois langues, et jamais une accolade » |  |
| PRO-09 | P1 | L3 | fait | `statistiques.test.tsx` « PRO-13, PRO-14 : trois réponses au plus, chacune une phrase courte et une courbe ; quatre totaux » | Hauteur mesurée au banc d'aperçu par L3 : 1,8 écran. L'essai compte les blocs, pas la hauteur. |
| PRO-10 | P1 | L3 | fait | `screens.test.tsx` « Statistiques : deux étiquettes, des réponses, quatre totaux, les autres mesures ; ni aventure, ni maîtrise (PRO-10, PRO-32) » |  |
| PRO-11 | P2 | L3 | fait | `reponses.test.mjs` « PRO-24 et PRO-11 : le dernier record est le plus récent qui en bat un autre, jamais une première fois ni la durée seule » |  |
| PRO-12 | P2 | L3 | fait | `progres.e2e.mjs` « PRO-12 : le sport et la période se choisissent dans une feuille et valent pour les trois vues » ; `href.test.ts` « L3, PRO-12, PRO-30 : un lien vers les séances ou les statistiques d'un sport ouvre la vue avec ce sport ; Carrière est « Depuis le début » » |  |
| PRO-13 | P2 | L3 | fait | `progres.test.mjs` « PRO-13 : le titre d'une courbe est la réponse, en douze mots au plus » ; `progres.test.ts` « PRO-13 : le titre d'une courbe est la réponse, comme sur le site » |  |
| PRO-14 | P2 | L3 | fait | `progres.test.mjs` « PRO-14 et ACS-02 : une courbe a un nom, un tableau de valeurs et un bouton pour les voir » ; `statistiques.test.tsx` « PRO-13, PRO-14 : trois réponses au plus, chacune une phrase courte et une courbe ; quatre totaux » |  |
| PRO-15 | P2 | L3 | fait | `progres.e2e.mjs` « PRO-15 : une seule entrée pour partager la semaine, le mois ou l'année » |  |
| PRO-16 | P1 | L3 | fait | `fiche-seance.e2e.mjs` « PRO-16 : une séance avec tracé montre sa carte en premier, puis six mesures, les kilomètres et la phrase » |  |
| PRO-17 | P1 | L3 | fait | `fiche-seance.e2e.mjs` « PRO-17, PRO-18 : une phrase ou rien ; une séance moins bonne garde ses chiffres sans commentaire » ; `detailSeance.test.tsx` « PRO-17, PRO-22, PRO-23 : « +886 XP », et jamais un serveur, une règle, une méthode ou un identifiant » |  |
| PRO-18 | P2 | L3 | fait | `fiche-seance.e2e.mjs` « PRO-17, PRO-18 : une phrase ou rien ; une séance moins bonne garde ses chiffres sans commentaire » ; `detailSeance.test.tsx` « PRO-18 : une séance moins bonne ne reçoit aucun commentaire, le chiffre reste » |  |
| PRO-19 | P1 | L3 | fait | `fiche-seance.e2e.mjs` « PRO-19, PRO-20 : Partager et le menu sont visibles à l'ouverture, « Refaire » est le seul bouton du bas » |  |
| PRO-20 | P2 | L3 | fait | `fiche-seance.e2e.mjs` « PRO-19, PRO-20 : Partager et le menu sont visibles à l'ouverture, « Refaire » est le seul bouton du bas » |  |
| PRO-21 | P2 | L3 | fait | `detailSeance.test.tsx` « PRO-21 : aucun bouton pleine largeur ; « Refaire » reprend la séance » |  |
| PRO-22 | P2 | L3 | fait | `fiche-seance.e2e.mjs` « PRO-22 : « +886 XP », sans serveur ni officiel ; en vérification, plafond et ancienne séance le disent en deux mots » ; `detailSeance.test.tsx` « PRO-17, PRO-22, PRO-23 : « +886 XP », et jamais un serveur, une règle, une méthode ou un identifiant » |  |
| PRO-23 | P2 | L3 | fait | `detailSeance.test.tsx` « PRO-17, PRO-22, PRO-23 : « +886 XP », et jamais un serveur, une règle, une méthode ou un identifiant » |  |
| PRO-24 | P1 | L3 | fait | `records.e2e.mjs` « PRO-24 : le dernier record en grand, sans défiler, puis la liste ; les plafonds de l'écran tiennent » |  |
| PRO-25 | P1 | L3 | fait | `records.e2e.mjs` « PRO-25, PRO-26 : 5 km et 10 km d'abord, le gain sur chaque ligne, l'histoire en un toucher » ; `records.test.tsx` « PRO-25, PRO-26 : 5 km et 10 km en premier, le gain et la date sur chaque ligne, l'histoire en un toucher » |  |
| PRO-26 | P1 | L3 | fait | `records.e2e.mjs` « PRO-25, PRO-26 : 5 km et 10 km d'abord, le gain sur chaque ligne, l'histoire en un toucher » ; `records.test.tsx` « PRO-25, PRO-26 : 5 km et 10 km en premier, le gain et la date sur chaque ligne, l'histoire en un toucher » |  |
| PRO-27 | P2 | L3 | fait | `records.e2e.mjs` « PRO-27, PRO-28 : ni badge répété, ni illustration d'aventure ; rien à montrer se dit en une phrase » |  |
| PRO-28 | P2 | L3 | fait | `records.e2e.mjs` « PRO-27, PRO-28 : ni badge répété, ni illustration d'aventure ; rien à montrer se dit en une phrase » |  |
| PRO-29 | P2 | L3 | fait | `records.test.tsx` « PRO-29 : des lignes de 64 px, six records visibles sur un téléphone de 915 px » |  |
| PRO-30 | P2 | L3 | fait | `progres.e2e.mjs` « PRO-30 : l'adresse de la Carrière ouvre les Statistiques depuis le début, avec ses grands moments » ; `href.test.ts` « L3, PRO-12, PRO-30 : un lien vers les séances ou les statistiques d'un sport ouvre la vue avec ce sport ; Carrière est « Depuis le début » » |  |
| PRO-31 | P2 | L3 | fait | `progres.e2e.mjs` « PRO-02 et PRO-03 : trois réponses, la première courbe visible sans défiler, sous les plafonds de l'écran » ; `reponses.test.mjs` « PRO-24 et PRO-11 : le dernier record est le plus récent qui en bat un autre, jamais une première fois ni la durée seule » | L'essai cherche « règle » et « estimation » dans l'écran. |
| PRO-32 | P2 | L3 | fait | `statistiques.test.tsx` « NAV-23, PRO-10, PRO-31, PRO-32 : ni sous-onglet, ni aventure, ni méthode, ni maîtrise » ; `retro.test.tsx` « the cards tell the real year: total effort, DNA, biggest week, regularity » | La carte à partager de l'année s'appelle « Mes sports ». |
| PRO-33 | P2 | L3 | fait | `planning-vues.test.mjs` « PRO-33, NAV-17 : les anciens conseils et l'ancien Planning sont partis, aucune page ne les charge » |  |
| PRO-34 | P3 | L3 | fait | `seances.e2e.mjs` « La liste : un mois après l'autre, son total discret, une rangée par séance avec sa mesure (ACS-01, PRO-34) » |  |
| PRO-35 | P3 | L3 | fait | `seances.e2e.mjs` « PRO-35, PRO-36 : une seule rangée de filtres, aucune cible sous 44 px, rien ne déborde » |  |
| PRO-36 | P3 | L3 | fait | `seances.test.tsx` « PRO-36 : une seule rangée d'outils ; les mois et leur total ; une rangée par séance, sans XP » |  |
| PRO-37 | P2 | L3 | fait | `progres.e2e.mjs` « PRO-37 : les autres mesures, les pas compris, sont à deux touchers ; chaque mesure a sa page » ; `statistiques.test.tsx` « PRO-37 et les autres mesures : à un toucher, une rangée vers une page chacune, les pas compris » |  |
| PLA-01 | P1 | L4 | fait | `planning.e2e.mjs` « PLA-01, PLA-03 : sept jours sur le premier écran, prévu et fait sur la même ligne, le programme et l'objectif en deux lignes » |  |
| PLA-02 | P1 | L4 | fait | `planning.e2e.mjs` « PLA-02 : prévoir une séance du jour prend quatre touchers depuis l'Accueil » |  |
| PLA-03 | P1 | L4 | fait | `planning.e2e.mjs` « PLA-01, PLA-03 : sept jours sur le premier écran, prévu et fait sur la même ligne, le programme et l'objectif en deux lignes » |  |
| PLA-04 | P1 | L4 | fait | `planning.e2e.mjs` « PLA-04 : sans rien, sept jours, un bouton et trois programmes prêts, sur un seul écran » |  |
| PLA-05 | P2 | L4 | fait | `programme.e2e.mjs` « PLA-05 : trois questions, une seule page, et le programme existe ; rien n'est écrit avant le bouton » |  |
| PLA-06 | P2 | L4 | fait | `planning-vues.test.mjs` « PLA-06 : une séance non faite reste en gris, sans phrase ; elle s'ouvre si la personne la touche » ; `planning.test.tsx` « PLA-06 : une séance non faite est grise ; la toucher propose de la reporter, de l'ignorer ou de la relier » |  |
| PLA-07 | P2 | L4 | fait | `planning.e2e.mjs` « PLA-07 : le lundi seulement, une ligne ; elle s'ouvre avec ses nombres et ne revient plus de la journée » ; `planning.test.tsx` « une ligne, ce jour-là seulement, jusqu'à ce qu'elle soit ouverte » |  |
| PLA-08 | P2 | L4 | fait | `objectifs.e2e.mjs` « PLA-08 : les périodes gardent leurs jours, à l'heure d'hiver comme à l'heure d'été, au téléphone et sur ordinateur » ; `regles-ecrans.e2e.mjs` « un seul style de sélection » | La période choisie est dite par `aria-checked`, avec le style de sélection commun. |
| PLA-09 | P2 | L4 | fait | `objectifs.e2e.mjs` « PLA-09, PLA-10 : la page d'un objectif dit ce qu'il reste en séances, et jamais ce qu'il rapporte » ; `objectifs.test.tsx` « PLA-09 : la page dit ce qui est fait, puis ce qu'il reste en séances comme d'habitude » |  |
| PLA-10 | P3 | L4 | fait | `objectifs.e2e.mjs` « PLA-09, PLA-10 : la page d'un objectif dit ce qu'il reste en séances, et jamais ce qu'il rapporte » |  |
| PLA-11 | P3 | L4 | fait | `objectifs.e2e.mjs` « PLA-11 : les propositions gardent 28 ou 30 jours, la première dans le sport le plus pratiqué » |  |
| PLA-12 | P2 | L4 | fait | `planning.e2e.mjs` « PLA-12 : à 1440 × 900 le mois s'ouvre d'office et tient en entier ; glisser et le clavier déplacent une séance » |  |
| AVE-01 | P0 | L5 | à confirmer | `aventure.e2e.mjs` « un écran : la carte, une mission, un bouton, sous les plafonds de l'audit (AVE-01, AVE-04, AVE-15) » | « En moins de cinq secondes » demande un testeur. |
| AVE-02 | P1 | L5 | fait | `aventure-depart.e2e.mjs` « première séance d'aujourd'hui : départ, puis envoi, puis la balise 1 s'allume dans le résultat » | Même appel qu'avant, à un autre moment ; aucune règle du serveur changée. |
| AVE-03 | P1 | L5 | fait | `aventure-depart.e2e.mjs` « première séance d'aujourd'hui : départ, puis envoi, puis la balise 1 s'allume dans le résultat » ; `aventure-depart.e2e.mjs` « première séance datée d'hier : enregistrée normalement, le résultat ne parle pas de l'aventure » |  |
| AVE-04 | P1 | L5 | fait | `aventure.e2e.mjs` « un écran : la carte, une mission, un bouton, sous les plafonds de l'audit (AVE-01, AVE-04, AVE-15) » |  |
| AVE-05 | P1 | L5 | fait | `aventure.e2e.mjs` « un seul compteur, en jours de sport ou en minutes d'effort, jamais en séances (AVE-05) » | Le compteur dit des jours, pas des séances : c'est la règle du serveur. |
| AVE-06 | P1 | L5 | fait | `aventure.e2e.mjs` « trois quêtes au plus, le gain à droite, une quête finie se prend toute seule (AVE-06) » |  |
| AVE-07 | P1 | L5 | fait | `resultat.e2e.mjs` « balise gagnée : validée une fois, puis le moment après « Terminer », une fois, puis l'Accueil » ; `beaconMoment.test.tsx` « with reduced motion there is no staging: the beacon is already lit » |  |
| AVE-08 | P2 | L5 | fait | `aventure.e2e.mjs` « les Sentiers sont sur la même carte : des points, puis une feuille qui n'annonce que le lieu suivant (AVE-08) » |  |
| AVE-09 | P2 | L5 | fait | `adventureMap.test.tsx` « the places found on foot are dots on the map; the next one opens their sheet, and no total of a year is said » |  |
| AVE-10 | P2 | L5 | fait | `sessionAdventureImpact.test.tsx` « everything is there: the existing call is made once, then the moment follows « Terminer », once » ; `adventureMap.test.tsx` « a beacon that is ready lights by itself, once, on the full-screen moment; a refusal brings the button back » | Hors ligne ou après un refus, la balise attend dans son monde et s'allume seule à l'ouverture. |
| AVE-11 | P2 | L5 | fait | `adventureMap.test.tsx` « one world, one mission, one button: what to do is one sentence, with one counter » ; `adventureMap.test.tsx` « the guardian keeps the same sheet, with a portrait; it asks for one thing on the map and says both, one line each, in its sheet » |  |
| AVE-12 | P2 | L5 | fait | `aventure.e2e.mjs` « une balise allumée raconte : numéro, nom, date, séance et histoire, sans condition (AVE-12) » |  |
| AVE-13 | P2 | L5 | fait | `aventure-noms.test.mjs` « AVE-13 : une histoire ne parle ni de points, ni de monnaie, ni de condition » ; `adventureMap.test.tsx` « a lit beacon says when and with which session, the one in progress what is missing; no story names a gain » |  |
| AVE-14 | P2 | L5 | fait | `aventure.e2e.mjs` « ordinateur et tablette : le monde à gauche sur toute la hauteur, la mission à droite, sans vide ni défilement (AVE-14) » |  |
| AVE-15 | P2 | L5 | fait | `aventure.e2e.mjs` « un écran : la carte, une mission, un bouton, sous les plafonds de l'audit (AVE-01, AVE-04, AVE-15) » ; `adventureMap.test.tsx` « one world, one mission, one button: what to do is one sentence, with one counter » |  |
| AVE-16 | P2 | L7 | fait | `personnaliser.e2e.mjs` « Personnaliser à ${width} px : l'aperçu reste en haut, une mention par objet, tout se touche » ; `atelierScreen.test.tsx` « PRF-08, AVE-16 : l'aperçu reste en haut, à 160 points au moins ; quatre catégories, une grille » |  |
| AVE-17 | P3 | L5 | fait | `aventure.e2e.mjs` « changer de monde : les mondes ouverts d'abord, les autres en silhouette, et le choix suit partout (AVE-17) » |  |
| AVE-18 | P3 | L5 | fait | `aventure.e2e.mjs` « chaque balise se touche sans hésiter : 44 px, aucune zone sur une autre, de 320 à 390 px (AVE-18) » ; `adventureMap.test.tsx` « the map takes the screen: nine beacons, 48 points or more each, none over another, and only the one in progress is large » |  |
| COM-01 | P0 | L6 | fait | `communaute.e2e.mjs` « COM-01 : chaque vue tient sous 90 mots, 1,2 écran et 16 commandes, avec des cibles de 44 px » |  |
| COM-02 | P1 | L6 | fait | `communaute.e2e.mjs` « COM-02 et COM-04 : trois mots, trois adresses ; le retour rend la vue et son défilement » ; `communityTouches.test.tsx` « COM-02, COM-10: no part of Communauté is called guild, duel or expedition any more, in the three languages » |  |
| COM-03 | P1 | L6 | fait | `communaute.e2e.mjs` « COM-03 : inviter en trois touches depuis l'Accueil, sans perdre sa place » |  |
| COM-04 | P1 | L6 | fait | `communaute.e2e.mjs` « COM-02 et COM-04 : trois mots, trois adresses ; le retour rend la vue et son défilement » |  |
| COM-05 | P1 | L6 | fait | `communaute.e2e.mjs` « COM-05 : sans ami, un écran, inviter ou rejoindre un défi ouvert » |  |
| COM-06 | P1 | L6 | fait | `communaute.e2e.mjs` « COM-06 et COM-15 : le fil commence par une personne ; portrait, sport, titre, détail, et le même « Bravo » partout » |  |
| COM-07 | P2 | L6 | fait | `communaute.e2e.mjs` « COM-07 : lancer un défi en cinq touches depuis l'Accueil ; mots de tous les jours et durées 7, 14 ou 30 jours » |  |
| COM-08 | P2 | L6 | fait | `communaute.e2e.mjs` « COM-08 : la liste des amis n'a pas de paragraphe ; un lien mène au réglage de confidentialité » |  |
| COM-09 | P2 | L6 | fait | `fair-ranking.e2e.mjs` « classement : un seul, entre amis ; aucun rang mondial nulle part » ; `communityLot8.test.tsx` « C4: the fair ranking is opt-in, then shows progress rather than volume; it is left as easily » |  |
| COM-10 | P2 | L6 | fait | `clubs.e2e.mjs` « clubs : même si le serveur envoyait la liste, un membre ne voit aucun nom » ; `communityLot8.test.tsx` « COM-10: in a club, a member never sees another one, not even their name; in the team, each sees the others » |  |
| COM-11 | P2 | L6 | fait | `communaute-attente.e2e.mjs` « COM-11 : l'équipe se lit comme une conversation ; aucune règle au-dessus du champ ; la durée des messages est dans les réglages » | Dans l'application, lu dans le code : la durée des messages est dans la feuille des réglages de l'équipe (`Team.tsx`). |
| COM-12 | P2 | L6 | fait | `ensembleTitan.test.tsx` « COM-12 : un défi commun se dit en deux nombres au plus, sur sa rangée et dans la feuille » ; `communaute.e2e.mjs` « COM-12 : un défi commun se dit en deux nombres au plus, et la rangée suffit sans l'ouvrir » |  |
| COM-13 | P2 | L6 | fait | `communaute.e2e.mjs` « COM-13 : sur un ordinateur, une colonne de 640 px et les amis à droite ; rien ne défile de côté, de 320 à 1440 px » |  |
| COM-14 | P2 | L6 | fait | `communaute.e2e.mjs` « COM-14 : sans compte, une phrase, un bouton, un écran » |  |
| COM-15 | P3 | L6 | fait | `communaute.e2e.mjs` « COM-06 et COM-15 : le fil commence par une personne ; portrait, sport, titre, détail, et le même « Bravo » partout » ; `accueil.test.tsx` « ACC-09 : un ami, et un bravo qui part une fois » |  |
| COM-16 | P3 | L6 | fait | `duel-links.e2e.mjs` « COM-16 : avec un compte on rejoint d'un toucher ; tout lien qui ne sert plus dit la même phrase et mène à TITAN » |  |
| COM-17 | P3 | L6 | fait | `duel-links.e2e.mjs` « COM-17, statu quo : la page ne nomme personne ; une lecture ratée n'est pas un défi terminé et se réessaie » | Statu quo permis par la mission : la règle du serveur ne donne pas le prénom. |
| PRF-01 | P1 | L7 | fait | `profil.e2e.mjs` « Profil : un écran, 55 mots, 11 commandes au plus, tout ce que la mission demande et rien en double » |  |
| PRF-02 | P1 | L7 | fait | `profil.e2e.mjs` « Profil : un écran, 55 mots, 11 commandes au plus, tout ce que la mission demande et rien en double » |  |
| PRF-03 | P1 | L7 | fait | `profil.test.tsx` « PRF-01, 02, 03, 05 : portrait, année, vitrine, puis une rangée par endroit ; onze commandes au plus, réglages derrière la roue » |  |
| PRF-04 | P2 | L1 | fait | `cloche-reglages.e2e.mjs` « PRF-04 : à 1440 × 900, les Réglages tiennent entiers à l'écran, les rubriques à gauche et leur contenu à droite » |  |
| PRF-05 | P2 | L7 | fait | `profil.e2e.mjs` « Mon année : 52 semaines et trois chiffres, les mêmes que le journal » ; `profil.test.tsx` « PRF-01, 02, 03, 05 : portrait, année, vitrine, puis une rangée par endroit ; onze commandes au plus, réglages derrière la roue » |  |
| PRF-06 | P2 | L1 | fait | `navigation.e2e.mjs` « Réglages : un toucher depuis le Profil, un titre, aucun volet ; quatre groupes, chaque réglage en trois touchers » ; `settingsGroups.test.tsx` « four groups, in the order of the mission » |  |
| PRF-07 | P2 | L1 | fait | `reglages.test.mjs` « PRF-07 : aucun réglage ne renvoie à un autre appareil ; NAV-03 : aucun volet ; NAV-19 : les animations sont ici » |  |
| PRF-08 | P2 | L7 | fait | `personnaliser.e2e.mjs` « Personnaliser à ${width} px : l'aperçu reste en haut, une mention par objet, tout se touche » |  |
| PRF-09 | P2 | L7 | fait | `personnaliser.e2e.mjs` « Personnaliser à ${width} px : l'aperçu reste en haut, une mention par objet, tout se touche » |  |
| PRF-10 | P3 | L7 | fait | `personnaliser.e2e.mjs` « Personnaliser à ${width} px : l'aperçu reste en haut, une mention par objet, tout se touche » | Le même essai cherche « jamais », « pas de » et « ne s’achète » dans l'écran. |
| PRF-11 | P3 | L7 | fait | `profil.e2e.mjs` « Carte publique : l'aperçu suit chaque interrupteur, sur le même écran, et c'est la carte que les autres voient » ; `cartePublique.test.tsx` « PRF-11 : l'aperçu montre ce que les autres verraient, avec six sports au plus et les trois insignes » |  |
| PRF-12 | P3 | L10 | fait | `screens.test.tsx` « PRF-12, AID-03 : « À propos » dit la version seule ; « Signaler » ne dit qu'une phrase à la fois » |  |
| ABO-01 | P1 | L7 | fait | `profil.e2e.mjs` « TITAN+ : un écran, 80 mots, quatre avantages, un bouton vers Google Play et le prix à la boutique » |  |
| ABO-02 | P1 | L7 | fait | `profil.e2e.mjs` « TITAN+ : un écran, 80 mots, quatre avantages, un bouton vers Google Play et le prix à la boutique » ; `titanPlusScreen.test.tsx` « ABO-01, 02, 03: one screen — two periods, the advantages, the store's own price, one button, fairness last » |  |
| ABO-03 | P2 | L7 | fait | `profil.e2e.mjs` « TITAN+ : sur l'iPhone, ni prix ni Google Play ; le bouton ouvre la page des offres » ; `twa-no-checkout.e2e.mjs` « on the web the one button leads to Google Play, without a checkout button » |  |
| ABO-04 | P2 | L7 | fait | `progres.e2e.mjs` « ABO-04 : un abonné voit la période d'avant à l'ouverture, sans demande de plus ; sans TITAN+, rien ne prend sa place » ; `statistiques.test.tsx` « ABO-04 : un abonné voit la période d'avant à l'ouverture ; sans TITAN+ ou sur un carnet incomplet, rien ne prend sa place » |  |
| ABO-05 | P2 | L9 | fait | `entree.test.tsx` « « sans publicité » is said by the TITAN+ offer only; the privacy page states a fact about a build without ads » |  |
| COA-01 | P1 | L8 | fait | `coach-l8.e2e.mjs` « COA-01 : le dernier message, la réponse et la prochaine séance se voient sans défiler, au téléphone et sur un ordinateur » |  |
| COA-02 | P1 | L8 | fait | `coach-l8.e2e.mjs` « COA-02 : cinq sportifs se comparent sans défiler, « à voir d'abord » en haut, et chaque action dit quoi faire » |  |
| COA-03 | P2 | L8 | fait | `coach-l8.e2e.mjs` « COA-03 : ni « (s) », ni « UTC », ni « sRPE », ni mots techniques, sur chaque écran et dans chaque feuille » |  |
| COA-04 | P2 | L8 | fait | `coach-l8.e2e.mjs` « COA-04 : accepter un coach en trois touchers, « ${choix} » n'ouvre que ce qu'il dit » |  |
| COA-05 | P2 | L8 | fait | `coachConversation.test.tsx` « COA-05: from the list, the answer is written and sent in three touches: the athlete, the field, « Envoyer » » |  |
| COA-06 | P2 | L8 | fait | `coach-l8.e2e.mjs` « COA-06 : sans coach, rien dans la navigation ; le Profil propose « Inviter mon coach », et l'espace coach ne se montre qu'à un coach » |  |
| COA-07 | P3 | L8 | fait | `coach-l8.e2e.mjs` « COA-07 : trois onglets au plus ; Programmes n'existe que si son drapeau est ouvert » |  |
| AID-01 | P2 | L7 | fait | `aide.e2e.mjs` « Aide : une recherche, dix questions, un seul bouton « Nous écrire », deux écrans au plus » |  |
| AID-02 | P2 | L9 | fait | `aide.test.tsx` « AID-02 : questions, puis contact ; aucune visite ni guide. L'aide du site, le recours et À propos restent à un toucher » |  |
| AID-03 | P3 | L10 | fait | `screens.test.tsx` « PRF-12, AID-03 : « À propos » dit la version seule ; « Signaler » ne dit qu'une phrase à la fois » |  |
| AID-04 | P3 | L10 | fait | `resultat.e2e.mjs` « AID-04, hors ligne : on enregistre sans quitter son écran, l'XP sera comptée à la prochaine connexion, puis confirmée au retour » ; `hors-ligne.e2e.mjs` « AID-04 : à ${largeur} px et ${taille} %, le réseau coupé se dit en une ligne sous le titre ; le lecteur d'écran l'entend tomber et revenir » |  |
| ENT-01 | P1 | L9 | fait | `connexion.e2e.mjs` « ENT-01 : la connexion tient sur un écran, en 40 mots au plus, à ${width} × ${height} » |  |
| ENT-02 | P2 | L9 | fait | `connexion.e2e.mjs` « ENT-02 : créer un compte demande deux champs et une case, et envoie le nom provisoire » |  |
| ENT-03 | P2 | L9 | fait | `entree.e2e.mjs` « ENT-03 : neuf sports, une recherche, Importer, aucun paragraphe, à ${width} × ${height} » |  |
| ENT-04 | P2 | L9 | fait | `ga4-consent.e2e.mjs` « ENT-04: the question never covers the main button of ${path} at 360 × 640 » |  |
| ENT-05 | P2 | L9 | fait | `entree.test.tsx` « %s: twenty words at most, with « Essayer sans compte » too » |  |
| ENT-06 | P2 | L9 | fait | `entree.test.tsx` « ENT-06: no word is cut at the largest text size » ; `entree.e2e.mjs` « ENT-06 : « Par quoi commences-tu ? » reste entier au texte à 200 %, à ${width} px » |  |
| ENT-07 | P3 | L9 | fait | `connexion.e2e.mjs` « ENT-07 : l'inscription rappelle ce que la personne a noté sans compte » |  |
| PUB-01 | P1 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-01 : l'écran du produit se voit sans défiler, net et léger, dans la langue de la page, à ${taille[0]} px » |  |
| PUB-02 | P1 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-02 : un seul bouton plein dans le contenu d'un écran, rien ne déborde, à ${taille.join(" × ")} » |  |
| PUB-03 | P2 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-03 : l'accueil a quatre sections et tient en trois écrans et demi à ${taille.join(" × ")} » |  |
| PUB-04 | P2 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-04 : trois gabarits distincts, chacun avec une vraie image du produit » |  |
| PUB-05 | P2 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-05, PUB-07 : six usages, chacun avec sa capture ; les coachs voient leur espace » |  |
| PUB-06 | P2 | L9 | fait | `ga4-consent.e2e.mjs` « PUB-06: the footer says « Gérer la mesure d'audience », and the privacy policy names that button in its three languages » |  |
| PUB-07 | P2 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-05, PUB-07 : six usages, chacun avec sa capture ; les coachs voient leur espace » |  |
| PUB-08 | P3 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-08 : le pied de page a quatre groupes de quatre liens, et rien d'autre à parcourir » | Le bouclier SEO compte les liens internes : ni P0 ni P1. |
| PUB-09 | P3 | L9 | fait | `public-gabarits.e2e.mjs` « PUB-09 : les langues sont dans le pied de page et dans le menu, jamais dans le premier écran » |  |
| PUB-10 | P3 | L10 | reste | — | Les six images et leur outil sont prêts dans `mobile/docs/play-store/` ; elles seront refaites sur la version finale, puis envoyées par le propriétaire. |
| DES-01 | P2 | L0 | fait | `regles-ecrans.e2e.mjs` « une couleur par espace » ; `uiComponents.test.tsx` « takes the colour of the space, and lime only for a session » | Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| DES-02 | P2 | L0 | fait | `jetons.test.mjs` « DES-02 : un texte secondaire garde un contraste d'au moins 6,5 sur chaque fond, et fait 14 px au moins » ; `theme.test.ts` « the dimmest tone (decorative only) is never a text or placeholder colour » |  |
| DES-03 | P1 | L0 | fait | `regles-ecrans.e2e.mjs` « aucun paysage derrière un formulaire » | Une exception gardée : le haut de `/titan-plus`, page publique avec une phrase et un bouton. Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| DES-04 | P1 | L0 | fait | `regles-ecrans.e2e.mjs` « les tailles de l'échelle, sept au plus par écran » ; `regles.test.ts` « DES-04 : aucune taille de texte hors de l'échelle, sauf la barre d'onglets d'iOS » | Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| DES-05 | P2 | L0 | en partie | `jetons.test.mjs` « DES-05 : aucune couleur, taille de texte ou rayon en dur dans les nouvelles feuilles » | Nouvelles feuilles sans valeur en dur. Avec les anciennes, il y a 34 feuilles et 643 Ko, pour 160 Ko visés. Suite sur `design/hd3-l10-fonctions`. |
| DES-06 | P1 | L0 | à confirmer | — | Le test des trois secondes demande des personnes. Aucun essai ne le remplace. |
| DES-07 | P2 | L0 | fait | `regles-ecrans.e2e.mjs` « aucune carte dans une carte » | Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| DES-08 | P2 | L0 | fait | `regles-ecrans.e2e.mjs` « un seul bouton plein dans le contenu » | Les pages publiques d'accueil et de fonctions ont un bouton plein en haut et un en bas, jamais dans le même écran. Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| DES-09 | P2 | L0 | fait | `public-gabarits.test.mjs` « chaque page publique suit un des trois gabarits, avec une image réelle du produit prise dans la liste » ; `regles-textes.test.mjs` « DES-09 : ${f} ne pose plus de petite étiquette au-dessus d'un titre » | L'essai lit dix fichiers du site. Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| DES-10 | P2 | L0 | fait | `regles-ecrans.e2e.mjs` « deux informations au plus par ligne secondaire » ; `regles-textes.test.mjs` « DES-10 : ${f} n'écrit plus de « · » entre deux informations » ; `regles.test.ts` « DES-10 : plus de « · » dans un texte de l'application ; une virgule, deux-points ou une ligne » ; `communityTouches.test.tsx` « DES-10: an old share keeps its « · » in the database, never on the screen » | Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| DES-11 | P2 | L0 | fait | `ui-composants.test.mjs` « DES-11 : une icône seule a toujours un nom accessible, une icône décorative reste muette » ; `uiComponents.test.tsx` « an icon alone has a name and a full target » |  |
| DES-12 | P2 | L0 | fait | `composants.e2e.mjs` « DES-12 : les animations durent moins de 200 ms, et disparaissent quand le téléphone le demande » ; `navigationMotion.test.tsx` « the Android reduced-motion preference disables stack, tab and session-result transitions » |  |
| DES-13 | P3 | L1 | fait | `shell-nav.test.mjs` « NAV-13 : la barre du haut n'a que deux cibles, une cloche et un portrait, chacune nommée ; ni niveau, ni pastille, ni écusson » ; `navigationWords.test.ts` « DES-13: the crest of a rank is drawn in Profil, in the Carnet and its ladder of ranks (L5) » |  |
| DES-14 | P3 | L0 | fait | `regles-ecrans.e2e.mjs` « un seul style de sélection » | Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| ACS-01 | P2 | L3 | fait | `seances.e2e.mjs` « La liste : un mois après l'autre, son total discret, une rangée par séance avec sa mesure (ACS-01, PRO-34) » ; `seances.test.tsx` « le calendrier : un mois, l'icône du sport dans la case, des zones de 48 px, un jour ouvre sa séance » |  |
| ACS-02 | P2 | L3 | fait | `progres.e2e.mjs` « ACS-02 : « Voir les valeurs » ouvre le tableau de la courbe, le retour du téléphone le ferme » ; `detailSeance.test.tsx` « PRO-16, ACS-02 : kilomètre par kilomètre, le temps écrit, le plus rapide nommé, à droite » |  |
| ACS-03 | P2 | L2 | à confirmer | — | Pas d'essai : aucun n'ouvre le vrai clavier. À regarder sur un petit iPhone, 375 × 667, comme l'écrit `RECONSTRUCTION.md`. |
| ACS-04 | P2 | L2 | à confirmer | `saisie.e2e.mjs` « SEA-08 et ACS-04 : cases de 48 px, valeur choisie à l'ouverture, en-têtes de colonnes, Entrée passe à la case suivante » ; `seance-vues.test.mjs` « SEA-07, ACS-04 : la musculation est un vrai tableau, avec la dernière fois sur chaque ligne » | Tableau et noms essayés. La lecture au lecteur d'écran demande un vrai appareil. |
| PLT-01 | P1 | L0 | fait | `retour.e2e.mjs` « le retour ferme la feuille et reste sur la page ; le retour suivant quitte la page » | Joué aussi dans Chrome sur deux émulateurs Android, avec le vrai bouton retour, et dans Safari sur un simulateur iPhone (`tests/mobiles/`, `web-mobiles.yml`). Le geste du doigt sur un vrai iPhone reste à regarder. |
| PLT-02 | P1 | L1 | à confirmer | `rootNavigation.test.tsx` « PLT-02: the stack is the native one and keeps the swipe back from the edge » | La recette sur un iPhone réel reste à faire. |
| PLT-03 | P2 | L10 | reste | `retourPredictif.test.ts` « PLT-03: the predictive back gesture is off, and the installed React Native is the reason » | Décision écrite dans `lots/L10.md` : pas activé avec la version installée de React Native. L'essai rougit quand elle change. |
| PLT-04 | P2 | L10 | fait | lu : `mobile/app.config.ts` | Décision écrite dans `lots/L10.md` : `supportsTablet: false`, hors de la première version. |
| PLT-05 | P3 | L0 | fait | `noir-unique.test.mjs` « toutes les pages annoncent le même noir au navigateur » ; `noir-unique.test.mjs` « l'application installée et les gabarits portent le même noir » |  |
| PLT-06 | P2 | L10 | fait | `i18nCatalog.test.ts` « English and German have exactly the French keys, placeholders and plural shape » | La phrase « en cours de relecture » est retirée. Les textes anglais et allemands des écrans refaits sont relus par une machine, pas par une personne dont c'est la langue. |
| PLT-07 | P2 | L0 | en partie | `textes-cles.test.mjs` « PLT-07 : aucun texte écrit en dur dans un écran refait, hors de ceux déjà comptés » | 265 textes restent dans le code de quinze fichiers ; l'essai refuse d'en ajouter. Les déplacer ne changerait rien à l'écran et risquerait une erreur en fin de chantier : décision de les laisser. |
| TXT-01 | P1 | L10 | fait | `statistiques.test.tsx` « TXT-01 : tous les sports ensemble, l'écran dit 80 mots au plus, titre et vues compris ; les noms longs s'écrivent court » ; lu : `docs/human-design-iii/lots/L10-fin.md, section 4` | Site : 28 % des mots de `main` ; 17 % sans la liste des séances. Application : 43 % et 29 %. Ce qui dépasse le tiers, ce sont les mesures et la note de la personne, ou un écran déjà sous son plafond. |
| TXT-02 | P2 | L10 | fait | `regles-ecrans.e2e.mjs` « aucun sous-titre qui répète son titre » | Application : 88 écrans mesurés sur l'aperçu (`outils/regles-app.mjs`, journal L10-fin, section 3), pas sur un téléphone. |
| TXT-03 | P2 | L10 | fait | `regles-ecrans.e2e.mjs` « aucun slogan » ; `entree.test.tsx` « no slogan at the entry: Bienvenue and the sign-up form » |  |
| TXT-04 | P3 | L0 | fait | `formats.test.mjs` « les nombres du Web suivent la règle commune » ; `formats.test.ts` « numbers read the same on the website, Android and iOS » |  |
