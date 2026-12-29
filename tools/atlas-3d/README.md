# Images de l'Atlas, région 1 : tout refaire

Toutes les images sont calculées par ces scripts (Blender `bpy`, numpy, Pillow). Aucune image générée par une IA, aucune photo, aucune texture téléchargée.

## Installer

Python 3.13, puis `pip install bpy==5.3.1 numpy scipy pillow scikit-image`. Les images ont été calculées avec bpy 5.3.1.

| Variable | Contenu | Valeur par défaut |
|---|---|---|
| `MPFB2_DATA` | corps MakeHuman au format MPFB2 (`base.obj`, cibles, squelette et poids `game_engine`) | aucune |
| `ATLAS_DONNEES` | `aube.region.json` et le relief calculé `aube_dem2.npz` | `donnees` |
| `ATLAS_TRAVAIL` | PNG intermédiaires et modèles `blend/` | `travail` |
| `ATLAS_SORTIE` | images finales | `out` |
| `ATLAS_PROTOTYPE` | images déjà finies (`r-releve.webp`…), pour le pont et la planche | `prototype` |
| `ATLAS_FILS` | nombre de fils de calcul | `3` |

`MPFB2_DATA` : le paquet PyPI `anny` 0.6.2 contient ces fichiers dans `anny/data/mpfb2/` (décompresser le paquet suffit, son code n'est pas utilisé).
`aube_dem2.npz` se recalcule tout seul au premier lancement de `socle/land.py`, à partir des tuiles de relief.

## Ordre

```
python personnages.py            # porteur (5 aides), porteur gris, Osmin, Balt, Solenne, porteur assis
python animaux.py                # renard (4 poses), cerf des racines
python objets.py                 # o-*.webp
python scenes.py                 # sc-*.webp
python epreuves.py               # ep-*.webp et ep-*-regard.webp
python ouvrages.py four-0 …      # les ouvrages de la Cordée (assets/atlas/ouvrages)
python pont.py                   # pont-cordes et pont-bois : .png entier, -crop.webp, pont-position.json
python perso.py                  # perso-*, pion-*, perso-renard, essai-capes.jpg
python planche.py                # planche-region1.jpg
ATLAS_IMAGES=<rendus> python decouper.py   # pièces de la carte posées par le site et l'application (assets/atlas/carte)
```

Chaque script accepte des noms (`scenes.py cercle refuge`), `--spp N` et, sauf `planche.py`, `--essai` (petit rendu dans `ATLAS_TRAVAIL`, rien n'est livré).
`scenes.py --zone x0,y0,x1,y1 nom` calcule un détail à la taille finale. `perso.py --calques portrait pion` refait la découpe et les webp sans recalculer.

| Fichier | Rôle |
|---|---|
| `communs.py` | chemins, réglages de rendu, écriture webp au poids voulu |
| `decors.py` | arbres, tente, feu, moulin, refuge, pierres levées, porte, ciels, double soleil |
| `socle/` | scripts d'origine : `land.py` (relief et carte), `places.py` (lieux de la carte), `scene.py`, `human.py`, `hero.py`, `region.py`, `atlas.py`, `dem.py`, `blocs.py`, `close.py`, `obj.py`, `pion.py` |

Dans `socle/` : la carte se refait avec `land.py sortie.png 64 '<état JSON>' 2560x1707` (l'état de `r-releve` est dans `pont.py`, variable `ETAT`), les blocs
avec `blocs.py`. `region.py` attend `aube.json`, le tracé d'origine, qui n'a pas été fourni : seul son résultat `aube.region.json` est disponible.

Durées mesurées avec 3 fils (2 pour le renard des épreuves, 11 min la paire), sans carte graphique, machine partagée : une scène 2 min 30 à 9 min, une paire d'épreuves 6 à 7 min, un portrait et ses quatre couleurs 6 min, un pion 6 s, les dix objets 3 min 20,
les deux ponts et leur témoin 1 min, un modèle de personnage 7 à 17 s.

Trois retouches des modèles sont postérieures aux scènes livrées, jugées bonnes et non recalculées : capuche arrondie (`personnages.py`), branches mortes effilées et
sommet des pierres levées (`decors.py`). Un nouveau calcul de `scenes.py` donnera donc de très légères différences.

## Les ouvrages de la Cordée

`ouvrages.py` calcule les trois chantiers de la mission N8, le four, la salle et la passerelle, à quatre étapes (`four-0` à `four-3`), l'ouvrage fini avec
chacun de ses trois décors (`four-3-lanternes`, `-fanions`, `-bois`) et la montagne à deux versants (`versants`). D'une étape à l'autre, seul l'ouvrage
change : même terrain, même lumière, même caméra. Une image prend 3 à 5 minutes avec 3 fils. `versants` écrit aussi les deux sentiers vus par la caméra, à
recopier dans `js/core/cordee-commune.js` (`GAUCHE`, `DROITE`). Les sapins semés au loin par le socle changent à chaque calcul : la passerelle n'en a pas.
Après un calcul : copier les webp dans `assets/atlas/ouvrages/`, puis `node mobile/scripts/sync-atlas-images.mjs` et `node tools/v13-asset-registry.mjs`.

## Le hameau vivant

`hameau.py` modèle le village de la mission F24 : même lieu, même caméra, dix états et six lumières (`matin`, `jour`, `soir`, `nuit`, `hiver`, `neige` : la nuit d'hiver).
`habitants.py` modèle ceux qui y vivent, `amenager.py` les six décors que la personne place elle-même (places lues dans `js/core/hameau.js`).

```
python habitants.py              # travail/blend/h-*.blend, une à deux secondes chacun ; --voir : planche de contrôle
python hameau.py fond matin …    # la montagne et le lac, vus du village : quatre à cinq minutes par lumière, un seul à la fois (mémoire)
python hameau.py village 7-soir --echelle .75 --spp 36     # un état, une lumière ; --vide : sans habitants, --decor banc : ce décor à toutes les places, --zone x0,y0,x1,y1 : un détail
python calques.py ete-jour=jour  # le fond et les seuls morceaux qui changent (assets/atlas/hameau), leur place (js/core/hameau-calques.js), leur poids
```

Pour une lumière, `calques.py` lit les dix états `--vide`, l'état 5 `--vide` avec chaque décor, et l'état 9 avec ses habitants, et l'état 10 (la fête) avec les siens, qui ont une autre place. Il en tire dix couches, les décors place par
place et les habitants un par un. Ensuite : `node mobile/scripts/sync-atlas-images.mjs`, `node tools/v13-asset-registry.mjs`, puis `node --test tests/hameau-images.test.mjs`.

Une image à trois quarts de la taille prend un peu moins de deux minutes avec 4 fils. Vus de près, les habitants ne tiennent pas : ils se montrent petits, dans le décor.

## Le pont

`pont.py` refait la carte de `r-releve` (même caméra, même état), ne calcule que le rectangle du pont et ne remplace que ce qui a changé. Il recalcule d'abord le
pont de pierre comme témoin et affiche son décalage : il doit être (0, 0). Dans le jeu, `pont-<v>-crop.webp` suffit : le poser sur `r-releve` à la
position de `pont-position.json` (x 1674, y 1210, 188 x 150 pour une carte de 2560 x 1707).

## Les épreuves

`epreuves.py` construit la scène une seule fois, puis la calcule deux fois : seules changent les lampes nommées « regard » et l'émission des yeux ou de la veine. Les
deux images ont donc la même taille et le même cadre ; on passe de l'une à l'autre par un fondu.
`epreuves.py --zone x0,y0,x1,y1 nom` calcule un détail ; `epreuves.py --finir nom` refait retouche, finition et webp à partir des PNG. Seule retouche : la tache de
lune sur la joue éloignée du renard, baissée de 40 % (`attenuer_joue`, contour en pixels : à revoir si la tête ou la caméra change).
Les deux images du Veilleur (`sc-porte0`, `sc-porte`) ont été éclaircies dans les ombres après calcul : `epreuves.py --eclaircir image.webp resultat.webp`.

## Recolorer la cape

Trois calques de même taille : `-fond` ; la couleur choisie, découpée par l'alpha de `-cape` ; `-ombre` par-dessus, en mode normal. `-ombre` porte tout ce qui
fait l'étoffe : ombre froide, lumière chaude, laine, poussière de l'ourlet. Elle est déduite de vrais rendus de la cape en sarcelle, garance, ocre et ivoire :
c'est la couche unique qui, posée sur chaque aplat, s'en approche le plus. La braise, calculée à part, mesure l'écart (6 sur 255 en moyenne sur le portrait).
`perso.py capes` range les douze couleurs et les cinq aides dans `essai-capes.jpg`, à regarder après tout changement. Une nouvelle couleur ne demande aucun calcul.
`perso-renard.webp` a la même toile que le portrait (600 x 800) : le poser à la même taille, au même endroit.

## Les chemins de la carte

`python traces.py sortie.json`, puis `node ../atlas/poser-traces.mjs sortie.json` : chaque point du sentier est posé à sa hauteur sur le relief, vu par la caméra de la
carte, puis adouci. Sur l'eau, la barque suit un arc d'une rive à l'autre ; `eau`, dans `js/core/atlas-aube.js`, donne ses points.

## Licences et attributions

**Corps humains** : MakeHuman / MPFB2, CC0 1.0. En-tête de `base.obj` : « This asset was explicitly released as CC0 in september 2020. The license text for CC0
can be found in the root of this repository. » Paquet `anny` : « **data/mpfb2**: *Anny* relies on [MakeHuman] assets adapted from [MPFB2] that are licensed under the
[CC0 1.0 Universal] License. » Aucune attribution obligatoire.

**Relief** : Terrain Tiles (Tilezen / Joerd), jeu ouvert hébergé par AWS (`s3.amazonaws.com/elevation-tiles-prod`). Mentions à afficher dans les crédits :

- Relief : Terrain Tiles, Tilezen / Mapzen.
- Autriche : « © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich ».
- Norvège : « Norway terrain data © Kartverket ».
- Europe : « Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers ».
- Monde : « global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey » ; ETOPO1 : NOAA, domaine public.

Ces phrases viennent de `docs/attribution.md` du projet Joerd (Autriche : Creative Commons BY 3.0 AT), lues par un moteur de recherche :
le fichier d'origine reste à relire avant l'ouverture du drapeau. La carte du monde les affiche (`atlas.sources`), et `tests/atlas-textes.test.mjs` vérifie
qu'elles y restent. La région 1 est en Autriche ; les autres mentions servent aux blocs des autres régions.

**Formes, matières et lumières** : écrites dans ces scripts.

## Le cairn au bord du sentier (F15)

```
python hameau.py fond jour soir hiver     # les lointains du hameau (F24), un à la fois : 5,8 Go de mémoire chacun
python cairn.py serie                     # 140 images par lumière dans ATLAS_TRAVAIL/cairn, environ 50 minutes par lumière avec 3 fils ; reprend seul
python cairn_planches.py                  # assets/atlas/cairn/*.webp et js/core/cairn-calques.js
```

`cairn_empiler.py` monte le cairn : un petit cône complet, puis des manteaux de pierres plates, de bas en haut. Les 31 pierres du premier cône se
comptent toutes, l'œil passe au-dessus ; ensuite seules celles de la face se comptent, le dos se remplit seul. Le pied suit le sol. Le lieu vide est un fond ; une planche porte le cairn de dix en dix et les neuf pierres suivantes, découpées par différence. Une
visite charge deux images. `cairn.py essai soir 7,38` donne un aperçu. Le hameau est lu tel quel, rien n'y est modifié : seules les lumières du soir et de
l'hiver sont reprises pour que le soleil éclaire la face des pierres. Après un calcul : `node mobile/scripts/sync-atlas-images.mjs`, la copie des modules
communs (`mobile/scripts/sync-web-core.mjs`), puis `node tools/v13-asset-registry.mjs`.
