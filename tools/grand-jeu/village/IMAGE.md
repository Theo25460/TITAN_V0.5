# L'image du village : la grille, et comment elle est faite

Le but fixé par Théo le 29 décembre : passer de « bas de gamme » à « intermédiaire minimum », sans changer la vue, la vallée d'automne ni l'ambiance.
Une note se donne sur une vraie image, 390 x 844 à densité 2, de haut et de près. 14 veut dire : on ne remarque plus de défaut sans le chercher.

| Ce qu'on regarde | Avant | Coin témoin | Ce qui manque encore |
|---|---|---|---|
| Matière du sol | 6 : une tache floue | 15 | les dalles n'ont ni joint ni mousse sur leur bord |
| Contact avec le sol | 5 : tout semble posé sur l'image | 14 | rien de gênant |
| Lumière | 10 | 14 | les grandes ombres du soir et du matin sont encore dures |
| Couleurs | 8 : jaune-vert partout, une seule valeur | 14 | le toit du puits et le bois neuf, un peu clairs |
| Végétation | 5 : autocollants et boules de cartes | 14 | les buissons, les joncs et les fleurs sont les anciens |
| Eau | 5 : un aplat bleu | 15 | l'eau du puits est encore un aplat |
| Échelle | 8 : feuilles plus grandes qu'une tête | 14 | les fleurs hors du coin témoin |
| Composition | 9 | 10 | objets sans raison et prés vides : pas encore traités |
| Netteté | 8 : bords en escalier, points bleus | 12 | la roue à facettes ; la finesse d'écran sur un vrai téléphone |
| Mouvement | 9 | 11 | le vent dans l'herbe et l'eau ; la brume n'a pas été revue |
| **Moyenne** | **7,3** | **13,3** | |

Le coin témoin : autour du puits, de la charrette et de l'arbre à souvenirs, et la rive près de la tour (`TEMOIN` dans `jeu/herbes.mjs`). Le sol, l'eau, les
arbres et les couleurs sont déjà changés partout ; seules les touffes d'herbe et les fleurs sont limitées au coin témoin.

Ce qui fait la différence dans les jeux de village vus de haut de milieu de gamme : le sol a deux échelles de détail, chaque objet assombrit le sol qu'il
touche, l'herbe prend la couleur du pré à son pied, peu de teintes mais des valeurs bien séparées, et le bord entre deux matières n'est jamais une ligne.

## Comment c'est fait

| Quoi | Où | L'idée |
|---|---|---|
| Couleurs d'ensemble | `jeu/palette.mjs` | une table de 32 x 32 x 32 couleurs, calculée au chargement ; le soir garde sa courbe d'origine |
| Ombres de contact | `jeu/creux.mjs` | le village regardé par en dessous donne la hauteur de la première chose au-dessus du sol ; deux flous. Refait seulement quand un bâtiment change, par morceaux |
| Où pousse l'herbe | `jeu/herbes.mjs` | au bord des chemins, contre les objets, en bouquets ; la place des objets est lue dans le décor lui-même |
| Arbres | `jeu/arbres.mjs` | des bouquets sur un houppier, éclairés comme un volume |
| Sol, eau, feuillages | `jeu/lumiere.mjs` | `SOL_F`, `eau`, `FEUILLE_F`, `herbes` |
| Matières dessinées | `atelier/matieres_sol.py` | gazon, touffes, bouquets de feuilles : dessinés brin par brin, aucune image du commerce ni d'IA |

Deux pièges déjà payés : la toile doit être demandée sans transparence (`moteur.mjs`), sinon chaque bord lissé laisse passer le bleu de la page ; et une
lecture de matière dans une branche se fait avec `lire()`, dont la finesse est calculée une fois.

`IMAGE-temoin.jpg` : le coin témoin avant et après, mêmes caméras, même heure (puits, rive, vue moyenne, arbre jeune).

## Le tour des défauts, depuis le 30 décembre

Une liste de 17 défauts vus dans les dix premières secondes, corrigés par petits lots (branche `claude/village-graphisme`).

| Quoi | Où | L'idée |
|---|---|---|
| Vagues et reflets du lac | `jeu/ondes.mjs`, `eau` | une image de vagues calculée au chargement, lue à trois tailles ; la Cime se reflète par le calcul, la scène n'est pas dessinée deux fois |
| Barques sèches | `BARQUES`, dans `jeu/lumiere.mjs` | l'eau ne se dessine pas dans leur coque : leur place y est recopiée de `atelier/village.py`, à changer aux deux endroits |
| Herbe | `SOL_F` : `bosse` | des mottes avec un côté au soleil ; elles restent visibles quand le brin ne l'est plus |
| Arbre à souvenirs | `effacer`, dans `jeu/souvenirs.mjs` ; `TROUEE`, dans `FEUILLE_F` | les feuilles s'ouvrent devant ceux qui passent derrière, trois trouées au plus ; il ne se vide que pendant une attaque |
| Ombres douces | `douce`, dans `jeu/lumiere.mjs` | une ombre jetée de loin a un bord flou, celle d'un objet proche reste nette ; pas au niveau « léger » |
| Toits de planchettes | `DECOR_F` | une seule famille de couleur, usée par grandes plages ; les planchettes gardent un peu de leur teinte |
| Écorce | `DECOR_F`, matière 3 | deux tailles de la même image et de longues crevasses |
| Seaux, bols | `tour`, dans `jeu/choses.mjs` | 1,7 fois plus de côtés de près |
| Vigne, fleurs, chaume, four | `jeu/feuilles.mjs`, matières 7 à 10 de `DECOR_F` | tout se fait à la lecture du modèle, sans triangle de plus : la feuille est découpée dans son losange ; les pierres du four sont ramenées au galbe de la terre, et les joues de sa façade vont jusqu'à l'arc. L'image du chaume a cinq rangs plus sombres au bout : la matière leur rend la même clarté |
| Couleurs à l'ombre | `DECOR_F`, `SOL_F`, `herbes` | le jour, l'ombre reçoit aussi la lumière chaude du pré ; la nuit ne change pas |
| Tabliers | `DEVANT`, dans `jeu/habits.mjs` | cuir et lin, sous la ceinture, comptés onze centimètres plus près de l'œil |
| Visages | `AIR` et `visage`, dans `jeu/habits.mjs` | coins de la bouche et sourcils déplacés dans la matière, mesurés sur les yeux de chacun ; `uMine` : 0,5 au repos, 1 quand on touche quelqu'un ou qu'il salue |
| Petits pas pour se replacer | `replacer`, dans `jeu/vivant.mjs` | un pied se pose, puis l'autre ; celui qui porte ne glisse pas |
| Doigts, jambes | `jeu/vivant.mjs`, `cadence` dans `jeu/gens.mjs` | une main vide bouge un peu ; les jambes suivent la vitesse du corps |
| Temps d'une image | `jeu/lieu.mjs`, `DECOR_F` | le sol se peint après ce qui le cache ; une image n'est lue que là où elle sert |
| Remparts de près | `voileBas`, dans leur fiche | la hauteur où commence l'effacement : ici tout s'efface, sinon des morceaux restaient en l'air |

Avec `PAGES=1`, `atelier/vues.mjs` ne dessine qu'un village à la fois : plus long (sept minutes pour le décor), mais une petite machine le supporte.

## Ce que cela coûte

| 390 x 844, densité 2 | Avant | Après | Limite |
|---|---|---|---|
| Vague de 38, village complet, vue la plus haute : triangles au pire | 117 429 | 121 775 | 150 000 |
| Même moment : appels de dessin au pire | 61 | 62 | 80 |
| Vue d'ensemble, le jour : triangles, appels | 104 539, 56 | 109 697, 57 | |
| Données d'un village neuf | 4,50 Mo | 4,79 Mo | 7 Mo, code compris |
| Temps d'une image en rendu logiciel, sans carte graphique | 482 ms | 528 ms | à refaire sur un téléphone |

La dernière ligne ne compare que les deux versions entre elles, à 15 % près. Aucun téléphone n'a été mesuré, et les trois niveaux de qualité ne sont pas encore faits.
Dans ce rendu lent, `essai.mjs` et `maladroit.mjs` prennent parfois un appui bref pour un appui long : `PAGE="village/index.html?points=.5"` rend l'image assez fluide.

## Où reprendre

Le chantier est fini. Fait aussi depuis : l'allègement (mesures dans `README.md`), les vitres allumées le soir, les nappes d'herbe haute dans les prés, l'ombre
sous les pieds (`jeu/pieds.mjs`), la bâche cousue, et rien devant les ruines avant le début d'un chantier.

- Un modèle `.glb` a changé : `node atelier/vues.mjs verifier`, puis `node atelier/vues.mjs <nom>`. Sinon la forme reste entière, juste plus lourde.
- Reste : une vraie mesure sur téléphone (fluidité et mémoire), les ombres du soir encore dures, les dalles sans mousse. Les notes du tableau datent du coin témoin.
