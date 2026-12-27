# Les sportifs et l'année d'exemple de la vitrine

Des images calculées par Blender à partir de ce dossier. Aucune n'est faite par une IA. Elles sortent dans `image/vitrine/` ; l'année d'exemple (`annee-800.webp`) reste ici et part dans la page. TITAN+ montre deux périodes de 26 semaines (`cretes`), et `node tools/render-brand-v300.mjs --partage` refait l'image de partage à partir de l'accueil.

| Fichier | Rôle |
|---|---|
| `corps.py` | Un corps MakeHuman (âge, muscle, taille, origines), son squelette, une posture donnée par des directions ou des points d'appui |
| `capture.py` | Lit une capture de mouvement réelle et en tire une posture |
| `atelier.py`, `tenues.py` | Matières, tissu simulé sur le geste, chaussures, cheveux, matériel |
| `coureuse.py`, `grimpeur.py`, `tennis.py` | Les trois sportifs |
| `annee.py` | Les minutes inventées des 52 semaines |
| `scene.py`, `lumiere.py` | L'aube, la crête, les montagnes, les cadrages |
| `voir.py` | Contrôle d'un modèle sous plusieurs angles, ou de près |
| `publier.py` | Tailles et poids des images du site |

## Refaire les images

Python 3.13 avec `bpy` 5.3.1, `numpy`, `scipy` et `pillow`. Deux sources à cloner hors du dépôt, dont on donne la place :

```
export MPFB2_DATA=…/mpfb2/src/mpfb/data   # corps et squelette
export CMU_BVH=…/cmu-mocap/data           # captures, au format BVH
python coureuse.py modeles/coureuse && python grimpeur.py modeles/grimpeur && python tennis.py modeles/tennis
python scene.py modeles rendus/large.png large 1600 48   # puis haut 780 40, annee 1600 48
python publier.py rendus
```

Sans carte graphique : moins d'une minute par sportif, deux minutes pour la grande image.
Formes de `scene.py` : `large`, `haut`, `annee`, `coureuse`, `grimpeur`, `tennis`.

## Sources et droits

- **Corps, cibles, squelette** : MakeHuman et MPFB2, contenus sous CC0 1.0. Leur code n'est pas repris.
- **Lumière du ciel** : photo « sunrise » fournie avec Blender, Poly Haven (Greg Zaal), CC0 1.0.
- **Foulée de la coureuse** : base de l'université Carnegie Mellon, prise 127_07 (image 139, genou avant et jambe arrière retouchés), conversion BVH de B. Hahne. Usage libre, y compris commercial ;
  les données ne sont pas copiées ici. « The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with
  funding from NSF EIA-0196217. »
- **Service au tennis** : posture réglée à la main sur les moyennes de Jacquier-Bret et Gorce, *Frontiers in Sports and Active Living*, 2024
  (buste 25°, genou avant 64,5°).
- Vêtements, chaussures, matériel, roche, montagnes : écrits dans ce dossier.
