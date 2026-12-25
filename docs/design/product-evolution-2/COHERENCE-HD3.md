# Raccorder Product Evolution II à HUMAN DESIGN III

Note de travail du 23/12/2026. Elle sert à mettre à jour le dossier « Product Evolution II » (Google Docs) quand
HUMAN DESIGN III (HD3) sera terminée. Rien n'est changé dans le dossier avant.

Comparé : le dossier complet, et `docs/human-design-iii/` (04, 08, 09, `RECONSTRUCTION.md`) au commit `b17a5bff`.
État de HD3 ce jour-là : L0 en vérification, L1 à L10 à faire. Ce qui suit compare donc des plans, pas des écrans livrés.

## Suivi des lots de HD3

| Date | Livré dans `design/hd3` | Effet sur le dossier |
|---|---|---|
| 24/12/2026 | L0 Fondations, L1 Navigation et réglages | Points 1 et 16 confirmés. Les onglets sortent du lot 1. Le site n'a pas de réglage de notifications, car il n'en envoie pas : à ajouter avec l'envoi serveur du lot 8 |
| 24/12/2026 | L2 Séance (demande de fusion 178) | À relire sur les écrans livrés : points 2, 13, 14 et 15. Les missions du direct qui donnaient des éclats ne sont plus proposées ; l'Atlas retire les éclats de toute façon |
| 24 et 25/12/2026 | L3 à L9 (demandes de fusion 179 à 186). L10 en cours (187) | Point 12 : D3 est décidé, l'aventure démarre toute seule. Point 5 : l'écran livré s'appelle bien Fil, Défis, Clubs. D6 : l'offre TITAN+ n'est pas affichée sur iPhone, à reprendre dans la partie Abonnements. Les autres points se relisent sur les écrans après L10 |

## Décisions du propriétaire, 24/12/2026

- **Prix : on ne change rien.** Référence : `docs/MONETISATION.md` (TITAN+ 4,99 €, Coach 19,99 €, Coach Ultra 39,99 €, par mois). Les prix annuels du dossier et des audits étaient des propositions : ne pas les développer.
- **Coach et Coach Ultra restent des offres de TITAN.** Ne pas suivre l'audit qui propose de les retirer.
- **La publicité Android reste ouverte.** Ce sont les textes qui doivent la décrire correctement.
- **Google Docs :** à sa demande, un onglet « À LIRE EN PREMIER » est en tête du document. Il donne l'ordre des missions, les décisions qui priment et le suivi rempli par chaque session ; le sous-onglet « Prompt commun » contient le message à coller. Pas de prix modifié. La mise à jour prévue après L10 porte seulement sur le raccord avec les écrans livrés.

## Règle de mise à jour

- Aucun ajout du dossier n'est retiré : Atlas, vraie carte, laboratoire, séance structurée, outils de coach, offres.
- HD3 décide de la forme : navigation, noms d'onglets, charte, composants, plafonds de texte.
- Product Evolution II décide de ce qui s'ajoute dedans : moteurs, données, nouveaux écrans.
- On relit les écrans réellement livrés avant d'écrire, pas seulement le plan de HD3.

## Déjà d'accord

| Sujet | Constat |
|---|---|
| Charte | Les maquettes de ce dossier utilisent les mêmes fonds, encres et couleurs d'espace que `design/jetons.json` |
| Onglets | Cinq, dans le même ordre ; Journal dans Progrès ; profil depuis le portrait |
| Nouvelle séance | Trois séances à refaire en tête, puis les sports, puis l'import |
| Résultat | Le tracé, une phrase, une seule ligne d'aventure |
| Aventure | Carte plein écran déplaçable, feuille posée en bas. L'Atlas a la même forme |
| Publicité plein écran après l'effort | Gardée sur Android, sur décision du propriétaire le 24/12/2026 (D8 chez HD3). La décision 6 du dossier ne s'applique plus |

## À raccorder dans le dossier

| N° | Sujet | Dossier | HD3 | Raccord proposé |
|---|---|---|---|---|
| 1 | Nom du premier onglet | Aujourd'hui | Accueil (D2, décidé) | Écrire Accueil partout |
| 2 | Lot 1 « Socle » | Onglets, récapitulatif, jour actif, signalement, rappels | L1 et L2 font les onglets et le récapitulatif ; HD3 ne touche à aucun calcul | Réduire le lot 1 au jour actif unique, et au signalement et aux rappels si HD3 ne les a pas couverts |
| 3 | Mot « Élan » | Nom de la ressource du jeu | Refusé par un contrôle automatique, qui vise l'ancien « Élan » du direct | Garder l'idée ; choisir un autre nom ou modifier le contrôle (décision 3 du dossier) |
| 4 | « Cordée » | Un groupe de 2 à 10, à la place de duo, cordée et guilde | « Ton équipe » dans Clubs ; duo et cordée dans Défis, « Ensemble » | Un seul groupe et un seul mot. Il prend la place de « Ton équipe » ; choisir Cordée ou Équipe |
| 5 | Entrée de Communauté | S'ouvre sur la Cordée, pas de fil infini | Segments Fil, Défis, Clubs | Garder les trois segments de HD3 ; l'ouvrage commun se pose en tête, à vérifier sur l'écran livré |
| 6 | Laboratoire | Espace à part, une analyse principale et deux complémentaires | Statistiques : trois réponses, quatre formes de graphique au plus | Le laboratoire s'ouvre depuis « Voir plus », « Comparer » et « Bilan ». Statistiques reste simple |
| 7 | Formes de graphique | Nuage de points, chaleur, pyramide, escalier, bande d'habitude | Crête, barres, ligne, programme (`js/ui/graphiques.js`) | Ajouter les formes manquantes à cette bibliothèque, pour le laboratoire seulement. La fondation « graphiques communs » existe déjà en partie |
| 8 | Gratuit ou Titan+ | Tableau 8 | Regarder est gratuit quelle que soit la période ; comparer et bilan sont Titan+ | Aligner les lignes « charge » et « force », qui réservent l'historique long à Titan+ |
| 9 | Jeu actuel | Remplacé par l'Atlas | L5 refait son écran autour des mondes et balises actuels | Laisser L5 se faire : la carte et la feuille servent ensuite à l'Atlas, qui change le contenu et le moteur |
| 10 | Carnet | Personnage, sac, chronique | Grade, balises, insignes, personnages, rencontres, camp | Le Carnet devient l'entrée de Personnage, Sac et Histoire ; grade et insignes y restent |
| 11 | Images des mondes | Remplacer les 32 images peintes par IA | Gardées, et utilisées aussi en haut de l'Accueil | Ajouter l'Accueil à la liste des endroits à remplacer, au moment du passage à l'Atlas |
| 12 | Démarrage du jeu | Élan reçu dès la première séance, même sans compte ; une séance ajoutée après coup compte si elle a 30 jours au plus | Départ automatique (D3, sans réponse) ; seules comptent les séances datées du jour du départ ou d'après | Reprendre le départ livré par L5 ; la règle des 30 jours n'arrive qu'avec l'Atlas |
| 13 | Champs de saisie | Ouverts après deux usages sur cinq séances | Ouverts s'ils ont servi la dernière fois ; valeurs en gris, jamais remplies seules | Prendre la règle de HD3 |
| 14 | Import | GPX, FIT, TCX | Feuille Séance et Réglages, « Importer un GPX ». L2 écrit que FIT et TCX ne marchent pas | Même entrée, formats ajoutés par le lot 3, et phrase à changer ce jour-là |
| 15 | Vraie carte | Résultat, détail, parcours | Tracé seul aux mêmes endroits ; L10 prévoit déjà « une carte plein écran » pour créer un parcours | La carte prend la place du tracé, sans nouvel écran. Vérifier ce que L10 livre pour ne pas le faire deux fois |
| 16 | Espace coach | Remplace les onglets en mode professionnel | Entrée dédiée, à côté des cinq onglets | Prendre l'entrée de HD3 ; y ajouter « À traiter », séries, rapports |
| 17 | Factions, Panthéon, classements | Retirés de l'interface | Discrets dans le Carnet ; classement entre amis gardé | Suivre HD3 jusqu'au passage à l'Atlas, puis décision 11 |
| 18 | Séance prévue sur l'Accueil | Commencer, alléger, déplacer | Démarrer, Déjà fait ; le déplacement est dans le Planning | Garder les deux boutons de HD3 ; « alléger » s'ajoute avec les cycles de Titan+ |
| 19 | Feuille de route | Lots 1, 2, 3 et 5 tout de suite | Une branche `design/hd3`, une seule mise en ligne Web | Partir de `design/hd3` livrée ; nouvelle colonne « S'appuie sur » (L1 à L10) |
| 20 | Maquettes | Dix planches faites avant HD3 | Écrans livrés | Vérifier onglets, mots et tailles ; refaire seulement les planches qui contredisent l'écran livré |

## Raccord fait le 25 décembre 2026

L0 à L10 sont fusionnés dans `design/hd3`. Les 20 points sont appliqués dans le Google Docs, avec ces choix :

- **Points 1, 2, 5 à 19** : la colonne « Raccord proposé » est appliquée. Pour le point 19, ce qui sert de base est écrit dans les fiches 10.3 à 10.9 (« Réutiliser »), pas dans une colonne.
- **Point 3** : « Élan » est gardé dans le dossier. Le nom reste à confirmer (T7), et N5 devra modifier `tests/ecriture.test.mjs`.
- **Point 4** : « Cordée » est gardé dans le dossier et prend la place de « Ton équipe » dans Clubs. Nom à confirmer (T7).
- **Point 5** : l'ouvrage commun tient sur une ligne en tête du Fil. La page du groupe s'ouvre depuis Clubs.
- **Point 20** : les planches 6 à 10 sont refaites avec les cinq onglets livrés. L'espace coach garde les onglets et reprend « Sportifs » et « Messages ». Les planches 1 à 5, celles du jeu, ne contredisent rien.

Rappels pour les lots N : aucun abonnement annuel, aucun changement de prix, publicité Android aux mêmes emplacements, offre TITAN+ cachée sur iPhone tant que l'achat n'y est pas ouvert.
