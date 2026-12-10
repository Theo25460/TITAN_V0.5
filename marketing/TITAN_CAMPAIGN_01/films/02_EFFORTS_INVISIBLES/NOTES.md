# Film 02 — LES EFFORTS INVISIBLES — notes de réalisation

22 s, 1080 × 1920, 30 i/s. Une coureuse, une nuit de pluie, d'autres matins, puis l'aube. Le film reste froid et
presque monochrome jusqu'à l'écran du téléphone. Le cyan TITAN n'apparaît qu'avec lui, et l'ambre qu'avec le soleil.

## Découpage (grille 90 BPM, voir `timeline.mjs`)

| Temps | Plan | Voix |
|---|---|---|
| 0,00–2,00 | réveil LED 6:12 dans le noir (lueur rouge sur la table de nuit), il sonne à 0,67, une main l'arrête à 1,60 | — |
| 2,00–3,00 | gros plan de côté : les mains serrent les lacets (lumière bleue de fenêtre) | « Personne n'a vu quand tu t'es levé. » (2,10) |
| 3,00–4,00 | plongée sur le nœud, les mains le quittent ; 3,62–4,00 silence total | |
| 4,00–5,33 | pluie de nuit, coupe franche : jambes de dos à ras du sol, reflets des lampadaires sur l'asphalte | « Personne n'a vu… quand tu voulais abandonner. » (5,10) |
| 5,33–6,33 | de dos sous les lampadaires (cônes de lumière, traînées de pluie) | |
| 6,33–7,00 | profil : elle ralentit, s'arrête | |
| 7,00–8,00 | mains sur les genoux, souffle, cœur ; elle se redresse | |
| 8,00–8,67 | elle repart (début du montage, entrée prévue de la musique) | |
| 8,67–10,00 | vélo dans le froid (brume, givre) · salle vide sous un néon qui grésille (soulevé de terre) | « Ni tous les jours où tu as recommencé. » (8,90) |
| 10,00–12,00 | coupes aux demi-temps : course par un matin gris, vélo de face, salle, jambes, vélo de dos, course de face | |
| 12,00–13,33 | aube bleue : elle arrive au parapet du quai, s'arrête, mains sur les hanches | |
| 13,33–15,33 | le téléphone : la vraie capture `moment` (Course à pied 8,4 km, +260 XP, nouveau rang 15) | « Mais aucun de ces efforts n'était inutile. » (13,60) |
| 15,33–16,67 | second angle, plus près de l'écran (rang 15, +260 XP) ; elle relève la tête à 16,15 et la caméra suit son regard vers l'horizon | |
| 16,67–18,67 | plan large : le soleil se lève derrière la ville, scintillement sur l'eau, elle en silhouette au parapet | « Chaque effort compte. » (17,40) |
| 18,67–20,00 | par-dessus l'épaule, en contre-jour : bonnet et queue-de-cheval se découpent sur le soleil | « Il est temps de le voir. » (18,75) |
| 20,00–22,00 | l'image s'assombrit et se floute ; `endCard` du kit : TITAN, « Transforme tes efforts en progression. », titan-app.fr | |

## Choix

- **Retenue.** Pas de ralenti héroïque, pas de musique, pas de titre. La voix est posée sur le plan et non sur l'action.
  On voit la faiblesse (l'arrêt, les mains sur les genoux) avant le montage.
- **Personnage.** `makeAthlete` (dans `lib.mjs`) habille le rig `athlete` du moteur : veste technique mate (texture de
  tissu), collant, vraies mains, chaussures à lacets, tête sculptée sans traits de dessin animé, queue-de-cheval, bonnet,
  et une capuche relevée sous la pluie. On la voit surtout de dos, de profil ou en contre-jour. Les gros plans portent
  sur les mains, les lacets, les jambes et le téléphone.
- **Lumière motivée.** Réveil LED rouge, fenêtre bleue dans l'entrée, lampadaires au sodium sous la pluie (projecteurs
  réels sur les trois lampadaires proches, cônes volumétriques, traînées de pluie éclairées par le lampadaire le plus
  proche), néon de salle qui grésille, brume grise, aube bleue, puis soleil. Le sol mouillé est un vrai miroir
  (`Reflector`) avec ondulations et flaques.
- **Cyan.** Rien de cyan avant 13,45 s. Ensuite seulement l'écran, sa lumière sur la main et une lueur près du téléphone.
  L'ambre n'arrive qu'à partir de 16,67 s.
- **Étalonnage.** Saturation de 0,3 à 0,55 jusqu'au téléphone, contraste 1,18, grain argentique (`grain`, `grainSize`),
  vignettage, aberration chromatique légère, caméra à l'épaule (`aim()` avec bruit), flou de mouvement multi-échantillons.
- **Sous-titres.** Style propre (`.cap02`) : Archivo 600 à 25 px (référence 540 × 960), casse normale, blanc cassé,
  ombre douce en plusieurs couches pour rester lisible sur la pluie comme sur le ciel clair. Apparition mot à mot avec
  un léger flou. Dans la zone sûre (y = 650 sur 960, au-dessus du téléphone pendant le plan écran), sur deux lignes au
  plus et une seule phrase à l'écran à la fois.
- **Son.** Silence et matière : réveil coupé net par la main, drap, lacets, 0,38 s de silence absolu, puis pluie,
  pas mouillés qui s'espacent, halètement, cœur, vélo, vent, salle, pas sur bitume sec. Ensuite, à l'arrêt, souffle,
  bruit de tissu (le téléphone), cœur qui ralentit. Un impact grave très retenu quand l'écran s'allume, un autre au
  logo, et les oiseaux de l'aube. Mix à -14 LUFS (pic -1 dBTP), version plateforme à -16 LUFS.

## Code

- `timeline.mjs` : plans, voix (from/to dans la prise `v2_voice`), instants clés. Importé par `film.mjs` et `sound.mjs`.
- `film.mjs` : cinq décors (chambre, entrée, quai, route, salle), un `update(t)` pur par décor, `stage.setShot`.
- `lib.mjs` : outils propres au film. Certains sont adaptés du moteur : `quietCaptions` reprend l'idée de `captions` du
  kit (je ne l'utilise pas, parce que `captions` place les mots sans retrancher `from` quand on découpe une prise),
  `aim`/`handheld` reprennent `shake`, `makeAthlete` habille `makeCharacter`. On y trouve aussi mains, avant-bras,
  chaussures, tête, pluie, sol mouillé, eau, ciel, souffle et cônes de lumière. Le moteur n'a pas été modifié.
- `sound.mjs` : uniquement des effets du moteur et la prise `v2_voice`. Aucune voix générée.
- `_lab/` : banc d'essai du personnage (vues tête, profil, corps, dos), sans lien avec le film. Il peut être supprimé.

## Vérifications

- Planches contact `out/sheetA.jpg` à `out/sheetG.jpg`, inspectées une par une. Après chaque correction, j'ai
  regardé de nouveau les plans concernés : capuche, pluie, plan des jambes, téléphone, contre-jour, chevauchement des
  sous-titres et caméra NaN.
- L'écran du téléphone a été vérifié en pleine résolution : « Course à pied », « 8,4 km », « +260 XP » et « 15 Champion »
  y sont lisibles. C'est la capture réelle, affichée sans retouche par `makePhone`.
- Son : forme d'onde (`out/wave.png`), silencedetect, niveaux des stems (voix ≈ -19 dB RMS, effets ≈ -23, ambiances
  ≈ -25), loudness du moteur : mix -14 LUFS, plateforme -16 LUFS.
- Aperçu `out/preview.mp4` (540 × 960, 22,0 s) rendu avec `--workers 1`, puis vérifié par une planche tirée de la vidéo
  (`out/preview_sheet.jpg`, deux images par seconde). `out/preview_son.mp4` réunit cet aperçu et `mix.wav` pour le visionnage
  (ffmpeg, dans mon dossier). `finish.mjs` n'a pas été lancé, parce qu'il écrit dans `deliverables/`, hors de mon dossier.
- Miniature `out/thumbnail.png` : la coureuse de dos sous les lampadaires, avec « Personne n'a vu. ».
- Le rendu final HD n'a pas été lancé. Aucun appel réseau, aucun git.

## Retours du directeur artistique (planche `out/da.jpg` → `out/da2.jpg`)

1. Sous-titres agrandis : de petites capitales à 19 px espacées de 0,17 em, on passe à 25 px en casse normale, avec une ombre renforcée.
2. Aube : le ciel interpole sur trois étapes, bleu-gris acier → gris neutre → ambre (`C3` dans `setTOD`). Ce n'est
   plus un mélange direct du bleu et de l'orange, qui passait par le mauve. Le haut du ciel finit en gris chaud et non
   plus en bleu, si bien que le dégradé vertical ne peut plus devenir violet.
3. Cycliste : casque sombre sans reflet clair, lunettes sombres, cache-cou sur le menton et la bouche (option
   `gaiter`), visage assombri.
4. Coureuse sous la pluie : veste presque noire et mate, sans reflet de tissu. La texture de nylon aux stries
   horizontales est presque effacée et les bandes réfléchissantes sont retirées. Un volume d'épaules (`yoke`) adoucit
   la ligne entre le buste et les bras, et la capuche relevée a une pointe à l'arrière. Les lampadaires ne découpent
   plus que le contour. À l'aube, la capuche est baissée (`R.setHood`) : au premier plan de 19,4 s, on lit le bonnet et
   la queue-de-cheval, plus une sphère. Le flou de mouvement vient du moteur (sous-échantillons de `renderAt`). La
   planche et l'aperçu en utilisent moins que le rendu final.

Chronologie et son inchangés.

## Limites connues

- Le personnage reste un rig procédural. En pleine lumière ou en plan large, on reconnaît encore un mannequin (épaules
  et bras trop lisses). C'est pourquoi la mise en scène le garde dans l'ombre, en silhouette ou en contre-jour.
- Dans les plans debout, les bras ne tiennent pas vraiment le téléphone : il est cadré serré, avec une main dédiée
  au plan écran.
- Les inserts du montage (10–12 s) ne durent que 0,33 s. Certains se lisent surtout comme des formes en mouvement
  (vélo de face, salle en contre-jour, jambes par matin gris).
- La ville au lever du soleil est faite de blocs simples : on ne lit que la silhouette.
- La buée du souffle est un sprite simple : elle se voit sous les lampadaires, moins ailleurs.
- Le plan des lacets (2–3 s) est sombre et rapide : on comprend le geste plus que le nœud.
