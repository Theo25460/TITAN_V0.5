# Film 01 — DANS MA VILLE · notes de réalisation

22,0 s, 1080 × 1920, 30 i/s. Grille de 100 BPM (un temps = 0,6 s) : les coupes tombent sur les temps ou demi-temps,
les six HUSS tombent sur les temps 10-11-12 et 28-29-30. Tous les instants sont dans `timeline.mjs`, importé par
`film.mjs` (image) et `sound.mjs` (son).

## Découpage

| Plan | Temps (s) | Contenu |
|---|---|---|
| dive | 0,00–3,00 | Ville-diorama vue du ciel, la caméra plonge dès l'image 0 et « atterrit » (petit choc à 2,3) derrière un coureur. « Dans ma ville… faire du sport donne de l'expérience. » La barre d'XP (NIV. 8 → 9) sort sur « l'expérience » (2,6). |
| pushup | 3,00–3,90 | Pompes dans le parc, face caméra ; barre pleine → NIV. 7 (3,6). « Et à chaque niveau… » |
| bike | 3,90–4,80 | Cycliste sur un vélo cubique, de trois quarts ; NIV. 12 (4,5). |
| finish | 4,80–5,40 | Un coureur casse le ruban « ARRIVÉE » (5,0) ; NIV. 4 (5,1). « …toute la ville fait… » |
| townWide | 5,40–6,00 | Toute la rue inspire, balcons pleins. |
| hussFacade / hussRoof / hussStreet | 6,00 / 6,60 / 7,20 | HUSS ! ×3 : façade (fenêtres qui tremblent), toits (pigeons qui s'envolent), rue (zoom brutal façon sitcom sur Bernard). Un HUSS = une coupe ; texte « HUSS ! » géant qui tremble. |
| kevinWide | 7,80–9,15 | Scratch, coupe sèche : salon, télé (foot), chips, pizza, plante fanée. « Sauf Kevin. » ; « NIV. 1 » sur « Kevin » (8,25). |
| kevinMed | 9,15–10,50 | « Kevin est niveau un… » |
| dumbbell | 10,50–11,40 | Insert : l'haltère poussiéreux sous une toile d'araignée, l'araignée descend. « …depuis six mois. » |
| kevinPush | 11,40–14,35 | Silence brutal (11,36–12,45, grillons seuls), Kevin tourne la tête vers l'objectif (11,6), zoom lent et gênant. Soupir, « Oh, ça va… » (12,86–14,22), petit geste de la main. |
| phone | 14,35–15,00 | Notification (14,3) ; vue sur le téléphone : écran réel `seance` « Qu'as-tu fait ? ». |
| react / shoes | 15,00–15,60 | Visage de Kevin (boing), baskets rouges enfilées d'un coup (15,42). |
| door | 15,60–16,20 | La porte vole (15,62), Kevin sort en courant. |
| line | 16,20–16,80 | Kevin passe l'ancienne ligne d'arrivée, à genoux, l'XP monte (16,38–16,75). |
| huss2Wide / huss2Granny / kevinHero | 16,80 / 17,40 / 18,00 | Toute la ville se tourne vers lui : HUSS ! ×3 (réutilise la foule), confettis (16,8 et 18,0), mamie au balcon en zoom brutal, Kevin bras levés : NIV. 2 (18,0). |
| app | 18,40–19,80 | Coup de fouet : la ville floutée, le téléphone monte avec l'écran réel `moment` (+XP). « Le pire ? » (18,55) « Cette application existe vraiment. » (19,35–20,91, en haut de l'écran). |
| end | 19,80–22,00 | Bloc marque `endCard` du kit : « Et toi, t'es niveau combien ? », « Tes séances deviennent de l'XP. », « Découvre TITAN — titan-app.fr ». |

## Choix de réalisation

- **Fausse vidéo de trend** : aucun logo, aucune couleur TITAN avant la fin, sauf l'interface « de jeu » (barres
  d'XP cyan, étiquettes de niveau ambre) qui fait partie du gag. Narrateur impassible, sous-titres « TikTok natif »
  (blanc gras contour noir, mot courant en jaune).
- **Ville-diorama** : un seul maillage fusionné à couleurs par sommet pour tout le décor fixe (immeubles variés,
  balcons, toits, arbres cubiques, lampadaires, voitures, parc, passages piétons) + vitres instanciées qui
  tremblent. Soleil rasant de fin d'après-midi, ombres longues, ciel en dégradé, faux tilt-shift (deux passes de flou
  séparables sur le haut et le bas de l'image, réglées plan par plan).
- **Habitants** : `block` du rig avec coiffures, moustaches, barbes, lunettes, tabliers, capuches, bedaines, couleurs
  variées et visages réglés plan par plan (`setFace`). La foule regarde la caméra du plan courant au premier HUSS
  (comme dans les vidéos de trend), puis se tourne vers Kevin au second.
- **Kevin** : sweat bordeaux, cheveux en bataille, barbe de trois jours, bedaine. Les figurants du début (coureur,
  pompes, coureuse) le rejoignent au second HUSS.
- **Produit** : seuls deux écrans réels apparaissent, toujours sur un téléphone : `seance` (« Qu'as-tu fait ? ») et
  `moment` (XP gagnée). La ville, les HUSS, les confettis sont présentés comme de la fiction.

## Son

- Voix : uniquement les prises existantes (`v1_n1`, `v1_n2` découpée en cinq morceaux, `v1_kevin`, `v1_huss_a…e`).
  Gains par morceau pour un niveau de narrateur égal (mesures : de −21 à −28 dB de moyenne selon les morceaux).
- Foule : chaque HUSS de chaque prise est découpé à son attaque et posé sur le temps (±0,03 s), cinq panoramiques,
  réverbération de rue, trois copies ralenties/accélérées (`asetrate`) pour l'épaisseur, souffles d'effort et coup
  sourd sur chaque temps.
- Bruitages : ambiance de ville, plongée (whoosh), pas, souffles des pompes, vélo et roue libre, ruban, montées de
  niveau, inspiration collective + montée, vitres (`rattle`), pigeons (`wings`), scratch, salon + match à la télé,
  chips, grillons seuls pendant le silence (`S.silence` sur les effets), notification + vibreur, chaussures (tissu,
  lacets, coup), porte, course, compteur d'XP, confettis (`popper` ×4), coup de fouet vers l'application, scintillement
  de fin.
- Mix : `mix.wav` −14 LUFS (crête vraie −0,4 dBTP), `mix_plateforme.wav` −16 LUFS, stems voix/effets/ambiance.
- Pas de musique (règle de la campagne) ; voir `music_cue.md`.

## Vérifications faites

- Planches `out/sheetA…E.jpg` (et planches intermédiaires) regardées image par image ; corrections apportées :
  personnage des pompes enterré dans un immeuble, chevauchement route/pelouse, étiquette XP mal placée sur un corps
  allongé, vélo masqué par un lampadaire, haltère invisible, plans du salon trop serrés, mamie vue de dos, figurants
  devant l'objectif au second HUSS, plan final de Kevin flou et masqué par un confetti, plan des pompes trop serré.
- Vignette `out/thumbnail.png` : Kevin face caméra, « NIV. 1 », « SAUF KEVIN. » lisible en petit.
- Son : niveau par fenêtre de 0,25 s (voix ≈ −18 à −20 dB, HUSS ≈ −10 dB, ambiance 5 à 8 dB sous le narrateur),
  spectrogramme (silence à 11,4–12,4 avec seulement les grillons), repères `cues.json`.
- Prévisualisation complète `out/preview.mp4` et version de contrôle avec son `out/preview_son.mp4` (montage
  ffmpeg dans ce dossier ; `engine/finish.mjs` n'a pas été lancé car il écrit dans `deliverables/`, hors de mon
  dossier).
- Aucune modification hors de `films/01_DANS_MA_VILLE/` ; rien d'ajouté au moteur : les outils propres au film
  (ville, habitants, poses de pompes/vélo/acclamation, pigeons, tilt-shift, étiquettes d'XP) sont dans `lib.mjs`.

## Limites connues

- Rendu logiciel (SwiftShader) : pas d'ombres douces, flou de mouvement réduit en prévisualisation.
- Plans du salon : Kevin est un peu sombre par endroits (contre-jour de la fenêtre) ; l'insert de l'haltère (10,5–11,4) reste peu lisible en petit.
- Au second HUSS, le plan large garde Kevin petit dans le cadre ; le plan final (18,0–18,4) est court.
- Les HUSS restent des voix de synthèse superposées : une vraie foule enregistrée serait plus crédible.
- Pas de musique : le film fonctionne en sound design seul mais gagnera beaucoup avec un beat de trend posé sur la grille.
