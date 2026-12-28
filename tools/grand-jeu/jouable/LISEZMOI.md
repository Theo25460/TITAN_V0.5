# Le grand jeu : premier morceau jouable (F29)

Un village où l'on entre, où l'on marche, que l'on relève, et que l'on défend une nuit. Dix minutes, au doigt, sur téléphone.

## La technique, en trois lignes

1. Le décor, les bâtiments et les personnages sont modelés dans Blender, puis photographiés couche par couche, chaque lumière à part.
2. Un petit moteur maison (WebGL 2, sans bibliothèque) remonte ces couches à leur vraie distance : la caméra glisse, le jour tombe, le feu éclaire les visages.
3. C'est une simple page : elle s'ouvre par un lien, dans le site, ou dans l'application Expo (composant DOM ou WebView).

## Essayer

`cd tools/grand-jeu/jouable && python3 -m http.server 8129 --bind 127.0.0.1`, puis ouvrir `http://127.0.0.1:8129/` au format téléphone (390 x 844). La page n'appelle aucun serveur extérieur.
Le bouton « J'ai bougé aujourd'hui » (cadre en pointillé) est un outil d'essai : il remplace l'activité sportive du jour.
Recommencer : pause, puis « Recommencer depuis le début ».

## Où est quoi

| Fichier | Rôle |
|---|---|
| `jeu/rendu.js` | le moteur : couches, personnages rééclairés, feu, brume, eau, couleurs qui reviennent |
| `jeu/scene.js` | une scène : images, relief, endroits où l'on peut marcher |
| `jeu/gens.js`, `jeu/vie.js` | les personnes, leurs habitudes et leurs répliques |
| `jeu/monde.js` | temps, caméra, bulles, pièces, étincelles, mémoire (dans le navigateur) |
| `jeu/histoire.js` | la nuit, le feu, le puits, le matin |
| `jeu/suite.js` | bâtir, la vallée, le Grand Héron, le lendemain ; prix et gains en tête |
| `jeu/jeu.js` | démarrage, doigt, clavier, boucle |
| `rendu/` | les scènes Blender : `village.py`, `vallee.py`, `personnes.py`, `bete.py`, puis `etalonner.py` qui mélange les lumières et range les images ; les habitants, le feu et les fonds viennent maintenant de `gens_cousus.py`, `feu.py` et `fonds.py`, sur la branche `claude/finition-visuelle` : ne pas les refaire avec `personnes.py` ni `etalonner.py fonds` |

## Remplacer une image

Une couche est un fichier `images/<scène>/<couche>-<moment>.webp`. Une image de même cadre (voir `images/<scène>.json`) prend sa place sans toucher au code.
Pour tout recalculer : suivre l'en-tête de chaque fichier de `rendu/`. Il faut l'atelier 3D des branches `claude/grand-jeu-batiments` et `claude/grand-jeu-planches`.

## Règles respectées

Une seule monnaie, le prix toujours dit avant de toucher, rien à acheter en argent réel. Personne ne meurt. Un bâtiment abîmé ne perd pas son niveau.
Moins de mouvement, texte agrandi, son coupé au départ, clavier et lecteur d'écran. Aucune image générée par une IA.

## Provenance

Bâtiments, Héron et décors : ateliers Blender de TITAN. Corps : MPFB2 (modèles CC0). Sons : `tools/grand-jeu/son` (branche `claude/grand-jeu-son`).
Police : Archivo (licence OFL). Histoire et répliques : branches `claude/grand-jeu-histoire` et `claude/grand-jeu-vie`.

## Vérifier

`node tools/run-tests.mjs parcours tests/e2e/grand-jeu-jouable.e2e.mjs` joue cinq parties au doigt, en temps accéléré, et reprend la partie à chaque étape. À lancer après tout changement de l’histoire ou de la caméra.
