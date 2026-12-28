# Le personnage qui grandit avec toi

Les images de F23, calculées par Blender à partir de ce dossier. Aucune n'est faite par une IA. Elles sortent dans `assets/atlas/personnage/`, avec
leurs places et les teintes des capes, écrites dans `js/core/personnage-calques.js`.

| Fichier | Rôle |
|---|---|
| `corps_passeur.py` | Le corps (celui de `tools/vitrine-3d`), sa posture avec chaque aide à la marche, la chemise, le pantalon, les chaussures et les bottes |
| `equipement.py` | Les dix-sept pièces, posées une à une sur la tenue |
| `objets_sport.py` | Un objet par famille de sport : gourde, pierre à soulever, sac de craie, ballon, natte |
| `portrait.py` | Le paysage de l'Atlas, son soleil et la caméra |
| `etapes.py` | Toute la suite, dans l'ordre : `corps`, `decor`, `modele`, `rendu`, `capes`, `objets`, `pieces`, `calques` |

## Ce qui est livré

Un seul paysage pour tous. Chaque étape (18, de zéro à 730 jours actifs) et chaque aide (5) a deux calques, découpés au plus près : la personne avec son
ombre, et un masque qui dit combien de la couleur de sa cape se voit en chaque point. La personne est calculée dans deux couleurs de cape opposées ; ce
qui change entre les deux est la teinte, le reste est la lumière. Les douze teintes viennent d'une étape calculée dans les douze couleurs (`capes`).

## Refaire les images

Même installation que `tools/vitrine-3d` (Python 3.13, `bpy` 5.3.1, `numpy`, `scipy`, `pillow`, `MPFB2_DATA`), plus `OpenEXR`, et les données de
`tools/atlas-3d`. Le travail va dans `$ATLAS_TRAVAIL/etapes` (3 Go). Un rendu occupe 7 Go de mémoire : un seul à la fois.

```
python etapes.py corps && python etapes.py decor && python etapes.py objets
for a in aucune baton bequilles fauteuil lame; do python etapes.py modele $a; python etapes.py rendu $a; done
python etapes.py capes && python etapes.py pieces && python etapes.py calques
node mobile/scripts/sync-atlas-images.mjs && node mobile/scripts/sync-web-core.mjs .. $(git rev-parse HEAD)   # la seconde depuis mobile/
```

Sans carte graphique : une minute par modèle, deux à trois minutes par image, environ cinq heures pour tout. Une étape corrigée se refait seule :
`python etapes.py modele lame 12`, effacer `lame-12-fini`, puis `python etapes.py rendu lame 12` et `calques`.

## Sources et droits

- **Corps, cibles, squelette** : MakeHuman et MPFB2, contenus sous CC0 1.0.
- **Relief, sol, herbe, arbres** : `tools/atlas-3d`, avec les mêmes sources.
- Vêtements, matériel, objets : écrits dans ce dossier.
