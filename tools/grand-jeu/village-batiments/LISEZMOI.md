# Bâtiments du village vu de haut

Au format demandé par la session du jeu (29/12/2026). Aperçus dans le vrai village : `apercu/<nom>.webp` (ruine, niveau 1, chantier du 2, niveau 2, chantier du 3, niveau 3, toit percé, puis refait ou un second trou ; auberge et tour : niveaux 2 et 3 finis, l'escalier, les trous).

- `<nom>-0.glb` : la ruine. `-1` à `-3` : une forme entière par niveau. Écrits par `ecrire()` du village, même `_M`, compressés de la même façon.
- `<nom>.mjs` : ce que le jeu doit savoir. `LIEUX`, `GESTE` (quand le geste ne porte pas le nom du lieu), `CONTACT`, `pieces(f)`, `FEU`, `FUMEE`, `ETAPES`, `TROU`, `REPARER`. Ils importent `places.mjs`, sauf la forge ; aucune autre dépendance.

| Fichier | De près | De loin | Poids |
|---|---|---|---|
| forge-0 | 3 934 triangles | 720 | 67 Ko |
| forge-1 | 3 440 | 767 | 75 Ko |
| forge-2 | 4 291 | 1 213 | 99 Ko |
| forge-3 | 4 043 | 1 443 | 99 Ko |
| remparts-0 | 3 868 | 614 | 56 Ko |
| remparts-1 | 4 016 | 1 169 | 73 Ko |
| remparts-2 | 4 647 | 1 456 | 85 Ko |
| remparts-3 | 4 950 | 1 470 | 81 Ko |
| ecurie-0 | 2 148 | 412 | 37 Ko |
| ecurie-1 | 2 101 | 654 | 41 Ko |
| ecurie-2 | 3 474 | 1 141 | 70 Ko |
| ecurie-3 | 4 879 | 1 455 | 100 Ko |
| taniere-0 | 1 184 | 340 | 28 Ko |
| taniere-1 | 1 522 | 389 | 34 Ko |
| taniere-2 | 1 746 | 671 | 41 Ko |
| taniere-3 | 2 309 | 839 | 48 Ko |
| marche-0 | 1 581 | 443 | 32 Ko |
| marche-1 | 2 444 | 724 | 44 Ko |
| marche-2 | 3 578 | 892 | 65 Ko |
| marche-3 | 4 993 | 1 485 | 90 Ko |
| infirmerie-0 | 2 232 | 404 | 41 Ko |
| infirmerie-1 | 2 139 | 486 | 39 Ko |
| infirmerie-2 | 3 575 | 975 | 70 Ko |
| infirmerie-3 | 4 908 | 1 271 | 93 Ko |
| auberge-1 | 3 228 | 617 | 60 Ko |
| auberge-2 | 3 441 | 1 092 | 67 Ko |
| auberge-3 | 4 865 | 1 466 | 99 Ko |
| tour-1 | 1 390 | 576 | 31 Ko |
| tour-2 | 2 586 | 912 | 56 Ko |
| tour-3 | 3 297 | 1 226 | 72 Ko |
| four-0 | 241 | 183 | 8 Ko |
| four-1 | 1 428 | 461 | 31 Ko |
| moulin-0 | 366 | 123 | 11 Ko |
| moulin-1 | 2 745 | 377 | 34 Ko |
| moulin-ailes | 716 | 100 | 8 Ko |
| scene-0 | 318 | 154 | 9 Ko |
| scene-1 | 1 082 | 323 | 18 Ko |

## Les dégâts

Aperçus : `apercu/degats.webp` (tour, auberge), `degats-2.webp` (puits, remparts, forge, écurie), `degats-3.webp` (les six autres). Deux états par niveau, tirés du modèle sain : 1, abîmé (toit percé, planches arrachées, volet qui pend) ; 2, ravagé (toit tombé, mur ouvert, débris).

- `nom-N.glb` : chaque pièce sait quand elle part. Sa classe (0 tient, 1 part à l'état 1, 2 part à l'état 2) est dans la place libre de l'octet de matière, `_M.x`. Le jeu actuel l'ignore sans dommage.
- `nom-N-degats.glb` : à charger seulement pour une attaque. Un seul maillage : l'intérieur découvert, les bords de brèche, ce qui est tombé, les morceaux qui volent (`_PIECE`, 1 à 5). Il se montre avec la matière et la place du bâtiment.
- `eclats.mjs` : pour chaque morceau, d'où il part, où il finit, à quel état.
- `degats(objet, etat, refait)`, dans `places.mjs` : à appeler sur les deux fichiers. Il ôte de la liste les triangles partis : aucune matière à changer, l'ombre suit. `refait`, de 0 à 1, remet les pièces dans l'ordre du chantier. `classes(geometrie)` donne la même information en attribut.

| Fichier | Triangles | Poids |
|---|---|---|
| puits-1 -degats | 1 514 | 27 Ko |
| auberge-1, 2, 3 -degats | 1 425, 2 027, 2 395 | 29, 38, 43 Ko |
| tour-1, 2, 3 -degats | 591, 1 621, 1 851 | 12, 32, 34 Ko |
| remparts-1, 2, 3 -degats | 1 745, 2 396, 2 368 | 29, 39, 40 Ko |
| forge-1, 2, 3 -degats | 1 326, 1 719, 2 139 | 26, 32, 40 Ko |
| ecurie-1, 2, 3 -degats | 1 021, 1 334, 1 565 | 20, 25, 29 Ko |
| taniere-1, 2, 3 -degats | 463, 1 154, 1 460 | 9, 21, 27 Ko |
| infirmerie-1, 2, 3 -degats | 1 729, 1 354, 2 005 | 29, 25, 35 Ko |
| marche-1, 2, 3 -degats | 770, 1 085, 1 769 | 16, 22, 31 Ko |
| four-1 -degats | 1 514 | 25 Ko |
| moulin-1 -degats | 1 345 | 25 Ko |
| scene-1 -degats | 732 | 14 Ko |

- **Rien ne reste en l'air** : `degats.soutenir` suit les contacts depuis le sol. Une pièce qui perd son appui (fer à cheval sans pignon, marche sans mur) part avec lui, et un débris qui flotte n'est pas écrit.
- **Toiles** : elles se déchirent maille par maille, et `lambeaux` ajoute des pointes inégales au bord. `d.vide(…)` garde une pièce libre de débris (la chambre derrière la porte de l'infirmerie).
- **Patine** : les douze bâtiments ont maintenant `PATINE[0] = 1`. `PAS[0]` règle la finesse des teintes : plus petit, le fichier est plus léger. Aperçu des cinq derniers : `apercu/patine-cinq.webp`.
- **Puits** : `puits-1.glb` remplace celui du jeu (même dessin, mêmes 1 712 triangles, classes en plus). Ses deux poteaux restent debout, car le jeu y accroche le treuil. Sa fiche n'a pas encore de `trou` : sans lui, le jeu ne le casse pas.
- **Moulin** : `moulin-ailes.glb` porte les mêmes classes. Appeler `degats` aussi sur les ailes : à l'état 1, une toile manque ; à l'état 2, une aile entière et deux toiles.
- Ce que le jeu pose lui-même sur un bâtiment (pains, paniers, outils, habitants) reste en l'air quand la pièce tombe : à cacher à l'état 2.

Dans un script de bâtiment : `DEGATS`, `tombe` et `ECLATS` (mode d'emploi en tête de `atelier/degats.py`).

## La forge

1. Ruine : la hotte ouverte, des poutres brûlées, une roue de charrette dans l'herbe.
2. Niveau 1 : un toit de planches lestées de pierres, le foyer rallumé.
3. Niveau 2 : des bardeaux, une haute cheminée coiffée, l'appentis à charbon, la meule. Les planches du niveau 1 restent dessous.
4. Niveau 3 : un bas fourneau rond, sa gueule rouge vue d'en haut, une passerelle, un lanterneau, la grille du village en cours, appuyée à l'appentis. Pas de roue à eau, le lac est trop loin.

## Les remparts

Dessinés directement à leur place, sans site : base 0. Le passage de la porte reste libre à tous les niveaux.

1. Ruine : les quatre vieux murs, deux jambages, le linteau cassé au bord du chemin.
2. Niveau 1 : une palissade de pieux derrière les vieilles pierres, une porte de planches, une corne pendue à la traverse.
3. Niveau 2 : le mur remonté en pierre claire sur la vieille pierre sombre, des créneaux, une porte voûtée. Les pieux restent aux deux angles, où la pierre a manqué.
4. Niveau 3 : deux tours inégales, une chambre de planches, la herse, un chemin de ronde couvert, des ancres de fer, deux paniers de braise.

- Un trou par niveau (`TROU[n]`), toujours dans du bois : l'effet du jeu garde la pierre. À la tour et à l'auberge, son milieu est au-dessus du toit : les bardeaux partent, on voit le plancher du grenier, et à la tour les chevrons cassés.
- À retirer du décor : les quatre vieux murs et les cinq éboulis. Le sapin en (-2,1 ; -35,1) est déjà retiré par le jeu (« degage » dans `fiche-remparts.mjs`) ; il reste visible dans les aperçus de ce dossier.

## L'écurie

1. Ruine : la charpente nue de la grange, une demi-porte qui pend, un abreuvoir vide.
2. Niveau 1 : deux stalles sous des planches, leurs portes coupées en deux, un enclos, une meule. La charpente d'à côté attend.
3. Niveau 2 : une grange à pignon contre les stalles, le foin monte par la poulie.
4. Niveau 3 : une remise et son chariot, deux lucarnes, un pigeonnier, un cheval de fer qui montre le vent, une auge de pierre, un portique au fer à cheval.

- À retirer du décor : la grange en ruine, et les touffes d'herbe dans les stalles (`x 8,9 à 11,8`, `z -21,4 à -17,5`).
- Les bêtes : `BETES` dans `ecurie.mjs`. L'âne de Joren dès le niveau 1, le cheval au niveau 2. L'abreuvoir, le pansage et le balai de Joren partagent l'enclos : une seule de ces places à la fois.

## La tanière

Entre le potager et l'abri, à la taille d'un renard : la grande porte ronde fait 0,9 m.

1. Ruine : une souche creuse et un terrier effondré.
2. Niveau 1 : un chapeau de chaume sur la souche, une petite porte entre les racines.
3. Niveau 2 : une butte d'herbe, un mur et une porte ronde, une cheminée, un tronc creux, un cerceau, deux haies.
4. Niveau 3 : une tourelle d'osier, un pont de rondins par-dessus la souche, un perchoir avec son coussin et son fanion.

- `RENARD` : ses places pour dormir et s'asseoir à chaque niveau, et le tour qu'il fait au trot. Il n'a pas de geste de saut : il contourne les haies.
- L'arbre rouge de droite lui fait de l'ombre presque partout ; l'éclaircir ou le déplacer aiderait.

## L'infirmerie

L'arche de la vieille chapelle ne bouge pas : on la reconnaît à chaque niveau.

1. Ruine : l'arche, trois bouts de murs, la cloche tombée dans l'herbe, des simples partout.
2. Niveau 1 : une moitié de toit en planches, une toile sur l'autre, trois couches, la cloche à une potence.
3. Niveau 2 : la nef fermée, un pignon et sa cloche, une vitre ronde, une galerie où sèchent les herbes, trois carrés de simples.
4. Niveau 3 : une serre de verre, une petite maison de bains et sa cuve, une toile verte à feuille blanche. Pas de croix rouge : c'est un emblème protégé.

- À retirer du décor : l'arche et ses murs, les touffes d'herbe à moins de 2,4 m de (-13,2 ; 24,8), et deux arbres, en (-17,4 ; 17,6) et (-9,8 ; 28,0). Le premier cache tout le bâtiment. Les images d'aperçu sont prises sans eux.
- Au début du niveau 2, la toile et la potence s'en vont d'un coup.

## Le marché

Au nord du puits, tourné vers la place : x 7,6 ; z 14,2 ; angle 0,1 ; base 0,07. Rien à aplanir.

1. Ruine : six bouts de piles, le vieux pavage, un comptoir écroulé, une toile déchirée.
2. Niveau 1 : deux étals sous des toiles rayées, bleue et ocre, un fanion.
3. Niveau 2 : une halle de bois à quatre pans derrière les étals.
4. Niveau 3 : des piles de pierre, un lanterneau à carreaux de couleur, une fontaine, la balance du village, des guirlandes.

- `peser`, `compter` et `auner` se font au même comptoir : montrer `pieces` ou `etoffe` à la place de `poids`.
- L'arbre en (12,8 ; 11,6) cache la fontaine : le déplacer aiderait. Les aperçus sont pris sans lui.

## L'auberge

La ruine reste celle du village.

1. Niveau 2 : une aile à colombages, blanche, un étage, une galerie de bois et son escalier ; deux tables dehors.
2. Niveau 3 : une seconde aile sur un passage voûté, un clocheton de bardeaux, une treille au-dessus des tables, une charrette et ses tonneaux.

- La patine : `PATINE[0] = 1` dans le dessin d'un bâtiment, et `patine` (atelier/commun.py) peint le temps sommet par sommet, sans un triangle ni une image de plus : pied des murs terreux, bois grisé, mousse au nord et dans les bas de pente, chaux tachée, rangs de chaume qui ondulent. Une teinte rangée dans `FIXE` n'est jamais touchée (les volets). Avant et après : `apercu/auberge-patine.webp`. La nuit n'a pas été regardée : les vitres sont plus sombres le jour, à éclairer si elles paraissent éteintes le soir.
- Le niveau 1 de l'auberge et de la tour est maintenant ici (`auberge-1.glb`, `tour-1.glb`) : mêmes murs, mêmes places et même ordre de pose que celui du jeu, avec la finition des niveaux 2 et 3. L'auberge gagne une lucarne sous le chaume, la tour perd ses toiles rouges pour une laine ocre rayée.
- Le soir : `allumer(objet, k)`, dans `places.mjs` (repris par `auberge.mjs`, `tour.mjs`, `ecurie.mjs`), allume les vitres et les lanternes de 0 (jour) à 1 (nuit), et réchauffe le bois et la pierre autour d'elles. L'appeler sur le bâtiment déjà posé à sa place. Aperçu : `apercu/nuit.webp`.
- Pour qu'elles éclairent vraiment, deux gestes du côté du jeu : donner `LAMPE[niveau]` de `tour.mjs` (puis de `ecurie.mjs`) aux deux places libres de `soir.poser` (`[x, y, z, f]`, là où sont les deux `[0, -60, 0, 0]`) ; appliquer `nuit-jeu.patch` à `village/jeu/lumiere.mjs` (trois lignes). Sans ce second geste, le brouillard décolore la lampe et ce qu'elle éclaire. L'aperçu est fait avec les deux.
- L'écurie a la même finition que l'auberge et la tour : planches vieillies, bardeaux inégaux, portes vert passé, lanterne à la grande porte. Avant et après : `apercu/ecurie-patine.webp`.
- Les volets : `VOLETS` donne les couleurs, `repeindre(objet, "ocre")` change celles d'un bâtiment déjà chargé. Essayé sur l'auberge du jeu (niveau 1) et sur les niveaux 2 et 3. Au niveau 1, vu d'en haut, on voit surtout la porte changer : l'avancée du toit cache les volets.
- L'escalier descend tout droit de la galerie vers la place, sans croiser le garde-corps. `ESCALIER.bas` et `ESCALIER.haut` donnent le pied et le palier, pour qui monte.
- À retirer du décor : la clôture de (-15,0 ; 2,2) à (-18,2 ; 9,8), au pied de l'escalier, et les arbres en (-16,2 ; 6,6) et (-21,6 ; 12,2). Les aperçus sont pris sans eux.

## La tour

1. Niveau 2 : une chambre de guet en bois sur la vieille pierre, un balcon devant, une cloche.
2. Niveau 3 : le balcon fait le tour, une seconde chambre de pierre, un feu sous un petit toit, une poulie.

- Le guetteur se tient au balcon, pas sous le toit : la caméra le voit d'en haut. Ses pieds sont à la hauteur absolue `y` 6,065.

## Le four, le moulin, la petite scène

Une ruine et un seul niveau, en deux journées. Aperçu commun : `apercu/four-moulin-scene.webp`.

- Four : une coupole de terre sur un socle de pierre, une planche à pain. Geste de Basile : `enfourner`. `CONTACT` dit quand passer de la pelle chargée à la pelle vide.
- Moulin : les ailes sont un fichier à part, `moulin-ailes.glb`, à poser à `AILES` et à tourner autour de z avec `angle(t, vent)`. Pour la vague, qu'elles ralentissent : ne pas les arrêter net.
- Petite scène : un plancher rond, un rideau rayé, un soleil de bois. Pas de toit : la caméra voit ceux qui jouent. `LIEUX` pour Maïa ou un conteur, `BANCS` pour quatre personnes. Le billot est dans le bâtiment.
- `BANCS[i].siege` est la hauteur du banc ; les pieds restent au sol.

## L'arbre à souvenirs

Au nord de la place, derrière le feu : x 2,4 ; z 6,4 ; base 0,363. Le creux regarde le feu et la caméra, vers z négatif. Changer de place : une ligne, `NEUFS` dans `atelier/commun.py`, puis refaire.

- Fichiers : `arbre-N.glb` (bois, banc, pierres : format des bâtiments), `arbre-N-feuilles.bin` (cartes de feuillage), `arbre.mjs` (tout ce qu'il faut pour le brancher), `arbre-donnees.mjs` (écrit par l'outil).
- Quatre tailles, `taille(jour)` : 1 au premier jour, 2 à 120 jours, 3 à 330, 4 à 560. Une grosse branche de plus à chaque fois, le banc s'allonge, les fruits viennent à la troisième ; à la quatrième, quelqu'un a étayé la branche basse.
- Trois états, `etat(souvenirs)` : 5, 14 puis 30 lueurs dans le feuillage, à partir de 0, 10 et 40 souvenirs (moins ceux qui sont masqués). Le creux s'éclaire avec elles. `regler({ lueurs })` prend un nombre à virgule : le faire monter doucement fait naître les lueurs une à une.
- Le soir : `regler({ soir })` de 0 à 1, et `lampe(taille, etat)` à ajouter aux lampes de `Soir.poser`.
- Quelqu'un passe derrière, ou une vague arrive : `regler({ efface })` de 0 à 1. Feuilles, fruits et lueurs s'en vont ; le tronc, le banc et le creux restent.
- La plongée : `entree(taille)` donne trois plans pour `Vue.filmer`. Pendant le dernier, `regler({ plonge })` de 0 à 1 : la lumière couvre l'image, l'intérieur prend la suite.
- S'asseoir : `BANC`, quatre places, geste `assis`, dos au tronc.
- Retirer les herbes hautes à moins de 1,7 m du pied et à moins de 0,8 m de (2,4 ; 4,7).
- Les triangles, tout compris, taille 4 : environ 3 400 de près, 1 100 de loin. Trois appels de dessin.

```js
const octets = await brut("../../village-batiments/arbre-4-feuilles.bin");
const h = habiller(T, L, im, 4, octets); m.scene.add(h.feuilles, h.lueurs); m.porteurs.push(h.feuilles);
```

## Brancher

- Étapes : `ETAPES[n].pose[k]` est la pose après k journées. Au début des travaux du niveau 2 ou 3, remplacer la forme par la nouvelle à la pose .10 : rien ne bouge, les pièces déjà là ont le tour 0. Deux détails s'en vont à ce moment : au niveau 3 des remparts, les pieux que le mur cachait ; au niveau 3 de l'écurie, les quatre pierres posées sur les planches.
- La forme de loin est redessinée par le même code, pas simplifiée après coup.
- Les faces que la caméra ne voit jamais ne sont pas écrites. Si la caméra apprend à tourner, refaire les fichiers sans ce tri (`YEUX` dans `atelier/commun.py`).
- Forge, à retirer du décor : la maison en ruine et son lierre. À ajouter au sol battu : la cour, `x 9,5 à 15`, `z -8 à -5,5`.
- Forge : deux arbres gênent, en (12,4 ; -13,6) et (6,6 ; -13,2) : ils cachent la cour et lui font de l'ombre.

## Refaire

Depuis `atelier/`, avec Python et `bpy`, `JEU_VILLAGE` vers `tools/grand-jeu/village` et `JEU_TRAVAIL` vers un dossier hors du dépôt : `python <nom>.py`, puis `node emballer.mjs <nom>`, qui refuse un fichier au-delà de 5 000 triangles de près, 1 500 de loin ou 100 Ko. `voir.js` et `gens.js` servent aux images de contrôle.

Source : tout est dessiné par le code de ce dossier. Matières : les images existantes du village, sans ajout. Aucune image générée par une IA, aucune ressource importée.
