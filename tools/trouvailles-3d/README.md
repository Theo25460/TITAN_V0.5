# Le carnet de trouvailles et le compagnon, en 3D

Tout est modelé par du code dans Blender (module Python `bpy` 5.x, Cycles, processeur) : aucune image générée par une IA, aucun modèle téléchargé.
La lumière, le relief et les matières de base viennent de `tools/atlas-3d`, dont le `README.md` donne l'installation et les variables
(`ATLAS_TRAVAIL` pour les rendus, `ATLAS_DONNEES` pour le relief, `ATLAS_FILS` pour le nombre de processeurs).

| Fichier | Ce qu'il fait |
|---|---|
| `formes.py` | Les outils : champs de distance fondus les uns dans les autres, peau, pose du poil |
| `outils.py` | Ce que partagent les trouvailles : feuilles, plumes, yeux, fers, verres, lumière |
| `trouvailles.py` | Les trouvailles : `trouvailles.py machaon fer` (`--essai` : petit et rapide). Une page du carnet, un fichier : `chemin`, `clairiere`, `rive`, `pre`, `cretes`, `forge`, `place`, `ruines` |
| `renard.py` | Le compagnon dans son décor : `renard.py trotte --age hiver --sol --taille 720 --spp 40`. Le renard assis ou debout est ici, ses autres gestes dans `gestes.py`, ses pattes et sa queue dans `membres.py` |
| `amis.py` | L'hermine, la loutre et la chouette : `renard.py loutre-couche --age loutre --sol`. `renard.py attend --age renardeau --sol` : deux oreilles dans l'herbe |
| `aube.py`, `paysages.py` | Les lointains : `aube.py --loin` pour l'aube, `paysages.py forge ruines` pour ceux des pages finies |
| `exporter.py` | Cadre les rendus et écrit les `.webp` du site, à leurs tailles définitives. `exporter.py ombres boussole` refait l'ombre seule, sans rendu |

Après une image nouvelle : `node mobile/scripts/sync-atlas-images.mjs`, puis `node tools/v13-asset-registry.mjs`. `node --test tests/trouvailles-images.test.mjs`
refuse une image absente ou trop lourde.

## Ce qu'il faut savoir avant d'y toucher

- `--sol` place l'animal dans le belvédère du portrait de F23 : même saillie, même soleil. L'herbe est plantée pour de vrai et passe devant ses pattes.
  Le paysage lointain est une image à part : le même premier plan sert devant les huit paysages du carnet.
- La tête se dessine dans son propre repère (museau vers -Y, yeux à la hauteur 0). Le poil de la face est court, orienté du museau vers la nuque ; il
  s'allonge peu à peu jusqu'au cou. `roux` et `blanc` se mêlent poil à poil : une limite nette donne un masque peint.
- La cornée est un peu mate exprès : parfaitement lisse, elle reflète l'horizon et coupe l'œil en deux.
- Un membre de renard est sec. La cuisse gonflée et la patte ronde sont les deux erreurs qui font une peluche.
- Une trouvaille se juge à 64 pixels sur le fond sombre du carnet, puis en grand, puis en ombre : sans ses couleurs, elle doit encore se reconnaître. `exporter.py planche` les réunit aux deux tailles.
- Le bas d'un paysage est caché par l'herbe, et son milieu par l'animal : ce qui doit se voir va sur les côtés, dans la moitié haute.
- Un animal couché garde le museau et les paupières visibles, l'herbe rase devant lui. Sans cela on ne voit qu'une boule de poils.
- Temps sur quatre processeurs : une trouvaille, moins d'une minute ; un animal dans son décor ou un paysage, deux à cinq minutes.
