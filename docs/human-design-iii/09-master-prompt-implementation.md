# 09. Ordre de mission : reconstruire l’expérience de TITAN Ascent

> Ce document est autonome. Il se transmet tel quel à l’agent chargé de la reconstruction. Il contient toutes les décisions de l’audit HUMAN DESIGN III : ne refais pas l’audit, ne rouvre pas ces choix. Les autres fichiers de `docs/human-design-iii/` apportent les images et les preuves.

## 0. Ta mission

Tu es responsable de la reconstruction complète de l’interface de TITAN Ascent, une application de sport (journal multisport, statistiques, objectifs, aventure, communauté, coaching) sur **Web téléphone, Web ordinateur, Android et iOS**. Tu développes, tu testes, tu regardes chaque écran, et tu prépares la mise en ligne jusqu’au bout.

**Résultat attendu** : une application que l’on croirait conçue par une équipe produit. On note une séance en trois touchers. On sait en une phrase si l’on progresse. L’aventure se comprend sans mode d’emploi. Rien n’explique son propre fonctionnement.

**Tu réussis si** les treize conditions de la section 12 sont toutes vraies et prouvées.

### Ce que tu ne fais jamais

1. Modifier un calcul sportif, l’XP, les crédits, une règle de défi, un droit d’abonnement ou une règle de confidentialité. `js/core/*`, `js/app/data.js`, `js/training-store.js`, `js/state.js` et `mobile/src/core/*` gardent leur comportement. **Une seule chose y est permise : changer une phrase affichée**, avec la phrase attendue de son test. Jamais un nombre, un seuil, un tri ou une condition. `mobile/src/core/web/*` est une copie contrôlée : modifie `js/core/`, puis lance `mobile/scripts/sync-web-core.mjs`. Toute autre correction se fait à part, avec son test et l’accord du propriétaire.
2. Créer ou appliquer une migration Supabase, ouvrir un drapeau de production, fusionner dans `main`, publier sur Netlify ou sur une boutique **sans accord écrit du propriétaire pour cette action précise**.
3. Supprimer une donnée ou une fonction du serveur. Une fonction peut quitter l’écran ; elle reste dans la base.
4. Ouvrir une page locale dans un navigateur sans couper le réseau externe : la production est la seule base. Utilise `context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"))` et les réponses simulées de `tools/visual/fixture-connected.mjs`. Un essai réel se fait avec un compte de recette, en nombre borné, et se consigne.
5. Changer une adresse publique, un titre, une description, une canonique ou une donnée structurée sans passer par le bouclier SEO (`docs/seo/SEO_GUARD.md`).
6. Mettre un secret, un e-mail ou une donnée réelle dans le dépôt, une capture ou un rapport.
7. Changer la charte graphique : le fond nuit, les couleurs des espaces, Archivo, le logo, les tableaux des mondes. Une couleur, une police ou un thème nouveau demande l’accord du propriétaire.
8. Contourner un test. Un parcours automatique qui vise un ancien écran se **réécrit** ; il ne se désactive pas.

### Décisions déjà prises, et décisions à confirmer

Avant d’écrire la première ligne, vérifie que le propriétaire a répondu à D2. Sans réponse, demande-la une fois, avec la recommandation. D1 est réglée : **la charte graphique de TITAN reste**. Tu ne changes ni ses couleurs, ni sa police, ni son logo. Ne commence pas une refonte partielle. Pour D3 à D8, si la réponse manque quand le lot commence, construis ce que dit la dernière colonne et consigne-le.

| N° | Question | Recommandation | Avant | Sans réponse |
|---|---|---|---|---|
| D1 | Garder ou changer la charte graphique | **Réglée le 23/12/2026 : on garde la charte TITAN.** Elle est appliquée avec plus de rigueur ([05](05-design-system-cible.md)) | L0 | Sans objet |
| D2 | Adopter les cinq entrées Accueil, Progrès, Séance, Aventure, Communauté sur les trois plateformes | Oui | L1 | Le chantier attend |
| D3 | Faire démarrer l’aventure toute seule, avec la première séance ou la première visite de l’onglet | Oui | L5 | Pas de départ automatique : un bouton « Commencer » sur la carte, sans autre texte |
| D4 | Retirer de l’écran : intention du jour, énergie et créneau, « Toutes les fonctions », « TITAN sur le site », visite et guide ; rendre discrètes les factions et l’intention du LIVE | Oui, les données restent sur le serveur | L4 à L7 | Appliquer la recommandation : rien n’est effacé, tout peut revenir |
| D5 | Changer le titre visible de l’accueil public en « Tous tes sports. Un seul carnet. » | Oui, avec approbation dans le bouclier SEO | L9 | Garder le titre actuel, dans la nouvelle mise en page |
| D6 | TITAN+ sur iPhone : vendre par l’App Store ou ne pas afficher l’offre | Ne pas afficher tant que l’achat n’a pas été prouvé sur un appareil | L7 | Ne pas afficher l’offre sur iPhone |
| D7 | Que faire de la PR 172 (HUMAN DESIGN II) et des autres PR d’interface ouvertes (131, 147, 156, 157, 158, 160) | Ne pas les fusionner ; reprendre seulement ce qui sert (les glyphes de la 160 si la relecture les confirme). Les fermer relève du propriétaire | L0 | Ne toucher à aucune de ces PR |
| D8 | Place de la publicité dans l’application gratuite. Trois emplacements existent : bannière en bas du QG (Android), plein écran au toucher de « Terminer » après une séance (Android), vidéo récompensée dans l’Atelier (iPhone) | Déplacer la bannière en fin de Séances et de Statistiques ; retirer le plein écran après l’effort ; garder la vidéo récompensée dans Personnaliser. C’est un choix de revenus autant que de confort | L10 | Garder les emplacements et les règles d’aujourd’hui, dans le nouveau style |

## 1. D’où l’on part

L’audit a noté 107 écrans et relevé 238 problèmes (11 P0, 78 P1, 118 P2, 31 P3).

| | Note sur 100 |
|---|---|
| Web téléphone | 50 |
| Web ordinateur | 53 |
| Application native | 60 |
| Site public, téléphone et ordinateur | 50 et 53 |

**Le diagnostic.** Le moteur est riche et fiable. L’interface en fait la visite guidée. Chaque fonction livrée a reçu son bloc, son titre, son explication et son entrée de menu. Résultat :

- L’accueil Web fait 3,4 écrans, 303 mots, 50 commandes. Son premier bouton n’enregistre pas une séance.
- Neuf destinations importantes sont dans un menu « Plus ». L’application native range les mêmes choses ailleurs.
- La page Semaine fait 6,2 écrans et cache les courbes dans un volet, tout en bas.
- L’aventure demande de comprendre une douzaine de mots avant de jouer.
- La communauté tient sur une page de 101 commandes.
- Le LIVE demande une intention, une immersion et un parcours avant de lancer un chronomètre. La barre d’onglets reste active pendant l’effort.
- Le geste retour, depuis une séance ouverte dans le Journal, ramène à l’accueil et perd la position.
- La charte est bonne mais mal tenue : plusieurs couleurs d’accent par écran, des bordures, des aplats qui ne sont pas des boutons, 17 à 19 tailles de texte, des paysages derrière des mesures sportives.
- Les phrases parlent du système : « Tout est à jour », « Séance synchronisée », « Le pourcentage suit l’objectif le moins avancé ».

**Ce qui est déjà bon et que tu gardes** : la rapidité de la saisie de musculation, la recherche et le calendrier du Journal, la liste des 260 sports et ses icônes, le hors-ligne, l’absence d’erreurs d’accessibilité automatiques, les cartes illustrées des mondes, le moment « Balise allumée » de l’application native, le ton sans culpabilité des Rappels, la confidentialité par défaut.

## 2. Les règles de conception

1. **On range par intention, pas par fonction.** Faire, comprendre, prévoir, jouer, partager.
2. **Un écran, une question, un seul bouton plein.**
3. **On montre, on n’explique pas.** Si un écran a besoin d’un paragraphe, l’écran est à refaire.
4. **Le sport d’abord, le jeu ensuite.** Une ligne d’aventure ailleurs que dans l’Aventure.
5. **Repartir de la dernière fois.** Jamais de champ vide quand on connaît la valeur probable.
6. **Se comparer à soi.** Une phrase, un chiffre, une courbe.
7. **Aucune culpabilité.** Le repos compte. Une absence ne se commente pas.
8. **Un détail se paie d’un toucher, jamais d’un volet.** Pas de `<details>` dans l’application.
9. **Ce qui va bien ne se dit pas.** Synchronisation, version, règles : silence.
10. **Pas de carte dans une carte.** L’espace sépare, le fond teinté signale ce qui se touche.

### Plafonds mesurables

| Écran | Mots | Hauteur à 390 px | Commandes |
|---|---|---|---|
| Accueil | 120 | 1,5 écran | 22 |
| Nouvelle séance | 35 | 1 feuille | 20 |
| Saisie course | 35 | 1 écran | 14 |
| En direct | 30 | 1 écran | 4 |
| Résultat | 45 | 1 écran | 5 |
| Statistiques | 80 | 1,5 écran | 14 |
| Records | 80 | 1,3 écran | 18 |
| Planning | 90 | 1,2 écran | 14 |
| Aventure | 45 | 1 écran | 11 |
| Communauté, par vue | 90 | 1,2 écran | 16 |
| Profil | 55 | 1 écran | 11 |
| Réglages | 45 | 1 écran | 15 |
| TITAN+ | 80 | 1 écran | 5 |

Mesure avec `docs/human-design-iii/outils/relever.mjs`, profil `regular`, largeur 390 : contenu principal de la page, sans la barre d’onglets. C’est l’outil qui a produit les chiffres de l’audit ; il coupe déjà le réseau externe. Adapte sa liste de pages à la nouvelle architecture. Cette table fait foi si un autre chiffre traîne ailleurs. L’étiquette qu’on a ouverte soi-même (un filtre, un exercice de plus) ne compte pas.

## 3. Charte graphique et design system

### L’idée

- **Un fond nuit, une couleur par espace, une seule famille de caractères.** C’est l’identité actuelle. Elle est bonne ; elle est noyée.
- **La couleur dit où l’on est ou ce que l’on gagne.** Jamais une décoration.
- **La crête.** Une montagne par semaine d’entraînement, sa hauteur est le temps passé. La semaine en cours prend la couleur de l’espace. La première séance donne le premier sommet. Elle prolonge les chevrons du logo.
- **De grands chiffres fins et étroits**, comme sur un panneau de résultats.
- **Le calme autour.** Pas de cartes à bordure, pas de lueurs, pas de blocs colorés qui ne sont pas des actions.
- **Les tableaux des mondes** ouvrent l’Accueil et vivent dans l’Aventure. Jamais derrière une mesure sportive.

#### Ce qu’on garde, ce qu’on enlève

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

### Couleurs

#### Fonds et textes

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

#### Une couleur par espace

| Espace | Couleur | Encre posée dessus | Contraste | Écrans |
|---|---|---|---|---|
| Accueil | cyan #3DD9E8 | #02181B | 10,7 | Accueil, Notifications, entrée et connexion |
| Séance | citron #D7F25A | #161C00 | 13,9 | Choix, saisie, direct, résultat |
| Progrès | azur #9CC3FF | #06142E | 10,2 | Séances, statistiques, records, détail, planning, objectifs |
| Aventure | mousse #7FE0B0 | #032012 | 10,8 | Carte, balises, carnet, quêtes |
| Communauté | corail #FF9B7A | #2A0B02 | 8,9 | Fil, défis, clubs, amis, coach |
| Profil | craie #E9EDE8 | #0E1216 | 15,9 | Profil, réglages, personnaliser, TITAN+, aide |

La couleur de l’espace veut dire « actif » ou « à faire », et rien d’autre : l’entrée active de la navigation, le bouton principal ou texte, l’onglet ou le filtre actif, la semaine et le jour en cours, l’avancement d’une mission ou d’un défi, le contour de focus. Elle ne colore ni un titre, ni un fond, ni une icône décorative.

#### Trois couleurs qui veulent dire la même chose partout

- **Citron : j’enregistre.** Le « + » de la barre, « Nouvelle séance » et tout bouton qui note ou démarre une séance sont citron, quel que soit l’espace. C’est la seule couleur qui a le droit de s’inviter ailleurs.
- **Cyan : je progresse.** Barre de niveau, XP, objectif.
- **Ambre #F4BB54 (encre #1D1302, contraste 10,5) : un record** ou un moment rare, comme une balise qui s’allume.

#### Familles de sport et états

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

### Typographie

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

### Espace, formes, relief

- Marge d’écran 20 px (24 px à partir de 700 px). Grille de 4.
- 32 px entre deux sections, 12 px entre un titre et son contenu, rangées de 68 px (56 px dans un tableau).
- Rayons : 4 (segment, cellule), 8 (bouton, champ, jour, icône de sport), 12 (bloc, haut de feuille). Seuls les portraits, les balises et les compteurs sont ronds.
- Aucune ombre. Une feuille se détache par le voile et une ligne en haut. L’onglet actif est souligné de la couleur de l’espace.
- **Aucune carte dans une carte.** Une section est un titre et des rangées, posés sur le fond. Un bloc teinté signifie « ceci se touche » ou « ceci est la priorité ». Un écran n’a pas plus de deux blocs teintés.

### Composants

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

#### Feuilles et retour

- Web : `<dialog>` ouvert par `showModal()`. Dans Chrome sur Android, le geste retour ferme alors la boîte. Les autres navigateurs ne le font pas tous : une croix reste toujours visible et Échap ferme.
- Un écran complet (détail, saisie, réglages) ajoute une entrée d’historique ; le retour la dépile et rend la position de défilement.
- Une saisie commencée n’est jamais perdue : elle est gardée en brouillon, sans boîte de confirmation.
- Natif : feuilles de la pile native, demi-hauteur puis pleine hauteur, fermeture par glissement.

### Graphiques

Quatre formes, pas une de plus :

| Question | Forme |
|---|---|
| Est-ce que je m’entraîne régulièrement ? | **Crête** : une montagne par semaine, hauteur = minutes, 12, 26 ou 52 semaines |
| Combien ? | **Barres** par semaine ou par mois, depuis zéro, repère pointillé de la moyenne |
| Est-ce que je vais plus vite, plus lourd ? | **Ligne** avec points, échelle affichée, dernier point étiqueté |
| Quels sports, quelles semaines ? | **Programme** : une ligne par sport, une colonne par semaine, quatre forces de couleur. Une seule fois, dans les Statistiques |

Chaque graphique a : une **phrase de réponse** en titre (« Tu cours plus : 18 km par semaine, contre 13 cet été »), la courbe, trois repères d’axe au plus, la valeur au toucher ou au survol, un tableau de valeurs accessible, un seul axe vertical. Hauteur 160 px sur téléphone, 220 px sur ordinateur. Couleur de la famille de sport, à 50 % pour les périodes passées et pleine pour la période en cours ; craie quand tous les sports sont mêlés.

**Construction de la crête.** Une semaine = un triangle dont la base couvre 1,75 fois l’intervalle entre deux semaines : les montagnes se chevauchent. Un contour de 2 px couleur du fond les sépare. Hauteur = minutes ÷ (maximum affiché × 1,04). Une semaine de repos laisse un creux. La semaine en cours est dessinée en dernier, au premier plan. Elle prend la couleur de l’espace, les autres sont en `massif`. Aucun dégradé. Implémentation de référence : fonction `crete` de maquettes/ecrans.js (`docs/human-design-iii/maquettes/ecrans.js`).

### Icônes

Icônes de sport existantes, trait de 1,65 à 24 px, couleur de la famille : seules dans une liste, dans un carré creux de 44 px quand on choisit un sport. Une icône d’interface seulement si elle remplace un mot connu : plus, retour, fermer, partager, cloche, roue, calendrier, carte. Pas d’icône décorative devant un titre ou une phrase.

### Mouvement

- Réponse à un geste : 120 à 200 ms, sortie rapide.
- Changement d’écran : transition native. Sur le Web, fondu de 120 ms au plus.
- **Un seul moment mis en scène : la balise qui s’allume.** 1,2 s, une fois, interrompu d’un toucher, vibration légère sur mobile.
- La crête pousse une fois à la première ouverture du jour (400 ms).
- « Réduire les animations » du téléphone : tout devient un fondu ou rien.

### Écriture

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

### Accessibilité

- WCAG 2.2 AA. Cibles : 44 px sur Web et iOS, 48 dp sur Android, sans exception pour les tableaux de saisie.
- Focus visible de 3 px, couleur de l’espace, décalé de 2 px.
- Rien n’est dit par la seule couleur.
- Titres hiérarchisés, un seul titre d’écran. Chaque graphique a un nom et un tableau.
- Glisser, tirer, appuyer longuement : toujours une solution par simple toucher.
- Agrandissement du texte à 200 % sur le Web, AX5 sur iOS, 200 % sur Android, en trois langues.
- Contrôles automatiques axe : zéro violation, plus une lecture VoiceOver et TalkBack des cinq écrans racines, de la saisie et du résultat.

### Adaptation par plateforme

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

### Jetons partagés

Les valeurs de la charte ne changent pas, mais elles sont écrites à deux endroits qui ont divergé. Une seule source : `design/jetons.json` (à créer), dont un script produit `css/titan/jetons.css` et `mobile/src/theme/tokens.ts`. Un test vérifie que les deux fichiers générés sont à jour et qu’aucune couleur, taille ou rayon n’est écrit en dur ailleurs.


## 4. Architecture

### Arborescence

```
Accueil
├─ Semaine en cours ──────────── Planning
│                                ├─ Prévoir une séance (feuille)
│                                ├─ Mois
│                                ├─ Objectif (page) · Nouvel objectif (feuille)
│                                └─ Programme (page) · Créer un programme
├─ Séance du jour ────────────── Séance en direct ou saisie préremplie
├─ Notifications (cloche)
└─ Portrait ──────────────────── Profil
                                 ├─ Mon coach
                                 ├─ Personnaliser
                                 ├─ TITAN+
                                 ├─ Carte publique
                                 └─ Réglages (roue)
                                    ├─ Mes sports · Notifications · Animations · Langue
                                    ├─ Sources (Garmin, Santé Connect) · Importer · Exporter
                                    ├─ Confidentialité · Compte · Se déconnecter
                                    └─ Aide · Nous écrire · Informations légales

Progrès
├─ Séances      liste, recherche, calendrier ── Détail d’une séance ── Corriger · Partager · Refaire
├─ Statistiques sport + période ─────────────── Une mesure (page)
└─ Records      par sport ───────────────────── Un record (page)

Séance (+)      feuille : Refaire · Sports · Tous les sports · Importer un GPX
├─ Déjà faite   formulaire ── Résultat ── Balise allumée (si gagnée)
└─ En direct    plein écran ── Terminer (mesures manquantes, ressenti) ── Résultat

Aventure        carte du monde + mission
├─ Une balise (feuille)
├─ Quêtes de la semaine (feuille)
├─ Changer de monde
└─ Carnet : grade, balises et histoires, insignes, personnages, rencontres, camp de base

Communauté
├─ Fil ─────── Une activité
├─ Défis ───── Un défi · Lancer un défi (feuille)
├─ Clubs ───── Ton équipe : semaine, membres, discussion · Un club : annonces
└─ Amis (icône) : cette semaine · classement · inviter · demandes

Espace coach (coachs seulement)
├─ Sportifs ── Un sportif : semaine, historique, messages, proposer une séance
├─ Programmes (si le drapeau est ouvert)
└─ Messages
```

Le menu du Web passe de quatorze entrées à cinq. L’application native passe d’une soixantaine d’écrans déclarés à une quarantaine : quatre disparaissent, une quinzaine deviennent une vue d’un autre écran. Aucune fonction n’est supprimée du serveur.

### Navigation par plateforme

| | Téléphone (Web, Android, iOS) | Tablette et fenêtre moyenne (700 à 1 099 px) | Ordinateur (1 100 px et plus) |
|---|---|---|---|
| Entrées | Barre du bas : Accueil, Progrès, **+ Séance**, Aventure, Communauté | Rail d’icônes à gauche, mêmes entrées, mêmes noms | Colonne de 232 px : bouton « Nouvelle séance », Accueil, Planning, Progrès, Aventure, Communauté |
| Profil | Portrait en haut à droite de l’Accueil | En bas du rail | En bas de la colonne, avec Réglages. Espace coach au-dessus si la personne est coach |
| Notifications | Cloche à gauche du portrait, sur l’Accueil ; nombre de demandes sur l’icône Amis de la Communauté | En haut à droite | En haut à droite |
| Nouvelle séance | Feuille depuis le bas | Fenêtre centrée de 560 px | Fenêtre centrée de 560 px, touche N |
| Écran de détail | Pleine page, retour en haut à gauche, geste du système | Pleine page | Panneau de droite dans Séances et Records, pleine page ailleurs |
| Pendant une séance en direct | Aucune barre | Aucune barre | Aucune barre |

**Android** : fond de barre teinté, pastille autour de l’icône active, libellés de 12 sp, retour prédictif, feuilles modales du système.
**iOS** : barre translucide, grand titre qui se réduit au défilement, feuilles à demi-hauteur, glissé depuis le bord gauche pour revenir, retours haptiques.
**Web** : vraies adresses, bouton retour du navigateur respecté, raccourcis clavier N (séance), / (recherche), Échap (fermer).

La barre du bas reste visible sur les écrans de détail, sauf saisie, séance en direct, résultat et feuilles.

### Où va chaque fonction

Cette table est ta liste de contrôle : à la fin, chaque ligne est cochée avec une capture. C conservé, S simplifié, F fusionné, D déplacé, R reconstruit, X retiré de l’écran.

Lecture : *C* conservé, *S* simplifié, *F* fusionné, *D* déplacé, *R* reconstruit, *X* retiré de l’interface (données et règles serveur intactes).

| Fonction actuelle | Où elle est aujourd’hui | Où elle va | |
|---|---|---|---|
| Enregistrer une séance | Onglet Séance, « Manuel » | Séance (+), « Déjà faite » | R |
| Refaire une séance | Séance, plus bas | En tête de la feuille Séance, Accueil, détail | D |
| LIVE | Séance, LIVE, intention, départ | Séance (+), « En direct » | R |
| Sortie GPS (Web, absente en production) | /sortie | « En direct » pour les sports de plein air | F |
| Vue aventure pendant l’effort, Voies, Écho, Élan | LIVE | Moteur et règlement serveur conservés. Plus de choix obligatoire : l’intention est dans « Réglages de la séance ». Les gains apparaissent au résultat, la collection dans le Carnet | X |
| Camp de base (construire) | LIVE, natif Camp | Carnet, page Camp de base, construction conservée | D |
| Fin du LIVE : ressenti, mesures, vérifier, abandonner | LIVE | « Terminer », un écran entre l’arrêt et le résultat | R |
| Import GPX | Séance, second onglet ; Journal | Séance (+), Importer ; Réglages, Importer | F |
| Importer l’historique (TITAN, CSV, Strava) | Profil, Journal | Réglages, Importer | D |
| Routines de musculation | Séance | Séance (+), « Refaire » et choix de routine dans la saisie | F |
| Mes parcours, itinéraire, points | Journal, Parcours | Séance (+) en plein air, « Suivre un parcours » ; carte unique avec les points | F |
| Résultat | Feuille après l’enregistrement | Un seul écran de résultat | R |
| Journal | Onglet Journal | Progrès, Séances | C |
| Calendrier | Journal | Progrès, Séances (icône) et Planning, Mois | F |
| Archives | Journal | Progrès, Séances, menu | D |
| Semaine | Menu et sous-onglet | Progrès, Statistiques | R |
| Prévu et réalisé | Semaine et Planning | Planning | F |
| Bilan de la semaine, ajustement | Semaine | Planning, une ligne le lundi | S |
| Tendances et comparaisons, analyse par discipline | Volets de Semaine | Progrès, Statistiques | D |
| Vues enregistrées (TITAN+) | Semaine | Statistiques, étiquette de filtre enregistrée | S |
| Bilan du mois et de l’année, Rétro, images | Semaine, Carrière, natif Rétro | Progrès, icône Partager ; Profil, « Mon année » | F |
| Records | Menu et sous-onglet | Progrès, Records | R |
| Carrière | Menu et sous-onglet | Statistiques, période « Depuis le début » | F |
| Échelle des grades | Carrière, Profil | Aventure, Carnet | D |
| Maîtrise par sport, « TITAN DNA » | Natif Progrès, Profil | Niveau par sport dans le Profil ; le terme disparaît | S |
| Mes pas | QG, natif Mes pas | Statistiques, mesure « Pas » ; source dans Réglages | F |
| Objectifs | Menu et sous-onglet | Planning ; un objectif sur l’Accueil | D |
| Semaine type, cadence | Planning, natif Semaine type | Planning, « Répéter chaque semaine » ; jours visés dans Réglages, Mes sports | F |
| Blocs d’entraînement | Planning | Planning, Programme | S |
| Comparer deux scénarios | Planning | Éditeur de programme, dernière étape | D |
| Intention du jour, énergie, créneau, dix minutes | QG, natif « Mon suivi » | Retirés. La durée courte devient une suggestion « 10 min » dans Refaire quand rien n’est prévu | X |
| Écho d’il y a un an, chapitres de vie, capsules | Natif | Accueil, une ligne quand il y a un souvenir. Capsules : lecture conservée dans le Carnet, plus de création mise en avant | S |
| Campagne, chapitres, balises | Aventure, Chapitre | Aventure, carte et mission | R |
| Gardiens, préparatifs, voies, choix | Aventure | Dans la mission, une seule consigne à la fois | S |
| Rencontres secondaires, énigmes, indices | Aventure | Carnet, page Rencontres, avec tous les gestes actuels (choisir, préparer, répondre, récupérer) | D |
| Quêtes périodiques | Aventure, Quêtes ; QG | Feuille « Quêtes de la semaine », trois au plus | S |
| Quête commune, objectif mondial, expédition | QG, Quêtes, Communauté | Communauté, Défis, « Ensemble » | F |
| Sentiers (pas) | Aventure, Sentiers | Lieux posés sur la carte du monde | F |
| Carnet, personnages, histoires | Aventure, Carnet | Carnet | C |
| Saisons | QG, « Mon suivi » | Carnet, ligne « Saison » | D |
| Titres et insignes | Profil, Carnet | Carnet ; trois en vitrine du Profil | F |
| Amis, demandes, code, lien | Communauté | Communauté, Amis | R |
| Moments | Communauté | Communauté, Fil | R |
| Défis | Communauté | Défis, « Ensemble » ou « Face à face » | F |
| Défis par lien (duels) | Communauté | Défis, « Inviter par lien » | F |
| Binôme (duo) | QG, Communauté | Défis, « Ensemble » à deux | F |
| Grande Cordée | Communauté | Défis, « Ensemble » en petit groupe | F |
| Classement entre amis | QG, Communauté | Amis, vue Classement ; accord, score et filtre inchangés | F |
| Panthéon (galerie de distinctions, ce n’est pas un classement) | Communauté | Carnet, Distinctions | D |
| Guilde | Communauté | Clubs, « Ton équipe » : discussion, membres et objectif de la semaine conservés | S |
| Clubs : annonces, code, recherche | Communauté | Clubs, « Tes clubs ». Les membres restent invisibles entre eux | C |
| Agenda, saison et rencontres de club (drapeaux fermés) | Communauté | Page du club, seulement si le drapeau est ouvert | C |
| Factions | Communauté | Carnet, ligne « Faction », pour qui en a une | X |
| Votes et feuille de route | Communauté | Aide, « Voter pour la suite » | D |
| Profil public, carte à partager | Profil, Atelier | Profil, Carte publique avec aperçu | S |
| Atelier | Menu | Profil, Personnaliser | S |
| TITAN+ | Atelier, /titan-plus | Profil, TITAN+ ; page publique séparée | R |
| Coaching, côté sportif | Menu | Profil, Mon coach ; séances proposées dans le Planning | R |
| Espace coach | Même page | Entrée dédiée, coachs seulement | R |
| Assistance | Menu | Réglages, Aide | S |
| Recours, signalements | Pages rares | Aide | C |
| Toutes les fonctions, TITAN sur le site, visite, guide | Partout | Supprimés | X |
| Garmin, Santé Connect | Profil, Sources | Réglages, Sources | C |
| Rappels | Profil | Réglages, Notifications | C |
| Animations réduites | Menu, Réglages | Suit le téléphone ; Réglages, Animations | S |
| Publicité : bannière | Natif, bas du QG | Selon D8. Recommandé : fin de Séances et de Statistiques | D |
| Publicité : plein écran après une séance | Natif, au toucher de « Terminer » du résultat | Selon D8. Recommandé : retirée de ce moment | D |
| Publicité récompensée (iPhone) | Atelier | Personnaliser, même place et même drapeau | C |
| « À vérifier : même séance ? » (doublons entre sources) | Journal, détail | Séances : signe sur la rangée ; détail : une question, deux réponses ; compté par la cloche | S |
| Retrait d’un lot importé | Import | Réglages, Importer, « Imports précédents » | C |
| Reprise des séances du mode découverte | Après l’inscription | Même mécanisme, proposé une fois sur l’Accueil : « Reprendre tes 2 séances ? » | S |
| « Depuis ta dernière visite » | Communauté | Remplacé par la cloche : même lecture, une ligne par nouvelle | F |
| Trois raccourcis épinglés | Toutes les fonctions, QG | Retirés : les cinq entrées suffisent. Le choix enregistré n’est pas effacé | X |
| Mes trois indicateurs | Profil, QG | Statistiques, « Totaux » : les quatre chiffres se choisissent au même endroit | D |
| Bandeau « confirme ton adresse » | Toutes les pages | Accueil et Réglages, Compte : une ligne, jamais pendant une saisie | S |
| Images à partager (natif ShareStory) | Résultat, détail | Icône Partager du résultat et du détail | C |

### Adresses Web

Aucune adresse ne disparaît. Celles qui sont référencées ne changent pas.

| Adresse actuelle | Devient |
|---|---|
| /aujourdhui | Accueil |
| /training, ?sport=, ?mode=manual, ?mode=import | Feuille Séance, saisie, import. Mêmes paramètres |
| /seance-live, /sortie | « En direct » |
| /journal, ?session=, ?sport=, ?du=, ?au=, ?q=, ?archives= | Progrès, Séances. `?session=` ouvre le détail et **entre dans l’historique du navigateur** |
| /stats | Progrès, Statistiques. Nouveaux paramètres `?sport=` et `?periode=` |
| /carriere | Redirection vers /stats?periode=tout |
| /records | Progrès, Records |
| /objectifs | Planning, objectifs |
| /prevoir | Planning |
| /adventure et ses ancres | Aventure ; #quetes, #sentiers, #carnet ouvrent la feuille ou la page voulue |
| /social, ?ami=, ?guilde=, ?invitation=, #defis, #inviter | Communauté ; chaque lien ouvre la bonne vue |
| /defi, /athlete, /u/… | Inchangées |
| /profile | Profil ; #preferences mène à /reglages, #personnage à /boutique, #collection au Carnet, #maitrise reste dans le Profil. **Ces renvois se font en JavaScript** dans la page Profil, avec un parcours automatique : la partie après # n’arrive jamais au serveur |
| **/reglages** (nouvelle) | Réglages, non indexée comme les autres pages connectées |
| /boutique | Personnaliser |
| /titan-plus | Page publique, inchangée. L’offre dans l’application s’ouvre dans /profile#titan-plus |
| /coaching | Mon coach ou Espace coach selon la personne |
| /service | Aide |
| /fonctions | Redirection vers /service |

Toute redirection d’adresse se déclare dans `netlify.toml` et dans `tools/seo/manifest.json`.

Deux pages ne font pas partie de l’application et gardent leur présentation : `admin.html` (outil interne) et `dynamic-page.html`. Elles chargent encore `design-system.css`, `icons.css` et `tracking.css` : avant de retirer ces feuilles, copie ce qu’elles utilisent dans `css/admin.css`.

Pages publiques : la production contient depuis le 23/12/2026 des pages que les captures de l’audit ne montrent pas (18 outils de calcul sous `/outils-sport`, une page « Alternative à Strava », un carnet à imprimer). Elles suivent le gabarit « guide » ou « outil », sans changement d’adresse ni de texte.

### Fonctions derrière un drapeau

Relevé de la production le 23/12/2026. Un drapeau fermé veut dire : l’entrée n’existe pas à l’écran, sans message ni place vide. N’ouvre aucun drapeau. Construis et teste les deux états, et fais les captures de référence avec les drapeaux **réels**.

| Drapeau fermé en production | Ce qu’il cache dans la nouvelle interface |
|---|---|
| `screens.gps` | Web : le suivi GPS. « En direct » reste un chronomètre, la distance se saisit dans « Terminer » |
| `screens.nav_b1` | Ancien essai de navigation. Remplacé par les cinq entrées, à retirer du code en L10 |
| `screens.coach_programs`, `coach_groups`, `coach_cycle_report` | Onglet Programmes, groupes, bilans de cycle de l’espace coach |
| `screens.coach_followup`, `coach_feedback`, `coach_review` | Suivi des propositions, retours et relectures dans la page d’un sportif |
| `screens.club_agenda`, `club_season`, `club_match` | Agenda, saison et rencontres dans la page d’un club |
| `screens.cordee_suite`, `cordee_relay` | Suites de la Grande Cordée dans un défi « Ensemble » |
| `screens.garmin_dailies` | Pas quotidiens venus de Garmin |

Tous les autres drapeaux `screens.*` lus par le code étaient ouverts. Relis leur état au début du chantier : c’est une lecture du serveur, à demander au propriétaire.

### Routes natives

| Route actuelle | Devient |
|---|---|
| Tabs : QG, Progress, Record, Adventure, Profile | Tabs : QG (Accueil), Progress (Progrès), Record (Séance), Adventure (Aventure), Community (Communauté). La variante écrite derrière `screens.nav_b1` dans `Tabs.tsx` aide, mais elle met Journal en deuxième onglet et cache Progrès : il faut remettre Progrès à cette place, pas seulement changer les libellés |
| Profile | Pile, depuis le portrait |
| Journal, Records, Career | Segments de Progress ; les routes restent pour les liens profonds |
| Steps | Statistiques, mesure Pas |
| Goals, Plan | Planning |
| SessionForm, SessionEdit, SessionDetail, SessionResult, LiveSession, GpsRecord | Conservées, écrans refaits. GpsRecord et LiveSession partagent un seul écran d’effort |
| Routes, RoutePlanner, Places, Route | Une carte des parcours |
| World, Sentiers, Camp | Aventure et Carnet |
| Community, Events | Communauté |
| Coach | Profil, Mon coach ; Espace coach pour un coach |
| ShareStory | Conservée, ouverte par Partager |
| Capsules, Retro | Carnet ; Profil, « Mon année » |
| Atelier, PublicCard, TitanPlus | Profil |
| Settings, Account, Privacy, Notifications, Sports, Sources, Garmin, HealthConnect, HistoryImport, Pending, DeleteAccount, Legal, About, Help, Feedback, SaveAccount | Réglages et ses pages |
| Tour, Guide, Fonctions, WebHub | Supprimées. Leurs liens profonds ouvrent l’Aide |
| Welcome, Login, Signup, Forgot, Onboarding | Conservées, simplifiées |

Les liens `titan://` existants continuent de fonctionner (`mobile/src/navigation/linking.ts`).

### Vocabulaire

Un mot par notion, le même dans les trois langues et sur toutes les plateformes.

| On écrit | On n’écrit plus |
|---|---|
| Accueil | QG |
| Séance | Activité, entraînement, sortie (sauf « sortie longue ») |
| En direct | LIVE, TITAN LIVE, Séance live |
| Progrès, Séances, Statistiques, Records | Journal, Semaine, Carrière, Tendances, Maîtrise, TITAN DNA |
| Planning, Objectif, Programme | Prévoir, Planifier, Semaine type, Cadence, Bloc, Scénario, Repère, Cap |
| Monde, Balise, Mission, Quête | Chapitre, Voie, Écho, Élan, Borne, Souffle, Observatoire, Camp de base, Passeur, Préparatif, Piste |
| Niveau, Grade, XP, Crédits, Insigne | Maîtrise, XP officiels |
| Fil, Défi, Équipe, Club, Ami | Moment, Duel, Expédition, Guilde, Cercle |
| Personnaliser | Atelier, Boutique |
| Mon coach, Espace coach | Coaching, Suivi sportif |
| Aide | Assistance, Support |

**Contrôle automatique.** Un test refuse, dans les textes affichés de l’application, ces expressions exactes : « QG », « TITAN LIVE », « Séance live », « TITAN DNA », « guilde », « XP officiels », « balise prête », « admissible », « synchronisé », « à trancher », « hors programme », « écart », « préparatif », « Souffle », « Élan », « Écho », « Voie d’effort », « Observatoire ». Les mots courants de la colonne de droite (semaine, titre, journal, sortie, duo, cordée) ne sont **pas** interdits partout : ils ne doivent simplement plus nommer une entrée, un onglet ou un titre d’écran. Exceptions du test : les histoires (`adventure-chronicles.js`), les pages publiques, `admin.html`.

Un personnage ou un lieu peut garder son nom propre dans une histoire (« la Gardienne des courants »). Il ne nomme jamais une fonction ni un compteur.

**Noms des mondes** : La vallée de l’Aube, L’archipel des Marées, Les forges d’Obsidienne, La citadelle des Aurores. Les autres variantes trouvées dans `js/core/adventure-chronicles.js`, `adventure-rpg.js`, `adventure-quests.js` et `gps-session.js` sont à aligner. Les identifiants (`aube`, `marees`, `forge`, `aurores`) ne changent pas.

### Notifications

La cloche rassemble ce qui attend une réponse ou mérite un merci : demande d’ami, invitation à un défi ou un club, bravo reçu, message du coach, séance proposée, balise allumée. Une ligne, une action. Les données viennent des lectures existantes : pas de nouvel appel permanent, la pastille se calcule avec ce que la page a déjà chargé. `/notifications` redirige aujourd’hui vers l’accueil ; elle ouvrira cette liste.

## 5. Spécification écran par écran

Images de référence : `docs/human-design-iii/maquettes/ecrans/*.webp`. Prototype : `docs/human-design-iii/maquettes/prototype.html` (écrans par `#identifiant`, options `?os=ios|android|web`, `&nu`). En cas d’écart entre une image et ce texte, ce texte gagne.

### Accueil (/aujourdhui, tab-qg)

De haut en bas :

1. **En-tête** : le jour (« Jeudi »), cloche, portrait. Ni salutation, ni image, ni niveau.
2. **Semaine** : très grand chiffre « 2 jours sur 4 », à droite le temps actif. Dessous, la crête des 12 dernières semaines, la semaine en cours en cyan. Le tableau du monde en cours ouvre l’écran sur 196 px, assombri, et se fond dans la nuit. Dessous, les sept jours. Toucher la crête ouvre les Statistiques, toucher les jours ouvre le Planning.
3. **Aujourd’hui** : un seul bloc teinté. Séance prévue : nom, durée, « Démarrer » et « Déjà fait ». Rien de prévu : « Refaire » la séance la plus probable (même jour de semaine, sinon la plus fréquente). Séance déjà faite aujourd’hui : le bloc disparaît.
4. **Un objectif** : nom, barre, ce qu’il reste (« 72 km, encore 28 en 8 jours »). Celui dont l’échéance est la plus proche. Sans objectif : rien.
5. **Aventure** : vignette de 56 px, nom de la mission, « Encore 1 jour de sport pour la balise 4 ».
6. **Dernières séances** : deux rangées, « Tout voir ».
7. **Un ami** : une rangée avec « Bravo », seulement s’il y a une activité des 48 dernières heures.

Données : `TitanData`, `TitanProgress`, `TitanWeekPlan`, `TitanProgram` (colonnes de semaines), `TitanAdventureCampaigns`, et, pour la rangée « Un ami » et le point de la cloche, **une** lecture de `titan_social_overview` gardée en mémoire et partagée avec la Communauté. Elle remplace les lectures que l’Accueil n’a plus à faire (intention du jour, saison, quête commune, objectif mondial, classement). Le total d’appels de l’Accueil ne doit pas augmenter : `tests/d1-request-budget.test.mjs`.

États : *première visite* (crête vide en pointillé, « Commence par ta séance d’aujourd’hui », bouton « Noter une séance ») ; *une séance* (« Ton premier sommet », suite proposée) ; *régulier* ; *retour après absence* (« Content de te revoir. On reprend doucement ? », séance courte proposée, aucune mention de la durée d’absence) ; *hors ligne* (bandeau).

Ordinateur : colonne de gauche (semaine, crête de 26 semaines, tableau des séances), colonne de droite (aujourd’hui, jours, objectif, aventure, ami). Tout tient dans 1440 × 900.

### Nouvelle séance (/training, tab-record)

Feuille ouverte par le bouton central, par-dessus l’écran courant.

1. **Refaire** : jusqu’à trois tuiles qui défilent (icône, nom, « 8 km, 45 min »). Séances les plus fréquentes des 8 dernières semaines, plus les routines de musculation.
2. **Sports** : huit, les siens d’abord, puis les plus courants.
3. **Tous** (recherche plein écran, 260 sports) et **Importer** (fichier GPX).

Toucher un sport ouvre la saisie. L’adresse directe `/training` montre la même chose en pleine page.

### Saisie (/training?sport=…, SessionForm)

1. En-tête : retour, nom du sport, « Changer ».
2. Segments **Déjà faite** / **En direct** (seulement si le sport s’y prête). Le segment ouvert est celui de la dernière séance de ce sport ; « Déjà faite » la première fois. En direct : quatre mesures possibles en gris, « Démarrer » en bas, « Réglages de la séance » à côté.
3. **Quand** : Maintenant, Hier, Autre jour.
4. Les deux mesures du sport en grands champs, préremplies en gris avec la dernière fois. L’allure se calcule sous les champs.
5. **Ressenti** : curseur 1 à 10, valeur nommée. Facultatif, sans l’écrire.
6. **Boutons d’ajout** : + Dénivelé, + Fréquence cardiaque, + Cadence, + Note, + Matériel… selon `TitanSportContracts`. Ceux utilisés la dernière fois sont déjà ouverts.
7. Bouton « Enregistrer la séance » fixé en bas, au-dessus du clavier.

Erreur : sous le champ, au moment d’enregistrer, le champ fautif prend le focus. Brouillon gardé à chaque frappe (`titan_…` existant ou `sessionStorage`).

**Musculation** : nom de la routine ; par exercice, un tableau *série, dernière fois, kg, rép., coche*. Toucher « dernière fois » recopie. Cocher lance le repos (durée de l’exercice), compte à rebours fixe en bas avec −15 et +15. « Ajouter une série » recopie la précédente. RIR et RPE par série : dans les options de l’exercice.

**Escalade** : une ligne par cotation, compteur − et +, résultat (à vue, après essai) en option.

**Sports de jeu et de combat** : durée, ressenti, résultat du match s’il existe.

### En direct (LiveSession, GpsRecord, /seance-live)

Plein écran sombre, aucune barre. En haut : sport, état du GPS s’il est utilisé. Au centre : la mesure qui compte, en 104 px (distance pour une sortie, temps sinon). Dessous : quatre mesures au plus (distance, allure, dénivelé, fréquence ; ou exercice, série, repos). En bas : Pause, Tour, Arrêter (appui de 600 ms, avec un bouton de confirmation équivalent pour l’accessibilité). Le chrono part au toucher de « Démarrer », sans compte à rebours obligatoire. Sous une minute : « Garder cette séance ? ».

**Terminer** (feuille, après l’arrêt) : le temps en grand ; les mesures que l’appareil n’a pas prises (la distance d’une course suivie sur le Web, par exemple), préremplies avec la dernière fois ; le ressenti ; « Enregistrer ». Dessous, « Reprendre » et « Abandonner », avec une confirmation qui nomme la séance. C’est la suite actuelle de `js/app/live.js` (rapport, « Vérifier et enregistrer », « Abandonner »), en un écran. Puis le résultat.

Les moteurs `TitanLiveEngine`, `gps-engine`, `gps-session` et le service Android restent inchangés. L’intention n’est plus demandée : la séance part avec `atteindre`, sans objectif ni parcours, soit exactement la valeur par défaut d’aujourd’hui. Le règlement serveur (`titan_live_settle_v1`) ne change donc pas. Une icône « Réglages de la séance » à côté de « Démarrer » ouvre une feuille avec ce qui reste utile à quelques-uns : objectif de durée ou de distance, tours, annonces audio, et l’intention.

Sur le Web, une ligne dit : « Garde l’écran allumé ». Pas de GPS promis si le drapeau est fermé.

### Résultat (SessionResult)

Un écran, dans cet ordre :

1. Tracé, ou icône du sport.
2. La mesure principale en 64 px, puis deux ou trois mesures.
3. **Une phrase** : record, comparaison avec la dernière semblable, ou régularité. Rien si rien n’est intéressant.
4. Une ligne d’avancement : « +312 XP », et la balise si elle avance.
5. « Terminer ». Icône Partager en haut à droite.

Hors ligne : même écran, « +312 XP » remplacé par « XP comptée à la prochaine connexion ». Refus du serveur : phrase d’explication et « Corriger ».

Visiteur : une ligne « Crée ton compte pour garder cette séance », bouton « Créer mon compte ».

Si une balise est gagnée, l’appel de validation existant est lancé et le **moment Balise allumée** suit « Terminer » : la carte, la balise qui s’éclaire, deux phrases d’histoire, « Continuer ». Un toucher l’abrège. Une seule fois.

### Séances (/journal, Progress)

Segments Séances, Statistiques, Records en haut de l’onglet Progrès ; l’onglet rouvre la dernière vue choisie.

Recherche et filtre de sport sur une rangée, icône calendrier. Par mois : total discret, puis rangées (jour, icône, nom, détail, mesure à droite, petit signe si record). Chargement par mois. Menu de l’écran : Archives.

Calendrier : un mois, icône du sport dans la case, zones de 48 px.

Ordinateur : liste à gauche, détail à droite, flèches haut et bas.

### Détail d’une séance (/journal?session=…, SessionDetail)

1. Retour, date, Partager, menu (Corriger, Archiver, Signaler une anomalie).
2. Tracé si la séance en a un.
3. Nom, mesure principale, puis grille de six mesures au plus.
4. Phrase de comparaison (`TitanQuestions`, comparables existants).
5. Découpage : kilomètres en points reliés ou séries en tableau.
6. Note et ressenti.
7. « Refaire cette séance ».

Le retour rend la liste à la même position. Aucune mention du serveur, d’un identifiant ou d’une règle.

### Statistiques (/stats, /carriere, Progress)

1. Deux étiquettes : **sport** (Tous, puis les siens) et **période** (4 semaines, 3 mois, 6 mois, 1 an, Depuis le début). Elles restent actives dans Records et Séances. **Regarder** une période est gratuit, quelle que soit sa longueur : ce sont déjà les données du carnet. **Comparer** deux périodes (4, 12 ou 26 semaines) et ouvrir un bilan détaillé restent dans TITAN+, comme aujourd’hui : un bouton « Comparer » et un bouton « Bilan », avec un petit repère TITAN+ ; l’offre s’ouvre au toucher. Droits et limites viennent du serveur et de `TitanAnalysisViews`, inchangés.
2. **Trois réponses**, chacune : phrase, courbe, « Voir plus ».
   - Tous les sports : régularité (crête), temps par sport (barres), le programme (une ligne par sport, une colonne par semaine). Le programme ferme aussi la vue d’un sport : « Et la muscu suit : 11 semaines sur 12 ».
   - Endurance : volume, allure à distance comparable, plus longue sortie.
   - Force : charge maximale déclarée par exercice, volume, nombre de séries par exercice.
   - Technique : meilleure cotation par mois, volume.
   - Jeu, mobilité : temps, régularité, ressenti.
3. **Totaux** de la période : quatre chiffres.
4. Autres mesures (pas, fréquence, dénivelé, charge) : liste de liens vers une page « mesure ».

Tout vient de `TitanQuestions`, `TitanDisciplineAnalysis`, `TitanProgress`, `career.js`. Aucune formule nouvelle.

Sans assez de données : courbe grisée d’exemple, marquée « Exemple », et « Encore une course pour tracer ta première courbe ».

### Records (/records)

1. Étiquette de sport.
2. **Le dernier record** : nom, valeur en 40 px, gain, date, « Partager ».
3. Liste : nom, valeur, gain et date. Course : 1 km, 5 km, 10 km, semi, marathon si calculés, puis plus longue sortie. Musculation : par exercice.
4. Une page par record : courbe des records successifs et séances correspondantes.

### Planning (/prevoir, /objectifs, Plan, Goals)

1. « 21 au 27 décembre », « 2 sur 4 faites », flèches, bouton Mois, bouton +.
2. **Sept lignes** : jour, icône, nom, détail. Faite : coche. Aujourd’hui : « Démarrer ». Vide : « Repos » et +. Une séance non faite reste affichée en gris, sans commentaire, et se déplace.
3. **Objectifs** en cours, puis **Programme** en cours, puis « Nouvel objectif », « Créer un programme ».

*Prévoir une séance* (feuille) : jour, sport, durée ou distance, « Répéter chaque semaine ».
*Objectif* (page) : chiffre, barre, reste à faire en séances, courbe cumulée face au rythme attendu, Modifier, Archiver.
*Programme* : objectif, date, jours par semaine ; proposition de semaines modifiable ; variante à comparer en dernière étape.

Mois par défaut sur ordinateur, déplacement à la souris et au clavier. Une séance proposée par un coach porte son portrait.

Le lundi, une ligne : « Semaine dernière : 3 sur 4, 3 h 10 ». Elle disparaît une fois vue.

### Aventure (/adventure)

1. **Carte du monde plein écran**, déplaçable. Balises allumées, balises allumées et chemin parcouru en mousse, balise en cours plus grande et en blanc, suivantes en noir cerclé de blanc. En haut : nom du monde, « 3 balises sur 9 », changer de monde, carnet.
2. **Une feuille posée en bas** : nom de la mission, une phrase de consigne (« Bouge 2 jours et note comment tu t’es senti »), segments d’avancement, un bouton « Faire une séance », un lien « 2 autres quêtes cette semaine ».

Règles d’affichage : un compteur, en **jours de sport** ou en minutes restantes. Le serveur compte des jours, pas des séances : deux séances le même jour n’en font qu’un, et l’écran ne doit jamais dire « encore 2 séances ». Il est calculé par `TitanAdventureCampaigns` et `TitanAdventureEffort`. Si plusieurs conditions existent, on n’affiche que la plus en retard. Gardien : même feuille, son portrait à gauche.

**Démarrage.** Une séance ne compte que si elle est enregistrée après le départ **et** datée du jour du départ ou d’un jour suivant (`titan_adventure_evidence`, `js/renaissance-engine.js`). Un seul mécanisme, sans question : l’appel `start` existant (La vallée de l’Aube, route `rhythm`) part une fois, au premier de ces deux moments : juste avant l’envoi de la première séance, ou à la première ouverture de l’onglet Aventure.

| Cas | Ce qui se passe |
|---|---|
| Première séance datée d’aujourd’hui | Elle compte pour la première balise |
| Première séance datée d’hier ou d’avant | Elle s’enregistre normalement ; le résultat n’affiche rien sur l’aventure ; la mission dit « Ta prochaine séance compte pour la première balise » |
| Visiteur sans compte | Le départ se fait sur l’appareil, avec les mêmes règles |
| Visiteur qui crée son compte | `start` part sur le serveur **avant** la reprise de ses séances (`importGuestSessions`). La séance du jour recompte ; une balise déjà vue n’est pas rejouée |
| Historique existant, aventure jamais ouverte | Départ à la première ouverture de l’onglet, même phrase que ci-dessus |
| L’appel échoue | La séance s’enregistre quand même, l’appel est retenté |

Ce départ automatique est la décision D3 du plan. Monde suivant : une question, deux réponses (Régularité, Observation), pas de règles.

*Balise* (feuille) : numéro, nom, date, séance qui l’a allumée, texte de l’histoire.
*Quêtes* : trois au plus, une rangée chacune, récompense à droite. Les gains se réclament tout seuls par l’appel existant.
*Carnet* : grade et progression, insignes, distinctions (l’actuel Panthéon), personnages, histoires par monde, saison et faction en une ligne si elles existent. Une page **Rencontres** garde tous les gestes actuels des récits secondaires (choisir un chemin, préparer, répondre à l’énigme, récupérer) et une page **Camp de base** garde la construction : rien n’est gelé, on y vient par envie. Une rencontre prête met un point sur l’icône du Carnet.
*Pas* : les lieux des Sentiers sont des points discrets de la carte, découverts sans action.

Ordinateur : carte à gauche sur toute la hauteur, mission et quêtes à droite.

### Communauté (/social)

En-tête : titre, Amis (avec le nombre de demandes). Segments **Fil**, **Défis**, **Clubs**.

*Fil* : les moments partagés, du plus récent au plus ancien. Portrait, nom, date, icône du sport ; titre ; une ligne de détail ; « Bravo » avec le total. C’est exactement ce que le serveur connaît d’un moment : `title` (90 caractères), `detail` (140), `sport`, bravos, auteur. Pour que le fil soit intéressant, la feuille de partage **préremplit** la ligne de détail avec les chiffres de la séance (« 62 km en 2 h 41, 1 180 m de dénivelé »), modifiable. Tracé, photo et réponse demanderaient une évolution du serveur : hors de cette version. Sans ami : « Le sport à plusieurs », « Inviter quelqu’un », puis un défi ouvert.

*Défis* : en cours (nom, avancement de chacun en barres courtes, jours restants), reçus (Relever, Refuser), puis « Lancer un défi ». Trois sortes : Ensemble (duo, cordée, quête commune, objectif mondial), Face à face, Par lien. Formulaire d’un défi entre amis : avec qui ; quoi (temps d’effort, jours, séances, distance) ; **l’objectif**, prérempli avec une valeur raisonnable ; combien de jours (1 à 31, 7 par défaut) ; et le **sport**, obligatoire pour une distance. Le serveur refuse un défi sans objectif. « Face à face » et « Ensemble » utilisent la même fonction : seul l’affichage change (l’un compare, l’autre additionne). Deux nombres au plus par ligne.

*Clubs* : deux objets différents dans la même vue, sans mélanger leurs règles.

| | Ton équipe (l’ancienne guilde) | Tes clubs |
|---|---|---|
| Combien | Une | Plusieurs |
| On y voit | L’effort de la semaine, la part de chacun, la discussion | Le nom, la description, le nombre de membres, les annonces des responsables |
| Les autres membres | Visibles : pseudo et minutes | **Jamais visibles**, même leur nom |
| On y entre | Avec un code | Avec un code, ou par la recherche si le club l’autorise |
| En plus, si le drapeau est ouvert | | Agenda, saison, rencontres |

Sans équipe : « Créer une équipe » et « J’ai un code ». Sans club : « Rejoindre un club » et « Créer un club ». Une phrase sous chaque bouton de création : « Un objectif commun et une discussion. » ; « Des annonces, sans que les membres se voient. »

*Amis* : demandes en tête, puis deux vues. **Cette semaine** : chaque ami avec ses jours actifs (`week_days`), rien si la personne ne partage pas ses statistiques. **Classement** : le classement existant, avec son accord de participation, son score (régularité et progrès sur 28 jours) et son filtre de sport ; son calcul est expliqué dans l’Aide. Aucun rang mondial n’existe : n’en invente pas. « Inviter » ouvre la feuille de partage. Un ami : profil partagé, Défier, Retirer, Bloquer, Signaler.

Confidentialité : règles serveur et réglages actuels strictement inchangés.

### Profil (/profile)

Portrait de 88 px avec cadre, nom, « Niveau 14, Gardien ». **Mon année** : crête de 52 semaines, trois chiffres. Vitrine : trois insignes. Quatre rangées : Mon coach, Personnaliser, Carte publique, TITAN+. Roue en haut à droite.

### Réglages (/reglages)

Quatre groupes. *Sport* : Mes sports, Jours visés par semaine, Sources (état lisible). *Application* : Notifications, Langue, Animations. *Mes données* : Importer, Exporter, Envois en attente (si présents), Confidentialité. *Compte* : Nom et e-mail, Mot de passe, Abonnement, Aide, Informations légales, Se déconnecter, Supprimer mon compte. La valeur actuelle est écrite à droite de chaque ligne. « Langue » : trois langues dans l’application native ; absente du Web connecté, qui reste en français. Il n’existe pas de réglage d’unités : n’en ajoute pas.

### Personnaliser (/boutique, Atelier)

Aperçu fixe en haut (portrait, cadre, ambiance, carte). Catégories : Portrait, Cadre, Ambiance, Carte. Grille ; sous chaque objet, une seule mention : prix en crédits, « Niveau 25 », ou une coche. « Choisir » apparaît quand l’aperçu change. Solde de crédits en haut à droite.

### TITAN+ (/profile#titan-plus, TitanPlus)

Titre « Prends du recul sur ton entraînement », puis la crête de l’année. Quatre avantages : comparer deux périodes jusqu’à 26 semaines, bilans détaillés du mois et de l’année à télécharger, 20 routines (5 en gratuit) et 10 vues enregistrées, aucune publicité. En une ligne plus discrète, les deux autres droits existants : 20 sportifs suivis dans l’espace coach, quatre pièces à emprunter. Prix venant de la boutique, jamais écrit en dur. Un bouton. Une phrase : « Aucun avantage dans l’aventure ni dans les défis. »
Web : le bouton mène à Google Play. iOS : l’offre n’apparaît que si `TitanPlusIos` peut vraiment vendre. Coach et Coach Ultra : dans l’espace coach et sur la page publique.

### Mon coach (/coaching, CoachFollows)

Sans coach : absent de la navigation ; dans le Profil, « Inviter mon coach ». Avec coach : portrait, dernier message, champ de réponse, séance proposée (Ajouter au planning, En discuter), check-in de la semaine s’il est demandé, « Ce que mon coach voit ».

### Espace coach (/coaching, coachs)

Onglets **Sportifs**, **Programmes** (seulement si `screens.coach_programs` est ouvert), **Messages**. Tableau des sportifs : nom, crête de 12 semaines, cette semaine, prévu, dernière séance, action suggérée (« Répondre », « Proposer une séance », rien). Tri « à voir d’abord ». Un sportif : semaine, historique partagé, messages, notes. Tout ce que `coach-*.js` calcule reste disponible dans la page du sportif ou du programme.

### Aide (/service)

Recherche, dix questions, « Nous écrire », « Voter pour la suite », page « Comment sont calculés les chiffres » (toutes les règles retirées des écrans).

### Entrée

*Bienvenue* (native) : photo de montagne, « Tous tes sports. Un seul carnet. », Créer mon compte, J’ai déjà un compte.
*Par quoi commences-tu ?* : neuf sports, recherche, Importer. Pas de réglage de rythme avant la première séance.
*Créer un compte* : Google, e-mail, mot de passe, accord. *Connexion* : Google, e-mail, mot de passe, oubli.
Le mode sans compte reste. Le compte se propose sur le premier résultat.

### Site public

Accueil : titre « Tous tes sports. Un seul carnet. », une phrase, « Noter ma première séance » et « Google Play », deux téléphones avec de vrais écrans devant le tableau de la vallée, assombri. Puis trois sections illustrées (noter, comprendre, partir à l’aventure), les questions existantes, le pied de page. Titres de référencement, descriptions, canoniques, données structurées, versions anglaise et allemande : conservés. Un titre visible différent du titre actuel passe par `tools/seo/approvals.json`.
Guides : nouveau gabarit de lecture, mêmes textes et mêmes adresses. Pages légales : habillage seulement.

### États communs

| État | Règle |
|---|---|
| Chargement | Squelette sans texte après 300 ms, contenu précédent gardé si possible |
| Vide | Ce que l’écran deviendra, une phrase, un bouton |
| Erreur de lecture | « Impossible de charger tes séances. » et Réessayer, le reste de l’écran vit |
| Erreur d’envoi | Séance gardée, bandeau « 1 séance en attente », détail dans Réglages |
| Hors ligne | Bandeau d’une ligne ; Accueil, Séances et saisie utilisables |
| Session expirée | Retour à la connexion, saisie conservée, puis retour au même écran |
| Page introuvable | « Ce chemin ne mène nulle part. » et Accueil |
| Suppression | Une confirmation qui nomme l’objet, annulation possible quand le serveur le permet |

## 6. Sort de chaque écran actuel

| Écran actuel | Plateforme | Note | Sort | Décision |
|---|---|---|---|---|
| Accueil (QG) | Web | 50 / 54 | À reconstruire | Une seule priorité, la semaine, un objectif, une ligne d’aventure, deux séances, une nouvelle d’ami. « Mon suivi », les repères, l’intention du jour et l’explication de l’XP quittent l’accueil. |
| Menu « Plus » | Web | 50 / 45 | À reconstruire | Supprimer. Chaque destination rejoint sa famille ; il ne reste que cinq onglets et le portrait. |
| Nouvelle séance | Web | 53 / 54 | À reconstruire | Une feuille : refaire une séance habituelle, choisir un sport, importer. Planifier part au Planning. |
| Saisie course, vélo, natation | Web | 59 / 54 | À simplifier | Garder la structure, préremplir avec la dernière séance, cacher les mesures derrière des boutons d’ajout, n’afficher une borne qu’en cas d’erreur. |
| Saisie musculation | Web | 53 / 55 | À reconstruire | Une ligne par série : dernière fois, charge, répétitions, coche. Le repos se lance à la coche et reste en bas. |
| Saisie escalade | Web | 56 / 54 | À simplifier | Un compteur par cotation, le total visible. |
| Import GPX, FIT, TCX | Web | 48 | À simplifier | Choisir le fichier d’abord, deviner le sport, confirmer. Accès par la feuille Séance et par les Réglages. |
| LIVE, préparation | Web | 43 / 48 | À reconstruire | Supprimer l’étape. Le bouton Démarrer part tout de suite ; les réglages restent accessibles pendant la séance. |
| LIVE, en cours | Web | 50 | À reconstruire | Plein écran, cinq mesures au plus, trois boutons, rien d’autre. |
| LIVE, fin | Web | 49 | À reconstruire | Même écran de résultat que toutes les séances. |
| Sortie GPS dans le navigateur | Web | 49 / 49 | À simplifier | Devient le mode « En direct » des sports de plein air, avec la limite dite en une ligne. |
| Résultat d’une séance | Web | 48 | À reconstruire | D’abord le sport (parcours, chiffre, une phrase), ensuite l’XP et l’aventure, un seul bouton. |
| Journal, liste | Web | 68 / 76 | À conserver | Garder la structure et le panneau de détail sur ordinateur ; devenir la vue « Séances » de Progrès. |
| Journal, calendrier | Web | 67 / 70 | À conserver | Fusionner avec le planning : un seul calendrier pour le fait et le prévu. |
| Détail d’une séance | Web | 39 / 55 | À reconstruire | Une vraie page avec sa propre adresse : parcours, six chiffres, découpage, une phrase de comparaison, actions en haut. |
| Semaine (statistiques) | Web | 35 / 42 | À reconstruire | Les courbes deviennent l’écran. Le prévu et le réalisé vont au Planning. |
| Records | Web | 45 / 53 | À reconstruire | Le dernier record en grand, puis la liste du sport choisi avec le gain depuis le précédent. |
| Carrière | Web | 49 / 54 | À réorganiser | Devient la période « Depuis le début » des Statistiques. Les grades vont au Carnet d’aventure. |
| Objectifs | Web | 63 / 65 | À simplifier | Garder la création. Ajouter ce qu’il reste à faire en séances concrètes. |
| Planning (Prévoir) | Web | 40 / 53 | À reconstruire | Sept jours, le fait et le prévu sur la même ligne, un objectif et un programme en bas. |
| Aventure, chapitre | Web | 49 / 51 | À reconstruire | La carte devient l’écran. Une mission, un bouton. |
| Quêtes | Web | 49 / 51 | À réorganiser | Trois quêtes par semaine, dans la feuille de la mission. |
| Sentiers (pas) | Web | 52 / 54 | À réorganiser | Les découvertes se posent sur la même carte et se collectent sans page dédiée. |
| Carnet | Web | 51 / 55 | À simplifier | Balises, personnages, histoires déjà vécues. Rien sur les règles. |
| Communauté | Web | 37 / 46 | À reconstruire | Trois vues : Fil, Défis, Clubs. Le reste est fusionné ou retiré du chemin principal. |
| Profil | Web | 41 / 53 | À reconstruire | Identité, année, vitrine, quatre lignes. Les réglages ont leur écran. |
| Réglages | Web | 34 / 39 | À reconstruire | Un écran court, groupé, avec la valeur en face de chaque ligne. |
| Mon Atelier | Web | 51 / 56 | À simplifier | « Personnaliser » : aperçu fixe, quatre catégories, grille. |
| Coaching, côté sportif | Web | 37 / 45 | À reconstruire | Une conversation, les séances proposées dans le Planning, le partage dans les Réglages. |
| Espace coach | Web | 37 / 45 | À reconstruire | Un tableau de sportifs avec leur tendance et la prochaine action, pensé pour l’ordinateur. |
| TITAN+ dans l’application | Web | 40 / 44 | À reconstruire | Un écran : quatre avantages, le prix, un bouton. |
| Assistance | Web | 41 / 47 | À simplifier | Dix questions, une recherche, un formulaire. |
| Toutes les fonctions | Web | 41 / 43 | À supprimer | Supprimer quand la nouvelle navigation est en place. Redirection vers l’Aide. |
| Hors ligne | Web | 67 | À simplifier | Garder le texte court et l’afficher en bandeau, sur les dernières données connues. |
| Page introuvable | Web | 68 | À conserver | Garder, mettre aux nouvelles couleurs. |
| Connexion | Web | 49 / 57 | À simplifier | Google, e-mail, mot de passe. Le reste en liens. |
| Création de compte | Web | 51 | À simplifier | Deux champs, une case, un bouton. Le nom se demande après. |
| Par quoi commences-tu ? | Web | 63 / 64 | À simplifier | Neuf sports, une recherche, un bouton. |
| Mot de passe oublié | Web | 70 | À conserver | Garder. |
| Recours | Web | 53 | À conserver | Garder, relier depuis l’Aide. |
| Accueil public | Site public | 51 / 58 | À reconstruire | Le produit réel dès le premier regard, un bouton. Conserver titres, balises et adresses. |
| Fonctionnalités | Site public | 44 / 49 | À simplifier | Six usages illustrés par des captures. |
| Les sports | Site public | 51 / 53 | À simplifier | Garder le contenu, ajouter les vraies icônes et une saisie d’exemple. |
| Pour les coachs | Site public | 49 / 54 | À simplifier | Montrer le tableau des sportifs. |
| Bien démarrer | Site public | 51 | À simplifier | Réduire à trois étapes illustrées. |
| Niveaux et XP | Site public | 44 / 49 | À simplifier | Garder comme référence, relier depuis l’Aide. |
| Nouveautés | Site public | 44 | À simplifier | Trois dernières versions, puis archives. |
| Guides par sport (6 pages) | Site public | 53 | À conserver | Garder textes, titres et adresses ; nouvelle mise en page et captures réelles. |
| Calcul du volume | Site public | 58 | À conserver | Garder. |
| Pages légales | Site public | 53 | À conserver | Garder le texte, changer l’habillage. |
| Supprimer mon compte | Site public | 53 | À conserver | Garder. |
| Bienvenue | Android et iOS | 70 | À simplifier | Un titre, une image, deux boutons. |
| Connexion | Android et iOS | 76 | À conserver | Garder. |
| Création de compte | Android et iOS | 73 | À conserver | Garder, demander le nom plus tard. |
| Par quoi commences-tu ? | Android et iOS | 65 | À simplifier | Même écran cible que le Web. |
| Visite guidée (4 étapes) | Android et iOS | 57 | À supprimer | Supprimer. |
| Bien démarrer (12 étapes) | Android et iOS | 43 | À supprimer | Supprimer. |
| QG | Android et iOS | 68 | À simplifier | Même structure cible que le Web. |
| QG, « Mon suivi personnel » ouvert | Android et iOS | 40 | À supprimer | Répartir ou retirer. |
| Séance (choix) | Android et iOS | 67 | À simplifier | Feuille commune avec le Web. |
| Saisie course | Android et iOS | 62 | À simplifier | Même écran cible. |
| Saisie musculation | Android et iOS | 56 | À reconstruire | Même tableau cible. |
| Sortie GPS, préparation | Android et iOS | 71 | À simplifier | Démarrer d’abord, réglages ensuite. |
| Résultat | Android et iOS | 52 | À reconstruire | Résultat, une phrase, XP et balise, un bouton. |
| Balise allumée | Android et iOS | 64 | À conserver | Garder l’idée, plein écran. |
| Mes parcours | Android et iOS | 58 | À simplifier | Accès par Séance et par Progrès. |
| Créer un parcours | Android et iOS | 51 | À reconstruire | Une carte plein écran. |
| Mes points | Android et iOS | 61 | À réorganiser | Une couche de la carte. |
| Envois en attente | Android et iOS | 73 | À conserver | Garder dans les Réglages. |
| Progrès, semaine | Android et iOS | 55 | À reconstruire | Même écran cible que le Web. |
| Progrès, tendances | Android et iOS | 45 | À reconstruire | Trois courbes par sport, pas douze. |
| Progrès, maîtrise | Android et iOS | 57 | À réorganiser | Un badge par sport dans le Profil. |
| Journal | Android et iOS | 70 | À conserver | Garder la liste. |
| Détail d’une séance | Android et iOS | 52 | À reconstruire | Même page cible que le Web. |
| Corriger une séance | Android et iOS | 67 | À conserver | Garder. |
| Records | Android et iOS | 52 | À reconstruire | Liste compacte. |
| Carrière | Android et iOS | 56 | À réorganiser | Période « Depuis le début ». |
| Objectifs | Android et iOS | 68 | À conserver | Garder, ajouter le reste à faire. |
| Semaine type | Android et iOS | 44 | À reconstruire | Même planning cible que le Web. |
| Mes pas | Android et iOS | 57 | À réorganiser | Une mesure des Statistiques ; la source dans les Réglages. |
| Rétro de l’année | Android et iOS | 59 | À simplifier | Accès par le Profil en fin d’année. |
| Aventure | Android et iOS | 64 | À simplifier | La carte à la place de l’illustration. |
| Un monde | Android et iOS | 53 | À reconstruire | Un seul compteur par mission. |
| Les Sentiers du Titan | Android et iOS | 55 | À réorganiser | Voir Aventure. |
| Amis | Android et iOS | 53 | À simplifier | Onglet Communauté, comme sur le Web. |
| Moments | Android et iOS | 57 | À simplifier | Devient l’entrée de l’onglet. |
| Défis | Android et iOS | 55 | À réorganiser | Ensemble, face à face, par lien. |
| Guilde | Android et iOS | 51 | À réorganiser | Un seul mot : club. |
| Profil | Android et iOS | 55 | À reconstruire | Même écran cible que le Web. |
| Atelier | Android et iOS | 65 | À simplifier | Aperçu fixe en haut. |
| Carte publique | Android et iOS | 70 | À conserver | Garder. |
| Réglages | Android et iOS | 70 | À conserver | Garder et rassembler ici ce que le Profil cache. |
| Compte | Android et iOS | 69 | À conserver | Garder. |
| Confidentialité | Android et iOS | 66 | À conserver | Garder. |
| Rappels | Android et iOS | 76 | À conserver | Garder, renommer Notifications. |
| Supprimer mon compte | Android et iOS | 69 | À conserver | Garder. |
| Mes sports | Android et iOS | 67 | À conserver | Garder. |
| Sources et capteurs | Android et iOS | 52 | À simplifier | Une liste avec un état par source. |
| Garmin | Android et iOS | 50 | À simplifier | N’apparaît que si la liaison fonctionne. |
| Importer mon historique | Android et iOS | 54 | À simplifier | Choisir un fichier, puis un résumé. |
| TITAN+ | Android et iOS | 56 | À reconstruire | Un écran. |
| Assistance | Android et iOS | 52 | À simplifier | Dix questions et un message. |
| Toutes les fonctions | Android et iOS | 43 | À supprimer | Supprimer. |
| TITAN sur le site | Android et iOS | 43 | À supprimer | Supprimer ; intégrer ou taire. |
| À propos | Android et iOS | 71 | À conserver | Garder, masquer « Règles métier ». |
| Informations légales | Android et iOS | 70 | À conserver | Garder. |
| Envoyer un retour | Android et iOS | 69 | À conserver | Garder, envoyer sans passer par l’e-mail. |

Note : téléphone / ordinateur quand les deux existent.

## 7. Conduite technique

### Web

Le site est du HTML statique, du CSS et du JavaScript sans cadre ni empaqueteur. **Garde ce choix** : il est rapide, il passe la politique de sécurité (`script-src 'self'`, aucun script dans la page) et il porte le référencement.

- `design/jetons.json` : source unique. `tools/build-jetons.mjs` (à créer) écrit `css/titan/jetons.css` et `mobile/src/theme/tokens.ts`.
- `css/titan/composants.css`, puis une feuille par famille : `accueil`, `seance`, `progres`, `planning`, `aventure`, `communaute`, `profil`, `coach`, `public`. Les 25 feuilles actuelles sortent des pages au fil des lots et sont supprimées en L10.
- `js/ui/` : composants (feuille, segments, champ mesure, curseur, semaine, crête, barres, ligne, message court, squelette) sans accès aux données. Reprends les fonctions `crete`, `barres` et `ligne` de `docs/human-design-iii/maquettes/ecrans.js`.
- `js/app/*` : chaque écran lit `TitanData` et les modules de `js/core/`, puis dessine avec `js/ui/`. Déplace le rendu, pas la logique.
- `js/textes/fr.js` : tous les textes des écrans Web connectés, qui restent **en français seulement**, comme aujourd’hui. Les pages publiques gardent leurs trois langues ; l’application native aussi. Traduire le Web connecté est un autre chantier : préparer un seul fichier de textes suffit.
- Chaque page charge seulement les scripts dont elle a besoin. Aujourd’hui une page connectée en charge une soixantaine.
- Boîtes de dialogue : `<dialog>` et `showModal()`, croix toujours visible. `closedby="any"` en complément là où il existe.
- Écrans complets : `history.pushState` à l’ouverture, `popstate` à la fermeture, position de défilement gardée par entrée.
- `tests/css-tokens.test.mjs` refuse une variable CSS non définie ; `tests/csp-inline*` refuse un script dans la page. Fais évoluer ces contrôles, ne les retire pas.
- `sw.js` : nouveau `CACHE_NAME`, liste de fichiers à jour. `manifest.json` et un seul `theme-color`, #090C10, dans toutes les pages.
- Pages publiques : modifie `tools/build-public-site.mjs`, `tools/build-public-i18n.mjs`, `tools/build-public-docs.mjs`, puis régénère. Ne modifie pas les pages produites à la main.

### Android et iOS

React Native et Expo, dossier `mobile/`. Navigation : React Navigation.

- `mobile/src/navigation/Tabs.tsx` contient déjà une variante à cinq entrées derrière `screens.nav_b1`. Pars d’elle, remets Progrès en deuxième position (elle y met Journal), change les libellés, retire l’ancienne.
- `mobile/app.config.ts` : garder `userInterfaceStyle: "dark"`, l’icône et l’écran de démarrage actuels.
- La crête et les graphiques en `react-native-svg`. Les feuilles et transitions par la pile native. Les animations restent sur le fil de l’interface.
- Garde `mobile/src/navigation/linking.ts` et tous les liens `titan://`.
- iOS : Dynamic Type, zones sûres, retour par le bord, feuilles à deux hauteurs. Android : retour prédictif, 48 dp, bord à bord, sélecteurs Material.
- Textes : `mobile/src/i18n/`, contrôlés par `npm run i18n:check`.
- `versionCode` strictement supérieur à la dernière version publiée.

### Données de démonstration

`tools/visual/fixture-connected.mjs` fournit une personne régulière. `docs/human-design-iii/outils/relever.mjs` en dérive déjà les profils nouveau, occasionnel, avancé et abonné ; fais-en un module partagé, puis ajoute un coach avec huit sportifs. Données inventées seulement, dates relatives au jour du test.

## 8. Ordre des travaux

Une application à moitié ancienne et à moitié nouvelle, avec deux navigations, serait pire que l’actuelle. Donc :

1. Tout se construit sur une **branche d’intégration** `design/hd3`, tirée de `main`. Une branche courte et une PR par lot, vers `design/hd3`.
   Aujourd’hui `.github/workflows/ci.yml` ne contrôle que les PR vers `main` : le premier geste de L0 est d’y ajouter `design/hd3` (branche et cible de PR). En plus, une **PR brouillon permanente** de `design/hd3` vers `main`, titrée « Ne pas fusionner », fait tourner le contrôle complet et le bouclier SEO, qui n’existe que pour `main`.
2. `main` continue de recevoir les corrections urgentes, reprises chaque semaine dans `design/hd3`.
3. Chaque lot a une **preview Netlify** que le propriétaire ouvre sur son téléphone : c’est celle de la PR brouillon. Vérifie dès L0 qu’elle se crée ; sinon, demande au propriétaire d’activer les previews de PR dans Netlify. La preview parle au vrai serveur : elle s’ouvre avec un compte de recette.
4. **Une seule mise en ligne Web**, quand L0 à L10 sont validés.
5. Retour arrière : republier dans Netlify le déploiement précédent. Le serveur n’ayant pas changé, rien d’autre à défaire.
6. Applications : piste interne, puis ouverture par paliers sur Google Play (10 %, 50 %, 100 %) ; TestFlight pour iOS. Le Web part en premier.

Un drapeau « ancienne / nouvelle interface » a été écarté : il ferait vivre deux jeux de styles, d’écrans et de tests pendant des mois.

| Étape | Lots | Peut commencer quand |
|---|---|---|
| 1 | L0 Fondations | D2 a une réponse |
| 2 | L1 Navigation et réglages | L0 est validé |
| 3 | L2 Séance ; L6 Communauté et L7 Profil peuvent avancer à côté | L1 est validé |
| 4 | L3 Progrès ; L5 Aventure ; L9 première partie (connexion, inscription, premier écran, gabarits publics) | L2 est validé |
| 5 | L4 Accueil et planning | L3 est validé |
| 6 | L8 Coaching | L4 est validé |
| 7 | L9 seconde partie : les vraies captures du produit sur le site public (PUB-01, PUB-05, PUB-07) | L8 est validé |
| 8 | L10 Finitions et publication | Tous les autres sont validés |

L’Accueil vient **après** Séance et Progrès : il ne fait que montrer leurs résultats.

- **L0 Fondations.** Jetons de la charte, composants, crête et graphiques, boîtes de dialogue et retour, règles d’écriture, contrôles automatiques. Dépend de : —. Réussi quand : Une page de démonstration montre chaque composant dans les six couleurs d’espace, sur Web, Android et iOS. Le contrôle automatique tourne sur les PR vers `design/hd3`. Les critères des problèmes DES se vérifient ici sur cette page, puis en L10 sur chaque écran.
- **L1 Navigation et réglages.** Cinq entrées partout, en-tête, colonne d’ordinateur, notifications, vrai écran Réglages, redirections des anciennes adresses. Dépend de : L0. Réussi quand : Depuis n’importe quel écran, le retour va là d’où l’on vient. Chaque ancienne adresse arrive au bon endroit.
- **L2 Séance.** Nouvelle séance, saisie de toutes les familles, en direct, résultat, balise allumée. Dépend de : L0, L1. Réussi quand : Refaire une séance : trois touchers. Première séance : cinq. Aucune saisie perdue.
- **L3 Progrès.** Séances, détail, statistiques, records, mesures, carrière fusionnée. Dépend de : L0, L1, L2. Réussi quand : La position de la liste est rendue au retour. Une phrase répond à « est-ce que je progresse ? ».
- **L4 Accueil et planning.** Accueil, semaine et mois, prévoir, objectifs, programmes. Dépend de : L2, L3. Réussi quand : Première action de l’Accueil : une séance. 1,5 écran au plus sur téléphone.
- **L5 Aventure.** Carte plein écran, mission, quêtes, balise, carnet, démarrage automatique. Dépend de : L2. Réussi quand : Un testeur dit ce qu’il doit faire ensuite en moins de cinq secondes.
- **L6 Communauté.** Fil, défis, clubs, amis, défi par lien. Dépend de : L1. Réussi quand : Inviter quelqu’un : trois touchers. Aucune règle de confidentialité changée.
- **L7 Profil, TITAN+ et aide.** Profil, personnalisation, carte publique, offre, aide et règles de calcul. Dépend de : L1. Réussi quand : L’offre tient sur un écran et le prix vient de la boutique.
- **L8 Coaching.** Mon coach, espace coach en tableau, programmes, messages. Dépend de : L0, L4. Réussi quand : Un coach voit en un écran qui a besoin de lui.
- **L9 Entrée et site public.** Accueil public, gabarits des guides, connexion, inscription, premier écran. Dépend de : L2, puis L8 pour les captures du site public. Réussi quand : Bouclier SEO vert. Le compte se propose après la première séance.
- **L10 Finitions et publication.** Suppressions, textes en trois langues, petits et grands écrans, parcours GPS, publicité, fiches des boutiques, mise en ligne. Dépend de : L1 à L9. Réussi quand : Contrôle final complet, accord écrit du propriétaire, mise en ligne.

## 9. Corrections à livrer, lot par lot

Chaque ligne est un problème constaté. « Validé quand » est le critère à prouver. Le détail (description, effet, cause, capture) est dans `docs/human-design-iii/03-registre-des-problemes.md` et `donnees/problemes.csv`.

### L0 Fondations

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| DES-03 | 1 | Illustrations, Toutes | Le tableau du monde garde trois places : l’Aventure, le haut de l’Accueil et l’entrée. Partout ailleurs : chiffres, tracés, crête. | Aucun paysage derrière un formulaire, une mesure de séance, une statistique ou un record. | css/ascension-app.css, css/one-seance-progres.css, mobile/src/components/ |
| DES-04 | 1 | Typographie, Toutes | Une échelle de huit tailles (12, 14, 16, 20, 28, 44, 72, 104), sept au plus par écran. | Le test existe en L0 et passe sur la page de démonstration ; en L10, au plus sept tailles calculées sur chaque écran. | css/*.css, mobile/src/components/Text.tsx |
| DES-06 | 1 | Mise en page, Toutes | Trois niveaux : un chiffre ou une action dominante, des sections, des lignes. | Test des trois secondes : le testeur nomme l’élément principal. | css/ascension-app.css, mobile/src/components/ |
| PLT-01 | 1 | Feuilles et retour, Web | Boîte de dialogue native ouverte en mode modal, bouton de fermeture visible, entrée d’historique pour les écrans complets. | Le retour ferme d’abord la feuille, sur Chrome Android et Safari iOS. | js/app/shell.js, js/app/journal.js, js/app/planifier.js, js/app/communaute.js |
| DES-01 | 2 | Couleurs, Toutes | Tenir la charte : une seule couleur d’accent par écran, celle de l’espace. Citron pour enregistrer, cyan pour la progression, ambre pour un record. Les couleurs de famille restent aux sports et aux graphiques. | En L0, sur la page de démonstration ; en L10, sur chaque écran : la couleur de l’espace, plus citron, cyan et ambre dans leur seul sens. | css/ascension.css, css/design-system.css, mobile/src/theme/tokens.ts, mobile/src/theme/space.tsx |
| DES-02 | 2 | Textes gris, Toutes | Garder le fond nuit. Tout texte secondaire en #AEB7BD, 14 px au moins ; le gris faible ne sert plus aux phrases. En séance, des chiffres de 44 px au moins. | Aucune phrase en gris faible (`--tx-3`, `tx3`) ; contraste d’au moins 6,5 pour tout texte secondaire. | css/ascension.css, mobile/src/theme/tokens.ts, mobile/src/components/Text.tsx |
| DES-05 | 2 | Feuilles de style, Web | Une feuille de jetons, une feuille de composants, une feuille par famille d’écrans. Retirer les anciennes à la bascule. | En L0, aucune couleur hors des jetons dans les nouvelles feuilles ; en L10, moins de 160 Ko au total et anciennes feuilles retirées. | css/ |
| DES-07 | 2 | Cartes, Toutes | L’espace sépare. Seul ce qui se touche a un fond. | En L0, sur la page de démonstration ; en L10, sur chaque écran : aucune carte dans une carte. | css/design-system.css, mobile/src/components/Card.tsx |
| DES-08 | 2 | Boutons, Toutes | Un bouton plein par écran, les autres discrets ou en icône. | Un seul bouton plein dans le contenu d’un écran ; la barre d’onglets et la colonne ne comptent pas. | css/design-system.css, mobile/src/components/Button.tsx |
| DES-09 | 2 | Étiquettes, Toutes | Supprimer. Le titre suffit. | Aucune étiquette au-dessus d’un titre. | css/ascension-app.css, js/app/*.js |
| DES-10 | 2 | Séparateurs, Toutes | Deux informations au plus par ligne, séparées par une virgule ou par l’alignement. | Deux informations au plus par ligne secondaire. | js/core/format.js, mobile/src/components/ |
| DES-11 | 2 | Icônes, Toutes | Icône seulement si elle remplace un mot ou identifie un sport. | Chaque icône seule a un nom accessible. | css/icons.css, js/app/icons.js |
| DES-12 | 2 | Animations, Toutes | Une animation marquante, la balise. Les autres durent moins de 200 ms et répondent à un geste. | Aucune animation ne bloque une action ; réduction des animations respectée. | css/signature.css, js/app/moment.js, mobile/src/components/ |
| PLT-07 | 2 | Langue, Web | Préparer les nouveaux textes dans un seul fichier par langue ; publier le français d’abord. | Aucun texte écrit en dur dans les nouveaux écrans. | js/app/ |
| DES-14 | 3 | Sélection, Toutes | Un seul composant de choix. | Un seul style de sélection. | css/design-system.css, mobile/src/components/Segmented.tsx |
| PLT-05 | 3 | Application installée, Web | Un seul #090C10 partout, y compris `background_color` et `theme_color` du manifeste. | Un test lit toutes les pages et le manifeste, et trouve une seule valeur. | manifest.json, `theme-color` de toutes les pages HTML et des gabarits publics |
| TXT-04 | 3 | Nombres, Toutes | Une seule règle : 2 h 24, 27,1 km, 5:11 /km. | Test de format commun aux deux applications. | js/core/format.js, mobile/src/core/ |

### L1 Navigation et réglages

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| NAV-01 | 0 | Menu « Plus », Web mobile | Supprimer ce menu. Chaque destination rejoint un onglet : Progrès, Planning (depuis l’Accueil) ou Profil. | Aucun bouton de menu sur téléphone. Les 16 parcours du document 06 se font avec les seuls éléments visibles. | js/app/shell-nav.js, js/app/shell.js |
| NAV-02 | 0 | Navigation, Toutes | Cinq onglets identiques partout : Accueil, Progrès, Séance, Aventure, Communauté. | Mêmes cinq libellés, même ordre, mêmes icônes sur les trois plateformes, et dans les trois langues de l’application native. Sur ordinateur, « Planning » s’ajoute dans la colonne : c’est la seule exception. | js/app/shell-nav.js, mobile/src/navigation/Tabs.tsx, mobile/src/i18n/messages/common.ts |
| NAV-03 | 0 | Réglages, Web | Créer un vrai écran Réglages à l’adresse /reglages. | Un toucher depuis le Profil ouvre un écran titré « Réglages », sans volet. /profile#preferences y conduit, par le code de la page Profil : un fragment n’arrive jamais au serveur. | js/app/profil.js, js/app/shell-nav.js, netlify.toml |
| NAV-04 | 1 | Menu latéral, Web ordinateur | Un bouton « Nouvelle séance », cinq entrées, et en bas l’espace coach, les réglages, le portrait. | La colonne contient le bouton, cinq entrées (Accueil, Planning, Progrès, Aventure, Communauté), Espace coach pour un coach, Réglages et le portrait, rien d’autre, entrée active visible sans survol. | js/app/shell-nav.js, css/ascension.css |
| NAV-05 | 1 | Progrès, Web | Une seule place : les segments Séances, Statistiques, Records de l’onglet Progrès. | Chaque écran a un seul chemin dans la navigation. | js/app/shell-nav.js, js/app/shell.js |
| NAV-06 | 1 | Progrès, Web | Onglet, barre et titre disent « Progrès ». La vue active est nommée par le segment. | Le libellé de l’onglet et le titre de l’écran sont identiques. | js/app/shell-nav.js, journal.html |
| NAV-07 | 1 | Navigation, Web | Nommer la vue « Statistiques ». | Un testeur à qui l’on demande « tes statistiques de course » y arrive en deux touchers sans hésiter. | js/app/shell-nav.js, js/app/semaine.js, stats.html |
| NAV-11 | 1 | Communauté, Android et iOS | Lui donner le cinquième onglet ; le Profil passe derrière le portrait. | Communauté atteinte en un toucher. | mobile/src/navigation/Tabs.tsx |
| NAV-13 | 1 | Toutes les pages, Web | Une cloche et un portrait. Le niveau vit dans l’Aventure et le Profil. | Deux cibles dans la barre du haut, 44 px chacune. | js/app/shell-nav.js, js/app/crest.js |
| PLT-02 | 1 | Navigation, iOS | Pile native, feuilles natives à demi-hauteur, retours haptiques iOS. | Recette sur iPhone réel : glissé retour, feuille, clavier, zones sûres. | mobile/src/navigation/RootNavigator.tsx, mobile/src/navigation/Tabs.tsx |
| NAV-14 | 2 | Coaching, Web | Un seul mot : « Mon coach » côté sportif, « Espace coach » côté coach. | Libellé du lien et titre de page identiques. | coaching.html, js/app/shell-nav.js |
| NAV-15 | 2 | Atelier, Web | « Personnaliser », depuis le portrait. L’adresse /boutique reste valable. | Un seul nom visible. | boutique.html, js/app/atelier.js, js/app/shell-nav.js |
| NAV-16 | 2 | Accueil, Web | Écrire « Accueil » partout. | Aucune occurrence de « QG » dans les textes affichés. | 404.html, js/core/directory.js, mobile/src/i18n/messages/common.ts |
| NAV-19 | 2 | Menu « Plus », Web mobile | Déplacer vers Réglages. | Plus de réglage dans la navigation. | js/app/shell-nav.js |
| NAV-20 | 2 | Toutes les pages, Web ordinateur | Deux gabarits seulement : lecture (720 px) et tableau de bord (1 160 px), centrés dans la zone utile. | Les titres de deux pages consécutives commencent au même pixel. | css/ascension.css, css/ascension-app.css |
| NAV-21 | 2 | Toutes les pages, Web tablette | Rail d’icônes à gauche dès 700 px, deux colonnes à partir de 1 000 px. | Rail visible de 700 à 1 099 px, aucune ligne de texte au-delà de 75 caractères. | js/app/shell-nav.js, css/ascension.css |
| NAV-24 | 2 | Notifications, Web | Une cloche avec un point, qui ouvre une liste courte avec l’action à droite. | Une demande d’ami reçue se traite en deux touchers depuis l’Accueil ou la Communauté. | js/app/shell-nav.js, netlify.toml, js/app/communaute.js |
| PRF-04 | 2 | Profil, Web ordinateur | Écran Réglages en deux colonnes : rubriques à gauche, contenu à droite. | Réglages complets dans 1440 × 900. | js/app/profil.js |
| PRF-06 | 2 | Réglages, Toutes | Un écran en quatre groupes : Mes sports, Application, Mes données, Compte. La valeur est lisible sur chaque ligne. | Tout réglage atteint en trois touchers depuis n’importe où. | mobile/src/screens/settings/SettingsScreen.tsx, js/app/profil.js |
| PRF-07 | 2 | Notifications, Web | Afficher seulement ce qui marche sur l’appareil utilisé. | Aucune mention d’un autre appareil dans les réglages. | js/app/profil.js |
| DES-13 | 3 | Écussons, Toutes | Écussons conservés dans le Carnet et le Profil seulement. | Écusson présent seulement dans le Carnet et le Profil. | js/app/crest.js, assets/ranks/ |

### L2 Séance

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| SEA-14 | 0 | LIVE, préparation, Web | Supprimer l’étape. « Démarrer » lance le chrono immédiatement ; les options sont dans une feuille facultative, avant le départ. | De l’Accueil au chrono qui tourne : trois touchers (Séance, sport, Démarrer) quand la dernière séance de ce sport était en direct, quatre sinon. | js/app/live.js, seance-live.html, js/core/live-prepare.js |
| SEA-15 | 0 | LIVE, en cours, Web mobile | Plein écran sans navigation, quatre mesures au plus sous le temps, trois boutons, arrêt par appui long. | Aucune barre de navigation pendant une séance. Chiffre principal lisible à deux mètres (64 px au moins). | js/app/live.js, js/app/shell-nav.js, css/live.css |
| SEA-01 | 1 | Nouvelle séance, Web | Une feuille unique : refaire, choisir un sport, importer. | Aucun onglet. Un sport habituel ouvert en deux touchers depuis n’importe où. | js/app/seance.js, js/app/shell-nav.js, training.html |
| SEA-02 | 1 | Nouvelle séance, Web | « Refaire » en premier, avec les valeurs de la dernière fois. | Enregistrer une séance identique : trois touchers. | js/app/seance.js |
| SEA-03 | 1 | Saisie, Web | Deux choix nets, « Déjà faite » et « En direct », avec sélection visible. | La sélection se voit en niveaux de gris. | js/app/seance.js, css/one-seance-progres.css |
| SEA-04 | 1 | Saisie, Web mobile | Le bouton d’enregistrement suit le formulaire et se fixe en bas sans texte d’accompagnement, avec l’espace réservé. | Aucun champ masqué à 360 × 640, clavier ouvert compris. | js/app/seance.js:1036, css/one-seance-progres.css |
| SEA-05 | 1 | Saisie, Web | Des boutons d’ajout « + Dénivelé », « + Fréquence cardiaque », « + Note ». Mémoriser ceux que la personne utilise. | Plafonds de la saisie course tenus : 35 mots, 14 commandes. | js/app/seance.js, js/core/sport-contracts.js, mobile/src/screens/session/SportMetricsEditor.tsx |
| SEA-06 | 1 | Saisie, Toutes | N’afficher la borne qu’en cas de dépassement, dans le message d’erreur. | Aucune borne visible au repos. | js/app/seance.js, mobile/src/screens/session/SportMetricsEditor.tsx |
| SEA-07 | 1 | Saisie musculation, Toutes | Une colonne « Dernière fois » par série ; un toucher la recopie. | Chaque série montre sa valeur précédente. Noter une série identique : un toucher. | js/app/seance.js, mobile/src/screens/session/ExerciseEditor.tsx |
| SEA-08 | 1 | Saisie musculation, Toutes | Cellules de 48 px, clavier décimal, valeur sélectionnée à l’ouverture. | Aucune cible sous 44 px (iOS et Web) ou 48 dp (Android). | css/one-seance-progres.css, mobile/src/screens/session/ExerciseEditor.tsx |
| SEA-16 | 1 | LIVE, Toutes | Aucun vocabulaire de jeu pendant l’effort. La progression s’affiche après. | Zéro terme hors glossaire sur les écrans d’effort. | js/core/live-voies.js, js/core/live-world.js, mobile/src/i18n/messages/live.ts |
| SEA-17 | 1 | LIVE, fin, Web | Même écran de résultat que toutes les séances ; sous une minute, proposer simplement de ne pas garder. | Un seul écran de résultat dans le produit. | js/core/live-engine.js:908, js/app/live.js |
| SEA-18 | 1 | LIVE, Web | Le LIVE est un mode de la saisie, pas une destination. | Aucun choix de sport répété. | js/app/live.js, js/app/seance.js |
| SEA-21 | 1 | Résultat, Toutes | Afficher d’abord la séance. L’XP arrive en bas du même écran. | Le premier chiffre vu est une mesure sportive. | mobile/src/screens/session/SessionResultScreen.tsx |
| SEA-22 | 1 | Résultat, Web | Parcours ou figure du sport, trois chiffres, une phrase, puis XP et balise. | XP annoncée et XP gagnée visibles, aucune image de décor. | js/app/seance.js, js/app/moment.js, css/one-seance-progres.css |
| SEA-23 | 1 | Résultat, Android et iOS | Un écran, un bouton « Terminer », un partage. | Tient dans un écran de 360 × 740. | mobile/src/screens/session/SessionResultScreen.tsx |
| SEA-24 | 1 | Résultat, Web | Un bouton principal. « Partager » en icône. La création de compte est une ligne pour les visiteurs. | Un seul bouton plein. | js/app/seance.js |
| ACS-03 | 2 | Grandes tailles de texte, iOS | En-tête compact, bouton au-dessus du clavier. | Trois champs visibles clavier ouvert, à 375 × 667. | mobile/src/screens/session/SessionFormScreen.tsx, mobile/src/components/ |
| ACS-04 | 2 | Musculation, Web | Tableau réel : une ligne par série, en-têtes de colonnes. | Contrôle axe sans violation, lecture vérifiée au lecteur d’écran. | js/app/seance.js |
| SEA-09 | 2 | Saisie musculation, Toutes | Cocher une série lance le repos ; le compte à rebours se fixe en bas avec −15 et +15 s. | Le minuteur reste visible quel que soit le défilement. | mobile/src/screens/session/SessionFormScreen.tsx, js/app/seance.js |
| SEA-10 | 2 | Saisie musculation, Android et iOS | Suggestions dans la recherche d’exercice, pas dans le formulaire. | La première série est visible sans défiler. | mobile/src/screens/session/ExerciseEditor.tsx |
| SEA-11 | 2 | Saisie escalade, Web | Un compteur par cotation (− 3 +), avec le total. | Noter dix blocs de trois cotations : moins de douze touchers. | js/app/seance.js, js/core/sports.js |
| SEA-12 | 2 | Saisie, Web ordinateur | Bouton à la fin de la colonne, touche Entrée active. | Le bouton est aligné avec le dernier champ. | css/one-seance-progres.css |
| SEA-13 | 2 | Saisie, Web | Un curseur de 1 à 10 qui nomme la valeur : facile, soutenu, très dur. | Une seule cible de 44 px de haut, utilisable au clavier. | js/app/seance.js, mobile/src/screens/session/SessionFormScreen.tsx |
| SEA-19 | 2 | LIVE, vue aventure, Toutes | Retirer du chemin principal. Conserver le moteur ; la progression de la balise se découvre au résultat. | Un seul affichage pendant la séance. | js/app/live.js:359, js/core/live-scene.js, mobile/src/screens/live/LivePanels.tsx |
| SEA-20 | 2 | Sortie GPS, Web | Un seul mode « En direct », avec le GPS quand le sport et l’appareil le permettent. | Une seule entrée pour une séance en direct. | js/app/sortie.js, js/core/gps-session.js, sortie.html |
| SEA-25 | 2 | Résultat, Toutes | Une phrase calculée par les comparaisons existantes ; silence complet s’il n’y a rien à dire. | Une phrase utile ou rien. | js/core/questions.js, js/app/seance.js, mobile/src/components/ComparisonCard.tsx |
| SEA-26 | 2 | Import, Web | Fichier d’abord, sport déduit, confirmation. | Import d’un GPX : trois touchers après l’ouverture. | js/app/seance.js:1298, js/core/gpx.js |
| SEA-27 | 2 | Import, Toutes | « Fichier GPX ». Le message d’erreur nomme le format refusé si on l’essaie. | Aucune liste de formats refusés au repos. | js/app/seance.js:477, mobile/src/i18n/messages/session.ts:436 |
| SEA-28 | 2 | Sports, Toutes | Huit sports pertinents, puis une recherche. | Un sport rare trouvé en tapant trois lettres. | js/app/sport-browser.js, mobile/src/screens/session/SportSheet.tsx |
| SEA-29 | 2 | Séance, Android et iOS | Feuille commune avec le Web. | Conforme à la maquette « Nouvelle séance ». | mobile/src/screens/session/RecordScreen.tsx |
| SEA-32 | 3 | Sortie GPS, Android et iOS | Expliquer dans la demande d’autorisation du système, une seule fois. | Bloc absent une fois l’autorisation donnée. | mobile/src/screens/session/GpsRecordScreen.tsx |
| SEA-33 | 3 | Saisie, Web | L’ordre des sports suit l’usage. Le favori se règle dans « Mes sports ». | Aucune icône sans effet visible. | js/app/seance.js |

### L3 Progrès

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| PRO-01 | 0 | Détail d’une séance, Web mobile | Donner au détail une vraie page et une vraie entrée d’historique ; restaurer la position au retour. | Ouvrir la 40e séance puis revenir : même séance à l’écran, au pixel près. Test automatisé. | js/app/journal.js:733, js/app/journal.js:745, js/app/sessions.js |
| PRO-02 | 0 | Statistiques, Web | Ces courbes deviennent l’écran Statistiques. | La première courbe est visible sans défiler ni ouvrir de volet. | js/app/semaine.js:496, js/app/analyses.js, js/core/questions.js |
| PRO-03 | 0 | Statistiques, Web | Trois courbes par sport et par période, chacune avec une phrase de réponse. | Plafonds des Statistiques tenus : 80 mots, 1,5 écran, 14 commandes avec le compte régulier. | js/app/semaine.js, js/app/week-plan-view.js, js/app/week-review-view.js, js/app/discipline-analysis-view.js, js/app/rapports.js |
| PRO-04 | 1 | Statistiques, Web | « 2 séances faites sur 4 prévues ». Le détail se voit dans le Planning. | Aucun des mots écart, à trancher, hors programme, non faite. | js/core/week-plan.js:466, js/app/week-plan-view.js, mobile/src/i18n/messages/progress.ts:426 |
| PRO-05 | 1 | Statistiques, Web | État vide court : un exemple de courbe grisée et « Encore une séance de course pour tracer ta première courbe ». | État vide en un écran, un bouton. | js/core/week-review.js:381, js/app/week-review-view.js |
| PRO-06 | 1 | Statistiques, Web | Une seule mention, au toucher de « Comparer » ou de « Bilan ». Regarder une période reste gratuit. | Une seule proposition d’abonnement par écran, déclenchée par un geste. | js/app/semaine.js, js/app/analyses.js |
| PRO-07 | 1 | Statistiques, Android et iOS | Barres depuis zéro ; courbes avec échelle affichée. | Aucun diagramme en barres dont l’axe ne part pas de zéro. | mobile/src/screens/progress/Questions.tsx, js/core/questions.js |
| PRO-08 | 1 | Statistiques, Android et iOS | Corriger le texte et retirer la mention de version de la règle. | Test : aucun texte rendu ne contient d’accolade. | mobile/src/i18n/messages/progress.ts:591, 1542, 2493 |
| PRO-09 | 1 | Statistiques, Android et iOS | Trois courbes choisies selon le sport ; « Autres mesures » mène au reste. | Au plus 2,5 écrans. | mobile/src/screens/progress/ProgressScreen.tsx, mobile/src/screens/progress/Questions.tsx |
| PRO-10 | 1 | Statistiques, Android et iOS | Progrès ne parle que de sport. | Aucun élément d’aventure dans Progrès. | mobile/src/screens/progress/ProgressScreen.tsx |
| PRO-16 | 1 | Détail d’une séance, Web | Tracé, dénivelé et découpage quand la donnée existe ; sinon la figure du sport et les chiffres. | Une séance avec tracé montre sa carte en premier. | js/app/journal.js, js/core/gpx-view.js, js/app/parcours.js, mobile/src/screens/session/SessionDetailScreen.tsx |
| PRO-17 | 1 | Détail d’une séance, Toutes | Une phrase (« Ta course la plus rapide sur cette distance depuis septembre ») ou rien. | Aucune phrase sur la méthode dans le détail d’une séance. | js/app/journal.js:674, js/app/journal.js:687, mobile/src/i18n/messages/progress.ts:218 |
| PRO-19 | 1 | Détail d’une séance, Web mobile | Une barre de trois actions, le reste dans un menu. | Aucune cible sous 44 px. | css/one-seance-progres.css, js/app/journal.js |
| PRO-24 | 1 | Records, Web | Le dernier record en grand, puis la liste du sport le plus pratiqué, avec un choix de sport en étiquettes. | Le premier record est visible sans défiler ; un seul filtre. | js/app/records.js, records.html |
| PRO-25 | 1 | Records, Toutes | Chaque ligne donne le gain ; une page simple montre la suite des records. | Gain visible sur chaque ligne, historique en un toucher. | js/app/records.js, js/core/progression.js, mobile/src/screens/progress/RecordsScreen.tsx |
| PRO-26 | 1 | Records, Toutes | Mettre en avant les temps sur distances déjà calculés quand ils existent. À défaut, afficher la ligne avec « Encore aucune course sur 5 km ». | Un coureur voit 5 km et 10 km en premier. Aucun nouveau calcul serveur. | js/app/records.js, js/core/progress.js, js/core/endurance.js |
| ACS-01 | 2 | Textes d’état, Toutes | Icône du sport, couleur en renfort. | Lecture possible en niveaux de gris. | js/app/journal.js, js/core/program-grid.js |
| ACS-02 | 2 | Graphiques, Toutes | La phrase de réponse sert de texte de remplacement ; « Voir les valeurs » ouvre un tableau. | Chaque graphique a un nom et un tableau. | js/app/analyses.js, mobile/src/screens/progress/Questions.tsx |
| NAV-23 | 2 | Navigation, Android et iOS | Trois segments, plus rien d’autre. | Un seul niveau de navigation interne. | mobile/src/screens/progress/ProgressScreen.tsx |
| PRO-11 | 2 | Statistiques, Web | Afficher le gain réel, ou rien s’il est nul. | Un record affiche toujours un gain strictement positif. | js/app/semaine.js, js/core/progress.js |
| PRO-12 | 2 | Statistiques, Toutes | Le sport et la période choisis restent actifs dans tout Progrès. | Filtre conservé entre les trois segments et au retour. | js/app/semaine.js, js/app/records.js, js/app/journal.js, js/app/vues.js |
| PRO-13 | 2 | Statistiques, Toutes | Le titre est la réponse : « Tu cours plus : 18 km par semaine, contre 13 cet été ». | Chaque courbe a une phrase de réponse de 12 mots au plus. | js/core/questions.js, mobile/src/screens/progress/Questions.tsx |
| PRO-14 | 2 | Graphiques, Toutes | Barres pour les quantités, lignes pour les allures, crête pour l’assiduité. Le programme reste une seule fois, dans les Statistiques, avec un titre qui répond. | Quatre formes de graphiques dans tout le produit ; un seul programme. | js/core/program-grid.js, js/app/program.js, mobile/src/components/ProgramGrid.tsx |
| PRO-15 | 2 | Statistiques, Web | Une icône « Partager » qui propose la semaine, le mois ou l’année. | Un seul point d’entrée pour partager une période. | js/app/rapports.js, js/core/month-report.js, mobile/src/screens/progress/RetroScreen.tsx |
| PRO-18 | 2 | Détail d’une séance, Toutes | Ne commenter que ce qui progresse ou reste stable ; montrer le chiffre sans adjectif dans les autres cas. | Aucun adjectif négatif sur une performance. | js/app/discipline-analysis-view.js:16, js/core/discipline-analysis.js:494, js/core/progression.js:606 |
| PRO-20 | 2 | Détail d’une séance, Web mobile | Actions en haut à droite. | Actions visibles à l’ouverture. | js/app/journal.js |
| PRO-21 | 2 | Détail d’une séance, Android et iOS | Même barre que le Web. | Aucun bouton pleine largeur dans le détail. | mobile/src/screens/session/SessionDetailScreen.tsx |
| PRO-22 | 2 | Détail d’une séance, Toutes | « +886 XP ». | Aucune occurrence de serveur ou officiel dans les textes affichés. | js/app/journal.js:525, mobile/src/i18n/messages/session.ts:604 |
| PRO-23 | 2 | Détail d’une séance, Android et iOS | Le garder dans le rapport envoyé à l’assistance, pas à l’écran. | Aucun identifiant technique visible. | mobile/src/screens/session/SessionDetailScreen.tsx |
| PRO-27 | 2 | Records, Web | La date suffit. | Aucun badge répété plus de deux fois sur un écran. | js/app/records.js:80 |
| PRO-28 | 2 | Records, Web | L’icône du sport et le chiffre. | Aucune illustration d’aventure dans Progrès. | js/app/records.js, css/carriere.css |
| PRO-29 | 2 | Records, Android et iOS | Liste compacte, 64 px par ligne. | Au moins six records visibles. | mobile/src/screens/progress/RecordsScreen.tsx |
| PRO-30 | 2 | Carrière, Toutes | Période « Depuis le début » des Statistiques. L’adresse /carriere y mène. | Aucune donnée perdue, un écran en moins. | js/app/carriere.js, mobile/src/screens/progress/CareerScreen.tsx |
| PRO-31 | 2 | Carrière, Web | Une page « Comment sont calculés les chiffres » dans l’Aide. | Aucun paragraphe de méthode dans Progrès. | js/app/carriere.js, js/core/career.js |
| PRO-32 | 2 | Maîtrise, Android et iOS | Supprimer le titre. La régularité par sport apparaît dans le Profil. | Terme absent de l’interface. | js/core/progress.js:354, mobile/src/screens/progress/ProgressScreen.tsx |
| PRO-33 | 2 | Journal, Web | Supprimer ces conseils. | Aucune bannière d’astuce. | js/app/hints.js:35, js/app/coaching.js |
| PRO-37 | 2 | Mes pas, Toutes | Une mesure parmi les Statistiques ; les sources dans Réglages. | Accès aux pas en deux touchers depuis Progrès. | mobile/src/screens/steps/StepsScreen.tsx, js/app/pas.js |
| PRO-34 | 3 | Journal, Web | Exports dans Réglages, « Mes données ». Accord au singulier. | Aucun export dans Progrès. | js/app/journal.js:409 |
| PRO-35 | 3 | Journal, calendrier, Web | Toute la hauteur de la semaine est tactile, sept colonnes de 48 px. | Aucune cible sous 44 px. | css/one-seance-progres.css |
| PRO-36 | 3 | Journal, Android et iOS | Un filtre de sport. Archives et parcours dans le menu de l’écran. | Une seule rangée de filtres. | mobile/src/screens/progress/JournalScreen.tsx |

### L4 Accueil et planning

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| ACC-01 | 0 | Accueil, Web | Montrer la séance prévue aujourd’hui avec « Démarrer » et « Déjà fait », sinon « Refaire » la séance habituelle. | Le premier bouton visible sans défiler lance ou enregistre une séance. | js/app/qg.js, js/core/progress.js:452 |
| ACC-02 | 1 | Accueil, Web | 1,4 écran : semaine, séance du jour, un objectif, une ligne d’aventure, deux séances, une nouvelle d’ami. | Plafonds de l’Accueil tenus : 120 mots, 1,5 écran, 22 commandes à 390 × 844. | js/app/qg.js, aujourdhui.html |
| ACC-03 | 1 | Accueil, Web | Une seule représentation : la crête et les sept jours. | Une seule occurrence de la semaine. | js/app/qg.js, js/core/program-grid.js |
| ACC-04 | 1 | Accueil, Web | Une ligne d’objectif, avec ce qu’il reste à faire. | Un objectif affiché une fois. | js/app/qg.js |
| ACC-05 | 1 | Accueil, Web | Retirer ces volets. Une suggestion qui demande une explication est reformulée ou supprimée. | Aucun « Pourquoi ? » dans l’application. | js/app/qg.js:70, js/app/qg.js:246 |
| ACC-06 | 1 | Accueil, Web | Répartir : quête commune et binôme dans Défis, saison supprimée du chemin principal, pas dans les Statistiques. | Aucun volet sur l’Accueil. | js/app/qg.js:425, js/app/rendez-vous.js, js/app/quete-commune.js, js/app/binome.js, js/app/saison.js, js/app/objectif-mondial.js, js/app/pas.js |
| ACC-07 | 1 | Accueil, Web | Une seule source pour l’état de l’aventure, la même que l’écran Aventure. | L’Accueil et l’Aventure citent toujours la même balise. Test automatisé. | js/app/qg.js:240, js/app/aventure.js, js/core/adventure-campaigns.js |
| ACC-08 | 1 | Accueil, Web ordinateur | Deux colonnes : semaine et séances à gauche, aujourd’hui et aventure à droite. | Tout l’Accueil tient dans 1440 × 900. | js/app/qg.js, css/ascension-app.css |
| ACC-09 | 1 | Accueil, une séance, Web | État « première séance » : premier sommet de la crête, une phrase, la suite proposée. | Avec une séance, l’Accueil tient en un écran et ne répète aucun chiffre. | js/app/qg.js, js/app/onboarding.js:202 |
| ACC-10 | 1 | Accueil, Web | Ne jamais afficher un zéro d’assiduité. Attendre deux semaines d’historique. | Aucun compteur à zéro présenté comme un résultat. | js/app/qg.js:142 |
| PLA-01 | 1 | Planning, Web | La semaine d’abord. Le programme et l’objectif en deux lignes. Les scénarios partent dans l’éditeur de programme. | Les sept jours tiennent sur le premier écran. | js/app/prevoir.js, js/app/planifier.js, js/app/block-scenario-view.js, js/app/training-block-view.js |
| PLA-02 | 1 | Planning, Web | Mêmes tuiles de sport que « Nouvelle séance ». | Prévoir une séance : quatre touchers depuis l’Accueil. | js/app/planifier.js, css/ascension-app.css |
| PLA-03 | 1 | Planning, Web | Le Planning montre le fait et le prévu sur la même ligne. | Une seule vue du prévu et du fait. | js/app/week-plan-view.js, js/app/semaine.js:434 |
| PLA-04 | 1 | Planning vide, Web | Sept jours vides, un bouton, et trois programmes prêts à l’emploi. | État vide en un écran. | js/app/prevoir.js |
| ACC-11 | 2 | Accueil, Web | « 2 jours sur 4 » en grand, l’objectif étant réglable. | Compris par un testeur sans explication. | js/app/moment.js:127, js/core/progress.js:504, mobile/src/i18n/messages/settings.ts:197 |
| ACC-12 | 2 | Accueil, Web | Ne plus lister les records sur l’Accueil : ils sont fêtés dans le résultat et rangés dans Progrès. | Aucun record sans valeur. | js/app/qg.js |
| ACC-13 | 2 | Accueil, Web | N’afficher les pas que s’il y a une source active. | Ligne absente sans source de pas. | js/app/pas.js:173 |
| ACC-14 | 2 | Accueil, Web | Déplacer dans l’Aide. | Aucune règle de calcul sur l’Accueil. | js/app/qg.js:186 |
| ACC-15 | 2 | Accueil, Web | Un titre court : le jour. L’image devient un bandeau assombri qui porte déjà le chiffre de la semaine. | Le premier chiffre utile est visible à moins de 150 px du haut. | aujourdhui.html, js/app/qg.js |
| ACC-16 | 2 | Accueil, avancé, Web | La crête porte l’historique ; la phrase de comparaison s’appuie sur douze mois quand ils existent. | Trois états de l’Accueil définis et capturés : première séance, régulier, ancien. | js/app/qg.js |
| ACC-17 | 2 | Accueil, Android et iOS | Un seul bouton citron dans un bloc sombre ; la semaine en tête. | Même hiérarchie que la maquette « Accueil Android ». | mobile/src/screens/home/HomeScreen.tsx |
| ACC-18 | 2 | Accueil, Android et iOS | Supprimer le volet. L’écho d’il y a un an devient une ligne occasionnelle de l’Accueil ; le reste part ou disparaît. | Aucun volet sur l’Accueil natif. | mobile/src/screens/home/HomeScreen.tsx, mobile/src/components/HabitCards.tsx, mobile/src/components/TodayStrip.tsx, mobile/src/components/MemoryCard.tsx |
| ACC-19 | 2 | Accueil, Android et iOS | Les pas vont dans les Statistiques. | Aucun bloc de pas au-dessus des séances. | mobile/src/screens/home/HomeScreen.tsx |
| NAV-17 | 2 | Vocabulaire, Toutes | « Planning » partout. | Glossaire du document 04 respecté, contrôlé par un test de vocabulaire. | js/app/prevoir.js, js/app/planifier.js, mobile/src/i18n/messages/progress.ts |
| PLA-05 | 2 | Programme, Web | Trois questions : quel sport, quelle date, combien de fois par semaine. Le reste se règle ensuite. | Un programme créé en moins d’une minute. | js/app/training-block-view.js, js/core/training-block.js |
| PLA-06 | 2 | Planning, Toutes | « Déplacée ? » avec deux choix : reporter ou ignorer. Rien si la personne ne touche pas. | Une séance manquée ne produit aucun message. | mobile/src/screens/progress/PlanScreen.tsx, js/app/week-plan-view.js |
| PLA-07 | 2 | Planning, Toutes | Bilan facultatif, accessible le lundi seulement, en une ligne. | La semaine en cours est toujours en haut. | mobile/src/screens/progress/PlanScreen.tsx, js/app/week-review-view.js |
| PLA-08 | 2 | Objectifs, Web | Composant « choix » unique, sélection pleine. | Sélection visible en niveaux de gris. | js/app/objectifs.js, css/ascension-app.css |
| PLA-09 | 2 | Objectifs, Toutes | « Encore 28 km en 8 jours : deux sorties comme d’habitude ». | Chaque objectif actif affiche un reste à faire concret. | js/app/objectifs.js, js/core/progress.js, mobile/src/screens/progress/GoalsScreen.tsx |
| PLA-12 | 2 | Planning, Web ordinateur | Vue Mois par défaut sur ordinateur, glisser une séance d’un jour à l’autre. | Mois entier visible en 1440 × 900 ; déplacement possible au clavier. | js/app/prevoir.js, js/app/planifier.js |
| ACC-20 | 3 | Accueil, chargement, Android et iOS | Squelette sans texte. | Aucun texte provisoire pendant le chargement. | mobile/src/screens/home/HomeScreen.tsx |
| ACC-21 | 3 | Accueil, Web | N’afficher un état que s’il y a un problème. | Aucun message quand tout est à jour. | js/core/sync-state.js, js/app/qg.js |
| PLA-10 | 3 | Objectifs, Web | Supprimer. | Aucune règle d’XP dans les objectifs. | js/app/objectifs.js:228 |
| PLA-11 | 3 | Objectifs, Web | Proposer selon le sport principal. | Première suggestion dans le sport le plus pratiqué. | js/app/objectifs.js |

### L5 Aventure

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| AVE-01 | 0 | Aventure, Web | La carte, une mission, un bouton. Vocabulaire réduit à neuf mots. | Un testeur explique en une phrase quoi faire ensuite, en moins de cinq secondes. | js/app/aventure.js, js/app/aventure-rpg.js, js/app/aventure-chroniques.js, js/app/aventure-indices.js, js/app/journey.js, adventure.html |
| AVE-02 | 1 | Aventure, Web | L’aventure commence toute seule, sans choix ni règle à lire. | Aucune action nécessaire pour démarrer. Règle serveur inchangée : seul le moment de l’appel existant change (voir la spécification de l’Aventure). | js/app/aventure.js:149, js/core/adventure-campaigns.js |
| AVE-03 | 1 | Aventure, Web | Démarrer la campagne juste avant l’envoi de la première séance, ou à la première ouverture de l’onglet si elle vient avant. | Une première séance datée du jour allume la première balise. Datée d’hier, elle s’enregistre normalement et le résultat ne parle pas de balise. | js/app/onboarding.js, js/app/aventure.js, js/core/adventure-campaigns.js |
| AVE-04 | 1 | Aventure, Web | Carte plein écran, que l’on déplace du doigt. La mission est une feuille posée dessus. | La carte occupe au moins 60 % de l’écran. | js/app/aventure.js, css/one-aventure-live.css, mobile/src/screens/adventure/AdventureScreen.tsx |
| AVE-05 | 1 | Aventure, Web | Un seul compteur, en jours de sport comme le serveur : « Encore 1 jour de sport ». | Chaque mission s’exprime en nombre de séances ou de minutes restantes. | js/app/aventure.js:285, js/core/adventure-effort.js |
| AVE-06 | 1 | Quêtes, Web | Trois quêtes par semaine au plus, toutes accomplies par des séances normales. | Trois quêtes visibles au maximum. Les autres restent actives sans être listées. | js/app/quetes-periodiques.js, js/app/quete-commune.js, js/core/periodic-quests.js, js/core/campaign-quests.js |
| AVE-07 | 1 | Balise, Toutes | Le même moment plein écran partout, une fois, passé d’un toucher. | Moment joué sur les trois plateformes, respecte la réduction des animations. | js/app/aventure.js, js/app/moment.js, mobile/src/screens/adventure/WorldScreen.tsx |
| AVE-08 | 2 | Aventure, Web | Les lieux des sentiers se posent sur la même carte. | Une seule carte. | js/app/aventure.js, js/core/journey.js, mobile/src/screens/adventure/SentiersScreen.tsx |
| AVE-09 | 2 | Sentiers, Android et iOS | Montrer la prochaine découverte seulement. | Aucun total supérieur à ce qui est faisable en un mois. | mobile/src/screens/adventure/SentiersScreen.tsx |
| AVE-10 | 2 | Aventure, Android et iOS | La balise s’allume dans l’écran de résultat de la séance qui l’a gagnée. | Aucune récompense en attente après la fermeture du résultat. | mobile/src/screens/adventure/AdventureScreen.tsx, mobile/src/screens/session/SessionResultScreen.tsx |
| AVE-11 | 2 | Un monde, Android et iOS | Un compteur principal, les conditions secondaires en une ligne. | Un seul compteur visible par mission. | mobile/src/screens/adventure/WorldScreen.tsx, js/core/adventure-guardian.js |
| AVE-12 | 2 | Carnet, Web | Balises allumées, date, séance qui les a allumées, texte de l’histoire. | Aucune condition dans le carnet. | js/app/aventure-chroniques.js, js/core/adventure-chronicles.js |
| AVE-13 | 2 | Aventure, Toutes | Une phrase d’histoire de 20 mots au plus par chapitre, une consigne de 10 mots. | Aucune mention d’XP, de crédits ou de disponibilité dans les textes d’histoire. | js/app/aventure.js:241, mobile/src/i18n/messages/adventure.ts:36 |
| AVE-14 | 2 | Aventure, Web ordinateur | Carte à gauche, mission et quêtes à droite, sans défilement. | Aucun vide de plus de 160 px dans la zone utile. | css/one-aventure-live.css, js/app/aventure.js |
| AVE-15 | 2 | Niveaux, Toutes | Garder niveau, grade, XP, crédits, insignes. Les autres restent calculées mais ne s’affichent plus. | Cinq notions de progression au maximum dans les textes. | js/core/progression.js, js/core/titles.js, js/app/profil.js, mobile/src/screens/progress/ProgressScreen.tsx |
| NAV-18 | 2 | Aventure, Toutes | Garder les noms affichés sur la carte et corriger les autres textes, sans toucher aux identifiants. | Un test compare tous les noms de mondes au glossaire. | js/core/adventure-chronicles.js:19, js/core/adventure-rpg.js:6, js/core/adventure-quests.js:39, js/core/gps-session.js:186, js/renaissance-catalog.js:144 |
| AVE-17 | 3 | Aventure, Web | Un bouton « Changer de monde » avec les mondes ouverts, puis les suivants en silhouette. | Bandeau absent de l’écran principal. | js/app/aventure.js |
| AVE-18 | 3 | Aventure, Toutes | Zone tactile de 44 px autour de chaque repère, étiquette du seul repère actif. | Aucune zone tactile sous 44 px ni chevauchement à 320 px. | css/one-aventure-live.css, js/app/aventure.js |

### L6 Communauté

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| COM-01 | 0 | Communauté, Web | Trois vues courtes : Fil, Défis, Clubs. Les amis ont leur page. | Plafonds de la Communauté tenus par vue : 90 mots, 1,2 écran, 16 commandes. | js/app/communaute.js, js/app/communaute-extras.js, social.html, css/one-communaute.css |
| COM-02 | 1 | Communauté, Web | Fusionner en trois : Fil, Défis (ensemble, face à face, par lien), Clubs. Factions, panthéon et votes sortent du chemin principal. | Trois mots suffisent à décrire la communauté. Aucune donnée supprimée. | js/app/duels.js, js/app/binome.js, js/app/cordee.js, js/app/clubs.js, js/app/factions.js, js/app/pantheon.js, js/app/consultations.js |
| COM-03 | 1 | Communauté, Web mobile | Une feuille d’invitation : lien, code, contacts. | Inviter : trois touchers depuis l’Accueil, aucune position perdue. | js/app/communaute.js:899 |
| COM-04 | 1 | Communauté, Web mobile | Segments avec une vraie vue par segment. | Chaque segment a son adresse et son état. | js/app/communaute.js |
| COM-05 | 1 | Communauté sans ami, Web | Un écran : inviter quelqu’un, rejoindre un défi ouvert. | État vide en un écran, deux actions. | js/app/communaute.js |
| COM-06 | 1 | Fil, Web | Le fil devient l’entrée : portrait, sport, titre, ligne de détail, bravo. Au partage, la ligne de détail est préremplie avec les chiffres de la séance. Tracé, photo et réponse demanderaient une évolution du serveur : hors de cette version. | Le premier contenu visible vient d’une personne. | js/app/communaute.js, js/app/moment.js, mobile/src/screens/community/CommunityScreen.tsx |
| COM-07 | 2 | Défis, Web | « Le plus de temps », « Le plus de jours », « Une distance ». Durée : 7, 14 ou 30 jours. | Lancer un défi à un ami : cinq touchers. | js/app/communaute.js, js/app/duels.js |
| COM-08 | 2 | Amis, Web | Un lien « Ce que mes amis voient » vers la Confidentialité. | Aucun paragraphe dans la liste d’amis. | js/app/communaute.js |
| COM-09 | 2 | Classements, Toutes | La liste d’amis porte le classement existant (régularité et progrès, sur accord de chacun). Le Panthéon, qui est une galerie de distinctions et non un classement, devient une ligne du Carnet. | Un seul classement, entre amis, avec son accord et son calcul actuels. Aucun rang mondial. | js/app/classement.js, js/app/pantheon.js |
| COM-10 | 2 | Clubs, Toutes | Deux objets, deux noms simples dans la même vue : « Ton équipe » (l’ancienne guilde : discussion, membres, effort de la semaine) et « Tes clubs » (annonces des responsables, membres invisibles entre eux). | Aucune occurrence de « guilde » dans l’interface. Un membre de club ne voit jamais un autre membre. | js/app/clubs.js, js/app/communaute.js, mobile/src/screens/community/CommunityScreen.tsx |
| COM-11 | 2 | Clubs, Toutes | Un fil de messages. La durée de conservation est dite dans les réglages de l’équipe. | Aucune règle au-dessus du champ de message. | mobile/src/screens/community/CommunityScreen.tsx, js/app/clubs.js |
| COM-12 | 2 | Défis, Android et iOS | « 31 personnes, un tiers du chemin » et un bouton. | Deux nombres au plus par défi. | mobile/src/screens/community/CommunityScreen.tsx, js/app/objectif-mondial.js |
| COM-13 | 2 | Communauté, Web ordinateur | Fil au centre, amis et défis en colonne étroite. | Une colonne principale de 640 px. | css/one-communaute.css, js/app/communaute.js |
| COM-14 | 2 | Communauté, visiteur, Web | Une phrase, un bouton. Rien d’autre. | Un écran, un bouton. | js/app/communaute.js |
| COM-15 | 3 | Fil, Toutes | « Bravo » partout. | Même mot, même icône. | mobile/src/screens/community/CommunityScreen.tsx, js/app/communaute.js |
| COM-16 | 3 | Défi par lien, Web | « Ce défi est terminé. » et « Découvrir TITAN ». | Un visiteur a toujours une suite logique. | js/app/defi.js, defi.html |
| COM-17 | 3 | Défi par lien, Web | Afficher le prénom si la personne qui invite l’a permis. Vérifier d’abord la règle serveur. | Prénom visible, ou statu quo si la règle serveur l’interdit. | js/app/defi.js |

### L7 Profil, TITAN+ et aide

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| ABO-01 | 1 | TITAN+, Web | Dans l’application : un écran, quatre avantages, le prix, un bouton. La page publique garde le détail pour le référencement. | Un écran, 80 mots au plus. | titan-plus.html, js/app/atelier.js, mobile/src/screens/settings/TitanPlusScreen.tsx |
| ABO-02 | 1 | TITAN+, Toutes | Montrer l’avantage principal en image : deux périodes côte à côte, jusqu’à 26 semaines, au-dessus de la crête de l’année. | Une phrase au plus sur l’équité, en bas. | mobile/src/screens/settings/TitanPlusScreen.tsx, titan-plus.html |
| PRF-01 | 1 | Profil, Web | Portrait, année, vitrine, puis quatre lignes : Mon coach, Personnaliser, Carte publique, TITAN+. Les réglages sont derrière la roue, en haut à droite. | Un écran, 11 commandes au plus. | js/app/profil.js, profile.html, css/one-profil-atelier.css |
| PRF-02 | 1 | Profil, Web | Une entrée par destination. | Aucun doublon. | js/app/profil.js |
| PRF-03 | 1 | Profil, Android et iOS | Même Profil que le Web, réglages dans leur écran. | Aucun volet dans le Profil. | mobile/src/screens/profile/ProfileScreen.tsx, mobile/src/screens/settings/SettingsScreen.tsx |
| ABO-03 | 2 | TITAN+, Web | Le bouton dit où l’on va : « Continuer sur Google Play ». Sur iPhone, seulement ce qui est réellement disponible. | Le bouton principal mène toujours à une action possible sur l’appareil. | titan-plus.html, js/app/atelier.js |
| ABO-04 | 2 | TITAN+, Toutes | Dans Statistiques, la comparaison avec la période d’avant est ouverte et affichée par défaut ; les bilans détaillés sont en un toucher ; aucune publicité ; la mention TITAN+ est discrète. | Capture gratuite et capture abonnée différentes sur Statistiques. | js/app/semaine.js, js/app/analyses.js, js/app/profil.js |
| AID-01 | 2 | Assistance, Web | Recherche, dix questions, un bouton « Nous écrire ». | Un seul bouton de contact, deux écrans au plus. | service.html, js/app/assistance.js, js/app/support-report.js:14 |
| AVE-16 | 2 | Avatars, Toutes | Portrait en grand dans le Profil et dans Personnaliser. | Portrait de 88 px dans le Profil, de 160 px au moins dans Personnaliser. | js/app/profil.js, js/app/atelier.js |
| PRF-05 | 2 | Profil, Toutes | « Mon année » : la crête sur douze mois et trois chiffres. | Crête de l’année visible à l’ouverture. | js/app/profil.js, js/core/program-grid.js |
| PRF-08 | 2 | Personnaliser, Web | Aperçu fixe en haut, quatre catégories, grille à deux ou trois colonnes. | L’aperçu reste visible pendant le choix. | js/app/atelier.js, boutique.html |
| PRF-09 | 2 | Personnaliser, Web | L’image, puis une seule mention : prix, niveau requis ou coche. | Une ligne de texte par objet. | js/app/atelier.js |
| PRF-10 | 3 | Personnaliser, Web | Retirer. | Aucune liste de négations. | js/app/atelier.js:516 |
| PRF-11 | 3 | Carte publique, Toutes | Aperçu en direct au-dessus des interrupteurs. | Aperçu et réglages sur le même écran. | js/app/card.js, mobile/src/screens/profile/PublicCardScreen.tsx, js/app/athlete.js |

### L8 Coaching

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| COA-01 | 1 | Coaching, sportif, Web | Conversation, prochaine séance proposée, bouton « Ajouter au planning ». | Dernier message et prochaine séance visibles sans défiler. | js/app/coaching.js, coaching.html, mobile/src/screens/community/CoachFollows.tsx |
| COA-02 | 1 | Espace coach, Web ordinateur | Un tableau : sportif, douze semaines en crête, cette semaine, prévu, dernière séance, action. | Cinq sportifs comparés sans défiler. Tri par « à voir d’abord ». | js/app/coaching.js, js/app/coach-tools.js, js/app/coach-groups.js, js/app/coach-programs.js, js/app/coach-cycle.js |
| COA-03 | 2 | Espace coach, Web | Phrases accordées, dates locales, « effort » au lieu de sRPE. | Aucun « (s) », « UTC » ou « sRPE » dans les textes. | js/app/coaching.js:422, js/app/coaching.js:981, js/app/coaching.js:989 |
| COA-04 | 2 | Coaching, sportif, Web | Un choix simple à l’acceptation (« Mes séances » ou « Mes séances et mon ressenti »), le détail dans Confidentialité. | Accepter un coach : trois touchers. | js/app/coaching.js, mobile/src/screens/settings/PrivacyScreen.tsx |
| COA-05 | 2 | Espace coach, Android et iOS | Sur téléphone : liste des sportifs et conversation. Les programmes se font sur grand écran, et c’est dit simplement. | Répondre à un sportif depuis le téléphone. | mobile/src/screens/community/CoachScreen.tsx |
| COA-06 | 2 | Coaching sans coach, Web | « Mon coach » dans le Profil ; l’espace coach n’apparaît qu’aux coachs. | Entrée absente de la navigation principale. | js/app/shell-nav.js, js/app/profil.js |
| COA-07 | 3 | Espace coach, Web | Trois onglets : Sportifs, Programmes, Messages. | Trois onglets au plus. | js/app/coach-programs.js, js/app/coach-cycle.js, js/app/coach-groups.js |

### L9 Entrée et site public

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| ENT-01 | 1 | Connexion, Web | Google, e-mail et mot de passe, bouton. Deux liens en dessous. | Un écran, 40 mots. | js/app/auth.js, login.html, css/one-entree.css |
| NAV-12 | 1 | Première utilisation, Android et iOS | Supprimer la visite et le guide. L’interface doit se suffire ; l’Aide répond au reste. | Aucune visite guidée. Première séance enregistrée en 7 touchers au plus après l’ouverture. | mobile/src/screens/auth/TourScreen.tsx, mobile/src/screens/settings/GuideScreen.tsx, mobile/src/lib/tour.ts |
| PUB-01 | 1 | Accueil public, Site public | Deux vrais écrans du produit dès l’ouverture, la crête en signature. | Le produit est visible sans défiler à 390 et 1440 px. | tools/build-public-site.mjs, index.html, css/public.css |
| PUB-02 | 1 | Accueil public, Site public | Un bouton citron « Noter ma première séance », Google Play en second. | Un seul bouton plein dans le contenu d’un écran ; la barre d’onglets et la colonne ne comptent pas. | tools/build-public-site.mjs |
| ABO-05 | 2 | Publicité, Android et iOS | Vérifier sur la version du Play Store quel texte s’affiche ; ne rien promettre à l’accueil. | Aucune mention « sans publicité » hors de l’offre TITAN+. | mobile/src/screens/auth/WelcomeScreen.tsx:53, mobile/src/screens/auth/SignupScreen.tsx:91, mobile/src/i18n/messages/settings.ts:49, mobile/src/ads/iosAdIds.ts |
| AID-02 | 2 | Assistance, Android et iOS | Questions, puis contact. | Aucune visite guidée. | mobile/src/screens/settings/HelpScreen.tsx |
| ENT-02 | 2 | Création de compte, Web | E-mail, mot de passe, une case d’accord. Le nom se demande après la première séance. | Deux champs et une case. | js/app/auth.js, login.html |
| ENT-03 | 2 | Par quoi commences-tu ?, Web | Neuf sports, une recherche. Le compte se propose après la première séance. | Aucun paragraphe. | js/app/onboarding.js, onboarding.html |
| ENT-04 | 2 | Première visite, Web mobile | Bandeau de deux lignes, refus et acceptation de même poids, qui ne recouvre jamais le bouton principal. | Bouton principal visible bandeau affiché, à 360 × 640. Règles de consentement inchangées. | js/ga4-consent.js:203, css/public.css |
| ENT-05 | 2 | Bienvenue, Android et iOS | Une image de montagne, « Tous tes sports, un seul carnet », deux boutons. | 20 mots au plus. | mobile/src/screens/auth/WelcomeScreen.tsx |
| ENT-06 | 2 | Bienvenue, iOS | Réduire la largeur du titre ou autoriser la césure correcte ; tester à AX5 dans les trois langues. | Aucun mot coupé à la plus grande taille, en trois langues. | mobile/src/screens/auth/WelcomeScreen.tsx, mobile/src/components/Text.tsx |
| PUB-03 | 2 | Accueil public, Site public | Quatre sections : le produit, tes sports, l’aventure, les questions. Conserver les textes utiles au référencement plus bas ou sur leurs pages. | Trois écrans et demi au plus. Contrôle SEO vert ou approbation justifiée. | tools/build-public-site.mjs, tools/seo/manifest.json |
| PUB-04 | 2 | Toutes les pages publiques, Site public | Trois gabarits distincts : vitrine, guide, texte légal. | Trois gabarits, chacun avec une image réelle du produit. | tools/build-public-docs.mjs, tools/build-public-site.mjs, css/public.css |
| PUB-05 | 2 | Fonctionnalités, Site public | Six usages montrés par des captures : noter, comprendre, prévoir, partir à l’aventure, partager, être coaché. | Six sections illustrées. | tools/build-public-site.mjs, fonctionnalites.html |
| PUB-06 | 2 | Pied de page, Site public | « Gérer la mesure d’audience ». | Libellé explicite. | js/ga4-consent.js, tools/build-public-site.mjs |
| PUB-07 | 2 | Pour les coachs, Site public | Capture du tableau des sportifs. | Une capture réelle de l’espace coach. | tools/build-public-site.mjs, pour-les-coachs.html |
| ENT-07 | 3 | Création de compte, Web | « Crée ton compte pour garder ta course de 5 km ». | Le contexte est rappelé. | js/app/auth.js |
| NAV-25 | 3 | Toutes les pages, Web mobile | Recentrer lors de la refonte de l’en-tête public. | Icône centrée au pixel près. | css/public.css |
| NAV-26 | 3 | Pied de page, Web | Page d’erreur sans pied de page. | Page introuvable visible en un seul écran. | 404.html, css/public.css |
| PUB-08 | 3 | Pied de page, Site public | Quatre groupes de quatre liens. Garder tous les liens attendus par le contrôle SEO. | Liens internes : pas de baisse de plus de 30 % sans approbation. | tools/build-public-site.mjs |
| PUB-09 | 3 | Langue, Site public | Dans le pied de page et dans le menu, avec la balise de langue conservée. | Sélecteur absent du premier écran, liens hreflang inchangés. | tools/build-public-i18n.mjs |

### L10 Finitions et publication

| N° | P | Où | À faire | Validé quand | Fichiers |
|---|---|---|---|---|---|
| NAV-08 | 1 | Toutes les fonctions, Web | Supprimer la page. /fonctions redirige vers l’Aide. | Adresse redirigée, aucun lien restant. | fonctions.html, js/app/fonctions.js, js/core/directory.js, netlify.toml |
| NAV-09 | 1 | Toutes les fonctions, Android et iOS | Supprimer l’écran. | Écran et route retirés, liens profonds redirigés vers l’Aide. | mobile/src/screens/settings/FonctionsScreen.tsx, mobile/src/navigation/RootNavigator.tsx |
| NAV-10 | 1 | TITAN sur le site, Android et iOS | Supprimer l’écran. Intégrer la comparaison et le planning ; ouvrir l’espace coach sur le site depuis la seule ligne « Espace coach ». | Aucun écran ne présente l’application comme moins complète que le site. | mobile/src/screens/settings/WebHubScreen.tsx |
| TXT-01 | 1 | Ton, Toutes | Règle d’écriture : dire ce qui s’est passé et ce qu’on peut faire. Les règles vont dans l’Aide. | Texte affiché divisé par trois sur les dix écrans principaux. | js/app/, js/core/, mobile/src/i18n/messages/ |
| NAV-22 | 2 | Petits téléphones, Web mobile | Autoriser deux lignes, supprimer l’information secondaire en dessous de 360 px. | Aucune troncature de chiffre à 320 px. | css/ascension-app.css |
| PLT-03 | 2 | Navigation, Android | Activer et vérifier sur un appareil Android récent. | Aperçu de l’écran précédent pendant le geste. | mobile/app.config.ts, mobile/src/navigation/RootNavigator.tsx |
| PLT-04 | 2 | Tablette, iOS | Hors périmètre de la première version. Vérifier seulement que l’écran agrandi reste utilisable. | Décision consignée. | mobile/app.config.ts:82 |
| PLT-06 | 2 | Unités et langue, Toutes | Retirer la phrase ; relire les textes réduits de la nouvelle interface dans les trois langues. | Application native : trois langues complètes, contrôle i18n vert. Pages publiques : trois langues, comme aujourd’hui. Écrans Web connectés : français, comme aujourd’hui. | mobile/src/i18n/messages/settings.ts, tools/build-public-i18n.mjs |
| SEA-30 | 2 | Créer un parcours, Android et iOS | Une carte plein écran où l’on pose les points. | Créer une boucle de trois points sans saisir de coordonnées. | mobile/src/screens/session/RoutePlannerScreen.tsx |
| TXT-02 | 2 | Titres, Toutes | Un titre. Pas de sous-titre s’il n’ajoute rien. | Aucun sous-titre redondant sur les écrans principaux. | js/app/, mobile/src/i18n/messages/ |
| TXT-03 | 2 | Slogans, Toutes | Aucun slogan après la connexion. | Aucun slogan dans l’application. | mobile/src/i18n/messages/, js/app/moment.js |
| AID-03 | 3 | Envoyer un retour, Android et iOS | Garder tant que le service n’existe pas, avec une phrase courte. Prévoir l’envoi direct plus tard. | Une phrase au plus. | mobile/src/screens/settings/FeedbackScreen.tsx |
| AID-04 | 3 | Hors ligne, Web | Un bandeau « Hors ligne, tes séances seront envoyées plus tard » sur l’écran courant. | Enregistrer une séance hors ligne sans quitter son écran. | network-error.html, sw.js, js/core/sync-state.js |
| PRF-12 | 3 | À propos, Android et iOS | Garder la version seule. | Une ligne : version. | mobile/src/screens/settings/AboutScreen.tsx |
| PUB-10 | 3 | Fiche Play Store, Android | Refaire les six images avec l’interface livrée. | Images identiques à la version publiée. | mobile/docs/play-store/, tools/play-screenshots.mjs |
| SEA-31 | 3 | Mes points, Android et iOS | Une couche de la carte des parcours. | Points visibles sur la carte. | mobile/src/screens/session/PlacesScreen.tsx, mobile/src/screens/session/RoutesScreen.tsx |

## 10. Vérifier

### Regarder, à chaque lot

1. Construis (`node tools/build-public.mjs`), sers (`node tools/serve-public.mjs 4173`), coupe les hôtes externes, connecte un profil simulé.
2. Capture chaque écran touché : 360, 390, 412, 834, 1440 px ; quatre profils ; quatre états. Densité 2.
3. **Ouvre chaque image.** Pour chacune, écris une ligne : où va l’œil, quelle est l’action, ce qu’on peut encore retirer.
4. Mets l’image à côté de la maquette. Corrige les écarts d’alignement, de taille et de texte.
5. Refais le parcours du lot en ne touchant que ce qui est visible, sans taper d’adresse. Compte les touchers. `docs/human-design-iii/outils/piloter.mjs` le fait geste par geste et garde la trace.
6. Application : émulateur Android et simulateur iOS par `android-native.yml` et `ios-native.yml`. Un aperçu Web ne prouve pas un écran natif : dis toujours lequel tu as regardé.

Ne déclare jamais un écran vérifié si tu ne l’as pas vu.

### Parcours à réussir

| Parcours | Touchers au plus |
|---|---|
| Enregistrer sa première séance, depuis l’accueil public | 5 |
| Refaire une séance habituelle | 3 |
| Partir en direct | 3 si la dernière séance de ce sport était en direct, sinon 4 |
| Retrouver une séance d’il y a six mois | 4 |
| Savoir si l’on progresse en course | 2, puis choix du sport |
| Voir ses records | 2 |
| Créer un objectif | 3 |
| Prévoir une séance | 4 |
| Comprendre quoi faire dans l’aventure | 1 |
| Inviter quelqu’un | 3 |
| Lancer un défi | 5 |
| Voir l’offre TITAN+ | 2 |
| Changer de langue | 4 |

Ces nombres font foi. On compte depuis l’Accueil, sauf la première séance ; taper un chiffre ou du texte ne compte pas. Les 16 parcours détaillés sont dans `docs/human-design-iii/06-parcours-utilisateurs.md`.

### Commandes

| Quand | Commande |
|---|---|
| À chaque PR | `pnpm run verify` (types, tests, construction, audit, contrôle de publication) |
| Parcours du lot | `node tools/build-public.mjs && node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=1 tests/e2e/<parcours>.e2e.mjs`. Sans l’option `--import`, le bandeau de consentement cache le bas des pages |
| Fin de lot | `pnpm run test:e2e` (45 minutes à 1 heure ; ne reconstruis pas `dist/` pendant ce temps) |
| Référencement | `node tools/seo-guard.mjs` et `node tools/seo-render.mjs`, options dans `docs/seo/SEO_GUARD.md` |
| Application | dans `mobile/` : `npm run typecheck`, `npm test`, `npm run i18n:check`, `npm run ios:preflight` |
| Base | `pnpm run test:db` : doit rester inchangé et vert |

| Niveau | Action |
|---|---|
| Calculs et contrats | Gardés tels quels. Un nombre, un seuil ou une règle modifié est une alerte. Une phrase française changée dans `js/core/*` est permise : on met alors à jour la phrase attendue du test (par exemple `tests/fixtures/week-plan-v172.expected.json`), jamais ses nombres, et on recopie vers le natif avec `mobile/scripts/sync-web-core.mjs` |
| Styles | `tests/css-tokens.test.mjs` ne lit que `css/*.css` : l’étendre à `css/titan/`. Nouveau contrôle : aucune couleur, taille ou rayon hors des jetons ; plus de `<details>` ni de `<select>` de sport dans l’application |
| Textes | Nouveau contrôle : liste exacte des expressions interdites, avec ses exceptions, dans le document 04, « Vocabulaire » ; douze mots par phrase |
| Parcours Web | Réécrits lot par lot avec des repères stables (`role`, nom accessible, `data-test`), plus jamais une classe CSS. Un parcours n’est supprimé que si sa fonction l’est, et c’est écrit dans la PR |
| Images de référence | Une planche par écran et profil, rejouée par `tools/visual/capture.mjs` étendu |
| Natif | Tests jest existants, parcours Maestro existants mis à jour, captures sur émulateur Android et simulateur iOS par la CI (`android-native.yml`, `ios-native.yml`) |
| Vrais appareils | Un Android d’entrée de gamme, un Android récent, un petit iPhone, un iPhone récent, avant la publication |
| Personnes | Cinq sportifs qui ne connaissent pas TITAN, cinq tâches, sans aide. Seuil : quatre sur cinq réussissent chaque tâche |

Les cinq tâches : noter une course d’hier ; retrouver ta plus longue sortie ; dire si tu progresses ; prévoir une séance jeudi ; inviter quelqu’un.

## 11. Mettre en ligne

Rien dans cette section ne se fait sans un accord écrit du propriétaire, **action par action**.

1. `design/hd3` à jour de `main`, CI verte, preview Netlify validée par le propriétaire sur téléphone et ordinateur.
2. PR vers `main` avec les captures avant et après, la cartographie cochée, la liste des approbations SEO. Accord écrit, fusion.
3. Une fusion **ne publie pas** à elle seule. Suis les cinq gestes de `docs/DEPLOYMENT.md` : tests verts sur ce commit, son numéro dans `TITAN_APPROVED_RELEASE_SHA`, construction par Netlify, sonde avec `expect_commit`, et « Publish deploy » sur la version précédente en cas de problème. Le workflow « Aperçu Netlify (jamais la production) » ne publie rien.
4. Le workflow attend que `/build-info.json` annonce le bon commit, puis contrôle les pages critiques.
5. Contrôle toi-même en production, avec un compte de recette : connexion, une séance, Progrès, Aventure, abonnement affiché, installation neuve, mise à jour depuis l’ancienne version du site installé. Consigne ces appels.
6. En cas d’échec de connexion, d’enregistrement ou d’envoi : republie dans Netlify le déploiement précédent. Aucune donnée à restaurer, le serveur n’a pas changé.
7. Applications après le Web : piste interne Google Play et TestFlight, essai sur vrais appareils, puis 10 %, 50 %, 100 %. Nouvelles images de boutique faites avec l’interface livrée.
8. Quatorze jours de suivi : erreurs client, envois en échec, premières séances, pages indexées.

## 12. Terminé, c’est

1. Les 11 problèmes P0 et les 78 P1 sont fermés, chacun avec sa preuve. Les P2 et P3 non faits sont listés avec leur raison.
2. Les cinq entrées portent le même nom, dans le même ordre, sur Web, Android et iOS. Seule exception : « Planning » s’ajoute dans la colonne de l’ordinateur.
3. Chaque ligne de la table « Où va chaque fonction » est cochée. Aucune fonction perdue.
4. Les plafonds de mots, de hauteur et de commandes sont tenus.
5. Les parcours de la section 10 tiennent leur nombre de touchers.
6. Tous les écrans ont été regardés aux cinq largeurs, et aucun ne sort de la charte : fond, couleur de l’espace, trois largeurs d’Archivo, rayons.
7. Zéro violation axe, texte à 200 % sans coupure, lecture VoiceOver et TalkBack des écrans racines, de la saisie et du résultat.
8. Aucune couleur, taille ou rayon hors des jetons. Aucun volet, aucune carte imbriquée, aucune étiquette au-dessus d’un titre dans l’application.
9. `pnpm run verify` et la suite complète des parcours sont verts, sans test désactivé.
10. Tests de calcul, de base et de sécurité verts, sans un nombre ni une règle modifiés ; seules des phrases affichées ont pu changer. Aucune migration.
11. Bouclier SEO vert. Adresses, canoniques et contenus référencés conservés.
12. Pas plus d’appels au serveur qu’avant, mesuré par les outils de budget.
13. Quatre personnes sur cinq qui ne connaissent pas TITAN réussissent les cinq tâches : noter une course d’hier, retrouver leur plus longue sortie, dire si elles progressent, prévoir une séance jeudi, inviter quelqu’un. Si tu ne peux pas organiser ce test, dis-le ; ne le remplace pas par ton propre avis.

## 13. Travailler et rendre compte

- Tiens `docs/human-design-iii/RECONSTRUCTION.md` : lot, état, décisions, écarts avec les maquettes, reste à faire. Quelqu’un doit pouvoir reprendre à ta place.
- Une seule tête décide de la direction visuelle. Des aides peuvent coder ou tester ; elles n’inventent pas de style.
- Une PR par lot, avec : ce qui change pour la personne, captures avant et après, problèmes fermés, résultats des tests, ce qui n’a pas été vérifié.
- Parle au propriétaire en français simple. Dis ce que tu as vu, pas ce que tu supposes.
- Si une contrainte technique dégrade l’expérience, cherche une autre technique avant de changer l’expérience. Si tu dois t’écarter de ce document, écris pourquoi et montre les deux versions.

Commence par vérifier la réponse à D2, crée `design/hd3`, puis ouvre le lot L0.
