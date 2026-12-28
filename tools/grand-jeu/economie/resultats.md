# Le grand jeu, l'économie : une année, semaine par semaine

Fichier produit par `node tools/grand-jeu/economie/simulation.mjs --ecrire`, graine 20261228. Ne pas le modifier à la main : un essai compare. Les règles et la lecture
des résultats sont dans `docs/human-design-iii/grand-jeu/economie.md`.

« Gains » compte les séances et les petits compléments. « Travaux » : les niveaux de bâtiments finis, sur 24. « État du village » : les dix états de
`js/core/hameau.js`.

## Le bilan

| Profil | Gains par semaine | Travaux à un an, sur 24 | Village complet | Attaques | Qui abîment | Réparations, part des gains | La note la plus chère | Semaines avec une nouveauté, sur les 12 premières | Solde à un an |
|---|---|---|---|---|---|---|---|---|---|
| Une séance par semaine | 154 | 16 | pas en deux ans | 16 | 8 | 7,5 % | 130 | 12 sur 12 | 287 |
| Deux séances | 243 | 19 | semaine 76 | 34 | 13 | 8,3 % | 156 | 12 sur 12 | 1 009 |
| Trois séances | 290 | 21 | semaine 64 | 49 | 15 | 7,6 % | 156 | 12 sur 12 | 909 |
| Cinq séances | 329 | 23 | semaine 57 | 51 | 18 | 7,6 % | 140 | 12 sur 12 | 93 |
| Sept séances (témoin) | 330 | 23 | semaine 57 | 52 | 20 | 8,0 % | 140 | 12 sur 12 | 33 |
| Irrégulier, 0 à 4 séances | 227 | 19 | semaine 83 | 35 | 13 | 6,9 % | 140 | 11 sur 11 | 407 |
| Trois séances, arrêt de 8 semaines, sans bouton pause | 246 | 20 | semaine 72 | 43 | 13 | 8,6 % | 156 | 12 sur 12 | 4 |
| Le même arrêt, avec le bouton pause | 246 | 20 | semaine 72 | 43 | 13 | 8,6 % | 156 | 12 sur 12 | 4 |
| Trois séances, tout en avatar | 247 | 0 | pas en deux ans | 51 | 40 | 20,4 % | 80 | 12 sur 12 | 1 170 |
| Déjà avancé : six mois de TITAN, trois séances | 288 | 24 | semaine 34 | 43 | 15 | 6,8 % | 140 | 12 sur 12 | 350 |
| Trois séances, mauvaise défense à chaque fois (témoin) | 275 | 18 | semaine 95 | 51 | 48 | 34,4 % | 160 | 12 sur 12 | 50 |
| Une séance, mauvaise défense à chaque fois (témoin) | 150 | 15 | pas en deux ans | 16 | 15 | 14,3 % | 156 | 12 sur 12 | 410 |
| Trois séances, ne paie jamais une réparation (témoin) | 283 | 21 | semaine 64 | 42 | 18 | 0,0 % | 140 | 12 sur 12 | 1 014 |

## La caravane

À trois séances par semaine, sauf mention contraire.

| Qui marche comment | Arrivées en un an | Par semaine | Routes en couleurs en deux ans | Village complet |
|---|---|---|---|---|
| 3 séances, 4 500 pas par jour | 63 | 1,2 | 8 | semaine 64 |
| 3 séances, 2 500 pas par jour | 50 | 1,0 | 8 | semaine 66 |
| 3 séances, 12 000 pas par jour | 82 | 1,6 | 8 | semaine 65 |
| 3 séances, aucun capteur, rien de noté | 35 | 0,7 | 8 | semaine 66 |
| 1 séance, 4 500 pas par jour | 52 | 1,0 | 8 | pas en deux ans |
| 1 séance, aucun capteur, rien de noté | 11 | 0,2 | 4 | pas en deux ans |
| 1 séance, en fauteuil, 20 minutes notées par jour | 47 | 0,9 | 8 | pas en deux ans |

La même personne, huit graines, valeur du milieu :

| Ce qu'elle choisit à l'arrivée | Village complet | Réparations, part des gains | Semaines avec une nouveauté, sur 52 |
|---|---|---|---|
| pas de caravane | semaine 65 | 9,2 % | 26 |
| un peu de tout | semaine 65 | 8,3 % | 44 |
| toujours des planches | semaine 64 | 7,0 % | 41 |
| toujours un renseignement | semaine 65 | 9,0 % | 43 |

## La semaine à un seul jour

Aujourd'hui dans les règles : 120 pièces le premier jour, 80 le deuxième. La variante : 160, puis 40.

| Joueur | Gains par semaine | Avec la variante | Village complet | Avec la variante |
|---|---|---|---|---|
| Une séance par semaine | 154 | 195 | semaine 115 | semaine 90 |
| Une séance, mauvaise défense à chaque fois (témoin) | 150 | 190 | au-delà de 130 | semaine 108 |
| Irrégulier, 0 à 4 séances | 227 | 237 | semaine 83 | semaine 79 |
| Deux séances | 243 | 243 | semaine 76 | semaine 77 |
| Trois séances | 290 | 290 | semaine 64 | semaine 64 |
| Cinq séances | 329 | 329 | semaine 57 | semaine 57 |

## Une séance par semaine

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 120 | 70 |  |  | 250 | 1 | 3 |  |  | village : puits, habitant : odile, habitant : joren, tour 1 |
| 2 | 1 | 120 | 110 |  |  | 260 | 2 | 4 |  | 2 | village : atelier, voyageur 1, remparts 1, trouvaille de aube-1, 1 |
| 3 | 1 | 120 | 130 |  |  | 250 | 3 | 4 |  | 1 | auberge 1, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 1 | 120 | 160 |  |  | 210 | 4 | 5 |  |  | village : jardin, forge 1 |
| 5 | 1 | 200 | 180 |  |  | 230 | 5 | 5 | repoussée | 2 | voyageur 2, Effacé : aube-2, ecurie 1, voyageur 3, une rumeur |
| 6 | 1 | 120 | 200 |  |  | 150 | 6 | 5 |  | 1 | habitant : tomaz, infirmerie 1 |
| 7 | 1 | 180 | 230 | 100 |  | 0 | 7 | 5 |  | 1 | renard 1, voyageur 4, route en couleurs : aube-2 |
| 8 | 1 | 140 |  |  |  | 140 | 7 | 6 | repoussée | 1 | village : ponton, habitant : perrine, habitant : gil, Effacé : aube-3, trouvaille de marees-1, 1 |
| 9 | 1 | 180 | 250 |  |  | 70 | 8 | 6 |  | 1 | marche 1, trouvaille de marees-1, 2 |
| 10 | 1 | 120 |  |  |  | 190 | 8 | 6 |  | 1 | voyageur 5, il reste |
| 11 | 1 | 180 |  |  | 96 | 274 | 8 | 6 | battu, 2 à réparer | 1 | trouvaille de marees-1, 3 |
| 12 | 1 | 120 |  |  |  | 394 | 8 | 7 |  | 1 | village : four, habitant : lison, habitant : anselme, route en couleurs : marees-1 |
| 13 | 1 | 180 |  |  |  | 574 | 8 | 7 |  | 1 | habitant : marthe, trouvaille de marees-2, 1 |
| 14 | 1 | 120 | 580 |  | 23 | 91 | 9 | 7 | battu, 1 à réparer | 1 | habitant : ilde, Effacé : geant, tour 2, trouvaille de marees-2, 2 |
| 15 | 1 | 180 |  | 100 |  | 171 | 9 | 7 |  | 1 | trouvaille de marees-2, 3 |
| 16 | 1 | 120 |  |  |  | 291 | 9 | 7 |  | 1 |  |
| 17 | 1 | 200 |  |  |  | 491 | 9 | 7 | repoussée | 1 | Effacé : aube-1 |
| 18 | 1 | 160 | 620 |  |  | 31 | 10 | 7 |  | 1 | page 1, auberge 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 19 | 1 | 180 |  |  |  | 211 | 10 | 7 |  | 1 | trouvaille de forge-1, 1 |
| 20 | 1 | 120 |  |  | 71 | 260 | 10 | 7 | battu, 2 à réparer | 1 |  |
| 21 | 1 | 180 |  |  |  | 440 | 10 | 7 |  | 1 | habitant : sacha |
| 22 | 1 | 120 |  |  |  | 560 | 10 | 7 |  | 1 | trouvaille de forge-1, 2 |
| 23 | 1 | 200 | 620 | 100 |  | 40 | 11 | 7 | repoussée |  | renard 2 |
| 24 | 1 | 120 |  |  |  | 160 | 11 | 7 |  | 1 | trouvaille de forge-1, 3 |
| 25 | 1 | 180 |  |  |  | 340 | 11 | 8 |  | 1 | village : maison |
| 26 | 1 | 140 |  |  | 23 | 457 | 11 | 8 | bien défendu, 1 à réparer | 1 | voyageur 7, route en couleurs : forge-1 |
| 27 | 1 | 180 |  |  |  | 637 | 11 | 8 |  | 1 | trouvaille de forge-2, 1 |
| 28 | 1 | 120 | 650 | 100 |  | 7 | 12 | 8 |  | 1 | trouvaille de forge-2, 2, remparts 2 |
| 29 | 1 | 200 |  |  |  | 207 | 12 | 8 | repoussée | 2 | trouvaille de forge-2, 3, voyageur 8 |
| 30 | 1 | 160 |  |  |  | 367 | 12 | 8 |  | 1 | page 2, voyageur 9, une rumeur |
| 31 | 1 | 180 |  |  |  | 547 | 12 | 8 |  | 1 | voyageur 10, il reste |
| 32 | 1 | 140 | 670 |  |  | 17 | 13 | 8 | repoussée | 1 | infirmerie 2, voyageur 11 |
| 33 | 1 | 180 |  |  |  | 197 | 13 | 8 |  | 1 | route en couleurs : forge-2 |
| 34 | 1 | 120 |  |  |  | 317 | 13 | 8 |  | 1 |  |
| 35 | 1 | 200 |  |  |  | 517 | 13 | 8 | repoussée | 1 | voyageur 12, une rumeur |
| 36 | 1 | 120 |  |  |  | 637 | 13 | 8 |  | 1 | voyageur 13 |
| 37 | 1 | 180 | 700 | 100 |  | 17 | 14 | 8 |  | 1 | ecurie 2 |
| 38 | 1 | 140 |  |  | 65 | 92 | 14 | 8 | bien défendu, 1 à réparer | 1 | voyageur 14 |
| 39 | 1 | 180 |  |  |  | 272 | 14 | 8 |  | 1 | trouvaille de aurores-1, 1 |
| 40 | 1 | 120 |  |  |  | 392 | 14 | 8 |  | 1 | trouvaille de aurores-1, 2 |
| 41 | 1 | 200 |  |  |  | 592 | 14 | 8 | repoussée | 1 | trouvaille de aurores-1, 3 |
| 42 | 1 | 160 | 720 |  |  | 32 | 15 | 8 |  | 1 | page 3, marche 2, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 43 | 1 | 180 |  | 100 |  | 112 | 15 | 8 |  | 1 | voyageur 16 |
| 44 | 1 | 120 |  |  | 130 | 102 | 15 | 8 | battu, 2 à réparer | 1 | voyageur 17 |
| 45 | 1 | 180 |  |  |  | 282 | 15 | 8 |  | 1 |  |
| 46 | 1 | 120 |  |  |  | 402 | 15 | 8 |  | 1 | trouvaille de aurores-2, 1 |
| 47 | 1 | 180 |  |  | 130 | 452 | 15 | 8 | battu, 2 à réparer | 1 | trouvaille de aurores-2, 2 |
| 48 | 1 | 120 |  |  |  | 572 | 15 | 8 |  | 1 | trouvaille de aurores-2, 3 |
| 49 | 1 | 180 | 740 |  |  | 12 | 16 | 8 |  | 1 | voyageur 18, une rumeur, forge 2 |
| 50 | 1 | 140 |  |  | 65 | 87 | 16 | 8 | bien défendu, 1 à réparer | 1 |  |
| 51 | 1 | 180 |  | 100 |  | 167 | 16 | 8 |  | 1 | voyageur 19 |
| 52 | 1 | 120 |  |  |  | 287 | 16 | 8 |  | 1 | voyageur 20, il reste, route en couleurs : aurores-2 |

## Deux séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2 | 200 | 70 |  |  | 330 | 1 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 2 | 200 | 110 |  |  | 420 | 2 | 5 |  | 1 | remparts 1, village : jardin, trouvaille de aube-1, 1 |
| 3 | 2 | 220 | 130 |  |  | 510 | 3 | 5 | repoussée | 1 | Effacé : aube-2, auberge 1, habitant : tomaz, trouvaille de aube-1, 2, route en couleurs : aube-1, l'aventurier |
| 4 | 2 | 280 | 160 |  |  | 630 | 4 | 5 | repoussée | 1 | forge 1, voyageur 2, Effacé : aube-3 |
| 5 | 2 | 200 | 180 |  |  | 650 | 5 | 6 |  | 1 | village : ponton, ecurie 1, habitant : perrine, habitant : gil, voyageur 3, une rumeur |
| 6 | 2 | 280 | 200 |  |  | 730 | 6 | 6 | repoussée | 1 | infirmerie 1 |
| 7 | 2 | 220 | 230 | 100 | 48 | 572 | 7 | 7 | bien défendu, 1 à réparer | 1 | village : four, habitant : lison, habitant : anselme, renard 1, habitant : ilde, voyageur 4, route en couleurs : aube-2, Effacé : geant |
| 8 | 2 | 260 | 250 |  |  | 582 | 8 | 7 |  | 1 | habitant : marthe, trouvaille de marees-1, 1, marche 1 |
| 9 | 2 | 200 | 580 | 100 | 96 | 6 | 9 | 7 | battu, 2 à réparer | 2 | trouvaille de marees-1, 2, Effacé : aube-1, tour 2, voyageur 5, il reste |
| 10 | 2 | 280 |  |  |  | 286 | 9 | 7 | repoussée | 1 | trouvaille de marees-1, 3 |
| 11 | 2 | 240 |  |  |  | 526 | 9 | 7 |  | 1 | habitant : sacha, route en couleurs : marees-1, page 1 |
| 12 | 2 | 280 | 620 |  |  | 186 | 10 | 7 | repoussée | 1 | auberge 2, trouvaille de marees-2, 1 |
| 13 | 2 | 220 |  |  | 23 | 383 | 10 | 8 | bien défendu, 1 à réparer | 1 | village : maison, trouvaille de marees-2, 2 |
| 14 | 2 | 260 | 620 |  |  | 23 | 11 | 8 |  | 1 | trouvaille de marees-2, 3, renard 2 |
| 15 | 2 | 220 |  | 100 |  | 143 | 11 | 8 | repoussée | 1 |  |
| 16 | 2 | 260 |  |  | 103 | 300 | 11 | 8 | battu, 2 à réparer | 1 |  |
| 17 | 2 | 240 |  |  |  | 540 | 11 | 8 |  | 1 | voyageur 6, une rumeur, route en couleurs : marees-2, page 2 |
| 18 | 2 | 280 | 650 | 100 |  | 70 | 12 | 8 | repoussée | 1 | trouvaille de forge-1, 1, remparts 2 |
| 19 | 2 | 200 |  |  | 55 | 215 | 12 | 8 | battu, 1 à réparer | 1 |  |
| 20 | 2 | 260 |  |  |  | 475 | 12 | 8 |  | 1 |  |
| 21 | 2 | 220 | 670 |  |  | 25 | 13 | 8 | repoussée | 1 | trouvaille de forge-1, 2, infirmerie 2 |
| 22 | 2 | 280 |  |  |  | 305 | 13 | 8 | repoussée | 1 | trouvaille de forge-1, 3 |
| 23 | 2 | 240 |  |  |  | 545 | 13 | 8 |  | 1 | page 3 |
| 24 | 2 | 280 | 700 | 100 |  | 25 | 14 | 8 | repoussée | 2 | voyageur 7, route en couleurs : forge-1, trouvaille de forge-2, 1, ecurie 2 |
| 25 | 2 | 200 |  |  | 65 | 160 | 14 | 8 | battu, 1 à réparer | 1 | trouvaille de forge-2, 2 |
| 26 | 2 | 260 |  |  |  | 420 | 14 | 8 |  | 1 | trouvaille de forge-2, 3 |
| 27 | 2 | 200 |  |  | 65 | 555 | 14 | 8 | battu, 1 à réparer | 1 | voyageur 8 |
| 28 | 2 | 280 | 720 | 100 |  | 15 | 15 | 9 | repoussée | 1 | village : tour, voyageur 9, une rumeur, marche 2 |
| 29 | 2 | 240 |  |  |  | 255 | 15 | 9 |  | 1 | voyageur 10, il reste, page 4 |
| 30 | 2 | 260 |  |  | 130 | 385 | 15 | 9 | battu, 2 à réparer | 1 | voyageur 11 |
| 31 | 2 | 220 |  |  | 65 | 540 | 15 | 9 | bien défendu, 1 à réparer | 1 | route en couleurs : forge-2 |
| 32 | 2 | 260 | 740 |  |  | 60 | 16 | 9 |  | 2 | forge 2, voyageur 12, une rumeur |
| 33 | 2 | 220 |  | 100 |  | 180 | 16 | 9 | repoussée | 1 | voyageur 13 |
| 34 | 2 | 280 |  |  |  | 460 | 16 | 9 | repoussée | 1 |  |
| 35 | 2 | 240 |  |  |  | 700 | 16 | 9 |  | 1 | voyageur 14, page 5 |
| 36 | 2 | 280 |  |  |  | 980 | 16 | 9 | repoussée | 1 | trouvaille de aurores-1, 1 |
| 37 | 2 | 200 | 1030 |  | 130 | 20 | 17 | 9 | battu, 2 à réparer | 1 | renard 3, trouvaille de aurores-1, 2 |
| 38 | 2 | 260 |  | 100 |  | 180 | 17 | 9 |  | 1 | trouvaille de aurores-1, 3 |
| 39 | 2 | 220 |  |  |  | 400 | 17 | 9 | repoussée | 1 | voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 40 | 2 | 280 |  |  |  | 680 | 17 | 9 | repoussée | 1 | voyageur 16 |
| 41 | 2 | 240 |  |  |  | 920 | 17 | 9 |  | 2 | voyageur 17, page 6 |
| 42 | 2 | 280 | 1060 | 100 |  | 40 | 18 | 9 | repoussée | 1 | auberge 3, trouvaille de aurores-2, 1 |
| 43 | 2 | 220 |  |  | 65 | 195 | 18 | 9 | bien défendu, 1 à réparer | 1 | trouvaille de aurores-2, 2 |
| 44 | 2 | 260 |  |  |  | 455 | 18 | 9 |  | 1 | trouvaille de aurores-2, 3 |
| 45 | 2 | 200 |  |  | 156 | 499 | 18 | 9 | battu, 2 à réparer | 1 | voyageur 18, une rumeur |
| 46 | 2 | 280 |  |  |  | 779 | 18 | 9 | repoussée | 1 |  |
| 47 | 2 | 200 |  |  |  | 979 | 18 | 9 |  | 1 | voyageur 19 |
| 48 | 2 | 280 | 1080 | 100 |  | 79 | 19 | 10 | repoussée | 1 | village : fete, infirmerie 3, voyageur 20, il reste, route en couleurs : aurores-2 |
| 49 | 2 | 220 |  |  | 50 | 249 | 19 | 10 | bien défendu, 1 à réparer | 1 |  |
| 50 | 2 | 260 |  |  |  | 509 | 19 | 10 |  | 2 | trouvaille de aube-1, 3 |
| 51 | 2 | 220 |  |  |  | 729 | 19 | 10 | repoussée | 1 |  |
| 52 | 2 | 280 |  |  |  | 1 009 | 19 | 10 | repoussée | 1 |  |

## Trois séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  | 60 | 830 | 5 | 7 | bien défendu, 1 à réparer | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 950 | 6 | 7 | repoussée | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 880 | 7 | 7 | repoussée | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 950 | 8 | 7 | repoussée | 1 | marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 48 | 522 | 9 | 8 | bien défendu, 1 à réparer | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 222 | 10 | 8 | repoussée | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 482 | 10 | 8 | repoussée | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 620 | 100 |  | 82 | 11 | 8 | repoussée | 1 | trouvaille de marees-2, 2, renard 2 |
| 13 | 3 | 280 |  |  | 103 | 259 | 11 | 8 | battu, 2 à réparer | 1 | trouvaille de marees-2, 3, page 2 |
| 14 | 3 | 320 |  |  |  | 579 | 11 | 8 | repoussée | 2 |  |
| 15 | 3 | 260 | 650 | 100 |  | 89 | 12 | 8 | repoussée | 1 | remparts 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 320 |  |  |  | 409 | 12 | 8 | repoussée | 1 | trouvaille de forge-1, 1 |
| 17 | 3 | 280 |  |  | 55 | 634 | 12 | 8 | battu, 1 à réparer | 1 | page 3 |
| 18 | 3 | 320 | 670 |  |  | 284 | 13 | 8 | repoussée | 1 | infirmerie 2 |
| 19 | 3 | 260 |  |  |  | 544 | 13 | 9 | repoussée | 1 | village : tour, trouvaille de forge-1, 2 |
| 20 | 3 | 320 | 700 | 100 |  | 64 | 14 | 9 | repoussée | 1 | trouvaille de forge-1, 3, ecurie 2 |
| 21 | 3 | 300 |  |  | 40 | 324 | 14 | 9 | bien défendu, 1 à réparer | 2 | page 4, voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 320 |  |  |  | 644 | 14 | 9 | repoussée | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 260 | 720 | 100 |  | 84 | 15 | 9 | repoussée | 1 | marche 2, trouvaille de forge-2, 2 |
| 24 | 3 | 300 |  |  | 104 | 280 | 15 | 9 | battu, 2 à réparer | 1 | trouvaille de forge-2, 3 |
| 25 | 3 | 280 |  |  | 130 | 430 | 15 | 9 | battu, 2 à réparer | 1 | voyageur 8, page 5 |
| 26 | 3 | 320 | 740 |  |  | 10 | 16 | 9 | repoussée | 2 | voyageur 9, une rumeur, forge 2, voyageur 10, il reste |
| 27 | 3 | 260 |  | 100 |  | 170 | 16 | 9 | repoussée | 1 | voyageur 11 |
| 28 | 3 | 320 |  |  |  | 490 | 16 | 9 | repoussée | 1 | route en couleurs : forge-2 |
| 29 | 3 | 300 |  |  | 65 | 725 | 16 | 9 | bien défendu, 1 à réparer | 1 | page 6 |
| 30 | 3 | 320 | 1030 |  |  | 15 | 17 | 9 | repoussée | 2 | voyageur 12, une rumeur, renard 3, voyageur 13 |
| 31 | 3 | 240 |  | 100 | 130 | 25 | 17 | 9 | battu, 2 à réparer | 1 |  |
| 32 | 3 | 320 |  |  |  | 345 | 17 | 10 | repoussée | 1 | village : fete, voyageur 14 |
| 33 | 3 | 260 |  |  | 65 | 540 | 17 | 10 | bien défendu, 1 à réparer | 1 | trouvaille de aurores-1, 1 |
| 34 | 3 | 320 |  |  |  | 860 | 17 | 10 | repoussée | 1 | trouvaille de aurores-1, 2 |
| 35 | 3 | 260 | 1060 |  |  | 60 | 18 | 10 | repoussée | 2 | trouvaille de aurores-1, 3, auberge 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 320 |  | 100 |  | 280 | 18 | 10 | repoussée | 1 | voyageur 16 |
| 37 | 3 | 260 |  |  | 65 | 475 | 18 | 10 | bien défendu, 1 à réparer | 1 | voyageur 17 |
| 38 | 3 | 320 |  |  |  | 795 | 18 | 10 | repoussée | 1 |  |
| 39 | 3 | 240 |  |  | 156 | 879 | 18 | 10 | battu, 2 à réparer | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 320 | 1080 | 100 |  | 19 | 19 | 10 | repoussée | 2 | trouvaille de aurores-2, 2, infirmerie 3, trouvaille de aurores-2, 3 |
| 41 | 3 | 260 |  |  | 50 | 229 | 19 | 10 | bien défendu, 1 à réparer | 1 | voyageur 18, une rumeur |
| 42 | 3 | 320 |  |  |  | 549 | 19 | 10 | repoussée | 1 |  |
| 43 | 3 | 260 |  |  |  | 809 | 19 | 10 | repoussée | 1 | voyageur 19 |
| 44 | 3 | 320 | 1100 |  |  | 29 | 20 | 10 | repoussée | 2 | voyageur 20, il reste, route en couleurs : aurores-2, tour 3 |
| 45 | 3 | 240 |  | 200 |  | 69 | 20 | 10 |  | 1 |  |
| 46 | 3 | 320 |  |  | 25 | 364 | 20 | 10 | bien défendu, 1 à réparer | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 260 |  |  |  | 624 | 20 | 10 | repoussée | 2 |  |
| 48 | 3 | 320 |  |  |  | 944 | 20 | 10 | repoussée | 1 |  |
| 49 | 3 | 240 | 1130 |  |  | 54 | 21 | 10 |  | 1 | marche 3, trouvaille de aube-2, 1 |
| 50 | 3 | 320 |  |  |  | 374 | 21 | 10 | repoussée | 1 |  |
| 51 | 3 | 260 |  |  | 45 | 589 | 21 | 10 | bien défendu, 1 à réparer | 1 |  |
| 52 | 3 | 320 |  |  |  | 909 | 21 | 10 | repoussée | 2 |  |

## Cinq séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 280 | 70 |  |  | 410 | 1 | 5 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, village : jardin, voyageur 1 |
| 2 | 5 | 280 | 110 |  | 100 | 480 | 2 | 5 | battu, 2 à réparer | 1 | habitant : tomaz, Effacé : aube-2, remparts 1, trouvaille de aube-1, 1 |
| 3 | 5 | 360 | 130 |  |  | 710 | 3 | 6 | repoussée | 2 | trouvaille de aube-1, 2, route en couleurs : aube-1, Effacé : aube-3, auberge 1, village : ponton, l'aventurier, voyageur 2 |
| 4 | 5 | 300 | 160 |  |  | 850 | 4 | 7 | repoussée | 1 | habitant : perrine, habitant : gil, forge 1, village : four, habitant : lison, voyageur 3, une rumeur |
| 5 | 5 | 340 | 180 |  | 60 | 950 | 5 | 7 | battu, 1 à réparer | 2 | habitant : ilde, habitant : anselme, Effacé : geant, ecurie 1, voyageur 4, route en couleurs : aube-2 |
| 6 | 5 | 300 | 200 |  |  | 1 050 | 6 | 8 | repoussée | 1 | habitant : sacha, habitant : marthe, Effacé : aube-1, infirmerie 1, village : maison, trouvaille de marees-1, 1 |
| 7 | 5 | 400 | 230 | 100 |  | 1 120 | 7 | 8 | repoussée | 1 | renard 1, trouvaille de marees-1, 2, page 1 |
| 8 | 5 | 300 | 250 |  |  | 1 170 | 8 | 8 | repoussée | 2 | voyageur 5, il reste, marche 1, trouvaille de marees-1, 3 |
| 9 | 5 | 360 | 580 | 100 | 48 | 802 | 9 | 8 | bien défendu, 1 à réparer | 1 | tour 2, route en couleurs : marees-1 |
| 10 | 5 | 340 | 620 |  |  | 522 | 10 | 8 | repoussée | 2 | page 2, auberge 2, trouvaille de marees-2, 1, trouvaille de marees-2, 2 |
| 11 | 5 | 340 | 620 | 100 | 71 | 71 | 11 | 9 | battu, 2 à réparer | 1 | renard 2, trouvaille de marees-2, 3, village : tour |
| 12 | 5 | 340 |  |  |  | 411 | 11 | 9 | repoussée | 1 | page 3 |
| 13 | 5 | 340 |  |  | 103 | 648 | 11 | 9 | battu, 2 à réparer | 2 | voyageur 6, une rumeur, route en couleurs : marees-2 |
| 14 | 5 | 340 | 650 | 100 |  | 238 | 12 | 9 | repoussée | 1 | remparts 2, trouvaille de forge-1, 1, page 4 |
| 15 | 5 | 360 |  |  |  | 598 | 12 | 9 | repoussée | 2 |  |
| 16 | 5 | 300 | 670 |  |  | 228 | 13 | 9 | repoussée | 1 | infirmerie 2, trouvaille de forge-1, 2 |
| 17 | 5 | 380 |  |  | 40 | 568 | 13 | 9 | battu, 1 à réparer | 2 | trouvaille de forge-1, 3, page 5 |
| 18 | 5 | 280 | 700 |  | 65 | 83 | 14 | 9 | battu, 1 à réparer | 1 | ecurie 2, voyageur 7, route en couleurs : forge-1 |
| 19 | 5 | 400 |  | 100 |  | 383 | 14 | 10 | repoussée | 2 | trouvaille de forge-2, 1, page 6, village : fete, trouvaille de forge-2, 2 |
| 20 | 5 | 280 |  |  | 65 | 598 | 14 | 10 | battu, 1 à réparer | 1 | trouvaille de forge-2, 3 |
| 21 | 5 | 360 | 720 | 100 | 65 | 73 | 15 | 10 | bien défendu, 1 à réparer | 1 | marche 2, voyageur 8 |
| 22 | 5 | 300 |  |  |  | 373 | 15 | 10 | repoussée | 2 | voyageur 9, une rumeur, voyageur 10, il reste |
| 23 | 5 | 360 |  |  |  | 733 | 15 | 10 | repoussée | 1 | voyageur 11 |
| 24 | 5 | 300 | 740 | 100 |  | 193 | 16 | 10 | repoussée | 1 | forge 2, route en couleurs : forge-2 |
| 25 | 5 | 340 |  |  | 130 | 403 | 16 | 10 | battu, 2 à réparer | 2 | voyageur 12, une rumeur |
| 26 | 5 | 300 |  |  |  | 703 | 16 | 10 | repoussée | 1 | voyageur 13 |
| 27 | 5 | 360 | 1030 |  |  | 33 | 17 | 10 | repoussée | 2 | renard 3, voyageur 14 |
| 28 | 5 | 300 |  | 100 |  | 233 | 17 | 10 | repoussée | 1 | trouvaille de aurores-1, 1 |
| 29 | 5 | 360 |  |  | 65 | 528 | 17 | 10 | bien défendu, 1 à réparer | 1 | trouvaille de aurores-1, 2 |
| 30 | 5 | 280 |  |  | 130 | 678 | 17 | 10 | battu, 2 à réparer | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 31 | 5 | 360 |  |  |  | 1 038 | 17 | 10 | repoussée | 1 | voyageur 16 |
| 32 | 5 | 300 | 1060 | 100 |  | 178 | 18 | 10 | repoussée | 2 | voyageur 17, auberge 3 |
| 33 | 5 | 360 |  |  | 65 | 473 | 18 | 10 | bien défendu, 1 à réparer | 1 | trouvaille de aurores-2, 1 |
| 34 | 5 | 300 |  |  |  | 773 | 18 | 10 | repoussée | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 35 | 5 | 360 | 1080 |  |  | 53 | 19 | 10 | repoussée | 1 | voyageur 18, une rumeur, infirmerie 3 |
| 36 | 5 | 300 |  | 100 |  | 253 | 19 | 10 | repoussée | 1 |  |
| 37 | 5 | 360 |  |  | 50 | 563 | 19 | 10 | bien défendu, 1 à réparer | 2 | voyageur 19, voyageur 20, il reste, route en couleurs : aurores-2 |
| 38 | 5 | 280 |  |  | 100 | 743 | 19 | 10 | battu, 2 à réparer | 1 |  |
| 39 | 5 | 360 | 1100 |  |  | 3 | 20 | 10 | repoussée | 2 | tour 3, trouvaille de aube-1, 3 |
| 40 | 5 | 300 |  | 200 |  | 103 | 20 | 10 | repoussée | 1 |  |
| 41 | 5 | 360 |  |  | 25 | 438 | 20 | 10 | bien défendu, 1 à réparer | 1 |  |
| 42 | 5 | 300 |  |  |  | 738 | 20 | 10 | repoussée | 2 | trouvaille de aube-2, 1, trouvaille de aube-2, 2 |
| 43 | 5 | 360 |  |  |  | 1 098 | 20 | 10 | repoussée | 1 |  |
| 44 | 5 | 300 | 1130 |  |  | 268 | 21 | 10 | repoussée | 2 | marche 3 |
| 45 | 5 | 360 |  |  | 70 | 558 | 21 | 10 | bien défendu, 1 à réparer | 1 |  |
| 46 | 5 | 300 |  |  |  | 858 | 21 | 10 | repoussée | 1 |  |
| 47 | 5 | 360 | 1150 |  |  | 68 | 22 | 10 | repoussée | 2 | ecurie 3 |
| 48 | 5 | 300 |  | 140 |  | 228 | 22 | 10 | repoussée | 1 |  |
| 49 | 5 | 360 |  |  | 45 | 543 | 22 | 10 | bien défendu, 1 à réparer | 2 |  |
| 50 | 5 | 300 |  |  |  | 843 | 22 | 10 | repoussée | 1 |  |
| 51 | 5 | 360 |  |  |  | 1 203 | 22 | 10 | repoussée | 1 |  |
| 52 | 5 | 300 | 1270 | 140 |  | 93 | 23 | 10 | repoussée | 2 | remparts 3 |

## Sept séances (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 7 | 280 | 70 |  | 100 | 310 | 1 | 5 | battu, 2 à réparer | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, village : jardin, voyageur 1, Effacé : aube-2 |
| 2 | 7 | 300 | 110 |  |  | 500 | 2 | 6 | repoussée | 2 | habitant : tomaz, remparts 1, trouvaille de aube-1, 1, village : ponton, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 3 | 7 | 360 | 130 |  |  | 730 | 3 | 6 | repoussée | 1 | auberge 1, l'aventurier, habitant : perrine, voyageur 2 |
| 4 | 7 | 300 | 160 |  | 60 | 810 | 4 | 7 | bien défendu, 1 à réparer | 2 | village : four, habitant : gil, habitant : lison, voyageur 3, une rumeur, forge 1, habitant : ilde, Effacé : geant |
| 5 | 7 | 340 | 180 |  | 60 | 910 | 5 | 8 | battu, 1 à réparer | 2 | habitant : anselme, ecurie 1, habitant : sacha, voyageur 4, route en couleurs : aube-2, village : maison, Effacé : aube-1, trouvaille de marees-1, 1 |
| 6 | 7 | 300 | 200 |  |  | 1 010 | 6 | 8 | repoussée | 1 | habitant : marthe, infirmerie 1, trouvaille de marees-1, 2 |
| 7 | 7 | 400 | 230 | 100 |  | 1 080 | 7 | 8 | repoussée | 2 | renard 1, voyageur 5, il reste, page 1, trouvaille de marees-1, 3 |
| 8 | 7 | 300 | 250 |  | 23 | 1 107 | 8 | 9 | bien défendu, 1 à réparer | 1 | marche 1, route en couleurs : marees-1, village : tour |
| 9 | 7 | 360 | 580 | 100 |  | 787 | 9 | 9 | repoussée | 2 | trouvaille de marees-2, 1, tour 2, trouvaille de marees-2, 2 |
| 10 | 7 | 320 | 620 |  | 96 | 391 | 10 | 9 | battu, 2 à réparer | 2 | page 2, auberge 2, trouvaille de marees-2, 3 |
| 11 | 7 | 360 | 620 | 100 |  | 31 | 11 | 9 | repoussée | 1 | renard 2 |
| 12 | 7 | 320 |  |  | 103 | 248 | 11 | 9 | battu, 2 à réparer | 2 | voyageur 6, une rumeur, route en couleurs : marees-2, page 3, trouvaille de forge-1, 1 |
| 13 | 7 | 360 |  |  |  | 608 | 11 | 9 | repoussée | 1 |  |
| 14 | 7 | 340 | 650 | 100 |  | 198 | 12 | 10 | repoussée | 2 | remparts 2, village : fete, page 4, trouvaille de forge-1, 2 |
| 15 | 7 | 360 |  |  |  | 558 | 12 | 10 | repoussée | 2 | trouvaille de forge-1, 3 |
| 16 | 7 | 280 | 670 |  | 40 | 128 | 13 | 10 | battu, 1 à réparer | 1 | infirmerie 2, voyageur 7, route en couleurs : forge-1 |
| 17 | 7 | 380 |  |  | 65 | 443 | 13 | 10 | battu, 1 à réparer | 2 | trouvaille de forge-2, 1, page 5, trouvaille de forge-2, 2 |
| 18 | 7 | 300 | 700 |  |  | 43 | 14 | 10 | repoussée | 1 | trouvaille de forge-2, 3, ecurie 2 |
| 19 | 7 | 380 |  | 100 | 65 | 258 | 14 | 10 | battu, 1 à réparer | 2 | voyageur 8, page 6, voyageur 9, une rumeur |
| 20 | 7 | 300 |  |  | 65 | 493 | 14 | 10 | bien défendu, 1 à réparer | 2 | voyageur 10, il reste, voyageur 11 |
| 21 | 7 | 360 | 720 | 100 |  | 33 | 15 | 10 | repoussée | 1 | marche 2, route en couleurs : forge-2 |
| 22 | 7 | 300 |  |  |  | 333 | 15 | 10 | repoussée | 2 | voyageur 12, une rumeur |
| 23 | 7 | 360 |  |  |  | 693 | 15 | 10 | repoussée | 1 | voyageur 13 |
| 24 | 7 | 280 | 740 | 100 | 130 | 3 | 16 | 10 | battu, 2 à réparer | 2 | forge 2, voyageur 14 |
| 25 | 7 | 360 |  |  |  | 363 | 16 | 10 | repoussée | 2 | trouvaille de aurores-1, 1, trouvaille de aurores-1, 2 |
| 26 | 7 | 300 |  |  |  | 663 | 16 | 10 | repoussée | 1 | trouvaille de aurores-1, 3 |
| 27 | 7 | 360 |  |  |  | 1 023 | 16 | 10 | repoussée | 2 | voyageur 15, il reste, une rumeur, route en couleurs : aurores-1, voyageur 16 |
| 28 | 7 | 300 | 1030 | 100 | 65 | 128 | 17 | 10 | bien défendu, 1 à réparer | 1 | renard 3, voyageur 17 |
| 29 | 7 | 340 |  |  | 130 | 338 | 17 | 10 | battu, 2 à réparer | 2 | trouvaille de aurores-2, 1 |
| 30 | 7 | 300 |  |  |  | 638 | 17 | 10 | repoussée | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 31 | 7 | 360 |  |  |  | 998 | 17 | 10 | repoussée | 1 | voyageur 18, une rumeur |
| 32 | 7 | 300 | 1060 | 100 | 65 | 73 | 18 | 10 | bien défendu, 1 à réparer | 2 | auberge 3, voyageur 19 |
| 33 | 7 | 360 |  |  |  | 433 | 18 | 10 | repoussée | 1 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 34 | 7 | 300 |  |  |  | 733 | 18 | 10 | repoussée | 2 |  |
| 35 | 7 | 360 | 1080 |  |  | 13 | 19 | 10 | repoussée | 2 | trouvaille de aube-1, 3, infirmerie 3 |
| 36 | 7 | 300 |  | 100 | 25 | 188 | 19 | 10 | bien défendu, 1 à réparer | 1 |  |
| 37 | 7 | 340 |  |  | 100 | 428 | 19 | 10 | battu, 2 à réparer | 2 | trouvaille de aube-2, 1, trouvaille de aube-2, 2 |
| 38 | 7 | 300 |  |  |  | 728 | 19 | 10 | repoussée | 1 |  |
| 39 | 7 | 360 |  |  |  | 1 088 | 19 | 10 | repoussée | 2 |  |
| 40 | 7 | 300 | 1100 | 200 | 50 | 38 | 20 | 10 | bien défendu, 1 à réparer | 2 | tour 3 |
| 41 | 7 | 360 |  |  |  | 398 | 20 | 10 | repoussée | 1 |  |
| 42 | 7 | 300 |  |  |  | 698 | 20 | 10 | repoussée | 2 |  |
| 43 | 7 | 360 |  |  |  | 1 058 | 20 | 10 | repoussée | 1 |  |
| 44 | 7 | 300 | 1130 |  | 45 | 183 | 21 | 10 | bien défendu, 1 à réparer | 2 | marche 3 |
| 45 | 7 | 360 |  |  |  | 543 | 21 | 10 | repoussée | 2 |  |
| 46 | 7 | 300 |  |  |  | 843 | 21 | 10 | repoussée | 1 |  |
| 47 | 7 | 360 | 1150 |  |  | 53 | 22 | 10 | repoussée | 2 | ecurie 3 |
| 48 | 7 | 300 |  | 140 | 45 | 168 | 22 | 10 | bien défendu, 1 à réparer | 1 |  |
| 49 | 7 | 360 |  |  |  | 528 | 22 | 10 | repoussée | 2 |  |
| 50 | 7 | 300 |  |  |  | 828 | 22 | 10 | repoussée | 2 |  |
| 51 | 7 | 360 |  |  |  | 1 188 | 22 | 10 | repoussée | 1 |  |
| 52 | 7 | 300 | 1270 | 140 | 45 | 33 | 23 | 10 | bien défendu, 1 à réparer | 2 | remparts 3 |

## Irrégulier, 0 à 4 séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2 | 200 | 70 |  |  | 330 | 1 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 480 | 2 | 5 | repoussée | 1 | remparts 1, village : jardin, trouvaille de aube-1, 1, Effacé : aube-2 |
| 3 | 4 | 340 | 130 |  |  | 690 | 3 | 5 | repoussée | 1 | habitant : tomaz, auberge 1, l'aventurier, trouvaille de aube-1, 2, route en couleurs : aube-1, Effacé : aube-3 |
| 4 | 1 | 120 | 160 |  |  | 650 | 4 | 5 |  | 1 | forge 1, voyageur 2 |
| 5 | 0 | 0 |  |  |  | 650 | 4 | 5 |  | 1 | voyageur 3, une rumeur |
| 6 | 2 | 220 | 180 |  |  | 690 | 5 | 6 | repoussée | 1 | village : ponton, habitant : perrine, habitant : gil, ecurie 1 |
| 7 | 3 | 320 | 200 |  | 48 | 762 | 6 | 7 | bien défendu, 1 à réparer | 1 | infirmerie 1, village : four, habitant : lison, habitant : anselme, voyageur 4, route en couleurs : aube-2, Effacé : geant |
| 8 | 3 | 300 | 230 | 100 | 48 | 684 | 7 | 7 | battu, 1 à réparer | 2 | trouvaille de marees-1, 1, renard 1, habitant : ilde, Effacé : aube-1, trouvaille de marees-1, 2 |
| 9 | 1 | 120 | 250 |  |  | 554 | 8 | 7 |  | 1 | habitant : marthe, marche 1, voyageur 5, il reste |
| 10 | 1 | 120 | 580 |  |  | 94 | 9 | 7 |  | 1 | tour 2, trouvaille de marees-1, 3 |
| 11 | 1 | 140 |  | 100 |  | 134 | 9 | 7 | repoussée | 1 | route en couleurs : marees-1 |
| 12 | 2 | 260 |  |  |  | 394 | 9 | 7 |  | 1 | habitant : sacha, trouvaille de marees-2, 1 |
| 13 | 2 | 320 | 620 |  |  | 94 | 10 | 8 | repoussée | 1 | page 1, auberge 2, village : maison, trouvaille de marees-2, 2 |
| 14 | 3 | 260 |  |  | 23 | 331 | 10 | 8 | bien défendu, 1 à réparer | 1 | trouvaille de marees-2, 3 |
| 15 | 3 | 300 |  |  | 71 | 560 | 10 | 8 | battu, 2 à réparer | 1 |  |
| 16 | 4 | 280 | 620 | 100 |  | 120 | 11 | 8 | repoussée | 1 | renard 2 |
| 17 | 1 | 180 |  |  |  | 300 | 11 | 8 | repoussée | 1 | voyageur 6, une rumeur, route en couleurs : marees-2, page 2 |
| 18 | 0 | 0 |  |  |  | 300 | 11 | 8 |  | 1 | trouvaille de forge-1, 1 |
| 19 | 1 | 180 |  |  |  | 480 | 11 | 8 |  | 1 |  |
| 20 | 3 | 320 | 650 |  | 55 | 95 | 12 | 8 | bien défendu, 1 à réparer | 1 | remparts 2 |
| 21 | 3 | 240 |  | 100 | 48 | 187 | 12 | 8 | battu, 1 à réparer | 2 | trouvaille de forge-1, 2, trouvaille de forge-1, 3 |
| 22 | 1 | 120 |  |  |  | 307 | 12 | 8 |  | 1 |  |
| 23 | 3 | 380 | 670 |  |  | 17 | 13 | 8 | repoussée | 1 | voyageur 7, route en couleurs : forge-1, infirmerie 2 |
| 24 | 3 | 300 |  |  |  | 317 | 13 | 8 | repoussée | 1 | page 3, trouvaille de forge-2, 1 |
| 25 | 1 | 120 |  |  | 65 | 372 | 13 | 8 | battu, 1 à réparer | 1 | trouvaille de forge-2, 2 |
| 26 | 1 | 120 |  |  |  | 492 | 13 | 8 |  | 1 | trouvaille de forge-2, 3 |
| 27 | 1 | 120 |  |  |  | 612 | 13 | 8 |  | 1 | voyageur 8 |
| 28 | 0 | 0 |  |  |  | 612 | 13 | 8 |  | 1 | voyageur 9, une rumeur |
| 29 | 0 | 0 |  |  |  | 612 | 13 | 8 |  | 1 | voyageur 10, il reste |
| 30 | 2 | 320 | 700 | 100 | 65 | 67 | 14 | 9 | battu, 1 à réparer | 1 | ecurie 2, village : tour, voyageur 11 |
| 31 | 4 | 260 |  |  | 65 | 262 | 14 | 9 | battu, 1 à réparer | 1 | route en couleurs : forge-2 |
| 32 | 4 | 380 |  |  |  | 642 | 14 | 9 | repoussée | 2 | page 4, voyageur 12, une rumeur |
| 33 | 4 | 260 | 720 |  | 130 | 52 | 15 | 9 | battu, 2 à réparer | 1 | marche 2, voyageur 13 |
| 34 | 2 | 220 |  | 100 |  | 172 | 15 | 9 | repoussée | 1 |  |
| 35 | 3 | 320 |  |  |  | 492 | 15 | 9 | repoussée | 1 | voyageur 14 |
| 36 | 3 | 300 | 740 |  |  | 52 | 16 | 9 | repoussée | 2 | trouvaille de aurores-1, 1, page 5, forge 2, trouvaille de aurores-1, 2 |
| 37 | 2 | 200 |  | 100 |  | 152 | 16 | 9 |  | 1 | trouvaille de aurores-1, 3 |
| 38 | 1 | 200 |  |  | 65 | 287 | 16 | 9 | bien défendu, 1 à réparer | 1 | voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 39 | 1 | 120 |  |  |  | 407 | 16 | 9 |  | 1 | voyageur 16 |
| 40 | 3 | 320 |  |  |  | 727 | 16 | 9 | repoussée | 1 | voyageur 17 |
| 41 | 1 | 120 |  |  |  | 847 | 16 | 9 |  | 1 |  |
| 42 | 2 | 320 | 1030 | 100 |  | 37 | 17 | 9 | repoussée | 1 | trouvaille de aurores-2, 1, page 6, renard 3 |
| 43 | 2 | 280 |  |  |  | 317 | 17 | 9 | repoussée | 1 | trouvaille de aurores-2, 2 |
| 44 | 4 | 280 |  |  | 65 | 532 | 17 | 9 | bien défendu, 1 à réparer | 1 | trouvaille de aurores-2, 3 |
| 45 | 3 | 320 |  |  |  | 852 | 17 | 9 | repoussée | 2 | voyageur 18, une rumeur |
| 46 | 4 | 280 | 1060 |  |  | 72 | 18 | 10 | repoussée | 1 | village : fete, voyageur 19, auberge 3 |
| 47 | 2 | 200 |  | 100 |  | 172 | 18 | 10 |  | 1 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 48 | 4 | 340 |  |  |  | 512 | 18 | 10 | repoussée | 2 |  |
| 49 | 3 | 320 |  |  | 65 | 767 | 18 | 10 | bien défendu, 1 à réparer | 1 | trouvaille de aube-1, 3 |
| 50 | 4 | 280 |  |  |  | 1 047 | 18 | 10 | repoussée | 1 |  |
| 51 | 2 | 220 | 1080 | 100 |  | 87 | 19 | 10 | repoussée | 1 | infirmerie 3 |
| 52 | 3 | 320 |  |  |  | 407 | 19 | 10 | repoussée | 2 | trouvaille de aube-2, 1, trouvaille de aube-2, 2 |

## Trois séances, arrêt de 8 semaines, sans bouton pause

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  | 60 | 830 | 5 | 7 | bien défendu, 1 à réparer | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 950 | 6 | 7 | repoussée | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 880 | 7 | 7 | repoussée | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 950 | 8 | 7 | repoussée | 1 | marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 48 | 522 | 9 | 8 | bien défendu, 1 à réparer | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 222 | 10 | 8 | repoussée | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 482 | 10 | 8 | repoussée | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 620 | 100 |  | 82 | 11 | 8 | repoussée | 1 | trouvaille de marees-2, 2, renard 2 |
| 13 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | trouvaille de marees-2, 3 |
| 14 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 |  |
| 15 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 |  |
| 16 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | route en couleurs : marees-2 |
| 17 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | trouvaille de forge-1, 1 |
| 18 | 0 | 0 |  |  |  | 82 | 11 | 8 |  |  |  |
| 19 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | voyageur 6, une rumeur |
| 20 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 |  |
| 21 | 3 | 280 |  |  | 103 | 259 | 11 | 8 | battu, 2 à réparer | 1 | page 2 |
| 22 | 3 | 320 |  |  |  | 579 | 11 | 8 | repoussée | 2 | trouvaille de forge-1, 2, trouvaille de forge-1, 3 |
| 23 | 3 | 320 | 650 | 100 |  | 149 | 12 | 8 | repoussée | 1 | remparts 2, voyageur 7, route en couleurs : forge-1 |
| 24 | 3 | 260 |  |  |  | 409 | 12 | 8 | repoussée | 1 | trouvaille de forge-2, 1 |
| 25 | 3 | 340 |  |  | 80 | 669 | 12 | 8 | battu, 1 à réparer | 1 | page 3, trouvaille de forge-2, 2 |
| 26 | 3 | 260 | 670 |  |  | 259 | 13 | 8 | repoussée | 1 | infirmerie 2, trouvaille de forge-2, 3 |
| 27 | 3 | 320 |  |  |  | 579 | 13 | 9 | repoussée | 1 | village : tour, voyageur 8 |
| 28 | 3 | 260 | 700 | 100 |  | 39 | 14 | 9 | repoussée | 2 | voyageur 9, une rumeur, ecurie 2, voyageur 10, il reste |
| 29 | 3 | 360 |  |  | 65 | 334 | 14 | 9 | bien défendu, 1 à réparer | 1 | page 4, voyageur 11 |
| 30 | 3 | 260 |  |  |  | 594 | 14 | 9 | repoussée | 1 | route en couleurs : forge-2 |
| 31 | 3 | 320 | 720 | 100 |  | 94 | 15 | 9 | repoussée | 1 | marche 2 |
| 32 | 3 | 240 |  |  | 104 | 230 | 15 | 9 | battu, 2 à réparer | 2 | voyageur 12, une rumeur, voyageur 13 |
| 33 | 3 | 340 |  |  | 130 | 440 | 15 | 9 | battu, 2 à réparer | 1 | page 5 |
| 34 | 3 | 260 |  |  |  | 700 | 15 | 9 | repoussée | 1 | voyageur 14 |
| 35 | 3 | 320 | 740 | 100 |  | 180 | 16 | 9 | repoussée | 1 | forge 2, trouvaille de aurores-1, 1 |
| 36 | 3 | 260 |  |  |  | 440 | 16 | 9 | repoussée | 1 | trouvaille de aurores-1, 2 |
| 37 | 3 | 360 |  |  | 65 | 735 | 16 | 9 | bien défendu, 1 à réparer | 2 | trouvaille de aurores-1, 3, page 6, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 38 | 3 | 240 |  |  | 130 | 845 | 16 | 9 | battu, 2 à réparer | 1 | voyageur 16 |
| 39 | 3 | 320 | 1030 | 100 |  | 35 | 17 | 9 | repoussée | 1 | voyageur 17, renard 3 |
| 40 | 3 | 260 |  |  |  | 295 | 17 | 10 | repoussée | 1 | village : fete |
| 41 | 3 | 320 |  |  | 65 | 550 | 17 | 10 | bien défendu, 1 à réparer | 2 | trouvaille de aurores-2, 1, trouvaille de aurores-2, 2 |
| 42 | 3 | 260 |  |  |  | 810 | 17 | 10 | repoussée | 1 | trouvaille de aurores-2, 3 |
| 43 | 3 | 320 | 1060 |  |  | 70 | 18 | 10 | repoussée | 1 | voyageur 18, une rumeur, auberge 3 |
| 44 | 3 | 260 |  | 100 |  | 230 | 18 | 10 | repoussée | 1 |  |
| 45 | 3 | 320 |  |  | 65 | 485 | 18 | 10 | bien défendu, 1 à réparer | 2 | voyageur 19, voyageur 20, il reste, route en couleurs : aurores-2 |
| 46 | 3 | 260 |  |  |  | 745 | 18 | 10 | repoussée | 1 |  |
| 47 | 3 | 300 |  |  | 156 | 889 | 18 | 10 | battu, 2 à réparer | 1 |  |
| 48 | 3 | 260 | 1080 |  |  | 69 | 19 | 10 | repoussée | 1 | trouvaille de aube-1, 3, infirmerie 3 |
| 49 | 3 | 320 |  | 100 | 25 | 264 | 19 | 10 | bien défendu, 1 à réparer | 2 |  |
| 50 | 3 | 260 |  |  |  | 524 | 19 | 10 | repoussée | 1 | trouvaille de aube-2, 1 |
| 51 | 3 | 320 |  |  |  | 844 | 19 | 10 | repoussée | 1 | trouvaille de aube-2, 2 |
| 52 | 3 | 260 | 1100 |  |  | 4 | 20 | 10 | repoussée | 1 | tour 3 |

## Le même arrêt, avec le bouton pause

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  | 60 | 830 | 5 | 7 | bien défendu, 1 à réparer | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 950 | 6 | 7 | repoussée | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 880 | 7 | 7 | repoussée | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 950 | 8 | 7 | repoussée | 1 | marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 48 | 522 | 9 | 8 | bien défendu, 1 à réparer | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 222 | 10 | 8 | repoussée | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 482 | 10 | 8 | repoussée | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 620 | 100 |  | 82 | 11 | 8 | repoussée | 1 | trouvaille de marees-2, 2, renard 2 |
| 13 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | trouvaille de marees-2, 3 |
| 14 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 |  |
| 15 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 |  |
| 16 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | route en couleurs : marees-2 |
| 17 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | trouvaille de forge-1, 1 |
| 18 | 0 | 0 |  |  |  | 82 | 11 | 8 |  |  |  |
| 19 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 | voyageur 6, une rumeur |
| 20 | 0 | 0 |  |  |  | 82 | 11 | 8 |  | 1 |  |
| 21 | 3 | 280 |  |  | 103 | 259 | 11 | 8 | battu, 2 à réparer | 1 | page 2 |
| 22 | 3 | 320 |  |  |  | 579 | 11 | 8 | repoussée | 2 | trouvaille de forge-1, 2, trouvaille de forge-1, 3 |
| 23 | 3 | 260 | 650 | 100 |  | 89 | 12 | 8 | repoussée | 1 | remparts 2, voyageur 7, route en couleurs : forge-1 |
| 24 | 3 | 320 |  |  |  | 409 | 12 | 8 | repoussée | 1 | trouvaille de forge-2, 1 |
| 25 | 3 | 280 |  |  | 80 | 609 | 12 | 8 | battu, 1 à réparer | 1 | page 3, trouvaille de forge-2, 2 |
| 26 | 3 | 320 | 670 |  |  | 259 | 13 | 8 | repoussée | 1 | infirmerie 2, trouvaille de forge-2, 3 |
| 27 | 3 | 260 |  |  |  | 519 | 13 | 9 | repoussée | 1 | village : tour, voyageur 8 |
| 28 | 3 | 320 | 700 | 100 |  | 39 | 14 | 9 | repoussée | 2 | voyageur 9, une rumeur, ecurie 2, voyageur 10, il reste |
| 29 | 3 | 300 |  |  | 65 | 274 | 14 | 9 | bien défendu, 1 à réparer | 1 | page 4, voyageur 11 |
| 30 | 3 | 320 |  |  |  | 594 | 14 | 9 | repoussée | 1 | route en couleurs : forge-2 |
| 31 | 3 | 260 | 720 | 100 |  | 34 | 15 | 9 | repoussée | 1 | marche 2 |
| 32 | 3 | 300 |  |  | 104 | 230 | 15 | 9 | battu, 2 à réparer | 2 | voyageur 12, une rumeur, voyageur 13 |
| 33 | 3 | 280 |  |  | 130 | 380 | 15 | 9 | battu, 2 à réparer | 1 | page 5 |
| 34 | 3 | 320 |  |  |  | 700 | 15 | 9 | repoussée | 1 | voyageur 14 |
| 35 | 3 | 260 | 740 | 100 |  | 120 | 16 | 9 | repoussée | 1 | forge 2, trouvaille de aurores-1, 1 |
| 36 | 3 | 320 |  |  |  | 440 | 16 | 9 | repoussée | 1 | trouvaille de aurores-1, 2 |
| 37 | 3 | 300 |  |  | 65 | 675 | 16 | 9 | bien défendu, 1 à réparer | 2 | trouvaille de aurores-1, 3, page 6, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 38 | 3 | 300 |  |  | 130 | 845 | 16 | 9 | battu, 2 à réparer | 1 | voyageur 16 |
| 39 | 3 | 260 | 1030 |  |  | 75 | 17 | 9 | repoussée | 1 | voyageur 17, renard 3 |
| 40 | 3 | 320 |  | 100 |  | 295 | 17 | 10 | repoussée | 1 | village : fete |
| 41 | 3 | 260 |  |  | 65 | 490 | 17 | 10 | bien défendu, 1 à réparer | 2 | trouvaille de aurores-2, 1, trouvaille de aurores-2, 2 |
| 42 | 3 | 320 |  |  |  | 810 | 17 | 10 | repoussée | 1 | trouvaille de aurores-2, 3 |
| 43 | 3 | 260 | 1060 |  |  | 10 | 18 | 10 | repoussée | 1 | voyageur 18, une rumeur, auberge 3 |
| 44 | 3 | 320 |  | 100 |  | 230 | 18 | 10 | repoussée | 1 |  |
| 45 | 3 | 260 |  |  | 65 | 425 | 18 | 10 | bien défendu, 1 à réparer | 2 | voyageur 19, voyageur 20, il reste, route en couleurs : aurores-2 |
| 46 | 3 | 320 |  |  |  | 745 | 18 | 10 | repoussée | 1 |  |
| 47 | 3 | 240 |  |  | 156 | 829 | 18 | 10 | battu, 2 à réparer | 1 |  |
| 48 | 3 | 320 | 1080 |  |  | 69 | 19 | 10 | repoussée | 1 | trouvaille de aube-1, 3, infirmerie 3 |
| 49 | 3 | 260 |  | 100 | 25 | 204 | 19 | 10 | bien défendu, 1 à réparer | 2 |  |
| 50 | 3 | 320 |  |  |  | 524 | 19 | 10 | repoussée | 1 | trouvaille de aube-2, 1 |
| 51 | 3 | 260 |  |  |  | 784 | 19 | 10 | repoussée | 1 | trouvaille de aube-2, 2 |
| 52 | 3 | 320 | 1100 |  |  | 4 | 20 | 10 | repoussée | 1 | tour 3 |

## Trois séances, tout en avatar

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 |  | 300 |  | 140 | 0 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, village : atelier, voyageur 1 |
| 2 | 3 | 240 |  | 300 | 80 | 0 | 0 | 5 | battu, 2 à réparer | 1 | village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 |  | 200 |  | 60 | 0 | 5 | repoussée | 1 | Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 240 |  | 200 | 80 | 20 | 0 | 6 | battu, 2 à réparer | 1 | village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 |  | 200 | 40 | 40 | 0 | 7 | bien défendu, 1 à réparer | 2 | village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 240 |  |  | 80 | 200 | 0 | 7 | battu, 2 à réparer | 1 | habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 240 |  |  | 80 | 360 | 0 | 7 | battu, 2 à réparer | 1 | habitant : marthe, trouvaille de marees-1, 1 |
| 8 | 3 | 240 |  | 400 | 80 | 120 | 0 | 7 | battu, 2 à réparer | 1 | habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 240 |  |  | 40 | 320 | 0 | 8 | battu, 1 à réparer | 1 | village : maison, voyageur 5, il reste |
| 10 | 3 | 260 |  | 450 |  | 130 | 0 | 8 | repoussée | 2 | trouvaille de marees-1, 3, route en couleurs : marees-1 |
| 11 | 3 | 260 |  |  |  | 390 | 0 | 8 | repoussée | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 240 |  |  | 55 | 575 | 0 | 8 | battu, 2 à réparer | 1 | trouvaille de marees-2, 2 |
| 13 | 3 | 240 |  | 600 | 40 | 175 | 0 | 8 | battu, 1 à réparer | 1 | trouvaille de marees-2, 3 |
| 14 | 3 | 240 |  |  | 55 | 360 | 0 | 8 | battu, 2 à réparer | 2 |  |
| 15 | 3 | 260 |  |  |  | 620 | 0 | 8 | repoussée | 1 | voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 240 |  | 700 | 80 | 80 | 0 | 8 | battu, 2 à réparer | 1 | trouvaille de forge-1, 1 |
| 17 | 3 | 260 |  |  | 40 | 300 | 0 | 8 | bien défendu, 1 à réparer | 1 |  |
| 18 | 3 | 240 |  |  | 55 | 485 | 0 | 8 | battu, 2 à réparer | 1 |  |
| 19 | 3 | 240 |  |  | 80 | 645 | 0 | 9 | battu, 2 à réparer | 1 | village : tour, trouvaille de forge-1, 2 |
| 20 | 3 | 240 |  | 800 | 80 | 5 | 0 | 9 | battu, 2 à réparer | 1 | trouvaille de forge-1, 3 |
| 21 | 3 | 260 |  |  | 40 | 225 | 0 | 9 | bien défendu, 1 à réparer | 2 | voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 240 |  |  | 80 | 385 | 0 | 9 | battu, 2 à réparer | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 240 |  |  | 80 | 545 | 0 | 9 | battu, 2 à réparer | 1 | trouvaille de forge-2, 2 |
| 24 | 3 | 240 |  |  | 80 | 705 | 0 | 9 | battu, 2 à réparer | 1 | trouvaille de forge-2, 3 |
| 25 | 3 | 260 |  | 800 | 40 | 125 | 0 | 9 | bien défendu, 1 à réparer | 1 | voyageur 8 |
| 26 | 3 | 240 |  |  | 80 | 285 | 0 | 9 | battu, 2 à réparer | 2 | voyageur 9, une rumeur, voyageur 10, il reste |
| 27 | 3 | 260 |  |  |  | 545 | 0 | 9 | repoussée | 1 | voyageur 11 |
| 28 | 3 | 240 |  |  | 80 | 705 | 0 | 9 | battu, 2 à réparer | 1 | route en couleurs : forge-2 |
| 29 | 3 | 260 |  | 900 | 40 | 25 | 0 | 9 | bien défendu, 1 à réparer | 1 |  |
| 30 | 3 | 240 |  |  | 80 | 185 | 0 | 9 | battu, 2 à réparer | 2 | voyageur 12, une rumeur, voyageur 13 |
| 31 | 3 | 240 |  |  | 80 | 345 | 0 | 9 | battu, 2 à réparer | 1 |  |
| 32 | 3 | 240 |  |  | 80 | 505 | 0 | 10 | battu, 2 à réparer | 1 | village : fete, voyageur 14 |
| 33 | 3 | 240 |  |  | 40 | 705 | 0 | 10 | battu, 1 à réparer | 1 | trouvaille de aurores-1, 1 |
| 34 | 3 | 240 |  |  | 80 | 865 | 0 | 10 | battu, 2 à réparer | 1 | trouvaille de aurores-1, 2 |
| 35 | 3 | 240 |  | 1000 | 80 | 25 | 0 | 10 | battu, 2 à réparer | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 260 |  |  |  | 285 | 0 | 10 | repoussée | 1 | voyageur 16 |
| 37 | 3 | 240 |  |  | 40 | 485 | 0 | 10 | battu, 1 à réparer | 1 | voyageur 17 |
| 38 | 3 | 260 |  |  |  | 745 | 0 | 10 | repoussée | 1 |  |
| 39 | 3 | 240 |  |  | 80 | 905 | 0 | 10 | battu, 2 à réparer | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 260 |  | 1000 |  | 165 | 0 | 10 | repoussée | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 41 | 3 | 260 |  |  | 40 | 385 | 0 | 10 | bien défendu, 1 à réparer | 1 | voyageur 18, une rumeur |
| 42 | 3 | 260 |  |  |  | 645 | 0 | 10 | repoussée | 1 |  |
| 43 | 3 | 240 |  |  | 80 | 805 | 0 | 10 | battu, 2 à réparer | 1 | voyageur 19 |
| 44 | 3 | 240 |  |  | 80 | 965 | 0 | 10 | battu, 2 à réparer | 2 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 45 | 3 | 260 |  |  | 40 | 1 185 | 0 | 10 | bien défendu, 1 à réparer | 1 |  |
| 46 | 3 | 260 |  | 1400 |  | 45 | 0 | 10 | repoussée | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 240 |  |  | 55 | 230 | 0 | 10 | battu, 2 à réparer | 2 |  |
| 48 | 3 | 240 |  |  | 80 | 390 | 0 | 10 | battu, 2 à réparer | 1 | trouvaille de aube-2, 1 |
| 49 | 3 | 240 |  |  | 40 | 590 | 0 | 10 | battu, 1 à réparer | 1 | trouvaille de aube-2, 2 |
| 50 | 3 | 240 |  |  | 80 | 750 | 0 | 10 | battu, 2 à réparer | 1 |  |
| 51 | 3 | 260 |  |  |  | 1 010 | 0 | 10 | repoussée | 1 |  |
| 52 | 3 | 240 |  |  | 80 | 1 170 | 0 | 10 | battu, 2 à réparer | 2 |  |

## Déjà avancé : six mois de TITAN, trois séances

Départ : 8 224 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 8 394 | 1 | 8 |  | 1 | habitant : joren, habitant : lison, tour 1, habitant : marthe, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 8 544 | 2 | 9 | repoussée | 1 | remparts 1, village : tour, Effacé : aube-2, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 8 674 | 3 | 9 | repoussée | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 8 834 | 4 | 9 | repoussée | 1 | habitant : gil, forge 1, voyageur 2 |
| 5 | 3 | 240 | 180 |  | 60 | 8 834 | 5 | 9 | battu, 1 à réparer | 2 | ecurie 1, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 8 954 | 6 | 9 | repoussée | 1 | infirmerie 1, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 260 | 230 | 100 |  | 8 884 | 7 | 9 | repoussée | 1 | renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 8 954 | 8 | 10 | repoussée | 1 | village : fete, marche 1, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 580 | 100 | 48 | 8 526 | 9 | 10 | bien défendu, 1 à réparer | 1 | voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 320 | 620 |  |  | 8 226 | 10 | 10 | repoussée | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 260 | 620 | 100 |  | 7 766 | 11 | 10 | repoussée | 1 | renard 2, trouvaille de marees-2, 1 |
| 12 | 3 | 320 | 650 | 100 |  | 7 336 | 12 | 10 | repoussée | 1 | remparts 2, trouvaille de marees-2, 2 |
| 13 | 3 | 300 | 670 |  | 40 | 6 926 | 13 | 10 | bien défendu, 1 à réparer | 1 | infirmerie 2, trouvaille de marees-2, 3, page 2 |
| 14 | 3 | 300 | 700 | 100 | 40 | 6 386 | 14 | 10 | battu, 1 à réparer | 2 | ecurie 2 |
| 15 | 3 | 260 | 720 | 100 |  | 5 826 | 15 | 10 | repoussée | 1 | marche 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 320 | 740 | 100 |  | 5 306 | 16 | 10 | repoussée | 1 | forge 2, trouvaille de forge-1, 1 |
| 17 | 3 | 300 | 1030 | 100 | 91 | 4 385 | 17 | 10 | bien défendu, 1 à réparer | 1 | renard 3, page 3 |
| 18 | 3 | 300 | 1060 | 100 | 105 | 3 420 | 18 | 10 | battu, 2 à réparer | 1 | auberge 3 |
| 19 | 3 | 260 | 1080 | 100 |  | 2 500 | 19 | 10 | repoussée | 1 | infirmerie 3, trouvaille de forge-1, 2 |
| 20 | 3 | 320 | 1100 | 200 |  | 1 520 | 20 | 10 | repoussée | 1 | tour 3, trouvaille de forge-1, 3 |
| 21 | 3 | 300 | 1130 |  | 70 | 620 | 21 | 10 | bien défendu, 1 à réparer | 2 | marche 3, page 4, voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 300 |  |  |  | 920 | 21 | 10 |  | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 240 |  |  | 120 | 1 040 | 21 | 10 | battu, 2 à réparer | 1 | trouvaille de forge-2, 2 |
| 24 | 3 | 320 | 1150 | 140 |  | 70 | 22 | 10 | repoussée | 1 | ecurie 3, trouvaille de forge-2, 3 |
| 25 | 3 | 300 |  |  |  | 370 | 22 | 10 | repoussée | 1 | voyageur 8, page 5.25 |
| 26 | 3 | 300 |  |  |  | 670 | 22 | 10 |  | 2 | voyageur 9, une rumeur, voyageur 10, il reste |
| 27 | 3 | 300 |  |  | 70 | 900 | 22 | 10 | bien défendu, 1 à réparer | 1 | page 6, voyageur 11 |
| 28 | 3 | 320 |  |  |  | 1 220 | 22 | 10 | repoussée | 1 | route en couleurs : forge-2 |
| 29 | 3 | 260 | 1270 | 140 |  | 70 | 23 | 10 | repoussée | 1 | remparts 3 |
| 30 | 3 | 300 |  |  |  | 370 | 23 | 10 |  | 2 | voyageur 12, une rumeur, trouvaille de aurores-1, 1 |
| 31 | 3 | 240 |  |  | 95 | 515 | 23 | 10 | battu, 2 à réparer | 1 |  |
| 32 | 3 | 320 |  |  | 70 | 765 | 23 | 10 | bien défendu, 1 à réparer | 1 | voyageur 13 |
| 33 | 3 | 260 |  |  |  | 1 025 | 23 | 10 | repoussée | 1 | trouvaille de aurores-1, 2 |
| 34 | 3 | 300 | 1300 |  |  | 25 | 24 | 10 |  | 1 | trouvaille de aurores-1, 3, forge 3 |
| 35 | 3 | 260 |  | 140 |  | 145 | 24 | 10 | repoussée | 2 | voyageur 14, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 320 |  | 280 |  | 185 | 24 | 10 | repoussée | 1 | voyageur 16 |
| 37 | 3 | 260 |  | 280 | 70 | 95 | 24 | 10 | bien défendu, 1 à réparer | 1 | voyageur 17 |
| 38 | 3 | 300 |  | 360 |  | 35 | 24 | 10 |  | 1 |  |
| 39 | 3 | 260 |  | 220 |  | 75 | 24 | 10 | repoussée | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 320 |  | 290 |  | 105 | 24 | 10 | repoussée | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 41 | 3 | 260 |  | 220 |  | 145 | 24 | 10 | repoussée | 1 | voyageur 18, une rumeur |
| 42 | 3 | 300 |  | 220 |  | 225 | 24 | 10 |  | 1 |  |
| 43 | 3 | 260 |  | 220 | 45 | 220 | 24 | 10 | bien défendu, 1 à réparer | 1 | voyageur 19 |
| 44 | 3 | 320 |  | 290 |  | 250 | 24 | 10 | repoussée | 2 | voyageur 20, il reste, route en couleurs : aurores-2 |
| 45 | 3 | 240 |  | 400 | 45 | 45 | 24 | 10, abîmé | battu, 2 à réparer | 1 |  |
| 46 | 3 | 300 |  | 220 |  | 125 | 24 | 10 |  | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 260 |  | 290 |  | 95 | 24 | 10 | repoussée | 2 |  |
| 48 | 3 | 320 |  | 290 | 45 | 80 | 24 | 10 | bien défendu, 1 à réparer | 1 | trouvaille de aube-2, 1 |
| 49 | 3 | 260 |  | 290 |  | 50 | 24 | 10 | repoussée | 1 | trouvaille de aube-2, 2 |
| 50 | 3 | 300 |  |  |  | 350 | 24 | 10 |  | 1 |  |
| 51 | 3 | 260 |  | 580 |  | 30 | 24 | 10 | repoussée | 1 |  |
| 52 | 3 | 320 |  |  |  | 350 | 24 | 10 | repoussée | 2 |  |

## Trois séances, mauvaise défense à chaque fois (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 240 | 180 |  | 60 | 810 | 5 | 7 | battu, 1 à réparer | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 300 | 200 |  | 48 | 862 | 6 | 7 | battu, 1 à réparer | 1 | infirmerie 1, habitant : ilde, Effacé : aube-1, voyageur 4, route en couleurs : aube-2 |
| 7 | 3 | 240 | 230 | 100 | 48 | 724 | 7 | 7 | battu, 1 à réparer | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 300 | 250 |  | 96 | 678 | 8 | 7 | battu, 2 à réparer | 1 | marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 280 | 580 | 100 | 48 | 230 | 9 | 8 | battu, 1 à réparer | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 300 |  |  | 96 | 434 | 9 | 8 | battu, 2 à réparer | 2 | trouvaille de marees-1, 3, route en couleurs : marees-1 |
| 11 | 3 | 240 |  |  | 71 | 603 | 9 | 8 | battu, 2 à réparer | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 300 | 620 |  | 96 | 187 | 10 | 8 | battu, 2 à réparer | 1 | auberge 2, trouvaille de marees-2, 2 |
| 13 | 3 | 280 |  |  | 128 | 339 | 10 | 8 | battu, 2 à réparer | 1 | trouvaille de marees-2, 3, page 2 |
| 14 | 3 | 300 |  |  | 71 | 568 | 10 | 8 | battu, 2 à réparer | 2 |  |
| 15 | 3 | 240 | 620 |  | 128 | 60 | 11 | 8 | battu, 2 à réparer | 1 | renard 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 300 |  | 100 | 96 | 164 | 11 | 8 | battu, 2 à réparer | 1 | trouvaille de forge-1, 1 |
| 17 | 3 | 280 |  |  | 160 | 284 | 11 | 8 | battu, 2 à réparer | 1 | page 3 |
| 18 | 3 | 300 |  |  | 103 | 481 | 11 | 8 | battu, 2 à réparer | 1 |  |
| 19 | 3 | 240 |  |  | 128 | 593 | 11 | 9 | battu, 2 à réparer | 1 | village : tour, trouvaille de forge-1, 2 |
| 20 | 3 | 300 | 650 | 100 | 48 | 95 | 12 | 9 | battu, 1 à réparer | 1 | remparts 2, trouvaille de forge-1, 3 |
| 21 | 3 | 280 |  |  | 80 | 295 | 12 | 9 | battu, 1 à réparer | 2 | page 4, voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 300 |  |  | 48 | 547 | 12 | 9 | battu, 1 à réparer | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 240 | 670 |  | 80 | 37 | 13 | 9 | battu, 1 à réparer | 1 | trouvaille de forge-2, 2, infirmerie 2 |
| 24 | 3 | 300 |  |  | 39 | 298 | 13 | 9 | battu, 1 à réparer | 1 | trouvaille de forge-2, 3 |
| 25 | 3 | 280 |  |  | 39 | 539 | 13 | 9 | battu, 1 à réparer | 1 | voyageur 8, page 5 |
| 26 | 3 | 300 | 700 |  | 65 | 74 | 14 | 9 | battu, 1 à réparer | 2 | voyageur 9, une rumeur, ecurie 2, voyageur 10, il reste |
| 27 | 3 | 240 |  | 100 | 65 | 149 | 14 | 9 | battu, 1 à réparer | 1 | voyageur 11 |
| 28 | 3 | 300 |  |  | 39 | 410 | 14 | 9 | battu, 1 à réparer | 1 | route en couleurs : forge-2 |
| 29 | 3 | 280 |  |  | 65 | 625 | 14 | 9 | battu, 1 à réparer | 1 | page 6 |
| 30 | 3 | 300 | 720 | 100 | 104 | 1 | 15 | 9 | battu, 2 à réparer | 2 | voyageur 12, une rumeur, marche 2, voyageur 13 |
| 31 | 3 | 240 |  |  | 104 | 137 | 15 | 9 | battu, 2 à réparer | 1 |  |
| 32 | 3 | 300 |  |  | 130 | 307 | 15 | 10 | battu, 2 à réparer | 1 | village : fete, voyageur 14 |
| 33 | 3 | 240 |  |  | 130 | 417 | 15 | 10 | battu, 2 à réparer | 1 | trouvaille de aurores-1, 1 |
| 34 | 3 | 300 |  |  | 130 | 587 | 15 | 10 | battu, 2 à réparer | 1 | trouvaille de aurores-1, 2 |
| 35 | 3 | 240 |  |  | 130 | 697 | 15 | 10 | battu, 2 à réparer | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 300 | 740 | 100 | 130 | 27 | 16 | 10 | battu, 2 à réparer | 1 | forge 2, voyageur 16 |
| 37 | 3 | 240 |  |  | 130 | 137 | 16 | 10 | battu, 2 à réparer | 1 | voyageur 17 |
| 38 | 3 | 300 |  |  | 130 | 307 | 16 | 10 | battu, 2 à réparer | 1 |  |
| 39 | 3 | 240 |  |  | 130 | 417 | 16 | 10 | battu, 2 à réparer | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 300 |  |  | 130 | 587 | 16 | 10 | battu, 2 à réparer | 2 | trouvaille de aurores-2, 2, trouvaille de aurores-2, 3 |
| 41 | 3 | 240 |  |  | 130 | 697 | 16 | 10 | battu, 2 à réparer | 1 | voyageur 18, une rumeur |
| 42 | 3 | 300 |  |  | 130 | 867 | 16 | 10 | battu, 2 à réparer | 1 |  |
| 43 | 3 | 240 |  |  | 130 | 977 | 16 | 10 | battu, 2 à réparer | 1 | voyageur 19 |
| 44 | 3 | 300 | 1030 | 100 | 130 | 17 | 17 | 10 | battu, 2 à réparer | 2 | voyageur 20, il reste, route en couleurs : aurores-2, renard 3 |
| 45 | 3 | 240 |  |  | 130 | 127 | 17 | 10 | battu, 2 à réparer | 1 |  |
| 46 | 3 | 300 |  |  | 130 | 297 | 17 | 10 | battu, 2 à réparer | 1 | trouvaille de aube-1, 3 |
| 47 | 3 | 240 |  |  | 105 | 432 | 17 | 10 | battu, 2 à réparer | 2 |  |
| 48 | 3 | 300 |  |  | 130 | 602 | 17 | 10 | battu, 2 à réparer | 1 | trouvaille de aube-2, 1 |
| 49 | 3 | 240 |  |  | 156 | 686 | 17 | 10 | battu, 2 à réparer | 1 | trouvaille de aube-2, 2 |
| 50 | 3 | 300 |  |  | 130 | 856 | 17 | 10 | battu, 2 à réparer | 1 |  |
| 51 | 3 | 240 |  |  | 130 | 966 | 17 | 10 | battu, 2 à réparer | 1 |  |
| 52 | 3 | 300 | 1060 |  | 156 | 50 | 18 | 10 | battu, 2 à réparer | 2 | auberge 3 |

## Une séance, mauvaise défense à chaque fois (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 120 | 70 |  |  | 250 | 1 | 3 |  |  | village : puits, habitant : odile, habitant : joren, tour 1 |
| 2 | 1 | 120 | 110 |  |  | 260 | 2 | 4 |  | 2 | village : atelier, voyageur 1, remparts 1, trouvaille de aube-1, 1 |
| 3 | 1 | 120 | 130 |  |  | 250 | 3 | 4 |  | 1 | auberge 1, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 1 | 120 | 160 |  |  | 210 | 4 | 5 |  |  | village : jardin, forge 1 |
| 5 | 1 | 200 | 180 |  |  | 230 | 5 | 5 | repoussée | 2 | voyageur 2, Effacé : aube-2, ecurie 1, voyageur 3, une rumeur |
| 6 | 1 | 120 | 200 |  |  | 150 | 6 | 5 |  | 1 | habitant : tomaz, infirmerie 1 |
| 7 | 1 | 180 | 230 | 100 |  | 0 | 7 | 5 |  | 1 | renard 1, voyageur 4, route en couleurs : aube-2 |
| 8 | 1 | 120 |  |  | 48 | 72 | 7 | 6 | battu, 1 à réparer | 1 | village : ponton, habitant : perrine, habitant : gil, Effacé : aube-3, trouvaille de marees-1, 1 |
| 9 | 1 | 180 | 250 |  |  | 2 | 8 | 6 |  | 1 | marche 1, trouvaille de marees-1, 2 |
| 10 | 1 | 120 |  |  |  | 122 | 8 | 6 |  | 1 | voyageur 5, il reste |
| 11 | 1 | 180 |  |  | 96 | 206 | 8 | 6 | battu, 2 à réparer | 1 | trouvaille de marees-1, 3 |
| 12 | 1 | 120 |  |  |  | 326 | 8 | 7 |  | 1 | village : four, habitant : lison, habitant : anselme, route en couleurs : marees-1 |
| 13 | 1 | 180 |  |  |  | 506 | 8 | 7 |  | 1 | habitant : marthe, trouvaille de marees-2, 1 |
| 14 | 1 | 120 | 580 |  | 23 | 23 | 9 | 7 | battu, 1 à réparer | 1 | habitant : ilde, Effacé : geant, tour 2, trouvaille de marees-2, 2 |
| 15 | 1 | 180 |  | 100 |  | 103 | 9 | 7 |  | 1 | trouvaille de marees-2, 3 |
| 16 | 1 | 120 |  |  |  | 223 | 9 | 7 |  | 1 |  |
| 17 | 1 | 180 |  |  | 71 | 332 | 9 | 7 | battu, 2 à réparer | 1 | Effacé : aube-1 |
| 18 | 1 | 160 |  |  |  | 492 | 9 | 7 |  | 1 | page 1, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 19 | 1 | 180 | 620 |  |  | 52 | 10 | 7 |  | 1 | auberge 2, trouvaille de forge-1, 1 |
| 20 | 1 | 120 |  |  | 96 | 76 | 10 | 7 | battu, 2 à réparer | 1 |  |
| 21 | 1 | 180 |  |  |  | 256 | 10 | 7 |  | 1 | habitant : sacha |
| 22 | 1 | 120 |  |  |  | 376 | 10 | 7 |  | 1 | trouvaille de forge-1, 2 |
| 23 | 1 | 180 |  |  | 103 | 453 | 10 | 7 | battu, 2 à réparer |  |  |
| 24 | 1 | 120 |  |  |  | 573 | 10 | 7 |  | 1 | trouvaille de forge-1, 3 |
| 25 | 1 | 180 | 620 | 100 |  | 33 | 11 | 8 |  | 1 | village : maison, renard 2 |
| 26 | 1 | 120 |  |  | 128 | 25 | 11 | 8 | battu, 2 à réparer | 1 | voyageur 7, route en couleurs : forge-1 |
| 27 | 1 | 180 |  |  |  | 205 | 11 | 8 |  | 1 | trouvaille de forge-2, 1 |
| 28 | 1 | 120 |  |  |  | 325 | 11 | 8 |  | 1 | trouvaille de forge-2, 2 |
| 29 | 1 | 180 |  |  | 96 | 409 | 11 | 8 | battu, 2 à réparer | 2 | trouvaille de forge-2, 3, voyageur 8 |
| 30 | 1 | 160 |  |  |  | 569 | 11 | 8 |  | 1 | page 2, voyageur 9, une rumeur |
| 31 | 1 | 180 | 650 |  |  | 99 | 12 | 8 |  | 1 | remparts 2, voyageur 10, il reste |
| 32 | 1 | 120 |  | 100 | 80 | 39 | 12 | 8 | battu, 1 à réparer | 1 | voyageur 11 |
| 33 | 1 | 180 |  |  |  | 219 | 12 | 8 |  | 1 | route en couleurs : forge-2 |
| 34 | 1 | 120 |  |  |  | 339 | 12 | 8 |  | 1 |  |
| 35 | 1 | 180 |  |  | 80 | 439 | 12 | 8 | battu, 1 à réparer | 1 | voyageur 12, une rumeur |
| 36 | 1 | 120 |  |  |  | 559 | 12 | 8 |  | 1 | voyageur 13 |
| 37 | 1 | 180 | 670 |  |  | 69 | 13 | 8 |  | 1 | infirmerie 2 |
| 38 | 1 | 120 |  |  | 65 | 124 | 13 | 8 | battu, 1 à réparer | 1 | voyageur 14 |
| 39 | 1 | 180 |  |  |  | 304 | 13 | 8 |  | 1 | trouvaille de aurores-1, 1 |
| 40 | 1 | 120 |  |  |  | 424 | 13 | 8 |  | 1 | trouvaille de aurores-1, 2 |
| 41 | 1 | 180 |  |  | 39 | 565 | 13 | 8 | battu, 1 à réparer | 1 | trouvaille de aurores-1, 3 |
| 42 | 1 | 160 | 700 |  |  | 25 | 14 | 8 |  | 1 | page 3, ecurie 2, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 43 | 1 | 180 |  | 100 |  | 105 | 14 | 8 |  | 1 | voyageur 16 |
| 44 | 1 | 120 |  |  | 65 | 160 | 14 | 8 | battu, 1 à réparer | 1 | voyageur 17 |
| 45 | 1 | 180 |  |  |  | 340 | 14 | 8 |  | 1 |  |
| 46 | 1 | 120 |  |  |  | 460 | 14 | 8 |  | 1 | trouvaille de aurores-2, 1 |
| 47 | 1 | 180 |  |  | 65 | 575 | 14 | 8 | battu, 1 à réparer | 1 | trouvaille de aurores-2, 2 |
| 48 | 1 | 120 |  |  |  | 695 | 14 | 8 |  | 1 | trouvaille de aurores-2, 3 |
| 49 | 1 | 180 | 720 | 100 |  | 55 | 15 | 8 |  | 1 | voyageur 18, une rumeur, marche 2 |
| 50 | 1 | 120 |  |  | 65 | 110 | 15 | 8 | battu, 1 à réparer | 1 |  |
| 51 | 1 | 180 |  |  |  | 290 | 15 | 8 |  | 1 | voyageur 19 |
| 52 | 1 | 120 |  |  |  | 410 | 15 | 8 |  | 1 | voyageur 20, il reste, route en couleurs : aurores-2 |

## Trois séances, ne paie jamais une réparation (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Caravane | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 70 |  |  | 370 | 1 | 4 |  | 1 | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, voyageur 1 |
| 2 | 3 | 260 | 110 |  |  | 520 | 2 | 5 | repoussée | 1 | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz, trouvaille de aube-1, 1 |
| 3 | 3 | 260 | 130 |  |  | 650 | 3 | 5 | repoussée | 1 | auberge 1, l'aventurier, Effacé : aube-3, trouvaille de aube-1, 2, route en couleurs : aube-1 |
| 4 | 3 | 320 | 160 |  |  | 810 | 4 | 6 | repoussée | 1 | forge 1, village : ponton, voyageur 2, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 180 |  |  | 890 | 5 | 7, abîmé | bien défendu, 1 à réparer | 2 | ecurie 1, village : four, habitant : lison, habitant : anselme, voyageur 3, une rumeur, Effacé : geant |
| 6 | 3 | 320 | 200 |  |  | 1 010 | 6 | 7 | repoussée | 1 | infirmerie 1, habitant : ilde, voyageur 4, route en couleurs : aube-2, Effacé : aube-1 |
| 7 | 3 | 260 | 230 | 100 |  | 940 | 7 | 7 | repoussée | 1 | habitant : marthe, renard 1, trouvaille de marees-1, 1 |
| 8 | 3 | 320 | 250 |  |  | 1 010 | 8 | 7 | repoussée | 1 | marche 1, habitant : sacha, trouvaille de marees-1, 2 |
| 9 | 3 | 300 | 628 | 100 |  | 582 | 9 | 8, abîmé | bien défendu, 1 à réparer | 1 | village : maison, voyageur 5, il reste, tour 2, page 1 |
| 10 | 3 | 300 | 620 |  |  | 262 | 10 | 8, abîmé | battu, 2 à réparer | 2 | trouvaille de marees-1, 3, auberge 2, route en couleurs : marees-1 |
| 11 | 3 | 240 |  |  |  | 502 | 10 | 8, abîmé |  | 1 | trouvaille de marees-2, 1 |
| 12 | 3 | 240 | 620 | 100 |  | 22 | 11 | 8, abîmé | battu, 2 à réparer | 1 | renard 2, trouvaille de marees-2, 2 |
| 13 | 3 | 240 |  |  |  | 262 | 11 | 8, abîmé |  | 1 | trouvaille de marees-2, 3 |
| 14 | 3 | 320 |  |  |  | 582 | 11 | 8 | repoussée | 2 |  |
| 15 | 3 | 340 | 698 | 100 |  | 124 | 12 | 8, abîmé | battu, 1 à réparer | 1 | remparts 2, page 2, voyageur 6, une rumeur, route en couleurs : marees-2 |
| 16 | 3 | 240 |  |  |  | 364 | 12 | 8, abîmé | battu, 1 à réparer | 1 | trouvaille de forge-1, 1 |
| 17 | 3 | 300 |  |  |  | 664 | 12 | 8, abîmé | battu, 1 à réparer | 1 |  |
| 18 | 3 | 260 | 718 | 100 |  | 106 | 13 | 8 | repoussée | 1 | infirmerie 2 |
| 19 | 3 | 360 |  |  |  | 466 | 13 | 9, abîmé | bien défendu, 1 à réparer | 1 | village : tour, trouvaille de forge-1, 2, page 3 |
| 20 | 3 | 260 |  |  |  | 726 | 13 | 9 | repoussée | 1 | trouvaille de forge-1, 3 |
| 21 | 3 | 320 | 739 |  |  | 307 | 14 | 9 | repoussée | 2 | ecurie 2, voyageur 7, route en couleurs : forge-1 |
| 22 | 3 | 240 |  |  |  | 547 | 14 | 9, abîmé | battu, 1 à réparer | 1 | trouvaille de forge-2, 1 |
| 23 | 3 | 340 | 759 | 100 |  | 28 | 15 | 9, abîmé | battu, 2 à réparer | 1 | marche 2, trouvaille de forge-2, 2, page 4 |
| 24 | 3 | 240 |  |  |  | 268 | 15 | 9, abîmé |  | 1 | trouvaille de forge-2, 3 |
| 25 | 3 | 260 |  |  |  | 528 | 15 | 9 | repoussée | 1 | voyageur 8 |
| 26 | 3 | 320 | 779 |  |  | 69 | 16 | 9 | repoussée | 2 | voyageur 9, une rumeur, forge 2, voyageur 10, il reste |
| 27 | 3 | 260 |  | 100 |  | 229 | 16 | 9 | repoussée | 1 | voyageur 11 |
| 28 | 3 | 360 |  |  |  | 589 | 16 | 9, abîmé | bien défendu, 1 à réparer | 1 | route en couleurs : forge-2, page 5 |
| 29 | 3 | 260 |  |  |  | 849 | 16 | 9 | repoussée | 1 |  |
| 30 | 3 | 320 | 1095 |  |  | 74 | 17 | 9 | repoussée | 2 | voyageur 12, une rumeur, renard 3, voyageur 13 |
| 31 | 3 | 260 |  | 100 |  | 234 | 17 | 9 | repoussée | 1 |  |
| 32 | 3 | 360 |  |  |  | 594 | 17 | 10, abîmé | bien défendu, 1 à réparer | 1 | village : fete, voyageur 14, page 6 |
| 33 | 3 | 260 |  |  |  | 854 | 17 | 10 | repoussée | 1 | trouvaille de aurores-1, 1 |
| 34 | 3 | 320 | 1125 |  |  | 49 | 18 | 10 | repoussée | 1 | trouvaille de aurores-1, 2, auberge 3 |
| 35 | 3 | 240 |  | 200 |  | 89 | 18 | 10, abîmé | battu, 2 à réparer | 2 | trouvaille de aurores-1, 3, voyageur 15, il reste, une rumeur, route en couleurs : aurores-1 |
| 36 | 3 | 240 |  |  |  | 329 | 18 | 10, abîmé |  | 1 | voyageur 16 |
| 37 | 3 | 320 |  |  |  | 649 | 18 | 10, abîmé | bien défendu, 1 à réparer | 1 | voyageur 17 |
| 38 | 3 | 300 |  |  |  | 949 | 18 | 10, abîmé | battu, 2 à réparer | 1 |  |
| 39 | 3 | 240 |  |  |  | 1 189 | 18 | 10, abîmé |  | 1 | trouvaille de aurores-2, 1 |
| 40 | 3 | 260 | 1145 | 100 |  | 204 | 19 | 10 | repoussée | 2 | trouvaille de aurores-2, 2, infirmerie 3, trouvaille de aurores-2, 3 |
| 41 | 3 | 320 |  |  |  | 524 | 19 | 10 | repoussée | 1 | voyageur 18, une rumeur |
| 42 | 3 | 260 |  |  |  | 784 | 19 | 10, abîmé | bien défendu, 1 à réparer | 1 |  |
| 43 | 3 | 320 |  |  |  | 1 104 | 19 | 10 | repoussée | 1 | voyageur 19 |
| 44 | 3 | 240 | 1150 | 100 |  | 94 | 20 | 10 |  | 2 | voyageur 20, il reste, route en couleurs : aurores-2, tour 3 |
| 45 | 3 | 300 |  |  |  | 394 | 20 | 10, abîmé | battu, 2 à réparer | 1 | trouvaille de aube-1, 3 |
| 46 | 3 | 240 |  |  |  | 634 | 20 | 10, abîmé |  | 1 |  |
| 47 | 3 | 240 |  |  |  | 874 | 20 | 10 |  | 2 | trouvaille de aube-2, 1 |
| 48 | 3 | 320 | 1180 |  |  | 14 | 21 | 10 | repoussée | 1 | marche 3 |
| 49 | 3 | 260 |  | 140 |  | 134 | 21 | 10, abîmé | bien défendu, 1 à réparer | 1 | trouvaille de aube-2, 2 |
| 50 | 3 | 300 |  |  |  | 434 | 21 | 10 |  | 1 |  |
| 51 | 3 | 260 |  |  |  | 694 | 21 | 10 | repoussée | 1 |  |
| 52 | 3 | 320 |  |  |  | 1 014 | 21 | 10 | repoussée | 2 |  |
