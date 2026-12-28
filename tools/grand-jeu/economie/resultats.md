# Le grand jeu, l'économie : une année, semaine par semaine

Fichier produit par `node tools/grand-jeu/economie/simulation.mjs --ecrire`, graine 20261228. Ne pas le modifier à la main : un essai compare. Les règles et la lecture
des résultats sont dans `docs/human-design-iii/grand-jeu/economie.md`.

« Gains » compte les séances et les petits compléments. « Travaux » : les niveaux de bâtiments finis, sur 24. « État du village » : les dix états de
`js/core/hameau.js`.

## Le bilan

| Profil | Gains par semaine | Travaux à un an, sur 24 | Village complet | Attaques | Défaites | Réparations, part des gains | Réparation la plus chère | Semaines avec une nouveauté, sur les 12 premières | Solde à un an |
|---|---|---|---|---|---|---|---|---|---|
| Une séance par semaine | 156 | 18 | semaine 92 | 16 | 1 | 0,5 % | 39 | 10 sur 12 | 191 |
| Deux séances | 245 | 22 | semaine 59 | 32 | 1 | 0,4 % | 48 | 12 sur 12 | 722 |
| Trois séances | 289 | 24 | semaine 50 | 46 | 5 | 1,2 % | 48 | 12 sur 12 | 194 |
| Cinq séances | 330 | 24 | semaine 44 | 51 | 7 | 1,4 % | 60 | 12 sur 12 | 116 |
| Sept séances (témoin) | 331 | 24 | semaine 44 | 52 | 7 | 1,4 % | 60 | 12 sur 12 | 136 |
| Irrégulier, 0 à 4 séances | 223 | 21 | semaine 70 | 33 | 4 | 1,3 % | 48 | 11 sur 11 | 544 |
| Trois séances, arrêt de 8 semaines, sans bouton pause | 245 | 22 | semaine 58 | 40 | 5 | 1,4 % | 48 | 12 sur 12 | 594 |
| Le même arrêt, avec le bouton pause | 245 | 22 | semaine 58 | 40 | 5 | 1,4 % | 48 | 12 sur 12 | 594 |
| Trois séances, tout en avatar | 250 | 0 | pas en deux ans | 51 | 25 | 11,5 % | 60 | 9 sur 12 | 1 290 |
| Déjà avancé : six mois de TITAN, trois séances | 288 | 24 | semaine 24 | 43 | 4 | 0,9 % | 39 | 12 sur 12 | 106 |
| Trois séances, mauvaise défense à chaque fois (témoin) | 275 | 22 | semaine 59 | 48 | 45 | 10,7 % | 48 | 11 sur 12 | 758 |
| Une séance, mauvaise défense à chaque fois (témoin) | 150 | 17 | semaine 102 | 16 | 15 | 6,9 % | 48 | 10 sur 12 | 447 |

## Une séance par semaine

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 120 | 60 |  |  | 260 | 1 | 3 |  | village : puits, habitant : odile, habitant : joren, tour 1 |
| 2 | 1 | 120 | 90 |  |  | 290 | 2 | 4 |  | village : atelier, remparts 1 |
| 3 | 1 | 120 | 110 |  |  | 300 | 3 | 4 |  | auberge 1 |
| 4 | 1 | 120 | 130 |  |  | 290 | 4 | 5 |  | village : jardin, l'aventurier, forge 1 |
| 5 | 1 | 200 | 150 |  |  | 340 | 5 | 5 | repoussée | Effacé : aube-2, ecurie 1 |
| 6 | 1 | 120 | 170 |  |  | 290 | 6 | 5 |  | habitant : tomaz, infirmerie 1 |
| 7 | 1 | 180 | 190 | 80 |  | 200 | 7 | 5 |  | renard 1 |
| 8 | 1 | 140 | 210 |  |  | 130 | 8 | 6 | repoussée | village : ponton, habitant : perrine, habitant : gil, Effacé : aube-3, marche 1 |
| 9 | 1 | 180 |  |  |  | 310 | 8 | 6 |  |  |
| 10 | 1 | 120 |  |  |  | 430 | 8 | 6 |  |  |
| 11 | 1 | 200 | 480 | 80 |  | 70 | 9 | 6 | repoussée | tour 2 |
| 12 | 1 | 120 |  |  |  | 190 | 9 | 7 |  | village : four, habitant : lison, habitant : anselme |
| 13 | 1 | 180 |  |  |  | 370 | 9 | 7 |  | habitant : marthe |
| 14 | 1 | 140 |  |  |  | 510 | 9 | 7 | repoussée | habitant : ilde, Effacé : geant |
| 15 | 1 | 180 | 520 |  |  | 170 | 10 | 7 |  | auberge 2 |
| 16 | 1 | 120 |  |  |  | 290 | 10 | 7 |  |  |
| 17 | 1 | 200 |  |  |  | 490 | 10 | 7 | repoussée | Effacé : aube-1 |
| 18 | 1 | 160 | 520 | 80 |  | 50 | 11 | 7 |  | page 1, renard 2 |
| 19 | 1 | 180 |  |  |  | 230 | 11 | 7 |  |  |
| 20 | 1 | 140 |  |  |  | 370 | 11 | 7 | repoussée |  |
| 21 | 1 | 180 | 540 |  |  | 10 | 12 | 7 |  | habitant : sacha, remparts 2 |
| 22 | 1 | 120 |  | 80 |  | 50 | 12 | 7 |  |  |
| 23 | 1 | 200 |  |  |  | 250 | 12 | 7 | repoussée |  |
| 24 | 1 | 120 |  |  |  | 370 | 12 | 7 |  |  |
| 25 | 1 | 180 |  |  |  | 550 | 12 | 8 |  | village : maison |
| 26 | 1 | 140 | 560 | 80 |  | 50 | 13 | 8 | repoussée | infirmerie 2 |
| 27 | 1 | 180 |  |  |  | 230 | 13 | 8 |  |  |
| 28 | 1 | 120 |  |  |  | 350 | 13 | 8 |  |  |
| 29 | 1 | 200 |  |  |  | 550 | 13 | 8 | repoussée |  |
| 30 | 1 | 160 | 580 |  |  | 130 | 14 | 8 |  | page 2, ecurie 2 |
| 31 | 1 | 180 |  |  |  | 310 | 14 | 8 |  |  |
| 32 | 1 | 140 |  |  |  | 450 | 14 | 8 | repoussée |  |
| 33 | 1 | 180 | 600 |  |  | 30 | 15 | 8 |  | marche 2 |
| 34 | 1 | 120 |  | 80 |  | 70 | 15 | 8 |  |  |
| 35 | 1 | 200 |  |  |  | 270 | 15 | 8 | repoussée |  |
| 36 | 1 | 120 |  |  |  | 390 | 15 | 8 |  |  |
| 37 | 1 | 180 |  |  |  | 570 | 15 | 8 |  |  |
| 38 | 1 | 140 | 620 | 80 |  | 10 | 16 | 8 | repoussée | forge 2 |
| 39 | 1 | 180 |  |  |  | 190 | 16 | 8 |  |  |
| 40 | 1 | 120 |  |  |  | 310 | 16 | 8 |  |  |
| 41 | 1 | 200 |  |  |  | 510 | 16 | 8 | repoussée |  |
| 42 | 1 | 160 |  |  |  | 670 | 16 | 8 |  | page 3 |
| 43 | 1 | 180 |  |  |  | 850 | 16 | 8 |  |  |
| 44 | 1 | 120 | 860 |  | 39 | 71 | 17 | 8 | battu, 2 à réparer | renard 3 |
| 45 | 1 | 180 |  | 80 |  | 171 | 17 | 8 |  |  |
| 46 | 1 | 120 |  |  |  | 291 | 17 | 8 |  |  |
| 47 | 1 | 200 |  |  |  | 491 | 17 | 8 | repoussée |  |
| 48 | 1 | 120 |  |  |  | 611 | 17 | 8 |  |  |
| 49 | 1 | 180 |  |  |  | 791 | 17 | 8 |  |  |
| 50 | 1 | 140 | 880 |  |  | 51 | 18 | 8 | repoussée | auberge 3 |
| 51 | 1 | 180 |  | 80 |  | 151 | 18 | 8 |  |  |
| 52 | 1 | 120 |  | 80 |  | 191 | 18 | 8 |  |  |

## Deux séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2 | 200 | 60 |  |  | 340 | 1 | 4 |  | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier |
| 2 | 2 | 200 | 90 |  |  | 450 | 2 | 5 |  | remparts 1, village : jardin |
| 3 | 2 | 220 | 110 |  |  | 560 | 3 | 5 | repoussée | Effacé : aube-2, auberge 1, habitant : tomaz, l'aventurier |
| 4 | 2 | 280 | 130 |  |  | 710 | 4 | 5 | repoussée | forge 1, Effacé : aube-3 |
| 5 | 2 | 200 | 150 |  |  | 760 | 5 | 6 |  | village : ponton, ecurie 1, habitant : perrine, habitant : gil |
| 6 | 2 | 280 | 170 |  |  | 870 | 6 | 6 | repoussée | infirmerie 1 |
| 7 | 2 | 220 | 190 | 80 |  | 820 | 7 | 7 | repoussée | village : four, habitant : lison, habitant : anselme, renard 1, habitant : ilde, Effacé : geant |
| 8 | 2 | 260 | 210 |  |  | 870 | 8 | 7 |  | habitant : marthe, marche 1 |
| 9 | 2 | 220 | 480 | 80 |  | 530 | 9 | 7 | repoussée | Effacé : aube-1, tour 2 |
| 10 | 2 | 260 | 520 |  | 48 | 222 | 10 | 7 | battu, 2 à réparer | auberge 2 |
| 11 | 2 | 240 |  |  |  | 462 | 10 | 7 |  | habitant : sacha, page 1 |
| 12 | 2 | 280 | 520 | 80 |  | 142 | 11 | 7 | repoussée | renard 2 |
| 13 | 2 | 220 |  |  |  | 362 | 11 | 8 | repoussée | village : maison |
| 14 | 2 | 260 | 540 | 80 |  | 2 | 12 | 8 |  | remparts 2 |
| 15 | 2 | 220 |  |  |  | 222 | 12 | 8 | repoussée |  |
| 16 | 2 | 280 |  |  |  | 502 | 12 | 8 | repoussée |  |
| 17 | 2 | 240 | 560 | 80 |  | 102 | 13 | 8 |  | infirmerie 2, page 2 |
| 18 | 2 | 280 |  |  |  | 382 | 13 | 8 | repoussée |  |
| 19 | 2 | 220 | 580 |  |  | 22 | 14 | 8 | repoussée | ecurie 2 |
| 20 | 2 | 260 |  |  |  | 282 | 14 | 8 |  |  |
| 21 | 2 | 220 |  |  |  | 502 | 14 | 8 | repoussée |  |
| 22 | 2 | 280 | 600 | 80 |  | 102 | 15 | 8 | repoussée | marche 2 |
| 23 | 2 | 240 |  |  |  | 342 | 15 | 8 |  | page 3 |
| 24 | 2 | 280 | 620 |  |  | 2 | 16 | 8 | repoussée | forge 2 |
| 25 | 2 | 220 |  | 80 |  | 142 | 16 | 8 | repoussée |  |
| 26 | 2 | 260 |  |  |  | 402 | 16 | 8 |  |  |
| 27 | 2 | 220 |  |  |  | 622 | 16 | 8 | repoussée |  |
| 28 | 2 | 280 | 860 |  |  | 42 | 17 | 9 | repoussée | village : tour, renard 3 |
| 29 | 2 | 240 |  | 80 |  | 202 | 17 | 9 |  | page 4 |
| 30 | 2 | 280 |  |  |  | 482 | 17 | 9 | repoussée |  |
| 31 | 2 | 220 |  |  |  | 702 | 17 | 9 | repoussée |  |
| 32 | 2 | 260 | 880 | 80 |  | 2 | 18 | 9 |  | auberge 3 |
| 33 | 2 | 220 |  | 80 |  | 142 | 18 | 9 | repoussée |  |
| 34 | 2 | 280 |  |  |  | 422 | 18 | 9 | repoussée |  |
| 35 | 2 | 240 |  |  |  | 662 | 18 | 9 |  | page 5 |
| 36 | 2 | 280 | 900 |  |  | 42 | 19 | 9 | repoussée | infirmerie 3 |
| 37 | 2 | 220 |  | 80 |  | 182 | 19 | 9 | repoussée |  |
| 38 | 2 | 260 |  |  |  | 442 | 19 | 9 |  |  |
| 39 | 2 | 220 |  |  |  | 662 | 19 | 9 | repoussée |  |
| 40 | 2 | 280 | 920 |  |  | 22 | 20 | 9 | repoussée | tour 3 |
| 41 | 2 | 240 |  | 80 |  | 182 | 20 | 9 |  | page 6 |
| 42 | 2 | 280 |  |  |  | 462 | 20 | 9 | repoussée |  |
| 43 | 2 | 200 |  |  |  | 662 | 20 | 9 |  |  |
| 44 | 2 | 280 | 940 |  |  | 2 | 21 | 9 | repoussée | marche 3 |
| 45 | 2 | 200 |  | 120 |  | 82 | 21 | 9 |  |  |
| 46 | 2 | 280 |  |  |  | 362 | 21 | 9 | repoussée |  |
| 47 | 2 | 200 |  |  |  | 562 | 21 | 9 |  |  |
| 48 | 2 | 280 |  |  |  | 842 | 21 | 10 | repoussée | village : fete |
| 49 | 2 | 200 | 960 |  |  | 82 | 22 | 10 |  | ecurie 3 |
| 50 | 2 | 280 |  |  |  | 362 | 22 | 10 | repoussée |  |
| 51 | 2 | 200 |  | 120 |  | 442 | 22 | 10 |  |  |
| 52 | 2 | 280 |  |  |  | 722 | 22 | 10 | repoussée |  |

## Trois séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 60 |  |  | 380 | 1 | 4 |  | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier |
| 2 | 3 | 260 | 90 |  |  | 550 | 2 | 5 | repoussée | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz |
| 3 | 3 | 260 | 110 |  |  | 700 | 3 | 5 | repoussée | auberge 1, l'aventurier, Effacé : aube-3 |
| 4 | 3 | 320 | 130 |  |  | 890 | 4 | 6 | repoussée | forge 1, village : ponton, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 150 |  |  | 1 000 | 5 | 7 | repoussée | ecurie 1, village : four, habitant : lison, habitant : anselme, Effacé : geant |
| 6 | 3 | 320 | 170 |  |  | 1 150 | 6 | 7 | repoussée | infirmerie 1, habitant : ilde, Effacé : aube-1 |
| 7 | 3 | 260 | 190 | 80 |  | 1 140 | 7 | 7 | repoussée | habitant : marthe, renard 1 |
| 8 | 3 | 320 | 210 |  |  | 1 250 | 8 | 7 | repoussée | marche 1, habitant : sacha |
| 9 | 3 | 280 | 480 | 80 | 48 | 922 | 9 | 8 | battu, 2 à réparer | village : maison, tour 2, page 1 |
| 10 | 3 | 320 | 520 |  |  | 722 | 10 | 8 | repoussée | auberge 2 |
| 11 | 3 | 260 | 520 | 80 |  | 382 | 11 | 8 | repoussée | renard 2 |
| 12 | 3 | 320 | 540 | 80 |  | 82 | 12 | 8 | repoussée | remparts 2 |
| 13 | 3 | 300 |  |  |  | 382 | 12 | 8 | repoussée | page 2 |
| 14 | 3 | 320 | 560 | 80 |  | 62 | 13 | 8 | repoussée | infirmerie 2 |
| 15 | 3 | 260 |  |  |  | 322 | 13 | 8 | repoussée |  |
| 16 | 3 | 300 | 580 |  | 20 | 22 | 14 | 8 | battu, 1 à réparer | ecurie 2 |
| 17 | 3 | 300 |  |  |  | 322 | 14 | 8 | repoussée | page 3 |
| 18 | 3 | 320 | 600 |  |  | 42 | 15 | 8 | repoussée | marche 2 |
| 19 | 3 | 260 |  | 80 |  | 222 | 15 | 9 | repoussée | village : tour |
| 20 | 3 | 320 |  |  |  | 542 | 15 | 9 | repoussée |  |
| 21 | 3 | 300 | 620 | 80 |  | 142 | 16 | 9 | repoussée | forge 2, page 4 |
| 22 | 3 | 320 |  |  |  | 462 | 16 | 9 | repoussée |  |
| 23 | 3 | 260 |  |  |  | 722 | 16 | 9 | repoussée |  |
| 24 | 3 | 320 | 860 | 80 |  | 102 | 17 | 9 | repoussée | renard 3 |
| 25 | 3 | 280 |  |  | 39 | 343 | 17 | 9 | battu, 2 à réparer | page 5 |
| 26 | 3 | 320 |  |  |  | 663 | 17 | 9 | repoussée |  |
| 27 | 3 | 240 |  |  | 39 | 864 | 17 | 9 | battu, 2 à réparer |  |
| 28 | 3 | 320 | 880 | 160 |  | 144 | 18 | 9 | repoussée | auberge 3 |
| 29 | 3 | 300 |  |  |  | 444 | 18 | 9 | repoussée | page 6 |
| 30 | 3 | 320 |  |  |  | 764 | 18 | 9 | repoussée |  |
| 31 | 3 | 260 | 900 | 80 |  | 44 | 19 | 9 | repoussée | infirmerie 3 |
| 32 | 3 | 320 |  |  |  | 364 | 19 | 10 | repoussée | village : fete |
| 33 | 3 | 260 |  |  |  | 624 | 19 | 10 | repoussée |  |
| 34 | 3 | 320 | 920 |  |  | 24 | 20 | 10 | repoussée | tour 3 |
| 35 | 3 | 260 |  | 80 |  | 204 | 20 | 10 | repoussée |  |
| 36 | 3 | 300 |  |  |  | 504 | 20 | 10 |  |  |
| 37 | 3 | 260 |  |  |  | 764 | 20 | 10 | repoussée |  |
| 38 | 3 | 300 | 940 |  | 30 | 94 | 21 | 10 | battu, 2 à réparer | marche 3 |
| 39 | 3 | 260 |  | 120 |  | 234 | 21 | 10 | repoussée |  |
| 40 | 3 | 300 |  |  |  | 534 | 21 | 10 |  |  |
| 41 | 3 | 260 |  |  |  | 794 | 21 | 10 | repoussée |  |
| 42 | 3 | 320 | 960 | 120 |  | 34 | 22 | 10 | repoussée | ecurie 3 |
| 43 | 3 | 260 |  |  |  | 294 | 22 | 10 | repoussée |  |
| 44 | 3 | 300 |  |  |  | 594 | 22 | 10 |  |  |
| 45 | 3 | 260 |  |  |  | 854 | 22 | 10 | repoussée |  |
| 46 | 3 | 320 | 1060 |  |  | 114 | 23 | 10 | repoussée | remparts 3 |
| 47 | 3 | 260 |  | 120 |  | 254 | 23 | 10 | repoussée |  |
| 48 | 3 | 300 |  |  |  | 554 | 23 | 10 |  |  |
| 49 | 3 | 260 |  |  |  | 814 | 23 | 10 | repoussée |  |
| 50 | 3 | 320 | 1080 |  |  | 54 | 24 | 10 | repoussée | forge 3 |
| 51 | 3 | 260 |  | 240 |  | 74 | 24 | 10 | repoussée |  |
| 52 | 3 | 300 |  | 180 |  | 194 | 24 | 10 |  |  |

## Cinq séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 280 | 60 |  |  | 420 | 1 | 5 |  | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, village : jardin |
| 2 | 5 | 280 | 90 |  | 60 | 550 | 2 | 5 | battu, 2 à réparer | habitant : tomaz, Effacé : aube-2, remparts 1 |
| 3 | 5 | 360 | 110 |  |  | 800 | 3 | 6 | repoussée | Effacé : aube-3, auberge 1, village : ponton, l'aventurier |
| 4 | 5 | 300 | 130 |  |  | 970 | 4 | 7 | repoussée | habitant : perrine, habitant : gil, forge 1, village : four, habitant : lison |
| 5 | 5 | 360 | 150 |  |  | 1 180 | 5 | 7 | repoussée | habitant : ilde, habitant : anselme, Effacé : geant, ecurie 1 |
| 6 | 5 | 300 | 170 |  |  | 1 310 | 6 | 8 | repoussée | habitant : sacha, habitant : marthe, Effacé : aube-1, infirmerie 1, village : maison |
| 7 | 5 | 380 | 190 | 80 | 24 | 1 396 | 7 | 8 | battu, 1 à réparer | renard 1, page 1 |
| 8 | 5 | 300 | 210 |  |  | 1 486 | 8 | 8 | repoussée | marche 1 |
| 9 | 5 | 360 | 480 | 80 |  | 1 286 | 9 | 8 | repoussée | tour 2 |
| 10 | 5 | 340 | 520 |  |  | 1 106 | 10 | 8 | repoussée | page 2, auberge 2 |
| 11 | 5 | 360 | 520 | 80 |  | 866 | 11 | 9 | repoussée | renard 2, village : tour |
| 12 | 5 | 340 | 540 | 80 |  | 586 | 12 | 9 | repoussée | remparts 2, page 3 |
| 13 | 5 | 360 | 560 | 80 |  | 306 | 13 | 9 | repoussée | infirmerie 2 |
| 14 | 5 | 340 | 580 |  |  | 66 | 14 | 9 | repoussée | ecurie 2, page 4 |
| 15 | 5 | 360 |  |  |  | 426 | 14 | 9 | repoussée |  |
| 16 | 5 | 300 | 600 | 80 |  | 46 | 15 | 9 | repoussée | marche 2 |
| 17 | 5 | 400 |  |  |  | 446 | 15 | 9 | repoussée | page 5 |
| 18 | 5 | 300 | 620 | 80 |  | 46 | 16 | 9 | repoussée | forge 2 |
| 19 | 5 | 400 |  |  |  | 446 | 16 | 10 | repoussée | page 6, village : fete |
| 20 | 5 | 300 |  |  |  | 746 | 16 | 10 | repoussée |  |
| 21 | 5 | 360 | 860 | 80 |  | 166 | 17 | 10 | repoussée | renard 3 |
| 22 | 5 | 300 |  |  |  | 466 | 17 | 10 | repoussée |  |
| 23 | 5 | 360 |  |  |  | 826 | 17 | 10 | repoussée |  |
| 24 | 5 | 300 | 880 | 160 |  | 86 | 18 | 10 | repoussée | auberge 3 |
| 25 | 5 | 360 |  |  |  | 446 | 18 | 10 | repoussée |  |
| 26 | 5 | 300 |  |  |  | 746 | 18 | 10 | repoussée |  |
| 27 | 5 | 360 | 900 | 80 |  | 126 | 19 | 10 | repoussée | infirmerie 3 |
| 28 | 5 | 300 |  |  |  | 426 | 19 | 10 | repoussée |  |
| 29 | 5 | 360 |  |  |  | 786 | 19 | 10 | repoussée |  |
| 30 | 5 | 300 | 920 | 80 |  | 86 | 20 | 10 | repoussée | tour 3 |
| 31 | 5 | 360 |  |  |  | 446 | 20 | 10 | repoussée |  |
| 32 | 5 | 280 |  |  | 30 | 696 | 20 | 10 | battu, 2 à réparer |  |
| 33 | 5 | 340 | 940 |  | 30 | 66 | 21 | 10 | battu, 2 à réparer | marche 3 |
| 34 | 5 | 300 |  | 120 |  | 246 | 21 | 10 | repoussée |  |
| 35 | 5 | 360 |  |  |  | 606 | 21 | 10 | repoussée |  |
| 36 | 5 | 300 |  |  |  | 906 | 21 | 10 | repoussée |  |
| 37 | 5 | 360 | 960 | 120 |  | 186 | 22 | 10 | repoussée | ecurie 3 |
| 38 | 5 | 300 |  |  |  | 486 | 22 | 10 | repoussée |  |
| 39 | 5 | 360 |  |  |  | 846 | 22 | 10 | repoussée |  |
| 40 | 5 | 300 | 1060 |  |  | 86 | 23 | 10 | repoussée | remparts 3 |
| 41 | 5 | 360 |  | 120 |  | 326 | 23 | 10 | repoussée |  |
| 42 | 5 | 300 |  |  |  | 626 | 23 | 10 | repoussée |  |
| 43 | 5 | 340 |  |  | 30 | 936 | 23 | 10 | battu, 2 à réparer |  |
| 44 | 5 | 300 | 1080 | 120 |  | 36 | 24 | 10 | repoussée | forge 3 |
| 45 | 5 | 360 |  | 360 |  | 36 | 24 | 10 | repoussée |  |
| 46 | 5 | 300 |  | 300 |  | 36 | 24 | 10 | repoussée |  |
| 47 | 5 | 340 |  | 300 | 30 | 46 | 24 | 10 | battu, 2 à réparer |  |
| 48 | 5 | 300 |  | 300 |  | 46 | 24 | 10 | repoussée |  |
| 49 | 5 | 340 |  | 180 | 30 | 176 | 24 | 10 | battu, 2 à réparer |  |
| 50 | 5 | 300 |  | 360 |  | 116 | 24 | 10 | repoussée |  |
| 51 | 5 | 360 |  | 420 |  | 56 | 24 | 10 | repoussée |  |
| 52 | 5 | 300 |  | 240 |  | 116 | 24 | 10 | repoussée |  |

## Sept séances (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 7 | 280 | 60 |  | 60 | 360 | 1 | 5 | battu, 2 à réparer | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier, village : jardin, Effacé : aube-2 |
| 2 | 7 | 300 | 90 |  |  | 570 | 2 | 6 | repoussée | habitant : tomaz, remparts 1, village : ponton, Effacé : aube-3 |
| 3 | 7 | 360 | 110 |  |  | 820 | 3 | 6 | repoussée | auberge 1, l'aventurier, habitant : perrine |
| 4 | 7 | 300 | 130 |  |  | 990 | 4 | 7 | repoussée | village : four, habitant : gil, habitant : lison, forge 1, habitant : ilde, Effacé : geant |
| 5 | 7 | 360 | 150 |  |  | 1 200 | 5 | 8 | repoussée | habitant : anselme, ecurie 1, habitant : sacha, village : maison, Effacé : aube-1 |
| 6 | 7 | 280 | 170 |  | 24 | 1 286 | 6 | 8 | battu, 1 à réparer | habitant : marthe, infirmerie 1 |
| 7 | 7 | 400 | 190 | 80 |  | 1 416 | 7 | 8 | repoussée | renard 1, page 1 |
| 8 | 7 | 300 | 210 |  |  | 1 506 | 8 | 9 | repoussée | marche 1, village : tour |
| 9 | 7 | 360 | 480 | 80 |  | 1 306 | 9 | 9 | repoussée | tour 2 |
| 10 | 7 | 340 | 520 |  |  | 1 126 | 10 | 9 | repoussée | page 2, auberge 2 |
| 11 | 7 | 360 | 520 | 80 |  | 886 | 11 | 9 | repoussée | renard 2 |
| 12 | 7 | 340 | 540 | 80 |  | 606 | 12 | 9 | repoussée | remparts 2, page 3 |
| 13 | 7 | 360 | 560 | 80 |  | 326 | 13 | 9 | repoussée | infirmerie 2 |
| 14 | 7 | 340 | 580 |  |  | 86 | 14 | 10 | repoussée | village : fete, ecurie 2, page 4 |
| 15 | 7 | 360 |  |  |  | 446 | 14 | 10 | repoussée |  |
| 16 | 7 | 300 | 600 | 80 |  | 66 | 15 | 10 | repoussée | marche 2 |
| 17 | 7 | 400 |  |  |  | 466 | 15 | 10 | repoussée | page 5 |
| 18 | 7 | 300 | 620 | 80 |  | 66 | 16 | 10 | repoussée | forge 2 |
| 19 | 7 | 400 |  |  |  | 466 | 16 | 10 | repoussée | page 6 |
| 20 | 7 | 300 |  |  |  | 766 | 16 | 10 | repoussée |  |
| 21 | 7 | 360 | 860 | 80 |  | 186 | 17 | 10 | repoussée | renard 3 |
| 22 | 7 | 300 |  |  |  | 486 | 17 | 10 | repoussée |  |
| 23 | 7 | 360 |  |  |  | 846 | 17 | 10 | repoussée |  |
| 24 | 7 | 300 | 880 | 160 |  | 106 | 18 | 10 | repoussée | auberge 3 |
| 25 | 7 | 360 |  |  |  | 466 | 18 | 10 | repoussée |  |
| 26 | 7 | 300 |  |  |  | 766 | 18 | 10 | repoussée |  |
| 27 | 7 | 360 | 900 | 80 |  | 146 | 19 | 10 | repoussée | infirmerie 3 |
| 28 | 7 | 300 |  |  |  | 446 | 19 | 10 | repoussée |  |
| 29 | 7 | 360 |  |  |  | 806 | 19 | 10 | repoussée |  |
| 30 | 7 | 300 | 920 | 80 |  | 106 | 20 | 10 | repoussée | tour 3 |
| 31 | 7 | 340 |  |  | 30 | 416 | 20 | 10 | battu, 2 à réparer |  |
| 32 | 7 | 280 |  |  | 30 | 666 | 20 | 10 | battu, 2 à réparer |  |
| 33 | 7 | 360 | 940 |  |  | 86 | 21 | 10 | repoussée | marche 3 |
| 34 | 7 | 300 |  | 120 |  | 266 | 21 | 10 | repoussée |  |
| 35 | 7 | 360 |  |  |  | 626 | 21 | 10 | repoussée |  |
| 36 | 7 | 300 |  |  |  | 926 | 21 | 10 | repoussée |  |
| 37 | 7 | 360 | 960 | 120 |  | 206 | 22 | 10 | repoussée | ecurie 3 |
| 38 | 7 | 300 |  |  |  | 506 | 22 | 10 | repoussée |  |
| 39 | 7 | 360 |  |  |  | 866 | 22 | 10 | repoussée |  |
| 40 | 7 | 300 | 1060 |  |  | 106 | 23 | 10 | repoussée | remparts 3 |
| 41 | 7 | 360 |  | 120 |  | 346 | 23 | 10 | repoussée |  |
| 42 | 7 | 280 |  |  | 30 | 596 | 23 | 10 | battu, 2 à réparer |  |
| 43 | 7 | 360 |  |  |  | 956 | 23 | 10 | repoussée |  |
| 44 | 7 | 300 | 1080 | 120 |  | 56 | 24 | 10 | repoussée | forge 3 |
| 45 | 7 | 360 |  | 360 |  | 56 | 24 | 10 | repoussée |  |
| 46 | 7 | 280 |  | 300 | 30 | 6 | 24 | 10 | battu, 2 à réparer |  |
| 47 | 7 | 360 |  | 300 |  | 66 | 24 | 10 | repoussée |  |
| 48 | 7 | 280 |  | 300 | 30 | 16 | 24 | 10 | battu, 2 à réparer |  |
| 49 | 7 | 360 |  | 180 |  | 196 | 24 | 10 | repoussée |  |
| 50 | 7 | 300 |  | 360 |  | 136 | 24 | 10 | repoussée |  |
| 51 | 7 | 360 |  | 420 |  | 76 | 24 | 10 | repoussée |  |
| 52 | 7 | 300 |  | 240 |  | 136 | 24 | 10 | repoussée |  |

## Irrégulier, 0 à 4 séances

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2 | 200 | 60 |  |  | 340 | 1 | 4 |  | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier |
| 2 | 3 | 260 | 90 |  |  | 510 | 2 | 5 | repoussée | remparts 1, village : jardin, Effacé : aube-2 |
| 3 | 4 | 340 | 110 |  |  | 740 | 3 | 5 | repoussée | habitant : tomaz, auberge 1, l'aventurier, Effacé : aube-3 |
| 4 | 1 | 120 | 130 |  |  | 730 | 4 | 5 |  | forge 1 |
| 5 | 0 | 0 |  |  |  | 730 | 4 | 5 |  |  |
| 6 | 2 | 220 | 150 |  |  | 800 | 5 | 6 | repoussée | village : ponton, habitant : perrine, habitant : gil, ecurie 1 |
| 7 | 3 | 320 | 170 |  |  | 950 | 6 | 7 | repoussée | infirmerie 1, village : four, habitant : lison, habitant : anselme, Effacé : geant |
| 8 | 3 | 260 | 190 | 80 |  | 940 | 7 | 7 | repoussée | renard 1, habitant : ilde, Effacé : aube-1 |
| 9 | 1 | 180 | 210 |  |  | 910 | 8 | 7 |  | habitant : marthe, marche 1 |
| 10 | 1 | 120 | 480 | 80 |  | 470 | 9 | 7 |  | tour 2 |
| 11 | 1 | 140 | 520 |  |  | 90 | 10 | 7 | repoussée | auberge 2 |
| 12 | 2 | 260 |  |  |  | 350 | 10 | 7 |  | habitant : sacha |
| 13 | 2 | 320 | 520 | 80 |  | 70 | 11 | 8 | repoussée | page 1, renard 2, village : maison |
| 14 | 3 | 260 |  |  |  | 330 | 11 | 8 | repoussée |  |
| 15 | 3 | 300 | 540 |  | 48 | 42 | 12 | 8 | battu, 2 à réparer | remparts 2 |
| 16 | 4 | 280 |  | 80 |  | 242 | 12 | 8 | repoussée |  |
| 17 | 1 | 180 |  |  |  | 422 | 12 | 8 | repoussée | page 2 |
| 18 | 0 | 0 |  |  |  | 422 | 12 | 8 |  |  |
| 19 | 1 | 180 | 560 |  |  | 42 | 13 | 8 |  | infirmerie 2 |
| 20 | 3 | 320 |  | 80 |  | 282 | 13 | 8 | repoussée |  |
| 21 | 3 | 240 |  |  | 20 | 502 | 13 | 8 | battu, 1 à réparer |  |
| 22 | 1 | 120 | 580 |  |  | 42 | 14 | 8 |  | ecurie 2 |
| 23 | 3 | 380 |  |  |  | 422 | 14 | 8 | repoussée |  |
| 24 | 3 | 300 | 600 | 80 |  | 42 | 15 | 8 | repoussée | page 3, marche 2 |
| 25 | 1 | 140 |  |  |  | 182 | 15 | 8 | repoussée |  |
| 26 | 1 | 120 |  |  |  | 302 | 15 | 8 |  |  |
| 27 | 1 | 120 |  |  |  | 422 | 15 | 8 |  |  |
| 28 | 0 | 0 |  |  |  | 422 | 15 | 8 |  |  |
| 29 | 0 | 0 |  |  |  | 422 | 15 | 8 |  |  |
| 30 | 2 | 320 | 620 | 80 | 39 | 3 | 16 | 9 | battu, 2 à réparer | village : tour, forge 2 |
| 31 | 4 | 280 |  |  |  | 283 | 16 | 9 | repoussée |  |
| 32 | 4 | 380 |  |  |  | 663 | 16 | 9 | repoussée | page 4 |
| 33 | 4 | 260 | 860 |  | 39 | 24 | 17 | 9 | battu, 2 à réparer | renard 3 |
| 34 | 2 | 220 |  | 80 |  | 164 | 17 | 9 | repoussée |  |
| 35 | 3 | 360 |  |  |  | 524 | 17 | 9 | repoussée | page 5 |
| 36 | 3 | 260 |  |  |  | 784 | 17 | 9 | repoussée |  |
| 37 | 2 | 200 | 880 | 80 |  | 24 | 18 | 9 |  | auberge 3 |
| 38 | 1 | 200 |  | 80 |  | 144 | 18 | 9 | repoussée |  |
| 39 | 1 | 120 |  |  |  | 264 | 18 | 9 |  |  |
| 40 | 3 | 320 |  |  |  | 584 | 18 | 9 | repoussée |  |
| 41 | 1 | 120 |  |  |  | 704 | 18 | 9 |  |  |
| 42 | 2 | 320 | 900 | 80 |  | 44 | 19 | 9 | repoussée | page 6, infirmerie 3 |
| 43 | 2 | 220 |  |  |  | 264 | 19 | 9 | repoussée |  |
| 44 | 4 | 340 |  |  |  | 604 | 19 | 9 | repoussée |  |
| 45 | 3 | 260 |  |  |  | 864 | 19 | 9 | repoussée |  |
| 46 | 4 | 320 | 920 | 80 |  | 184 | 20 | 10 |  | village : fete, tour 3 |
| 47 | 0 | 0 |  |  |  | 184 | 20 | 10 |  |  |
| 48 | 2 | 220 |  |  |  | 404 | 20 | 10 | repoussée |  |
| 49 | 4 | 340 |  |  |  | 744 | 20 | 10 | repoussée |  |
| 50 | 4 | 280 | 940 |  |  | 84 | 21 | 10 | repoussée | marche 3 |
| 51 | 3 | 320 |  | 120 |  | 284 | 21 | 10 | repoussée |  |
| 52 | 4 | 260 |  |  |  | 544 | 21 | 10 |  |  |

## Trois séances, arrêt de 8 semaines, sans bouton pause

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 60 |  |  | 380 | 1 | 4 |  | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier |
| 2 | 3 | 260 | 90 |  |  | 550 | 2 | 5 | repoussée | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz |
| 3 | 3 | 260 | 110 |  |  | 700 | 3 | 5 | repoussée | auberge 1, l'aventurier, Effacé : aube-3 |
| 4 | 3 | 320 | 130 |  |  | 890 | 4 | 6 | repoussée | forge 1, village : ponton, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 150 |  |  | 1 000 | 5 | 7 | repoussée | ecurie 1, village : four, habitant : lison, habitant : anselme, Effacé : geant |
| 6 | 3 | 320 | 170 |  |  | 1 150 | 6 | 7 | repoussée | infirmerie 1, habitant : ilde, Effacé : aube-1 |
| 7 | 3 | 260 | 190 | 80 |  | 1 140 | 7 | 7 | repoussée | habitant : marthe, renard 1 |
| 8 | 3 | 320 | 210 |  |  | 1 250 | 8 | 7 | repoussée | marche 1, habitant : sacha |
| 9 | 3 | 280 | 480 | 80 | 48 | 922 | 9 | 8 | battu, 2 à réparer | village : maison, tour 2, page 1 |
| 10 | 3 | 320 | 520 |  |  | 722 | 10 | 8 | repoussée | auberge 2 |
| 11 | 3 | 260 | 520 | 80 |  | 382 | 11 | 8 | repoussée | renard 2 |
| 12 | 3 | 320 | 540 | 80 |  | 82 | 12 | 8 | repoussée | remparts 2 |
| 13 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 14 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 15 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 16 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 17 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 18 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 19 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 20 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 21 | 3 | 300 |  |  |  | 382 | 12 | 8 | repoussée | page 2 |
| 22 | 3 | 320 | 560 | 80 |  | 62 | 13 | 8 | repoussée | infirmerie 2 |
| 23 | 3 | 260 |  |  |  | 322 | 13 | 8 | repoussée |  |
| 24 | 3 | 300 | 580 |  | 20 | 22 | 14 | 8 | battu, 1 à réparer | ecurie 2 |
| 25 | 3 | 300 |  |  |  | 322 | 14 | 8 | repoussée | page 3 |
| 26 | 3 | 320 | 600 |  |  | 42 | 15 | 8 | repoussée | marche 2 |
| 27 | 3 | 260 |  | 80 |  | 222 | 15 | 9 | repoussée | village : tour |
| 28 | 3 | 320 |  |  |  | 542 | 15 | 9 | repoussée |  |
| 29 | 3 | 300 | 620 | 80 |  | 142 | 16 | 9 | repoussée | forge 2, page 4 |
| 30 | 3 | 320 |  |  |  | 462 | 16 | 9 | repoussée |  |
| 31 | 3 | 260 |  |  |  | 722 | 16 | 9 | repoussée |  |
| 32 | 3 | 320 | 860 | 80 |  | 102 | 17 | 9 | repoussée | renard 3 |
| 33 | 3 | 280 |  |  | 39 | 343 | 17 | 9 | battu, 2 à réparer | page 5 |
| 34 | 3 | 320 |  |  |  | 663 | 17 | 9 | repoussée |  |
| 35 | 3 | 240 |  |  | 39 | 864 | 17 | 9 | battu, 2 à réparer |  |
| 36 | 3 | 320 | 880 | 160 |  | 144 | 18 | 9 | repoussée | auberge 3 |
| 37 | 3 | 300 |  |  |  | 444 | 18 | 9 | repoussée | page 6 |
| 38 | 3 | 320 |  |  |  | 764 | 18 | 9 | repoussée |  |
| 39 | 3 | 260 | 900 | 80 |  | 44 | 19 | 9 | repoussée | infirmerie 3 |
| 40 | 3 | 320 |  |  |  | 364 | 19 | 10 | repoussée | village : fete |
| 41 | 3 | 260 |  |  |  | 624 | 19 | 10 | repoussée |  |
| 42 | 3 | 320 | 920 |  |  | 24 | 20 | 10 | repoussée | tour 3 |
| 43 | 3 | 260 |  | 80 |  | 204 | 20 | 10 | repoussée |  |
| 44 | 3 | 300 |  |  |  | 504 | 20 | 10 |  |  |
| 45 | 3 | 260 |  |  |  | 764 | 20 | 10 | repoussée |  |
| 46 | 3 | 300 | 940 |  | 30 | 94 | 21 | 10 | battu, 2 à réparer | marche 3 |
| 47 | 3 | 260 |  | 120 |  | 234 | 21 | 10 | repoussée |  |
| 48 | 3 | 300 |  |  |  | 534 | 21 | 10 |  |  |
| 49 | 3 | 260 |  |  |  | 794 | 21 | 10 | repoussée |  |
| 50 | 3 | 320 | 960 | 120 |  | 34 | 22 | 10 | repoussée | ecurie 3 |
| 51 | 3 | 260 |  |  |  | 294 | 22 | 10 | repoussée |  |
| 52 | 3 | 300 |  |  |  | 594 | 22 | 10 |  |  |

## Le même arrêt, avec le bouton pause

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 60 |  |  | 380 | 1 | 4 |  | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier |
| 2 | 3 | 260 | 90 |  |  | 550 | 2 | 5 | repoussée | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz |
| 3 | 3 | 260 | 110 |  |  | 700 | 3 | 5 | repoussée | auberge 1, l'aventurier, Effacé : aube-3 |
| 4 | 3 | 320 | 130 |  |  | 890 | 4 | 6 | repoussée | forge 1, village : ponton, habitant : perrine, habitant : gil |
| 5 | 3 | 260 | 150 |  |  | 1 000 | 5 | 7 | repoussée | ecurie 1, village : four, habitant : lison, habitant : anselme, Effacé : geant |
| 6 | 3 | 320 | 170 |  |  | 1 150 | 6 | 7 | repoussée | infirmerie 1, habitant : ilde, Effacé : aube-1 |
| 7 | 3 | 260 | 190 | 80 |  | 1 140 | 7 | 7 | repoussée | habitant : marthe, renard 1 |
| 8 | 3 | 320 | 210 |  |  | 1 250 | 8 | 7 | repoussée | marche 1, habitant : sacha |
| 9 | 3 | 280 | 480 | 80 | 48 | 922 | 9 | 8 | battu, 2 à réparer | village : maison, tour 2, page 1 |
| 10 | 3 | 320 | 520 |  |  | 722 | 10 | 8 | repoussée | auberge 2 |
| 11 | 3 | 260 | 520 | 80 |  | 382 | 11 | 8 | repoussée | renard 2 |
| 12 | 3 | 320 | 540 | 80 |  | 82 | 12 | 8 | repoussée | remparts 2 |
| 13 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 14 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 15 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 16 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 17 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 18 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 19 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 20 | 0 | 0 |  |  |  | 82 | 12 | 8 |  |  |
| 21 | 3 | 300 |  |  |  | 382 | 12 | 8 | repoussée | page 2 |
| 22 | 3 | 320 | 560 | 80 |  | 62 | 13 | 8 | repoussée | infirmerie 2 |
| 23 | 3 | 260 |  |  |  | 322 | 13 | 8 | repoussée |  |
| 24 | 3 | 300 | 580 |  | 20 | 22 | 14 | 8 | battu, 1 à réparer | ecurie 2 |
| 25 | 3 | 300 |  |  |  | 322 | 14 | 8 | repoussée | page 3 |
| 26 | 3 | 320 | 600 |  |  | 42 | 15 | 8 | repoussée | marche 2 |
| 27 | 3 | 260 |  | 80 |  | 222 | 15 | 9 | repoussée | village : tour |
| 28 | 3 | 320 |  |  |  | 542 | 15 | 9 | repoussée |  |
| 29 | 3 | 300 | 620 | 80 |  | 142 | 16 | 9 | repoussée | forge 2, page 4 |
| 30 | 3 | 320 |  |  |  | 462 | 16 | 9 | repoussée |  |
| 31 | 3 | 260 |  |  |  | 722 | 16 | 9 | repoussée |  |
| 32 | 3 | 320 | 860 | 80 |  | 102 | 17 | 9 | repoussée | renard 3 |
| 33 | 3 | 280 |  |  | 39 | 343 | 17 | 9 | battu, 2 à réparer | page 5 |
| 34 | 3 | 320 |  |  |  | 663 | 17 | 9 | repoussée |  |
| 35 | 3 | 240 |  |  | 39 | 864 | 17 | 9 | battu, 2 à réparer |  |
| 36 | 3 | 320 | 880 | 160 |  | 144 | 18 | 9 | repoussée | auberge 3 |
| 37 | 3 | 300 |  |  |  | 444 | 18 | 9 | repoussée | page 6 |
| 38 | 3 | 320 |  |  |  | 764 | 18 | 9 | repoussée |  |
| 39 | 3 | 260 | 900 | 80 |  | 44 | 19 | 9 | repoussée | infirmerie 3 |
| 40 | 3 | 320 |  |  |  | 364 | 19 | 10 | repoussée | village : fete |
| 41 | 3 | 260 |  |  |  | 624 | 19 | 10 | repoussée |  |
| 42 | 3 | 320 | 920 |  |  | 24 | 20 | 10 | repoussée | tour 3 |
| 43 | 3 | 260 |  | 80 |  | 204 | 20 | 10 | repoussée |  |
| 44 | 3 | 300 |  |  |  | 504 | 20 | 10 |  |  |
| 45 | 3 | 260 |  |  |  | 764 | 20 | 10 | repoussée |  |
| 46 | 3 | 300 | 940 |  | 30 | 94 | 21 | 10 | battu, 2 à réparer | marche 3 |
| 47 | 3 | 260 |  | 120 |  | 234 | 21 | 10 | repoussée |  |
| 48 | 3 | 300 |  |  |  | 534 | 21 | 10 |  |  |
| 49 | 3 | 260 |  |  |  | 794 | 21 | 10 | repoussée |  |
| 50 | 3 | 320 | 960 | 120 |  | 34 | 22 | 10 | repoussée | ecurie 3 |
| 51 | 3 | 260 |  |  |  | 294 | 22 | 10 | repoussée |  |
| 52 | 3 | 300 |  |  |  | 594 | 22 | 10 |  |  |

## Trois séances, tout en avatar

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 |  | 240 |  | 200 | 0 | 4 |  | village : puits, habitant : odile, habitant : joren, village : atelier |
| 2 | 3 | 240 |  | 240 | 60 | 140 | 0 | 5 | battu, 2 à réparer | village : jardin, Effacé : aube-2, habitant : tomaz |
| 3 | 3 | 260 |  | 240 |  | 160 | 0 | 5 | repoussée | Effacé : aube-3 |
| 4 | 3 | 240 |  | 240 | 60 | 100 | 0 | 6 | battu, 2 à réparer | village : ponton, habitant : perrine, habitant : gil |
| 5 | 3 | 260 |  |  |  | 360 | 0 | 7 | repoussée | village : four, habitant : lison, habitant : anselme, Effacé : geant |
| 6 | 3 | 240 |  | 400 | 60 | 140 | 0 | 7 | battu, 2 à réparer | habitant : ilde, Effacé : aube-1 |
| 7 | 3 | 240 |  |  | 60 | 320 | 0 | 7 | battu, 2 à réparer | habitant : marthe |
| 8 | 3 | 240 |  | 450 | 60 | 50 | 0 | 7 | battu, 2 à réparer | habitant : sacha |
| 9 | 3 | 260 |  |  |  | 310 | 0 | 8 | repoussée | village : maison |
| 10 | 3 | 260 |  |  |  | 570 | 0 | 8 | repoussée |  |
| 11 | 3 | 260 |  | 600 |  | 230 | 0 | 8 | repoussée |  |
| 12 | 3 | 240 |  |  | 60 | 410 | 0 | 8 | battu, 2 à réparer |  |
| 13 | 3 | 260 |  |  |  | 670 | 0 | 8 | repoussée |  |
| 14 | 3 | 240 |  | 700 | 60 | 150 | 0 | 8 | battu, 2 à réparer |  |
| 15 | 3 | 260 |  |  |  | 410 | 0 | 8 | repoussée |  |
| 16 | 3 | 240 |  |  | 60 | 590 | 0 | 8 | battu, 2 à réparer |  |
| 17 | 3 | 260 |  | 800 |  | 50 | 0 | 8 | repoussée |  |
| 18 | 3 | 240 |  |  | 60 | 230 | 0 | 8 | battu, 2 à réparer |  |
| 19 | 3 | 240 |  |  | 60 | 410 | 0 | 9 | battu, 2 à réparer | village : tour |
| 20 | 3 | 240 |  |  | 60 | 590 | 0 | 9 | battu, 2 à réparer |  |
| 21 | 3 | 260 |  | 800 |  | 50 | 0 | 9 | repoussée |  |
| 22 | 3 | 240 |  |  | 60 | 230 | 0 | 9 | battu, 2 à réparer |  |
| 23 | 3 | 260 |  |  |  | 490 | 0 | 9 | repoussée |  |
| 24 | 3 | 240 |  |  | 60 | 670 | 0 | 9 | battu, 2 à réparer |  |
| 25 | 3 | 260 |  | 900 |  | 30 | 0 | 9 | repoussée |  |
| 26 | 3 | 240 |  |  | 60 | 210 | 0 | 9 | battu, 2 à réparer |  |
| 27 | 3 | 260 |  |  |  | 470 | 0 | 9 | repoussée |  |
| 28 | 3 | 240 |  |  | 60 | 650 | 0 | 9 | battu, 2 à réparer |  |
| 29 | 3 | 260 |  |  |  | 910 | 0 | 9 | repoussée |  |
| 30 | 3 | 240 |  | 1000 | 60 | 90 | 0 | 9 | battu, 2 à réparer |  |
| 31 | 3 | 260 |  |  |  | 350 | 0 | 9 | repoussée |  |
| 32 | 3 | 260 |  |  |  | 610 | 0 | 10 | repoussée | village : fete |
| 33 | 3 | 260 |  |  |  | 870 | 0 | 10 | repoussée |  |
| 34 | 3 | 240 |  | 1000 | 60 | 50 | 0 | 10 | battu, 2 à réparer |  |
| 35 | 3 | 240 |  |  | 60 | 230 | 0 | 10 | battu, 2 à réparer |  |
| 36 | 3 | 260 |  |  |  | 490 | 0 | 10 | repoussée |  |
| 37 | 3 | 260 |  |  |  | 750 | 0 | 10 | repoussée |  |
| 38 | 3 | 240 |  |  | 60 | 930 | 0 | 10 | battu, 2 à réparer |  |
| 39 | 3 | 240 |  |  | 60 | 1 110 | 0 | 10 | battu, 2 à réparer |  |
| 40 | 3 | 240 |  |  | 60 | 1 290 | 0 | 10 | battu, 2 à réparer |  |
| 41 | 3 | 260 |  | 1400 |  | 150 | 0 | 10 | repoussée |  |
| 42 | 3 | 240 |  |  | 60 | 330 | 0 | 10 | battu, 2 à réparer |  |
| 43 | 3 | 260 |  |  |  | 590 | 0 | 10 | repoussée |  |
| 44 | 3 | 260 |  |  |  | 850 | 0 | 10 | repoussée |  |
| 45 | 3 | 260 |  |  |  | 1 110 | 0 | 10 | repoussée |  |
| 46 | 3 | 260 |  |  |  | 1 370 | 0 | 10 | repoussée |  |
| 47 | 3 | 240 |  | 1400 | 60 | 150 | 0 | 10 | battu, 2 à réparer |  |
| 48 | 3 | 260 |  |  |  | 410 | 0 | 10 | repoussée |  |
| 49 | 3 | 260 |  |  |  | 670 | 0 | 10 | repoussée |  |
| 50 | 3 | 240 |  |  | 60 | 850 | 0 | 10 | battu, 2 à réparer |  |
| 51 | 3 | 240 |  |  | 60 | 1 030 | 0 | 10 | battu, 2 à réparer |  |
| 52 | 3 | 260 |  |  |  | 1 290 | 0 | 10 | repoussée |  |

## Déjà avancé : six mois de TITAN, trois séances

Départ : 8 224 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 60 |  |  | 8 404 | 1 | 8 |  | habitant : joren, habitant : lison, tour 1, habitant : marthe |
| 2 | 3 | 260 | 90 |  |  | 8 574 | 2 | 9 | repoussée | remparts 1, village : tour, Effacé : aube-2 |
| 3 | 3 | 260 | 110 |  |  | 8 724 | 3 | 9 | repoussée | auberge 1, l'aventurier, Effacé : aube-3 |
| 4 | 3 | 320 | 130 |  |  | 8 914 | 4 | 9 | repoussée | habitant : gil, forge 1 |
| 5 | 3 | 260 | 150 |  |  | 9 024 | 5 | 9 | repoussée | ecurie 1, habitant : anselme, Effacé : geant |
| 6 | 3 | 320 | 170 |  |  | 9 174 | 6 | 9 | repoussée | infirmerie 1, Effacé : aube-1 |
| 7 | 3 | 260 | 190 | 80 |  | 9 164 | 7 | 9 | repoussée | renard 1 |
| 8 | 3 | 320 | 210 |  |  | 9 274 | 8 | 10 | repoussée | village : fete, marche 1 |
| 9 | 3 | 300 | 480 | 80 |  | 9 014 | 9 | 10 | repoussée | tour 2, page 1 |
| 10 | 3 | 320 | 520 |  |  | 8 814 | 10 | 10 | repoussée | auberge 2 |
| 11 | 3 | 260 | 520 | 80 |  | 8 474 | 11 | 10 | repoussée | renard 2 |
| 12 | 3 | 320 | 540 | 80 |  | 8 174 | 12 | 10 | repoussée | remparts 2 |
| 13 | 3 | 300 | 560 | 80 |  | 7 834 | 13 | 10 | repoussée | infirmerie 2, page 2 |
| 14 | 3 | 320 | 580 |  |  | 7 574 | 14 | 10 | repoussée | ecurie 2 |
| 15 | 3 | 260 | 600 | 80 |  | 7 154 | 15 | 10 | repoussée | marche 2 |
| 16 | 3 | 300 | 620 | 80 | 39 | 6 715 | 16 | 10 | battu, 2 à réparer | forge 2 |
| 17 | 3 | 300 | 860 | 80 |  | 6 075 | 17 | 10 | repoussée | renard 3, page 3 |
| 18 | 3 | 300 | 880 | 160 | 39 | 5 296 | 18 | 10 | battu, 2 à réparer | auberge 3 |
| 19 | 3 | 240 | 900 | 80 | 30 | 4 526 | 19 | 10 | battu, 2 à réparer | infirmerie 3 |
| 20 | 3 | 320 | 920 | 80 |  | 3 846 | 20 | 10 | repoussée | tour 3 |
| 21 | 3 | 300 | 940 | 120 |  | 3 086 | 21 | 10 | repoussée | marche 3, page 4 |
| 22 | 3 | 300 | 960 | 120 |  | 2 306 | 22 | 10 |  | ecurie 3 |
| 23 | 3 | 260 | 1060 | 120 |  | 1 386 | 23 | 10 | repoussée | remparts 3 |
| 24 | 3 | 360 | 1080 | 420 |  | 246 | 24 | 10 | repoussée | forge 3, page 5.25 |
| 25 | 3 | 260 |  | 360 |  | 146 | 24 | 10 | repoussée |  |
| 26 | 3 | 340 |  | 480 |  | 6 | 24 | 10 |  | page 6 |
| 27 | 3 | 260 |  | 120 |  | 146 | 24 | 10 | repoussée |  |
| 28 | 3 | 320 |  | 360 |  | 106 | 24 | 10 | repoussée |  |
| 29 | 3 | 260 |  | 240 |  | 126 | 24 | 10 | repoussée |  |
| 30 | 3 | 300 |  | 360 |  | 66 | 24 | 10 |  |  |
| 31 | 3 | 260 |  | 240 |  | 86 | 24 | 10 | repoussée |  |
| 32 | 3 | 320 |  | 180 |  | 226 | 24 | 10 | repoussée |  |
| 33 | 3 | 260 |  | 480 |  | 6 | 24 | 10 | repoussée |  |
| 34 | 3 | 300 |  | 240 |  | 66 | 24 | 10 |  |  |
| 35 | 3 | 260 |  |  |  | 326 | 24 | 10 | repoussée |  |
| 36 | 3 | 320 |  | 600 |  | 46 | 24 | 10 | repoussée |  |
| 37 | 3 | 260 |  | 240 |  | 66 | 24 | 10 | repoussée |  |
| 38 | 3 | 300 |  | 360 |  | 6 | 24 | 10 |  |  |
| 39 | 3 | 260 |  |  |  | 266 | 24 | 10 | repoussée |  |
| 40 | 3 | 320 |  | 360 |  | 226 | 24 | 10 | repoussée |  |
| 41 | 3 | 240 |  | 400 | 30 | 36 | 24 | 10 | battu, 2 à réparer |  |
| 42 | 3 | 300 |  |  |  | 336 | 24 | 10 |  |  |
| 43 | 3 | 260 |  | 360 |  | 236 | 24 | 10 | repoussée |  |
| 44 | 3 | 320 |  | 360 |  | 196 | 24 | 10 | repoussée |  |
| 45 | 3 | 260 |  | 450 |  | 6 | 24 | 10 | repoussée |  |
| 46 | 3 | 300 |  |  |  | 306 | 24 | 10 |  |  |
| 47 | 3 | 260 |  | 360 |  | 206 | 24 | 10 | repoussée |  |
| 48 | 3 | 320 |  |  |  | 526 | 24 | 10 | repoussée |  |
| 49 | 3 | 260 |  | 600 |  | 186 | 24 | 10 | repoussée |  |
| 50 | 3 | 300 |  |  |  | 486 | 24 | 10 |  |  |
| 51 | 3 | 260 |  | 600 |  | 146 | 24 | 10 | repoussée |  |
| 52 | 3 | 320 |  | 360 |  | 106 | 24 | 10 | repoussée |  |

## Trois séances, mauvaise défense à chaque fois (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 240 | 60 |  |  | 380 | 1 | 4 |  | village : puits, habitant : odile, habitant : joren, tour 1, village : atelier |
| 2 | 3 | 260 | 90 |  |  | 550 | 2 | 5 | repoussée | remparts 1, village : jardin, Effacé : aube-2, habitant : tomaz |
| 3 | 3 | 260 | 110 |  |  | 700 | 3 | 5 | repoussée | auberge 1, l'aventurier, Effacé : aube-3 |
| 4 | 3 | 320 | 130 |  |  | 890 | 4 | 6 | repoussée | forge 1, village : ponton, habitant : perrine, habitant : gil |
| 5 | 3 | 240 | 150 |  | 30 | 950 | 5 | 7 | battu, 1 à réparer | ecurie 1, village : four, habitant : lison, habitant : anselme, Effacé : geant |
| 6 | 3 | 300 | 170 |  | 24 | 1 056 | 6 | 7 | battu, 1 à réparer | infirmerie 1, habitant : ilde, Effacé : aube-1 |
| 7 | 3 | 240 | 190 | 80 | 24 | 1 002 | 7 | 7 | battu, 1 à réparer | habitant : marthe, renard 1 |
| 8 | 3 | 300 | 210 |  | 48 | 1 044 | 8 | 7 | battu, 2 à réparer | marche 1, habitant : sacha |
| 9 | 3 | 280 | 480 | 80 | 48 | 716 | 9 | 8 | battu, 2 à réparer | village : maison, tour 2, page 1 |
| 10 | 3 | 300 | 520 |  | 48 | 448 | 10 | 8 | battu, 2 à réparer | auberge 2 |
| 11 | 3 | 240 | 520 | 80 | 48 | 40 | 11 | 8 | battu, 2 à réparer | renard 2 |
| 12 | 3 | 300 |  |  | 48 | 292 | 11 | 8 | battu, 2 à réparer |  |
| 13 | 3 | 280 |  |  | 48 | 524 | 11 | 8 | battu, 2 à réparer | page 2 |
| 14 | 3 | 300 | 540 | 80 | 24 | 180 | 12 | 8 | battu, 1 à réparer | remparts 2 |
| 15 | 3 | 240 |  |  | 24 | 396 | 12 | 8 | battu, 1 à réparer |  |
| 16 | 3 | 300 | 560 | 80 | 24 | 32 | 13 | 8 | battu, 1 à réparer | infirmerie 2 |
| 17 | 3 | 280 |  |  | 20 | 292 | 13 | 8 | battu, 1 à réparer | page 3 |
| 18 | 3 | 300 |  |  | 20 | 572 | 13 | 8 | battu, 1 à réparer |  |
| 19 | 3 | 240 | 580 |  | 20 | 212 | 14 | 9 | battu, 1 à réparer | village : tour, ecurie 2 |
| 20 | 3 | 300 |  |  | 20 | 492 | 14 | 9 | battu, 1 à réparer |  |
| 21 | 3 | 280 | 600 | 80 | 39 | 53 | 15 | 9 | battu, 2 à réparer | marche 2, page 4 |
| 22 | 3 | 300 |  |  | 39 | 314 | 15 | 9 | battu, 2 à réparer |  |
| 23 | 3 | 240 |  |  | 39 | 515 | 15 | 9 | battu, 2 à réparer |  |
| 24 | 3 | 300 | 620 | 80 | 39 | 76 | 16 | 9 | battu, 2 à réparer | forge 2 |
| 25 | 3 | 280 |  |  | 39 | 317 | 16 | 9 | battu, 2 à réparer | page 5 |
| 26 | 3 | 300 |  |  | 39 | 578 | 16 | 9 | battu, 2 à réparer |  |
| 27 | 3 | 240 |  |  | 39 | 779 | 16 | 9 | battu, 2 à réparer |  |
| 28 | 3 | 300 | 860 | 80 | 39 | 100 | 17 | 9 | battu, 2 à réparer | renard 3 |
| 29 | 3 | 280 |  |  | 39 | 341 | 17 | 9 | battu, 2 à réparer | page 6 |
| 30 | 3 | 300 |  |  | 39 | 602 | 17 | 9 | battu, 2 à réparer |  |
| 31 | 3 | 240 |  |  | 39 | 803 | 17 | 9 | battu, 2 à réparer |  |
| 32 | 3 | 300 | 880 | 160 | 39 | 24 | 18 | 10 | battu, 2 à réparer | auberge 3, village : fete |
| 33 | 3 | 240 |  |  | 39 | 225 | 18 | 10 | battu, 2 à réparer |  |
| 34 | 3 | 300 |  |  | 39 | 486 | 18 | 10 | battu, 2 à réparer |  |
| 35 | 3 | 240 |  |  | 39 | 687 | 18 | 10 | battu, 2 à réparer |  |
| 36 | 3 | 300 | 900 |  | 39 | 48 | 19 | 10 | battu, 2 à réparer | infirmerie 3 |
| 37 | 3 | 240 |  | 80 | 30 | 178 | 19 | 10 | battu, 2 à réparer |  |
| 38 | 3 | 300 |  |  | 30 | 448 | 19 | 10 | battu, 2 à réparer |  |
| 39 | 3 | 240 |  |  | 30 | 658 | 19 | 10 | battu, 2 à réparer |  |
| 40 | 3 | 300 | 920 |  | 30 | 8 | 20 | 10 | battu, 2 à réparer | tour 3 |
| 41 | 3 | 240 |  | 80 | 30 | 138 | 20 | 10 | battu, 2 à réparer |  |
| 42 | 3 | 300 |  |  |  | 438 | 20 | 10 |  |  |
| 43 | 3 | 240 |  |  | 30 | 648 | 20 | 10 | battu, 2 à réparer |  |
| 44 | 3 | 300 |  |  | 30 | 918 | 20 | 10 | battu, 2 à réparer |  |
| 45 | 3 | 240 | 940 | 120 | 30 | 68 | 21 | 10 | battu, 2 à réparer | marche 3 |
| 46 | 3 | 300 |  |  |  | 368 | 21 | 10 |  |  |
| 47 | 3 | 240 |  |  | 30 | 578 | 21 | 10 | battu, 2 à réparer |  |
| 48 | 3 | 300 |  |  | 30 | 848 | 21 | 10 | battu, 2 à réparer |  |
| 49 | 3 | 240 | 960 |  | 30 | 98 | 22 | 10 | battu, 2 à réparer | ecurie 3 |
| 50 | 3 | 300 |  |  |  | 398 | 22 | 10 |  |  |
| 51 | 3 | 240 |  | 120 | 30 | 488 | 22 | 10 | battu, 2 à réparer |  |
| 52 | 3 | 300 |  |  | 30 | 758 | 22 | 10 | battu, 2 à réparer |  |

## Une séance, mauvaise défense à chaque fois (témoin)

Départ : 200 pièces.

| Sem. | Jours | Gains | Bâti | Avatar | Réparé | Solde | Travaux | État du village | Attaque | Nouveautés |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 120 | 60 |  |  | 260 | 1 | 3 |  | village : puits, habitant : odile, habitant : joren, tour 1 |
| 2 | 1 | 120 | 90 |  |  | 290 | 2 | 4 |  | village : atelier, remparts 1 |
| 3 | 1 | 120 | 110 |  |  | 300 | 3 | 4 |  | auberge 1 |
| 4 | 1 | 120 | 130 |  |  | 290 | 4 | 5 |  | village : jardin, l'aventurier, forge 1 |
| 5 | 1 | 200 | 150 |  |  | 340 | 5 | 5 | repoussée | Effacé : aube-2, ecurie 1 |
| 6 | 1 | 120 | 170 |  |  | 290 | 6 | 5 |  | habitant : tomaz, infirmerie 1 |
| 7 | 1 | 180 | 190 | 80 |  | 200 | 7 | 5 |  | renard 1 |
| 8 | 1 | 120 | 210 |  | 24 | 86 | 8 | 6 | battu, 1 à réparer | village : ponton, habitant : perrine, habitant : gil, Effacé : aube-3, marche 1 |
| 9 | 1 | 180 |  |  |  | 266 | 8 | 6 |  |  |
| 10 | 1 | 120 |  |  |  | 386 | 8 | 6 |  |  |
| 11 | 1 | 180 | 480 |  | 48 | 38 | 9 | 6 | battu, 2 à réparer | tour 2 |
| 12 | 1 | 120 |  | 80 |  | 78 | 9 | 7 |  | village : four, habitant : lison, habitant : anselme |
| 13 | 1 | 180 |  |  |  | 258 | 9 | 7 |  | habitant : marthe |
| 14 | 1 | 120 |  |  | 48 | 330 | 9 | 7 | battu, 2 à réparer | habitant : ilde, Effacé : geant |
| 15 | 1 | 180 |  |  |  | 510 | 9 | 7 |  |  |
| 16 | 1 | 120 | 520 |  |  | 110 | 10 | 7 |  | auberge 2 |
| 17 | 1 | 180 |  |  | 48 | 242 | 10 | 7 | battu, 2 à réparer | Effacé : aube-1 |
| 18 | 1 | 160 |  |  |  | 402 | 10 | 7 |  | page 1 |
| 19 | 1 | 180 | 520 |  |  | 62 | 11 | 7 |  | renard 2 |
| 20 | 1 | 120 |  | 80 | 48 | 54 | 11 | 7 | battu, 2 à réparer |  |
| 21 | 1 | 180 |  |  |  | 234 | 11 | 7 |  | habitant : sacha |
| 22 | 1 | 120 |  |  |  | 354 | 11 | 7 |  |  |
| 23 | 1 | 180 |  |  | 48 | 486 | 11 | 7 | battu, 2 à réparer |  |
| 24 | 1 | 120 | 540 |  |  | 66 | 12 | 7 |  | remparts 2 |
| 25 | 1 | 180 |  | 80 |  | 166 | 12 | 8 |  | village : maison |
| 26 | 1 | 120 |  |  | 24 | 262 | 12 | 8 | battu, 1 à réparer |  |
| 27 | 1 | 180 |  |  |  | 442 | 12 | 8 |  |  |
| 28 | 1 | 120 | 560 |  |  | 2 | 13 | 8 |  | infirmerie 2 |
| 29 | 1 | 180 |  | 80 | 20 | 82 | 13 | 8 | battu, 1 à réparer |  |
| 30 | 1 | 160 |  |  |  | 242 | 13 | 8 |  | page 2 |
| 31 | 1 | 180 |  |  |  | 422 | 13 | 8 |  |  |
| 32 | 1 | 120 |  |  | 20 | 522 | 13 | 8 | battu, 1 à réparer |  |
| 33 | 1 | 180 | 580 |  |  | 122 | 14 | 8 |  | ecurie 2 |
| 34 | 1 | 120 |  |  |  | 242 | 14 | 8 |  |  |
| 35 | 1 | 180 |  |  | 20 | 402 | 14 | 8 | battu, 1 à réparer |  |
| 36 | 1 | 120 |  |  |  | 522 | 14 | 8 |  |  |
| 37 | 1 | 180 | 600 | 80 |  | 22 | 15 | 8 |  | marche 2 |
| 38 | 1 | 120 |  |  | 39 | 103 | 15 | 8 | battu, 2 à réparer |  |
| 39 | 1 | 180 |  |  |  | 283 | 15 | 8 |  |  |
| 40 | 1 | 120 |  |  |  | 403 | 15 | 8 |  |  |
| 41 | 1 | 180 |  |  | 39 | 544 | 15 | 8 | battu, 2 à réparer |  |
| 42 | 1 | 160 | 620 | 80 |  | 4 | 16 | 8 |  | page 3, forge 2 |
| 43 | 1 | 180 |  |  |  | 184 | 16 | 8 |  |  |
| 44 | 1 | 120 |  |  | 39 | 265 | 16 | 8 | battu, 2 à réparer |  |
| 45 | 1 | 180 |  |  |  | 445 | 16 | 8 |  |  |
| 46 | 1 | 120 |  |  |  | 565 | 16 | 8 |  |  |
| 47 | 1 | 180 |  |  | 39 | 706 | 16 | 8 | battu, 2 à réparer |  |
| 48 | 1 | 120 |  |  |  | 826 | 16 | 8 |  |  |
| 49 | 1 | 180 | 860 | 80 |  | 66 | 17 | 8 |  | renard 3 |
| 50 | 1 | 120 |  |  | 39 | 147 | 17 | 8 | battu, 2 à réparer |  |
| 51 | 1 | 180 |  |  |  | 327 | 17 | 8 |  |  |
| 52 | 1 | 120 |  |  |  | 447 | 17 | 8 |  |  |
