# TITAN Ascent — EVERY REP COUNTS

Publicité verticale de 20 secondes (1080 × 1920, 30 i/s, H.264) générée entièrement par du code : Three.js pour la 3D,
HTML/CSS pour la typographie, synthèse audio en JavaScript, ffmpeg pour l'encodage. Elle détourne la tendance
« Huss Huss Huss » : trois accents d'effort, trois sports, une montée en puissance.

Ce dossier est indépendant du produit : il ne touche ni au site, ni à l'app Android/iOS, ni à Supabase, ni à Netlify.

## Livrables (`deliverables/`)

| Fichier | Contenu |
|---|---|
| `TITAN_EVERY_REP_COUNTS.mp4` | La vidéo avec son design sonore 100 % original (musique, « HUSS » synthétisés, bruitages). Aucun son de la tendance n'y figure. |
| `TITAN_EVERY_REP_COUNTS_PISTE_AUTORISEE.mp4` | La même image avec seulement les bruitages (sans musique ni « HUSS »), mixés plus bas (−19 LUFS), pour poser par-dessus le son de la tendance depuis la bibliothèque de TikTok ou d'Instagram, ou toute piste dont les droits sont acquis. |
| `TITAN_EVERY_REP_COUNTS_miniature.png` | Couverture 1080 × 1920. |
| `audio/*.flac` | Le mix complet, le lit de bruitages et les trois pistes séparées (musique, HUSS, bruitages). |
| `LEGENDE.txt` | Légende courte et hashtags. |
| `controle-technique.json` | Format, durée, loudness, contrôle des plans noirs ou figés, mesurés sur les fichiers livrés. |

## Le film

| Temps | Plan | Son |
|---|---|---|
| 0–3 s | Salle sombre, un tube s'allume, claquement de magnésie. « POV : tu viens de transformer ta vie en RPG. » Le personnage, encore simple, se place à la barre. | Déclic du néon, clap, montée |
| **3,0 s — HUSS 1** | Soulevé de terre : la barre décolle sur l'accent, onde de choc, +120 XP, la caméra tourne vite autour de lui. La barre se change en lumière et forge les brassards et l'épaulière. | Souffle « HUSS », impact, plaques d'acier |
| 5,2–6 s | Départ de sprint ; le sol de la salle se dissout depuis ses pieds et laisse une nuit topographique. | Swoosh, appuis |
| **6,0 s — HUSS 2** | Foulée d'impact sur la trace GPS lumineuse ; plastron et jambières, il grandit. Distance, allure, dénivelé flottent dans l'espace. | Souffle, impact, ping GPS |
| 8,4 s | Il saute ; un vélo de route procédural se construit sous lui, filaire puis plein. | Mécanique, montée |
| **9,0 s — HUSS 3** | Il atterrit sur la selle : LEVEL UP, explosion cyan et ambre, forme finale (épaulières, cimier, cape). | Souffle, accord, cloches de niveau |
| 12–16 s | À travers les particules : un téléphone avec les vrais écrans de TITAN (QG, Progrès, Aventure). Les XP des trois sports y entrent. « Ton sport. Ton aventure. » | Respiration, validations |
| 16,5 s | Le héros au sommet d'une pyramide de paliers qui s'allument un à un. | Impact |
| 17,25 s | Tout s'assombrit, logo TITAN, puis EVERY / REP / COUNTS. sur trois temps (écho des trois HUSS), « Commence ton ascension. », titan-app.fr | Trois frappes |
| 19,5–20 s | Impact final, le texte se retire, la marque se pose, la nuit revient : la fin rejoint la salle sombre du début (boucle). | Résonance coupée avant 20 s |

La transformation du personnage est une métaphore : une mention discrète le dit pendant la séquence du téléphone
(« Captures de l'application TITAN · transformations du personnage : illustration »).

## Direction artistique

- Couleurs : celles de `mobile/src/theme/tokens.ts` (fond `#090C10`, surfaces `#0D1116` / `#131920`, cyan progression
  `#3DD9E8` / `#8CEAF2`, ambre records `#F4BB54`, texte `#F1F3EF`, vert séance `#D7F25A`). Le cyan reste réservé à l'XP et à la
  progression, l'ambre au palier atteint, le vert aux étiquettes « Séance ».
- Typographie : Archivo (fichier du dépôt, licence OFL copiée dans `assets/fonts/`), condensée 900 pour les titres,
  extra-condensée pour les chiffres, comme l'app.
- Logo : le chevron double et le mot TITAN tels que les dessine l'app (`js/app/icons.js`, `titanMark`, classe `.asc-brand`).
  Le dépôt ne contient pas de déclinaison « TITAN Ascent » du logo ; la vidéo utilise donc le logo officiel TITAN.
- Écrans du téléphone : de vraies captures de l'app web du dépôt (`/aujourdhui`, `/stats`, `/adventure`), prises avec le
  compte simulé du banc visuel (`tools/visual/fixture-connected.mjs`). Toute requête hors de `127.0.0.1` est coupée :
  aucune donnée de production n'est lue, aucun appel Supabase n'est fait.

## Refaire ou modifier

Prérequis : Node 22, ffmpeg, Chromium de Playwright (déjà présent dans les sessions cloud).

```bash
npm install            # three.js
npm run screens        # (option) recapture les écrans réels de l'app
npm run audio          # bande-son → out/audio/
npm run stills -- 3.1,9.4,18.2   # images clés pleine définition → out/stills/
npm run preview        # aperçu rapide 540×960 → out/preview.mp4
npm run render         # rendu final 1080×1920, flou de mouvement → out/video-only.mp4 (≈ 30 min sur 4 cœurs, sans GPU)
npm run thumbnail      # miniature → out/thumbnail.png
npm run finish         # assemblage + contrôles → deliverables/
```

Chaque image est une fonction pure du temps (`renderAt(t)` dans `web/scene.mjs`) : on peut rendre n'importe quel instant
seul, dans n'importe quel ordre. `timeline.json` porte la grille du film.

### Caler une piste autorisée

Les trois accents sont dans `timeline.json` (`"huss": [3.0, 6.0, 9.0]`). Pour une piste dont les droits sont acquis :
mesurer ses trois accents (en secondes), les reporter dans `huss`, puis `npm run audio && npm run render && npm run finish`.
L'image et les bruitages se recalent ensemble. Pour un simple ajout dans TikTok, utiliser
`TITAN_EVERY_REP_COUNTS_PISTE_AUTORISEE.mp4` et aligner le son de la bibliothèque sur ces repères :

| Repère | Temps |
|---|---|
| HUSS 1 (la barre décolle) | 3,00 s |
| HUSS 2 (foulée sur la trace GPS) | 6,00 s |
| HUSS 3 (LEVEL UP) | 9,00 s |
| Révélation du téléphone | 12,00 s |
| Sommet | 16,50 s |
| Logo, puis EVERY / REP / COUNTS. | 17,25 s · 17,625 · 18,00 · 18,375 |
| Impact final | 19,50 s |

## Son

Tout est synthétisé échantillon par échantillon dans `src/audio.mjs` : aucun enregistrement, aucun échantillon, aucune voix
clonée. Le « HUSS » est un souffle d'effort original construit par formants (souffle, voyelle courte, sifflante). La musique
est à 80 BPM, si bien qu'une mesure dure 3 s et que les temps forts tombent sur les trois accents. Mastering ffmpeg
`loudnorm` en deux passes : −14 LUFS intégrés, crête vraie −1 dBTP (−19 LUFS pour le lit de bruitages).
