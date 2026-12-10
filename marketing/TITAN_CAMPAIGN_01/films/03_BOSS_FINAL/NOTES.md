# Film 03 — LE BOSS FINAL · notes de réalisation

21 s, 30 i/s, 1080×1920. Fiction de bande-annonce de jeu vidéo : le combat est une métaphore, jamais présenté comme
une fonction de l'application. La seule vérité produit montrée est la capture réelle `moment` dans un téléphone.

## Découpage (temps = grille 90 BPM, voir `timeline.mjs`)

| t (s) | plan |
|---|---|
| 0,00 – 1,67 | Large, travelling bas qui monte : le héros minuscule dans son cercle de lumière, la créature (≈ 20× sa taille) devant la porte lumineuse, brume, piliers, chaînes. Titre « BOSS FINAL — LA PROCRASTINATION ». Letterbox. |
| 1,67 – 3,33 | Plongée par-dessus l'épaule de la créature (accoudoir de pierre éclairé en ambre au premier plan, cloche en haut à gauche) sur le héros, petit et net dans son cercle de lumière. « Encore… demain ? » (voix de créature + grondements). |
| 3,33 – 4,67 | Gros plan chaussure : lacets croisés, deux poings serrent d'un coup sec (4,00). Narrateur « Il avait perdu ce combat… des centaines de fois. » |
| 4,67 – 6,00 | Le héros se relève, ¾ dos, la face-réveil au-dessus. Cadre de personnage (TOI · NIV 14, endurance, XP). |
| 6,00 – 7,33 | La créature se dresse et rugit ; sa barre de vie remplit l'écran (« Combats perdus contre elle · 347 ») puis se range en haut. |
| 7,33 – 8,33 | Ras du sol : départ de course, l'onde cyan part du pied et balaie l'arène. |
| 8,33 – 9,33 | Large haut : l'onde frappe (100 → 74 %), « +60 XP ». |
| 9,33 – 10,67 | Dos du héros : soulevé de terre, épaulé, barre verrouillée au-dessus de la tête (10,33). |
| 10,67 – 11,33 | La barre frappe le sol : impact, poussière, (74 → 46 %), « +90 XP ». |
| 11,33 – 12,67 | Vélo procédural sur une rampe de pierre vers la créature ; chaque coup de pédale ouvre des fissures lumineuses (46 → 34 → 21 → 9 %). |
| 12,67 – 13,33 | Gros plan des fissures sur l'armure, « +110 XP ». |
| 13,33 – 14,00 | Insert montre : « COURSE 46:02 · 8,4 km » → coche « TERMINÉ » (13,67, 0 %). Silence 13,83 – 14,27. |
| 14,00 – 16,50 | La créature se désintègre par le haut (bord chaud, cendres, fragments), la lumière de la porte perce, rayons. « BOSS FINAL · Vaincue », NIV 15. Narrateur « Cette fois… il n'a pas attendu demain. » |
| 16,50 – 17,67 | La lumière devient le téléphone : capture réelle `moment` (séance enregistrée, +260 XP, niveau atteint). |
| 17,67 – 21,00 | Bloc marque `endCard` : l'arène descend vers le noir de la charte (#090C10), la silhouette du héros sous un dernier rayon ; « Enregistre. Progresse. Évolue. », « Gratuit · titan-app.fr ». Narrateur « Le prochain niveau… c'est toi. » |

Les gains d'XP de la fiction (60 + 90 + 110) totalisent les +260 XP de la vraie capture.

## Choix

- **La créature « La Procrastination »** : un colosse de canapé pétrifié (dossier = torse, accoudoirs roulés =
  épaules, bras en coussins empilés, poings au sol), un cœur-horloge dans la poitrine, horloges fondues et réveils
  incrustés, tête = réveil géant (deux cloches en cornes, aiguilles en sourcils, yeux ambre), mâchoire articulée,
  menottes et chaînes. Elle respire, se penche, se dresse, encaisse (ressorts de recul), s'agenouille, puis se
  dissout.
- Matière : pierre sombre procédurale (shader injecté dans MeshStandardMaterial : bruit, pores, relief, fissures à
  rayon croissant, liseré d'impact, dissolution par le haut avec bord incandescent).
- Lumière : contre-jour de la porte — une source texturée (shader : dégradé chaud vers un cœur presque blanc plafonné à ~85 %, brume animée, stries, bords doux, halo devant la pierre, poussières en silhouette, rayons doux en éventail), jamais un aplat blanc —, cônes additifs, projecteur sur le héros, flashes aux impacts, rayons chauds à la
  fin. Étalonnage ombres froides / hautes lumières chaudes, ambre pour la créature, cyan pour le héros.
- Son sans musique : grondements, impacts, onde, pas, poids, vélo, XP, désintégration, vrai silence (−47,7 dB RMS
  contre −14 autour). Voix de créature = `v3_boss` traitée par `BOSS_AF` (asetrate ×0,75, atempo 1,15, compresseur,
  saturation, égaliseur, échos) + grondements synthétiques.

## Vérifications

- Retours du directeur artistique (planche `out/da.jpg`) traités, nouvelle planche aux mêmes instants : `out/da2.jpg`. Portail sans aplat saturé (part de pixels ≥ 240 hors texte < 0,3 %), sous-titres 30 px gras condensés avec contour sombre, plongée lisible, pic de lumière de la désintégration plafonné et retombant en ~0,7 s, bloc marque sur fond quasi noir.

- Planches `out/sheetA.jpg`, `out/sheetB.jpg` (36 images chacune) et images fixes `out/stills/` lues une à une ;
  corrections faites : surexposition, cadrages bloqués, orientation du héros, fantômes de flou aux coupes, titre hors
  zone sûre, lisibilité du bloc marque.
- Texte dans la zone sûre (x 24–444, y 120–760 sur 540×960) ; sous-titres synchronisés mot à mot sur
  `_voices/manifest.json`.
- Son : mix −14 LUFS, crête vraie −0,34 dBTP ; version plateforme −16 LUFS ; voix de créature −29,5 dB RMS contre
  −26,2 pour le narrateur.
- Aucune requête hors du serveur local (le moteur bloque tout autre hôte).

## Non fait (volontairement)

- Rendu final haute définition : non lancé, selon la consigne.
- `engine/finish.mjs` non lancé : il écrit dans `deliverables/`, hors de mon dossier.
- Aucune fonction du moteur copiée ; `lib.mjs` ne contient que les éléments propres au film.

## Limites

- Le héros reste un mannequin simple (pas de visage détaillé).
- De face, les deux cloches du réveil peuvent se lire comme des « oreilles ».
- Le plan de course au ras du sol est le plus faible : héros presque en silhouette, teinte verdâtre.
- La désintégration est un peu trop lumineuse ; le passage sur le téléphone est court (≈ 1,2 s).
