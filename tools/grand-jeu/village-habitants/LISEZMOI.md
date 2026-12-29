# Habitants du village vu de haut

Isaure, Joren, Marthe, Lison, Tomaz, Odile, Sacha, Gil et Anselme, au format demandé par la session du jeu (29/12/2026). Aperçus : `apercu/quatre.webp`, `apercu/cinq.webp`, `apercu/neuf-telephone.webp`.

- `<nom>.glb` : un seul maillage, 4 114 à 4 746 triangles, une matière, 28 os (`root hips spine chest neck head`, puis épaules, bras, jambes), 4 poids au plus. En mètres, pieds à l'origine, face à +Z, sans compression.
- `<nom>.png` : 512 x 512, sRGB, couleur seule ; plis et creux déjà peints.
- Nœuds vides : `prise_R`, `prise_L` au creux des mains ; `manche_R` chez Isaure, Marthe, Odile, Gil et Anselme, dont l'axe y suit un long manche ; `epaule_R` chez Tomaz ; `poitrine` chez Anselme.
- 23 gestes à 20 images/s, en boucle, sur place : les 21 du jeu, puis `outil` (3,6 s) et `outil_marche` (1,0 s), où chacun tient l'outil qui le fait reconnaître.
- `outils.mjs` : les outils, pour la classe `Forme` de `village/jeu/outils.mjs`, et `PORTE`, le tableau ci-dessous en données.

| Qui | `outil` | `outil_marche` | Où |
|---|---|---|---|
| Isaure | baton_haut | baton_haut | `manche_R` |
| Joren | seau_plein, deux fois | pareil | `prise_R` et `prise_L`, à la verticale |
| Marthe | beche_posee | beche_epaule | `manche_R` |
| Lison | corbeille | corbeille | entre `prise_R` et `prise_L` |
| Tomaz | poutre_epaule | pareil | `epaule_R` |
| Odile | baton_route, panier_pommes | pareil | `manche_R`, `prise_L` à la verticale |
| Sacha | lanterne | pareil | `prise_R`, à la verticale |
| Gil | rame | rame_epaule | `manche_R` |
| Anselme | canne_appui, cahier | pareil | `manche_R`, `poitrine` |

Le bâton d'Isaure, celui d'Odile et la canne d'Anselme se plantent avec le pied gauche : le bout ne glisse pas à 1,34 m/s. À l'arrêt, il ne bouge pas.

Pied posé : il recule de 1,32 à 1,37 m/s dans `marche`. Avancer à 1,36 m/s, comme le jeu le fait déjà.

Quelques gestes du jeu sont retouchés : Isaure balance moins les bras (`marche`, `course`, `seau`), sinon ses coudes percent la cape ; Marthe et Gil écartent les mains de leur chapeau ; Anselme est voûté.

## Refaire

`JEU_VILLAGE=<tools/grand-jeu/village de claude/vrai-jeu> python tools/atlas-3d/grand-jeu/habitants_village.py cuire <nom>`, puis `gestes <nom>`. Il faut d'abord coudre la personne : `gens_cousus.py coudre <nom>`.

## Sources

Corps : MakeHuman / MPFB2, licence CC0 1.0. Habits, cheveux, gestes et outils : code de ce dépôt. Rendu et cuisson : Blender (`bpy`). Aucune image faite par une IA.
