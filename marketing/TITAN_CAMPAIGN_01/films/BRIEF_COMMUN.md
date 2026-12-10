# Campagne TITAN 01 — brief commun aux cinq films

Tu réalises **un** film de la campagne, dans ton propre dossier `films/<ID>/`. Les quatre autres films sont réalisés en
parallèle par d'autres réalisateurs : ne modifie **aucun** fichier en dehors de ton dossier (ni `engine/`, ni `assets/`,
ni `_voices/`, ni le reste du dépôt). Si le moteur commun te manque, copie la fonction dans `films/<ID>/lib.mjs` et
adapte-la là ; signale-le dans ton compte rendu.

## Pourquoi on recommence

Le premier film produit a été refusé : « il ressemble trop à une animation générée automatiquement et pas suffisamment
à une véritable publicité pensée par une équipe créative ». Ce que cela veut dire concrètement, et que tu dois éviter :
- une seule caméra qui flotte en continu autour d'un objet au centre ; des plans tous cadrés pareil ;
- des personnages-mannequins raides, sans poids, sans regard, sans intention ; des gestes en boucle ;
- un décor vide (sol + brouillard) ; des particules et du néon pour masquer le vide ;
- des textes marketing qui défilent ; des rectangles qui glissent ; une fin « logo + slogan » plaquée.

Ce qu'on attend : une **réalisation**. Un découpage en plans (coupes franches, champ / contrechamp, plan large → gros
plan, plongée, contre-plongée, plan d'insert, caméra à l'épaule qui tremble légèrement, zoom brutal comique, etc.), un
décor construit qui raconte quelque chose, une lumière motivée (fenêtre, lampadaire, écran de téléphone, soleil levant),
du jeu d'acteur (anticipation, poids, regard, réaction, timing comique), et un montage qui respire avec la voix.
Moins d'effets, mieux exécutés. Chaque plan doit avoir une raison d'exister.

## Format

- 1080 × 1920 (la page fait 540 × 960 px CSS, capturée à 2×), 30 i/s. Durée imposée par ton brief (±0,5 s).
- Zones sûres TikTok / Reels / Shorts : tout texte important entre x 24 et 444 px et y 120 et 760 px (repère 540 × 960).
  Rien d'important dans la colonne de droite (boutons) ni dans le bas (légende, nom du compte).
- La vidéo doit se comprendre **sans le son** : sous-titres dynamiques synchronisés mot à mot sur les vraies voix.
- Aucun logo avant la fin, sauf mention contraire du brief.

## Charte (obligatoire)

Palette `engine/kit.mjs` → `P` : noir #090C10, surfaces #0D1116 / #131920, cyan progression et XP #3DD9E8, cyan clair
#8CEAF2, ambre records #F4BB54, blanc cassé #F1F3EF, vert séance #D7F25A. Typographie Archivo (déjà chargée :
`font-stretch` 62 %–125 %, graisses 100–900 ; titres condensés et massifs, chiffres extra-condensés `.fig`).
Interdits : dégradés violets, néons partout, esthétique corporate, émojis, transitions PowerPoint.
La charte unifie la fin des films (même bloc marque : `endCard` du kit) ; **le reste du film a sa propre direction
artistique** (étalonnage, lumière, typographie de sous-titres, rythme) décrite dans ton brief.

## Vérité produit (non négociable)

Ce qui existe vraiment dans TITAN (application web installable, gratuite pour le cœur) et peut être montré :
enregistrement d'une séance (saisie manuelle, import GPX / Garmin, 260 sports), gain d'XP et montée de niveau après une
séance (écran « moment »), niveaux et rangs, aventure (carte « L'archipel des Marées »), quêtes de la semaine (elles
donnent des souvenirs, pas d'XP), statistiques (« Ta semaine »), amis, « Classement entre amis » (entre amis seulement,
sur la régularité des 28 derniers jours et le progrès), défis entre amis (« Duel du week-end : 30 km à pied »,
« Novembre sans lâcher : 600 minutes » ; les défis ne donnent pas d'XP).

Ne montre pas, ne dis pas : un suivi GPS en direct dans l'app (désactivé), un classement mondial, des récompenses ou de
l'XP pour un défi, un prix, un abonnement, un chiffre d'utilisateurs, un témoignage, une note, un prix ou une
récompense, des badges App Store / Google Play (l'app n'est pas publiée sur les stores), le nom « TITAN Ascent » comme
logo (il n'existe pas : on utilise la marque TITAN officielle, `MARK_SVG` + « TITAN »). Les combats, boss, villes
cubiques, transformations sont de la **fiction** : ils symbolisent la progression et ne doivent jamais être présentés
comme une fonctionnalité de l'app. Les écrans de l'app ne s'affichent que sur un téléphone (ou en plein cadre comme
capture), jamais redessinés ni modifiés.

Captures réelles disponibles (`assets/screens/*.webp`, 1170 × 2532, compte de démonstration « Camille ») :
`qg` (QG, « Bonjour, Camille », Niveau 14 Gardien), `classement` (Classement entre amis déplié, 8 amis, Camille 3e),
`progres` (Ta semaine : 20 séances / 24 h / 20 jours), `aventure` (carte de l'archipel), `quetes` (Tes quêtes du
moment), `seance` (« Qu'as-tu fait ? », Manuel / GPX-Garmin, 260 sports), `defis` (Duel du week-end, Novembre sans
lâcher), `moment` (Séance enregistrée · Course à pied 8,4 km, 46 min, Nouveau rang 15 Champion, +260 XP, Niveau 15
atteint). Regarde-les (outil Read) avant de les utiliser. Le kit les affiche dans un téléphone 3D (`makePhone`) ; tu peux
aussi les poser en plein cadre dans le DOM (`<img src="/assets/screens/x.webp">`) avec un cadre de téléphone.

## Moteur (lis le code, il est court)

- `engine/core.mjs` — la scène : `createStage` donne `{ THREE, renderer, scene, camera, composer, bloom, ui, look, setShot }`.
  Un film est une **fonction pure du temps** : `update(t, isSample)` place tout (objets, caméra, DOM, étalonnage `look`)
  pour l'instant t. Le moteur l'appelle plusieurs fois par image pour le flou de mouvement : aucun état qui dépend de
  l'image précédente. `stage.setShot(scene, camera)` pour couper vers un autre décor (plusieurs scènes possibles).
  `look` (remis à zéro avant chaque update) : lift/gamma/gain (vec3), sat, contrast, ca, vig, grain, grainSize,
  letterbox (0–1 de hauteur), fade (1 = image, 0 = noir), flash, flashColor, blur. `stage.bloom.strength/radius/threshold`.
- `engine/kit.mjs` — maths et courbes (`kf`, `E`, `ss`, `spring`, `shake`, `noise1`), DOM (`el`, `setO`, `tr`,
  `toScreen`), `captions(ui, voices, lines, opts)` sous-titres mot à mot, `endCard(ui, …)` bloc de fin TITAN,
  `makePhone(names)` téléphone 3D aux vraies captures, `shockRing`, `burst` (particules analytiques).
- `engine/rig.mjs` — personnages articulés `makeCharacter(style, opts)` (styles `block`, `athlete`, `toon`, `armor`),
  `resetPose`, `setFace` (yeux, sourcils, bouche), `ik2`/`legIK`/`armIK`, `runPose`, `idlePose`, `makeBike`, `ridePose`.
  Ce sont des bases : enrichis-les dans ton `lib.mjs` (proportions, vêtements, cheveux, accessoires, poses clés) pour
  que tes personnages aient une vraie silhouette et du caractère.
- `engine/player.css` — styles partagés (`.cap` sous-titres, `.brand`, `.cta`, `.chip`, `.xpbar`). Tes styles propres :
  injecte une balise `<style>` depuis ton `film.mjs`.
- `engine/sound.mjs` — moteur sonore : `S.voice(key, at, {gain, pan, af, from, to})` place une prise ElevenLabs (avec
  filtre ffmpeg optionnel, ex. voix de boss `af: "asetrate=48000*0.82,aresample=48000,atempo=1.2195"`), et une
  bibliothèque d'effets entièrement synthétisés (impact, boom, whoosh, riser, suck, step/run, breath, heartbeat,
  rattle, wings, popper, scratch, crickets, flop, boing, notif, vibrate, alarm, lace, cloth, xp, counter, levelUp,
  shimmer, ui, zap, crack, shatter, disintegrate, growl, swish, freewheel, bike, weights, shutter, dramatic, tape) et
  d'ambiances (ambTown, ambRain, ambRoom, ambWind, ambArena, ambCrowd, ambBirdsDawn, ambGym), `S.silence(t0, t1)`,
  `S.mark(t, label)` (repères pour la musique), `S.add(bus, t0, len, fn)` pour fabriquer un son sur mesure.
  Les effets et ambiances passent automatiquement sous la voix (ducking).
- Voix : `_voices/manifest.json` (prises ElevenLabs avec horodatage de chaque mot) et `_voices/raw/*.mp3`. Les prises
  sont faites : **ne génère pas de nouvelle voix**, n'appelle pas ElevenLabs. Tu peux couper une prise (`from`/`to`)
  et répartir ses phrases dans le temps (les blancs entre phrases sont dans les horodatages).

## Musique

Interdiction d'utiliser de la musique générée par IA, et aucune musique sous licence n'est disponible ici. Le son livré
= voix + sound design + silences. Pense le montage sur une grille de tempo (BPM) choisie pour ton film : les coupes et
les temps forts tombent sur cette grille, pour qu'un morceau des bibliothèques commerciales des plateformes se pose
dessus. Écris `music_cue.md` : ambiance, BPM, structure, horodatages des temps forts, idées de recherche dans
TikTok Commercial Music Library / Meta Sound Collection / YouTube Audio Library (genres, pas de titre inventé).

## Fichiers à produire dans `films/<ID>/`

- `timeline.mjs` — les instants clés (placement des voix, coupes, impacts), importé à la fois par `film.mjs` et `sound.mjs`.
- `film.mjs` — `export default async function (stage) { …; return { duration, fps: 30, update(t), thumb() } }`.
  `thumb()` compose la miniature (image fixe 1080 × 1920 lisible en tout petit : un visage, une situation, 2–5 mots).
- `sound.mjs` — `export const duration = …; export default async function (S) { … }`.
- `music_cue.md`, `copy.md` (légende courte pour TikTok/Reels/Shorts, 5–8 hashtags pertinents, une accroche
  alternative pour un test A/B, et une ligne « objectif » du film).
- `NOTES.md` — tes choix de réalisation, ce que tu as vérifié, les limites.

## Commandes (depuis `marketing/TITAN_CAMPAIGN_01/`)

- `node engine/render.mjs --film <ID> --sheet 0.3,1,2,… [--name sheetA]` → `films/<ID>/out/sheet.jpg` : planche contact
  (le plus économique pour inspecter : regarde-la avec l'outil Read).
- `node engine/render.mjs --film <ID> --stills 2.5,7.1` → images pleine résolution (à regarder pour la lisibilité).
- `node engine/render.mjs --film <ID> --preview --workers 1` → `out/preview.mp4` (540 × 960, une image sur deux).
- `node engine/render.mjs --film <ID> --thumb` → `out/thumbnail.png`.
- `node engine/sound.mjs --film <ID>` → `out/audio/` (mix, stems, version plateforme).
- `node engine/finish.mjs --film <ID> --video out/preview.mp4` → assemble une version de contrôle dans `deliverables/<ID>/`.
- Pour vérifier le son : `ffmpeg -i films/<ID>/out/audio/mix.wav -lavfi showwavespic=s=1600x300 /tmp/x.png` et
  `ffmpeg -i … -af silencedetect=n=-45dB:d=0.3 -f null -`.

Le serveur de rendu ne sert que ce dossier et coupe tout autre hôte : rien ne part vers la production.
Machine : 4 processeurs, pas de GPU (SwiftShader), cinq films en parallèle. Sois économe : planches contact plutôt que
prévisualisations complètes, une prévisualisation complète à la fin. **Ne lance pas le rendu final haute définition**
(sans `--preview`/`--sheet`/`--stills`) : le directeur artistique le fera après validation. Pas de git (ni commit ni push).

## Contrôle qualité avant de rendre la main

Regarde réellement tes planches et images. Pose-toi les questions : continuerais-je à regarder après la première
seconde ? Les personnages ont-ils un vrai jeu ? Le décor est-il construit ? Les sous-titres sont-ils lisibles et dans la
zone sûre ? La voix tombe-t-elle sur l'image ? Est-ce une campagne ou une démo technique ? Le produit est-il présenté
fidèlement ? Corrige avant de rendre la main. Ton compte rendu final (court) liste : les fichiers, le découpage avec les
horodatages, ce que tu as vérifié, ce qui reste faible.
