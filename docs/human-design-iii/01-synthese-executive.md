# 01. Synthèse exécutive

<img src="maquettes/planches/av-accueil.webp" width="860" alt="Accueil : aujourd’hui et cible">

## La réponse courte

**TITAN est un bon moteur dans une mauvaise carrosserie.** Il calcule juste, fonctionne hors ligne, connaît 260 sports et respecte ses utilisateurs. Mais il montre tout, partout, et l’explique. Une personne qui le découvre voit un catalogue de fonctions sur fond noir, pas une application de sport.

Des retouches ne suffiront pas. HUMAN DESIGN I et II ont déplacé des blocs ; la structure qui produit ces blocs n’a pas bougé. Il faut reconstruire la couche visible : navigation, écrans et textes. Le moteur et la charte graphique, eux, se gardent.

## Notes

| | Note sur 100 |
|---|---|
| Web téléphone | **50** |
| Web ordinateur | **53** |
| Application Android, vue par son aperçu | **60** |
| iOS | Pas de note : un seul écran vu sur un vrai simulateur |
| Site public, téléphone et ordinateur | **50** et **53** |

| Famille | Web téléphone | Web ordinateur | Application |
|---|---|---|---|
| États (vide, erreur, hors ligne) | 68 | | 73 |
| Entrée (connexion, inscription) | 58 | 60 | 64 |
| Prévoir | 52 | 59 | 56 |
| Séance | 51 | 52 | 60 |
| Accueil | 50 | 54 | 54 |
| Progrès | 50 | 58 | 57 |
| Aventure | 50 | 53 | 57 |
| Site public | 50 | 53 | |
| Aide | 47 | 47 | 60 |
| Navigation | 46 | 44 | 43 |
| Profil | 42 | 49 | 65 |
| Abonnement | 40 | 44 | 56 |
| Communauté | 37 | 46 | 54 |
| Coaching | 37 | 45 | |

Repère : 50 veut dire « ça fonctionne, mais je n’ai pas envie d’y revenir ». Une application commerciale mûre se situe au-dessus de 80.

## 238 problèmes

| Gravité | Nombre | Sens |
|---|---|---|
| **P0** | 11 | Empêche une expérience correcte |
| **P1** | 78 | Abîme fortement la qualité |
| **P2** | 118 | Amélioration importante |
| **P3** | 31 | Finition |

Sur 107 écrans : **31 à reconstruire, 6 à supprimer, 10 à réorganiser, 34 à simplifier, 26 à conserver** avec le nouvel habillage.

## Les onze problèmes critiques

1. Neuf destinations importantes sont cachées dans un menu « Plus ».
2. Le site et l’application n’ont pas les mêmes entrées.
3. « Réglages » n’est pas un écran : on atterrit au milieu du Profil.
4. La première action de l’accueil n’est pas d’enregistrer une séance.
5. Le LIVE demande une page entière de choix avant de démarrer.
6. Pendant l’effort, la navigation reste active : un doigt mouillé suffit à changer d’écran.
7. Le retour, depuis une séance du Journal, ramène à l’accueil et perd la position.
8. Les courbes de progression sont dans un volet fermé, après trois écrans et demi.
9. La page Semaine fait plus de six écrans, quatre pour une personne qui a une seule séance.
10. L’Aventure exige une douzaine de mots avant de commencer.
11. La Communauté est une seule page de 101 commandes.

## D’où vient « l’effet IA »

| Signe | Ce qu’on voit | Cause |
|---|---|---|
| Accumulation | 11 rubriques sur l’accueil, 14 volets | Chaque livraison a ajouté son bloc sans rien retirer |
| Explications | « Le pourcentage suit l’objectif le moins avancé » | Des textes écrits pour être exacts, pas pour être lus |
| Uniformité | Même titre, même étiquette, même cadre partout | Un seul gabarit pour tout, donc aucune hiérarchie |
| Décor | Paysages fantastiques derrière une course à pied | L’image remplace le contenu |
| Charte mal tenue | Plusieurs couleurs d’accent par écran, bordures partout, titres en aplat | De bonnes règles, mais 291 tailles de texte et 245 couleurs écrites à la main à côté |
| Vocabulaire interne | QG, écarts, à trancher, repère, territoire, élan, souffle | Les mots de l’équipe sont passés à l’écran |

## Différences entre plateformes

- **L’application native est la meilleure des trois.** Écrans plus courts, retour correct, vrais réglages, formulaires soignés. Mais Communauté n’y est pas un onglet, les Statistiques y font 6,8 écrans, et quatre écrans ne servent qu’à expliquer l’application.
- **Le Web téléphone est un site.** Un seul long défilement par page, des volets, un menu.
- **Le Web ordinateur est un téléphone élargi** : une colonne, de grands vides, quatorze entrées sans ordre dans la colonne de gauche.
- **iOS n’a pas reçu d’attention propre** : barre d’onglets dessinée par l’application, formats et feuilles d’Android.

## Ce qu’il faut remettre en question

1. **Ranger par fonction.** Il faut ranger par intention : faire, comprendre, prévoir, jouer, partager.
2. **Expliquer.** Si un écran a besoin d’un paragraphe, il est à refaire.
3. **La couleur partout.** La charte est bonne quand une seule couleur parle à la fois.
4. **Le LIVE comme produit.** C’est un bouton.
5. **L’aventure partout.** Elle est plus forte chez elle, avec une seule ligne ailleurs.
6. **Montrer ce qui va bien** : synchronisation, version, règles. Le silence suffit.

### Fonctions mal rangées aujourd’hui

Records, objectifs, planning et statistiques dans un menu ; TITAN+ dans l’Atelier ; réglages dans le Profil ; votes et factions dans la Communauté ; saisons sur l’accueil ; import dans trois endroits ; maîtrise à la fois dans Progrès, Profil et Aventure ; coach et sportif sur la même page.

## Direction recommandée : votre charte, enfin visible

<img src="maquettes/planches/av-charte.webp" width="860" alt="Une couleur par espace, la même structure">

Le noir, les couleurs, la police, le logo et les tableaux des mondes **ne changent pas**. Ce qui change, c’est la place qu’on leur laisse.

- **Une couleur par écran**, celle de son espace. Citron veut toujours dire « j’enregistre », ambre « record », cyan « je progresse ».
- **La crête** : une montagne par semaine d’entraînement. Ta première séance est ton premier sommet. Elle prolonge les chevrons du logo.
- **De grands chiffres fins, huit tailles de texte** au lieu de dix-sept à dix-neuf par écran.
- **Aucune carte à bordure, aucun aplat qui ne soit pas un bouton ou un record.** L’espace range.
- **Les tableaux des mondes** ouvrent l’Accueil et vivent dans l’Aventure, jamais derrière une mesure.

<img src="maquettes/planches/av-plateformes.webp" width="860" alt="La même application sur iPhone, Android et ordinateur">

## Nouvelle architecture

Cinq entrées, les mêmes partout :

| Accueil | Progrès | **+ Séance** | Aventure | Communauté |
|---|---|---|---|---|
| Où j’en suis, quoi faire aujourd’hui. Planning et objectifs | Mes séances, mes statistiques, mes records | Refaire, noter, démarrer, importer | Une carte, une mission, un carnet | Fil, défis, clubs, amis |

Le portrait, en haut à droite, mène au Profil et aux Réglages. L’espace coach n’apparaît qu’aux coachs. Détail : [04](04-architecture-cible.md).

**Ce que ça change, mesuré sur les maquettes**

| | Aujourd’hui | Cible |
|---|---|---|
| Entrées de navigation sur téléphone, menu compris | 14 | 5 |
| Mots sur l’accueil | 303 | 97 |
| Hauteur des Statistiques | 6,2 écrans | 1,2 |
| Refaire une séance habituelle | 5 touchers et la saisie | 3 touchers |
| Première séance d’un nouveau venu | 7 touchers, 2 défilements | 5 touchers |
| Offre TITAN+ | 11,5 écrans | 1 |

## L’ampleur réelle

C’est une reconstruction de la partie visible, en onze lots, avec **une seule bascule** à la fin. Environ 28 000 lignes d’écrans Web, 24 600 lignes d’écrans natifs et 811 Ko de styles sont concernées. La base de données, les calculs, les achats et les adresses publiques ne bougent pas. À peu près la moitié des parcours automatiques du Web devront être réécrits. Détail : [08](08-plan-de-reconstruction.md).

## Ce qui n’a pas été vu

Un vrai compte sur le site en ligne (l’audit porte sur `main`, servi en local ; 17 affichages du site en ligne ont confirmé que les écrans connectés sont les mêmes, avec des données simulées), un vrai téléphone Android, un vrai iPhone, l’achat d’un abonnement, les publicités, les e-mails, les notifications, les lecteurs d’écran, Safari et Firefox. Les applications concurrentes ont été étudiées par leurs documents, pas en les utilisant. Aucun sportif n’a encore testé. Liste complète : [10](10-registre-de-couverture.md).

## Ce que je demande maintenant

La charte est gardée : c’est réglé. **Une réponse suffit pour lancer le chantier : les cinq entrées.** Les six autres décisions peuvent attendre leur lot ([liste](08-plan-de-reconstruction.md#décisions-à-prendre-par-le-propriétaire)). L’[ordre de mission](09-master-prompt-implementation.md) est prêt à être transmis.
