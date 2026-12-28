# Les planches du grand jeu

Dessins préparatoires du RPG : les trois Effacés de l'Aube, l'archipel des Marées, la première ouverture, et deux animations en boucle.
Rien ici n'est servi par le site ni par l'application. Le résultat se voit dans `docs/human-design-iii/grand-jeu/index.html`.

Même installation que `../README.md` (bpy 5.3.1, numpy, scipy, Pillow, `ATLAS_DONNEES`, `ATLAS_TRAVAIL`, `MPFB2_DATA`). En plus : ffmpeg pour les vidéos.
Les modules de `tools/atlas-3d` sont importés tels quels, aucun n'est modifié. Tout se lance depuis `tools/atlas-3d` :

```sh
python hameau.py fond nuit matin                       # le lointain, une fois
python habitants.py perrine && python grand-jeu/tient.py       # le porteur, son bâton bien en main
python grand-jeu/effaces.py heron-nuit heron-matin metier-nuit metier-matin chemin-nuit chemin-matin
python grand-jeu/faiblesses.py silhouettes cloche seau lanterne
python grand-jeu/anime_heron.py fond && python grand-jeu/anime_heron.py bete && python grand-jeu/anime_heron.py compose
python grand-jeu/isaure.py fond && python grand-jeu/isaure.py images && python grand-jeu/isaure.py compose
python grand-jeu/marees.py haute basse && python grand-jeu/port.py haute basse
python grand-jeu/ouverture.py garance && python grand-jeu/ouverture.py 1a 1b 2 3 4 5 6 && python grand-jeu/ouverture.py effacer
python grand-jeu/mesures.py "$ATLAS_TRAVAIL/anime-isaure" i
```

`--essai` calcule en petit et en peu de rayons ; `--spp N` choisit le nombre de rayons. `ATLAS_FILS` limite les processeurs utilisés.

| Fichier | Rôle |
|---|---|
| `plumes.py`, `heron.py` | le Grand Héron, plume par plume, effacé ou apaisé |
| `metier.py`, `chemin.py` | le Métier et le Vieux Chemin |
| `decor.py` | lac, nappes de brume, roseaux, éclats : le décor commun |
| `effaces.py`, `faiblesses.py` | les six scènes, les silhouettes et les points faibles |
| `marche.py`, `anime_heron.py` | la marche du héron et sa boucle |
| `tient.py` | le porteur dont les doigts se referment sur le bâton |
| `heron_passe.py` | le Héron au format téléphone : il approche, traverse, la cloche l'arrête, il s'apaise au lever du jour |
| `isaure.py` | Isaure, son geste, sa cape, son feu et sa boucle |
| `marees.py`, `port.py` | l'archipel aux deux marées, et son port |
| `ouverture.py` | les six images clés |
| `pieces.py` | Isaure en trois pièces (corps, tête, avant-bras), à faire tourner par le code |
| `mesures.py` | le poids d'une animation selon le procédé |

## Comment les boucles restent légères à calculer

Le décor est calculé une seule fois. Le personnage est calculé image par image sur fond transparent, le reste de la scène le cachant là où il le doit.
Brume, rides, étincelles et lueurs sont ajoutées ensuite par le code ; elles reviennent toutes à leur point de départ, la boucle n'a donc pas de couture.

La cape d'Isaure est simulée une fois, puis suit son squelette : elle ne tremble pas d'une image à l'autre.

## Licences

Mêmes sources que `../README.md` : corps MakeHuman / MPFB2 (CC0 1.0), relief Terrain Tiles (Tilezen / Mapzen).
L'archipel des Marées part du relief réel de Træna, en Norvège : « Norway terrain data © Kartverket ». Les fonds marins sont inventés.
Le héron, le métier, le chemin, le port et les vêtements sont écrits dans ces scripts. Aucune image n'est générée par une IA.
