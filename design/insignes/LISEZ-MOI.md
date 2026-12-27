# Grades et insignes (F8)

Dessins acceptés par le propriétaire le 27/12/2026. Le site et l'application en servent des copies, posées par
`node tools/insignes/poser.mjs` (après `exporter.py`) : `assets/insignes/`, `mobile/assets/insigne/`, et deux tables dans
`mobile/src/core/`. `js/core/insignes.js` dit quel dessin va avec quel identifiant ; `tests/insignes.test.mjs` compare tout.

- Une étape sans dessin (150 séances, 1 000 km à vélo…) garde un simple signe.
- Revenir en arrière : les anciens grades sont gardés, sans être publiés, dans `assets/ranks/` et `mobile/assets/rank/`. Annuler la
  demande de fusion de F8 suffit : aucune donnée ni aucun identifiant n'a changé.

- `rendus/` : 7 grades et 70 insignes, 512 px, fond transparent.
- `plats/` : les mêmes à plat, lisibles à 24 px. La page donne les couleurs : `--i` (dessin), `--a` (accent), `--e` (encre du signe).
- Insignes d'aventure : `aube-3` est la troisième balise de la vallée de l'Aube. Les autres portent leur palier : `seances-365`.

Tout vient de `tools/insignes/` (Python 3.13, `pip install bpy numpy scipy scikit-image numba resvg-py fonttools pillow`) :

    python tools/insignes/grades.py --spp 140        # environ une minute par grade
    python tools/insignes/insignes.py                # environ dix secondes par insigne
    python tools/insignes/plats.py design/insignes/plats
    python tools/insignes/exporter.py tools/insignes/travail SORTIE   # 512 et 256 px
