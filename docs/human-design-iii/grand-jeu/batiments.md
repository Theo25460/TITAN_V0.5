# Les huit bâtiments du village

Dessinés avec Blender, par du code : aucune texture téléchargée, aucune image générée par une IA. Les images sont sur une page privée,
pas dans le dépôt. Rien ici n'est branché au produit.

## La règle de croissance

Un niveau ne pose pas un étage. Il ajoute ce que le village a appris, et **la première version reste visible** : la salle de chaume de
l'auberge, les troncs de la tour, le linteau de la première porte. On doit pouvoir montrer du doigt ce qui était là au début.
La silhouette reste reconnaissable du niveau 1 au niveau 3.

## Les bâtiments

### La forge

Une grosse cheminée, un foyer ouvert, l’enclume devant. Elle ne change jamais de place.

1. On rallume un foyer contre le mur d’une maison tombée. Des planches, des pierres dessus pour que le vent ne les prenne pas.
2. Le vieux mur est remonté. L’atelier se ferme et l’appentis à charbon s’ajoute à gauche.
3. Le ruisseau travaille : une roue, un martinet, une seconde cheminée. L’eau arrive du coteau par une auge de bois.

Abîmé (dessiné au niveau 2) : La cheminée est tombée à travers le toit. Réparé : Bardeaux clairs autour du trou. Le haut de la cheminée est en pierre neuve.

### L’auberge

Un toit de chaume bas, une enseigne à la chope, des tables dehors.

1. Une seule salle. Les voyageurs dorment à côté, sous une toile tendue entre les murs d’une ruine.
2. La ruine est devenue une aile, avec des chambres, une galerie et un escalier.
3. Un porche où passe une charrette, un colombier sur le toit, une treille au-dessus des tables. La première salle n’a pas bougé.

Abîmé (dessiné au niveau 2) : Le toit de l’aile est percé. Bardeaux et chevrons sont tombés au pied du mur. Réparé : Un carré de bardeaux neufs, et l’échelle du couvreur encore appuyée au mur.

### La tour de guet

Haute, étroite en bas, large en haut. On la voit de tout le village.

1. Quatre troncs, une plate-forme, un toit d’écorce. Une semaine de travail.
2. Une vieille souche de pierre, trouvée dans l’herbe, porte une chambre de bois et une cloche.
3. La pierre monte, la galerie fait le tour, un grand feu brûle sous une lanterne. Les troncs du début servent d’étais.

Abîmé (dessiné au niveau 2) : La rambarde a cédé et le toit est crevé. Réparé : Garde-corps en bois clair, solives doublées et bridées de fer.

### Les remparts

Bois, puis pierre, puis pierre et fer. Le linteau de la première porte est encore là.

1. Des pieux taillés en pointe et une porte de planches.
2. Un vrai mur de pierre. Là où la pierre a manqué, on a gardé les pieux.
3. Une porte fortifiée, une herse, des ancres de fer, un chemin de ronde.

Abîmé (dessiné au niveau 2) : Une brèche. Les pierres ont roulé dehors. Réparé : Pierres claires au milieu des vieilles, et l’échafaudage pas encore démonté.

### L’écurie

Un fenil, une poulie, des portes coupées en deux. Les stalles vides disent qui est en route.

1. Deux stalles sous des planches, un enclos, une meule de foin.
2. Une vraie grange. Le foin monte par la poulie. L’abri du début est resté contre elle.
3. Une remise aux chariots ferme la cour. Sur le toit, un cheval de fer montre le vent.

Abîmé (dessiné au niveau 2) : Le coin du toit est tombé avec sa poutre, juste devant une porte. Réparé : Bardeaux, sablière et battant neufs, bien plus clairs que le reste.

### L’infirmerie

La vieille chapelle, son mur à cloche, des herbes partout.

1. Une moitié de toit, une toile sur l’autre. On soigne dehors, près du chaudron.
2. Le toit est complet et la cloche revenue. Une galerie abrite les herbes qui sèchent, avec un jardin de simples.
3. Une serre de verre et une petite maison de bains, avec sa vapeur.

Abîmé (dessiné au niveau 3) : Une branche est tombée sur la serre. Des vitres manquent. Réparé : Des montants neufs. Faute de verre, quelques carreaux sont en toile huilée.

### La tanière du renard

Tout est à la taille d’un renard. Un adulte doit se baisser.

1. Une souche, un trou entre deux racines, une petite porte.
2. Une butte avec une porte ronde, une cheminée minuscule et des obstacles pour jouer.
3. Une tourelle d’osier, un pont de rondins et un perchoir d’où il surveille tout.

Abîmé (dessiné au niveau 2) : La porte est arrachée et le petit mur s’est ouvert. Réparé : Pierres neuves à droite, planches neuves dans la porte.

### Le marché

Des auvents rayés, un grand toit à quatre pans, des étals bien garnis.

1. Deux étals sous une toile, un fanion quand c’est ouvert.
2. Une halle de bois. Le premier étal est resté devant.
3. Une grande halle sur piles de pierre, un bandeau vitré qui éclaire la nuit, une fontaine et la balance du village.

Abîmé (dessiné au niveau 2) : Un étal renversé, des pommes partout, un poteau cassé, le toit percé. Réparé : Une pièce cousue sur la toile, un poteau à moitié neuf, des bardeaux clairs.

## La règle de réparation

- Le dégât a une cause et des restes : ce qui est tombé du toit est par terre, au-dessous.
- La réparation se voit : bois clair, pierre plus pâle, toile d'une autre couleur, souvent un outil laissé là. Rien ne redevient comme neuf.
- Un bâtiment abîmé garde son niveau, comme dans `economie.md` (branche `claude/grand-jeu-economie`).
- Les états sont dessinés à un seul niveau par bâtiment. Les autres niveaux restent à faire si le jeu les montre.

## Refaire ou changer une image

Tout est dans `tools/grand-jeu/batiments/`. Il faut Python avec `bpy`, et les fonds du hameau (commandes en tête de `monde.py`).

| Fichier | Rôle |
|---|---|
| `atelier.py`, `pieces.py` | Matières, pierres, charpentes, toits, objets |
| `auberge.py`, `forge.py`, `tour_guet.py`, `remparts.py`, `ecurie.py`, `infirmerie.py`, `taniere.py`, `marche.py` | Un bâtiment chacun |
| `monde.py` | Le terrain, les places (`SITES`), les vues, le rendu |
| `lointain.py` | Les montagnes et le lac |
| `poids.py`, `page.py` | La mesure du poids, la page |

    python3 monde.py forge-2-abime --lumiere matin --echelle .5 --spp 8 --nu   # essai, environ 20 secondes
    python3 monde.py forge-2-abime --lumiere matin --spp 40                    # image finale, 2 à 5 minutes
    python3 monde.py village-3 --lumiere nuit                                  # le village entier

- **Un seul rendu à la fois** sur une machine de 16 Go : une image finale en demande jusqu'à 9. Deux à la fois, et l'un des deux est tué.
- Ce qui se pose dehors suit le terrain par `pente(nom)`. Sans cela, l'objet flotte dès qu'on s'éloigne du bâtiment.
- `libre()` retire d'une vue rapprochée le voisin qui la cache. La vue du village, elle, montre tout.

## Le poids dans le téléphone

À mesurer sur les images finales avec `poids.py`.
