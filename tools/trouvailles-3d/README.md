# Le carnet de trouvailles et le compagnon, en 3D

Tout est modelé par du code dans Blender (module Python `bpy` 5.x, Cycles, processeur) : aucune image générée par une IA, aucun modèle téléchargé.
La lumière, le relief et les matières de base viennent de `tools/atlas-3d`, dont le `README.md` donne l'installation et les variables
(`ATLAS_TRAVAIL` pour les rendus, `ATLAS_DONNEES` pour le relief, `ATLAS_FILS` pour le nombre de processeurs).

| Fichier | Ce qu'il fait |
|---|---|
| `formes.py` | Les outils : champs de distance fondus les uns dans les autres, peau, pose du poil |
| `renard.py` | Le compagnon à ses quatre âges : `renard.py assis --age hiver --angle 26 --sol --focale 60 --taille 800 --spp 56` |
| `trouvailles.py` | Les trouvailles, une fonction par objet : `trouvailles.py machaon fer` (`--essai` : petit et rapide) |
| `aube.py` | Le relief de l'aube. `--loin` : le fond seul, que `renard.py --sol` laisse transparent |
| `exporter.py` | Cadre les rendus et écrit les `.webp` du site, à leurs tailles définitives |

## Ce qu'il faut savoir avant d'y toucher

- `--sol` place l'animal dans le belvédère du portrait de F23 : même saillie, même soleil. L'herbe est plantée pour de vrai et passe devant ses pattes.
  Le paysage lointain est une image à part : le même premier plan sert devant les huit paysages du carnet.
- La tête se dessine dans son propre repère (museau vers -Y, yeux à la hauteur 0). Le poil de la face est court, orienté du museau vers la nuque ; il
  s'allonge peu à peu jusqu'au cou. `roux` et `blanc` se mêlent poil à poil : une limite nette donne un masque peint.
- La cornée est un peu mate exprès : parfaitement lisse, elle reflète l'horizon et coupe l'œil en deux.
- Un membre de renard est sec. La cuisse gonflée et la patte ronde sont les deux erreurs qui font une peluche.
- Une trouvaille se juge à 64 pixels sur le papier du carnet, puis en grand. `exporter.py planche` les réunit aux deux tailles.
- Temps sur quatre processeurs : une trouvaille, moins d'une minute ; un âge du renard à 800 pixels, environ cinq minutes.
