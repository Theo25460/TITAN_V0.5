# Le grand jeu, l'économie : une année, semaine par semaine

Fichier produit par `node tools/grand-jeu/economie/simulation.mjs --ecrire`, graine 20261228. Ne pas le modifier à la main : un essai compare. Les règles et la lecture
des résultats sont dans `docs/human-design-iii/grand-jeu/economie.md`.

« Gains » compte les séances et les petits compléments. « Travaux » : les niveaux de bâtiments finis, sur 24. « État du village » : les dix états de
`js/core/hameau.js`.

## Le bilan

| Profil | Gains par semaine | Travaux à un an, sur 24 | Village complet | Attaques | Qui abîment | Réparations, part des gains | La note la plus chère | Semaines avec une nouveauté, sur les 12 premières | Solde à un an |
|---|---|---|---|---|---|---|---|---|---|
| Une séance par semaine | 154 | 16 | pas en deux ans | 16 | 8 | 7,0 % | 120 | 12 sur 12 | 331 |
| Deux séances | 243 | 19 | semaine 76 | 34 | 14 | 7,1 % | 150 | 12 sur 12 | 1 097 |
| Trois séances | 290 | 21 | semaine 64 | 49 | 17 | 8,4 % | 196 | 12 sur 12 | 780 |
| Cinq séances | 329 | 23 | semaine 57 | 51 | 18 | 7,7 % | 177 | 12 sur 12 | 75 |
| Sept séances (témoin) | 329 | 22 | semaine 58 | 52 | 23 | 10,0 % | 177 | 12 sur 12 | 1 064 |
| Irrégulier, 0 à 4 séances | 227 | 19 | semaine 83 | 35 | 14 | 7,6 % | 152 | 11 sur 11 | 319 |
| Trois séances, arrêt de 8 semaines, sans bouton pause | 246 | 19 | semaine 72 | 43 | 14 | 9,4 % | 196 | 12 sur 12 | 1 000 |
| Le même arrêt, avec le bouton pause | 246 | 19 | semaine 72 | 43 | 15 | 9,7 % | 196 | 12 sur 12 | 960 |
| Trois séances, tout en avatar | 247 | 0 | pas en deux ans | 51 | 40 | 20,4 % | 80 | 12 sur 12 | 1 170 |
| Déjà avancé : six mois de TITAN, trois séances | 288 | 24 | semaine 34 | 43 | 15 | 7,0 % | 150 | 12 sur 12 | 177 |
| Trois séances, mauvaise défense à chaque fois (témoin) | 275 | 18 | semaine 96 | 51 | 48 | 34,6 % | 196 | 12 sur 12 | 19 |
| Une séance, mauvaise défense à chaque fois (témoin) | 150 | 15 | pas en deux ans | 16 | 15 | 14,6 % | 196 | 12 sur 12 | 389 |
| Trois séances, ne paie jamais une réparation (témoin) | 285 | 21 | semaine 64 | 43 | 16 | 0,0 % | 165 | 12 sur 12 | 1 184 |

## La caravane

À trois séances par semaine, sauf mention contraire.

| Qui marche comment | Arrivées en un an | Par semaine | Routes en couleurs en deux ans | Village complet |
|---|---|---|---|---|
| 3 séances, 4 500 pas par jour | 63 | 1,2 | 8 | semaine 64 |
| 3 séances, 2 500 pas par jour | 50 | 1,0 | 8 | semaine 65 |
| 3 séances, 12 000 pas par jour | 82 | 1,6 | 8 | semaine 66 |
| 3 séances, aucun capteur, rien de noté | 35 | 0,7 | 8 | semaine 65 |
| 1 séance, 4 500 pas par jour | 52 | 1,0 | 8 | pas en deux ans |
| 1 séance, aucun capteur, rien de noté | 11 | 0,2 | 4 | pas en deux ans |
| 1 séance, en fauteuil, 20 minutes notées par jour | 47 | 0,9 | 8 | pas en deux ans |

La même personne, sept graines, valeur du milieu :

| Ce qu'elle choisit à l'arrivée | Village complet | Réparations, part des gains | Semaines avec une nouveauté, sur 52 |
|---|---|---|---|
| pas de caravane | semaine 66 | 9,3 % | 29 |
| un peu de tout | semaine 66 | 8,7 % | 46 |
| toujours des planches | semaine 64 | 7,7 % | 43 |
| toujours un renseignement | semaine 65 | 9,8 % | 44 |

## Les malus

Trois séances par semaine, sept graines, valeur du milieu.

| Malus | Village complet | Réparations, part des gains | Semaines sous un malus, sur 52 |
|---|---|---|---|
| aucun | semaine 64 | 7,2 % | 0 |
| bâtiment à l'arrêt | semaine 64 | 7,2 % | 0 |
| brume | semaine 64 | 7,2 % | 0 |
| rancune | semaine 64 | 7,2 % | 4 |
| pacte, toujours accepté | semaine 66 | 8,7 % | 18 |
| les quatre | semaine 66 | 8,7 % | 18 |

## La semaine à un seul jour

Aujourd'hui dans les règles : 120 pièces le premier jour, 80 le deuxième. La variante : 160, puis 40.

| Joueur | Gains par semaine | Avec la variante | Village complet | Avec la variante |
|---|---|---|---|---|
| Une séance par semaine | 154 | 195 | semaine 115 | semaine 90 |
| Une séance, mauvaise défense à chaque fois (témoin) | 150 | 190 | au-delà de 130 | semaine 106 |
| Irrégulier, 0 à 4 séances | 227 | 242 | semaine 83 | semaine 79 |
| Deux séances | 243 | 243 | semaine 76 | semaine 76 |
| Trois séances | 290 | 290 | semaine 64 | semaine 64 |
| Cinq séances | 329 | 329 | semaine 57 | semaine 57 |

## Une séance par semaine

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 120 | 70 |  |  | 250 | 1 | 3 |  |  |  | village : puits, habitant : odile, habitant : joren, tour 1 |
| 2 | 1 | 120 | 110 |  |  | 260 | 2 | 4 |  |  | 2 | village : atelier, voyageur 1, remparts 1, trouvaille de aube-1, 1 |
| 3 | 1 | 120 | 130 |  |  | 250 | 3 | 4 |  |  | 1 | auberge 1, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 1 | 120 | 160 |  |  | 210 | 4 | 5 |  |  |  | village : jardin, forge 1 |
| 5 | 1 | 200 | 180 |  |  | 230 | 5 | 5 | repoussée | rancune | 2 | voyageur 2, Effacé : aube-2, ecurie 1, voyageur 3, une rumeur |
| 6 | 1 | 120 | 200 |  |  | 150 | 6 | 5 |  | rancune | 1 | habitant : tomaz, infirmerie 1 |
| 7 | 1 | 180 | 230 | 100 |  | 0 | 7 | 5 |  | rancune | 1 | renard 1, voyageur 4, route en couleurs : aube-2 |
| 8 | 1 | 140 |  |  |  | 140 | 7 | 6 | repoussée | rancune | 1 | village : ponton, habitant : perrine, habitant : gil, Effacé : aube-3, trouvaille de marees-1, 1 |
| 9 | 1 | 180 | 250 |  |  | 70 | 8 | 6 |  | pacte | 1 | marche 1, trouvaille de marees-1, 2 |
| 10 | 1 | 120 |  |  |  | 190 | 8 | 6 |  | pacte | 1 | voyageur 5, il reste |
| 11 | 1 | 180 |  |  | 120 | 250 | 8 | 6 | battu, 3 à réparer | pacte | 1 | trouvaille de marees-1, 3 |
| 12 | 1 | 120 |  |  |  | 370 | 8 | 7 |  |  | 1 | village : four, habitant : lison, habitant : anselme, page rare 1, route en couleurs : marees-1 |
| 13 | 1 | 180 |  |  |  | 550 | 8 | 7 |  |  | 1 | habitant : marthe, trouvaille de marees-2, 1 |
| 14 | 1 | 120 | 580 |  | 15 | 75 | 9 | 7 | battu, 1 à réparer |  | 1 | habitant : ilde, Effacé : geant, tour 2, trouvaille de marees-2, 2 |
| 15 | 1 | 180 |  | 100 |  | 155 | 9 | 7 |  |  | 1 | trouvaille de marees-2, 3 |
| 16 | 1 | 120 |  |  |  | 275 | 9 | 7 |  |  | 1 |  |
| 17 | 1 | 200 |  |  |  | 475 | 9 | 7 | repoussée | pacte | 1 | Effacé : aube-1 |
| 18 | 1 | 160 | 620 |  |  | 15 | 10 | 7 |  | pacte | 1 | page 1, auberge 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 19 | 1 | 180 |  |  |  | 195 | 10 | 7 |  | pacte | 1 | trouvaille de forge-1, 1 |
| 20 | 1 | 120 |  |  | 55 | 260 | 10 | 7 | battu, 2 à réparer |  | 1 |  |
| 21 | 1 | 180 |  |  |  | 440 | 10 | 7 |  |  | 1 | habitant : sacha |
| 22 | 1 | 120 |  |  |  | 560 | 10 | 7 |  |  | 1 | trouvaille de forge-1, 2 |
| 23 | 1 | 200 | 620 | 100 |  | 40 | 11 | 7 | repoussée |  |  | renard 2 |
| 24 | 1 | 120 |  |  |  | 160 | 11 | 7 |  |  | 1 | trouvaille de forge-1, 3 |
| 25 | 1 | 180 |  |  |  | 340 | 11 | 8 |  | pacte | 1 | village : maison |
| 26 | 1 | 140 |  |  | 15 | 465 | 11 | 8 | bien défendu, 1 à réparer | pacte | 1 | voyageur 7, route en couleurs : forge-1 |
| 27 | 1 | 180 |  |  |  | 645 | 11 | 8 |  | pacte | 1 | trouvaille de forge-2, 1 |
| 28 | 1 | 120 | 650 | 100 |  | 15 | 12 | 8 |  |  | 1 | trouvaille de forge-2, 2, page rare 2, remparts 2 |
| 29 | 1 | 200 |  |  |  | 215 | 12 | 8 | repoussée |  | 2 | trouvaille de forge-2, 3, voyageur 8 |
| 30 | 1 | 160 |  |  |  | 375 | 12 | 8 |  |  | 1 | page 2, voyageur 9, une rumeur |
| 31 | 1 | 180 |  |  |  | 555 | 12 | 8 |  |  | 1 | voyageur 10, il reste |
| 32 | 1 | 140 | 670 |  |  | 25 | 13 | 8 | repoussée |  | 1 | infirmerie 2, voyageur 11 |
| 33 | 1 | 180 |  |  |  | 205 | 13 | 8 |  | pacte | 1 | route en couleurs : forge-2 |
| 34 | 1 | 120 |  |  |  | 325 | 13 | 8 |  | pacte | 1 |  |
| 35 | 1 | 200 |  |  |  | 525 | 13 | 8 | repoussée | pacte | 1 | voyageur 12, une rumeur |
| 36 | 1 | 120 |  |  |  | 645 | 13 | 8 |  |  | 1 | page rare 3, voyageur 13 |
| 37 | 1 | 180 | 700 | 100 |  | 25 | 14 | 8 |  |  | 1 | ecurie 2 |
| 38 | 1 | 140 |  |  | 59 | 106 | 14 | 8 | bien défendu, 1 à réparer |  | 1 | voyageur 14 |
| 39 | 1 | 180 |  |  |  | 286 | 14 | 8 |  |  | 1 | trouvaille de aurores-1, 1 |
| 40 | 1 | 120 |  |  |  | 406 | 14 | 8 |  |  | 1 | trouvaille de aurores-1, 2 |
| 41 | 1 | 200 |  |  |  | 606 | 14 | 8 | repoussée | pacte | 1 | trouvaille de aurores-1, 3 |
| 42 | 1 | 160 | 720 |  |  | 46 | 15 | 8 |  | pacte | 1 | page 3, marche 2, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 43 | 1 | 180 |  | 100 |  | 126 | 15 | 8 |  | pacte | 1 | voyageur 16 |
| 44 | 1 | 120 |  |  | 118 | 128 | 15 | 8 | battu, 2 à réparer | rancune | 1 | voyageur 17 |
| 45 | 1 | 180 |  |  |  | 308 | 15 | 8 |  | rancune | 1 |  |
| 46 | 1 | 120 |  |  |  | 428 | 15 | 8 |  | rancune | 1 | trouvaille de aurores-2, 1 |
| 47 | 1 | 180 |  |  | 118 | 490 | 15 | 8 | battu, 2 à réparer | rancune | 1 | trouvaille de aurores-2, 2 |
| 48 | 1 | 120 |  |  |  | 610 | 15 | 8 |  |  | 1 | trouvaille de aurores-2, 3 |
| 49 | 1 | 180 | 740 |  |  | 50 | 16 | 8 |  | pacte | 1 | voyageur 18, une rumeur, forge 2 |
| 50 | 1 | 140 |  | 100 | 59 | 31 | 16 | 8 | bien défendu, 1 à réparer | pacte | 1 |  |
| 51 | 1 | 180 |  |  |  | 211 | 16 | 8 |  | pacte | 1 | voyageur 19 |
| 52 | 1 | 120 |  |  |  | 331 | 16 | 8 |  |  | 1 | voyageur 20, il reste, route en couleurs : aurores-2, page rare 4 |

## Deux séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2 | 200 | 70 |  |  | 330 | 1 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 2 | 200 | 110 |  |  | 420 | 2 | 5 |  |  | 1 | remparts 1, village : jardin, trouvaille de aube-1, 1 |
| 3 | 2 | 220 | 130 |  |  | 510 | 3 | 5 | repoussée |  | 1 | Effacé : aube-2, auberge 1, habitant : tomaz, trouvaille de aube-1, 2, route en couleurs : aube-1, l'aventurier |
| 4 | 2 | 280 | 160 |  |  | 630 | 4 | 5 | repoussée |  | 1 | forge 1, voyageur 2, Effacé : aube-3 |
| 5 | 2 | 200 | 180 |  |  | 650 | 5 | 6 |  | pacte | 1 | village : ponton, ecurie 1, habitant : perrine, habitant : gil, voyageur 3, une rumeur |
| 6 | 2 | 280 | 200 |  |  | 730 | 6 | 6 | repoussée | pacte | 1 | infirmerie 1 |
| 7 | 2 | 220 | 230 | 100 | 40 | 580 | 7 | 7 | bien défendu, 1 à réparer | pacte | 1 | village : four, habitant : lison, habitant : anselme, renard 1, habitant : ilde, voyageur 4, route en couleurs : aube-2, Effacé : geant |
| 8 | 2 | 260 | 250 |  |  | 590 | 8 | 7 |  |  | 1 | habitant : marthe, trouvaille de marees-1, 1, page rare 1, marche 1 |
| 9 | 2 | 200 | 580 | 100 | 80 | 30 | 9 | 7 | battu, 2 à réparer | rancune | 2 | trouvaille de marees-1, 2, Effacé : aube-1, tour 2, voyageur 5, il reste |
| 10 | 2 | 280 |  |  |  | 310 | 9 | 7 | repoussée | rancune | 1 | trouvaille de marees-1, 3 |
| 11 | 2 | 240 |  |  |  | 550 | 9 | 7 |  | rancune | 1 | habitant : sacha, route en couleurs : marees-1, page 1 |
| 12 | 2 | 280 | 620 |  |  | 210 | 10 | 7 | repoussée | rancune | 1 | auberge 2, trouvaille de marees-2, 1 |
| 13 | 2 | 220 |  |  | 15 | 415 | 10 | 8 | bien défendu, 1 à réparer | pacte | 1 | village : maison, trouvaille de marees-2, 2 |
| 14 | 2 | 260 | 620 |  |  | 55 | 11 | 8 |  | pacte | 1 | trouvaille de marees-2, 3, renard 2 |
| 15 | 2 | 220 |  | 100 | 40 | 135 | 11 | 8 | bien défendu, 1 à réparer | pacte | 1 |  |
| 16 | 2 | 260 |  |  | 87 | 308 | 11 | 8 | battu, 2 à réparer |  | 1 | page rare 2 |
| 17 | 2 | 240 |  |  |  | 548 | 11 | 8 |  |  | 1 | voyageur 6, une rumeur, route en couleurs : marees-2, page 2 |
| 18 | 2 | 280 | 650 | 100 |  | 78 | 12 | 8 | repoussée |  | 1 | trouvaille de forge-1, 1, remparts 2 |
| 19 | 2 | 200 |  |  | 47 | 231 | 12 | 8 | battu, 1 à réparer |  | 1 |  |
| 20 | 2 | 260 |  |  |  | 491 | 12 | 8 |  |  | 1 |  |
| 21 | 2 | 220 | 670 |  |  | 41 | 13 | 8 | repoussée | pacte | 1 | trouvaille de forge-1, 2, infirmerie 2 |
| 22 | 2 | 280 |  |  |  | 321 | 13 | 8 | repoussée | pacte | 1 | trouvaille de forge-1, 3 |
| 23 | 2 | 240 |  |  |  | 561 | 13 | 8 |  | pacte | 1 | page 3 |
| 24 | 2 | 280 | 700 | 100 |  | 41 | 14 | 8 | repoussée |  | 2 | voyageur 7, route en couleurs : forge-1, page rare 3, ecurie 2, trouvaille de forge-2, 1 |
| 25 | 2 | 200 |  |  | 59 | 182 | 14 | 8 | battu, 1 à réparer |  | 1 | trouvaille de forge-2, 2 |
| 26 | 2 | 260 |  |  |  | 442 | 14 | 8 |  |  | 1 | trouvaille de forge-2, 3 |
| 27 | 2 | 200 |  |  | 59 | 583 | 14 | 8 | battu, 1 à réparer | rancune | 1 | voyageur 8 |
| 28 | 2 | 280 | 720 | 100 |  | 43 | 15 | 9 | repoussée | rancune | 1 | village : tour, voyageur 9, une rumeur, marche 2 |
| 29 | 2 | 240 |  |  |  | 283 | 15 | 9 |  | rancune | 1 | voyageur 10, il reste, page 4 |
| 30 | 2 | 260 |  |  | 118 | 425 | 15 | 9 | battu, 2 à réparer | pacte | 1 | voyageur 11 |
| 31 | 2 | 220 |  |  | 59 | 586 | 15 | 9 | bien défendu, 1 à réparer | pacte | 1 | route en couleurs : forge-2 |
| 32 | 2 | 260 | 740 | 100 |  | 6 | 16 | 9 |  | pacte | 2 | forge 2, voyageur 12, une rumeur |
| 33 | 2 | 220 |  |  |  | 226 | 16 | 9 | repoussée |  | 1 | page rare 4, voyageur 13 |
| 34 | 2 | 280 |  |  |  | 506 | 16 | 9 | repoussée |  | 1 |  |
| 35 | 2 | 240 |  |  |  | 746 | 16 | 9 |  |  | 1 | voyageur 14, page 5 |
| 36 | 2 | 280 |  |  |  | 1 026 | 16 | 9 | repoussée |  | 1 | trouvaille de aurores-1, 1 |
| 37 | 2 | 200 | 1030 | 100 | 59 | 37 | 17 | 9, abîmé | battu, 2 à réparer |  | 1 | renard 3, trouvaille de aurores-1, 2 |
| 38 | 2 | 260 |  |  |  | 297 | 17 | 9 |  | bâtiment à l'arrêt | 1 | trouvaille de aurores-1, 3 |
| 39 | 2 | 220 |  |  |  | 517 | 17 | 9 | repoussée | bâtiment à l'arrêt | 1 | voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 40 | 2 | 280 |  |  |  | 797 | 17 | 9 | repoussée | pacte | 1 | voyageur 16 |
| 41 | 2 | 240 |  |  |  | 1 037 | 17 | 9 |  | pacte | 2 | voyageur 17, page 6 |
| 42 | 2 | 280 | 1119 | 100 |  | 98 | 18 | 9 | repoussée | pacte | 1 | auberge 3, trouvaille de aurores-2, 1 |
| 43 | 2 | 220 |  |  | 59 | 259 | 18 | 9 | bien défendu, 1 à réparer |  | 1 | page rare 5, trouvaille de aurores-2, 2 |
| 44 | 2 | 260 |  |  |  | 519 | 18 | 9 |  |  | 1 | trouvaille de aurores-2, 3 |
| 45 | 2 | 200 |  |  | 137 | 582 | 18 | 9 | battu, 2 à réparer |  | 1 | voyageur 18, une rumeur |
| 46 | 2 | 280 |  |  |  | 862 | 18 | 9 | repoussée |  | 1 |  |
| 47 | 2 | 200 |  |  |  | 1 062 | 18 | 9 |  |  | 1 | voyageur 19 |
| 48 | 2 | 280 | 1080 | 100 |  | 162 | 19 | 10 | repoussée | pacte | 1 | village : fete, infirmerie 3, voyageur 20, il reste, route en couleurs : aurores-2 |
| 49 | 2 | 220 |  |  | 45 | 337 | 19 | 10 | bien défendu, 1 à réparer | pacte | 1 |  |
| 50 | 2 | 260 |  |  |  | 597 | 19 | 10 |  | pacte | 2 | trouvaille de aube-1, 3 |
| 51 | 2 | 220 |  |  |  | 817 | 19 | 10 | repoussée |  | 1 | page rare 6 |
| 52 | 2 | 280 |  |  |  | 1 097 | 19 | 10 | repoussée |  | 1 |  |

## Trois séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée |  | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée |  | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée |  | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  | 50 | 840 | 5 | 7 | bien défendu, 1 à réparer | pacte | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 960 | 6 | 7 | repoussée | pacte | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 890 | 7 | 7 | repoussée | pacte | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 960 | 8 | 7 | repoussée |  | 1 | page rare 1, marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 40 | 540 | 9 | 8 | bien défendu, 1 à réparer |  | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 240 | 10 | 8 | repoussée |  | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 500 | 10 | 8 | repoussée |  | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 620 | 100 |  | 100 | 11 | 8 | repoussée |  | 1 | renard 2, trouvaille de marees-2, 2 |
| 13 | 3 | 280 |  |  | 159 | 221 | 11 | 8 | battu, 3 à réparer | pacte | 1 | trouvaille de marees-2, 3, page 2 |
| 14 | 3 | 320 |  |  | 15 | 526 | 11 | 8 | bien défendu, 1 à réparer | pacte | 2 |  |
| 15 | 3 | 260 | 650 |  | 40 | 96 | 12 | 8 | bien défendu, 1 à réparer | pacte | 1 | remparts 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 320 |  | 100 |  | 316 | 12 | 8 | repoussée |  | 1 | page rare 2, trouvaille de forge-1, 1 |
| 17 | 3 | 280 |  |  | 72 | 524 | 12 | 8 | battu, 1 à réparer |  | 1 | page 3 |
| 18 | 3 | 320 | 670 |  |  | 174 | 13 | 8 | repoussée |  | 1 | infirmerie 2 |
| 19 | 3 | 260 |  |  |  | 434 | 13 | 9 | repoussée |  | 1 | village : tour, trouvaille de forge-1, 2 |
| 20 | 3 | 320 | 700 |  |  | 54 | 14 | 9 | repoussée |  | 1 | trouvaille de forge-1, 3, ecurie 2 |
| 21 | 3 | 300 |  | 100 | 34 | 220 | 14 | 9 | bien défendu, 1 à réparer | pacte | 2 | page 4, voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 320 |  |  |  | 540 | 14 | 9 | repoussée | pacte | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 260 | 720 |  |  | 80 | 15 | 9 | repoussée | pacte | 1 | marche 2, trouvaille de forge-2, 2 |
| 24 | 3 | 300 |  | 100 | 92 | 188 | 15 | 9 | battu, 2 à réparer |  | 1 | page rare 3, trouvaille de forge-2, 3 |
| 25 | 3 | 280 |  |  | 118 | 350 | 15 | 9 | battu, 2 à réparer |  | 1 | voyageur 8, page 5 |
| 26 | 3 | 320 |  |  |  | 670 | 15 | 9 | repoussée |  | 2 | voyageur 9, une rumeur, voyageur 10, il reste |
| 27 | 3 | 260 | 740 | 100 |  | 90 | 16 | 9 | repoussée |  | 1 | forge 2, voyageur 11 |
| 28 | 3 | 320 |  |  |  | 410 | 16 | 9 | repoussée |  | 1 | route en couleurs : forge-2 |
| 29 | 3 | 300 |  |  | 59 | 651 | 16 | 9 | bien défendu, 1 à réparer | pacte | 1 | page 6 |
| 30 | 3 | 320 |  |  |  | 971 | 16 | 9 | repoussée | pacte | 2 | voyageur 12, une rumeur, voyageur 13 |
| 31 | 3 | 240 | 1030 |  | 177 | 4 | 17 | 9 | battu, 3 à réparer | pacte | 1 | renard 3 |
| 32 | 3 | 320 |  | 100 |  | 224 | 17 | 10 | repoussée |  | 1 | page rare 4, village : fete, voyageur 14 |
| 33 | 3 | 260 |  |  | 59 | 425 | 17 | 10 | bien défendu, 1 à réparer |  | 1 | trouvaille de aurores-1, 1 |
| 34 | 3 | 320 |  |  |  | 745 | 17 | 10 | repoussée |  | 1 | trouvaille de aurores-1, 2 |
| 35 | 3 | 260 |  |  |  | 1 005 | 17 | 10 | repoussée |  | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 320 | 1060 | 100 |  | 165 | 18 | 10 | repoussée |  | 1 | auberge 3, voyageur 16 |
| 37 | 3 | 260 |  |  | 59 | 366 | 18 | 10 | bien défendu, 1 à réparer | pacte | 1 | voyageur 17 |
| 38 | 3 | 320 |  |  |  | 686 | 18 | 10 | repoussée | pacte | 1 |  |
| 39 | 3 | 240 |  |  | 196 | 730 | 18 | 10 | battu, 3 à réparer | pacte | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 320 |  |  |  | 1 050 | 18 | 10 | repoussée |  | 2 | trouvaille de aurores-2, 2, page rare 5, trouvaille de aurores-2, 3 |
| 41 | 3 | 260 | 1080 | 100 | 45 | 85 | 19 | 10 | bien défendu, 1 à réparer |  | 1 | infirmerie 3, voyageur 18, une rumeur |
| 42 | 3 | 320 |  |  |  | 405 | 19 | 10 | repoussée |  | 1 |  |
| 43 | 3 | 260 |  |  |  | 665 | 19 | 10 | repoussée |  | 1 | voyageur 19 |
| 44 | 3 | 320 |  |  |  | 985 | 19 | 10 | repoussée |  | 2 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 45 | 3 | 240 | 1100 | 100 |  | 25 | 20 | 10 |  | pacte | 1 | tour 3 |
| 46 | 3 | 320 |  | 100 | 20 | 225 | 20 | 10 | bien défendu, 1 à réparer | pacte | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 260 |  |  |  | 485 | 20 | 10 | repoussée | pacte | 2 |  |
| 48 | 3 | 320 |  |  |  | 805 | 20 | 10 | repoussée |  | 1 | page rare 6 |
| 49 | 3 | 240 |  |  |  | 1 045 | 20 | 10 |  |  | 1 | trouvaille de aube-2, 1 |
| 50 | 3 | 320 | 1130 |  |  | 235 | 21 | 10 | repoussée |  | 1 | marche 3 |
| 51 | 3 | 260 |  |  | 35 | 460 | 21 | 10 | bien défendu, 1 à réparer |  | 1 |  |
| 52 | 3 | 320 |  |  |  | 780 | 21 | 10 | repoussée |  | 2 |  |

## Cinq séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 280 | 70 |  |  | 410 | 1 | 5 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, village : jardin, voyageur 1 |
| 2 | 5 | 280 | 110 |  | 90 | 490 | 2 | 5 | battu, 2 à réparer |  | 1 | habitant : tomaz, Effacé : aube-2, remparts 1, trouvaille de aube-1, 1 |
| 3 | 5 | 360 | 130 |  |  | 720 | 3 | 6 | repoussée |  | 2 | trouvaille de aube-1, 2, route en couleurs : aube-1, Effacé : aube-3, auberge 1, village : ponton, l'aventurier, voyageur 2 |
| 4 | 5 | 300 | 160 |  |  | 860 | 4 | 7 | repoussée |  | 1 | habitant : perrine, habitant : gil, forge 1, village : four, habitant : lison, voyageur 3, une rumeur |
| 5 | 5 | 340 | 180 |  | 50 | 970 | 5 | 7 | battu, 1 à réparer | pacte | 2 | habitant : ilde, habitant : anselme, Effacé : geant, ecurie 1, voyageur 4, route en couleurs : aube-2 |
| 6 | 5 | 300 | 200 |  |  | 1 070 | 6 | 8 | repoussée | pacte | 1 | habitant : sacha, Effacé : aube-1, infirmerie 1, habitant : marthe, village : maison, trouvaille de marees-1, 1 |
| 7 | 5 | 400 | 230 | 100 |  | 1 140 | 7 | 8 | repoussée | pacte | 1 | renard 1, trouvaille de marees-1, 2, page 1 |
| 8 | 5 | 300 | 250 |  |  | 1 190 | 8 | 8 | repoussée |  | 2 | voyageur 5, il reste, page rare 1, marche 1, trouvaille de marees-1, 3 |
| 9 | 5 | 360 | 580 | 100 | 40 | 830 | 9 | 8 | bien défendu, 1 à réparer |  | 1 | tour 2, route en couleurs : marees-1 |
| 10 | 5 | 340 | 620 |  |  | 550 | 10 | 8 | repoussée |  | 2 | page 2, auberge 2, trouvaille de marees-2, 1, trouvaille de marees-2, 2 |
| 11 | 5 | 340 | 620 | 100 | 55 | 115 | 11 | 9 | battu, 2 à réparer |  | 1 | renard 2, trouvaille de marees-2, 3, village : tour |
| 12 | 5 | 340 |  |  |  | 455 | 11 | 9 | repoussée |  | 1 | page 3 |
| 13 | 5 | 340 | 650 |  | 87 | 58 | 12 | 9 | battu, 2 à réparer | pacte | 2 | voyageur 6, une rumeur, route en couleurs : marees-2, remparts 2 |
| 14 | 5 | 340 |  | 100 |  | 298 | 12 | 9 | repoussée | pacte | 1 | trouvaille de forge-1, 1, page 4 |
| 15 | 5 | 360 |  |  |  | 658 | 12 | 9 | repoussée | pacte | 2 |  |
| 16 | 5 | 300 | 670 |  |  | 288 | 13 | 9 | repoussée |  | 1 | page rare 2, infirmerie 2, trouvaille de forge-1, 2 |
| 17 | 5 | 380 |  |  | 34 | 634 | 13 | 9 | battu, 1 à réparer |  | 2 | trouvaille de forge-1, 3, page 5 |
| 18 | 5 | 280 | 700 | 100 | 59 | 55 | 14 | 9 | battu, 1 à réparer | rancune | 1 | ecurie 2, voyageur 7, route en couleurs : forge-1 |
| 19 | 5 | 400 |  |  |  | 455 | 14 | 10 | repoussée | rancune | 2 | trouvaille de forge-2, 1, page 6, village : fete, trouvaille de forge-2, 2 |
| 20 | 5 | 280 |  |  | 118 | 617 | 14 | 10 | battu, 2 à réparer |  | 1 | trouvaille de forge-2, 3 |
| 21 | 5 | 360 | 720 | 100 | 59 | 98 | 15 | 10 | bien défendu, 1 à réparer | pacte | 1 | marche 2, voyageur 8 |
| 22 | 5 | 300 |  |  |  | 398 | 15 | 10 | repoussée | pacte | 2 | voyageur 9, une rumeur, voyageur 10, il reste |
| 23 | 5 | 360 | 740 |  |  | 18 | 16 | 10 | repoussée | pacte | 1 | voyageur 11, forge 2 |
| 24 | 5 | 300 |  | 100 |  | 218 | 16 | 10 | repoussée |  | 1 | page rare 3, route en couleurs : forge-2 |
| 25 | 5 | 340 |  |  | 118 | 440 | 16 | 10 | battu, 2 à réparer |  | 2 | voyageur 12, une rumeur |
| 26 | 5 | 300 |  |  |  | 740 | 16 | 10 | repoussée |  | 1 | voyageur 13 |
| 27 | 5 | 360 | 1030 |  |  | 70 | 17 | 10 | repoussée |  | 2 | renard 3, voyageur 14 |
| 28 | 5 | 300 |  | 100 |  | 270 | 17 | 10 | repoussée |  | 1 | trouvaille de aurores-1, 1 |
| 29 | 5 | 360 |  |  | 59 | 571 | 17 | 10 | bien défendu, 1 à réparer | pacte | 1 | trouvaille de aurores-1, 2 |
| 30 | 5 | 280 |  |  | 177 | 674 | 17 | 10 | battu, 3 à réparer | pacte | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 31 | 5 | 360 |  |  |  | 1 034 | 17 | 10 | repoussée | pacte | 1 | voyageur 16 |
| 32 | 5 | 300 | 1060 | 100 |  | 174 | 18 | 10 | repoussée |  | 2 | voyageur 17, page rare 4, auberge 3 |
| 33 | 5 | 360 |  |  | 59 | 475 | 18 | 10 | bien défendu, 1 à réparer |  | 1 | trouvaille de aurores-2, 1 |
| 34 | 5 | 300 |  |  |  | 775 | 18 | 10 | repoussée |  | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 35 | 5 | 360 | 1080 |  |  | 55 | 19 | 10 | repoussée |  | 1 | voyageur 18, une rumeur, infirmerie 3 |
| 36 | 5 | 300 |  | 100 |  | 255 | 19 | 10 | repoussée |  | 1 |  |
| 37 | 5 | 360 |  |  | 45 | 570 | 19 | 10 | bien défendu, 1 à réparer | pacte | 2 | voyageur 19, voyageur 20, il reste, route en couleurs : aurores-2 |
| 38 | 5 | 280 |  |  | 150 | 700 | 19 | 10 | battu, 3 à réparer | pacte | 1 |  |
| 39 | 5 | 360 |  |  |  | 1 060 | 19 | 10 | repoussée | pacte | 2 | trouvaille de aube-1, 3 |
| 40 | 5 | 300 | 1100 | 200 |  | 60 | 20 | 10 | repoussée |  | 1 | page rare 5, tour 3 |
| 41 | 5 | 360 |  |  | 20 | 400 | 20 | 10 | bien défendu, 1 à réparer |  | 1 |  |
| 42 | 5 | 300 |  |  |  | 700 | 20 | 10 | repoussée |  | 2 | trouvaille de aube-2, 1, trouvaille de aube-2, 2 |
| 43 | 5 | 360 |  |  |  | 1 060 | 20 | 10 | repoussée |  | 1 |  |
| 44 | 5 | 300 | 1130 |  |  | 230 | 21 | 10 | repoussée |  | 2 | marche 3 |
| 45 | 5 | 360 |  |  | 60 | 530 | 21 | 10 | bien défendu, 1 à réparer | pacte | 1 |  |
| 46 | 5 | 300 |  |  |  | 830 | 21 | 10 | repoussée | pacte | 1 |  |
| 47 | 5 | 360 | 1150 |  |  | 40 | 22 | 10 | repoussée | pacte | 2 | ecurie 3 |
| 48 | 5 | 300 |  | 140 |  | 200 | 22 | 10 | repoussée |  | 1 | page rare 6 |
| 49 | 5 | 360 |  |  | 35 | 525 | 22 | 10 | bien défendu, 1 à réparer |  | 2 |  |
| 50 | 5 | 300 |  |  |  | 825 | 22 | 10 | repoussée |  | 1 |  |
| 51 | 5 | 360 |  |  |  | 1 185 | 22 | 10 | repoussée |  | 1 |  |
| 52 | 5 | 300 | 1270 | 140 |  | 75 | 23 | 10 | repoussée |  | 2 | remparts 3 |

## Sept séances (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 7 | 280 | 70 |  | 90 | 320 | 1 | 5 | battu, 2 à réparer |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, village : jardin, voyageur 1, Effacé : aube-2 |
| 2 | 7 | 300 | 110 |  |  | 510 | 2 | 6 | repoussée |  | 2 | habitant : tomaz, remparts 1, trouvaille de aube-1, 1, village : ponton, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 3 | 7 | 360 | 130 |  |  | 740 | 3 | 6 | repoussée |  | 1 | auberge 1, l'aventurier, habitant : perrine, voyageur 2 |
| 4 | 7 | 300 | 160 |  | 50 | 830 | 4 | 7 | bien défendu, 1 à réparer |  | 2 | village : four, habitant : gil, habitant : lison, voyageur 3, une rumeur, forge 1, habitant : ilde, Effacé : geant |
| 5 | 7 | 340 | 180 |  | 150 | 840 | 5 | 8 | battu, 3 à réparer | pacte | 2 | habitant : anselme, ecurie 1, habitant : sacha, voyageur 4, route en couleurs : aube-2, village : maison, Effacé : aube-1, trouvaille de marees-1, 1 |
| 6 | 7 | 300 | 200 |  |  | 940 | 6 | 8 | repoussée | pacte | 1 | habitant : marthe, infirmerie 1, trouvaille de marees-1, 2 |
| 7 | 7 | 400 | 230 | 100 |  | 1 010 | 7 | 8 | repoussée | pacte | 2 | renard 1, voyageur 5, il reste, page 1, trouvaille de marees-1, 3 |
| 8 | 7 | 300 | 250 |  | 15 | 1 045 | 8 | 9 | bien défendu, 1 à réparer |  | 1 | page rare 1, marche 1, route en couleurs : marees-1, village : tour |
| 9 | 7 | 360 | 580 | 100 |  | 725 | 9 | 9 | repoussée |  | 2 | trouvaille de marees-2, 1, tour 2, trouvaille de marees-2, 2 |
| 10 | 7 | 320 | 620 |  | 80 | 345 | 10 | 9 | battu, 2 à réparer |  | 2 | page 2, auberge 2, trouvaille de marees-2, 3 |
| 11 | 7 | 360 | 620 |  |  | 85 | 11 | 9 | repoussée |  | 1 | renard 2 |
| 12 | 7 | 320 |  | 100 | 87 | 218 | 11 | 9 | battu, 2 à réparer |  | 2 | voyageur 6, une rumeur, route en couleurs : marees-2, page 3, trouvaille de forge-1, 1 |
| 13 | 7 | 360 |  |  | 15 | 563 | 11 | 9 | bien défendu, 1 à réparer | pacte | 1 |  |
| 14 | 7 | 340 | 650 | 100 |  | 153 | 12 | 10 | repoussée | pacte | 2 | remparts 2, village : fete, page 4, trouvaille de forge-1, 2 |
| 15 | 7 | 360 |  |  |  | 513 | 12 | 10 | repoussée | pacte | 2 | trouvaille de forge-1, 3 |
| 16 | 7 | 300 | 670 |  | 59 | 84 | 13 | 10 | bien défendu, 1 à réparer |  | 1 | page rare 2, infirmerie 2, voyageur 7, route en couleurs : forge-1 |
| 17 | 7 | 400 |  |  |  | 484 | 13 | 10 | repoussée |  | 2 | trouvaille de forge-2, 1, page 5, trouvaille de forge-2, 2 |
| 18 | 7 | 280 | 700 |  | 59 | 5 | 14 | 10 | battu, 1 à réparer |  | 1 | ecurie 2, trouvaille de forge-2, 3 |
| 19 | 7 | 400 |  | 100 |  | 305 | 14 | 10 | repoussée |  | 2 | voyageur 8, page 6, voyageur 9, une rumeur |
| 20 | 7 | 280 |  |  | 59 | 526 | 14 | 10 | battu, 1 à réparer |  | 2 | voyageur 10, il reste, voyageur 11 |
| 21 | 7 | 360 | 720 | 100 |  | 66 | 15 | 10 | repoussée | pacte | 1 | marche 2, route en couleurs : forge-2 |
| 22 | 7 | 300 |  |  |  | 366 | 15 | 10 | repoussée | pacte | 2 | voyageur 12, une rumeur |
| 23 | 7 | 360 |  |  |  | 726 | 15 | 10 | repoussée | pacte | 1 | voyageur 13 |
| 24 | 7 | 300 | 740 | 100 | 59 | 127 | 16 | 10 | bien défendu, 1 à réparer |  | 2 | page rare 3, forge 2, voyageur 14 |
| 25 | 7 | 340 |  |  | 118 | 349 | 16 | 10 | battu, 2 à réparer |  | 2 | trouvaille de aurores-1, 1, trouvaille de aurores-1, 2 |
| 26 | 7 | 300 |  |  |  | 649 | 16 | 10 | repoussée |  | 1 | trouvaille de aurores-1, 3 |
| 27 | 7 | 360 |  |  |  | 1 009 | 16 | 10 | repoussée |  | 2 | voyageur 15, il reste, une rumeur, route en couleurs : aurores-1, voyageur 16 |
| 28 | 7 | 300 | 1030 | 100 | 59 | 120 | 17 | 10 | bien défendu, 1 à réparer |  | 1 | renard 3, voyageur 17 |
| 29 | 7 | 360 |  |  |  | 480 | 17 | 10 | repoussée | pacte | 2 | trouvaille de aurores-2, 1 |
| 30 | 7 | 280 |  |  | 177 | 583 | 17 | 10 | battu, 3 à réparer | pacte | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 31 | 7 | 360 |  |  |  | 943 | 17 | 10 | repoussée | pacte | 1 | voyageur 18, une rumeur |
| 32 | 7 | 300 | 1060 | 100 | 59 | 24 | 18 | 10 | bien défendu, 1 à réparer |  | 2 | page rare 4, auberge 3, voyageur 19 |
| 33 | 7 | 360 |  |  |  | 384 | 18 | 10 | repoussée |  | 1 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 34 | 7 | 300 |  |  |  | 684 | 18 | 10 | repoussée |  | 2 |  |
| 35 | 7 | 360 |  |  |  | 1 044 | 18 | 10 | repoussée |  | 2 | trouvaille de aube-1, 3 |
| 36 | 7 | 280 | 1080 | 100 | 65 | 79 | 19 | 10 | battu, 2 à réparer |  | 1 | infirmerie 3 |
| 37 | 7 | 360 |  |  |  | 439 | 19 | 10 | repoussée | pacte | 2 | trouvaille de aube-2, 1, trouvaille de aube-2, 2 |
| 38 | 7 | 300 |  |  |  | 739 | 19 | 10 | repoussée | pacte | 1 |  |
| 39 | 7 | 340 |  |  | 150 | 929 | 19 | 10 | battu, 3 à réparer | pacte | 2 |  |
| 40 | 7 | 300 | 1100 | 100 | 20 | 9 | 20 | 10 | bien défendu, 1 à réparer |  | 2 | page rare 5, tour 3 |
| 41 | 7 | 340 |  | 100 | 105 | 144 | 20 | 10 | battu, 2 à réparer |  | 1 |  |
| 42 | 7 | 300 |  |  |  | 444 | 20 | 10 | repoussée |  | 2 |  |
| 43 | 7 | 360 |  |  |  | 804 | 20 | 10 | repoussée |  | 1 |  |
| 44 | 7 | 300 |  |  | 20 | 1 084 | 20 | 10 | bien défendu, 1 à réparer |  | 2 |  |
| 45 | 7 | 340 | 1130 |  | 150 | 144 | 21 | 10 | battu, 3 à réparer | pacte | 2 | marche 3 |
| 46 | 7 | 300 |  |  |  | 444 | 21 | 10 | repoussée | pacte | 1 |  |
| 47 | 7 | 360 |  |  |  | 804 | 21 | 10 | repoussée | pacte | 2 |  |
| 48 | 7 | 300 |  |  | 35 | 1 069 | 21 | 10 | bien défendu, 1 à réparer |  | 1 | page rare 6 |
| 49 | 7 | 360 | 1150 | 140 |  | 139 | 22 | 10 | repoussée |  | 2 | ecurie 3 |
| 50 | 7 | 300 |  |  |  | 439 | 22 | 10 | repoussée |  | 2 |  |
| 51 | 7 | 360 |  |  |  | 799 | 22 | 10 | repoussée |  | 1 |  |
| 52 | 7 | 300 |  |  | 35 | 1 064 | 22 | 10 | bien défendu, 1 à réparer |  | 2 |  |

## Irrégulier, 0 à 4 séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2 | 200 | 70 |  |  | 330 | 1 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 480 | 2 | 5 | repoussée |  | 1 | remparts 1, village : jardin, trouvaille de aube-1, 1, Effacé : aube-2 |
| 3 | 4 | 340 | 130 |  |  | 690 | 3 | 5 | repoussée |  | 1 | habitant : tomaz, auberge 1, l'aventurier, trouvaille de aube-1, 2, route en couleurs : aube-1, Effacé : aube-3 |
| 4 | 1 | 120 | 160 |  |  | 650 | 4 | 5 |  |  | 1 | forge 1, voyageur 2 |
| 5 | 0 | 0 |  |  |  | 650 | 4 | 5 |  |  | 1 | voyageur 3, une rumeur |
| 6 | 2 | 220 | 180 |  |  | 690 | 5 | 6 | repoussée | pacte | 1 | village : ponton, habitant : perrine, habitant : gil, ecurie 1 |
| 7 | 3 | 320 | 200 |  | 40 | 770 | 6 | 7 | bien défendu, 1 à réparer | pacte | 1 | infirmerie 1, village : four, habitant : lison, habitant : anselme, voyageur 4, route en couleurs : aube-2, Effacé : geant |
| 8 | 3 | 300 | 230 | 100 | 120 | 620 | 7 | 7 | battu, 3 à réparer | pacte | 2 | trouvaille de marees-1, 1, renard 1, habitant : ilde, Effacé : aube-1, trouvaille de marees-1, 2 |
| 9 | 1 | 120 | 250 |  |  | 490 | 8 | 7 |  |  | 1 | habitant : marthe, page rare 1, marche 1, voyageur 5, il reste |
| 10 | 1 | 120 | 580 |  |  | 30 | 9 | 7 |  |  | 1 | tour 2, trouvaille de marees-1, 3 |
| 11 | 1 | 140 |  | 100 |  | 70 | 9 | 7 | repoussée |  | 1 | route en couleurs : marees-1 |
| 12 | 2 | 260 |  |  |  | 330 | 9 | 7 |  |  | 1 | habitant : sacha, trouvaille de marees-2, 1 |
| 13 | 2 | 320 | 620 |  |  | 30 | 10 | 8 | repoussée |  | 1 | page 1, village : maison, trouvaille de marees-2, 2, auberge 2 |
| 14 | 3 | 260 |  |  | 15 | 275 | 10 | 8 | bien défendu, 1 à réparer | pacte | 1 | trouvaille de marees-2, 3 |
| 15 | 3 | 300 |  |  | 127 | 448 | 10 | 8 | battu, 3 à réparer | pacte | 1 |  |
| 16 | 4 | 280 | 620 |  | 40 | 68 | 11 | 8 | bien défendu, 1 à réparer | pacte | 1 | renard 2 |
| 17 | 1 | 180 |  | 100 |  | 148 | 11 | 8 | repoussée |  | 1 | voyageur 6, une rumeur, route en couleurs : marees-2, page rare 2, page 2 |
| 18 | 0 | 0 |  |  |  | 148 | 11 | 8 |  |  | 1 | trouvaille de forge-1, 1 |
| 19 | 1 | 180 |  |  |  | 328 | 11 | 8 |  |  | 1 |  |
| 20 | 3 | 320 |  |  | 47 | 601 | 11 | 8 | bien défendu, 1 à réparer |  | 1 |  |
| 21 | 3 | 240 | 650 | 100 | 40 | 51 | 12 | 8 | battu, 1 à réparer |  | 2 | trouvaille de forge-1, 2, remparts 2, trouvaille de forge-1, 3 |
| 22 | 1 | 120 |  |  |  | 171 | 12 | 8 |  | pacte | 1 |  |
| 23 | 3 | 380 |  |  |  | 551 | 12 | 8 | repoussée | pacte | 1 | voyageur 7, route en couleurs : forge-1 |
| 24 | 3 | 300 | 670 |  |  | 181 | 13 | 8 | repoussée | pacte | 1 | page 3, infirmerie 2, trouvaille de forge-2, 1 |
| 25 | 1 | 120 |  |  | 59 | 242 | 13 | 8 | battu, 1 à réparer |  | 1 | page rare 3, trouvaille de forge-2, 2 |
| 26 | 1 | 120 |  |  |  | 362 | 13 | 8 |  |  | 1 | trouvaille de forge-2, 3 |
| 27 | 1 | 120 |  |  |  | 482 | 13 | 8 |  |  | 1 | voyageur 8 |
| 28 | 0 | 0 |  |  |  | 482 | 13 | 8 |  |  | 1 | voyageur 9, une rumeur |
| 29 | 0 | 0 |  |  |  | 482 | 13 | 8 |  |  | 1 | voyageur 10, il reste |
| 30 | 2 | 320 | 700 |  | 59 | 43 | 14 | 9 | battu, 1 à réparer | rancune | 1 | village : tour, voyageur 11, ecurie 2 |
| 31 | 4 | 260 |  | 100 | 59 | 144 | 14 | 9 | battu, 1 à réparer | rancune | 1 | route en couleurs : forge-2 |
| 32 | 4 | 380 |  |  |  | 524 | 14 | 9 | repoussée | pacte | 2 | page 4, voyageur 12, une rumeur |
| 33 | 4 | 260 |  |  | 118 | 666 | 14 | 9 | battu, 2 à réparer | pacte | 1 | voyageur 13 |
| 34 | 2 | 220 | 720 | 100 |  | 66 | 15 | 9 | repoussée | pacte | 1 | marche 2 |
| 35 | 3 | 360 |  |  |  | 426 | 15 | 9 | repoussée |  | 1 | voyageur 14, page rare 4, page 5 |
| 36 | 3 | 260 |  |  |  | 686 | 15 | 9 | repoussée |  | 2 | trouvaille de aurores-1, 1, trouvaille de aurores-1, 2 |
| 37 | 2 | 200 | 740 | 100 |  | 46 | 16 | 9 |  |  | 1 | forge 2, trouvaille de aurores-1, 3 |
| 38 | 1 | 200 |  |  | 59 | 187 | 16 | 9 | bien défendu, 1 à réparer |  | 1 | voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 39 | 1 | 120 |  |  |  | 307 | 16 | 9 |  |  | 1 | voyageur 16 |
| 40 | 3 | 320 |  |  |  | 627 | 16 | 9 | repoussée | pacte | 1 | voyageur 17 |
| 41 | 1 | 120 |  |  |  | 747 | 16 | 9 |  | pacte | 1 |  |
| 42 | 2 | 320 | 1030 |  |  | 37 | 17 | 9 | repoussée | pacte | 1 | page 6, trouvaille de aurores-2, 1, renard 3 |
| 43 | 2 | 280 |  | 100 |  | 217 | 17 | 9 | repoussée |  | 1 | trouvaille de aurores-2, 2, page rare 5 |
| 44 | 4 | 280 |  |  | 59 | 438 | 17 | 9 | bien défendu, 1 à réparer |  | 1 | trouvaille de aurores-2, 3 |
| 45 | 3 | 320 |  |  |  | 758 | 17 | 9 | repoussée |  | 2 | voyageur 18, une rumeur |
| 46 | 4 | 280 |  |  |  | 1 038 | 17 | 10 | repoussée |  | 1 | village : fete, voyageur 19 |
| 47 | 2 | 200 | 1060 | 100 |  | 78 | 18 | 10 |  |  | 1 | auberge 3, voyageur 20, il reste, route en couleurs : aurores-2 |
| 48 | 4 | 340 |  |  |  | 418 | 18 | 10 | repoussée | pacte | 2 |  |
| 49 | 3 | 320 |  |  | 59 | 679 | 18 | 10 | bien défendu, 1 à réparer | pacte | 1 | trouvaille de aube-1, 3 |
| 50 | 4 | 280 |  |  |  | 959 | 18 | 10 | repoussée | pacte | 1 |  |
| 51 | 2 | 220 | 1080 |  |  | 99 | 19 | 10 | repoussée |  | 1 | infirmerie 3, page rare 6 |
| 52 | 3 | 320 |  | 100 |  | 319 | 19 | 10 | repoussée |  | 2 | trouvaille de aube-2, 1, trouvaille de aube-2, 2 |

## Trois séances, arrêt de 8 semaines, sans bouton pause

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée |  | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée |  | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée |  | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  | 50 | 840 | 5 | 7 | bien défendu, 1 à réparer | pacte | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 960 | 6 | 7 | repoussée | pacte | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 890 | 7 | 7 | repoussée | pacte | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 960 | 8 | 7 | repoussée |  | 1 | page rare 1, marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 40 | 540 | 9 | 8 | bien défendu, 1 à réparer |  | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 240 | 10 | 8 | repoussée |  | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 500 | 10 | 8 | repoussée |  | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 620 | 100 |  | 100 | 11 | 8 | repoussée |  | 1 | renard 2, trouvaille de marees-2, 2 |
| 13 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | trouvaille de marees-2, 3 |
| 14 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 |  |
| 15 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 |  |
| 16 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | route en couleurs : marees-2 |
| 17 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | trouvaille de forge-1, 1 |
| 18 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  |  |  |
| 19 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | voyageur 6, une rumeur |
| 20 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 |  |
| 21 | 3 | 280 |  |  | 159 | 221 | 11 | 8 | battu, 3 à réparer | pacte | 1 | page 2 |
| 22 | 3 | 320 |  |  | 40 | 501 | 11 | 8 | bien défendu, 1 à réparer | pacte | 2 | trouvaille de forge-1, 2, trouvaille de forge-1, 3 |
| 23 | 3 | 320 | 650 | 100 |  | 71 | 12 | 8 | repoussée | pacte | 1 | remparts 2, voyageur 7, route en couleurs : forge-1 |
| 24 | 3 | 260 |  |  |  | 331 | 12 | 8 | repoussée |  | 1 | page rare 2, trouvaille de forge-2, 1 |
| 25 | 3 | 340 |  |  | 72 | 599 | 12 | 8 | battu, 1 à réparer |  | 1 | page 3, trouvaille de forge-2, 2 |
| 26 | 3 | 260 | 670 |  |  | 189 | 13 | 8 | repoussée |  | 1 | infirmerie 2, trouvaille de forge-2, 3 |
| 27 | 3 | 320 |  |  |  | 509 | 13 | 9 | repoussée |  | 1 | village : tour, voyageur 8 |
| 28 | 3 | 260 | 700 |  |  | 69 | 14 | 9 | repoussée |  | 2 | voyageur 9, une rumeur, ecurie 2, voyageur 10, il reste |
| 29 | 3 | 360 |  | 100 | 59 | 270 | 14 | 9 | bien défendu, 1 à réparer | pacte | 1 | page 4, voyageur 11 |
| 30 | 3 | 260 |  |  |  | 530 | 14 | 9 | repoussée | pacte | 1 | route en couleurs : forge-2 |
| 31 | 3 | 320 | 720 | 100 |  | 30 | 15 | 9 | repoussée | pacte | 1 | marche 2 |
| 32 | 3 | 240 |  |  | 92 | 178 | 15 | 9 | battu, 2 à réparer |  | 2 | voyageur 12, une rumeur, page rare 3, voyageur 13 |
| 33 | 3 | 340 |  |  | 118 | 400 | 15 | 9 | battu, 2 à réparer |  | 1 | page 5 |
| 34 | 3 | 260 |  |  |  | 660 | 15 | 9 | repoussée |  | 1 | voyageur 14 |
| 35 | 3 | 320 | 740 | 100 |  | 140 | 16 | 9 | repoussée |  | 1 | forge 2, trouvaille de aurores-1, 1 |
| 36 | 3 | 260 |  |  |  | 400 | 16 | 9 | repoussée |  | 1 | trouvaille de aurores-1, 2 |
| 37 | 3 | 360 |  |  | 59 | 701 | 16 | 9 | bien défendu, 1 à réparer | pacte | 2 | trouvaille de aurores-1, 3, page 6, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 38 | 3 | 240 |  |  | 177 | 764 | 16 | 9 | battu, 3 à réparer | pacte | 1 | voyageur 16 |
| 39 | 3 | 320 | 1030 |  |  | 54 | 17 | 9 | repoussée | pacte | 1 | voyageur 17, renard 3 |
| 40 | 3 | 260 |  | 100 |  | 214 | 17 | 10 | repoussée |  | 1 | page rare 4, village : fete |
| 41 | 3 | 320 |  |  | 59 | 475 | 17 | 10 | bien défendu, 1 à réparer |  | 2 | trouvaille de aurores-2, 1, trouvaille de aurores-2, 2 |
| 42 | 3 | 260 |  |  |  | 735 | 17 | 10 | repoussée |  | 1 | trouvaille de aurores-2, 3 |
| 43 | 3 | 320 |  |  |  | 1 055 | 17 | 10 | repoussée |  | 1 | voyageur 18, une rumeur |
| 44 | 3 | 260 | 1060 | 100 |  | 155 | 18 | 10 | repoussée |  | 1 | auberge 3 |
| 45 | 3 | 320 |  |  | 59 | 416 | 18 | 10 | bien défendu, 1 à réparer | pacte | 2 | voyageur 19, voyageur 20, il reste, route en couleurs : aurores-2 |
| 46 | 3 | 260 |  |  |  | 676 | 18 | 10 | repoussée | pacte | 1 |  |
| 47 | 3 | 300 |  |  | 196 | 780 | 18 | 10 | battu, 3 à réparer | pacte | 1 |  |
| 48 | 3 | 260 |  |  |  | 1 040 | 18 | 10 | repoussée |  | 1 | page rare 5, trouvaille de aube-1, 3 |
| 49 | 3 | 320 | 1080 | 100 | 20 | 160 | 19 | 10 | bien défendu, 1 à réparer |  | 2 | infirmerie 3 |
| 50 | 3 | 260 |  |  |  | 420 | 19 | 10 | repoussée |  | 1 | trouvaille de aube-2, 1 |
| 51 | 3 | 320 |  |  |  | 740 | 19 | 10 | repoussée |  | 1 | trouvaille de aube-2, 2 |
| 52 | 3 | 260 |  |  |  | 1 000 | 19 | 10 | repoussée |  | 1 |  |

## Le même arrêt, avec le bouton pause

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée |  | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée |  | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée |  | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  | 50 | 840 | 5 | 7 | bien défendu, 1 à réparer | pacte | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 960 | 6 | 7 | repoussée | pacte | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 890 | 7 | 7 | repoussée | pacte | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 960 | 8 | 7 | repoussée |  | 1 | page rare 1, marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 40 | 540 | 9 | 8 | bien défendu, 1 à réparer |  | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 240 | 10 | 8 | repoussée |  | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 500 | 10 | 8 | repoussée |  | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 620 | 100 |  | 100 | 11 | 8 | repoussée |  | 1 | renard 2, trouvaille de marees-2, 2 |
| 13 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | trouvaille de marees-2, 3 |
| 14 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 |  |
| 15 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 |  |
| 16 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | route en couleurs : marees-2 |
| 17 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | trouvaille de forge-1, 1 |
| 18 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  |  |  |
| 19 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 | voyageur 6, une rumeur |
| 20 | 0 | 0 |  |  |  | 100 | 11 | 8 |  |  | 1 |  |
| 21 | 3 | 280 |  |  | 159 | 221 | 11 | 8 | battu, 3 à réparer | pacte | 1 | page 2 |
| 22 | 3 | 320 |  |  | 40 | 501 | 11 | 8 | bien défendu, 1 à réparer | pacte | 2 | trouvaille de forge-1, 2, trouvaille de forge-1, 3 |
| 23 | 3 | 260 | 650 |  | 40 | 71 | 12 | 8 | bien défendu, 1 à réparer | pacte | 1 | remparts 2, voyageur 7, route en couleurs : forge-1 |
| 24 | 3 | 320 |  | 100 |  | 291 | 12 | 8 | repoussée |  | 1 | page rare 2, trouvaille de forge-2, 1 |
| 25 | 3 | 280 |  |  | 72 | 499 | 12 | 8 | battu, 1 à réparer |  | 1 | page 3, trouvaille de forge-2, 2 |
| 26 | 3 | 320 | 670 |  |  | 149 | 13 | 8 | repoussée |  | 1 | infirmerie 2, trouvaille de forge-2, 3 |
| 27 | 3 | 260 |  |  |  | 409 | 13 | 9 | repoussée |  | 1 | village : tour, voyageur 8 |
| 28 | 3 | 320 | 700 |  |  | 29 | 14 | 9 | repoussée |  | 2 | voyageur 9, une rumeur, voyageur 10, il reste, ecurie 2 |
| 29 | 3 | 300 |  | 100 | 59 | 170 | 14 | 9 | bien défendu, 1 à réparer | pacte | 1 | page 4, voyageur 11 |
| 30 | 3 | 320 |  |  |  | 490 | 14 | 9 | repoussée | pacte | 1 | route en couleurs : forge-2 |
| 31 | 3 | 260 | 720 |  |  | 30 | 15 | 9 | repoussée | pacte | 1 | marche 2 |
| 32 | 3 | 300 |  | 100 | 92 | 138 | 15 | 9 | battu, 2 à réparer |  | 2 | voyageur 12, une rumeur, page rare 3, voyageur 13 |
| 33 | 3 | 280 |  |  | 118 | 300 | 15 | 9 | battu, 2 à réparer |  | 1 | page 5 |
| 34 | 3 | 320 |  |  |  | 620 | 15 | 9 | repoussée |  | 1 | voyageur 14 |
| 35 | 3 | 260 | 740 | 100 |  | 40 | 16 | 9 | repoussée |  | 1 | forge 2, trouvaille de aurores-1, 1 |
| 36 | 3 | 320 |  |  |  | 360 | 16 | 9 | repoussée |  | 1 | trouvaille de aurores-1, 2 |
| 37 | 3 | 300 |  |  | 59 | 601 | 16 | 9 | bien défendu, 1 à réparer | pacte | 2 | trouvaille de aurores-1, 3, page 6, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 38 | 3 | 300 |  |  | 177 | 724 | 16 | 9 | battu, 3 à réparer | pacte | 1 | voyageur 16 |
| 39 | 3 | 260 |  |  |  | 984 | 16 | 9 | repoussée | pacte | 1 | voyageur 17 |
| 40 | 3 | 320 | 1030 | 100 |  | 174 | 17 | 10 | repoussée |  | 1 | page rare 4, renard 3, village : fete |
| 41 | 3 | 260 |  |  | 59 | 375 | 17 | 10 | bien défendu, 1 à réparer |  | 2 | trouvaille de aurores-2, 1, trouvaille de aurores-2, 2 |
| 42 | 3 | 320 |  |  |  | 695 | 17 | 10 | repoussée |  | 1 | trouvaille de aurores-2, 3 |
| 43 | 3 | 260 |  |  |  | 955 | 17 | 10 | repoussée |  | 1 | voyageur 18, une rumeur |
| 44 | 3 | 320 | 1060 | 100 |  | 115 | 18 | 10 | repoussée |  | 1 | auberge 3 |
| 45 | 3 | 260 |  |  | 59 | 316 | 18 | 10 | bien défendu, 1 à réparer | pacte | 2 | voyageur 19, voyageur 20, il reste, route en couleurs : aurores-2 |
| 46 | 3 | 320 |  |  |  | 636 | 18 | 10 | repoussée | pacte | 1 |  |
| 47 | 3 | 240 |  |  | 196 | 680 | 18 | 10 | battu, 3 à réparer | pacte | 1 |  |
| 48 | 3 | 320 |  |  |  | 1 000 | 18 | 10 | repoussée |  | 1 | page rare 5, trouvaille de aube-1, 3 |
| 49 | 3 | 260 | 1080 | 100 | 20 | 60 | 19 | 10 | bien défendu, 1 à réparer |  | 2 | infirmerie 3 |
| 50 | 3 | 320 |  |  |  | 380 | 19 | 10 | repoussée |  | 1 | trouvaille de aube-2, 1 |
| 51 | 3 | 260 |  |  |  | 640 | 19 | 10 | repoussée |  | 1 | trouvaille de aube-2, 2 |
| 52 | 3 | 320 |  |  |  | 960 | 19 | 10 | repoussée |  | 1 |  |

## Trois séances, tout en avatar

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 |  | 300 |  | 140 | 0 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, village : atelier, voyageur 1 |
| 2 | 3 | 240 |  | 300 | 80 | 0 | 0 | 5 | battu, 2 à réparer |  | 1 | village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 |  | 200 |  | 60 | 0 | 5 | repoussée |  | 1 | Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 240 |  | 200 | 80 | 20 | 0 | 6 | battu, 2 à réparer |  | 1 | village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 |  | 200 | 40 | 40 | 0 | 7 | bien défendu, 1 à réparer |  | 2 | village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 240 |  |  | 80 | 200 | 0 | 7 | battu, 2 à réparer | rancune | 1 | habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 240 |  |  | 80 | 360 | 0 | 7 | battu, 2 à réparer | rancune | 1 | habitant : marthe, trouvaille de marees-1, 1 |
| 8 | 3 | 240 |  | 400 | 80 | 120 | 0 | 7 | battu, 2 à réparer | rancune | 1 | habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 240 |  |  | 40 | 320 | 0 | 8 | battu, 1 à réparer | rancune | 1 | village : maison, voyageur 5, il reste |
| 10 | 3 | 260 |  | 450 |  | 130 | 0 | 8 | repoussée |  | 2 | trouvaille de marees-1, 3, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 390 | 0 | 8 | repoussée |  | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 240 |  |  | 55 | 575 | 0 | 8 | battu, 2 à réparer | rancune | 1 | trouvaille de marees-2, 2 |
| 13 | 3 | 240 |  | 600 | 40 | 175 | 0 | 8 | battu, 1 à réparer | rancune | 1 | trouvaille de marees-2, 3 |
| 14 | 3 | 240 |  |  | 55 | 360 | 0 | 8 | battu, 2 à réparer | rancune | 2 |  |
| 15 | 3 | 260 |  |  |  | 620 | 0 | 8 | repoussée |  | 1 | voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 240 |  | 700 | 80 | 80 | 0 | 8 | battu, 2 à réparer | rancune | 1 | trouvaille de forge-1, 1 |
| 17 | 3 | 260 |  |  | 40 | 300 | 0 | 8 | bien défendu, 1 à réparer | rancune | 1 |  |
| 18 | 3 | 240 |  |  | 55 | 485 | 0 | 8 | battu, 2 à réparer | rancune | 1 |  |
| 19 | 3 | 240 |  |  | 80 | 645 | 0 | 9 | battu, 2 à réparer |  | 1 | village : tour, trouvaille de forge-1, 2 |
| 20 | 3 | 240 |  | 800 | 80 | 5 | 0 | 9 | battu, 2 à réparer | rancune | 1 | trouvaille de forge-1, 3 |
| 21 | 3 | 260 |  |  | 40 | 225 | 0 | 9 | bien défendu, 1 à réparer | rancune | 2 | voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 240 |  |  | 80 | 385 | 0 | 9 | battu, 2 à réparer | rancune | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 240 |  |  | 80 | 545 | 0 | 9 | battu, 2 à réparer |  | 1 | trouvaille de forge-2, 2 |
| 24 | 3 | 240 |  |  | 80 | 705 | 0 | 9 | battu, 2 à réparer |  | 1 | trouvaille de forge-2, 3 |
| 25 | 3 | 260 |  | 800 | 40 | 125 | 0 | 9 | bien défendu, 1 à réparer |  | 1 | voyageur 8 |
| 26 | 3 | 240 |  |  | 80 | 285 | 0 | 9 | battu, 2 à réparer |  | 2 | voyageur 9, une rumeur, voyageur 10, il reste |
| 27 | 3 | 260 |  |  |  | 545 | 0 | 9 | repoussée |  | 1 | voyageur 11 |
| 28 | 3 | 240 |  |  | 80 | 705 | 0 | 9 | battu, 2 à réparer |  | 1 | route en couleurs : forge-2 |
| 29 | 3 | 260 |  | 900 | 40 | 25 | 0 | 9 | bien défendu, 1 à réparer |  | 1 |  |
| 30 | 3 | 240 |  |  | 80 | 185 | 0 | 9 | battu, 2 à réparer |  | 2 | voyageur 12, une rumeur, voyageur 13 |
| 31 | 3 | 240 |  |  | 80 | 345 | 0 | 9 | battu, 2 à réparer | rancune | 1 |  |
| 32 | 3 | 240 |  |  | 80 | 505 | 0 | 10 | battu, 2 à réparer | rancune | 1 | village : fete, voyageur 14 |
| 33 | 3 | 240 |  |  | 40 | 705 | 0 | 10 | battu, 1 à réparer | rancune | 1 | trouvaille de aurores-1, 1 |
| 34 | 3 | 240 |  |  | 80 | 865 | 0 | 10 | battu, 2 à réparer |  | 1 | trouvaille de aurores-1, 2 |
| 35 | 3 | 240 |  | 1000 | 80 | 25 | 0 | 10 | battu, 2 à réparer |  | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 260 |  |  |  | 285 | 0 | 10 | repoussée |  | 1 | voyageur 16 |
| 37 | 3 | 240 |  |  | 40 | 485 | 0 | 10 | battu, 1 à réparer |  | 1 | voyageur 17 |
| 38 | 3 | 260 |  |  |  | 745 | 0 | 10 | repoussée |  | 1 |  |
| 39 | 3 | 240 |  |  | 80 | 905 | 0 | 10 | battu, 2 à réparer |  | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 260 |  | 1000 |  | 165 | 0 | 10 | repoussée |  | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 41 | 3 | 260 |  |  | 40 | 385 | 0 | 10 | bien défendu, 1 à réparer |  | 1 | voyageur 18, une rumeur |
| 42 | 3 | 260 |  |  |  | 645 | 0 | 10 | repoussée |  | 1 |  |
| 43 | 3 | 240 |  |  | 80 | 805 | 0 | 10 | battu, 2 à réparer |  | 1 | voyageur 19 |
| 44 | 3 | 240 |  |  | 80 | 965 | 0 | 10 | battu, 2 à réparer |  | 2 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 45 | 3 | 260 |  |  | 40 | 1 185 | 0 | 10 | bien défendu, 1 à réparer |  | 1 |  |
| 46 | 3 | 260 |  | 1400 |  | 45 | 0 | 10 | repoussée |  | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 240 |  |  | 55 | 230 | 0 | 10 | battu, 2 à réparer | rancune | 2 |  |
| 48 | 3 | 240 |  |  | 80 | 390 | 0 | 10 | battu, 2 à réparer | rancune | 1 | trouvaille de aube-2, 1 |
| 49 | 3 | 240 |  |  | 40 | 590 | 0 | 10 | battu, 1 à réparer | rancune | 1 | trouvaille de aube-2, 2 |
| 50 | 3 | 240 |  |  | 80 | 750 | 0 | 10 | battu, 2 à réparer |  | 1 |  |
| 51 | 3 | 260 |  |  |  | 1 010 | 0 | 10 | repoussée |  | 1 |  |
| 52 | 3 | 240 |  |  | 80 | 1 170 | 0 | 10 | battu, 2 à réparer |  | 2 |  |

## Déjà avancé : six mois de TITAN, trois séances

Départ : 8 224 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 8 394 | 1 | 8 |  |  | 1 | habitant : joren, habitant : lison, tour 1, habitant : marthe, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 8 544 | 2 | 9 | repoussée |  | 1 | remparts 1, village : tour, Effacé : aube-2, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 8 674 | 3 | 9 | repoussée |  | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 8 834 | 4 | 9 | repoussée |  | 1 | habitant : gil, forge 1, voyageur 2 |
| 5 | 3 | 240 | 180 |  | 100 | 8 794 | 5 | 9 | battu, 2 à réparer | pacte | 2 | ecurie 1, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 8 914 | 6 | 9 | repoussée | pacte | 1 | infirmerie 1, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 8 844 | 7 | 9 | repoussée | pacte | 1 | renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 8 914 | 8 | 10 | repoussée |  | 1 | village : fete, page rare 1, marche 1, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 40 | 8 494 | 9 | 10 | bien défendu, 1 à réparer |  | 1 | voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 8 194 | 10 | 10 | repoussée |  | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 | 620 | 100 |  | 7 734 | 11 | 10 | repoussée |  | 1 | renard 2, trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 650 | 100 |  | 7 304 | 12 | 10 | repoussée |  | 1 | remparts 2, trouvaille de marees-2, 2 |
| 13 | 3 | 300 | 670 |  | 34 | 6 900 | 13 | 10 | bien défendu, 1 à réparer | pacte | 1 | infirmerie 2, trouvaille de marees-2, 3, page 2 |
| 14 | 3 | 300 | 700 | 100 | 67 | 6 333 | 14 | 10 | battu, 2 à réparer | pacte | 2 | ecurie 2 |
| 15 | 3 | 260 | 720 | 100 |  | 5 773 | 15 | 10 | repoussée | pacte | 1 | marche 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 320 | 740 | 100 |  | 5 253 | 16 | 10 | repoussée |  | 1 | page rare 2, forge 2, trouvaille de forge-1, 1 |
| 17 | 3 | 300 | 1030 | 100 | 78 | 4 345 | 17 | 10 | bien défendu, 1 à réparer |  | 1 | renard 3, page 3 |
| 18 | 3 | 300 | 1060 | 100 | 93 | 3 392 | 18 | 10 | battu, 2 à réparer | rancune | 1 | auberge 3 |
| 19 | 3 | 260 | 1080 | 100 |  | 2 472 | 19 | 10 | repoussée | rancune | 1 | infirmerie 3, trouvaille de forge-1, 2 |
| 20 | 3 | 320 | 1100 | 200 |  | 1 492 | 20 | 10 | repoussée |  | 1 | tour 3, trouvaille de forge-1, 3 |
| 21 | 3 | 300 | 1130 |  | 60 | 602 | 21 | 10 | bien défendu, 1 à réparer | pacte | 2 | marche 3, page 4, voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 300 |  |  |  | 902 | 21 | 10 |  | pacte | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 240 |  |  | 150 | 992 | 21 | 10 | battu, 3 à réparer | pacte | 1 | trouvaille de forge-2, 2 |
| 24 | 3 | 320 | 1150 | 140 |  | 22 | 22 | 10 | repoussée |  | 1 | page rare 3, trouvaille de forge-2, 3, ecurie 3 |
| 25 | 3 | 300 |  |  |  | 322 | 22 | 10 | repoussée |  | 1 | voyageur 8, page 5 |
| 26 | 3 | 300 |  |  |  | 622 | 22 | 10 |  |  | 2 | voyageur 9, une rumeur, voyageur 10, il reste |
| 27 | 3 | 300 |  |  | 60 | 862 | 22 | 10 | bien défendu, 1 à réparer |  | 1 | page 6, voyageur 11 |
| 28 | 3 | 320 |  |  |  | 1 182 | 22 | 10 | repoussée |  | 1 | route en couleurs : forge-2 |
| 29 | 3 | 260 | 1270 | 140 |  | 32 | 23 | 10 | repoussée | pacte | 1 | remparts 3 |
| 30 | 3 | 300 |  |  |  | 332 | 23 | 10 |  | pacte | 2 | voyageur 12, une rumeur, trouvaille de aurores-1, 1 |
| 31 | 3 | 240 |  |  | 80 | 492 | 23 | 10 | battu, 2 à réparer | pacte | 1 |  |
| 32 | 3 | 320 |  |  | 60 | 752 | 23 | 10 | bien défendu, 1 à réparer |  | 1 | page rare 4, voyageur 13 |
| 33 | 3 | 260 |  |  |  | 1 012 | 23 | 10 | repoussée |  | 1 | trouvaille de aurores-1, 2 |
| 34 | 3 | 300 | 1300 |  |  | 12 | 24 | 10 |  |  | 1 | trouvaille de aurores-1, 3, forge 3 |
| 35 | 3 | 260 |  | 140 |  | 132 | 24 | 10 | repoussée |  | 2 | voyageur 14, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 320 |  | 280 |  | 172 | 24 | 10 | repoussée |  | 1 | voyageur 16 |
| 37 | 3 | 260 |  | 280 | 60 | 92 | 24 | 10 | bien défendu, 1 à réparer | pacte | 1 | voyageur 17 |
| 38 | 3 | 300 |  | 360 |  | 32 | 24 | 10 |  | pacte | 1 |  |
| 39 | 3 | 260 |  | 220 |  | 72 | 24 | 10 | repoussée | pacte | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 320 |  | 290 |  | 102 | 24 | 10 | repoussée |  | 2 | trouvaille de aurores-2, 2, page rare 5, trouvaille de aurores-2, 3 |
| 41 | 3 | 260 |  | 220 |  | 142 | 24 | 10 | repoussée |  | 1 | voyageur 18, une rumeur |
| 42 | 3 | 300 |  | 220 |  | 222 | 24 | 10 |  |  | 1 |  |
| 43 | 3 | 260 |  | 220 | 35 | 227 | 24 | 10 | bien défendu, 1 à réparer |  | 1 | voyageur 19 |
| 44 | 3 | 320 |  | 290 |  | 257 | 24 | 10 | repoussée |  | 2 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 45 | 3 | 240 |  | 400 | 95 | 2 | 24 | 10 | battu, 2 à réparer | pacte | 1 |  |
| 46 | 3 | 300 |  | 220 |  | 82 | 24 | 10 |  | pacte | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 260 |  | 290 |  | 52 | 24 | 10 | repoussée | pacte | 2 |  |
| 48 | 3 | 320 |  | 290 | 35 | 47 | 24 | 10 | bien défendu, 1 à réparer |  | 1 | page rare 6, trouvaille de aube-2, 1 |
| 49 | 3 | 260 |  | 290 |  | 17 | 24 | 10 | repoussée |  | 1 | trouvaille de aube-2, 2 |
| 50 | 3 | 300 |  |  |  | 317 | 24 | 10 |  |  | 1 |  |
| 51 | 3 | 260 |  | 290 |  | 287 | 24 | 10 | repoussée |  | 1 |  |
| 52 | 3 | 320 |  | 430 |  | 177 | 24 | 10 | repoussée |  | 2 |  |

## Trois séances, mauvaise défense à chaque fois (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée |  | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée |  | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée |  | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 240 | 180 |  | 100 | 770 | 5 | 7 | battu, 2 à réparer | pacte | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 300 | 200 |  | 120 | 750 | 6 | 7 | battu, 3 à réparer | pacte | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 240 | 230 | 100 | 120 | 540 | 7 | 7 | battu, 3 à réparer | pacte | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 300 | 250 |  | 80 | 510 | 8 | 7 | battu, 2 à réparer |  | 1 | page rare 1, marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 280 | 580 | 100 | 40 | 70 | 9 | 8 | battu, 1 à réparer |  | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 300 |  |  | 80 | 290 | 9 | 8 | battu, 2 à réparer | rancune | 2 | trouvaille de marees-1, 3, route en couleurs : marees-1 |
| 11 | 3 | 240 |  |  | 55 | 475 | 9 | 8 | battu, 2 à réparer | rancune | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 300 | 620 |  | 80 | 75 | 10 | 8 | battu, 2 à réparer |  | 1 | trouvaille de marees-2, 2, auberge 2 |
| 13 | 3 | 280 |  |  | 112 | 243 | 10 | 8 | battu, 2 à réparer | pacte | 1 | trouvaille de marees-2, 3, page 2 |
| 14 | 3 | 300 |  |  | 95 | 448 | 10 | 8 | battu, 3 à réparer | pacte | 2 |  |
| 15 | 3 | 240 |  |  | 152 | 536 | 10 | 8 | battu, 3 à réparer | pacte | 1 | voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 300 | 620 | 100 | 80 | 36 | 11 | 8 | battu, 2 à réparer | rancune | 1 | page rare 2, renard 2, trouvaille de forge-1, 1 |
| 17 | 3 | 280 |  |  | 144 | 172 | 11 | 8 | battu, 2 à réparer | rancune | 1 | page 3 |
| 18 | 3 | 300 |  |  | 87 | 385 | 11 | 8 | battu, 2 à réparer | rancune | 1 |  |
| 19 | 3 | 240 |  |  | 184 | 441 | 11 | 9 | battu, 3 à réparer |  | 1 | village : tour, trouvaille de forge-1, 2 |
| 20 | 3 | 300 |  |  | 112 | 629 | 11 | 9 | battu, 2 à réparer | rancune | 1 | trouvaille de forge-1, 3 |
| 21 | 3 | 280 | 650 | 100 | 72 | 87 | 12 | 9 | battu, 1 à réparer | rancune | 2 | remparts 2, page 4, voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 300 |  |  | 40 | 347 | 12 | 9 | battu, 1 à réparer | rancune | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 240 |  |  | 144 | 443 | 12 | 9 | battu, 2 à réparer | pacte | 1 | trouvaille de forge-2, 2 |
| 24 | 3 | 300 |  |  | 112 | 631 | 12 | 9 | battu, 2 à réparer | pacte | 1 | trouvaille de forge-2, 3 |
| 25 | 3 | 280 | 670 |  | 92 | 149 | 13 | 9 | battu, 2 à réparer | pacte | 1 | infirmerie 2, voyageur 8, page 5 |
| 26 | 3 | 300 |  |  | 59 | 390 | 13 | 9 | battu, 1 à réparer |  | 2 | voyageur 9, une rumeur, page rare 3, voyageur 10, il reste |
| 27 | 3 | 240 |  |  | 59 | 571 | 13 | 9 | battu, 1 à réparer |  | 1 | voyageur 11 |
| 28 | 3 | 300 | 700 | 100 | 33 | 38 | 14 | 9 | battu, 1 à réparer |  | 1 | ecurie 2, route en couleurs : forge-2 |
| 29 | 3 | 280 |  |  | 59 | 259 | 14 | 9 | battu, 1 à réparer |  | 1 | page 6 |
| 30 | 3 | 300 |  |  | 33 | 526 | 14 | 9 | battu, 1 à réparer |  | 2 | voyageur 12, une rumeur, voyageur 13 |
| 31 | 3 | 240 |  |  | 59 | 707 | 14 | 9 | battu, 1 à réparer | rancune | 1 |  |
| 32 | 3 | 300 | 720 | 100 | 118 | 69 | 15 | 10 | battu, 2 à réparer | rancune | 1 | marche 2, village : fete, voyageur 14 |
| 33 | 3 | 240 |  |  | 118 | 191 | 15 | 10 | battu, 2 à réparer | rancune | 1 | trouvaille de aurores-1, 1 |
| 34 | 3 | 300 |  |  | 118 | 373 | 15 | 10 | battu, 2 à réparer | pacte | 1 | trouvaille de aurores-1, 2 |
| 35 | 3 | 240 |  |  | 177 | 436 | 15 | 10 | battu, 3 à réparer | pacte | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 300 |  |  | 151 | 585 | 15 | 10 | battu, 3 à réparer | pacte | 1 | voyageur 16 |
| 37 | 3 | 240 | 740 |  | 33 | 52 | 16 | 10 | battu, 1 à réparer |  | 1 | page rare 4, forge 2, voyageur 17 |
| 38 | 3 | 300 |  | 100 | 118 | 134 | 16 | 10 | battu, 2 à réparer | rancune | 1 |  |
| 39 | 3 | 240 |  |  | 118 | 256 | 16 | 10 | battu, 2 à réparer | rancune | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 300 |  |  | 118 | 438 | 16 | 10 | battu, 2 à réparer |  | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 41 | 3 | 240 |  |  | 118 | 560 | 16 | 10 | battu, 2 à réparer |  | 1 | voyageur 18, une rumeur |
| 42 | 3 | 300 |  |  | 118 | 742 | 16 | 10 | battu, 2 à réparer | pacte | 1 |  |
| 43 | 3 | 240 |  |  | 177 | 805 | 16 | 10 | battu, 3 à réparer | pacte | 1 | voyageur 19 |
| 44 | 3 | 300 |  |  | 177 | 928 | 16 | 10 | battu, 3 à réparer | pacte | 2 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 45 | 3 | 240 | 1030 |  | 118 | 20 | 17 | 10 | battu, 2 à réparer |  | 1 | renard 3, page rare 5 |
| 46 | 3 | 300 |  | 100 | 118 | 102 | 17 | 10 | battu, 2 à réparer | rancune | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 240 |  |  | 93 | 249 | 17 | 10 | battu, 2 à réparer | rancune | 2 |  |
| 48 | 3 | 300 |  |  | 118 | 431 | 17 | 10 | battu, 2 à réparer | rancune | 1 | trouvaille de aube-2, 1 |
| 49 | 3 | 240 |  |  | 137 | 534 | 17 | 10 | battu, 2 à réparer | rancune | 1 | trouvaille de aube-2, 2 |
| 50 | 3 | 300 |  |  | 118 | 716 | 17 | 10 | battu, 2 à réparer | rancune | 1 |  |
| 51 | 3 | 240 |  |  | 118 | 838 | 17 | 10 | battu, 2 à réparer | rancune | 1 |  |
| 52 | 3 | 300 | 1060 |  | 59 | 19 | 18 | 10, abîmé | battu, 2 à réparer | pacte | 2 | auberge 3 |

## Une séance, mauvaise défense à chaque fois (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 120 | 70 |  |  | 250 | 1 | 3 |  |  |  | village : puits, habitant : odile, habitant : joren, tour 1 |
| 2 | 1 | 120 | 110 |  |  | 260 | 2 | 4 |  |  | 2 | village : atelier, voyageur 1, remparts 1, trouvaille de aube-1, 1 |
| 3 | 1 | 120 | 130 |  |  | 250 | 3 | 4 |  |  | 1 | auberge 1, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 1 | 120 | 160 |  |  | 210 | 4 | 5 |  |  |  | village : jardin, forge 1 |
| 5 | 1 | 200 | 180 |  |  | 230 | 5 | 5 | repoussée | rancune | 2 | voyageur 2, Effacé : aube-2, ecurie 1, voyageur 3, une rumeur |
| 6 | 1 | 120 | 200 |  |  | 150 | 6 | 5 |  | rancune | 1 | habitant : tomaz, infirmerie 1 |
| 7 | 1 | 180 | 230 | 100 |  | 0 | 7 | 5 |  | rancune | 1 | renard 1, voyageur 4, route en couleurs : aube-2 |
| 8 | 1 | 120 |  |  | 40 | 80 | 7 | 6 | battu, 1 à réparer | rancune | 1 | village : ponton, habitant : perrine, habitant : gil, Effacé : aube-3, trouvaille de marees-1, 1 |
| 9 | 1 | 180 | 250 |  |  | 10 | 8 | 6 |  | pacte | 1 | marche 1, trouvaille de marees-1, 2 |
| 10 | 1 | 120 |  |  |  | 130 | 8 | 6 |  | pacte | 1 | voyageur 5, il reste |
| 11 | 1 | 180 |  |  | 120 | 190 | 8 | 6 | battu, 3 à réparer | pacte | 1 | trouvaille de marees-1, 3 |
| 12 | 1 | 120 |  |  |  | 310 | 8 | 7 |  |  | 1 | village : four, habitant : lison, habitant : anselme, page rare 1, route en couleurs : marees-1 |
| 13 | 1 | 180 |  |  |  | 490 | 8 | 7 |  |  | 1 | habitant : marthe, trouvaille de marees-2, 1 |
| 14 | 1 | 120 | 580 |  | 15 | 15 | 9 | 7 | battu, 1 à réparer |  | 1 | habitant : ilde, Effacé : geant, tour 2, trouvaille de marees-2, 2 |
| 15 | 1 | 180 |  | 100 |  | 95 | 9 | 7 |  |  | 1 | trouvaille de marees-2, 3 |
| 16 | 1 | 120 |  |  |  | 215 | 9 | 7 |  |  | 1 |  |
| 17 | 1 | 180 |  |  | 55 | 340 | 9 | 7 | battu, 2 à réparer | rancune | 1 | Effacé : aube-1 |
| 18 | 1 | 160 |  |  |  | 500 | 9 | 7 |  | rancune | 1 | page 1, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 19 | 1 | 180 | 620 |  |  | 60 | 10 | 7 |  | rancune | 1 | auberge 2, trouvaille de forge-1, 1 |
| 20 | 1 | 120 |  |  | 80 | 100 | 10 | 7 | battu, 2 à réparer | rancune | 1 |  |
| 21 | 1 | 180 |  |  |  | 280 | 10 | 7 |  | pacte | 1 | habitant : sacha |
| 22 | 1 | 120 |  |  |  | 400 | 10 | 7 |  | pacte | 1 | trouvaille de forge-1, 2 |
| 23 | 1 | 180 |  |  | 127 | 453 | 10 | 7 | battu, 3 à réparer | pacte |  |  |
| 24 | 1 | 120 |  |  |  | 573 | 10 | 7 |  |  | 1 | trouvaille de forge-1, 3, page rare 2 |
| 25 | 1 | 180 | 620 | 100 |  | 33 | 11 | 8 |  |  | 1 | village : maison, renard 2 |
| 26 | 1 | 120 |  |  | 112 | 41 | 11 | 8 | battu, 2 à réparer |  | 1 | voyageur 7, route en couleurs : forge-1 |
| 27 | 1 | 180 |  |  |  | 221 | 11 | 8 |  |  | 1 | trouvaille de forge-2, 1 |
| 28 | 1 | 120 |  |  |  | 341 | 11 | 8 |  |  | 1 | trouvaille de forge-2, 2 |
| 29 | 1 | 180 |  |  | 80 | 441 | 11 | 8 | battu, 2 à réparer | rancune | 2 | trouvaille de forge-2, 3, voyageur 8 |
| 30 | 1 | 160 |  |  |  | 601 | 11 | 8 |  | rancune | 1 | page 2, voyageur 9, une rumeur |
| 31 | 1 | 180 | 650 | 100 |  | 31 | 12 | 8 |  | rancune | 1 | remparts 2, voyageur 10, il reste |
| 32 | 1 | 120 |  |  | 72 | 79 | 12 | 8 | battu, 1 à réparer | rancune | 1 | voyageur 11 |
| 33 | 1 | 180 |  |  |  | 259 | 12 | 8 |  | pacte | 1 | route en couleurs : forge-2 |
| 34 | 1 | 120 |  |  |  | 379 | 12 | 8 |  | pacte | 1 |  |
| 35 | 1 | 180 |  |  | 112 | 447 | 12 | 8 | battu, 2 à réparer | pacte | 1 | voyageur 12, une rumeur |
| 36 | 1 | 120 |  |  |  | 567 | 12 | 8 |  |  | 1 | page rare 3, voyageur 13 |
| 37 | 1 | 180 | 670 |  |  | 77 | 13 | 8 |  |  | 1 | infirmerie 2 |
| 38 | 1 | 120 |  |  | 59 | 138 | 13 | 8 | battu, 1 à réparer |  | 1 | voyageur 14 |
| 39 | 1 | 180 |  |  |  | 318 | 13 | 8 |  |  | 1 | trouvaille de aurores-1, 1 |
| 40 | 1 | 120 |  |  |  | 438 | 13 | 8 |  |  | 1 | trouvaille de aurores-1, 2 |
| 41 | 1 | 180 |  |  | 33 | 585 | 13 | 8 | battu, 1 à réparer | pacte | 1 | trouvaille de aurores-1, 3 |
| 42 | 1 | 160 | 700 |  |  | 45 | 14 | 8 |  | pacte | 1 | page 3, ecurie 2, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 43 | 1 | 180 |  | 100 |  | 125 | 14 | 8 |  | pacte | 1 | voyageur 16 |
| 44 | 1 | 120 |  |  | 59 | 186 | 14 | 8 | battu, 1 à réparer | rancune | 1 | voyageur 17 |
| 45 | 1 | 180 |  |  |  | 366 | 14 | 8 |  | rancune | 1 |  |
| 46 | 1 | 120 |  |  |  | 486 | 14 | 8 |  | rancune | 1 | trouvaille de aurores-2, 1 |
| 47 | 1 | 180 |  |  | 59 | 607 | 14 | 8 | battu, 1 à réparer | rancune | 1 | trouvaille de aurores-2, 2 |
| 48 | 1 | 120 | 720 |  |  | 7 | 15 | 8 |  |  | 1 | marche 2, trouvaille de aurores-2, 3 |
| 49 | 1 | 180 |  | 100 |  | 87 | 15 | 8 |  | pacte | 1 | voyageur 18, une rumeur |
| 50 | 1 | 120 |  |  | 118 | 89 | 15 | 8 | battu, 2 à réparer | pacte | 1 |  |
| 51 | 1 | 180 |  |  |  | 269 | 15 | 8 |  | pacte | 1 | voyageur 19 |
| 52 | 1 | 120 |  |  |  | 389 | 15 | 8 |  |  | 1 | voyageur 20, il reste, route en couleurs : aurores-2, page rare 4 |

## Trois séances, ne paie jamais une réparation (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Malus en fin de semaine | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée |  | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée |  | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée |  | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  |  | 890 | 5 | 7, abîmé | bien défendu, 1 à réparer | pacte | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 1 010 | 6 | 7 | repoussée | pacte | 1 | infirmerie 1, habitant : ilde, voyageur 4, route en couleurs : aube-2, Effacé : aube-1 |
| 7 | 3 | 260 | 230 | 100 |  | 940 | 7 | 7 | repoussée | pacte | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 1 010 | 8 | 7 | repoussée |  | 1 | page rare 1, marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 620 | 100 |  | 590 | 9 | 8, abîmé | bien défendu, 1 à réparer |  | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 300 | 620 |  |  | 270 | 10 | 8, abîmé | battu, 2 à réparer | bâtiment à l'arrêt | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 240 |  |  |  | 510 | 10 | 8, abîmé |  | bâtiment à l'arrêt | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 240 | 620 | 100 |  | 30 | 11 | 8, abîmé | battu, 2 à réparer | bâtiment à l'arrêt | 1 | renard 2, trouvaille de marees-2, 2 |
| 13 | 3 | 240 |  |  |  | 270 | 11 | 8, abîmé |  | bâtiment à l'arrêt | 1 | trouvaille de marees-2, 3 |
| 14 | 3 | 320 |  |  |  | 590 | 11 | 8 | repoussée | bâtiment à l'arrêt | 2 |  |
| 15 | 3 | 340 | 690 | 100 |  | 140 | 12 | 8, abîmé | battu, 1 à réparer | bâtiment à l'arrêt | 1 | remparts 2, page 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 240 |  |  |  | 380 | 12 | 8, abîmé | battu, 1 à réparer | bâtiment à l'arrêt | 1 | trouvaille de forge-1, 1 |
| 17 | 3 | 300 |  |  |  | 680 | 12 | 8, abîmé | battu, 1 à réparer | bâtiment à l'arrêt | 1 |  |
| 18 | 3 | 260 | 710 | 100 |  | 130 | 13 | 8 | repoussée | bâtiment à l'arrêt | 1 | infirmerie 2 |
| 19 | 3 | 360 |  |  |  | 490 | 13 | 9, abîmé | bien défendu, 1 à réparer | bâtiment à l'arrêt | 1 | village : tour, trouvaille de forge-1, 2, page 3 |
| 20 | 3 | 260 | 733 |  |  | 17 | 14 | 9 | repoussée | bâtiment à l'arrêt | 1 | trouvaille de forge-1, 3, ecurie 2 |
| 21 | 3 | 320 |  |  |  | 337 | 14 | 9 | repoussée | bâtiment à l'arrêt | 2 | voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 240 |  |  |  | 577 | 14 | 9, abîmé | battu, 2 à réparer | pacte | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 240 |  |  |  | 817 | 14 | 9, abîmé |  | pacte | 1 | trouvaille de forge-2, 2 |
| 24 | 3 | 340 | 753 | 100 |  | 304 | 15 | 9, abîmé | battu, 2 à réparer | pacte | 1 | marche 2, trouvaille de forge-2, 3, page 4 |
| 25 | 3 | 240 |  |  |  | 544 | 15 | 9, abîmé |  | bâtiment à l'arrêt | 1 | page rare 2, voyageur 8 |
| 26 | 3 | 320 | 773 |  |  | 91 | 16 | 9 | repoussée | bâtiment à l'arrêt | 2 | voyageur 9, une rumeur, forge 2, voyageur 10, il reste |
| 27 | 3 | 320 |  | 100 |  | 311 | 16 | 9 | repoussée |  | 1 | voyageur 11 |
| 28 | 3 | 260 |  |  |  | 571 | 16 | 9 | repoussée |  | 1 | route en couleurs : forge-2 |
| 29 | 3 | 360 |  |  |  | 931 | 16 | 9, abîmé | bien défendu, 1 à réparer |  | 1 | page 5 |
| 30 | 3 | 260 | 1089 | 100 |  | 2 | 17 | 9 | repoussée | bâtiment à l'arrêt | 2 | voyageur 12, une rumeur, renard 3, voyageur 13 |
| 31 | 3 | 320 |  |  |  | 322 | 17 | 9 | repoussée | bâtiment à l'arrêt | 1 |  |
| 32 | 3 | 260 |  |  |  | 582 | 17 | 10 | repoussée | pacte | 1 | village : fete, voyageur 14 |
| 33 | 3 | 360 |  |  |  | 942 | 17 | 10, abîmé | bien défendu, 1 à réparer | pacte | 1 | trouvaille de aurores-1, 1, page 6 |
| 34 | 3 | 260 | 1119 |  |  | 83 | 18 | 10 | repoussée | pacte | 1 | trouvaille de aurores-1, 2, auberge 3 |
| 35 | 3 | 320 |  | 200 |  | 203 | 18 | 10 | repoussée |  | 2 | trouvaille de aurores-1, 3, page rare 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 260 |  |  |  | 463 | 18 | 10 | repoussée |  | 1 | voyageur 16 |
| 37 | 3 | 320 |  |  |  | 783 | 18 | 10, abîmé | bien défendu, 1 à réparer |  | 1 | voyageur 17 |
| 38 | 3 | 260 |  |  |  | 1 043 | 18 | 10 | repoussée | bâtiment à l'arrêt | 1 |  |
| 39 | 3 | 320 | 1139 | 100 |  | 124 | 19 | 10 | repoussée | bâtiment à l'arrêt | 1 | infirmerie 3, trouvaille de aurores-2, 1 |
| 40 | 3 | 240 |  |  |  | 364 | 19 | 10, abîmé | battu, 3 à réparer | pacte | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 41 | 3 | 240 |  |  |  | 604 | 19 | 10, abîmé |  | pacte | 1 | voyageur 18, une rumeur |
| 42 | 3 | 320 |  |  |  | 924 | 19 | 10, abîmé | bien défendu, 1 à réparer | pacte | 1 |  |
| 43 | 3 | 320 | 1145 |  |  | 99 | 20 | 10 | repoussée | bâtiment à l'arrêt | 1 | voyageur 19, page rare 4, tour 3 |
| 44 | 3 | 240 |  | 100 |  | 239 | 20 | 10 |  | bâtiment à l'arrêt | 2 | route en couleurs : aurores-2 |
| 45 | 3 | 320 |  |  |  | 559 | 20 | 10 | repoussée |  | 1 | voyageur 20, il reste |
| 46 | 3 | 260 |  |  |  | 819 | 20 | 10 | repoussée |  | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 300 |  |  |  | 1 119 | 20 | 10, abîmé | battu, 2 à réparer |  | 2 | trouvaille de aube-2, 1 |
| 48 | 3 | 240 |  |  |  | 1 359 | 20 | 10, abîmé |  | bâtiment à l'arrêt | 1 |  |
| 49 | 3 | 240 | 1175 | 140 |  | 284 | 21 | 10 |  | bâtiment à l'arrêt | 1 | marche 3, trouvaille de aube-2, 2 |
| 50 | 3 | 320 |  |  |  | 604 | 21 | 10 | repoussée | pacte | 1 |  |
| 51 | 3 | 260 |  |  |  | 864 | 21 | 10 | repoussée | pacte | 1 |  |
| 52 | 3 | 320 |  |  |  | 1 184 | 21 | 10 | repoussée | pacte | 2 |  |
