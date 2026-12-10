# Film 04 — L'ERREUR FATALE · notes de réalisation

20 s, 1080 × 1920, 30 i/s. Comédie POV sur deux colocataires (Zak, Léa) qui installent TITAN « juste pour se motiver »
et finissent dans une rivalité ridicule, mais sans danger : ils sont fatigués et contents, gourde à la main.

## Découpage (grille 128 BPM, temps entre parenthèses)

| Début | Plan | Contenu |
|---|---|---|
| 0,00 (0) | 1A large 3/4 | Salon le soir (lampe sur pied, plante, posters, fenêtre sur la ville, table basse, tapis). Zak se tourne vers Léa, lui tend son téléphone : « On installe TITAN ? Juste pour se motiver. » |
| 1,88 (4) | 1B plan à deux face | Léa hausse les épaules : « Ouais, tranquille. » Les deux tapotent « installer », relèvent la tête, sourire béat. |
| 3,28 (7) | Arrêt sur image | Image figée, désaturée, coup de zoom, scratch. Carton meme « LEUR PLUS GROSSE ERREUR. » |
| 4,22 (9) | Carton | « 3 JOURS PLUS TARD. » (bande-son : arrêt de bande + coup). |
| 4,92 (10,5) | POV téléphone | Capture réelle `classement` plein cadre, cadre de téléphone, pouce qui remonte de « 3. (toi) » vers le haut du classement. Salon flou derrière, de nuit. |
| 6,09 (13) | Coup de zoom | Visage de Zak éclairé par l'écran : zoom brutal, yeux qui se plissent, sourcil qui tressaute deux fois, grosse goutte de sueur (« dramatic » + battements de cœur). |
| 7,03 (15) | Course | Zak court vers la caméra, contre-plongée sur le trottoir de nuit, entrée en whip pan. |
| 7,97 (17) | Vélo | Léa à vélo, contre-plongée 3/4 avant, coup d'œil satisfait au téléphone sur le guidon. |
| 8,91 (19) | Course, téléphone | Gros plan de Zak qui court les yeux rivés sur son téléphone, sueur comique. |
| 9,84 (21) | Split-screen | Haut : Léa pédale, son téléphone sonne, sourire. Bas : Zak en salle, curl d'haltère, hurle sur son téléphone « Elle a ENCORE fait une séance, cette malade ! » |
| 11,72 (25) | Gros plan | Léa plisse les yeux devant son téléphone. |
| 12,19 (26) | Effondrement | Les deux tombent en arrière sur le canapé, bras en croix, gourde à la main ; le coussin saute et retombe sur la tête de Zak (flop, boing). Souffle de Zak. |
| 13,36 (28,5) | Plan à deux | Léa tape sur son téléphone, celui de Zak s'allume et vibre sur sa cuisse. |
| 13,83 (29,5) | POV messagerie | Messagerie générique : bulle de Léa « On fait une pause demain ? » (sa voix). |
| 15,28 (32,6) | Plan à deux serré | Zak, coussin sur la tête, sans la regarder : « Certainement pas. » Léa penchée vers lui, bouche ouverte puis yeux plissés. |
| 16,41 (35) | Vraie interface | « L'AMITIÉ, C'ÉTAIT AVANT LE CLASSEMENT. » + téléphone : `classement` puis balayage vers `defis` (Duel du week-end : 30 km à pied). |
| 17,81 (38) | Fin | Bloc `endCard` du kit : TITAN, « Envoie ça à ton rival. », « Classement et défis entre amis. », titan-app.fr. Dessous, le salon de nuit : chacun à un bout du canapé, éclairé par son téléphone, regards en coin. |

## Choix

- **Personnages** (`lib.mjs`, sur la base `toon` du moteur) : tête agrandie, yeux plus grands avec reflet, nez, oreilles,
  sourcils épais (Zak) ou fins (Léa), bouche à trois états (ligne de lèvres qui sourit ou boude, bouche ouverte, sourire
  avec dents), joues roses (Léa), gouttes de sueur et grosse goutte « anime ». Zak : sweat ambre à capuche, cordons,
  poche kangourou, jogging gris, cheveux en bataille. Léa : veste vert séance zippée, legging sombre, chignon haut avec
  chouchou cyan, frange. Poses : assis, avachi, chute, curl, course et vélo du moteur, téléphone tenu par IK.
- **Bouches** : animées mot à mot depuis les horodatages du manifeste (une impulsion par syllabe estimée, mots en
  majuscules plus ouverts, halètement sur la prise de souffle).
- **Voix** : « On installe TITAN ? » et « Juste pour se motiver. » sont deux morceaux de la prise de Zak (le blanc du
  milieu est raccourci) ; le souffle de la prise (6,88–7,56 s) sert d'essoufflement sur le canapé ; les autres phrases
  sont placées telles quelles. Niveaux rééquilibrés (la réplique criée est baissée, les répliques fatiguées remontées).
- **Lumière** : lampe sur pied (spot chaud avec ombres) et lueur de télé en contre ; la nuit, seuls les téléphones
  éclairent les visages (lumières ponctuelles collées aux téléphones). Rue : lampadaires, vitrines, lune froide.
  Salle : néons froids, liseré vert.
- **Split-screen** : deux rendus hors écran (rue et salle) affichés sur un plan orthographique (`film.mjs`), sans
  modifier le moteur.
- **Écrans de l'app** : vraies captures (`classement`, `defis`) dans un cadre de téléphone DOM, jamais modifiées.
  La capture `classement` est celle du compte de démonstration (« Camille R. (toi) », 3e sur 8) : on n'a pas écrit
  les prénoms Zak/Léa dessus. La messagerie est générique (aucune marque, aucune fonction TITAN).
- **Sous-titres** : `.cap` du kit, nom du personnage, ambre pour Zak, vert séance pour Léa ; masqués quand l'image
  porte déjà le texte (bulle de message) et pendant les cartons, poussés plus bas sur le gros plan de Léa.

## Vérifications faites

- Planches complètes (40 images toutes les 0,5 s) et images pleine résolution relues : cadrages, lisibilité, zone
  sûre (textes entre x 24–444, y 120–760), sous-titres en phase avec les voix.
- Son : `silencedetect` sans trou involontaire, forme d'onde relue, niveaux RMS des répliques comparés puis
  rééquilibrés ; mix −14 LUFS, version plateforme −16 LUFS.
- Vérité produit : pas de logo avant la fin, pas de GPS en direct, pas de classement mondial, pas d'XP pour les défis,
  pas de prix ni de badge de store. Aucun appel réseau (serveur de rendu local, hôtes externes coupés).

## Limites connues

- Les personnages restent des poupées stylisées (membres en tubes, mains en boules) : expressifs de face, plus raides
  de profil ; la course et le vélo viennent des cycles du moteur.
- Dans le plan 1A, le geste « je te montre mon téléphone » est petit à l'écran.
- Le flou des POV est le flou simple de l'étalonnage du moteur (pas de vraie profondeur de champ).
- Les pages du classement montrent des prénoms de démonstration, pas Zak et Léa (choix assumé pour ne pas modifier
  la capture).
