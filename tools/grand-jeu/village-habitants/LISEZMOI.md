# Habitants du village vu de haut

Seize personnes : Isaure, Joren, Marthe, Lison, Tomaz, Odile, Sacha, Gil, Anselme, puis Ruben, Zélie, Basile, Thaïs, Cyprien, Maïa et Nine, au format demandé par la session du jeu (29/12/2026). Aperçus : `apercu/quatre.webp`, `apercu/cinq.webp`, `apercu/neuf-telephone.webp`, `apercu/seize.webp`, `apercu/nouveaux-telephone.webp`, `apercu/metiers.webp`.

- `<nom>.glb` : un seul maillage, 3 725 à 4 985 triangles, une matière, 28 os (`root hips spine chest neck head`, puis épaules, bras, jambes), 4 poids au plus. En mètres, pieds à l'origine, face à +Z, sans compression.
- `<nom>.png` : 512 x 512, sRGB, couleur seule ; plis et creux déjà peints.
- Nœuds vides : `prise_R`, `prise_L` au creux des mains ; `manche_R` chez Isaure, Marthe, Odile, Gil, Anselme et les sept nouveaux, `manche_L` et `luth` chez les nouveaux qui s'en servent, dont l'axe y suit un long manche ; `epaule_R` chez Tomaz et Cyprien ; `poitrine` chez Anselme.
- 25 gestes communs à 20 images/s, en boucle, sur place : les 21 du jeu, puis `outil` (3,6 s) et `outil_marche` (1,0 s), où chacun tient l'outil qui le fait reconnaître, puis `ciel` et `ciel_assis` (5 s). Les sept nouveaux ont en plus leurs gestes à eux, plus bas.
- `outils.mjs` : les outils, pour la classe `Forme` de `village/jeu/outils.mjs`, `PORTE` (ce que chacun tient), `OUVRAGE` (ce qu'il travaille) et `CONTACT` (quand et où l'outil touche).

| Qui | `outil` | `outil_marche` | Où |
|---|---|---|---|
| Isaure | baton_haut | baton_haut | `manche_R` |
| Joren | seau_plein, deux fois | pareil | `prise_R` et `prise_L`, à la verticale |
| Marthe | beche_posee | beche_epaule | `manche_R` |
| Lison | corbeille | corbeille | entre `prise_R` et `prise_L` |
| Tomaz | poutre_epaule | pareil | `epaule_R` |
| Odile | baton_route, panier_pommes | pareil | `manche_R`, `prise_L` à la verticale |
| Sacha | lanterne | pareil | `prise_R`, à la verticale |
| Gil | rame | rame_epaule | `manche_R` |
| Anselme | canne_appui, cahier | pareil | `manche_R`, `poitrine` |
| Ruben | perche | pareil | `manche_R` |
| Zélie | panier_herbes | pareil | `prise_L`, à la verticale |
| Basile | plateau | pareil | `prise_L` |
| Thaïs | masse, pince | pareil | `manche_R`, `manche_L` |
| Cyprien | rouleaux | pareil | `epaule_R` |
| Maïa | luth | pareil | `luth` |
| Nine | poupee | pareil | `prise_L`, à la verticale |

## Le salut au joueur

`ciel` part de la première image de `debout` et y revient, `ciel_assis` de même avec `assis`. La tête se lève, la main gauche salue, la droite reste libre de son geste. Ils durent 5 s et se jouent une fois : finir le geste en cours, revenir à `debout` ou `assis`, puis jouer `ciel`.

## Les sept nouveaux et leurs métiers

| Qui | Gestes à eux |
|---|---|
| Ruben, guetteur | `cor`, `longue_vue`, `chauffer` (brasero), `entailler` (poteau) |
| Zélie, guérisseuse | `piler`, `verser` (table), `cueillir` (massif), `bander` |
| Basile, aubergiste | `tonneau`, `remuer` (marmite), `essuyer`, `trancher` (table) |
| Thaïs, forgeronne | `forger` (enclume), `tremper` (cuve), `limer` (étau), `attiser` (foyer) |
| Cyprien, marchand d'étoffes | `peser`, `auner`, `compter` (étal), `deplier` |
| Maïa, musicienne | `luth_assis`, `flute`, `tambour`, `accorder` |
| Nine, sept ans | `papillon`, `sauter` (flaque), `cloche_pied` (dalles), `palets`, `fleurs`, `imiter`, `ecouter` (sur le banc), `caresser` (renard) |

- Un geste présent dans `OUVRAGE` ne se joue jamais sans son objet, posé aux pieds de la personne et tourné comme elle : sinon il se fait dans le vide.
- `CONTACT` donne l'instant et le lieu du contact, en mètres, dans le même repère : l'étincelle, le son ou la gerbe d'eau partent de là.
- `caresser` demande un renard couché en travers, à 42 cm devant elle, dos à 33 cm du sol. Sans renard, ne pas le jouer.
- `papillon` et `imiter` se jouent en avançant : `papillon` à la vitesse de `course`, `imiter` à celle de `marche`. Le papillon est à faire battre et voleter.
- Nine a la vraie silhouette d'une enfant : 1,23 m, tête plus grande, jambes plus courtes. Ses pas sont plus courts et plus rapprochés, sa vitesse est la même que celle des autres : 1,36 m/s en `marche`. Assise, ses pieds ne touchent pas le sol.
- Pendant l'attaque, Nine court à l'abri la première, avec un adulte (`course`) ; rien ne la touche.
- Poids : un nouvel habitant pèse environ un tiers de plus qu'un ancien (0,86 à 1,01 Mo avant compression). À charger après le départ.

Refaire une personne : `gens_cousus.py coudre <nom>` (dans `tools/grand-jeu/jouable/rendu`), puis `habitants_village.py cuire <nom>` et `gestes <nom>`. Corps et habits dans `gens_neufs.py`, gestes dans `gestes_metiers.py`.

Le bâton d'Isaure, celui d'Odile et la canne d'Anselme se plantent avec le pied gauche : le bout ne glisse pas à 1,34 m/s. À l'arrêt, il ne bouge pas.

Pied posé : il recule de 1,32 à 1,37 m/s dans `marche`. Avancer à 1,36 m/s, comme le jeu le fait déjà.

Quelques gestes du jeu sont retouchés : Isaure balance moins les bras (`marche`, `course`, `seau`), sinon ses coudes percent la cape ; Marthe et Gil écartent les mains de leur chapeau ; Anselme est voûté.

## Le Grand Héron de l'attaque

Aperçus : `apercu/heron-gestes.webp`, `apercu/heron-telephone.webp`, `apercu/heron-gris.webp`.

- `heron.glb` : 4,2 m de haut en `attente`, 7,5 m d'envergure en `plane`, un maillage, 4 860 triangles, une matière double face, 35 os, 4 poids au plus. Même repère que les habitants, sans compression.
- `heron.png` : 1024 x 1024, sRGB, en vraies couleurs, sans transparence.
- En boucle : `vol` 0,9 s, `plane` 2 s, `attente` 4 s, `guette` 3 s, `marche` 1,6 s (avancer à 1,29 m/s). Une fois : `arrivee` 1,8 s (part de `plane`, pieds au sol à 1,2 s), `coup_bec` 1,6 s (à 0,8 s la pointe est à 2,60 m devant et 3,20 m de haut), `coup_aile` 1,8 s (souffle à 0,9 s), `repousse` 2 s, `reprise` 3 s, `depart` 1,6 s (pieds libres à 0,7 s, finit sur la première image de `vol`). Les autres gestes uniques partent d'`attente` et y reviennent.
- S'arrêter de marcher : commencer le fondu de 0,30 s vers `attente` à 0,40 s ou 1,05 s du pas, et ralentir avec le même poids. Le pied posé glisse alors de 5 cm ; au pire instant, de 91 cm.
- Pieds pendants : jusqu'à 12 cm sous zéro dans `arrivee` avant 1,1 s, et 7 cm dans `depart` juste après 0,7 s.
- Gris de l'Effacé : un gris pâle se perd sur le sol clair. Réglage lisible, en couleur linéaire, avec `g` la luminance : `pow(g / .35, .6) * .12 * vec3(.92, 1., 1.1) + .02`.

Refaire (7 s) : `python tools/atlas-3d/grand-jeu/heron_village.py` ; les gestes sont dans `heron_gestes.py`.

## Refaire les habitants

`JEU_VILLAGE=<tools/grand-jeu/village de claude/vrai-jeu> python tools/atlas-3d/grand-jeu/habitants_village.py cuire <nom>`, puis `gestes <nom>`. Il faut d'abord coudre la personne : `gens_cousus.py coudre <nom>`.

## Sources

Corps des habitants : MakeHuman / MPFB2, licence CC0 1.0. Habits, cheveux, gestes et outils : code de ce dépôt. Rendu et cuisson : Blender (`bpy`). Le héron est entièrement dessiné par le code. Aucune image faite par une IA.
