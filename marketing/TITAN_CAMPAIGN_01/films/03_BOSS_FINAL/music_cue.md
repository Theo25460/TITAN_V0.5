# Film 03 — LE BOSS FINAL · repère musical

Aucune musique n'est livrée (ni musique générée, ni morceau sous licence). Le son livré = voix + sound design + silences.
Ce document sert à poser un morceau des bibliothèques commerciales des plateformes **sous** `mix_plateforme.wav`.

## Ambiance

Bande-annonce de jeu vidéo AAA, « boss fight » : orchestre hybride (cordes graves en ostinato, cuivres, percussions
taiko / toms, impacts « braam »), sombre et lent au début, montée continue pendant les attaques, coupure nette avant
la désintégration, puis une résolution lumineuse et courte (pad majeur, cloches) sur le téléphone et le bloc marque.

## Tempo et grille

- **90 BPM**, 4/4. Un temps = 0,667 s, une mesure = 2,667 s. Le montage est calé dessus (fichier `timeline.mjs`,
  fonction `b(n)` = temps n en secondes).
- 0 – 7,33 s : 90 BPM « lourd » (un coup par mesure, ou blanches).
- 7,33 – 13,67 s : **montée** — même tempo en double temps ressenti (croches puis doubles croches à partir du vélo,
  11,33 s). Les trois coups de pédale tombent en contretemps (temps 17,75 / 18,5 / 19,25).
- 13,83 – 14,27 s : **silence total** (couper la piste aussi : un vide de 0,43 s, pas un fondu).
- 14,27 – 17,67 s : la piste revient en nappe, sans percussion (désintégration, lumière).
- 17,67 – 21 s : résolution, une note tenue jusqu'à la fin ; un dernier coup sourd à 19,75 s sur « c'est toi ».

## Temps forts (secondes · temps n° à 90 BPM)

| t (s) | temps | événement |
|---|---|---|
| 0,00 | 0 | ouverture, plan large de l'arène (impact grave) |
| 1,67 | 2,5 | coupe sur la plongée (« demain ? ») |
| 3,33 | 5 | coupe sec sur les chaussures |
| 4,00 | 6 | lacet serré d'un coup sec |
| 6,00 | 9 | la créature se dresse, sa barre de vie remplit l'écran |
| 6,67 | 10 | rugissement |
| 7,33 | 11 | attaque 1 — la course ; départ de la montée |
| 7,67 | 11,5 | l'onde cyan part du pied |
| 8,67 | 13 | impact 1 (100 → 74 %) |
| 9,33 | 14 | attaque 2 — épaulé-jeté |
| 10,67 | 16 | la barre frappe le sol (le plus gros impact) |
| 10,83 | 16,25 | impact 2 (74 → 46 %) |
| 11,33 | 17 | attaque 3 — montée à vélo, double temps |
| 11,83 / 12,33 / 12,83 | 17,75 / 18,5 / 19,25 | trois coups de pédale, trois fissures (46 → 34 → 21 → 9 %) |
| 13,67 | 20,5 | fin de séance (montre) : coup final, 0 % |
| 13,83 → 14,27 | 20,75 → 21,4 | **silence** |
| 14,27 | 21,4 | désintégration (retour de la nappe) |
| 16,50 | 24,75 | la lumière devient le téléphone (capture « moment ») |
| 17,67 | 26,5 | bloc marque |
| 19,75 | 29,6 | « c'est toi. » — dernier coup |

Les repères exacts sont aussi dans `out/audio/cues.json`.

## Pistes de recherche (genres, pas de titres)

- **TikTok Commercial Music Library** : « Epic », « Trailer », « Cinematic » + « Hybrid », « Battle », « Boss » ;
  filtrer 85–95 BPM ; préférer les morceaux avec un « stop » (break) avant le dernier tiers.
- **Meta Sound Collection** : genre « Cinematic », humeur « Dramatic / Intense », instruments « Percussion,
  Orchestra » ; durées courtes (< 30 s) avec montée.
- **YouTube Audio Library** : genre « Cinematic », humeur « Dark » puis « Inspirational » ; mots-clés « trailer »,
  « epic », « rise ».
- À éviter : dubstep, trap, chœurs saturés qui masqueraient la voix grave de la créature ; tout morceau avec voix.

Poser la piste sur `mix_plateforme.wav` (−16 LUFS, effets et ambiance déjà abaissés), le premier temps fort de la
piste sur 0,00 s ou 7,33 s, et couper la piste entre 13,83 et 14,27 s.
