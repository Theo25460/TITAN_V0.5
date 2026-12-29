# Le grand jeu, la progression : deux ans, sept personnes

Fichier produit par `node tools/grand-jeu/progression/simulation.mjs --ecrire`, graine 20261228. Ne pas le modifier à la main : un essai compare. Les règles et la lecture sont dans
`docs/human-design-iii/grand-jeu/progression.md`.

« Grande nouveauté » : un habitant, un bâtiment, un niveau, un Effacé jamais vu, un moment de vie, une fête ou un changement du village. Les étapes, les styles et les petites surprises n'y sont pas.
« Rien de neuf » compte tout, même une petite surprise jamais vue. Une absence ne compte pas comme un moment sans rien : la personne n'était pas là.
Cette simulation compte des nouveautés. **Elle ne mesure pas le plaisir.**

## L'arrivée

| Personne | Village complet | Plus longue attente sans poser une étape | Attaques en un an | Qui abîment | Choix ouverts, au moins |
|---|---|---|---|---|---|
| Occasionnel, 1 séance | semaine 100 | 14 jours | 16 | 8 en deux ans | 2 |
| Régulier, 3 séances | semaine 72 | 17 jours | 24 | 14 en deux ans | 2 |
| Très actif, 5 ou 6 séances | semaine 65 | 14 jours | 24 | 20 en deux ans | 2 |
| Irrégulier, 0 à 4 séances | pas en deux ans | 37 jours | 19 | 11 en deux ans | 2 |
| Interruption de 8 semaines | semaine 81 | 17 jours | 21 | 15 en deux ans | 2 |
| Constructeur, 3 séances | semaine 65 | 14 jours | 24 | 15 en deux ans | 2 |
| Personnalisation, 3 séances | pas en deux ans | ne bâtit que le début | 24 | 21 en deux ans | 2 |

## Habitants arrivés, sur 16

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 2 | 5 | 8 | 11 | 16 | 16 |
| Régulier, 3 séances | 4 | 5 | 8 | 11 | 16 | 16 |
| Très actif, 5 ou 6 séances | 4 | 5 | 8 | 11 | 16 | 16 |
| Irrégulier, 0 à 4 séances | 2 | 5 | 7 | 9 | 14 | 16 |
| Interruption de 8 semaines | 4 | 5 | 8 | 9 | 16 | 16 |
| Constructeur, 3 séances | 4 | 5 | 8 | 11 | 16 | 16 |
| Personnalisation, 3 séances | 4 | 5 | 8 | 11 | 16 | 16 |

## Bâtiments debout, sur 11, sans compter le puits

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 1 | 4 | 7 | 8 | 11 | 11 |
| Régulier, 3 séances | 3 | 5 | 7 | 9 | 11 | 11 |
| Très actif, 5 ou 6 séances | 3 | 5 | 7 | 8 | 11 | 11 |
| Irrégulier, 0 à 4 séances | 0 | 3 | 6 | 8 | 10 | 11 |
| Interruption de 8 semaines | 3 | 5 | 7 | 8 | 11 | 11 |
| Constructeur, 3 séances | 3 | 5 | 6 | 9 | 11 | 11 |
| Personnalisation, 3 séances | 3 | 5 | 7 | 8 | 8 | 8 |

## Niveaux finis, sur 27

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 1 | 4 | 9 | 13 | 20 | 27 |
| Régulier, 3 séances | 3 | 6 | 10 | 16 | 23 | 27 |
| Très actif, 5 ou 6 séances | 3 | 6 | 11 | 16 | 24 | 27 |
| Irrégulier, 0 à 4 séances | 0 | 4 | 8 | 12 | 19 | 26 |
| Interruption de 8 semaines | 3 | 6 | 10 | 13 | 21 | 27 |
| Constructeur, 3 séances | 3 | 6 | 10 | 17 | 24 | 27 |
| Personnalisation, 3 séances | 3 | 5 | 7 | 10 | 10 | 10 |

## Moments de vie vécus, sur 96

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 0 | 3 | 12 | 25 | 51 | 90 |
| Régulier, 3 séances | 0 | 3 | 12 | 25 | 51 | 96 |
| Très actif, 5 ou 6 séances | 0 | 3 | 12 | 25 | 51 | 96 |
| Irrégulier, 0 à 4 séances | 0 | 3 | 12 | 24 | 47 | 91 |
| Interruption de 8 semaines | 0 | 3 | 12 | 19 | 44 | 88 |
| Constructeur, 3 séances | 0 | 3 | 12 | 25 | 51 | 96 |
| Personnalisation, 3 séances | 0 | 3 | 12 | 25 | 51 | 96 |

## Grandes nouveautés par semaine, depuis la date d'avant

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 3,0 | 3,7 | 2,6 | 1,9 | 1,8 | 1,3 |
| Régulier, 3 séances | 7,0 | 3,3 | 2,5 | 2,0 | 1,8 | 1,4 |
| Très actif, 5 ou 6 séances | 8,0 | 3,0 | 2,6 | 1,9 | 1,8 | 1,4 |
| Irrégulier, 0 à 4 séances | 2,0 | 4,0 | 2,5 | 1,7 | 1,7 | 1,5 |
| Interruption de 8 semaines | 7,0 | 3,3 | 2,5 | 1,0 | 1,9 | 1,4 |
| Constructeur, 3 séances | 7,0 | 3,3 | 2,5 | 2,1 | 1,8 | 1,4 |
| Personnalisation, 3 séances | 7,0 | 3,0 | 2,3 | 1,8 | 1,5 | 1,3 |

## Part des passages avec quelque chose de jamais vu

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 100 % | 100 % | 71 % | 55 % | 59 % | 66 % |
| Régulier, 3 séances | 100 % | 100 % | 58 % | 55 % | 51 % | 45 % |
| Très actif, 5 ou 6 séances | 100 % | 96 % | 60 % | 52 % | 55 % | 44 % |
| Irrégulier, 0 à 4 séances | 100 % | 93 % | 63 % | 53 % | 59 % | 56 % |
| Interruption de 8 semaines | 100 % | 100 % | 58 % | 50 % | 47 % | 46 % |
| Constructeur, 3 séances | 100 % | 95 % | 55 % | 55 % | 53 % | 47 % |
| Personnalisation, 3 séances | 100 % | 100 % | 51 % | 55 % | 53 % | 39 % |

## Le plus long moment sans rien de neuf, en jours

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 2 | 5 | 7 | 7 | 7 | 8 |
| Régulier, 3 séances | 1 | 2 | 5 | 5 | 5 | 6 |
| Très actif, 5 ou 6 séances | 1 | 2 | 5 | 5 | 5 | 5 |
| Irrégulier, 0 à 4 séances | 2 | 4 | 5 | 5 | 7 | 7 |
| Interruption de 8 semaines | 1 | 2 | 5 | 5 | 5 | 6 |
| Constructeur, 3 séances | 1 | 3 | 5 | 5 | 5 | 5 |
| Personnalisation, 3 séances | 1 | 2 | 5 | 5 | 5 | 6 |

## Le plus long moment sans grande nouveauté, en jours

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 5 | 7 | 7 | 7 | 7 | 12 |
| Régulier, 3 séances | 3 | 5 | 7 | 7 | 7 | 10 |
| Très actif, 5 ou 6 séances | 4 | 7 | 6 | 7 | 7 | 9 |
| Irrégulier, 0 à 4 séances | 7 | 5 | 7 | 10 | 10 | 10 |
| Interruption de 8 semaines | 3 | 5 | 7 | 7 | 7 | 10 |
| Constructeur, 3 séances | 3 | 5 | 7 | 7 | 7 | 10 |
| Personnalisation, 3 séances | 3 | 7 | 7 | 7 | 7 | 10 |

## Périodes d'ennui : plus de dix jours sans grande nouveauté

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 0 | 0 | 0 | 0 | 0 | 3 |
| Régulier, 3 séances | 0 | 0 | 0 | 0 | 0 | 0 |
| Très actif, 5 ou 6 séances | 0 | 0 | 0 | 0 | 0 | 0 |
| Irrégulier, 0 à 4 séances | 0 | 0 | 0 | 0 | 0 | 0 |
| Interruption de 8 semaines | 0 | 0 | 0 | 0 | 0 | 0 |
| Constructeur, 3 séances | 0 | 0 | 0 | 0 | 0 | 0 |
| Personnalisation, 3 séances | 0 | 0 | 0 | 0 | 0 | 0 |

## Jours entre deux récompenses, en moyenne : pièces, étape, arrivée, style, moment de vie

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 3,5 | 3,3 | 5,1 | 5,7 | 4,8 | 4,1 |
| Régulier, 3 séances | 1,8 | 2,1 | 2,3 | 1,9 | 2,1 | 1,9 |
| Très actif, 5 ou 6 séances | 1,2 | 1,4 | 1,4 | 1,4 | 1,4 | 1,3 |
| Irrégulier, 0 à 4 séances | 7,0 | 2,3 | 2,5 | 3,1 | 2,9 | 2,8 |
| Interruption de 8 semaines | 1,8 | 2,1 | 2,3 | 2,0 | 2,2 | 1,9 |
| Constructeur, 3 séances | 1,8 | 2,1 | 2,3 | 1,9 | 2,1 | 1,9 |
| Personnalisation, 3 séances | 1,8 | 2,1 | 2,3 | 1,9 | 2,2 | 1,9 |

## Le plus long délai entre deux récompenses, en jours

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 5 | 7 | 7 | 7 | 7 | 7 |
| Régulier, 3 séances | 2 | 3 | 3 | 3 | 3 | 3 |
| Très actif, 5 ou 6 séances | 2 | 3 | 3 | 3 | 3 | 3 |
| Irrégulier, 0 à 4 séances | 7 | 4 | 6 | 10 | 8 | 10 |
| Interruption de 8 semaines | 2 | 3 | 3 | 3 | 3 | 3 |
| Constructeur, 3 séances | 2 | 3 | 3 | 3 | 3 | 3 |
| Personnalisation, 3 séances | 2 | 3 | 3 | 3 | 3 | 3 |

## Pièces en poche

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 290 | 430 | 97 | 92 | 54 | 196 |
| Régulier, 3 séances | 130 | 80 | 10 | 118 | 14 | 674 |
| Très actif, 5 ou 6 séances | 60 | 70 | 105 | 126 | 20 | 50 |
| Irrégulier, 0 à 4 séances | 200 | 50 | 60 | 77 | 109 | 112 |
| Interruption de 8 semaines | 130 | 80 | 10 | 227 | 57 | 2 |
| Constructeur, 3 séances | 130 | 180 | 80 | 94 | 21 | 1 781 |
| Personnalisation, 3 séances | 30 | 340 | 1 215 | 599 | 328 | 439 |

## Réparations, part des gains depuis le début

|  | 7 jours | 30 jours | 3 mois | 6 mois | 1 an | 2 ans |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 0 % | 0 % | 3 % | 6 % | 5 % | 5 % |
| Régulier, 3 séances | 0 % | 0 % | 11 % | 8 % | 8 % | 6 % |
| Très actif, 5 ou 6 séances | 0 % | 0 % | 9 % | 9 % | 9 % | 9 % |
| Irrégulier, 0 à 4 séances | 0 % | 0 % | 12 % | 8 % | 6 % | 7 % |
| Interruption de 8 semaines | 0 % | 0 % | 11 % | 8 % | 10 % | 7 % |
| Constructeur, 3 séances | 0 % | 0 % | 11 % | 8 % | 7 % | 7 % |
| Personnalisation, 3 séances | 0 % | 0 % | 8 % | 6 % | 10 % | 9 % |

## Le régulier, jour par jour : ce qui arrive de grand

| Jour | Quoi |
|---|---|
| 1 | arrivée : isaure, arrivée : joren, tour 1 |
| 3 | arrivée : marthe, remparts 1 |
| 5 | arrivée : lison, auberge 1 |
| 15 | arrivée : tomaz, tour 2 |
| 22 | ecurie 1 |
| 29 | renard 1 |
| 36 | arrivée : thais, forge 1 |
| 57 | arrivée : odile |
| 64 | auberge 2 |
| 78 | renard 2 |
| 85 | arrivée : solene, infirmerie 1 |
| 99 | remparts 2 |
| 113 | arrivée : cyprien |
| 120 | infirmerie 2 |
| 129 | marche 1 |
| 141 | arrivée : sacha |
| 148 | ecurie 2 |
| 166 | marche 2 |
| 169 | arrivée : basile |
| 176 | four 1 |
| 197 | arrivée : ruben, forge 2 |
| 225 | arrivée : nine, renard 3 |
| 239 | moulin 1 |
| 253 | arrivée : gil |
| 269 | auberge 3 |
| 281 | arrivée : maia |
| 288 | scene 1 |
| 309 | arrivée : anselme |
| 325 | infirmerie 3 |
| 358 | tour 3 |
| 393 | marche 3 |
| 428 | ecurie 3 |
| 463 | remparts 3 |
| 498 | forge 3 |
