# Film 05 — LA VIE N'A PAS DE BARRE D'XP · note pour la musique

Aucune musique n'est livrée : ni musique générée, ni titre sous licence. Les 9 premières secondes sont un récit, sans
grille. À partir de **9,0 s**, le montage suit une grille de **120 BPM** : 1 temps = 0,5 s, 1 mesure = 2 s. Un
morceau des bibliothèques commerciales des plateformes peut donc se poser dessus sans retouche, à condition de caler
son premier temps fort sur 9,0 s. Les repères exacts sont aussi dans `out/audio/cues.json`.

## Ambiance

C'est un manifeste de marque sportive, sobre et assuré. L'objectif : faire comprendre le produit, sans esprit de
bande-annonce épique.
- **0–9 s** : pas de musique, ou un seul motif. Le contraste entre le monde du jeu (petits sons d'interface dorés) et
  la ville (souffle, silence) fait le travail, et la musique ne doit pas l'écraser.
- **9–17 s** : pulsation électronique tendue (kick sourd, charley serré). Peu de mélodie, pour laisser la voix devant.
- **17–20 s** : montée.
- **20 s** : drop sur la signature.

## Structure

| Instant | Temps de grille | Image | Musique |
|---|---|---|---|
| 0,0 s | — | Monde du jeu : le héros court vers l'autel | rien, ou une note tenue très légère |
| 2,26 s | — | Niveau 12 → 13, brassard qui apparaît | (son de jeu « level up » déjà dans le design sonore) |
| 3,0 s | — | **Raccord** jeu → vraie vie (même geste, même cadre) | coupure nette de tout élément « jeu » |
| 4,4–5,85 s | — | « Dans la vraie vie ? » puis silence | **silence total**, seulement la respiration |
| 5,95 s | — | L'écran du téléphone s'allume | une nappe très basse peut entrer |
| 7,5–8,6 s | — | La barre d'XP se dessine dans la rue | montée courte (bruit filtré) jusqu'à 9,0 |
| **9,0 s** | 1 | Montage : Séance (premier écran) | **entrée du rythme**, premier temps fort |
| 10,0 s | 3 | XP (+260 XP, Niveau 15) | temps fort |
| 11,5 s | 6 | Défis | coupe sur le temps |
| 12,5 s | 8 | Classement entre amis | coupe sur le temps |
| 13,5 s | 10 | Aventure (carte) | coupe sur le temps |
| 14,5 / 15,0 / 15,5 s | 12 / 13 / 14 | Quêtes / Progrès / Niveau (le montage accélère) | une coupe par temps |
| 16,0–17,0 s | 15–16 | Elle range le téléphone, repart en courant | break de deux temps (filtre passe-haut) |
| **17,0 s** | 17 | Cycliste, puis haltérophile (17,5), grimpeuse (18,0), tous (18,5) | **montée finale**, une coupe par mesure-demi |
| 19,5 s | 22 | Noir, apparition de la marque | coupure, aspiration |
| **20,0 s** | 23 | « CHANGE LES RÈGLES DU JEU. » | **drop** : un seul coup plein, puis queue |
| 20,4 s | — | Appel à l'action « Commence gratuitement — titan-app.fr » | queue du drop, pas de nouvel élément |
| 23,0 s | — | Fin | fin sur la queue de réverbération |

## Recherche dans les bibliothèques

- TikTok Commercial Music Library :
  - genres « Electronic », « Hip Hop / Trap instrumental » ;
  - humeurs « Inspiring », « Confident », « Epic » (filtrer les plus sobres) ;
  - tempo 118–122.
- Meta Sound Collection : « Sports », « Cinematic Electronic », « Minimal Techno », filtrer sur 120 BPM.
- YouTube Audio Library :
  - genre « Dance & Electronic » ou « Cinematic » ;
  - humeur « Inspirational » ou « Dramatic » ;
  - choisir un titre qui a une vraie montée et un drop.
- Critères :
  - une intro silencieuse ou très calme, qu'on peut couper ;
  - une montée de 2 à 3 secondes ;
  - un drop franc ;
  - pas de voix chantée, car le texte parlé est continu.

## Mixage

- La voix reste devant : couper les médiums de la musique (1–4 kHz) pendant les phrases.
- Ne rien mettre sous « Dans la vraie vie ? » ni dans le silence qui suit (4,4–5,85 s).
- Le mix livré (`out/audio/mix.wav`, −14 LUFS) contient déjà la voix, le design sonore et les ambiances. Si on ajoute
  un morceau, le placer environ 10 dB sous la voix et garder l'impact du drop à 20,0 s.
