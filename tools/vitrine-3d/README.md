# Les sportifs et l'année d'exemple de la vitrine

Des images calculées par Blender à partir de ce dossier. Aucune n'est faite par une IA. Elles sortent dans `image/vitrine/`. L'année d'exemple de l'accueil et les deux périodes de TITAN+ ne sont plus des rendus : `tools/lib/vitrine.mjs` les dessine d'un trait, à partir de `annee.py`. `node tools/render-brand-v300.mjs --partage` refait l'image de partage à partir de l'accueil.

| Fichier | Rôle |
|---|---|
| `corps.py` | Un corps MakeHuman (âge, muscle, taille, origines), son squelette, une posture donnée par des directions ou des points d'appui |
| `capture.py` | Lit une capture de mouvement réelle et en tire une posture |
| `atelier.py`, `tenues.py` | Matières, tissu simulé sur le geste, chaussures, cheveux, matériel |
| `coureuse.py`, `grimpeur.py`, `tennis.py` | Les trois sportifs |
| `velo.py`, `cycliste.py` | Un vélo de route complet en taille 56, puis le cycliste réglé dessus |
| `annee.py` | Les minutes inventées des 52 semaines |
| `scene.py`, `lumiere.py` | L'aube, la crête, les montagnes, les cadrages |
| `route.py` | Le cycliste sur une route de crête, même aube et mêmes montagnes que l'accueil |
| `nageuse.py` | La nageuse de crawl : corps, geste et tenue |
| `lac.py` | La nageuse dans un lac : vagues, sillage et éclaboussures calculés, même aube et mêmes montagnes |
| `souleve.py` | L'athlète au soulevé de terre, sa barre et ses disques aux cotes des règles |
| `plateau.py` | L'athlète sur un plateau de bois, sur la crête : même aube et mêmes montagnes |
| `voir.py` | Contrôle d'un modèle sous plusieurs angles, ou de près |
| `publier.py` | Tailles et poids des images du site |

## Refaire les images

Python 3.13 avec `bpy` 5.3.1, `numpy`, `scipy` et `pillow`. Deux sources à cloner hors du dépôt, dont on donne la place :

```
export MPFB2_DATA=…/mpfb2/src/mpfb/data   # corps et squelette
export CMU_BVH=…/cmu-mocap/data           # captures, au format BVH
python coureuse.py modeles/coureuse && python grimpeur.py modeles/grimpeur && python tennis.py modeles/tennis
python scene.py modeles rendus/large.png large 1600 48   # puis haut 780 40
python cycliste.py modeles/cycliste   # trois minutes : le maillot est plus fin que les autres tissus
python route.py modeles rendus/velo-large.png large 1600 72   # puis velo-haut.png haut 780 72, et silhouette 700 8
python nageuse.py modeles/nageuse
python lac.py modeles rendus/nage-large.png large 1600 64   # puis nage-haut.png haut 780 64, et silhouette 1200 10
python souleve.py modeles/souleve   # quatre minutes ; « nu » en plus pour régler la posture seule
python plateau.py modeles rendus/force-large.png large 1600 72   # puis force-haut.png haut 780 80, et silhouette 700 10
python publier.py rendus
```

Sans carte graphique : moins d'une minute par sportif, deux minutes pour la grande image.
Formes de `scene.py` : `large`, `haut`, `coureuse`, `grimpeur`, `tennis`. Formes de `route.py` : `large`, `haut`, `silhouette`.

## Sources et droits

- **Corps, cibles, squelette** : MakeHuman et MPFB2, contenus sous CC0 1.0. Leur code n'est pas repris.
- **Lumière du ciel** : photo « sunrise » fournie avec Blender, Poly Haven (Greg Zaal), CC0 1.0.
- **Foulée de la coureuse** : base de l'université Carnegie Mellon, prise 127_07 (image 139, genou avant et jambe arrière retouchés), conversion BVH de B. Hahne. Usage libre, y compris commercial ;
  les données ne sont pas copiées ici. « The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with
  funding from NSF EIA-0196217. »
- **Service au tennis** : posture réglée à la main sur les moyennes de Jacquier-Bret et Gorce, *Frontiers in Sports and Active Living*, 2024
  (buste 25°, genou avant 64,5°).
- **Position à vélo** : posture réglée à la main. Genou et coude tiennent dans les plages mesurées par Holliday et Swart, *Sports Medicine and
  Health Science*, 2021, sur 50 cyclistes entraînés (genou fléchi de 36° ± 7 en bas du tour, coude de 19° ± 8).
- **Crawl** : les épaules roulent plus que les hanches, Psycharakis et Sanders, *Medicine & Science in Sports & Exercise*, 2008, sur dix nageurs de niveau
  national ou international (ici 55° et 31°). Le coude reste plus haut que la main pendant tout le retour du bras. L'inclinaison du corps et le
  battement sont réglés à l'œil : aucune mesure publiée n'a été trouvée. La respiration se prend pendant le retour du bras et la tête revient avant que le
  bras passe devant le visage (USA Swimming, conseils aux entraîneurs, 2014) : l'image montre la toute fin de ce moment.
- **Soulevé de terre** : posture réglée à la main, barre juste sous le genou. Le buste tient dans la plage relevée par Hales, Johnson et Johnson, *Journal of
  Strength and Conditioning Research*, 2009, sur 25 athlètes en compétition au point le plus dur du soulevé (58,3° ± 7,2 ; ici 53° avec la verticale).
  Seul le résumé a été lu : le repère de l'angle est supposé vertical, ce que son squat plus redressé (40,6°) confirme. Le genou (41°) et la tête sont
  réglés à l'œil. La barre est à l'aplomb du milieu du pied, les bras sont tendus, le thorax se redresse de 6° sur le bassin,
  épaules basses, tête dans l'axe : des reins à la nuque, la ligne du dos s'écarte au plus de deux centimètres d'une droite.
- **Barre et disques** : cotes des règles de force athlétique (barre 2,20 m, fût 28 mm, 1,31 m entre les bagues, disques de 450 mm). 140 kg, une flèche de 1,5 cm
  au bout de la barre, calculée comme une poutre d'acier. Aucune marque, aucun poids écrit.
- **Cadre du vélo** : cotes publiques d'un cadre de route du commerce en taille 56 (hauteur 563 mm, portée 391 mm, direction 73,5°, empattement 983 mm). Aucune marque, aucun logo.
- Vêtements, chaussures, matériel, roche, montagnes : écrits dans ce dossier.
