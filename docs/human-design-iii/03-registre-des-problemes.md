# 03. Registre des problèmes

**238 problèmes** relevés en regardant et en utilisant TITAN : **11 P0, 78 P1, 118 P2, 31 P3**.

P0 : empêche une expérience correcte. P1 : dégrade fortement la qualité. P2 : amélioration importante. P3 : finition.

Les défauts dus au compte de démonstration (objectif de novembre affiché en décembre, services simulés absents) ont été écartés. Les données complètes existent aussi en [CSV](donnees/problemes.csv) et en [JSON](donnees/problemes.json).

## Répartition

| Famille | P0 | P1 | P2 | P3 | Total |
|---|--:|--:|--:|--:|--:|
| [Navigation et organisation](#nav) | 3 | 10 | 11 | 2 | 26 |
| [Accueil](#acc) | 1 | 9 | 9 | 2 | 21 |
| [Séance : choisir, saisir, vivre, résultat](#sea) | 2 | 15 | 13 | 3 | 33 |
| [Progrès : séances, statistiques, records](#pro) | 3 | 13 | 18 | 3 | 37 |
| [Planning et objectifs](#pla) | 0 | 4 | 6 | 2 | 12 |
| [Aventure](#ave) | 1 | 6 | 9 | 2 | 18 |
| [Communauté](#com) | 1 | 5 | 8 | 3 | 17 |
| [Profil et réglages](#prf) | 0 | 3 | 6 | 3 | 12 |
| [TITAN+ et publicité](#abo) | 0 | 2 | 3 | 0 | 5 |
| [Coaching](#coa) | 0 | 2 | 4 | 1 | 7 |
| [Aide et états](#aid) | 0 | 0 | 2 | 2 | 4 |
| [Entrée dans l’application](#ent) | 0 | 1 | 5 | 1 | 7 |
| [Site public](#pub) | 0 | 2 | 5 | 3 | 10 |
| [Identité visuelle et design system](#des) | 0 | 3 | 9 | 2 | 14 |
| [Accessibilité](#acs) | 0 | 0 | 4 | 0 | 4 |
| [Conventions de plateforme](#plt) | 0 | 2 | 4 | 1 | 7 |
| [Textes](#txt) | 0 | 1 | 2 | 1 | 4 |
| **Total** | **11** | **78** | **118** | **31** | **238** |

| Plateforme concernée | Problèmes |
|---|--:|
| Web | 106 |
| Toutes | 60 |
| Android et iOS | 35 |
| Web mobile | 12 |
| Web ordinateur | 9 |
| Site public | 9 |
| iOS | 4 |
| Android | 2 |
| Web tablette | 1 |

| Lot de reconstruction | Problèmes |
|---|--:|
| L0 Fondations | 17 |
| L1 Navigation et réglages | 21 |
| L2 Séance | 33 |
| L3 Progrès | 40 |
| L4 Accueil et planning | 34 |
| L5 Aventure | 18 |
| L6 Communauté | 17 |
| L7 Profil, TITAN+, aide | 14 |
| L8 Coaching | 7 |
| L9 Entrée et site public | 21 |
| L10 Finitions et publication | 16 |

## Les 11 problèmes critiques

| N° | Écran | Problème | Lot |
|---|---|---|---|
| HD3-NAV-01 | Menu « Plus » | Neuf destinations importantes (Planifier, Semaine, Records, Carrière, Objectifs, Coaching, Atelier, Assistance, Réglages) sont derrière un hamburger. | L1 |
| HD3-NAV-02 | Navigation | Le site et l’application n’ont pas les mêmes onglets : Accueil, Journal, Séance, Aventure, Communauté d’un côté ; QG, Progrès, Séance, Aventure, Profil de l’autre. | L1 |
| HD3-NAV-03 | Réglages | « Réglages » n’ouvre pas un écran de réglages : le lien descend à 1 087 px dans le Profil, sur un volet parmi quatre. Le titre affiché reste « Profil ». | L1 |
| HD3-ACC-01 | Accueil | Le premier bouton de l’écran est « Voir l’objectif ». Enregistrer une séance n’est proposé que par l’onglet central. | L4 |
| HD3-SEA-14 | LIVE, préparation | Avant de courir : choisir LIVE, un sport, puis une page de 2 163 px sur l’intention, l’objectif, l’immersion, les missions et la récupération. | L2 |
| HD3-SEA-15 | LIVE, en cours | Pendant l’effort, trois rangées d’onglets, l’en-tête et la barre du bas restent visibles et actifs. | L2 |
| HD3-PRO-01 | Détail d’une séance | Le retour du téléphone, fiche ouverte, quitte tout le Journal et revient à l’accueil. La position dans la liste est perdue. | L3 |
| HD3-PRO-02 | Statistiques | Les vraies courbes de progression sont dans un volet fermé, « Tendances et comparaisons », au milieu d’une page de 5 269 px. | L3 |
| HD3-PRO-03 | Statistiques | La page Semaine compte 6,2 écrans, 14 titres et 13 paragraphes. Même avec une seule séance, elle fait 3 697 px. | L3 |
| HD3-AVE-01 | Aventure | Pour comprendre où l’on en est : mondes, chapitre, balise, voie, obstacle, gardienne, préparatifs, rencontres, quêtes, sentiers, carnet. Douze titres. | L5 |
| HD3-COM-01 | Communauté | Une page de 3 921 px : 101 commandes, 24 titres, neuf volets. | L6 |

<a id="nav"></a>

## Navigation et organisation

**HD3-NAV-01 · P0 · Web mobile · Menu « Plus »** · [capture](captures/web-mobile/menu-regular.webp)

Neuf destinations importantes (Planifier, Semaine, Records, Carrière, Objectifs, Coaching, Atelier, Assistance, Réglages) sont derrière un hamburger.

- Effet : On ne découvre pas ces écrans, ou on les cherche au hasard.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Supprimer ce menu. Chaque destination rejoint un onglet : Progrès, Planning (depuis l’Accueil) ou Profil.
- Validé quand : Aucun bouton de menu sur téléphone. Les 16 parcours du document 06 se font avec les seuls éléments visibles.
- Complexité élevée, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `js/app/shell.js`

**HD3-NAV-02 · P0 · Toutes · Navigation** · [capture](maquettes/planches/av-plateformes.webp)

Le site et l’application n’ont pas les mêmes onglets : Accueil, Journal, Séance, Aventure, Communauté d’un côté ; QG, Progrès, Séance, Aventure, Profil de l’autre.

- Effet : Un utilisateur des deux doit réapprendre. L’ensemble ressemble à deux produits.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Cinq onglets identiques partout : Accueil, Progrès, Séance, Aventure, Communauté.
- Validé quand : Mêmes cinq libellés, même ordre, mêmes icônes sur les trois plateformes, et dans les trois langues de l’application native. Sur ordinateur, « Planning » s’ajoute dans la colonne : c’est la seule exception.
- Complexité moyenne, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `mobile/src/navigation/Tabs.tsx`, `mobile/src/i18n/messages/common.ts`

**HD3-NAV-03 · P0 · Web · Réglages** · [capture](captures/parcours/reg-04.webp)

« Réglages » n’ouvre pas un écran de réglages : le lien descend à 1 087 px dans le Profil, sur un volet parmi quatre. Le titre affiché reste « Profil ».

- Effet : On croit s’être trompé. Langue, notifications et compte sont introuvables.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Créer un vrai écran Réglages à l’adresse /reglages.
- Validé quand : Un toucher depuis le Profil ouvre un écran titré « Réglages », sans volet. /profile#preferences y conduit, par le code de la page Profil : un fragment n’arrive jamais au serveur.
- Complexité moyenne, lot L1, après L0. Fichiers : `js/app/profil.js`, `js/app/shell-nav.js`, `netlify.toml`

**HD3-NAV-04 · P1 · Web ordinateur · Menu latéral** · [capture](captures/web-bureau/qg-regular.webp)

Quatorze entrées à plat dans la colonne de gauche, sans groupe ni priorité.

- Effet : Il faut lire toute la liste à chaque visite.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Un bouton « Nouvelle séance », cinq entrées, et en bas l’espace coach, les réglages, le portrait.
- Validé quand : La colonne contient le bouton, cinq entrées (Accueil, Planning, Progrès, Aventure, Communauté), Espace coach pour un coach, Réglages et le portrait, rien d’autre, entrée active visible sans survol.
- Complexité moyenne, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `css/ascension.css`

**HD3-NAV-05 · P1 · Web · Progrès** · [capture](captures/web-mobile/journal-regular.webp)

Semaine, Records, Carrière et Objectifs existent deux fois : dans le menu et en sous-onglets du Journal.

- Effet : On ne sait plus où l’on est. Le même écran a deux chemins et deux noms.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Une seule place : les segments Séances, Statistiques, Records de l’onglet Progrès.
- Validé quand : Chaque écran a un seul chemin dans la navigation.
- Complexité moyenne, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `js/app/shell.js`

**HD3-NAV-06 · P1 · Web · Progrès** · [capture](captures/web-mobile/journal-regular.webp)

L’onglet s’appelle « Journal », la barre du haut dit « Progrès », le titre dit « Journal ».

- Effet : Trois noms pour un même endroit.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Onglet, barre et titre disent « Progrès ». La vue active est nommée par le segment.
- Validé quand : Le libellé de l’onglet et le titre de l’écran sont identiques.
- Complexité faible, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `journal.html`

**HD3-NAV-07 · P1 · Web · Navigation** · [capture](captures/web-mobile/semaine-regular.webp)

Le mot « Statistiques » n’apparaît nulle part. Les courbes sont sous « Semaine ».

- Effet : La personne qui cherche ses statistiques conclut qu’il n’y en a pas.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Nommer la vue « Statistiques ».
- Validé quand : Un testeur à qui l’on demande « tes statistiques de course » y arrive en deux touchers sans hésiter.
- Complexité faible, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `js/app/semaine.js`, `stats.html`

**HD3-NAV-08 · P1 · Web · Toutes les fonctions** · [capture](captures/web-mobile/fonctions-regular.webp)

Un annuaire de 40 lignes, avec recherche et épingles, sert de plan de secours à la navigation.

- Effet : Le produit avoue qu’on s’y perd.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Supprimer la page. /fonctions redirige vers l’Aide.
- Validé quand : Adresse redirigée, aucun lien restant.
- Complexité faible, lot L10, après L1 à L8. Fichiers : `fonctions.html`, `js/app/fonctions.js`, `js/core/directory.js`, `netlify.toml`

**HD3-NAV-09 · P1 · Android et iOS · Toutes les fonctions** · [capture](captures/android/fonctions.webp)

Le même annuaire existe dans l’application (3,9 écrans, 76 commandes).

- Effet : Même aveu, et un écran de plus à maintenir.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Supprimer l’écran.
- Validé quand : Écran et route retirés, liens profonds redirigés vers l’Aide.
- Complexité faible, lot L10, après L1 à L8. Fichiers : `mobile/src/screens/settings/FonctionsScreen.tsx`, `mobile/src/navigation/RootNavigator.tsx`

**HD3-NAV-10 · P1 · Android et iOS · TITAN sur le site** · [capture](captures/android/webhub.webp)

Un écran entier liste ce qui n’existe que sur le site : comparaisons, espace coach, votes, prévision détaillée.

- Effet : L’application se présente elle-même comme incomplète.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Supprimer l’écran. Intégrer la comparaison et le planning ; ouvrir l’espace coach sur le site depuis la seule ligne « Espace coach ».
- Validé quand : Aucun écran ne présente l’application comme moins complète que le site.
- Complexité moyenne, lot L10, après L3, L4. Fichiers : `mobile/src/screens/settings/WebHubScreen.tsx`

**HD3-NAV-11 · P1 · Android et iOS · Communauté** · [capture](captures/android/community.webp)

La Communauté n’a pas d’onglet. On l’atteint par le QG ou par le Profil.

- Effet : Les amis et les défis restent invisibles pour la plupart.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Lui donner le cinquième onglet ; le Profil passe derrière le portrait.
- Validé quand : Communauté atteinte en un toucher.
- Complexité moyenne, lot L1, après L0. Fichiers : `mobile/src/navigation/Tabs.tsx`

**HD3-NAV-12 · P1 · Android et iOS · Première utilisation** · [capture](captures/android/guide.webp)

Trois systèmes d’aide coexistent : visite en quatre étapes, « Bien démarrer » en douze étapes, questions fréquentes.

- Effet : On demande de lire avant de faire.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Supprimer la visite et le guide. L’interface doit se suffire ; l’Aide répond au reste.
- Validé quand : Aucune visite guidée. Première séance enregistrée en 7 touchers au plus après l’ouverture.
- Complexité moyenne, lot L9, après L1, L2. Fichiers : `mobile/src/screens/auth/TourScreen.tsx`, `mobile/src/screens/settings/GuideScreen.tsx`, `mobile/src/lib/tour.ts`

**HD3-NAV-13 · P1 · Web · Toutes les pages** · [capture](captures/web-mobile/qg-regular.webp)

La barre du haut aligne un menu, une pastille de couleur, le niveau et un portrait encadré.

- Effet : Un coin chargé, sans action claire.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une cloche et un portrait. Le niveau vit dans l’Aventure et le Profil.
- Validé quand : Deux cibles dans la barre du haut, 44 px chacune.
- Complexité faible, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `js/app/crest.js`

**HD3-NAV-14 · P2 · Web · Coaching** · [capture](captures/parcours/desk-05.webp)

L’entrée « Coaching » ouvre une page titrée « Suivi sportif ».

- Effet : Doute sur la destination.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Un seul mot : « Mon coach » côté sportif, « Espace coach » côté coach.
- Validé quand : Libellé du lien et titre de page identiques.
- Complexité faible, lot L1, après L0. Fichiers : `coaching.html`, `js/app/shell-nav.js`

**HD3-NAV-15 · P2 · Web · Atelier** · [capture](captures/parcours/desk-06.webp)

L’entrée « Mon Atelier » ouvre « Atelier » à l’adresse /boutique.

- Effet : Trois mots, dont un qui annonce une vente.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : « Personnaliser », depuis le portrait. L’adresse /boutique reste valable.
- Validé quand : Un seul nom visible.
- Complexité faible, lot L1, après L0. Fichiers : `boutique.html`, `js/app/atelier.js`, `js/app/shell-nav.js`

**HD3-NAV-16 · P2 · Web · Accueil** · [capture](captures/web-mobile/introuvable-visitor.webp)

L’accueil s’appelle « Accueil » dans la barre, « QG » dans les textes et les boutons.

- Effet : Jargon inutile dès les premières minutes.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Écrire « Accueil » partout.
- Validé quand : Aucune occurrence de « QG » dans les textes affichés.
- Complexité faible, lot L1, après L0. Fichiers : `404.html`, `js/core/directory.js`, `mobile/src/i18n/messages/common.ts`

**HD3-NAV-17 · P2 · Toutes · Vocabulaire** · [capture](captures/android/plan.webp)

Un même outil s’appelle « Planifier », « Planning », « Prévoir », « Semaine type » ou « Ma cadence ».

- Effet : Impossible de savoir s’il s’agit d’une ou de cinq fonctions.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : « Planning » partout.
- Validé quand : Glossaire du document 04 respecté, contrôlé par un test de vocabulaire.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/prevoir.js`, `js/app/planifier.js`, `mobile/src/i18n/messages/progress.ts`

**HD3-NAV-18 · P2 · Toutes · Aventure** · [capture](captures/web-mobile/aventure-regular.webp)

Les quatre mondes ont deux jeux de noms : « L’archipel des Marées, Les forges d’Obsidienne, La citadelle des Aurores » et « Les Îles des Marées, La Forge des Titans, Les Hauts des Aurores ».

- Effet : L’univers perd sa crédibilité.
- Cause probable : Le catalogue d’images et les textes de quêtes ont été écrits à des moments différents.
- Correction : Garder les noms affichés sur la carte et corriger les autres textes, sans toucher aux identifiants.
- Validé quand : Un test compare tous les noms de mondes au glossaire.
- Complexité moyenne, lot L5, après L0. Fichiers : `js/core/adventure-chronicles.js:19`, `js/core/adventure-rpg.js:6`, `js/core/adventure-quests.js:39`, `js/core/gps-session.js:186`, `js/renaissance-catalog.js:144`

**HD3-NAV-19 · P2 · Web mobile · Menu « Plus »** · [capture](captures/web-mobile/menu-regular.webp)

Un réglage d’animations et des liens légaux occupent le bas du menu de navigation.

- Effet : Mélange de destinations et de réglages.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Déplacer vers Réglages.
- Validé quand : Plus de réglage dans la navigation.
- Complexité faible, lot L1, après L0. Fichiers : `js/app/shell-nav.js`

**HD3-NAV-20 · P2 · Web ordinateur · Toutes les pages** · [capture](captures/web-bureau/live-regular.webp)

Chaque page a sa propre largeur : pleine largeur, 900 px à gauche, colonne centrée.

- Effet : L’écran « saute » d’une page à l’autre.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Deux gabarits seulement : lecture (720 px) et tableau de bord (1 160 px), centrés dans la zone utile.
- Validé quand : Les titres de deux pages consécutives commencent au même pixel.
- Complexité moyenne, lot L1, après L0. Fichiers : `css/ascension.css`, `css/ascension-app.css`

**HD3-NAV-21 · P2 · Web tablette · Toutes les pages** · [capture](captures/parcours/w820-01.webp)

À 820 px, l’écran est un téléphone étiré : barre du bas, une seule colonne très large.

- Effet : Lignes trop longues, espace perdu.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Rail d’icônes à gauche dès 700 px, deux colonnes à partir de 1 000 px.
- Validé quand : Rail visible de 700 à 1 099 px, aucune ligne de texte au-delà de 75 caractères.
- Complexité moyenne, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `css/ascension.css`

**HD3-NAV-22 · P2 · Web mobile · Petits téléphones** · [capture](captures/parcours/w320-04.webp)

À 320 et 360 px, des informations sont coupées (« 36 séances, fa… »).

- Effet : Donnée illisible sur les téléphones compacts.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Autoriser deux lignes, supprimer l’information secondaire en dessous de 360 px.
- Validé quand : Aucune troncature de chiffre à 320 px.
- Complexité faible, lot L10, après L0. Fichiers : `css/ascension-app.css`

**HD3-NAV-23 · P2 · Android et iOS · Navigation** · [capture](captures/android/progress.webp)

Six liens-icônes puis trois onglets internes dans l’écran Progrès.

- Effet : Deux systèmes de navigation empilés dans un écran.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Trois segments, plus rien d’autre.
- Validé quand : Un seul niveau de navigation interne.
- Complexité moyenne, lot L3, après L1. Fichiers : `mobile/src/screens/progress/ProgressScreen.tsx`

**HD3-NAV-24 · P2 · Web · Notifications** · [capture](captures/web-mobile/qg-regular.webp)

Aucun endroit ne rassemble les demandes d’amis, invitations et rappels. /notifications redirige vers l’accueil.

- Effet : On passe à côté d’une invitation.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une cloche avec un point, qui ouvre une liste courte avec l’action à droite.
- Validé quand : Une demande d’ami reçue se traite en deux touchers depuis l’Accueil ou la Communauté.
- Complexité moyenne, lot L1, après L0. Fichiers : `js/app/shell-nav.js`, `netlify.toml`, `js/app/communaute.js`

**HD3-NAV-25 · P3 · Web mobile · Toutes les pages** · [capture](captures/parcours/a-01.webp)

L’icône du menu est décalée dans sa case sur le site public.

- Effet : Premier signe d’amateurisme.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Recentrer lors de la refonte de l’en-tête public.
- Validé quand : Icône centrée au pixel près.
- Complexité faible, lot L9, après L0. Fichiers : `css/public.css`

**HD3-NAV-26 · P3 · Web · Pied de page** · [capture](captures/parcours/err-01.webp)

Le pied de page public (27 liens) apparaît sous la page introuvable.

- Effet : La page paraît cassée et trop longue.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Page d’erreur sans pied de page.
- Validé quand : Page introuvable visible en un seul écran.
- Complexité faible, lot L9, après L0. Fichiers : `404.html`, `css/public.css`


<a id="acc"></a>

## Accueil

**HD3-ACC-01 · P0 · Web · Accueil** · [capture](captures/web-mobile/qg-regular.webp)

Le premier bouton de l’écran est « Voir l’objectif ». Enregistrer une séance n’est proposé que par l’onglet central.

- Effet : L’action principale du produit n’est pas l’action principale de l’accueil.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Montrer la séance prévue aujourd’hui avec « Démarrer » et « Déjà fait », sinon « Refaire » la séance habituelle.
- Validé quand : Le premier bouton visible sans défiler lance ou enregistre une séance.
- Complexité élevée, lot L4, après L0, L2. Fichiers : `js/app/qg.js`, `js/core/progress.js:452`

**HD3-ACC-02 · P1 · Web · Accueil** · [capture](captures/web-mobile/entier/qg.webp)

3,4 écrans, 11 rubriques, 303 mots et 14 zones dépliantes.

- Effet : Rien ne ressort. On ne revient pas pour lire une page.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : 1,4 écran : semaine, séance du jour, un objectif, une ligne d’aventure, deux séances, une nouvelle d’ami.
- Validé quand : Plafonds de l’Accueil tenus : 120 mots, 1,5 écran, 22 commandes à 390 × 844.
- Complexité élevée, lot L4, après L0, L2. Fichiers : `js/app/qg.js`, `aujourdhui.html`

**HD3-ACC-03 · P1 · Web · Accueil** · [capture](captures/web-mobile/entier/qg.webp)

La semaine est montrée deux fois (cases du haut, puis « Rythme d’entraînement »).

- Effet : Même information, deux dessins, deux lectures.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une seule représentation : la crête et les sept jours.
- Validé quand : Une seule occurrence de la semaine.
- Complexité moyenne, lot L4, après L0. Fichiers : `js/app/qg.js`, `js/core/program-grid.js`

**HD3-ACC-04 · P1 · Web · Accueil** · [capture](captures/web-mobile/entier/qg.webp)

L’objectif « Un mois en mouvement » apparaît en titre puis à nouveau dans « En cours ».

- Effet : Redite.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une ligne d’objectif, avec ce qu’il reste à faire.
- Validé quand : Un objectif affiché une fois.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/qg.js`

**HD3-ACC-05 · P1 · Web · Accueil** · [capture](captures/web-mobile/qg-regular.webp)

« Pourquoi ? » accompagne quatre conseils : l’application justifie ses suggestions au lieu d’en faire de bonnes.

- Effet : Le doute s’installe, l’écran s’alourdit.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Retirer ces volets. Une suggestion qui demande une explication est reformulée ou supprimée.
- Validé quand : Aucun « Pourquoi ? » dans l’application.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/qg.js:70`, `js/app/qg.js:246`

**HD3-ACC-06 · P1 · Web · Accueil** · [capture](captures/web-mobile/entier/qg.webp)

« Mon suivi » cache sept volets : intention du jour, quête commune, binôme, saison, objectif mondial, pas, repères.

- Effet : Des fonctions entières que personne n’ouvre.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Répartir : quête commune et binôme dans Défis, saison supprimée du chemin principal, pas dans les Statistiques.
- Validé quand : Aucun volet sur l’Accueil.
- Complexité élevée, lot L4, après L5, L6. Fichiers : `js/app/qg.js:425`, `js/app/rendez-vous.js`, `js/app/quete-commune.js`, `js/app/binome.js`, `js/app/saison.js`, `js/app/objectif-mondial.js`, `js/app/pas.js`

**HD3-ACC-07 · P1 · Web · Accueil** · [capture](captures/web-mobile/qg-regular.webp)

« Le chapitre 1 est prêt » s’affiche alors que le chapitre 4 est en cours.

- Effet : L’application se contredit.
- Cause probable : Deux sources différentes pour la même progression.
- Correction : Une seule source pour l’état de l’aventure, la même que l’écran Aventure.
- Validé quand : L’Accueil et l’Aventure citent toujours la même balise. Test automatisé.
- Complexité moyenne, lot L4, après L5. Fichiers : `js/app/qg.js:240`, `js/app/aventure.js`, `js/core/adventure-campaigns.js`

**HD3-ACC-08 · P1 · Web ordinateur · Accueil** · [capture](captures/web-bureau/qg-regular.webp)

Un grand vide au centre et un bandeau de paysage qui occupe le premier tiers.

- Effet : L’espace d’un ordinateur ne sert à rien.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Deux colonnes : semaine et séances à gauche, aujourd’hui et aventure à droite.
- Validé quand : Tout l’Accueil tient dans 1440 × 900.
- Complexité moyenne, lot L4, après L0. Fichiers : `js/app/qg.js`, `css/ascension-app.css`

**HD3-ACC-09 · P1 · Web · Accueil, une séance** · [capture](captures/parcours/a-18.webp)

Après une seule séance, le même fait est répété cinq fois : semaine, dernière séance, rythme, niveau, jours actifs.

- Effet : L’écran paraît creux alors qu’il devrait féliciter.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : État « première séance » : premier sommet de la crête, une phrase, la suite proposée.
- Validé quand : Avec une séance, l’Accueil tient en un écran et ne répète aucun chiffre.
- Complexité moyenne, lot L4, après L0. Fichiers : `js/app/qg.js`, `js/app/onboarding.js:202`

**HD3-ACC-10 · P1 · Web · Accueil** · [capture](captures/parcours/a-19.webp)

« 0 semaine tenue sur les 8 dernières » s’affiche à une personne qui vient d’arriver.

- Effet : Premier message : un échec.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Ne jamais afficher un zéro d’assiduité. Attendre deux semaines d’historique.
- Validé quand : Aucun compteur à zéro présenté comme un résultat.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/qg.js:142`

**HD3-ACC-11 · P2 · Web · Accueil** · [capture](captures/web-mobile/qg-regular.webp)

Le jargon « Encore 3 jours actifs pour tenir ta semaine » suppose que l’on connaisse la règle des quatre jours.

- Effet : Phrase obscure en premier titre.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : « 2 jours sur 4 » en grand, l’objectif étant réglable.
- Validé quand : Compris par un testeur sans explication.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/moment.js:127`, `js/core/progress.js:504`, `mobile/src/i18n/messages/settings.ts:197`

**HD3-ACC-12 · P2 · Web · Accueil** · [capture](captures/web-mobile/entier/qg.webp)

Les records récents sont cités sans leur valeur.

- Effet : On sait qu’on a progressé, pas de combien.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Ne plus lister les records sur l’Accueil : ils sont fêtés dans le résultat et rangés dans Progrès.
- Validé quand : Aucun record sans valeur.
- Complexité faible, lot L4, après L3. Fichiers : `js/app/qg.js`

**HD3-ACC-13 · P2 · Web · Accueil** · [capture](captures/parcours/a-19.webp)

« Pas du jour — Comptés par l’application Android » s’affiche sur le Web, y compris aux personnes sans Android.

- Effet : Une ligne vide qui fait la promotion d’un autre support.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : N’afficher les pas que s’il y a une source active.
- Validé quand : Ligne absente sans source de pas.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/pas.js:173`

**HD3-ACC-14 · P2 · Web · Accueil** · [capture](captures/web-mobile/qg-regular.webp)

« Calcul de l’XP » ouvre une explication du barème au milieu de l’accueil.

- Effet : Une règle à la place d’une information.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Déplacer dans l’Aide.
- Validé quand : Aucune règle de calcul sur l’Accueil.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/qg.js:186`

**HD3-ACC-15 · P2 · Web · Accueil** · [capture](captures/web-mobile/qg-regular.webp)

« Bonjour, Camille » et la date prennent le premier tiers, sur une image de ruines.

- Effet : La salutation passe avant le contenu.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Un titre court : le jour. L’image devient un bandeau assombri qui porte déjà le chiffre de la semaine.
- Validé quand : Le premier chiffre utile est visible à moins de 150 px du haut.
- Complexité faible, lot L4, après L0. Fichiers : `aujourdhui.html`, `js/app/qg.js`

**HD3-ACC-16 · P2 · Web · Accueil, avancé** · [capture](captures/web-mobile/qg-advanced.webp)

Une personne avec des années d’historique voit le même accueil qu’un débutant, avec d’autres nombres.

- Effet : Aucune récompense à l’ancienneté.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : La crête porte l’historique ; la phrase de comparaison s’appuie sur douze mois quand ils existent.
- Validé quand : Trois états de l’Accueil définis et capturés : première séance, régulier, ancien.
- Complexité moyenne, lot L4, après L3. Fichiers : `js/app/qg.js`

**HD3-ACC-17 · P2 · Android et iOS · Accueil** · [capture](captures/android/qg.webp)

Le grand bloc turquoise de la suggestion est plus fort que le chiffre de la semaine.

- Effet : Un aplat de couleur criard domine l’écran.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Un seul bouton citron dans un bloc sombre ; la semaine en tête.
- Validé quand : Même hiérarchie que la maquette « Accueil Android ».
- Complexité moyenne, lot L4, après L0. Fichiers : `mobile/src/screens/home/HomeScreen.tsx`

**HD3-ACC-18 · P2 · Android et iOS · Accueil** · [capture](captures/android/qg_mon_suivi_personnel.webp)

« Mon suivi personnel » cache douze blocs : énergie, créneau, dix minutes, cercle, huit semaines, écho d’il y a un an…

- Effet : Des mois de travail invisibles.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Supprimer le volet. L’écho d’il y a un an devient une ligne occasionnelle de l’Accueil ; le reste part ou disparaît.
- Validé quand : Aucun volet sur l’Accueil natif.
- Complexité élevée, lot L4, après L6. Fichiers : `mobile/src/screens/home/HomeScreen.tsx`, `mobile/src/components/HabitCards.tsx`, `mobile/src/components/TodayStrip.tsx`, `mobile/src/components/MemoryCard.tsx`

**HD3-ACC-19 · P2 · Android et iOS · Accueil** · [capture](captures/android/qg.webp)

« Compter mes pas » passe avant la semaine sportive.

- Effet : Priorité inversée.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Les pas vont dans les Statistiques.
- Validé quand : Aucun bloc de pas au-dessus des séances.
- Complexité faible, lot L4, après L0. Fichiers : `mobile/src/screens/home/HomeScreen.tsx`

**HD3-ACC-20 · P3 · Android et iOS · Accueil, chargement** · [capture](captures/android/qg_state_loading.webp)

Pendant le chargement, le nom provisoire « Athlète » s’affiche avant le vrai.

- Effet : Clignotement.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Squelette sans texte.
- Validé quand : Aucun texte provisoire pendant le chargement.
- Complexité faible, lot L4, après L0. Fichiers : `mobile/src/screens/home/HomeScreen.tsx`

**HD3-ACC-21 · P3 · Web · Accueil** · [capture](captures/web-mobile/qg-regular.webp)

Le mot « Synchronisé » accompagne la date en permanence.

- Effet : Information technique quand tout va bien.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : N’afficher un état que s’il y a un problème.
- Validé quand : Aucun message quand tout est à jour.
- Complexité faible, lot L4, après L0. Fichiers : `js/core/sync-state.js`, `js/app/qg.js`


<a id="sea"></a>

## Séance : choisir, saisir, vivre, résultat

**HD3-SEA-14 · P0 · Web · LIVE, préparation** · [capture](captures/parcours/live-05.webp)

Avant de courir : choisir LIVE, un sport, puis une page de 2 163 px sur l’intention, l’objectif, l’immersion, les missions et la récupération.

- Effet : On part courir avec une autre application.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : Supprimer l’étape. « Démarrer » lance le chrono immédiatement ; les options sont dans une feuille facultative, avant le départ.
- Validé quand : De l’Accueil au chrono qui tourne : trois touchers (Séance, sport, Démarrer) quand la dernière séance de ce sport était en direct, quatre sinon.
- Complexité élevée, lot L2, après L0. Fichiers : `js/app/live.js`, `seance-live.html`, `js/core/live-prepare.js`

**HD3-SEA-15 · P0 · Web mobile · LIVE, en cours** · [capture](captures/parcours/live-09.webp)

Pendant l’effort, trois rangées d’onglets, l’en-tête et la barre du bas restent visibles et actifs.

- Effet : Un doigt mouillé change d’écran. Les chiffres sont trop petits.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Plein écran sans navigation, quatre mesures au plus sous le temps, trois boutons, arrêt par appui long.
- Validé quand : Aucune barre de navigation pendant une séance. Chiffre principal lisible à deux mètres (64 px au moins).
- Complexité élevée, lot L2, après L1. Fichiers : `js/app/live.js`, `js/app/shell-nav.js`, `css/live.css`

**HD3-SEA-01 · P1 · Web · Nouvelle séance** · [capture](captures/web-mobile/seance-regular.webp)

Deux rangées d’onglets avant le premier sport : Manuel ou GPX, puis Enregistrer ou Planifier.

- Effet : On doit comprendre l’outil avant de noter son sport.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une feuille unique : refaire, choisir un sport, importer.
- Validé quand : Aucun onglet. Un sport habituel ouvert en deux touchers depuis n’importe où.
- Complexité élevée, lot L2, après L0, L1. Fichiers : `js/app/seance.js`, `js/app/shell-nav.js`, `training.html`

**HD3-SEA-02 · P1 · Web · Nouvelle séance** · [capture](captures/web-mobile/seance-regular.webp)

Les sports habituels ouvrent un formulaire vide. Refaire la dernière séance est plus bas ou absent.

- Effet : Même saisie à refaire chaque semaine.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : « Refaire » en premier, avec les valeurs de la dernière fois.
- Validé quand : Enregistrer une séance identique : trois touchers.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/app/seance.js`

**HD3-SEA-03 · P1 · Web · Saisie** · [capture](captures/parcours/rec-04.webp)

Trois boutons « Saisir », « En direct », « Importer » en tête, sans indiquer lequel est actif.

- Effet : On hésite dès le premier écran.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Deux choix nets, « Déjà faite » et « En direct », avec sélection visible.
- Validé quand : La sélection se voit en niveaux de gris.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/seance.js`, `css/one-seance-progres.css`

**HD3-SEA-04 · P1 · Web mobile · Saisie** · [capture](captures/parcours/a-07.webp)

Une barre flottante « Prêt, quand tu l’es » recouvre l’échelle de ressenti et la dernière ligne du formulaire.

- Effet : Champ masqué, phrase décorative.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Le bouton d’enregistrement suit le formulaire et se fixe en bas sans texte d’accompagnement, avec l’espace réservé.
- Validé quand : Aucun champ masqué à 360 × 640, clavier ouvert compris.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/seance.js:1036`, `css/one-seance-progres.css`

**HD3-SEA-05 · P1 · Web · Saisie** · [capture](captures/web-mobile/course-regular.webp)

Cadence, fréquence cardiaque et fractions sont toujours ouvertes pour une course.

- Effet : Le formulaire paraît deux fois plus long que nécessaire.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : Des boutons d’ajout « + Dénivelé », « + Fréquence cardiaque », « + Note ». Mémoriser ceux que la personne utilise.
- Validé quand : Plafonds de la saisie course tenus : 35 mots, 14 commandes.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/app/seance.js`, `js/core/sport-contracts.js`, `mobile/src/screens/session/SportMetricsEditor.tsx`

**HD3-SEA-06 · P1 · Toutes · Saisie** · [capture](captures/web-mobile/course-regular.webp)

Des bornes techniques sous les champs : « Entre 0 et 1 000 km », « 0 à 300 pas/min ».

- Effet : On lit des limites que personne n’atteint.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : N’afficher la borne qu’en cas de dépassement, dans le message d’erreur.
- Validé quand : Aucune borne visible au repos.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/seance.js`, `mobile/src/screens/session/SportMetricsEditor.tsx`

**HD3-SEA-07 · P1 · Toutes · Saisie musculation** · [capture](captures/web-mobile/muscu-regular.webp)

Les charges et répétitions de la dernière séance ne sont pas affichées en face de chaque série.

- Effet : En salle, c’est la question numéro un. Il faut quitter l’écran pour y répondre.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une colonne « Dernière fois » par série ; un toucher la recopie.
- Validé quand : Chaque série montre sa valeur précédente. Noter une série identique : un toucher.
- Complexité élevée, lot L2, après L0. Fichiers : `js/app/seance.js`, `mobile/src/screens/session/ExerciseEditor.tsx`

**HD3-SEA-08 · P1 · Toutes · Saisie musculation** · [capture](captures/web-mobile/muscu-regular.webp)

Champs de charge et de répétitions sous 44 px.

- Effet : Erreurs de saisie avec les mains moites.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Cellules de 48 px, clavier décimal, valeur sélectionnée à l’ouverture.
- Validé quand : Aucune cible sous 44 px (iOS et Web) ou 48 dp (Android).
- Complexité moyenne, lot L2, après L0. Fichiers : `css/one-seance-progres.css`, `mobile/src/screens/session/ExerciseEditor.tsx`

**HD3-SEA-16 · P1 · Toutes · LIVE** · [capture](captures/parcours/live-08.webp)

Voie, Écho, Traversée, Élan, borne, Souffle, Observatoire, Camp de base, Passeur : neuf mots nouveaux avant la première foulée.

- Effet : On ne comprend ni ce qu’on gagne ni pourquoi.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Aucun vocabulaire de jeu pendant l’effort. La progression s’affiche après.
- Validé quand : Zéro terme hors glossaire sur les écrans d’effort.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/core/live-voies.js`, `js/core/live-world.js`, `mobile/src/i18n/messages/live.ts`

**HD3-SEA-17 · P1 · Web · LIVE, fin** · [capture](captures/parcours/live-13.webp)

« 0 min d’effort. Le cap attendra, le chemin est tracé. » s’affiche avant le bilan sportif.

- Effet : Une phrase de conte à la place du temps.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Même écran de résultat que toutes les séances ; sous une minute, proposer simplement de ne pas garder.
- Validé quand : Un seul écran de résultat dans le produit.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/core/live-engine.js:908`, `js/app/live.js`

**HD3-SEA-18 · P1 · Web · LIVE** · [capture](captures/parcours/live-04.webp)

Le LIVE présente douze sports encadrés alors que le sport vient souvent d’être choisi.

- Effet : Question posée deux fois.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Le LIVE est un mode de la saisie, pas une destination.
- Validé quand : Aucun choix de sport répété.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/app/live.js`, `js/app/seance.js`

**HD3-SEA-21 · P1 · Toutes · Résultat** · [capture](captures/android/sessionresult_eventid_record_toucher_pour_continuer.webp)

Un voile noir plein écran « +830 XP » cache le résultat sportif jusqu’au toucher.

- Effet : Le jeu passe avant le sport.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Afficher d’abord la séance. L’XP arrive en bas du même écran.
- Validé quand : Le premier chiffre vu est une mesure sportive.
- Complexité moyenne, lot L2, après L0. Fichiers : `mobile/src/screens/session/SessionResultScreen.tsx`

**HD3-SEA-22 · P1 · Web · Résultat** · [capture](captures/parcours/a-12.webp)

Le résultat affiche une photo de ruines derrière la distance, et aucune XP alors que la barre de saisie en annonçait.

- Effet : Promesse non tenue, chiffre peu lisible.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Parcours ou figure du sport, trois chiffres, une phrase, puis XP et balise.
- Validé quand : XP annoncée et XP gagnée visibles, aucune image de décor.
- Complexité élevée, lot L2, après L0. Fichiers : `js/app/seance.js`, `js/app/moment.js`, `css/one-seance-progres.css`

**HD3-SEA-23 · P1 · Android et iOS · Résultat** · [capture](captures/android/entier-sessionresult_eventid_record.webp)

Dix blocs après l’effort : héros, XP, records, maîtrise, aventure, guilde, trois partages, « Un cap pour la suite ? », terminer.

- Effet : On ferme sans lire.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Un écran, un bouton « Terminer », un partage.
- Validé quand : Tient dans un écran de 360 × 740.
- Complexité moyenne, lot L2, après L0. Fichiers : `mobile/src/screens/session/SessionResultScreen.tsx`

**HD3-SEA-24 · P1 · Web · Résultat** · [capture](captures/parcours/a-14.webp)

Quatre boutons empilés : partager, créer un compte, terminé, voir dans le journal.

- Effet : Quel est le bon ?
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Un bouton principal. « Partager » en icône. La création de compte est une ligne pour les visiteurs.
- Validé quand : Un seul bouton plein.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/seance.js`

**HD3-SEA-09 · P2 · Toutes · Saisie musculation** · [capture](captures/android/sessionform_sport_muscu_gym.webp)

Le minuteur de repos est en haut de page, loin de la série cochée.

- Effet : On remonte à chaque série.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Cocher une série lance le repos ; le compte à rebours se fixe en bas avec −15 et +15 s.
- Validé quand : Le minuteur reste visible quel que soit le défilement.
- Complexité moyenne, lot L2, après L0. Fichiers : `mobile/src/screens/session/SessionFormScreen.tsx`, `js/app/seance.js`

**HD3-SEA-10 · P2 · Android et iOS · Saisie musculation** · [capture](captures/android/sessionform_sport_muscu_gym.webp)

Huit suggestions d’exercices en pavé poussent la première série sous la ligne de flottaison.

- Effet : L’outil cache le travail.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Suggestions dans la recherche d’exercice, pas dans le formulaire.
- Validé quand : La première série est visible sans défiler.
- Complexité faible, lot L2, après L0. Fichiers : `mobile/src/screens/session/ExerciseEditor.tsx`

**HD3-SEA-11 · P2 · Web · Saisie escalade** · [capture](captures/web-mobile/bloc-regular.webp)

Les cotations s’ajoutent ligne par ligne.

- Effet : Lent pour quinze blocs.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Un compteur par cotation (− 3 +), avec le total.
- Validé quand : Noter dix blocs de trois cotations : moins de douze touchers.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/app/seance.js`, `js/core/sports.js`

**HD3-SEA-12 · P2 · Web ordinateur · Saisie** · [capture](captures/web-bureau/course-regular.webp)

Le bouton « Enregistrer » est dans une petite carte détachée à droite du formulaire.

- Effet : Il faut le chercher.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Bouton à la fin de la colonne, touche Entrée active.
- Validé quand : Le bouton est aligné avec le dernier champ.
- Complexité faible, lot L2, après L0. Fichiers : `css/one-seance-progres.css`

**HD3-SEA-13 · P2 · Web · Saisie** · [capture](captures/web-mobile/course-regular.webp)

Le ressenti est une grille de dix petites cases sans repère de sens.

- Effet : Chacun note à sa façon.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Un curseur de 1 à 10 qui nomme la valeur : facile, soutenu, très dur.
- Validé quand : Une seule cible de 44 px de haut, utilisable au clavier.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/app/seance.js`, `mobile/src/screens/session/SessionFormScreen.tsx`

**HD3-SEA-19 · P2 · Toutes · LIVE, vue aventure** · [capture](captures/parcours/live-12.webp)

Une « Vue aventure » anime une carte pendant l’effort.

- Effet : Distraction au pire moment.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Retirer du chemin principal. Conserver le moteur ; la progression de la balise se découvre au résultat.
- Validé quand : Un seul affichage pendant la séance.
- Complexité moyenne, lot L2, après L5. Fichiers : `js/app/live.js:359`, `js/core/live-scene.js`, `mobile/src/screens/live/LivePanels.tsx`

**HD3-SEA-20 · P2 · Web · Sortie GPS** · [capture](captures/web-mobile/sortie-regular.webp)

Une page « Sortie GPS » distincte du LIVE et du formulaire.

- Effet : Trois façons d’enregistrer une course.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Un seul mode « En direct », avec le GPS quand le sport et l’appareil le permettent.
- Validé quand : Une seule entrée pour une séance en direct.
- Complexité élevée, lot L2, après L0. Fichiers : `js/app/sortie.js`, `js/core/gps-session.js`, `sortie.html`

**HD3-SEA-25 · P2 · Toutes · Résultat** · [capture](captures/android/sessionresult_eventid_record.webp)

La comparaison avec les séances précédentes n’apparaît pas ou annonce des « données insuffisantes ».

- Effet : La question « est-ce mieux ? » reste sans réponse.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Une phrase calculée par les comparaisons existantes ; silence complet s’il n’y a rien à dire.
- Validé quand : Une phrase utile ou rien.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/core/questions.js`, `js/app/seance.js`, `mobile/src/components/ComparisonCard.tsx`

**HD3-SEA-26 · P2 · Web · Import** · [capture](captures/parcours/imp-04.webp)

Deux rangées d’onglets et une liste de sports avant de pouvoir choisir le fichier.

- Effet : Parcours à l’envers.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Fichier d’abord, sport déduit, confirmation.
- Validé quand : Import d’un GPX : trois touchers après l’ouverture.
- Complexité moyenne, lot L2, après L0. Fichiers : `js/app/seance.js:1298`, `js/core/gpx.js`

**HD3-SEA-27 · P2 · Toutes · Import** · [capture](captures/parcours/imp-05.webp)

L’écran annonce que FIT et TCX ne sont pas pris en charge.

- Effet : On apprend surtout ce qui manque.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : « Fichier GPX ». Le message d’erreur nomme le format refusé si on l’essaie.
- Validé quand : Aucune liste de formats refusés au repos.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/seance.js:477`, `mobile/src/i18n/messages/session.ts:436`

**HD3-SEA-28 · P2 · Toutes · Sports** · [capture](captures/web-mobile/seance-regular.webp)

260 sports présentés par familles, puis un bouton pour dérouler les 108 autres d’une même famille.

- Effet : Un catalogue impressionnant et inutile.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : Huit sports pertinents, puis une recherche.
- Validé quand : Un sport rare trouvé en tapant trois lettres.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/sport-browser.js`, `mobile/src/screens/session/SportSheet.tsx`

**HD3-SEA-29 · P2 · Android et iOS · Séance** · [capture](captures/android/record.webp)

Un aplat jaune-vert de la largeur de l’écran porte le titre « Qu’as-tu fait ? » et un bouton noir.

- Effet : La zone la plus visible n’est qu’un titre.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Feuille commune avec le Web.
- Validé quand : Conforme à la maquette « Nouvelle séance ».
- Complexité moyenne, lot L2, après L0. Fichiers : `mobile/src/screens/session/RecordScreen.tsx`

**HD3-SEA-30 · P2 · Android et iOS · Créer un parcours** · [capture](captures/android/routeplanner.webp)

Tracer un itinéraire se fait en remplissant un formulaire de points avec « Monter » et « Descendre », sans carte.

- Effet : Outil inutilisable en l’état.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : Une carte plein écran où l’on pose les points.
- Validé quand : Créer une boucle de trois points sans saisir de coordonnées.
- Complexité très élevée, lot L10, après L2. Fichiers : `mobile/src/screens/session/RoutePlannerScreen.tsx`

**HD3-SEA-31 · P3 · Android et iOS · Mes points** · [capture](captures/android/places.webp)

Les points d’eau et abris sont dans un écran séparé des parcours.

- Effet : Fonction oubliée.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une couche de la carte des parcours.
- Validé quand : Points visibles sur la carte.
- Complexité moyenne, lot L10, après L2. Fichiers : `mobile/src/screens/session/PlacesScreen.tsx`, `mobile/src/screens/session/RoutesScreen.tsx`

**HD3-SEA-32 · P3 · Android et iOS · Sortie GPS** · [capture](captures/android/gpsrecord_sport_running.webp)

« Pourquoi TITAN te demande ta position » en premier bloc.

- Effet : Justification avant l’action.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Expliquer dans la demande d’autorisation du système, une seule fois.
- Validé quand : Bloc absent une fois l’autorisation donnée.
- Complexité faible, lot L2, après L0. Fichiers : `mobile/src/screens/session/GpsRecordScreen.tsx`

**HD3-SEA-33 · P3 · Web · Saisie** · [capture](captures/web-mobile/course-regular.webp)

« L’étoile » de favori n’est pas expliquée et n’a pas d’effet visible.

- Effet : Bouton mystérieux.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : L’ordre des sports suit l’usage. Le favori se règle dans « Mes sports ».
- Validé quand : Aucune icône sans effet visible.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/seance.js`


<a id="pro"></a>

## Progrès : séances, statistiques, records

**HD3-PRO-01 · P0 · Web mobile · Détail d’une séance** · [capture](captures/parcours/c-07.webp)

Le retour du téléphone, fiche ouverte, quitte tout le Journal et revient à l’accueil. La position dans la liste est perdue.

- Effet : Geste le plus naturel d’un téléphone, puni à chaque fois.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Donner au détail une vraie page et une vraie entrée d’historique ; restaurer la position au retour.
- Validé quand : Ouvrir la 40e séance puis revenir : même séance à l’écran, au pixel près. Test automatisé.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/journal.js:733`, `js/app/journal.js:745`, `js/app/sessions.js`

**HD3-PRO-02 · P0 · Web · Statistiques** · [capture](captures/parcours/d-05.webp)

Les vraies courbes de progression sont dans un volet fermé, « Tendances et comparaisons », au milieu d’une page de 5 269 px.

- Effet : La meilleure partie du produit est la moins visible.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Ces courbes deviennent l’écran Statistiques.
- Validé quand : La première courbe est visible sans défiler ni ouvrir de volet.
- Complexité élevée, lot L3, après L0, L1. Fichiers : `js/app/semaine.js:496`, `js/app/analyses.js`, `js/core/questions.js`

**HD3-PRO-03 · P0 · Web · Statistiques** · [capture](captures/web-mobile/entier/semaine.webp)

La page Semaine compte 6,2 écrans, 14 titres et 13 paragraphes. Même avec une seule séance, elle fait 3 697 px.

- Effet : Personne ne lit cette page.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Trois courbes par sport et par période, chacune avec une phrase de réponse.
- Validé quand : Plafonds des Statistiques tenus : 80 mots, 1,5 écran, 14 commandes avec le compte régulier.
- Complexité très élevée, lot L3, après L0, L1. Fichiers : `js/app/semaine.js`, `js/app/week-plan-view.js`, `js/app/week-review-view.js`, `js/app/discipline-analysis-view.js`, `js/app/rapports.js`

**HD3-PRO-04 · P1 · Web · Statistiques** · [capture](captures/web-mobile/semaine-regular.webp)

« Résultat : 0/5 faite, 1 non faite, 1 à trancher, 3 séances hors programme. Écarts : 1. »

- Effet : Un ton de contrôleur, pas de coach.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : « 2 séances faites sur 4 prévues ». Le détail se voit dans le Planning.
- Validé quand : Aucun des mots écart, à trancher, hors programme, non faite.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/core/week-plan.js:466`, `js/app/week-plan-view.js`, `mobile/src/i18n/messages/progress.ts:426`

**HD3-PRO-05 · P1 · Web · Statistiques** · [capture](captures/parcours/a-35.webp)

Avec une seule séance : « Historique trop court pour un constat », suivi de cinq boutons.

- Effet : Une impasse longue.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : État vide court : un exemple de courbe grisée et « Encore une séance de course pour tracer ta première courbe ».
- Validé quand : État vide en un écran, un bouton.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/core/week-review.js:381`, `js/app/week-review-view.js`

**HD3-PRO-06 · P1 · Web · Statistiques** · [capture](captures/web-mobile/entier/semaine.webp)

Des analyses TITAN+ verrouillées apparaissent sous forme de volets fermés même pour un débutant.

- Effet : On voit surtout ce que l’on n’a pas.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Une seule mention, au toucher de « Comparer » ou de « Bilan ». Regarder une période reste gratuit.
- Validé quand : Une seule proposition d’abonnement par écran, déclenchée par un geste.
- Complexité faible, lot L3, après L7. Fichiers : `js/app/semaine.js`, `js/app/analyses.js`

**HD3-PRO-07 · P1 · Android et iOS · Statistiques** · [capture](captures/android/progress_tendances.webp)

Un graphique est commenté « Stable » alors qu’une barre est quatre fois plus basse que l’autre : l’axe est tronqué.

- Effet : Le graphique ment, on perd confiance.
- Cause probable : L’axe commence à la valeur minimale et non à zéro.
- Correction : Barres depuis zéro ; courbes avec échelle affichée.
- Validé quand : Aucun diagramme en barres dont l’axe ne part pas de zéro.
- Complexité moyenne, lot L3, après L0. Fichiers : `mobile/src/screens/progress/Questions.tsx`, `js/core/questions.js`

**HD3-PRO-08 · P1 · Android et iOS · Statistiques** · [capture](captures/android/entier-progress_tendances.webp)

Une phrase affiche des accolades : « (≈ {11} km, règle {2026.11-v1}) ».

- Effet : Défaut visible par tous, en trois langues.
- Cause probable : Le texte utilise deux accolades au lieu d’une.
- Correction : Corriger le texte et retirer la mention de version de la règle.
- Validé quand : Test : aucun texte rendu ne contient d’accolade.
- Complexité faible, lot L3, après L0. Fichiers : `mobile/src/i18n/messages/progress.ts:591`, `1542`, `2493`

**HD3-PRO-09 · P1 · Android et iOS · Statistiques** · [capture](captures/android/entier-progress_tendances.webp)

L’onglet Tendances fait 6,8 écrans et 979 mots, avec douze questions de suite.

- Effet : Bon contenu noyé.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Trois courbes choisies selon le sport ; « Autres mesures » mène au reste.
- Validé quand : Au plus 2,5 écrans.
- Complexité élevée, lot L3, après L0. Fichiers : `mobile/src/screens/progress/ProgressScreen.tsx`, `mobile/src/screens/progress/Questions.tsx`

**HD3-PRO-10 · P1 · Android et iOS · Statistiques** · [capture](captures/android/progress.webp)

« Ma semaine, mon chapitre » mélange les séances et la progression du jeu dans Progrès.

- Effet : Deux sujets dans un bloc.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Progrès ne parle que de sport.
- Validé quand : Aucun élément d’aventure dans Progrès.
- Complexité faible, lot L3, après L0. Fichiers : `mobile/src/screens/progress/ProgressScreen.tsx`

**HD3-PRO-16 · P1 · Web · Détail d’une séance** · [capture](captures/web-mobile/detail-regular.webp)

Aucune carte ni courbe, même pour une course avec tracé.

- Effet : Le souvenir de l’effort est un tableau de texte.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Tracé, dénivelé et découpage quand la donnée existe ; sinon la figure du sport et les chiffres.
- Validé quand : Une séance avec tracé montre sa carte en premier.
- Complexité élevée, lot L3, après L0. Fichiers : `js/app/journal.js`, `js/core/gpx-view.js`, `js/app/parcours.js`, `mobile/src/screens/session/SessionDetailScreen.tsx`

**HD3-PRO-17 · P1 · Toutes · Détail d’une séance** · [capture](captures/web-mobile/detail-regular.webp)

« Comparaison élargie : un critère n’a pas pu être vérifié » ou « Comparaison, données insuffisantes ».

- Effet : L’outil parle de ses limites, pas de la séance.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Une phrase (« Ta course la plus rapide sur cette distance depuis septembre ») ou rien.
- Validé quand : Aucune phrase sur la méthode dans le détail d’une séance.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/journal.js:674`, `js/app/journal.js:687`, `mobile/src/i18n/messages/progress.ts:218`

**HD3-PRO-19 · P1 · Web mobile · Détail d’une séance** · [capture](captures/web-mobile/detail-regular.webp)

Trente commandes de moins de 44 px dans la fiche.

- Effet : Difficile à toucher.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Une barre de trois actions, le reste dans un menu.
- Validé quand : Aucune cible sous 44 px.
- Complexité moyenne, lot L3, après L0. Fichiers : `css/one-seance-progres.css`, `js/app/journal.js`

**HD3-PRO-24 · P1 · Web · Records** · [capture](captures/web-mobile/records-regular.webp)

Quatre filtres et une case à cocher avant le premier record.

- Effet : On filtre avant d’avoir vu.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Le dernier record en grand, puis la liste du sport le plus pratiqué, avec un choix de sport en étiquettes.
- Validé quand : Le premier record est visible sans défiler ; un seul filtre.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/records.js`, `records.html`

**HD3-PRO-25 · P1 · Toutes · Records** · [capture](captures/web-mobile/records-regular.webp)

Aucun record ne montre son évolution. « Voir ses 3 étapes » s’ouvre dans un volet.

- Effet : On perd le plaisir de la progression.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Chaque ligne donne le gain ; une page simple montre la suite des records.
- Validé quand : Gain visible sur chaque ligne, historique en un toucher.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/records.js`, `js/core/progression.js`, `mobile/src/screens/progress/RecordsScreen.tsx`

**HD3-PRO-26 · P1 · Toutes · Records** · [capture](captures/web-mobile/records-regular.webp)

Avec 36 courses enregistrées, seules la plus longue distance et la plus longue durée ressortent.

- Effet : Un coureur attend ses temps sur 5 km, 10 km et semi.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Mettre en avant les temps sur distances déjà calculés quand ils existent. À défaut, afficher la ligne avec « Encore aucune course sur 5 km ».
- Validé quand : Un coureur voit 5 km et 10 km en premier. Aucun nouveau calcul serveur.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/records.js`, `js/core/progress.js`, `js/core/endurance.js`

**HD3-PRO-11 · P2 · Web · Statistiques** · [capture](captures/web-mobile/entier/semaine.webp)

« Avant 15,8 km » accompagne un nouveau record de 15,8 km : l’ancien et le nouveau sont identiques.

- Effet : Donnée incompréhensible.
- Cause probable : La valeur précédente est lue après la mise à jour.
- Correction : Afficher le gain réel, ou rien s’il est nul.
- Validé quand : Un record affiche toujours un gain strictement positif.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/semaine.js`, `js/core/progress.js`

**HD3-PRO-12 · P2 · Toutes · Statistiques** · [capture](captures/web-mobile/semaine-regular.webp)

Aucun choix de sport ne tient d’une page à l’autre.

- Effet : On refait son filtre à chaque écran.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Le sport et la période choisis restent actifs dans tout Progrès.
- Validé quand : Filtre conservé entre les trois segments et au retour.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/semaine.js`, `js/app/records.js`, `js/app/journal.js`, `js/app/vues.js`

**HD3-PRO-13 · P2 · Toutes · Statistiques** · [capture](captures/android/progress_tendances.webp)

Les graphiques n’ont pas de titre qui réponde à la question. On lit une question, puis une courbe, puis une règle.

- Effet : Il faut interpréter seul.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Le titre est la réponse : « Tu cours plus : 18 km par semaine, contre 13 cet été ».
- Validé quand : Chaque courbe a une phrase de réponse de 12 mots au plus.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/core/questions.js`, `mobile/src/screens/progress/Questions.tsx`

**HD3-PRO-14 · P2 · Toutes · Graphiques** · [capture](captures/android/progress.webp)

Des grilles de petits carrés de couleur remplacent les courbes à cinq endroits (programme, année, rythme).

- Effet : Joli de loin, impossible à lire de près.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Barres pour les quantités, lignes pour les allures, crête pour l’assiduité. Le programme reste une seule fois, dans les Statistiques, avec un titre qui répond.
- Validé quand : Quatre formes de graphiques dans tout le produit ; un seul programme.
- Complexité élevée, lot L3, après L0. Fichiers : `js/core/program-grid.js`, `js/app/program.js`, `mobile/src/components/ProgramGrid.tsx`

**HD3-PRO-15 · P2 · Web · Statistiques** · [capture](captures/web-mobile/entier/semaine.webp)

Bilan du mois, bilan de l’année, image de la semaine et image du mois sont quatre blocs en bas de page.

- Effet : Fonctions de partage perdues.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une icône « Partager » qui propose la semaine, le mois ou l’année.
- Validé quand : Un seul point d’entrée pour partager une période.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/rapports.js`, `js/core/month-report.js`, `mobile/src/screens/progress/RetroScreen.tsx`

**HD3-PRO-18 · P2 · Toutes · Détail d’une séance** · [capture](captures/web-mobile/detail-regular.webp)

« en retrait » qualifie une séance plus lente que la précédente.

- Effet : Un jugement après un effort.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Ne commenter que ce qui progresse ou reste stable ; montrer le chiffre sans adjectif dans les autres cas.
- Validé quand : Aucun adjectif négatif sur une performance.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/discipline-analysis-view.js:16`, `js/core/discipline-analysis.js:494`, `js/core/progression.js:606`

**HD3-PRO-20 · P2 · Web mobile · Détail d’une séance** · [capture](captures/web-mobile/detail-regular.webp)

Refaire, corriger, partager sont tout en bas de la fiche.

- Effet : Actions introuvables. HUMAN DESIGN II l’a corrigé sans être publié.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Actions en haut à droite.
- Validé quand : Actions visibles à l’ouverture.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/journal.js`

**HD3-PRO-21 · P2 · Android et iOS · Détail d’une séance** · [capture](captures/android/sessiondetail.webp)

Quatre grands boutons empilés : partager, refaire, corriger, archiver.

- Effet : La moitié de l’écran pour des actions rares.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Même barre que le Web.
- Validé quand : Aucun bouton pleine largeur dans le détail.
- Complexité moyenne, lot L3, après L0. Fichiers : `mobile/src/screens/session/SessionDetailScreen.tsx`

**HD3-PRO-22 · P2 · Toutes · Détail d’une séance** · [capture](captures/web-mobile/detail-regular.webp)

« +886 XP officiels », « 357 XP et 35 crédits accordés par le serveur ».

- Effet : Le serveur n’intéresse personne.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : « +886 XP ».
- Validé quand : Aucune occurrence de serveur ou officiel dans les textes affichés.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/journal.js:525`, `mobile/src/i18n/messages/session.ts:604`

**HD3-PRO-23 · P2 · Android et iOS · Détail d’une séance** · [capture](captures/android/sessiondetail.webp)

Un identifiant technique (« Référence p1000000 ») est affiché.

- Effet : Déchet technique.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Le garder dans le rapport envoyé à l’assistance, pas à l’écran.
- Validé quand : Aucun identifiant technique visible.
- Complexité faible, lot L3, après L0. Fichiers : `mobile/src/screens/session/SessionDetailScreen.tsx`

**HD3-PRO-27 · P2 · Web · Records** · [capture](captures/web-mobile/records-regular.webp)

Badge « Ce mois-ci » répété sur presque chaque ligne.

- Effet : Un signe partout ne signale plus rien.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : La date suffit.
- Validé quand : Aucun badge répété plus de deux fois sur un écran.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/records.js:80`

**HD3-PRO-28 · P2 · Web · Records** · [capture](captures/web-mobile/records-regular.webp)

Une image de relique illustre le dernier record.

- Effet : L’univers du jeu déborde dans le sport.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : L’icône du sport et le chiffre.
- Validé quand : Aucune illustration d’aventure dans Progrès.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/records.js`, `css/carriere.css`

**HD3-PRO-29 · P2 · Android et iOS · Records** · [capture](captures/android/records.webp)

Une grande carte par record, avec deux liens dans chaque carte.

- Effet : Quatre records par écran, sur 2,1 écrans.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Liste compacte, 64 px par ligne.
- Validé quand : Au moins six records visibles.
- Complexité moyenne, lot L3, après L0. Fichiers : `mobile/src/screens/progress/RecordsScreen.tsx`

**HD3-PRO-30 · P2 · Toutes · Carrière** · [capture](captures/web-mobile/carriere-regular.webp)

Une page Carrière reprend les totaux, les records, les dernières séances et l’échelle des grades.

- Effet : 4 540 px de redites.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Période « Depuis le début » des Statistiques. L’adresse /carriere y mène.
- Validé quand : Aucune donnée perdue, un écran en moins.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/carriere.js`, `mobile/src/screens/progress/CareerScreen.tsx`

**HD3-PRO-31 · P2 · Web · Carrière** · [capture](captures/web-mobile/entier/carriere.webp)

Onze paragraphes de réserves de méthode sous les chiffres.

- Effet : On s’excuse d’afficher des totaux.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Une page « Comment sont calculés les chiffres » dans l’Aide.
- Validé quand : Aucun paragraphe de méthode dans Progrès.
- Complexité faible, lot L3, après L7. Fichiers : `js/app/carriere.js`, `js/core/career.js`

**HD3-PRO-32 · P2 · Android et iOS · Maîtrise** · [capture](captures/android/progress_maitrise.webp)

« TITAN DNA » résume l’activité sous un nom qui ne veut rien dire.

- Effet : Encore un concept.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Supprimer le titre. La régularité par sport apparaît dans le Profil.
- Validé quand : Terme absent de l’interface.
- Complexité faible, lot L3, après L7. Fichiers : `js/core/progress.js:354`, `mobile/src/screens/progress/ProgressScreen.tsx`

**HD3-PRO-33 · P2 · Web · Journal** · [capture](captures/web-mobile/journal-regular.webp)

Une bannière « À savoir… Compris » s’affiche sur presque chaque page.

- Effet : On apprend à l’ignorer.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Supprimer ces conseils.
- Validé quand : Aucune bannière d’astuce.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/hints.js:35`, `js/app/coaching.js`

**HD3-PRO-37 · P2 · Toutes · Mes pas** · [capture](captures/android/steps.webp)

Une page entière pour les pas, avec son objectif et ses sources.

- Effet : Un compteur traité comme un sport.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : Une mesure parmi les Statistiques ; les sources dans Réglages.
- Validé quand : Accès aux pas en deux touchers depuis Progrès.
- Complexité moyenne, lot L3, après L1. Fichiers : `mobile/src/screens/steps/StepsScreen.tsx`, `js/app/pas.js`

**HD3-PRO-34 · P3 · Web · Journal** · [capture](captures/parcours/a-22.webp)

« Exporter les 1 séances (CSV) » et trois autres exports sous une liste d’une ligne.

- Effet : Faute et encombrement.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Exports dans Réglages, « Mes données ». Accord au singulier.
- Validé quand : Aucun export dans Progrès.
- Complexité faible, lot L3, après L1. Fichiers : `js/app/journal.js:409`

**HD3-PRO-35 · P3 · Web · Journal, calendrier** · [capture](captures/web-mobile/calendrier-regular.webp)

31 cases de moins de 44 px sur téléphone.

- Effet : Mauvais jour touché.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Toute la hauteur de la semaine est tactile, sept colonnes de 48 px.
- Validé quand : Aucune cible sous 44 px.
- Complexité faible, lot L3, après L0. Fichiers : `css/one-seance-progres.css`

**HD3-PRO-36 · P3 · Android et iOS · Journal** · [capture](captures/android/journal.webp)

Deux rangées de filtres, dont Archives et Mes parcours au même niveau que les sports.

- Effet : Mélange de filtre et de navigation.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Un filtre de sport. Archives et parcours dans le menu de l’écran.
- Validé quand : Une seule rangée de filtres.
- Complexité faible, lot L3, après L0. Fichiers : `mobile/src/screens/progress/JournalScreen.tsx`


<a id="pla"></a>

## Planning et objectifs

**HD3-PLA-01 · P1 · Web · Planning** · [capture](captures/web-mobile/prevoir-regular.webp)

Quatre outils empilés : semaine type, blocs d’entraînement, comparaison de scénarios, cadence.

- Effet : On cherche sa semaine sous des outils d’expert.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : La semaine d’abord. Le programme et l’objectif en deux lignes. Les scénarios partent dans l’éditeur de programme.
- Validé quand : Les sept jours tiennent sur le premier écran.
- Complexité élevée, lot L4, après L0, L1. Fichiers : `js/app/prevoir.js`, `js/app/planifier.js`, `js/app/block-scenario-view.js`, `js/app/training-block-view.js`

**HD3-PLA-02 · P1 · Web · Planning** · [capture](captures/parcours/plan-05.webp)

La feuille du jour liste les sports en texte brut, sans bouton ni icône.

- Effet : On ne sait pas que c’est tactile.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Mêmes tuiles de sport que « Nouvelle séance ».
- Validé quand : Prévoir une séance : quatre touchers depuis l’Accueil.
- Complexité faible, lot L4, après L2. Fichiers : `js/app/planifier.js`, `css/ascension-app.css`

**HD3-PLA-03 · P1 · Web · Planning** · [capture](captures/web-mobile/entier/prevoir.webp)

« Prévu et réalisé » est répété à l’identique dans Semaine et dans Planning.

- Effet : Deux lectures du même tableau.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Le Planning montre le fait et le prévu sur la même ligne.
- Validé quand : Une seule vue du prévu et du fait.
- Complexité moyenne, lot L4, après L3. Fichiers : `js/app/week-plan-view.js`, `js/app/semaine.js:434`

**HD3-PLA-04 · P1 · Web · Planning vide** · [capture](captures/parcours/a-49.webp)

2 627 px pour une personne qui n’a rien prévu.

- Effet : Un mur.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Sept jours vides, un bouton, et trois programmes prêts à l’emploi.
- Validé quand : État vide en un écran.
- Complexité moyenne, lot L4, après L0. Fichiers : `js/app/prevoir.js`

**HD3-PLA-05 · P2 · Web · Programme** · [capture](captures/parcours/plan-11.webp)

« Créer un bloc » ouvre un formulaire très long, avec un vocabulaire d’entraîneur.

- Effet : Abandon probable.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : Trois questions : quel sport, quelle date, combien de fois par semaine. Le reste se règle ensuite.
- Validé quand : Un programme créé en moins d’une minute.
- Complexité élevée, lot L4, après L0. Fichiers : `js/app/training-block-view.js`, `js/core/training-block.js`

**HD3-PLA-06 · P2 · Toutes · Planning** · [capture](captures/android/plan.webp)

« Écarts : 1. Course à pied, non faite, Ajuster ».

- Effet : On se sent en faute.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : « Déplacée ? » avec deux choix : reporter ou ignorer. Rien si la personne ne touche pas.
- Validé quand : Une séance manquée ne produit aucun message.
- Complexité moyenne, lot L4, après L0. Fichiers : `mobile/src/screens/progress/PlanScreen.tsx`, `js/app/week-plan-view.js`

**HD3-PLA-07 · P2 · Toutes · Planning** · [capture](captures/android/plan.webp)

Bilan et ajustement de la semaine suivante passent avant la semaine en cours.

- Effet : Ordre inversé.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Bilan facultatif, accessible le lundi seulement, en une ligne.
- Validé quand : La semaine en cours est toujours en haut.
- Complexité moyenne, lot L4, après L0. Fichiers : `mobile/src/screens/progress/PlanScreen.tsx`, `js/app/week-review-view.js`

**HD3-PLA-08 · P2 · Web · Objectifs** · [capture](captures/parcours/obj-05.webp)

Les choix de période n’indiquent pas lequel est actif.

- Effet : On valide au hasard.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Composant « choix » unique, sélection pleine.
- Validé quand : Sélection visible en niveaux de gris.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/objectifs.js`, `css/ascension-app.css`

**HD3-PLA-09 · P2 · Toutes · Objectifs** · [capture](captures/web-mobile/objectifs-regular.webp)

L’objectif donne un pourcentage, pas ce qu’il faut faire.

- Effet : 79 % ne dit pas quoi courir cette semaine.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : « Encore 28 km en 8 jours : deux sorties comme d’habitude ».
- Validé quand : Chaque objectif actif affiche un reste à faire concret.
- Complexité moyenne, lot L4, après L0. Fichiers : `js/app/objectifs.js`, `js/core/progress.js`, `mobile/src/screens/progress/GoalsScreen.tsx`

**HD3-PLA-12 · P2 · Web ordinateur · Planning** · [capture](captures/web-bureau/prevoir-regular.webp)

Sur ordinateur, la semaine et les outils sont en colonne unique de 2 102 px.

- Effet : La vue la plus utile sur grand écran, un calendrier du mois, n’existe pas ici.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Vue Mois par défaut sur ordinateur, glisser une séance d’un jour à l’autre.
- Validé quand : Mois entier visible en 1440 × 900 ; déplacement possible au clavier.
- Complexité élevée, lot L4, après L0. Fichiers : `js/app/prevoir.js`, `js/app/planifier.js`

**HD3-PLA-10 · P3 · Web · Objectifs** · [capture](captures/web-mobile/objectifs-regular.webp)

« Un objectif ne donne pas d’XP » et « La cadence hebdomadaire se règle depuis le QG ».

- Effet : Règles inutiles à cet endroit.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Supprimer.
- Validé quand : Aucune règle d’XP dans les objectifs.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/objectifs.js:228`

**HD3-PLA-11 · P3 · Web · Objectifs** · [capture](captures/web-mobile/objectifs-new.webp)

Trois modèles proposés, dont « 10 heures pour moi », sans lien avec les sports choisis.

- Effet : Suggestions génériques.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Proposer selon le sport principal.
- Validé quand : Première suggestion dans le sport le plus pratiqué.
- Complexité faible, lot L4, après L0. Fichiers : `js/app/objectifs.js`


<a id="ave"></a>

## Aventure

**HD3-AVE-01 · P0 · Web · Aventure** · [capture](captures/web-mobile/entier/aventure.webp)

Pour comprendre où l’on en est : mondes, chapitre, balise, voie, obstacle, gardienne, préparatifs, rencontres, quêtes, sentiers, carnet. Douze titres.

- Effet : L’univers ne se devine pas, il s’étudie.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : La carte, une mission, un bouton. Vocabulaire réduit à neuf mots.
- Validé quand : Un testeur explique en une phrase quoi faire ensuite, en moins de cinq secondes.
- Complexité très élevée, lot L5, après L0, L1. Fichiers : `js/app/aventure.js`, `js/app/aventure-rpg.js`, `js/app/aventure-chroniques.js`, `js/app/aventure-indices.js`, `js/app/journey.js`, `adventure.html`

**HD3-AVE-02 · P1 · Web · Aventure** · [capture](captures/parcours/a-26.webp)

Le bouton « Commencer la campagne » est à 940 px du haut, sous un mode d’emploi en trois étapes.

- Effet : On ne démarre pas.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : L’aventure commence toute seule, sans choix ni règle à lire.
- Validé quand : Aucune action nécessaire pour démarrer. Règle serveur inchangée : seul le moment de l’appel existant change (voir la spécification de l’Aventure).
- Complexité moyenne, lot L5, après L0. Fichiers : `js/app/aventure.js:149`, `js/core/adventure-campaigns.js`

**HD3-AVE-03 · P1 · Web · Aventure** · [capture](captures/parcours/a-30.webp)

« Les séances comptent à partir du départ » : celles déjà faites ne comptent pas.

- Effet : Déception immédiate.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Démarrer la campagne juste avant l’envoi de la première séance, ou à la première ouverture de l’onglet si elle vient avant.
- Validé quand : Une première séance datée du jour allume la première balise. Datée d’hier, elle s’enregistre normalement et le résultat ne parle pas de balise.
- Complexité moyenne, lot L5, après L2, L9. Fichiers : `js/app/onboarding.js`, `js/app/aventure.js`, `js/core/adventure-campaigns.js`

**HD3-AVE-04 · P1 · Web · Aventure** · [capture](captures/web-mobile/aventure-regular.webp)

La carte, seul élément vraiment séduisant, occupe un tiers d’écran entre un bandeau de mondes et quatre sous-onglets.

- Effet : La meilleure image est coincée.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Carte plein écran, que l’on déplace du doigt. La mission est une feuille posée dessus.
- Validé quand : La carte occupe au moins 60 % de l’écran.
- Complexité très élevée, lot L5, après L0. Fichiers : `js/app/aventure.js`, `css/one-aventure-live.css`, `mobile/src/screens/adventure/AdventureScreen.tsx`

**HD3-AVE-05 · P1 · Web · Aventure** · [capture](captures/web-mobile/entier/aventure.webp)

« Le pourcentage suit l’objectif le moins avancé » : la règle de calcul est écrite sous la barre.

- Effet : La barre ne veut rien dire sans elle.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Un seul compteur, en jours de sport comme le serveur : « Encore 1 jour de sport ».
- Validé quand : Chaque mission s’exprime en nombre de séances ou de minutes restantes.
- Complexité moyenne, lot L5, après L0. Fichiers : `js/app/aventure.js:285`, `js/core/adventure-effort.js`

**HD3-AVE-06 · P1 · Web · Quêtes** · [capture](captures/web-mobile/quetes-regular.webp)

Quêtes de la semaine, quête commune, préparatifs et rencontres secondaires s’additionnent.

- Effet : Une liste de corvées.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Trois quêtes par semaine au plus, toutes accomplies par des séances normales.
- Validé quand : Trois quêtes visibles au maximum. Les autres restent actives sans être listées.
- Complexité élevée, lot L5, après L0. Fichiers : `js/app/quetes-periodiques.js`, `js/app/quete-commune.js`, `js/core/periodic-quests.js`, `js/core/campaign-quests.js`

**HD3-AVE-07 · P1 · Toutes · Balise** · [capture](captures/android/world_id_aube_allumer_la_balise.webp)

Sur le Web, allumer une balise ne déclenche presque rien. Dans l’application, c’est le plus beau moment du produit.

- Effet : L’émotion manque là où passent les nouveaux.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Le même moment plein écran partout, une fois, passé d’un toucher.
- Validé quand : Moment joué sur les trois plateformes, respecte la réduction des animations.
- Complexité moyenne, lot L5, après L0. Fichiers : `js/app/aventure.js`, `js/app/moment.js`, `mobile/src/screens/adventure/WorldScreen.tsx`

**HD3-AVE-08 · P2 · Web · Aventure** · [capture](captures/web-mobile/sentiers-regular.webp)

Les Sentiers forment une seconde aventure, fondée sur les pas.

- Effet : Deux progressions concurrentes.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Les lieux des sentiers se posent sur la même carte.
- Validé quand : Une seule carte.
- Complexité élevée, lot L5, après L0. Fichiers : `js/app/aventure.js`, `js/core/journey.js`, `mobile/src/screens/adventure/SentiersScreen.tsx`

**HD3-AVE-09 · P2 · Android et iOS · Sentiers** · [capture](captures/android/sentiers.webp)

« 34 000 / 30 000 000 pas » : objectif affiché de trente millions.

- Effet : Décourageant et absurde.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Montrer la prochaine découverte seulement.
- Validé quand : Aucun total supérieur à ce qui est faisable en un mois.
- Complexité faible, lot L5, après L0. Fichiers : `mobile/src/screens/adventure/SentiersScreen.tsx`

**HD3-AVE-10 · P2 · Android et iOS · Aventure** · [capture](captures/android/adventure.webp)

« Tout est réuni : la balise de ce chapitre est prête à être allumée », puis un bouton à trouver.

- Effet : On doit réclamer ce qu’on a gagné.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : La balise s’allume dans l’écran de résultat de la séance qui l’a gagnée.
- Validé quand : Aucune récompense en attente après la fermeture du résultat.
- Complexité moyenne, lot L5, après L2. Fichiers : `mobile/src/screens/adventure/AdventureScreen.tsx`, `mobile/src/screens/session/SessionResultScreen.tsx`

**HD3-AVE-11 · P2 · Android et iOS · Un monde** · [capture](captures/android/world_id_marees.webp)

Trois phases du gardien, en trois unités : jours annotés, minutes, jours avec annotation.

- Effet : Trois compteurs pour une étape.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : Un compteur principal, les conditions secondaires en une ligne.
- Validé quand : Un seul compteur visible par mission.
- Complexité moyenne, lot L5, après L0. Fichiers : `mobile/src/screens/adventure/WorldScreen.tsx`, `js/core/adventure-guardian.js`

**HD3-AVE-12 · P2 · Web · Carnet** · [capture](captures/web-mobile/carnet-regular.webp)

Le carnet rappelle les conditions des chapitres déjà terminés.

- Effet : On relit des consignes au lieu de souvenirs.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Balises allumées, date, séance qui les a allumées, texte de l’histoire.
- Validé quand : Aucune condition dans le carnet.
- Complexité moyenne, lot L5, après L0. Fichiers : `js/app/aventure-chroniques.js`, `js/core/adventure-chronicles.js`

**HD3-AVE-13 · P2 · Toutes · Aventure** · [capture](captures/android/adventure_comment_ca_marche.webp)

Les textes de l’univers sont écrits comme un règlement : « Piste proposée », « Alternative facultative », « Disponibilité à confirmer », « n’ajoutent ni XP ni crédits ».

- Effet : Aucune envie d’explorer.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Une phrase d’histoire de 20 mots au plus par chapitre, une consigne de 10 mots.
- Validé quand : Aucune mention d’XP, de crédits ou de disponibilité dans les textes d’histoire.
- Complexité moyenne, lot L5, après L0. Fichiers : `js/app/aventure.js:241`, `mobile/src/i18n/messages/adventure.ts:36`

**HD3-AVE-14 · P2 · Web ordinateur · Aventure** · [capture](captures/web-bureau/aventure-regular.webp)

Une colonne vide d’environ 500 px à gauche pendant que la droite défile.

- Effet : Mise en page cassée.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Carte à gauche, mission et quêtes à droite, sans défilement.
- Validé quand : Aucun vide de plus de 160 px dans la zone utile.
- Complexité moyenne, lot L5, après L0. Fichiers : `css/one-aventure-live.css`, `js/app/aventure.js`

**HD3-AVE-15 · P2 · Toutes · Niveaux** · [capture](captures/web-mobile/carriere-regular.webp)

Niveau, grade, maîtrise par sport, XP, crédits, Élan, Souffle, borne, insignes, titres : dix mesures de progression.

- Effet : Aucune ne compte.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Garder niveau, grade, XP, crédits, insignes. Les autres restent calculées mais ne s’affichent plus.
- Validé quand : Cinq notions de progression au maximum dans les textes.
- Complexité élevée, lot L5, après L0. Fichiers : `js/core/progression.js`, `js/core/titles.js`, `js/app/profil.js`, `mobile/src/screens/progress/ProgressScreen.tsx`

**HD3-AVE-16 · P2 · Toutes · Avatars** · [capture](captures/web-mobile/atelier-regular.webp)

Le portrait est une petite image que l’on ne voit presque jamais en grand.

- Effet : Les cadres et ambiances gagnés n’ont pas de scène.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Portrait en grand dans le Profil et dans Personnaliser.
- Validé quand : Portrait de 88 px dans le Profil, de 160 px au moins dans Personnaliser.
- Complexité faible, lot L7, après L0. Fichiers : `js/app/profil.js`, `js/app/atelier.js`

**HD3-AVE-17 · P3 · Web · Aventure** · [capture](captures/web-mobile/aventure-regular.webp)

Le bandeau des quatre mondes montre surtout des cadenas.

- Effet : On voit ce qu’on n’a pas.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Un bouton « Changer de monde » avec les mondes ouverts, puis les suivants en silhouette.
- Validé quand : Bandeau absent de l’écran principal.
- Complexité faible, lot L5, après L0. Fichiers : `js/app/aventure.js`

**HD3-AVE-18 · P3 · Toutes · Aventure** · [capture](captures/parcours/w320-03.webp)

Les repères de la carte font environ 34 px sur téléphone.

- Effet : Il faut viser. Une étape voisine s’ouvre.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Zone tactile de 44 px autour de chaque repère, étiquette du seul repère actif.
- Validé quand : Aucune zone tactile sous 44 px ni chevauchement à 320 px.
- Complexité faible, lot L5, après L0. Fichiers : `css/one-aventure-live.css`, `js/app/aventure.js`


<a id="com"></a>

## Communauté

**HD3-COM-01 · P0 · Web · Communauté** · [capture](captures/web-mobile/entier/communaute.webp)

Une page de 3 921 px : 101 commandes, 24 titres, neuf volets.

- Effet : On ne sait pas ce que l’on peut y faire. On repart.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Trois vues courtes : Fil, Défis, Clubs. Les amis ont leur page.
- Validé quand : Plafonds de la Communauté tenus par vue : 90 mots, 1,2 écran, 16 commandes.
- Complexité très élevée, lot L6, après L0, L1. Fichiers : `js/app/communaute.js`, `js/app/communaute-extras.js`, `social.html`, `css/one-communaute.css`

**HD3-COM-02 · P1 · Web · Communauté** · [capture](captures/web-mobile/communaute-regular.webp)

Douze structures sociales : amis, moments, défis, duels, défis par lien, duo, cordée, guilde, clubs, factions, panthéon, votes.

- Effet : Une petite communauté éparpillée paraît vide partout.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Fusionner en trois : Fil, Défis (ensemble, face à face, par lien), Clubs. Factions, panthéon et votes sortent du chemin principal.
- Validé quand : Trois mots suffisent à décrire la communauté. Aucune donnée supprimée.
- Complexité très élevée, lot L6, après L0. Fichiers : `js/app/duels.js`, `js/app/binome.js`, `js/app/cordee.js`, `js/app/clubs.js`, `js/app/factions.js`, `js/app/pantheon.js`, `js/app/consultations.js`

**HD3-COM-03 · P1 · Web mobile · Communauté** · [capture](captures/parcours/ami-04.webp)

Toucher « Inviter » fait défiler la page jusqu’à 2 637 px.

- Effet : On croit à un bug.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Une feuille d’invitation : lien, code, contacts.
- Validé quand : Inviter : trois touchers depuis l’Accueil, aucune position perdue.
- Complexité faible, lot L6, après L0. Fichiers : `js/app/communaute.js:899`

**HD3-COM-04 · P1 · Web mobile · Communauté** · [capture](captures/parcours/defi-03.webp)

Toucher « Défis » fait défiler jusqu’à 887 px au milieu d’autres rubriques.

- Effet : On ne sait pas si l’on a changé de page.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Segments avec une vraie vue par segment.
- Validé quand : Chaque segment a son adresse et son état.
- Complexité moyenne, lot L6, après L0. Fichiers : `js/app/communaute.js`

**HD3-COM-05 · P1 · Web · Communauté sans ami** · [capture](captures/web-mobile/communaute-new.webp)

Une personne sans ami voit la même page, vide, sur 3,4 écrans.

- Effet : La solitude mise en scène.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Un écran : inviter quelqu’un, rejoindre un défi ouvert.
- Validé quand : État vide en un écran, deux actions.
- Complexité moyenne, lot L6, après L0. Fichiers : `js/app/communaute.js`

**HD3-COM-06 · P1 · Web · Fil** · [capture](captures/web-mobile/entier/communaute.webp)

Les séances des amis (« Moments ») arrivent en cinquième rubrique, sans tracé ni chiffre fort.

- Effet : Ce qui fait revenir est caché.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Le fil devient l’entrée : portrait, sport, titre, ligne de détail, bravo. Au partage, la ligne de détail est préremplie avec les chiffres de la séance. Tracé, photo et réponse demanderaient une évolution du serveur : hors de cette version.
- Validé quand : Le premier contenu visible vient d’une personne.
- Complexité élevée, lot L6, après L0. Fichiers : `js/app/communaute.js`, `js/app/moment.js`, `mobile/src/screens/community/CommunityScreen.tsx`

**HD3-COM-07 · P2 · Web · Défis** · [capture](captures/parcours/defi-05.webp)

Le formulaire de défi propose quatre mesures dont les libellés passent sur trois lignes.

- Effet : Formulaire technique.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : « Le plus de temps », « Le plus de jours », « Une distance ». Durée : 7, 14 ou 30 jours.
- Validé quand : Lancer un défi à un ami : cinq touchers.
- Complexité moyenne, lot L6, après L0. Fichiers : `js/app/communaute.js`, `js/app/duels.js`

**HD3-COM-08 · P2 · Web · Amis** · [capture](captures/web-mobile/entier/communaute.webp)

Un paragraphe explique ce que les amis voient de vous au-dessus de la liste.

- Effet : La réserve passe avant la relation.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Un lien « Ce que mes amis voient » vers la Confidentialité.
- Validé quand : Aucun paragraphe dans la liste d’amis.
- Complexité faible, lot L6, après L0. Fichiers : `js/app/communaute.js`

**HD3-COM-09 · P2 · Toutes · Classements** · [capture](captures/web-mobile/communaute-regular.webp)

Classement entre amis, classement mondial et panthéon sont trois endroits.

- Effet : On ne se situe jamais.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : La liste d’amis porte le classement existant (régularité et progrès, sur accord de chacun). Le Panthéon, qui est une galerie de distinctions et non un classement, devient une ligne du Carnet.
- Validé quand : Un seul classement, entre amis, avec son accord et son calcul actuels. Aucun rang mondial.
- Complexité moyenne, lot L6, après L0. Fichiers : `js/app/classement.js`, `js/app/pantheon.js`

**HD3-COM-10 · P2 · Toutes · Clubs** · [capture](captures/android/community_guilde.webp)

Guilde et clubs coexistent avec des règles différentes.

- Effet : Deux mots pour un groupe.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Deux objets, deux noms simples dans la même vue : « Ton équipe » (l’ancienne guilde : discussion, membres, effort de la semaine) et « Tes clubs » (annonces des responsables, membres invisibles entre eux).
- Validé quand : Aucune occurrence de « guilde » dans l’interface. Un membre de club ne voit jamais un autre membre.
- Complexité élevée, lot L6, après L0. Fichiers : `js/app/clubs.js`, `js/app/communaute.js`, `mobile/src/screens/community/CommunityScreen.tsx`

**HD3-COM-11 · P2 · Toutes · Clubs** · [capture](captures/android/community_guilde.webp)

« Messages de la guilde, visibles pendant 72 heures, aucun envoi automatique » au-dessus d’un champ.

- Effet : Règlement avant conversation.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Un fil de messages. La durée de conservation est dite dans les réglages de l’équipe.
- Validé quand : Aucune règle au-dessus du champ de message.
- Complexité faible, lot L6, après L0. Fichiers : `mobile/src/screens/community/CommunityScreen.tsx`, `js/app/clubs.js`

**HD3-COM-12 · P2 · Android et iOS · Défis** · [capture](captures/android/community_defis.webp)

« La traversée, expédition en cours : 6 400 / 20 000 min d’effort collectives, 31 participants, 90 min max/jour ».

- Effet : Quatre nombres pour une invitation.
- Cause probable : La règle métier est affichée telle quelle au lieu d’être traduite pour le sportif.
- Correction : « 31 personnes, un tiers du chemin » et un bouton.
- Validé quand : Deux nombres au plus par défi.
- Complexité faible, lot L6, après L0. Fichiers : `mobile/src/screens/community/CommunityScreen.tsx`, `js/app/objectif-mondial.js`

**HD3-COM-13 · P2 · Web ordinateur · Communauté** · [capture](captures/web-bureau/communaute-regular.webp)

Deux colonnes sans lien, 24 titres visibles sur ordinateur.

- Effet : Impression de tableau d’affichage.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Fil au centre, amis et défis en colonne étroite.
- Validé quand : Une colonne principale de 640 px.
- Complexité moyenne, lot L6, après L0. Fichiers : `css/one-communaute.css`, `js/app/communaute.js`

**HD3-COM-14 · P2 · Web · Communauté, visiteur** · [capture](captures/parcours/a-27.webp)

Un visiteur voit une liste de fonctions au lieu d’un aperçu.

- Effet : Aucune raison de créer un compte.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Une phrase, un bouton. Rien d’autre.
- Validé quand : Un écran, un bouton.
- Complexité faible, lot L6, après L9. Fichiers : `js/app/communaute.js`

**HD3-COM-15 · P3 · Toutes · Fil** · [capture](captures/android/community_moments.webp)

L’encouragement s’appelle « 1 encouragement » dans l’application, un cœur sur le Web.

- Effet : Deux gestes pour une même attention.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : « Bravo » partout.
- Validé quand : Même mot, même icône.
- Complexité faible, lot L6, après L0. Fichiers : `mobile/src/screens/community/CommunityScreen.tsx`, `js/app/communaute.js`

**HD3-COM-16 · P3 · Web · Défi par lien** · [capture](captures/web-mobile/defi-visitor.webp)

Un lien de défi périmé propose « Aller au QG » à une personne qui ne connaît pas TITAN.

- Effet : Porte fermée pour un nouveau venu.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : « Ce défi est terminé. » et « Découvrir TITAN ».
- Validé quand : Un visiteur a toujours une suite logique.
- Complexité faible, lot L6, après L9. Fichiers : `js/app/defi.js`, `defi.html`

**HD3-COM-17 · P3 · Web · Défi par lien** · [capture](captures/web-mobile/defi-visitor.webp)

L’invitation valide n’indique pas qui invite (lu dans le code, état non affiché pendant l’audit).

- Effet : On hésite à accepter une invitation anonyme.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Afficher le prénom si la personne qui invite l’a permis. Vérifier d’abord la règle serveur.
- Validé quand : Prénom visible, ou statu quo si la règle serveur l’interdit.
- Complexité moyenne, lot L6, après L9. Fichiers : `js/app/defi.js`


<a id="prf"></a>

## Profil et réglages

**HD3-PRF-01 · P1 · Web · Profil** · [capture](captures/web-mobile/profil-regular.webp)

120 commandes : huit raccourcis, quatre volets, vitrine, sports, réglages, exports.

- Effet : L’écran sert de débarras.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Portrait, année, vitrine, puis quatre lignes : Mon coach, Personnaliser, Carte publique, TITAN+. Les réglages sont derrière la roue, en haut à droite.
- Validé quand : Un écran, 11 commandes au plus.
- Complexité élevée, lot L7, après L0, L1. Fichiers : `js/app/profil.js`, `profile.html`, `css/one-profil-atelier.css`

**HD3-PRF-02 · P1 · Web · Profil** · [capture](captures/parcours/desk-07.webp)

Des entrées sont doublées : Mon Atelier et Carte publique apparaissent en raccourci et dans un volet.

- Effet : Deux chemins, un doute.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Une entrée par destination.
- Validé quand : Aucun doublon.
- Complexité faible, lot L7, après L0. Fichiers : `js/app/profil.js`

**HD3-PRF-03 · P1 · Android et iOS · Profil** · [capture](captures/android/entier-profile.webp)

Quatre volets « + » : Mon identité, Mon sport, Connexions, Aide.

- Effet : On ouvre tout pour trouver une chose.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Même Profil que le Web, réglages dans leur écran.
- Validé quand : Aucun volet dans le Profil.
- Complexité moyenne, lot L7, après L1. Fichiers : `mobile/src/screens/profile/ProfileScreen.tsx`, `mobile/src/screens/settings/SettingsScreen.tsx`

**HD3-PRF-04 · P2 · Web ordinateur · Profil** · [capture](captures/web-bureau/profil-regular.webp)

« Réglages » arrive au milieu de la page, colonne de gauche vide.

- Effet : Page qui semble mal chargée.
- Cause probable : Un volet dépliant range ce qu’on n’a pas osé retirer.
- Correction : Écran Réglages en deux colonnes : rubriques à gauche, contenu à droite.
- Validé quand : Réglages complets dans 1440 × 900.
- Complexité moyenne, lot L1, après L0. Fichiers : `js/app/profil.js`

**HD3-PRF-05 · P2 · Toutes · Profil** · [capture](captures/web-mobile/profil-regular.webp)

Rien ne raconte l’année sportive. On voit un niveau, un écusson, des nombres.

- Effet : Pas de fierté à montrer.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : « Mon année » : la crête sur douze mois et trois chiffres.
- Validé quand : Crête de l’année visible à l’ouverture.
- Complexité moyenne, lot L7, après L0. Fichiers : `js/app/profil.js`, `js/core/program-grid.js`

**HD3-PRF-06 · P2 · Toutes · Réglages** · [capture](captures/android/settings.webp)

Notifications, confidentialité, compte, sources, exports et unités sont répartis dans sept écrans et trois volets.

- Effet : On ne sait pas où changer une chose simple.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Un écran en quatre groupes : Mes sports, Application, Mes données, Compte. La valeur est lisible sur chaque ligne.
- Validé quand : Tout réglage atteint en trois touchers depuis n’importe où.
- Complexité moyenne, lot L1, après L0. Fichiers : `mobile/src/screens/settings/SettingsScreen.tsx`, `js/app/profil.js`

**HD3-PRF-07 · P2 · Web · Notifications** · [capture](captures/parcours/reg-06.webp)

Les rappels du Web sont expliqués par rapport à l’application Android.

- Effet : Phrase inutile pour un utilisateur d’iPhone.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Afficher seulement ce qui marche sur l’appareil utilisé.
- Validé quand : Aucune mention d’un autre appareil dans les réglages.
- Complexité faible, lot L1, après L0. Fichiers : `js/app/profil.js`

**HD3-PRF-08 · P2 · Web · Personnaliser** · [capture](captures/web-mobile/entier/atelier.webp)

6,4 écrans pour choisir un cadre, une ambiance ou une carte. L’aperçu sort de l’écran.

- Effet : On choisit sans voir.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Aperçu fixe en haut, quatre catégories, grille à deux ou trois colonnes.
- Validé quand : L’aperçu reste visible pendant le choix.
- Complexité élevée, lot L7, après L0. Fichiers : `js/app/atelier.js`, `boutique.html`

**HD3-PRF-09 · P2 · Web · Personnaliser** · [capture](captures/web-mobile/atelier-regular.webp)

Chaque objet répète son prix, son état, sa règle d’obtention et un bouton.

- Effet : Vingt-six titres.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : L’image, puis une seule mention : prix, niveau requis ou coche.
- Validé quand : Une ligne de texte par objet.
- Complexité moyenne, lot L7, après L0. Fichiers : `js/app/atelier.js`

**HD3-PRF-10 · P3 · Web · Personnaliser** · [capture](captures/parcours/a-50.webp)

Un visiteur voit la liste de ce que TITAN+ n’apporte pas (« Pas d’XP en plus », « Pas de crédits en plus »…).

- Effet : Six négations sur un premier écran.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Retirer.
- Validé quand : Aucune liste de négations.
- Complexité faible, lot L7, après L0. Fichiers : `js/app/atelier.js:516`

**HD3-PRF-11 · P3 · Toutes · Carte publique** · [capture](captures/android/publiccard.webp)

La carte publique se règle par interrupteurs, sans voir le résultat.

- Effet : On ne sait pas ce que les autres voient.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Aperçu en direct au-dessus des interrupteurs.
- Validé quand : Aperçu et réglages sur le même écran.
- Complexité moyenne, lot L7, après L0. Fichiers : `js/app/card.js`, `mobile/src/screens/profile/PublicCardScreen.tsx`, `js/app/athlete.js`

**HD3-PRF-12 · P3 · Android et iOS · À propos** · [capture](captures/android/about.webp)

« Règles métier : web 0bede44 ».

- Effet : Déchet technique.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Garder la version seule.
- Validé quand : Une ligne : version.
- Complexité faible, lot L10, après L1. Fichiers : `mobile/src/screens/settings/AboutScreen.tsx`


<a id="abo"></a>

## TITAN+ et publicité

**HD3-ABO-01 · P1 · Web · TITAN+** · [capture](captures/web-mobile/entier/plus.webp)

11,5 écrans et 1 032 mots pour vendre quatre avantages.

- Effet : On ne trouve ni le prix ni le bouton.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Dans l’application : un écran, quatre avantages, le prix, un bouton. La page publique garde le détail pour le référencement.
- Validé quand : Un écran, 80 mots au plus.
- Complexité élevée, lot L7, après L0. Fichiers : `titan-plus.html`, `js/app/atelier.js`, `mobile/src/screens/settings/TitanPlusScreen.tsx`

**HD3-ABO-02 · P1 · Toutes · TITAN+** · [capture](captures/android/titanplus.webp)

L’offre insiste sur ce qu’elle ne donne pas : ni XP, ni crédits, ni avance.

- Effet : On n’achète pas une absence.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Montrer l’avantage principal en image : deux périodes côte à côte, jusqu’à 26 semaines, au-dessus de la crête de l’année.
- Validé quand : Une phrase au plus sur l’équité, en bas.
- Complexité moyenne, lot L7, après L0. Fichiers : `mobile/src/screens/settings/TitanPlusScreen.tsx`, `titan-plus.html`

**HD3-ABO-03 · P2 · Web · TITAN+** · [capture](captures/web-mobile/plus-regular.webp)

Sur le Web, l’achat se fait dans l’application Android, ce qu’on découvre en bas de page.

- Effet : Impasse à l’instant d’acheter.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Le bouton dit où l’on va : « Continuer sur Google Play ». Sur iPhone, seulement ce qui est réellement disponible.
- Validé quand : Le bouton principal mène toujours à une action possible sur l’appareil.
- Complexité faible, lot L7, après L0. Fichiers : `titan-plus.html`, `js/app/atelier.js`

**HD3-ABO-04 · P2 · Toutes · TITAN+** · [capture](captures/web-mobile/profil-premium.webp)

Une personne abonnée voit les mêmes écrans qu’une personne gratuite.

- Effet : On paie sans le sentir.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Dans Statistiques, la comparaison avec la période d’avant est ouverte et affichée par défaut ; les bilans détaillés sont en un toucher ; aucune publicité ; la mention TITAN+ est discrète.
- Validé quand : Capture gratuite et capture abonnée différentes sur Statistiques.
- Complexité moyenne, lot L7, après L3. Fichiers : `js/app/semaine.js`, `js/app/analyses.js`, `js/app/profil.js`

**HD3-ABO-05 · P2 · Android et iOS · Publicité** · [capture](captures/android/welcome.webp)

Trois textes annoncent « sans publicité » selon la version, alors que la publicité Android est activée côté serveur.

- Effet : Promesse contredite si l’affichage ne suit pas la version livrée.
- Cause probable : Deux jeux de textes choisis au moment de la construction de l’application.
- Correction : Vérifier sur la version du Play Store quel texte s’affiche ; ne rien promettre à l’accueil.
- Validé quand : Aucune mention « sans publicité » hors de l’offre TITAN+.
- Complexité faible, lot L9, après L0. Fichiers : `mobile/src/screens/auth/WelcomeScreen.tsx:53`, `mobile/src/screens/auth/SignupScreen.tsx:91`, `mobile/src/i18n/messages/settings.ts:49`, `mobile/src/ads/iosAdIds.ts`


<a id="coa"></a>

## Coaching

**HD3-COA-01 · P1 · Web · Coaching, sportif** · [capture](captures/web-mobile/entier/coaching.webp)

Sept écrans, 19 volets, 17 paragraphes. Le message du coach n’est pas en premier.

- Effet : La relation est enterrée sous l’outil.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Conversation, prochaine séance proposée, bouton « Ajouter au planning ».
- Validé quand : Dernier message et prochaine séance visibles sans défiler.
- Complexité élevée, lot L8, après L0, L4. Fichiers : `js/app/coaching.js`, `coaching.html`, `mobile/src/screens/community/CoachFollows.tsx`

**HD3-COA-02 · P1 · Web ordinateur · Espace coach** · [capture](captures/web-bureau/coach-regular.webp)

Aucune vue d’ensemble : 1 144 mots avant de savoir quel sportif a besoin d’attention.

- Effet : Le coach reste sur son tableur.
- Cause probable : Une fonction avancée est placée au même niveau que l’usage quotidien.
- Correction : Un tableau : sportif, douze semaines en crête, cette semaine, prévu, dernière séance, action.
- Validé quand : Cinq sportifs comparés sans défiler. Tri par « à voir d’abord ».
- Complexité très élevée, lot L8, après L0. Fichiers : `js/app/coaching.js`, `js/app/coach-tools.js`, `js/app/coach-groups.js`, `js/app/coach-programs.js`, `js/app/coach-cycle.js`

**HD3-COA-03 · P2 · Web · Espace coach** · [capture](captures/web-mobile/coach-regular.webp)

« 1 suivi(s) affiché(s) », « jours UTC », « Charge sRPE indisponible ».

- Effet : Langue de base de données.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : Phrases accordées, dates locales, « effort » au lieu de sRPE.
- Validé quand : Aucun « (s) », « UTC » ou « sRPE » dans les textes.
- Complexité faible, lot L8, après L0. Fichiers : `js/app/coaching.js:422`, `js/app/coaching.js:981`, `js/app/coaching.js:989`

**HD3-COA-04 · P2 · Web · Coaching, sportif** · [capture](captures/web-mobile/coaching-regular.webp)

Le partage de données se règle en détail avant tout échange.

- Effet : On doute avant d’avoir commencé.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Un choix simple à l’acceptation (« Mes séances » ou « Mes séances et mon ressenti »), le détail dans Confidentialité.
- Validé quand : Accepter un coach : trois touchers.
- Complexité moyenne, lot L8, après L0. Fichiers : `js/app/coaching.js`, `mobile/src/screens/settings/PrivacyScreen.tsx`

**HD3-COA-05 · P2 · Android et iOS · Espace coach** · [capture](captures/android/coach.webp)

L’espace coach natif n’a pas pu charger dans l’aperçu et propose d’ouvrir le site.

- Effet : Renvoi hors de l’application.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Sur téléphone : liste des sportifs et conversation. Les programmes se font sur grand écran, et c’est dit simplement.
- Validé quand : Répondre à un sportif depuis le téléphone.
- Complexité élevée, lot L8, après L0. Fichiers : `mobile/src/screens/community/CoachScreen.tsx`

**HD3-COA-06 · P2 · Web · Coaching sans coach** · [capture](captures/web-mobile/coaching-new.webp)

Une personne sans coach voit la même entrée que les autres, dans le menu principal.

- Effet : Une ligne de menu pour presque personne.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : « Mon coach » dans le Profil ; l’espace coach n’apparaît qu’aux coachs.
- Validé quand : Entrée absente de la navigation principale.
- Complexité faible, lot L8, après L1. Fichiers : `js/app/shell-nav.js`, `js/app/profil.js`

**HD3-COA-07 · P3 · Web · Espace coach** · [capture](captures/web-bureau/coach-regular.webp)

Groupes, cycles, programmes, analyses et retours sont des sections successives.

- Effet : Aucun ordre de travail.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Trois onglets : Sportifs, Programmes, Messages.
- Validé quand : Trois onglets au plus.
- Complexité élevée, lot L8, après L0. Fichiers : `js/app/coach-programs.js`, `js/app/coach-cycle.js`, `js/app/coach-groups.js`


<a id="aid"></a>

## Aide et états

**HD3-AID-01 · P2 · Web · Assistance** · [capture](captures/web-mobile/entier/aide.webp)

6 574 px, vingt titres, six fois le même bouton d’e-mail.

- Effet : On écrit avant d’avoir trouvé la réponse, ou l’inverse.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Recherche, dix questions, un bouton « Nous écrire ».
- Validé quand : Un seul bouton de contact, deux écrans au plus.
- Complexité moyenne, lot L7, après L0. Fichiers : `service.html`, `js/app/assistance.js`, `js/app/support-report.js:14`

**HD3-AID-02 · P2 · Android et iOS · Assistance** · [capture](captures/android/help.webp)

Deux visites guidées avant les questions fréquentes.

- Effet : L’aide propose un cours.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Questions, puis contact.
- Validé quand : Aucune visite guidée.
- Complexité faible, lot L9, après L0. Fichiers : `mobile/src/screens/settings/HelpScreen.tsx`

**HD3-AID-03 · P3 · Android et iOS · Envoyer un retour** · [capture](captures/android/feedback.webp)

Le formulaire prépare un e-mail à envoyer soi-même : « TITAN n’envoie rien lui-même ».

- Effet : On rédige deux fois.
- Cause probable : Pas de service de tickets côté serveur.
- Correction : Garder tant que le service n’existe pas, avec une phrase courte. Prévoir l’envoi direct plus tard.
- Validé quand : Une phrase au plus.
- Complexité élevée, lot L10, après L0. Fichiers : `mobile/src/screens/settings/FeedbackScreen.tsx`

**HD3-AID-04 · P3 · Web · Hors ligne** · [capture](captures/parcours/err2-01.webp)

Hors ligne, quatre boutons et le bandeau de consentement au-dessus.

- Effet : Message brouillé.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Un bandeau « Hors ligne, tes séances seront envoyées plus tard » sur l’écran courant.
- Validé quand : Enregistrer une séance hors ligne sans quitter son écran.
- Complexité moyenne, lot L10, après L2. Fichiers : `network-error.html`, `sw.js`, `js/core/sync-state.js`


<a id="ent"></a>

## Entrée dans l’application

**HD3-ENT-01 · P1 · Web · Connexion** · [capture](captures/web-mobile/login-visitor.webp)

Connexion, création, Google, essai sans compte et badges des boutiques sur un même écran.

- Effet : Quatre portes, on hésite.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Google, e-mail et mot de passe, bouton. Deux liens en dessous.
- Validé quand : Un écran, 40 mots.
- Complexité moyenne, lot L9, après L0. Fichiers : `js/app/auth.js`, `login.html`, `css/one-entree.css`

**HD3-ENT-02 · P2 · Web · Création de compte** · [capture](captures/parcours/v-06.webp)

Formulaire de 1 372 px avec les mentions « Obligatoire » et « Facultatif » devant les cases.

- Effet : Impression administrative.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : E-mail, mot de passe, une case d’accord. Le nom se demande après la première séance.
- Validé quand : Deux champs et une case.
- Complexité moyenne, lot L9, après L0. Fichiers : `js/app/auth.js`, `login.html`

**HD3-ENT-03 · P2 · Web · Par quoi commences-tu ?** · [capture](captures/parcours/a-03.webp)

Un encart explique le mode sans compte avant toute action.

- Effet : On lit avant de faire.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Neuf sports, une recherche. Le compte se propose après la première séance.
- Validé quand : Aucun paragraphe.
- Complexité moyenne, lot L9, après L0. Fichiers : `js/app/onboarding.js`, `onboarding.html`

**HD3-ENT-04 · P2 · Web mobile · Première visite** · [capture](captures/parcours/a-01.webp)

Le bandeau de consentement couvre le cinquième inférieur sur chaque page tant qu’on n’a pas répondu.

- Effet : Il masque le bouton utile.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Bandeau de deux lignes, refus et acceptation de même poids, qui ne recouvre jamais le bouton principal.
- Validé quand : Bouton principal visible bandeau affiché, à 360 × 640. Règles de consentement inchangées.
- Complexité moyenne, lot L9, après L0. Fichiers : `js/ga4-consent.js:203`, `css/public.css`

**HD3-ENT-05 · P2 · Android et iOS · Bienvenue** · [capture](captures/android/welcome.webp)

Trois promesses à puces colorées et une phrase tarifaire sous un titre déjà clair.

- Effet : Page d’accueil de site.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Une image de montagne, « Tous tes sports, un seul carnet », deux boutons.
- Validé quand : 20 mots au plus.
- Complexité faible, lot L9, après L0. Fichiers : `mobile/src/screens/auth/WelcomeScreen.tsx`

**HD3-ENT-06 · P2 · iOS · Bienvenue** · [capture](captures/ios-reel/large-ax5-de.webp)

En très grande taille de texte, le mot allemand « Anstrengung » est coupé en deux.

- Effet : Défaut visible pour les personnes malvoyantes.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Réduire la largeur du titre ou autoriser la césure correcte ; tester à AX5 dans les trois langues.
- Validé quand : Aucun mot coupé à la plus grande taille, en trois langues.
- Complexité faible, lot L9, après L0. Fichiers : `mobile/src/screens/auth/WelcomeScreen.tsx`, `mobile/src/components/Text.tsx`

**HD3-ENT-07 · P3 · Web · Création de compte** · [capture](captures/parcours/v-08.webp)

Après un lien « Commencer » vers une séance, la création de compte ne rappelle pas ce qu’on allait faire.

- Effet : On perd le fil.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : « Crée ton compte pour garder ta course de 5 km ».
- Validé quand : Le contexte est rappelé.
- Complexité faible, lot L9, après L2. Fichiers : `js/app/auth.js`


<a id="pub"></a>

## Site public

**HD3-PUB-01 · P1 · Site public · Accueil public** · [capture](captures/web-mobile/accueil-visitor.webp)

Aucune image du produit réel. Un décor de ruines et un temps de course « Exemple fictif ».

- Effet : On ne sait pas à quoi ressemble l’application.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Deux vrais écrans du produit dès l’ouverture, la crête en signature.
- Validé quand : Le produit est visible sans défiler à 390 et 1440 px.
- Complexité élevée, lot L9, après L4. Fichiers : `tools/build-public-site.mjs`, `index.html`, `css/public.css`

**HD3-PUB-02 · P1 · Site public · Accueil public** · [capture](captures/web-mobile/accueil-visitor.webp)

Quatre appels à l’action : Commencer, Essayer un exemple, Commencer gratuitement, Se connecter dans le menu.

- Effet : Aucun ne gagne.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Un bouton citron « Noter ma première séance », Google Play en second.
- Validé quand : Un seul bouton plein dans le contenu d’un écran ; la barre d’onglets et la colonne ne comptent pas.
- Complexité faible, lot L9, après L0. Fichiers : `tools/build-public-site.mjs`

**HD3-PUB-03 · P2 · Site public · Accueil public** · [capture](captures/web-mobile/accueil-visitor.webp)

6,5 écrans, 29 titres, 13 questions fréquentes.

- Effet : Tout est dit, rien n’est retenu.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Quatre sections : le produit, tes sports, l’aventure, les questions. Conserver les textes utiles au référencement plus bas ou sur leurs pages.
- Validé quand : Trois écrans et demi au plus. Contrôle SEO vert ou approbation justifiée.
- Complexité élevée, lot L9, après L0. Fichiers : `tools/build-public-site.mjs`, `tools/seo/manifest.json`

**HD3-PUB-04 · P2 · Site public · Toutes les pages publiques** · [capture](captures/web-mobile/fonctionnalites-visitor.webp)

Même gabarit partout : petite étiquette, titre, paragraphe, liens d’ancre, questions, bouton.

- Effet : L’effet « site généré » vient de là.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Trois gabarits distincts : vitrine, guide, texte légal.
- Validé quand : Trois gabarits, chacun avec une image réelle du produit.
- Complexité élevée, lot L9, après L0. Fichiers : `tools/build-public-docs.mjs`, `tools/build-public-site.mjs`, `css/public.css`

**HD3-PUB-05 · P2 · Site public · Fonctionnalités** · [capture](captures/web-mobile/fonctionnalites-visitor.webp)

Trente titres énumèrent les fonctions.

- Effet : Un inventaire, pas une promesse.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Six usages montrés par des captures : noter, comprendre, prévoir, partir à l’aventure, partager, être coaché.
- Validé quand : Six sections illustrées.
- Complexité moyenne, lot L9, après L2 à L8. Fichiers : `tools/build-public-site.mjs`, `fonctionnalites.html`

**HD3-PUB-06 · P2 · Site public · Pied de page** · [capture](captures/web-mobile/accueil-visitor.webp)

« Statistiques », en bas de page, ouvre le choix de mesure d’audience.

- Effet : Lien trompeur dans une application de sport.
- Cause probable : Vocabulaire interne passé dans l’interface.
- Correction : « Gérer la mesure d’audience ».
- Validé quand : Libellé explicite.
- Complexité faible, lot L9, après L0. Fichiers : `js/ga4-consent.js`, `tools/build-public-site.mjs`

**HD3-PUB-07 · P2 · Site public · Pour les coachs** · [capture](captures/web-mobile/coachs-visitor.webp)

L’offre coach n’est jamais montrée.

- Effet : Un professionnel n’achète pas sans voir.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Capture du tableau des sportifs.
- Validé quand : Une capture réelle de l’espace coach.
- Complexité faible, lot L9, après L8. Fichiers : `tools/build-public-site.mjs`, `pour-les-coachs.html`

**HD3-PUB-08 · P3 · Site public · Pied de page** · [capture](captures/web-mobile/entier/accueil.webp)

27 liens dans le pied de page.

- Effet : Un plan du site.
- Cause probable : La navigation suit la liste des fonctions livrées, pas les moments d’usage.
- Correction : Quatre groupes de quatre liens. Garder tous les liens attendus par le contrôle SEO.
- Validé quand : Liens internes : pas de baisse de plus de 30 % sans approbation.
- Complexité faible, lot L9, après L0. Fichiers : `tools/build-public-site.mjs`

**HD3-PUB-09 · P3 · Site public · Langue** · [capture](captures/web-mobile/accueil-visitor.webp)

Une ligne entière pour changer de langue en haut de page.

- Effet : Trois mots avant le titre.
- Cause probable : Chaque livraison a ajouté son bloc à la page existante, sans retirer l’ancien.
- Correction : Dans le pied de page et dans le menu, avec la balise de langue conservée.
- Validé quand : Sélecteur absent du premier écran, liens hreflang inchangés.
- Complexité faible, lot L9, après L0. Fichiers : `tools/build-public-i18n.mjs`

**HD3-PUB-10 · P3 · Android · Fiche Play Store**

Les images de la boutique montrent une ancienne interface.

- Effet : Déception après installation.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Refaire les six images avec l’interface livrée.
- Validé quand : Images identiques à la version publiée.
- Complexité moyenne, lot L10, après L1 à L9. Fichiers : `mobile/docs/play-store/`, `tools/play-screenshots.mjs`


<a id="des"></a>

## Identité visuelle et design system

**HD3-DES-03 · P1 · Toutes · Illustrations** · [capture](maquettes/planches/av-seance.webp)

Des paysages fantastiques servent de fond à l’accueil, au profil, au formulaire et au résultat.

- Effet : Un décor de jeu vidéo derrière un temps de course. C’est la première cause de l’effet IA.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Le tableau du monde garde trois places : l’Aventure, le haut de l’Accueil et l’entrée. Partout ailleurs : chiffres, tracés, crête.
- Validé quand : Aucun paysage derrière un formulaire, une mesure de séance, une statistique ou un record.
- Complexité moyenne, lot L0. Fichiers : `css/ascension-app.css`, `css/one-seance-progres.css`, `mobile/src/components/`

**HD3-DES-04 · P1 · Toutes · Typographie** · [capture](captures/web-mobile/entier/semaine.webp)

De 17 à 19 tailles de texte différentes sur un même écran.

- Effet : Rien n’est vraiment gros, rien n’est vraiment petit.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Une échelle de huit tailles (12, 14, 16, 20, 28, 44, 72, 104), sept au plus par écran.
- Validé quand : Le test existe en L0 et passe sur la page de démonstration ; en L10, au plus sept tailles calculées sur chaque écran.
- Complexité élevée, lot L0. Fichiers : `css/*.css`, `mobile/src/components/Text.tsx`

**HD3-DES-06 · P1 · Toutes · Mise en page** · [capture](captures/web-mobile/qg-regular.webp)

Toutes les rubriques ont le même titre, la même ligne, la même marge.

- Effet : L’œil ne sait pas où se poser.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Trois niveaux : un chiffre ou une action dominante, des sections, des lignes.
- Validé quand : Test des trois secondes : le testeur nomme l’élément principal.
- Complexité élevée, lot L0. Fichiers : `css/ascension-app.css`, `mobile/src/components/`

**HD3-DES-01 · P2 · Toutes · Couleurs** · [capture](maquettes/planches/av-accueil.webp)

La charte donne une couleur à chaque espace, mais un même écran en mélange plusieurs : cyan, vert, ambre et citron se côtoient sur l’accueil.

- Effet : La couleur ne dit plus où l’on est.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Tenir la charte : une seule couleur d’accent par écran, celle de l’espace. Citron pour enregistrer, cyan pour la progression, ambre pour un record. Les couleurs de famille restent aux sports et aux graphiques.
- Validé quand : En L0, sur la page de démonstration ; en L10, sur chaque écran : la couleur de l’espace, plus citron, cyan et ambre dans leur seul sens.
- Complexité élevée, lot L0. Fichiers : `css/ascension.css`, `css/design-system.css`, `mobile/src/theme/tokens.ts`, `mobile/src/theme/space.tsx`

**HD3-DES-02 · P2 · Toutes · Textes gris** · [capture](maquettes/planches/av-accueil.webp)

Beaucoup de phrases sont petites et en gris faible sur fond nuit, avec deux gris différents : #96A4AD sur le Web, #838E97 dans les applications.

- Effet : Difficile à lire dehors, en plein soleil.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Garder le fond nuit. Tout texte secondaire en #AEB7BD, 14 px au moins ; le gris faible ne sert plus aux phrases. En séance, des chiffres de 44 px au moins.
- Validé quand : Aucune phrase en gris faible (`--tx-3`, `tx3`) ; contraste d’au moins 6,5 pour tout texte secondaire.
- Complexité moyenne, lot L0. Fichiers : `css/ascension.css`, `mobile/src/theme/tokens.ts`, `mobile/src/components/Text.tsx`

**HD3-DES-05 · P2 · Web · Feuilles de style**

25 feuilles, 811 Ko, 291 déclarations de taille différentes, 67 rayons, 245 couleurs écrites en dur.

- Effet : Chaque retouche crée une exception de plus.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Une feuille de jetons, une feuille de composants, une feuille par famille d’écrans. Retirer les anciennes à la bascule.
- Validé quand : En L0, aucune couleur hors des jetons dans les nouvelles feuilles ; en L10, moins de 160 Ko au total et anciennes feuilles retirées.
- Complexité très élevée, lot L0. Fichiers : `css/`

**HD3-DES-07 · P2 · Toutes · Cartes** · [capture](captures/android/adventure.webp)

Cartes dans des cartes, bordures fines, puces et étiquettes dans la même carte.

- Effet : Un empilement de boîtes.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : L’espace sépare. Seul ce qui se touche a un fond.
- Validé quand : En L0, sur la page de démonstration ; en L10, sur chaque écran : aucune carte dans une carte.
- Complexité moyenne, lot L0. Fichiers : `css/design-system.css`, `mobile/src/components/Card.tsx`

**HD3-DES-08 · P2 · Toutes · Boutons** · [capture](captures/android/sessiondetail.webp)

Des boutons pleine largeur pour toutes les actions, y compris les plus rares.

- Effet : Tout crie.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Un bouton plein par écran, les autres discrets ou en icône.
- Validé quand : Un seul bouton plein dans le contenu d’un écran ; la barre d’onglets et la colonne ne comptent pas.
- Complexité moyenne, lot L0. Fichiers : `css/design-system.css`, `mobile/src/components/Button.tsx`

**HD3-DES-09 · P2 · Toutes · Étiquettes** · [capture](captures/web-mobile/aventure-regular.webp)

Une petite étiquette colorée au-dessus de presque chaque titre (« TITAN LIVE », « GPS », « Depuis un fichier »).

- Effet : Signature typique des interfaces générées.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Supprimer. Le titre suffit.
- Validé quand : Aucune étiquette au-dessus d’un titre.
- Complexité faible, lot L0. Fichiers : `css/ascension-app.css`, `js/app/*.js`

**HD3-DES-10 · P2 · Toutes · Séparateurs** · [capture](captures/android/goals.webp)

Le point médian relie jusqu’à quatre informations sur une ligne.

- Effet : Lignes à déchiffrer.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Deux informations au plus par ligne, séparées par une virgule ou par l’alignement.
- Validé quand : Deux informations au plus par ligne secondaire.
- Complexité faible, lot L0. Fichiers : `js/core/format.js`, `mobile/src/components/`

**HD3-DES-11 · P2 · Toutes · Icônes** · [capture](captures/web-mobile/communaute-regular.webp)

Des icônes décoratives accompagnent presque chaque ligne de texte.

- Effet : Bruit.
- Cause probable : Toutes les rubriques utilisent le même gabarit, donc la même importance.
- Correction : Icône seulement si elle remplace un mot ou identifie un sport.
- Validé quand : Chaque icône seule a un nom accessible.
- Complexité faible, lot L0. Fichiers : `css/icons.css`, `js/app/icons.js`

**HD3-DES-12 · P2 · Toutes · Animations** · [capture](captures/android/sessionresult_eventid_record_toucher_pour_continuer.webp)

Anneau d’XP, fondu noir, compteur : l’animation retarde l’information.

- Effet : On attend pour voir son résultat.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Une animation marquante, la balise. Les autres durent moins de 200 ms et répondent à un geste.
- Validé quand : Aucune animation ne bloque une action ; réduction des animations respectée.
- Complexité moyenne, lot L0. Fichiers : `css/signature.css`, `js/app/moment.js`, `mobile/src/components/`

**HD3-DES-13 · P3 · Toutes · Écussons** · [capture](captures/web-mobile/profil-regular.webp)

Un écusson sculpté métallique, dans une interface plate.

- Effet : Deux styles qui se contredisent.
- Cause probable : Un décor illustré remplace le contenu.
- Correction : Écussons conservés dans le Carnet et le Profil seulement.
- Validé quand : Écusson présent seulement dans le Carnet et le Profil.
- Complexité faible, lot L1, après L0. Fichiers : `js/app/crest.js`, `assets/ranks/`

**HD3-DES-14 · P3 · Toutes · Sélection** · [capture](captures/parcours/obj-05.webp)

L’élément sélectionné est signalé par trois procédés différents : trait, aplat, coche.

- Effet : On hésite.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Un seul composant de choix.
- Validé quand : Un seul style de sélection.
- Complexité faible, lot L0. Fichiers : `css/design-system.css`, `mobile/src/components/Segmented.tsx`


<a id="acs"></a>

## Accessibilité

**HD3-ACS-01 · P2 · Toutes · Textes d’état** · [capture](captures/web-mobile/calendrier-regular.webp)

Les familles de sport sont distinguées par une pastille de couleur seule dans le calendrier.

- Effet : Invisible pour une personne daltonienne.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Icône du sport, couleur en renfort.
- Validé quand : Lecture possible en niveaux de gris.
- Complexité faible, lot L3, après L0. Fichiers : `js/app/journal.js`, `js/core/program-grid.js`

**HD3-ACS-02 · P2 · Toutes · Graphiques** · [capture](captures/android/progress_tendances.webp)

Les courbes n’ont pas d’équivalent en texte ou en tableau.

- Effet : Inaccessible au lecteur d’écran.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : La phrase de réponse sert de texte de remplacement ; « Voir les valeurs » ouvre un tableau.
- Validé quand : Chaque graphique a un nom et un tableau.
- Complexité moyenne, lot L3, après L0. Fichiers : `js/app/analyses.js`, `mobile/src/screens/progress/Questions.tsx`

**HD3-ACS-03 · P2 · iOS · Grandes tailles de texte** · [capture](captures/ios-apercu/sessionform_sport_running.webp)

Sur petit iPhone, le bandeau du haut et la barre d’enregistrement ne laissent qu’un tiers d’écran aux champs.

- Effet : Formulaire inutilisable avec le clavier ouvert.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : En-tête compact, bouton au-dessus du clavier.
- Validé quand : Trois champs visibles clavier ouvert, à 375 × 667.
- Complexité moyenne, lot L2, après L0. Fichiers : `mobile/src/screens/session/SessionFormScreen.tsx`, `mobile/src/components/`

**HD3-ACS-04 · P2 · Web · Musculation** · [capture](captures/web-mobile/muscu-regular.webp)

Une liste d’exercices n’a pas la structure attendue par les lecteurs d’écran (contrôle automatique : enfants manquants).

- Effet : Lecture désordonnée.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Tableau réel : une ligne par série, en-têtes de colonnes.
- Validé quand : Contrôle axe sans violation, lecture vérifiée au lecteur d’écran.
- Complexité faible, lot L2, après L0. Fichiers : `js/app/seance.js`


<a id="plt"></a>

## Conventions de plateforme

**HD3-PLT-01 · P1 · Web · Feuilles et retour** · [capture](captures/parcours/c-08.webp)

Les feuilles modales ne sont pas liées à l’historique : le retour Android ferme la page derrière.

- Effet : Sensation de site web dans un téléphone.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Boîte de dialogue native ouverte en mode modal, bouton de fermeture visible, entrée d’historique pour les écrans complets.
- Validé quand : Le retour ferme d’abord la feuille, sur Chrome Android et Safari iOS.
- Complexité élevée, lot L0. Fichiers : `js/app/shell.js`, `js/app/journal.js`, `js/app/planifier.js`, `js/app/communaute.js`

**HD3-PLT-02 · P1 · iOS · Navigation** · [capture](captures/ios-apercu/qg.webp)

Même barre d’onglets dessinée pour les deux systèmes ; aucun comportement iOS (glissé retour, grand titre, feuille à deux hauteurs) n’a pu être confirmé.

- Effet : Application perçue comme portée d’Android.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Pile native, feuilles natives à demi-hauteur, retours haptiques iOS.
- Validé quand : Recette sur iPhone réel : glissé retour, feuille, clavier, zones sûres.
- Complexité élevée, lot L1, après L0. Fichiers : `mobile/src/navigation/RootNavigator.tsx`, `mobile/src/navigation/Tabs.tsx`

**HD3-PLT-03 · P2 · Android · Navigation** · [capture](captures/android/qg.webp)

Retour prédictif et barre système non vérifiables dans l’aperçu.

- Effet : Risque de saut brutal.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Activer et vérifier sur un appareil Android récent.
- Validé quand : Aperçu de l’écran précédent pendant le geste.
- Complexité moyenne, lot L10, après L1. Fichiers : `mobile/app.config.ts`, `mobile/src/navigation/RootNavigator.tsx`

**HD3-PLT-04 · P2 · iOS · Tablette**

L’application n’est pas prévue pour iPad (supportsTablet: false).

- Effet : Agrandie sur iPad.
- Cause probable : Comportement propre à la plateforme non traité.
- Correction : Hors périmètre de la première version. Vérifier seulement que l’écran agrandi reste utilisable.
- Validé quand : Décision consignée.
- Complexité faible, lot L10, après L0. Fichiers : `mobile/app.config.ts:82`

**HD3-PLT-06 · P2 · Toutes · Unités et langue** · [capture](captures/android/settings.webp)

L’anglais et l’allemand sont annoncés « en cours de relecture » dans les réglages.

- Effet : Aveu inutile.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Retirer la phrase ; relire les textes réduits de la nouvelle interface dans les trois langues.
- Validé quand : Application native : trois langues complètes, contrôle i18n vert. Pages publiques : trois langues, comme aujourd’hui. Écrans Web connectés : français, comme aujourd’hui.
- Complexité moyenne, lot L10, après L1 à L9. Fichiers : `mobile/src/i18n/messages/settings.ts`, `tools/build-public-i18n.mjs`

**HD3-PLT-07 · P2 · Web · Langue** · [capture](captures/web-mobile/qg-regular.webp)

L’application Web connectée n’existe qu’en français, le site public et l’application native en trois langues.

- Effet : Rupture à la connexion.
- Cause probable : Web et application native ont été conçus séparément.
- Correction : Préparer les nouveaux textes dans un seul fichier par langue ; publier le français d’abord.
- Validé quand : Aucun texte écrit en dur dans les nouveaux écrans.
- Complexité élevée, lot L0. Fichiers : `js/app/`

**HD3-PLT-05 · P3 · Web · Application installée**

Trois noirs différents pour la barre système : #090C10 dans l’application, #05070A dans le manifeste et les pages publiques, #0F172A dans trois pages.

- Effet : Une bande d’un autre noir au-dessus de l’écran et au lancement.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Un seul #090C10 partout, y compris `background_color` et `theme_color` du manifeste.
- Validé quand : Un test lit toutes les pages et le manifeste, et trouve une seule valeur.
- Complexité faible, lot L0. Fichiers : `manifest.json`, ``theme-color` de toutes les pages HTML et des gabarits publics`


<a id="txt"></a>

## Textes

**HD3-TXT-01 · P1 · Toutes · Ton** · [capture](captures/web-mobile/entier/semaine.webp)

L’application explique, justifie et précise ses limites : règles d’XP, critères, provenance, disponibilité.

- Effet : On a l’impression de lire un contrat.
- Cause probable : Texte écrit pour être exact et se protéger, pas pour être lu.
- Correction : Règle d’écriture : dire ce qui s’est passé et ce qu’on peut faire. Les règles vont dans l’Aide.
- Validé quand : Texte affiché divisé par trois sur les dix écrans principaux.
- Complexité élevée, lot L10, après L1 à L9. Fichiers : `js/app/`, `js/core/`, `mobile/src/i18n/messages/`

**HD3-TXT-02 · P2 · Toutes · Titres** · [capture](captures/web-mobile/entier/plus.webp)

Titre, sous-titre et première phrase disent la même chose.

- Effet : Lecture triple.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Un titre. Pas de sous-titre s’il n’ajoute rien.
- Validé quand : Aucun sous-titre redondant sur les écrans principaux.
- Complexité moyenne, lot L10, après L1 à L9. Fichiers : `js/app/`, `mobile/src/i18n/messages/`

**HD3-TXT-03 · P2 · Toutes · Slogans** · [capture](captures/android/tour.webp)

« Fais du sport. TITAN le transforme en progression. », « Tes efforts deviennent une aventure. » : des slogans dans l’application installée.

- Effet : Publicité permanente.
- Cause probable : Page conçue comme une page de site, puis placée dans l’application.
- Correction : Aucun slogan après la connexion.
- Validé quand : Aucun slogan dans l’application.
- Complexité faible, lot L10, après L1 à L9. Fichiers : `mobile/src/i18n/messages/`, `js/app/moment.js`

**HD3-TXT-04 · P3 · Toutes · Nombres** · [capture](captures/web-mobile/qg-regular.webp)

Une durée s’écrit « 2:24 », « 1 h 22 » ou « 57 min » selon le bloc.

- Effet : Petite incohérence qui se remarque.
- Cause probable : Valeurs posées au cas par cas dans les feuilles de style, sans composant commun.
- Correction : Une seule règle : 2 h 24, 27,1 km, 5:11 /km.
- Validé quand : Test de format commun aux deux applications.
- Complexité faible, lot L0. Fichiers : `js/core/format.js`, `mobile/src/core/`

