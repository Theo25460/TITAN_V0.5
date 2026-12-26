# Grades et insignes (F8), dessins proposés

Rien ici n'est servi par le site ni par l'application : ces dessins attendent l'accord du propriétaire.

- `rendus/` : 7 grades et 70 insignes, 512 px, fond transparent.
- `plats/` : les mêmes à plat, lisibles à 24 px. La page donne les couleurs : `--i` (dessin), `--a` (accent), `--e` (encre du signe).
- Insignes d'aventure : `aube-3` est la troisième balise de la vallée de l'Aube. Les autres portent leur palier : `seances-365`.

Tout vient de `tools/insignes/` (Python 3.13, `pip install bpy numpy scipy scikit-image numba resvg-py fonttools pillow`) :

    python tools/insignes/grades.py --spp 140        # environ une minute par grade
    python tools/insignes/insignes.py                # environ dix secondes par insigne
    python tools/insignes/plats.py design/insignes/plats
    python tools/insignes/exporter.py tools/insignes/travail SORTIE   # 512 et 256 px
