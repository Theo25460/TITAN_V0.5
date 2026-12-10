# TITAN — Campagne 01 « Change les règles du jeu »

Cinq films verticaux (1080 × 1920, 30 i/s, 20 à 23 s) pour TikTok, Instagram Reels et YouTube Shorts, entièrement
rendus par le code : Three.js dans Chromium sans écran, image par image, puis ffmpeg. Les voix françaises viennent
d'ElevenLabs. Les bruitages et ambiances sont synthétisés échantillon par échantillon. Aucune musique.

Ce dossier est indépendant de l'application : il lit les captures, la police et la marque, et ne modifie rien d'autre.

| Film | Objectif | Durée |
|---|---|---|
| 01 Dans ma ville | portée organique, viralité | ~21 s |
| 02 Les efforts invisibles | émotion, attachement à la marque | 22 s |
| 03 Le boss final | curiosité, différenciation | 21 s |
| 04 L'erreur fatale | partages, acquisition entre amis | 20 s |
| 05 La vie n'a pas de barre d'XP | compréhension du produit, conversion | 23 s |

## Arborescence

- `engine/` — moteur commun : `core.mjs` (scène, flou de mouvement, étalonnage), `kit.mjs` (courbes, sous-titres mot
  à mot, bloc de fin TITAN, téléphone 3D aux vraies captures, particules), `rig.mjs` (personnages articulés, IK, course,
  vélo), `sound.mjs` (voix et bruitages synthétisés, mixage, normalisation), `render.mjs`, `finish.mjs`,
  `capture-screens.mjs` (captures de l'app sur un compte simulé, réseau coupé).
- `films/<film>/` — un dossier par film : `timeline.mjs` (instants clés partagés par l'image et le son), `film.mjs`,
  `sound.mjs`, `music_cue.md` (musique à ajouter), `copy.md` (légende, hashtags, accroche A/B), `NOTES.md`.
- `_voices/` — prises ElevenLabs (`raw/*.mp3`) et `manifest.json` (voix, consigne, horodatage de chaque mot).
- `assets/` — police Archivo (OFL), marque TITAN officielle, captures réelles de l'app.
- `deliverables/<film>/` — vidéos finales, version sans musique pour les plateformes, pistes séparées, miniature,
  légende, contrôles.
- `RAPPORT_PRODUCTION.md` — limites techniques et droits des ressources.

## Refaire un film

```bash
npm install
```

```bash
node engine/render.mjs --film 03_BOSS_FINAL --sheet 0.5,3,6,9,12,15,18,20
```

```bash
node engine/sound.mjs --film 03_BOSS_FINAL
```

```bash
node engine/render.mjs --film 03_BOSS_FINAL --thumb
```

```bash
node engine/render.mjs --film 03_BOSS_FINAL
```

```bash
node engine/finish.mjs --film 03_BOSS_FINAL
```

Le rendu final (1080 × 1920, deux sous-images de flou de mouvement par image) prend de 15 à 30 minutes par film sur
4 processeurs sans carte graphique. Les MP4 et WAV de `deliverables/` ne sont pas versionnés : ces commandes les
refabriquent à l'identique.
