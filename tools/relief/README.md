# La vue de l'entrée

`vue.py` calcule les images de `image/relief/` et de `mobile/assets/relief/` : le lac d'Annecy et la Tournette, de jour et de nuit, aux couleurs de la
charte. Rien n'est peint ni généré par une IA.

- Relief : Terrain Tiles (Tilezen), EU-DEM, produit à partir de données Copernicus financées par l'Union européenne. La mention « Relief EU-DEM,
  Copernicus » reste sur l'image.
- Le trait est inventé : le chemin le moins raide entre le bord du lac, Talloires et le sommet. Ce n'est le parcours de personne.
- Refaire : `python3 tools/relief/vue.py <dossier des tuiles> image/relief` (numpy, scipy, pillow ; environ trois minutes), puis recopier
  `entree-large-jour.webp` et `entree-large-nuit.webp` dans `mobile/assets/relief/` sous les noms `jour.webp` et `nuit.webp`.
