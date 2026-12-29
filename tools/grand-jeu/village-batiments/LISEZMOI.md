# Bâtiments du village vu de haut

La forge, à tous ses états, au format demandé par la session du jeu (29/12/2026). Aperçu dans le vrai village : `apercu/forge.webp` (ruine, niveau 1, chantier du 2, niveau 2, chantier du 3, niveau 3, toit percé, toit refait).

- `forge-0.glb` : la ruine. `forge-1.glb` à `forge-3.glb` : une forme entière par niveau. Écrits par `ecrire()` du village, même `_M`, compressés de la même façon.
- `forge.mjs` : ce que le jeu doit savoir. `LIEUX`, `CONTACT`, `pieces(f)`, `souffler(k)`, `FEU`, `FUMEE`, `ETAPES`, `TROU`, `REPARER`. Aucune dépendance.

| Fichier | De près | De loin | Poids |
|---|---|---|---|
| forge-0 | 3 934 triangles | 720 | 67 Ko |
| forge-1 | 3 471 | 769 | 67 Ko |
| forge-2 | 4 464 | 1 207 | 87 Ko |
| forge-3 | 4 748 | 1 490 | 97 Ko |

## Ce qui change

1. Ruine : la hotte ouverte, des poutres brûlées, une roue de charrette dans l'herbe.
2. Niveau 1 : un toit de planches lestées de pierres, le foyer rallumé.
3. Niveau 2 : des bardeaux, une haute cheminée coiffée, l'appentis à charbon, la meule. Les planches du niveau 1 restent dessous.
4. Niveau 3 : un bas fourneau rond, sa gueule rouge vue d'en haut, une passerelle, un lanterneau, la grille du village en cours, appuyée à l'appentis. Pas de roue à eau, le lac est trop loin.

## Brancher

- Étapes : `ETAPES[n].pose[k]` est la pose après k journées. Au début des travaux du niveau 2 ou 3, remplacer la forme par la nouvelle à la pose .10 : rien ne bouge, les pièces déjà là ont le tour 0.
- La forme de loin est redessinée par le même code, pas simplifiée après coup.
- Les faces que la caméra ne voit jamais ne sont pas écrites. Si la caméra apprend à tourner, refaire les fichiers sans ce tri (`YEUX` dans `atelier/commun.py`).
- À retirer du décor : la maison en ruine et son lierre. À ajouter au sol battu : la cour, `x 9,5 à 15`, `z -8 à -5,5`.
- Deux arbres gênent, en (12,4 ; -13,6) et (6,6 ; -13,2) : ils cachent la cour et lui font de l'ombre.

## Refaire

Depuis `atelier/`, avec Python et `bpy`, `JEU_VILLAGE` vers `tools/grand-jeu/village` et `JEU_TRAVAIL` vers un dossier hors du dépôt : `python forge.py`, puis `node emballer.mjs forge`, qui refuse un fichier au-delà de 5 000 triangles de près, 1 500 de loin ou 100 Ko. `voir.js` et `gens.js` servent aux images de contrôle.

Source : tout est dessiné par le code de ce dossier. Matières : les images existantes du village, sans ajout. Aucune image générée par une IA, aucune ressource importée.
