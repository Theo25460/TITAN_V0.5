# 05. Design system cible : la charte TITAN, tenue partout

Le propriétaire garde la charte graphique de TITAN. Ce document ne la change pas : il dit comment l’appliquer de la même façon sur chaque écran, et ce qu’on enlève autour. La charte de départ est [DESIGN.md](../../DESIGN.md) ; ses valeurs vivent dans `css/ascension.css` et `mobile/src/theme/tokens.ts`. La feuille [maquettes/titan.css](maquettes/titan.css) contient les valeurs ci-dessous et sert de référence en cas de doute.

<img src="maquettes/planches/av-charte.webp" width="900" alt="Une couleur par espace, la même structure sur chaque écran">

## L’idée

- **Un fond nuit, une couleur par espace, une seule famille de caractères.** C’est l’identité actuelle. Elle est bonne ; elle est noyée.
- **La couleur dit où l’on est ou ce que l’on gagne.** Jamais une décoration.
- **La crête.** Une montagne par semaine d’entraînement, sa hauteur est le temps passé. La semaine en cours prend la couleur de l’espace. La première séance donne le premier sommet. Elle prolonge les chevrons du logo.
- **De grands chiffres fins et étroits**, comme sur un panneau de résultats.
- **Le calme autour.** Pas de cartes à bordure, pas de lueurs, pas de blocs colorés qui ne sont pas des actions.
- **Les tableaux des mondes** ouvrent l’Accueil et vivent dans l’Aventure. Jamais derrière une mesure sportive.

### Ce qu’on garde, ce qu’on enlève

| On garde, à l’identique | On enlève |
|---|---|
| Le fond nuit #090C10 et ses quatre tons | Les cadres et bordures autour de chaque bloc |
| Cyan, citron, azur, mousse, corail, craie, ambre et leurs encres | Plusieurs couleurs d’accent sur un même écran |
| Archivo en trois largeurs | 17 à 19 tailles de texte par écran, ramenées à huit |
| Le logo, ses chevrons, le mot TITAN | Les petites étiquettes au-dessus des titres |
| Les icônes de sport dessinées pour TITAN | Les icônes décoratives devant chaque phrase |
| Les tableaux des quatre mondes et les portraits | Les paysages derrière un formulaire, un résultat ou une statistique |
| Les écussons de grade, dans le Carnet et le Profil | Les écussons et pastilles de niveau dans la barre du haut |
| Le programme, la grille des sports par semaine | Ses cinq copies ; il reste dans les Statistiques |
| Le moment « Balise allumée » | Les anneaux, voiles et compteurs qui retardent le résultat |
| Les petits rayons 4, 8 et 12 px | Les 67 arrondis différents |

## Couleurs

### Fonds et textes

| Jeton | Valeur | Dans le code actuel | Usage |
|---|---|---|---|
| `fond` | #090C10 | `--bg` / `bg` | Fond des écrans |
| `fond-feuille` | #0D1116 | `--bg-1` / `bg1` | Fond d’une feuille ouverte |
| `creux` | #131920 | `--bg-2` / `bg2` | Ce qui se touche ou se remplit |
| `creux-2` | #232D39 | `--bg-4` / `bg4` | État pressé, piste d’une barre, segment actif |
| `encre` | #F1F3EF | `--tx` / `tx` | Texte principal |
| `encre-2` | #AEB7BD | `--tx-2` / `tx2` | Tout texte secondaire |
| `massif` | #5F6E7B | nouveau | Montagnes des semaines passées |
| `trait` | craie à 17 % | `--line-2` | Ligne entre deux rangées |
| `trait-ctl` | craie à 42 % | `--line-4` | Contour d’un champ ou d’une case |

Le gris plus faible (`--tx-3`) n’écrit plus de phrase : il vaut #96A4AD sur le Web et #838E97 dans les applications, et se lit mal dehors. `--tx-4` reste réservé aux marques et aux états inactifs.

### Une couleur par espace

| Espace | Couleur | Encre posée dessus | Contraste | Écrans |
|---|---|---|---|---|
| Accueil | cyan #3DD9E8 | #02181B | 10,7 | Accueil, Notifications, entrée et connexion |
| Séance | citron #D7F25A | #161C00 | 13,9 | Choix, saisie, direct, résultat |
| Progrès | azur #9CC3FF | #06142E | 10,2 | Séances, statistiques, records, détail, planning, objectifs |
| Aventure | mousse #7FE0B0 | #032012 | 10,8 | Carte, balises, carnet, quêtes |
| Communauté | corail #FF9B7A | #2A0B02 | 8,9 | Fil, défis, clubs, amis, coach |
| Profil | craie #E9EDE8 | #0E1216 | 15,9 | Profil, réglages, personnaliser, TITAN+, aide |

La couleur de l’espace veut dire « actif » ou « à faire », et rien d’autre : l’entrée active de la navigation, le bouton principal ou texte, l’onglet ou le filtre actif, la semaine et le jour en cours, l’avancement d’une mission ou d’un défi, le contour de focus. Elle ne colore ni un titre, ni un fond, ni une icône décorative.

### Trois couleurs qui veulent dire la même chose partout

- **Citron : j’enregistre.** Le « + » de la barre, « Nouvelle séance » et tout bouton qui note ou démarre une séance sont citron, quel que soit l’espace. C’est la seule couleur qui a le droit de s’inviter ailleurs.
- **Cyan : je progresse.** Barre de niveau, XP, objectif.
- **Ambre #F4BB54 (encre #1D1302, contraste 10,5) : un record** ou un moment rare, comme une balise qui s’allume.

### Familles de sport et états

| Jeton | Valeur | Usage |
|---|---|---|
| `endurance` | #3DD9E8 | Icône du sport, graphique, jour fait |
| `force` | #7C93FF | idem |
| `technique` | #B693FF | idem |
| `jeu` | #57D39B | idem |
| `mobilite` | #8EA2B3 | idem |
| `ok` | #57D39B | Confirmation |
| `attention` | #F0A24A | Envoi en attente, droit manquant |
| `erreur` | #F2665F | Erreur, suppression |

**Contrastes calculés** : encre sur fond 17,5 ; encre-2 sur fond 9,6, sur creux 8,7, sur creux-2 6,8 ; cyan sur fond 11,5 ; erreur 6,4 ; massif 3,7 (forme, pas texte).

**Règles**

- **Un seul bouton plein par écran.** Il est citron s’il mène à une séance, sinon de la couleur de l’espace. Le « + » et « Nouvelle séance » ne comptent pas : ils font partie de la navigation.
- Un grand aplat de couleur n’existe que pour deux choses : le dernier record (ambre) et un bouton. Un titre n’a jamais d’aplat.
- Force et technique sont proches : la couleur va toujours avec l’icône ou le nom du sport.
- Vert et rouge ne qualifient jamais une performance.
- Sur un tableau de monde, le texte repose sur un voile du fond nuit, au moins 42 % en haut et plein en bas : contraste mesuré d’au moins 6 pour l’heure, 10 pour le titre.

**Un seul thème, la nuit.** `color-scheme: dark`, un `theme-color` unique #090C10 dans les pages et dans `manifest.json` (il y en a trois aujourd’hui : #090C10, #05070A, #0F172A). Le natif garde `userInterfaceStyle: "dark"`. Un thème clair n’est pas prévu ; en plein soleil, la parade est la taille des chiffres et la suppression des gris faibles.

## Typographie

Archivo variable, une seule famille, dans les trois largeurs de la charte : texte 100 %, titres 84 %, chiffres 62 %.

| Style | Taille / ligne | Graisse, largeur | Usage |
|---|---|---|---|
| Titre d’écran | 28 / 31 | 800, 84 % | Un par écran |
| Titre d’ouverture | 44 / 45 | 800, 84 % | Bienvenue, balise allumée |
| Section | 20 / 24 | 750, 84 % | Titre de section, réponse d’un graphique |
| Ligne | 16 / 22 | 650, 100 % | Nom d’une rangée, libellé de bouton (700) |
| Texte | 16 / 23 | 400, 100 % | Phrase |
| Secondaire | 14 / 20 | 400, 100 % | Détail sous une ligne |
| Légende | 12 / 16 | 500, 100 % | Axe, onglet, jour |
| Chiffre de rangée | 28 / 28 | 700, 62 % | Distance d’une séance, record |
| Chiffre | 44 / 44 | 300, 62 % | Mesure secondaire |
| Grand chiffre | 72 / 72 | 300, 62 % | Accueil, résultat, dernier record |
| Très grand chiffre | 104 / 104 | 300, 62 % | Séance en direct, objectif |

Huit tailles en tout (12, 14, 16, 20, 28, 44, 72, 104), sept au plus sur un même écran. Deux exceptions : les libellés d’onglets iOS, à 11 pt comme le système, et le titre du site public, à 84 px. Pas de majuscules forcées, pas de mot isolé en couleur dans un titre. L’unité accompagne le chiffre à la moitié de sa taille, 20 px à côté d’un 72. Chiffres tabulaires partout.

Le texte suit le réglage du téléphone jusqu’à la plus grande taille. Les très grands chiffres grandissent au plus de 30 %. Les rangées passent sur deux lignes au lieu de couper.

## Espace, formes, relief

- Marge d’écran 20 px (24 px à partir de 700 px). Grille de 4.
- 32 px entre deux sections, 12 px entre un titre et son contenu, rangées de 68 px (56 px dans un tableau).
- Rayons : 4 (segment, cellule), 8 (bouton, champ, jour, icône de sport), 12 (bloc, haut de feuille). Seuls les portraits, les balises et les compteurs sont ronds.
- Aucune ombre. Une feuille se détache par le voile et une ligne en haut. L’onglet actif est souligné de la couleur de l’espace.
- **Aucune carte dans une carte.** Une section est un titre et des rangées, posés sur le fond. Un bloc teinté signifie « ceci se touche » ou « ceci est la priorité ». Un écran n’a pas plus de deux blocs teintés.

## Composants

| Composant | Règle | Web | Natif |
|---|---|---|---|
| **Bouton principal** | 52 px, un par écran, citron pour une séance, sinon couleur de l’espace, verbe et objet (« Enregistrer la séance ») | `.bt.j` | `Button kind="primary"` |
| **Bouton second** | 52 px, creux, à côté ou sous le principal | `.bt.c` | `kind="secondary"` |
| **Bouton texte** | 44 px, couleur de l’espace | `.bt.t` | `kind="text"` |
| **Bouton icône** | 44 px (48 dp Android), nom accessible obligatoire | `.ib` | `IconButton` |
| **Rangée** | Icône ou portrait, nom, détail, valeur ou chevron. Toute la rangée est tactile | `.lig` | `ListRow` |
| **Segments** | Deux ou trois vues d’un même sujet, jamais plus | `.seg` | `Segmented` |
| **Étiquette de filtre** | 40 px dessinés, zone de toucher de 44 px (48 dp Android), pleine quand elle est active, ouvre une feuille de choix | `.puce` | `Chip` |
| **Champ mesure** | Grand chiffre souligné, unité à droite, clavier numérique | `.champ` | `Field variant="measure"` |
| **Curseur de ressenti** | 1 à 10, valeur nommée : 1-2 très facile, 3-4 facile, 5-6 soutenu, 7-8 dur, 9-10 maximal | `.curseur` | `RpeSelector` refait |
| **Ligne de série** | Dernière fois, charge, répétitions, coche 44 px | `.serie` | `ExerciseEditor` refait |
| **Feuille** | Coins 12, poignée, titre à gauche, croix à droite ; hauteur du contenu, 92 % au plus | `<dialog>` | `Sheet` |
| **Semaine** | Sept carrés de 40 px, zone de toucher de 44 px (48 dp Android) : fait plein dans la couleur de la famille, prévu en pointillé, aujourd’hui cerclé de la couleur de l’espace | `.jours` | `WeekStrip` |
| **Crête** | Voir plus bas | `crete()` | `Ridge` (react-native-svg) |
| **Barre d’avancement** | 8 px. Cyan pour le niveau et l’objectif ; couleur de l’espace pour une mission ou un défi ; gris pour les autres personnes | `.bar` | `Progress` |
| **Message court** | Une phrase, une action, 5 s, au-dessus de la barre | `.toast` | `Toast` |
| **Bandeau d’état** | Hors ligne ou erreur d’envoi, une ligne sous l’en-tête | `.bandeau` | `OfflineBanner` |
| **État vide** | Une image du futur (courbe grisée, sommet à venir), une phrase, un bouton | | `States` |
| **Squelette** | Formes du contenu, sans texte ; rien avant 300 ms | | `States` |

À retirer : volets `<details>` dans l’application, cartes à bordure, étiquettes au-dessus des titres, bannières « À savoir », badges répétés, champs `select` natifs pour choisir un sport ou une période.

### Feuilles et retour

- Web : `<dialog>` ouvert par `showModal()`. Dans Chrome sur Android, le geste retour ferme alors la boîte. Les autres navigateurs ne le font pas tous : une croix reste toujours visible et Échap ferme.
- Un écran complet (détail, saisie, réglages) ajoute une entrée d’historique ; le retour la dépile et rend la position de défilement.
- Une saisie commencée n’est jamais perdue : elle est gardée en brouillon, sans boîte de confirmation.
- Natif : feuilles de la pile native, demi-hauteur puis pleine hauteur, fermeture par glissement.

## Graphiques

Quatre formes, pas une de plus :

| Question | Forme |
|---|---|
| Est-ce que je m’entraîne régulièrement ? | **Crête** : une montagne par semaine, hauteur = minutes, 12, 26 ou 52 semaines |
| Combien ? | **Barres** par semaine ou par mois, depuis zéro, repère pointillé de la moyenne |
| Est-ce que je vais plus vite, plus lourd ? | **Ligne** avec points, échelle affichée, dernier point étiqueté |
| Quels sports, quelles semaines ? | **Programme** : une ligne par sport, une colonne par semaine, quatre forces de couleur. Une seule fois, dans les Statistiques |

Chaque graphique a : une **phrase de réponse** en titre (« Tu cours plus : 18 km par semaine, contre 13 cet été »), la courbe, trois repères d’axe au plus, la valeur au toucher ou au survol, un tableau de valeurs accessible, un seul axe vertical. Hauteur 160 px sur téléphone, 220 px sur ordinateur. Couleur de la famille de sport, à 50 % pour les périodes passées et pleine pour la période en cours ; craie quand tous les sports sont mêlés.

**Construction de la crête.** Une semaine = un triangle dont la base couvre 1,75 fois l’intervalle entre deux semaines : les montagnes se chevauchent. Un contour de 2 px couleur du fond les sépare. Hauteur = minutes ÷ (maximum affiché × 1,04). Une semaine de repos laisse un creux. La semaine en cours est dessinée en dernier, au premier plan. Elle prend la couleur de l’espace, les autres sont en `massif`. Aucun dégradé. Implémentation de référence : fonction `crete` de [maquettes/ecrans.js](maquettes/ecrans.js).

## Icônes

Icônes de sport existantes, trait de 1,65 à 24 px, couleur de la famille : seules dans une liste, dans un carré creux de 44 px quand on choisit un sport. Une icône d’interface seulement si elle remplace un mot connu : plus, retour, fermer, partager, cloche, roue, calendrier, carte. Pas d’icône décorative devant un titre ou une phrase.

## Mouvement

- Réponse à un geste : 120 à 200 ms, sortie rapide.
- Changement d’écran : transition native. Sur le Web, fondu de 120 ms au plus.
- **Un seul moment mis en scène : la balise qui s’allume.** 1,2 s, une fois, interrompu d’un toucher, vibration légère sur mobile.
- La crête pousse une fois à la première ouverture du jour (400 ms).
- « Réduire les animations » du téléphone : tout devient un fondu ou rien.

## Écriture

1. Dire ce qui s’est passé, puis ce qu’on peut faire.
2. Une phrase, douze mots. Deux phrases au plus par bloc.
3. Tutoiement, verbes simples, pas d’exclamation en série.
4. Aucune règle de calcul dans un écran : elle est dans l’Aide.
5. Pas de jugement sur une séance plus lente. On montre le chiffre.
6. Une séance manquée ne produit aucun message.
7. On ne dit pas ce que TITAN ne fait pas.
8. Rien sur le serveur, la synchronisation ou la version quand tout va bien.
9. Deux informations au plus par ligne secondaire.

| Aujourd’hui | Demain |
|---|---|
| Encore 3 jours actifs pour tenir ta semaine | 2 jours sur 4 |
| Résultat : 0/5 faite, 1 non faite, 1 à trancher. Écarts : 1. | 2 séances faites sur 4 prévues |
| Historique trop court pour un constat | Encore une course pour tracer ta première courbe |
| Comparaison élargie : un critère n’a pas pu être vérifié | *(rien)* |
| +886 XP officiels | +886 XP |
| Le pourcentage suit l’objectif le moins avancé | Encore 1 jour de sport pour la balise 4 |
| Tout est réuni : la balise de ce chapitre est prête à être allumée | *(elle s’allume à la fin de la séance)* |
| Enregistre une séance. Une séance courte compte autant qu’une longue. | Commence par ta séance d’aujourd’hui |
| Exporter les 1 séances (CSV) | Exporter mes séances |

## Accessibilité

- WCAG 2.2 AA. Cibles : 44 px sur Web et iOS, 48 dp sur Android, sans exception pour les tableaux de saisie.
- Focus visible de 3 px, couleur de l’espace, décalé de 2 px.
- Rien n’est dit par la seule couleur.
- Titres hiérarchisés, un seul titre d’écran. Chaque graphique a un nom et un tableau.
- Glisser, tirer, appuyer longuement : toujours une solution par simple toucher.
- Agrandissement du texte à 200 % sur le Web, AX5 sur iOS, 200 % sur Android, en trois langues.
- Contrôles automatiques axe : zéro violation, plus une lecture VoiceOver et TalkBack des cinq écrans racines, de la saisie et du résultat.

## Adaptation par plateforme

| | Commun | Android | iOS | Web |
|---|---|---|---|---|
| Barre d’onglets | Entrées, icônes, ordre | Fond creux, pastille active, 12 sp | Translucide, 11 pt, bordure fine | Comme iOS, sans effet de verre |
| En-tête | Titre, cloche, portrait | Titre qui réduit au défilement | Grand titre natif | Titre fixe |
| Feuille | Contenu, ordre | Feuille modale Material | Demi puis pleine hauteur | `<dialog>`, fenêtre dès 700 px |
| Retour | Même destination | Geste prédictif | Glissé du bord gauche | Historique du navigateur |
| Choix de date | Même libellé | Sélecteur Material | Molette ou calendrier iOS | Champ date natif |
| Vibration | Coche, balise | `EFFECT_CLICK` | Impact léger, succès | Aucune |
| Partage | Même image | Feuille Android | Feuille iOS | Web Share, sinon téléchargement |
| Police système | Archivo | sp | Dynamic Type | rem |

## Jetons partagés

Les valeurs de la charte ne changent pas, mais elles sont écrites à deux endroits qui ont divergé. Une seule source : `design/jetons.json` (à créer), dont un script produit `css/titan/jetons.css` et `mobile/src/theme/tokens.ts`. Un test vérifie que les deux fichiers générés sont à jour et qu’aucune couleur, taille ou rayon n’est écrit en dur ailleurs.
