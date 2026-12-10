# Rapport de production — Campagne TITAN 01 « Change les règles du jeu »

Date : 10 décembre 2026. Cinq films verticaux 1080 × 1920, 30 i/s, H.264, AAC 48 kHz, son normalisé à −14 LUFS.

## Livrables (`deliverables/<film>/`)

| Film | Durée | Objectif | Fichier |
|---|---|---|---|
| 01 Dans ma ville | 22,0 s | portée organique, viralité | `TITAN_01_DANS_MA_VILLE.mp4` |
| 02 Les efforts invisibles | 22,0 s | émotion, attachement | `TITAN_02_EFFORTS_INVISIBLES.mp4` |
| 03 Le boss final | 21,0 s | curiosité, différenciation | `TITAN_03_BOSS_FINAL.mp4` |
| 04 L'erreur fatale | 20,0 s | partages entre amis | `TITAN_04_ERREUR_FATALE.mp4` |
| 05 La vie n'a pas de barre d'XP | 23,0 s | compréhension, conversion | `TITAN_05_LA_VIE_SANS_BARRE_XP.mp4` |

Dans chaque dossier :
- la vidéo finale, publiable telle quelle (voix, sound design, silences, sans musique) ;
- `…_SANS_MUSIQUE_PLATEFORME.mp4` : même image, mix à −16 LUFS avec ambiances baissées, pour poser un morceau des
  bibliothèques commerciales des plateformes ;
- `audio/` : pistes séparées `voix.wav`, `sfx.wav`, `ambiance.wav`, `mix.wav`, `mix_plateforme.wav`, `reperes.json` ;
- `miniature.png` (1080 × 1920), `legende.md` (légende, hashtags, accroche A/B), `musique_a_ajouter.md` (tempo,
  temps forts, genres à chercher), `controle.json` (durée, format, débit, volume, images noires ou figées).

Les MP4 et WAV ne sont pas versionnés dans le dépôt (trop lourds) : ils sont refabriqués à l'identique par
`engine/render.mjs`, `engine/sound.mjs` et `engine/finish.mjs` (voir `README.md`).

## Fabrication

- Image : Three.js 0.170 dans Chromium sans écran (rendu logiciel SwiftShader, pas de carte graphique), image par
  image, deux sous-images de flou de mouvement par image, puis ffmpeg (libx264, 20 Mb/s au plus).
- Chaque film est une fonction du temps : décors, personnages articulés, caméras et interface sont générés par le code
  (`films/<film>/film.mjs`, `lib.mjs`), sur un moteur commun (`engine/`).
- Sous-titres : synchronisés mot à mot sur l'horodatage fourni par ElevenLabs, dans la zone sûre des plateformes
  (texte entre x 24 et 444 px et y 120 et 760 px sur 540 × 960).
- Son : voix ElevenLabs placées et traitées par ffmpeg ; tous les bruitages et ambiances (pas, souffle, pluie, ville,
  arène, impacts, XP, notifications…) sont synthétisés échantillon par échantillon dans `engine/sound.mjs`. Aucun
  échantillon externe.

## Contrôle qualité réalisé

- Chaque film a été relu sur planche contact (24 à 40 images) par le directeur artistique, puis corrigé : lumières
  brûlées, sous-titres trop petits ou posés sur les écrans de l'app, ciel virant au violet, gros plans exposant les
  personnages, cadrages hors zone sûre.
- Après rendu final : contrôle automatique (`controle.json`) et relecture d'images tirées des MP4 finaux.

## Limites techniques

- **Personnages.** Ils sont procéduraux (géométrie générée, pas de modèles sculptés ni de capture de mouvement). La
  mise en scène les montre souvent en silhouette, en contre-jour ou en inserts. De près ou de face, certains gardent
  un aspect de mannequin articulé, surtout dans les films 02 et 05.
- **Rendu logiciel.** Sans carte graphique : ombres et profondeur de champ simplifiées, flou de mouvement à deux
  sous-images.
- **Pas de musique.** Le brief interdit la musique générée par IA. Aucune musique sous licence n'était accessible depuis
  l'environnement de production : les hôtes de musique libre sont bloqués et freepd.com est fermé. Les films sont donc
  montés sur une grille de tempo, et `musique_a_ajouter.md` indique pour chacun le tempo, les temps forts et les genres
  à chercher dans TikTok Commercial Music Library, Meta Sound Collection ou YouTube Audio Library. Ajouter la musique
  sur la plateforme, sur la version `…_SANS_MUSIQUE_PLATEFORME.mp4`.
- **Foule du film 01.** Elle est faite de cinq voix ElevenLabs superposées (et de copies transposées), moins dense
  qu'une vraie foule.
- **Ajustements de texte**, sans changer les concepts :
  - film 04 : « Il a encore fait une séance, ce malade ! » devient « Elle a ENCORE fait une séance, cette malade ! »
    (le rival est Léa) ;
  - film 05 : « te rapproche du prochain niveau » devient « te pousse plus loin », parce que les défis ne donnent pas
    d'XP ;
  - film 02 : la voix dit « quand t'es levé » ;
  - film 01 dure 22 s et le film 05 23 s, pour laisser respirer les voix (maximum demandé : 25 s).

## Vérité produit

- Les écrans de l'application sont des captures réelles, non retouchées, prises sur un compte de démonstration simulé
  (« Camille »). Le navigateur avait tout accès réseau coupé, sauf le serveur local : aucune requête vers la production.
- Fonctions montrées : enregistrement de séance (saisie manuelle, import GPX/Garmin, 260 sports), écran « moment »
  (+XP, niveau), QG, aventure, quêtes, statistiques, classement entre amis, défis entre amis.
- Fonctions non montrées parce qu'elles sont désactivées ou n'existent pas : le suivi GPS en direct, un classement
  mondial, de l'XP pour les défis, un prix ou un abonnement.
- Aucun badge App Store ni Google Play : l'application n'est publiée que sur le web (installable).
- Aucun témoignage, chiffre d'utilisateurs, note ni récompense.
- Les combats, la ville cubique, le boss et les transformations sont de la fiction ; aucune légende ne les présente
  comme une fonctionnalité.
- Le logo « TITAN Ascent » n'existe pas dans les ressources de marque : les films utilisent la marque officielle TITAN
  (deux chevrons, `image/titan-mark.svg`).

## Droits des ressources

| Ressource | Origine | Droits |
|---|---|---|
| Voix (14 prises) | ElevenLabs, voix de la bibliothèque (Adrian Laurent, Lucien, Julien, Céline, Thibault, Aurélie, Hugo, Corinne, Benoît, Pierre, Zak, Léa, Olivier) ; aucun clonage | **Compte ElevenLabs en offre gratuite : elle n'inclut pas de licence commerciale.** Avant toute diffusion publicitaire, passer le compte à une offre payante et regénérer les prises sous cette offre ; les textes et consignes de jeu sont dans `_voices/manifest.json`, et les films se recalent sur les nouveaux horodatages |
| Police Archivo | Omnibus-Type, déjà utilisée par TITAN | SIL Open Font License 1.1 (`assets/fonts/archivo-OFL.txt`) |
| Marque TITAN, captures de l'app | Dépôt TITAN | propriété de TITAN |
| Three.js | three 0.170.0 | licence MIT |
| Bruitages, ambiances, images 3D | générés par le code de ce dossier | propriété de TITAN, aucun tiers |
| Musique | aucune | à ajouter depuis les bibliothèques commerciales des plateformes |

## Environnement

Pour télécharger les prises de voix, l'hôte `elevenlabsusercontent.com` a été ajouté à l'environnement cloud de la
session. Aucune modification de TITAN Web, Android, iOS, Supabase ou Netlify. Aucun déploiement, aucun build
applicatif, aucune clé dans le dépôt.
