# Habitants du village vu de haut

Isaure, Joren, Marthe et Lison, au format demandé par la session du jeu (29/12/2026). Aperçus : `apercu/quatre.webp`, `apercu/telephone.webp`.

- `<nom>.glb` : un seul maillage, 4 114 à 4 487 triangles, une matière, 28 os (`root hips spine chest neck head`, puis épaules, bras, jambes), 4 poids au plus. En mètres, pieds à l'origine, face à +Z, sans compression.
- `<nom>.png` : 512 x 512, sRGB, couleur seule ; plis et creux déjà peints.
- Nœuds vides : `prise_R`, `prise_L` au creux des mains ; `manche_R` chez Marthe et Isaure, dont l'axe y suit un long manche.
- 23 gestes à 20 images/s, en boucle, sur place : les 21 du jeu, puis `outil` (3,6 s) et `outil_marche` (1,0 s), où chacun tient l'outil qui le fait reconnaître.
- `outils.mjs` : `baton_haut`, `beche_posee`, `beche_epaule`, `corbeille`, `seau_plein`, pour la classe `Forme` de `village/jeu/outils.mjs`.

| Qui | `outil` | `outil_marche` | Où |
|---|---|---|---|
| Isaure | baton_haut | baton_haut | `manche_R` |
| Joren | seau_plein, deux fois | pareil | `prise_R` et `prise_L`, à la verticale |
| Marthe | beche_posee | beche_epaule | `manche_R` |
| Lison | corbeille | corbeille | entre `prise_R` et `prise_L` |

Pied posé : il recule de 1,32 à 1,37 m/s dans `marche`. Avancer à 1,36 m/s, comme le jeu le fait déjà.

Quelques gestes du jeu sont retouchés : Isaure balance moins les bras (`marche`, `course`, `seau`), sinon ses coudes percent la cape ; Marthe écarte les mains de son chapeau.

## Refaire

`JEU_VILLAGE=<tools/grand-jeu/village de claude/vrai-jeu> python tools/atlas-3d/grand-jeu/habitants_village.py cuire <nom>`, puis `gestes <nom>`. Il faut d'abord coudre la personne : `gens_cousus.py coudre <nom>`.

## Sources

Corps : MakeHuman / MPFB2, licence CC0 1.0. Habits, cheveux, gestes et outils : code de ce dépôt. Rendu et cuisson : Blender (`bpy`). Aucune image faite par une IA.
