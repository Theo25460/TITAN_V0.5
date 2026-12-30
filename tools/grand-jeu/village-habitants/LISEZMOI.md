# Habitants du village vu de haut

Seize personnes : Isaure, Joren, Marthe, Lison, Tomaz, Odile, Sacha, Gil, Anselme, puis Ruben, Solène, Basile, Thaïs, Cyprien, Maïa et Nine, au format demandé par la session du jeu (29/12/2026). Aperçus : `apercu/quatre.webp`, `apercu/cinq.webp`, `apercu/neuf-telephone.webp`, `apercu/seize.webp`, `apercu/nouveaux-telephone.webp`, `apercu/metiers.webp`, `apercu/betes.webp`.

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
| Solène | panier_herbes | pareil | `prise_L`, à la verticale |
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
| Solène, guérisseuse | `piler`, `verser` (table), `cueillir` (massif), `bander` |
| Basile, aubergiste | `tonneau`, `remuer` (marmite), `essuyer`, `trancher` (table), `enfourner` (au four du village : la pelle est chargée de 0,45 s à 2,92 s, vide le reste du temps, `pelle_pain`) |
| Thaïs, forgeronne | `forger` (enclume), `tremper` (cuve), `limer` (étau), `attiser` (foyer) |
| Cyprien, marchand d'étoffes | `peser`, `auner`, `compter` (étal), `deplier` |
| Maïa, musicienne | `luth_assis`, `flute`, `tambour`, `accorder` |
| Nine, sept ans | `papillon`, `sauter` (flaque), `cloche_pied` (dalles), `palets`, `fleurs`, `imiter`, `ecouter` (sur le banc), `caresser` (renard ou chat) |

- Un geste présent dans `OUVRAGE` ne se joue jamais sans son objet, posé aux pieds de la personne et tourné comme elle : sinon il se fait dans le vide.
- `CONTACT` donne l'instant et le lieu du contact, en mètres, dans le même repère : l'étincelle, le son ou la gerbe d'eau partent de là.
- `caresser` se joue avec une bête, voir plus bas. Sans elle, ne pas le jouer.
- `papillon` et `imiter` se jouent en avançant : `papillon` à la vitesse de `course`, `imiter` à celle de `marche`. Le papillon est à faire battre et voleter.
- Nine a la vraie silhouette d'une enfant : 1,23 m, tête plus grande, jambes plus courtes. Ses pas sont plus courts et plus rapprochés, sa vitesse est la même que celle des autres : 1,36 m/s en `marche`. Assise, ses pieds ne touchent pas le sol.
- Pendant l'attaque, Nine court à l'abri la première, avec un adulte (`course`) ; rien ne la touche.
- Poids : un nouvel habitant pèse environ un tiers de plus qu'un ancien (0,86 à 1,01 Mo avant compression). À charger après le départ.

Refaire une personne : `gens_cousus.py coudre <nom>` (dans `tools/grand-jeu/jouable/rendu`), puis `habitants_village.py cuire <nom>` et `gestes <nom>`. Corps et habits dans `gens_neufs.py`, gestes dans `gestes_metiers.py`.

Le bâton d'Isaure, celui d'Odile et la canne d'Anselme se plantent avec le pied gauche : le bout ne glisse pas à 1,34 m/s. À l'arrêt, il ne bouge pas.

Pied posé : il recule de 1,32 à 1,37 m/s dans `marche`. Avancer à 1,36 m/s, comme le jeu le fait déjà.

Quelques gestes du jeu sont retouchés : Isaure balance moins les bras (`marche`, `course`, `seau`), sinon ses coudes percent la cape ; Marthe et Gil écartent les mains de leur chapeau ; Anselme est voûté.

## Le Grand Héron de l'attaque

Aperçus : `apercu/heron-gestes.webp`, `apercu/heron-telephone.webp`, `apercu/heron-gris.webp`, `apercu/heron-couleurs.webp`.

- `heron.glb` : 4,2 m de haut en `attente`, 7,5 m d'envergure en `plane`, un maillage, 4 860 triangles, une matière double face, 35 os, 4 poids au plus. Même repère que les habitants, sans compression.
- `heron.png` : 1024 x 1024, sRGB, en vraies couleurs, sans transparence. La robe est celle d'un grand héron bleu : manteau ardoise, cou rosé, pli de l'aile roux. Chaque teinte garde la clarté que le jeu lit pour faire le gris : le gris ne change donc pas.
- En boucle : `vol` 0,9 s, `plane` 2 s, `attente` 4 s, `guette` 3 s, `marche` 1,6 s (avancer à 1,29 m/s). Une fois : `arrivee` 1,8 s (part de `plane`, pieds au sol à 1,2 s), `coup_bec` 1,6 s (à 0,8 s la pointe est à 2,60 m devant et 3,20 m de haut), `coup_aile` 1,8 s (souffle à 0,9 s), `repousse` 2 s, `reprise` 3 s, `depart` 1,6 s (pieds libres à 0,7 s, finit sur la première image de `vol`). Les autres gestes uniques partent d'`attente` et y reviennent.
- S'arrêter de marcher : commencer le fondu de 0,30 s vers `attente` à 0,40 s ou 1,05 s du pas, et ralentir avec le même poids. Le pied posé glisse alors de 5 cm ; au pire instant, de 91 cm.
- Pieds pendants : jusqu'à 12 cm sous zéro dans `arrivee` avant 1,1 s, et 7 cm dans `depart` juste après 0,7 s.
- Gris de l'Effacé : un gris pâle se perd sur le sol clair. Réglage lisible, en couleur linéaire, avec `g` la luminance : `pow(g / .35, .6) * .12 * vec3(.92, 1., 1.1) + .02`.

Refaire (7 s) : `python tools/atlas-3d/grand-jeu/heron_village.py` ; les gestes sont dans `heron_gestes.py`.

## Refaire les habitants

`JEU_VILLAGE=<tools/grand-jeu/village de claude/vrai-jeu> python tools/atlas-3d/grand-jeu/habitants_village.py cuire <nom>`, puis `gestes <nom>`. Il faut d'abord coudre la personne : `gens_cousus.py coudre <nom>`.

## Sources

Corps des habitants : MakeHuman / MPFB2, licence CC0 1.0. Habits, cheveux, gestes et outils : code de ce dépôt. Rendu et cuisson : Blender (`bpy`). Le héron est entièrement dessiné par le code. Aucune image faite par une IA.

## Le renard et le chat

Un seul squelette de 33 os pour les deux, mêmes noms de gestes, 5 894 et 5 774 triangles, une image de 512, 0,46 à 0,48 Mo chacun avant compression. Le renard reprend les formes et la tête du compagnon adulte (branche `claude/f25-trouvailles-compagnon`). Tout est calculé, sans modèle ni image extérieurs. Faits par `betes_village.py renard chat` et `betes_gestes.py`, dans `tools/atlas-3d/grand-jeu`.

| Geste | Durée | Boucle | Vitesse au sol, renard / chat |
|---|---|---|---|
| `debout` | 4 s | oui | |
| `marche` | 0,80 s | oui | 0,644 / 0,550 m/s |
| `trot` | 0,46 / 0,44 s | oui | 1,840 / 1,636 m/s |
| `assoir`, de `debout` à `assis` | 1,4 s | non | |
| `assis` | 6 s | oui | |
| `coucher`, de `assis` à `dort` | 2,6 s | non | |
| `dort`, en rond | 6 s | oui | |
| `caresse` | 2,2 s | oui | |

- `assoir` et `coucher` se jouent à l'envers pour se relever.
- `caresse` et le `caresser` de Nine partent au même instant. La bête est posée à x = 0,07 et z = 0,42 dans le repère de Nine, tournée de +90 degrés : la main suit le dos, du cou vers la queue.
- Un seul renard et un seul chat dans le village. Ils arrivent après l'attaque, avec Nine.

## L'âne et le cheval

Le même squelette de 33 os que le renard et le chat. L'âne de Joren est la première bête, dès le niveau 1 de l'écurie ; le cheval arrive au niveau 2. Ils partent de `cheval.py` (branche `claude/grand-jeu-batiments`). Tout est calculé, sans modèle ni image extérieurs. Fait par `cheval_village.py ane cheval`, dans `tools/atlas-3d/grand-jeu`. Aperçu : `apercu/ane-et-cheval.webp`.

| | Fichiers | Triangles | Poids | Garrot |
|---|---|---|---|---|
| Âne | `ane.glb`, `ane.png` | 5 614 | 0,73 Mo | 1,08 m |
| Cheval | `cheval.glb`, `cheval-bai.png` | 5 806 | 0,60 Mo | 1,43 m |

Une seconde robe de cheval, gris pommelé, reste en réserve : `cheval-gris.png`, sur le même `cheval.glb`.

| Geste | Durée | Au sol, âne / cheval |
|---|---|---|
| `debout` | 8 s | |
| `brouter`, le nez dans l'herbe | 7 s | |
| `manger`, le nez à 0,59 m : une auge | 6 s | |
| `porte`, la tête par-dessus la demi-porte | 9 s | |
| `marche` | 1,00 / 1,12 s | 1,044 / 1,204 m/s |
| `trot` | 0,58 / 0,70 s | 2,915 / 3,121 m/s |
| `brosse`, on le brosse | 5,6 s | |
| `dort`, debout, un pied au repos | 8 s | |
| `refuse`, l'âne seul : les pieds plantés, il fait non | 6 s | |
| `brait`, l'âne seul | 5 s | |
| `ballon`, l'âne seul : il pousse un ballon du nez | 3,2 s | |

- Tous les gestes bouclent. Entre deux, un fondu de 0,4 s suffit.
- `brosse` part au même instant que `brosser` (cheval) ou `brosser_ane` (âne) de Joren, 2,8 s, deux fois par boucle. La bête est à x = -0,10 et z = 0,725 (cheval) ou 0,70 (âne) dans le repère de Joren, tournée de +90 degrés.
- `ballon` : l'outil `ballon` se pose à 1,26 m devant l'âne. Le nez le touche à 0,87 s, puis il part tout droit.
- `PORTE.cheval.charge` et `PORTE.ane.charge` : le bât, un tapis, deux paniers et une couverture roulée, pour partir en expédition. Il suit l'os `spine_2` ; le troisième nombre est son échelle.
- Au village, les places sont dans `BETES` (`tools/grand-jeu/village-batiments/ecurie.mjs`).
- En marche et au trot, la pince ne glisse pas (moins de 0,1 cm sur tout l'appui).

## Les lunettes d'Anselme

`PARURE` dans `outils.mjs` : `nez` (outil `lunettes`) ou `front` (outil `lunettes_front`), tous deux accrochés à l'os `head`, comme un outil `manche`. Il les a perdues : n'accrocher ni l'un ni l'autre. Elles restent en place pendant tous les gestes, sans rien percer. Tracées par le code.

## Les ombres du brouillard : cerf, chien de berger, personne voûtée

Trois formes pour la vague, dessinées pour être vues en noir, puis en couleurs quand la lumière les rend. Aperçu : `apercu/ombres.webp`.

| | En couleurs | Triangles | Pour la foule | Triangles | Pas (`l`, un cycle de `marche`) |
|---|---|---|---|---|---|
| Cerf | `cerf.glb` 258 Ko, `cerf.png` | 2 868 | `cerf-ombre.glb` 136 Ko | 766 | 2,40 m en 2,0 s |
| Chien | `chien.glb` 250 Ko, `chien.png` | 2 840 | `chien-ombre.glb` 125 Ko | 724 | 1,36 m en 1,2 s |
| Personne voûtée | `voutee.glb` 482 Ko, `voutee.png` (1024) | 9 636, plus le bâton | `voutee-ombre.glb` 98 Ko | 765 | 1,03 m en 0,85 s |

- La personne voûtée en couleurs est plus lourde que les habitants, à cause de son visage : une seule à la fois, au moment où l'ombre redevient quelqu'un. Pour toutes les autres, la version `-ombre`. Son visage, ses yeux et ses mèches : `visage_age.py`.
- Gestes, les mêmes noms partout : `debout` (5, 4 et 4,4 s, en boucle), `marche` (en boucle, sur place), `leve` (2,4 s, sans boucle : elle lève la tête vers la lumière et y reste).
- Les fichiers `-ombre` n'ont pas d'image : une matière unie suffit. Mêmes os et mêmes gestes que les grands, on passe donc de l'un à l'autre sans saut.
- La marche peut se ralentir : le pied ne glisse pas tant que la vitesse au sol suit `l` divisé par la durée jouée. Pour une marche hésitante, la personne voûtée va bien à 1,4 s le cycle.
- Refaire : `ombres_village.py cerf` ou `chien` ; la personne voûtée passe par `gens_neufs.py`, `gens_cousus.py coudre`, puis `habitants_village.py cuire` et `gestes`.
- Source : le cerf et le chien sont calculés par le code de ce dépôt. Le corps de la personne voûtée vient de MakeHuman / MPFB2, licence CC0 1.0 ; ses habits et ses gestes, du code. Outil : Blender (`bpy`).

## L'aventurier du joueur

Deux silhouettes, `aventurier_1` (fine, chignon, 1,70 m) et `aventurier_2` (large, cheveux courts, 1,79 m), cousues par `gens_neufs.py` comme les autres habitants. Elles ont tous les gestes communs. Chaque `.glb` porte trois maillages sur le même squelette.

| Maillage | Quand le montrer | Image |
|---|---|---|
| celui du nom | toujours | `aventurier_N.png` |
| `botte` : la botte droite et le bas du pantalon | en temps normal | `aventurier_N.png` |
| `platre` : le plâtre, les orteils, le revers | blessé, à la place de `botte` | `aventurier_N-platre.png` |

`aventurier_N-teintes.png` dit où poser la couleur choisie : rouge pour la tenue, vert pour la cape. On garde la clarté de l'image et on remplace la teinte.

| Geste de blessé | Durée | |
|---|---|---|
| `bequille` | 7 s | debout, appuyé |
| `bequille_marche` | 1,32 s | à cloche-pied, 0,46 m/s |
| `bequille_assis` | 8 s | assis, la jambe sur un tabouret |

- La béquille est l'outil `bequille`, à accrocher au nœud `bequille_R` pour les deux premiers gestes. Assis, l'ouvrage `repos` apporte les deux tabourets et la béquille posée debout.
- Le renard dort à côté : geste `dort`, à (0,55 ; 0 ; 0,30) dans le repère de la personne, tourné de 2,4 radians.
- `profil/aventurier_N-platre.webp` : l'image fixe du Profil, 600 × 800, 22 Ko au plus. `profil/aventurier_N-platre-teintes.webp` : le même masque de couleurs, au même cadrage. Fait par `platre_rendu.py`. Aperçu : `apercu/aventurier-platre.webp`.

## Grille de contrôle des habitants (29/12)

Note sur 20 par point, donnée en regardant chaque personne à la taille du jeu, en pied et de près (`node atelier/planche-gens.mjs`, `node atelier/film.mjs`). Marche, contact et une partie des gestes viennent des mêmes clips : les notes y sont proches.

| Personne | de haut | silhouette | visage | mains | vêtements | marche | gestes | contact | regard | moyenne |
|---|---|---|---|---|---|---|---|---|---|---|
| Tomaz | 9 | 10 | 6 | 8 | 9 | 11 | 10 | 15 | 4 | 9,1 |
| Sacha | 9 | 10 | 6 | 8 | 9 | 11 | 10 | 15 | 4 | 9,1 |
| Cyprien | 13 | 12 | 4 | 7 | 9 | 11 | 9 | 15 | 2 | 9,1 |
| Gil | 12 | 12 | 5 | 8 | 9 | 11 | 9 | 15 | 2 | 9,2 |
| Anselme | 11 | 11 | 6 | 8 | 9 | 11 | 8 | 15 | 4 | 9,2 |
| Ruben | 11 | 11 | 6 | 7 | 9 | 11 | 9 | 15 | 4 | 9,2 |
| Thaïs | 11 | 11 | 6 | 8 | 8 | 11 | 10 | 15 | 3 | 9,2 |
| Joren | 12 | 12 | 6 | 8 | 9 | 11 | 9 | 13 | 4 | 9,3 |
| Isaure | 10 | 12 | 7 | 8 | 9 | 11 | 9 | 15 | 4 | 9,4 |
| Marthe | 13 | 13 | 4 | 8 | 9 | 11 | 10 | 15 | 2 | 9,4 |
| Odile | 12 | 13 | 6 | 8 | 10 | 11 | 9 | 13 | 4 | 9,6 |
| Solène | 12 | 12 | 7 | 7 | 8 | 11 | 9 | 15 | 5 | 9,6 |
| Basile | 12 | 12 | 6 | 8 | 9 | 11 | 10 | 15 | 3 | 9,6 |
| Maïa | 13 | 12 | 6 | 8 | 8 | 11 | 9 | 15 | 4 | 9,6 |
| Lison | 12 | 13 | 7 | 8 | 8 | 11 | 10 | 14 | 4 | 9,7 |
| Nine | 12 | 12 | 8 | 7 | 9 | 10 | 9 | 15 | 5 | 9,7 |

Les seize, refaits (30/12) :

| Après | de haut | silhouette | visage | mains | vêtements | marche | gestes | contact | regard | moyenne |
|---|---|---|---|---|---|---|---|---|---|---|
| Tomaz | 15 | 15 | 15 | 14 | 15 | 14 | 15 | 15 | 15 | **14,8** |
| Sacha | 14 | 14 | 15 | 14 | 14 | 14 | 14 | 15 | 15 | **14,3** |
| Cyprien | 15 | 15 | 14 | 14 | 15 | 14 | 14 | 15 | 12 | **14,2** |
| Gil | 14 | 14 | 14 | 14 | 14 | 14 | 14 | 15 | 12 | **13,9** |
| Anselme | 14 | 14 | 14 | 14 | 14 | 14 | 14 | 15 | 14 | **14,1** |
| Ruben | 14 | 14 | 14 | 13 | 13 | 14 | 14 | 15 | 14 | **13,9** |
| Thaïs | 14 | 14 | 14 | 14 | 14 | 14 | 14 | 15 | 15 | **14,2** |
| Joren | 14 | 15 | 15 | 14 | 14 | 14 | 14 | 13 | 15 | **14,2** |
| Isaure | 15 | 16 | 15 | 14 | 15 | 14 | 14 | 15 | 15 | **14,8** |
| Marthe | 15 | 15 | 12 | 14 | 13 | 14 | 14 | 15 | 10 | **13,6** |
| Odile | 15 | 15 | 14 | 14 | 15 | 14 | 14 | 13 | 14 | **14,2** |
| Solène | 15 | 14 | 14 | 13 | 14 | 14 | 14 | 15 | 14 | **14,1** |
| Basile | 14 | 14 | 13 | 14 | 14 | 14 | 14 | 15 | 14 | **14,0** |
| Maïa | 15 | 14 | 14 | 14 | 14 | 14 | 14 | 15 | 15 | **14,3** |
| Lison | 15 | 15 | 15 | 14 | 15 | 14 | 14 | 14 | 15 | **14,6** |
| Nine | 14 | 14 | 14 | 12 | 14 | 14 | 14 | 15 | 15 | **14,0** |

Ce qui baisse les notes de tous, avant : tête en facettes, sourcils en taches, cheveux d'un bloc, bras pendants, carrés de couleur dus à la compression, regard fixe et souvent caché par le chapeau.
Ce qui reste, vu en agrandissant (invisible à la taille du jeu) : à moins d'un mètre, les cheveux sont une masse peinte, pas des brins ; le bord des manches retroussées et des tabliers est un peu dentelé ; le chapeau de Marthe, et un peu ceux de Gil et de Cyprien, cachent les yeux.

`apercu/9-temoins.webp` : avant et après, même caméra. `apercu/10-tomaz-bois.webp` et `apercu/11-isaure-feu.webp` : une image toutes les 0,35 s et 0,6 s.

`apercu/17-seize-refaits-a.webp` et `18-seize-refaits-b.webp` : chacun de haut, en pied et de près.

### État au 30/12

- Les seize sont refaits et dans le jeu ; la nouvelle marche aussi. `node atelier/pas.mjs` mesure les pieds : à la marche, 1,3 cm de glisse au plus par appui ; à la course, 2,9 cm au pire (Nine).
- Trois personnes détaillées au plus à l'écran (`PLEINS`, `jeu/gens.mjs`). `FINS` liste celles qui ont une image de relief (`-r.ktx2`) : n'y mettre un nom qu'une fois son fichier là, sinon la page ne s'ouvre pas.
- Poids mesuré : voir le compte rendu de la branche ; `node atelier/poids.mjs 390x844` et `node atelier/mesure.mjs vague`.
- Non faits, retirés de la commande : les animaux et les scènes à plusieurs.

### Les portraits : recette, et les dix photos de profil à remplacer

Un seul portrait existe, `apercu/19-portrait-isaure.webp`. Les autres attendent l'accord du propriétaire.

1. Coudre la personne si `$ATLAS_TRAVAIL/jouable/<nom>.blend` n'est pas là (ce fichier reste hors du dépôt) : `python tools/grand-jeu/jouable/rendu/gens_cousus.py coudre <nom>`, environ 8 minutes.
2. Rendre : `python tools/atlas-3d/grand-jeu/portrait.py <nom> sortie.webp 110 debout 0 12 1024 512`, soit rayons, geste, instant, angle, côté du rendu, côté de l'image. Deux à six minutes. Pour un essai rapide : 24 rayons. Même Python que les habitants, avec Blender (`bpy`).
3. Le script règle seul le cadrage sur les yeux, le soleil bas à gauche, le ciel à droite, le contour derrière, le fond miel, la teinte des cheveux (`CHEVEUX`) et des yeux (`IRIS`), des sourcils suivis, et retire les mèches qui traversent une capuche ou un chapeau.
4. Agrandir le visage quatre fois et regarder sourcils, yeux, bord des cheveux, col, avant de dire que c'est bon.

Les anciennes images sont `image/avatar/avatar_1` à `avatar_10`, en `.png` et `.webp`, 768 sur 768 (branche `claude/village-integration`). Des gens les ont choisies : garder les mêmes noms de fichiers et la même taille (`… 12 1536 768`), et faire ressembler chaque remplaçant à l'ancien. Tous portaient des lunettes de neige et une parka ; à demander au propriétaire s'il faut les garder.

| Image | Ce qu'on y voit | Partir de | À changer avant de rendre |
|---|---|---|---|
| 1 | homme, la soixantaine, peau claire, barbe grise, toque et capuche | Gil | ôter le chapeau, barbe plus grise que blanche, une capuche |
| 2 | femme, la trentaine, peau claire, longs cheveux blonds, capuche | Isaure | cheveux blonds et plus longs |
| 3 | homme, la cinquantaine, peau noire, cheveux courts, barbe poivre et sel | Cyprien | ôter le chapeau, cheveux courts, barbe poivre et sel |
| 4 | femme, la trentaine, peau noire, boucles serrées, capuche | Solène | boucles à la place de la couronne tressée, une capuche |
| 5 | homme, la quarantaine, traits d'Asie de l'Est, cheveux noirs en épis | Sacha | vieillir de vingt ans, cheveux en épis |
| 6 | femme, la trentaine, traits d'Asie de l'Est, cheveux noirs attachés | personne | visage à créer : aucun habitant ne lui ressemble |
| 7 | homme, la trentaine, peau brune, boucles noires, barbe naissante | personne | visage à créer ; les boucles de Maïa et la barbe rase de Ruben peuvent servir |
| 8 | femme, la cinquantaine, peau brune, boucles grises | Marthe | ôter le chapeau, boucles grises |
| 9 | homme, la cinquantaine, peau mate, cheveux courts et barbe gris | Basile | cheveux courts gris et barbe entière à la place de la moustache |
| 10 | femme, la trentaine, peau mate, bonnet, natte brune sur l'épaule | Odile | le bonnet de Joren, une natte |

Seule la deuxième est proche telle quelle. Les huit qui partent d'un habitant demandent de recoudre la personne sous un autre nom, pour ne pas changer l'habitant du village ; les images 6 et 7 demandent un visage neuf.

## Les monstres du brouillard

Quatre corps sculptés par le code (`tools/atlas-3d/grand-jeu/monstres.py`), chacun avec son squelette et six gestes. Même famille : chair de fumée sombre, crâne et cornes d'os pâle, yeux bleus.

| | Allure | Triangles, près / loin | Os | Poids | Course : durée, longueur | Coup : durée, instant du choc |
|---|---|---|---|---|---|---|
| `rodeur` | petit, à quatre pattes, crête d'épines | 1 970 / 438 | 23 | 49 Ko | 0,50 s, 2,10 m | 1,05 s, 0,50 s |
| `griffu` | debout, maigre, grands bois, longues griffes | 2 366 / 551 | 22 | 63 Ko | 0,76 s, 2,30 m | 1,35 s, 0,64 s |
| `massif` | lourd, sur ses poings, cornes de taureau | 2 807 / 665 | 18 | 63 Ko | 0,92 s, 2,50 m | 1,85 s, 1,02 s |
| `colosse` | le grand, un arbre mort sur le dos, six yeux | 3 925 / 1 352 | 23 | 97 Ko | 2,10 s, 3,40 m | 3,00 s, 1,66 s |

- Les brancher (`jeu/monstres.mjs`) : `M = await new Monstres(m).charger()` ; `q = M.naitre("rodeur", { x, z, y, cap })` ; à chaque image `M.avance(dt)` puis `M.ranger()`. `M.marche(q, metres)` après chaque déplacement, pour que les pattes ne glissent pas.
- Gestes : `M.jouer(q, "court" | "repos" | "frappe" | "encaisse" | "fuit")`, ou `course`, `debout`, `touche`, `fuite`. `M.jouer(q, "frappe", { choc: ([x, y, z]) => … })` appelle au moment exact du choc, au point touché. `M.portee(nom)` dit à quelle distance se placer du mur.
- `M.evaporer(q, fini)` : il se défait en fumée en 0,95 s, puis il est retiré tout seul. Les yeux, la fumée et l'ombre au sol sont compris.
- Trois appels de dessin au plus par espèce, quel que soit le nombre. Seuls les cinq plus proches ont le corps détaillé (`new Monstres(m, { pres: 5 })`).
- Refaire : `python monstres.py tools/grand-jeu/village/donnees [nom…]`, une minute. Planches : `node atelier/planche-monstres.mjs sortie.png [nom geste | foule 38]`.
- `apercu/12-monstres.webp` : de haut, de près, et à 38. `apercu/13` à `16` : course, coup, touché, évaporation, fuite, une ligne par geste.
