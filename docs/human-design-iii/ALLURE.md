# F39 : redonner une vraie allure

Choix du propriétaire, le 28/12/2026 : la mise en page « Grand air », la vue 3D des sorties, et un seul mode, sombre, au cyan
de TITAN (« on garde le cyan, j'ai jamais validé un mode clair »). Le code
vit sur `claude/f39-allure`. Les règles de dessin sont dans `DESIGN.md`, parties 1 à 4 ; les valeurs dans `design/jetons.json`.

## Habiller un nouvel écran

Pour toute mission qui ajoute un écran, une feuille ou une rangée. `DESIGN.md` dit le détail ; ceci suffit pour bien partir.

**D'abord, dans cet ordre.** Qu'est-ce que la personne vient voir ? Le mettre en haut, en grand : un chiffre, un nom, un dessin de sa séance. Que
vient-elle faire ? Un seul bouton plein. Le reste va en dessous, en rangées, ou derrière un geste.

**La couleur.** Un seul mode, sombre. Fond `--fond`, surface posée dessus `--creux`, texte `--encre`, second texte `--encre-2`.

| Couleur | Elle dit | Jamais |
|---|---|---|
| Cyan (`--espace`, `--sur-espace` dessus) | le geste principal, l'onglet où l'on est, une progression, un tracé, une pastille « nouveau » | une phrase, un titre, un fond de page |
| Ambre (`--ambre`, `--ambre-creux`) | un record, et rien d'autre : son chiffre et sa montagne, jamais tout l'écran | une offre, une alerte |
| Teintes de sport (`--teinte-…`, traits `--endurance`, `--force`…) | la famille d'un sport, derrière son signe | un décor |
| `--ok`, `--attention`, `--erreur` | un état, toujours avec un mot | une humeur |

Aucune couleur, taille ni arrondi écrits à la main : la valeur vient de `design/jetons.json`, puis `node tools/build-jetons.mjs`.

**La place.** Marge de 20 px, 32 px entre deux parties, 12 px entre un titre et son contenu. Une liste est faite de rangées séparées d'un trait, à même
le fond. Une surface `--creux` ne sert qu'à un objet qu'on ouvre, qu'on règle ou qu'on déplace ; jamais une carte dans une carte, ni un cadre autour
d'un cadre. Sur ordinateur, l'écran a deux colonnes ou une image large : une colonne étroite au milieu d'un vide est à recomposer.

**Les mots.** Un titre d'une ligne, un détail d'une ligne, pas de paragraphe qui explique l'écran. Une seule police, titres en 600. Un chiffre porte son unité en
plus petit et son nom dessous. Trois langues, texte à 200 %, 320 px : rien ne se coupe, rien ne se chevauche.

**Les pièces existent déjà.** Site : `TitanUI` dans `js/ui/` (`bouton`, `rangee`, `chiffre`, `barre`, `segments`, `feuille`, `interrupteur`, `vide`, `bandeau`),
styles dans `css/titan/composants.css`. Application : `mobile/src/ui/` (`Txt`, `Figure`, `Button`, `ListRow`, `Section`, `ScreenHead`, `LocalSheet`, `Empty`,
`Panne`). Une séance se montre avec `js/app/publication.js` ou `components/Publication.tsx` : sa carte s'il y a un tracé, sinon son dessin
(`js/core/image-seance.js`) : séries, longueurs, voies, minutes. Une distance sans tracé n'a pas de dessin, la case de couleur du sport suffit. Les
courbes de niveau n'existent qu'à un endroit, l'Accueil du premier jour ; ailleurs, un écran sans rien à montrer prend le relief calculé (`tools/relief/`). La carte et la 3D ne se chargent qu'au moment où on les voit ou les demande.

**Ce qui faisait lourd et ne revient pas.** L'image peinte en bandeau, la rangée de montagnes en décor, les dégradés et les lueurs, le petit texte au-dessus d'un titre, les
pastilles d'état partout, les blocs sombres empilés, deux boutons pleins côte à côte.
Une exception, choisie par le propriétaire : la crête du plan de F20. Elle montre une montée vers une date, elle reste.

**Avant de rendre l'écran.** Le regarder à 320, 390 et 1440 px, à 200 %, plein, vide, en panne et sans réseau. Compter boutons, blocs et mots, avant et après.
Puis l'ajouter à la liste ci-dessous et rejouer `tests/e2e/regles-ecrans.e2e.mjs`, `sombre.e2e.mjs` et `acces-ecrans.e2e.mjs`.

## La liste des écrans

« Socle » : couleurs, lettres, navigation, listes, chiffres et graphiques. « Refait » : l'écran a été recomposé, regardé
à 320 px, avec un texte à 200 %, vide et plein. Aucun écran ne reste au socle à la fin.

| Écran | Site | Application | Socle | Refait |
|---|---|---|---|---|
| Accueil, plein, sans tracé, premier jour | `/aujourdhui` | `home/` | ✓ | ✓ |
| Communauté : fil, défis, clubs, amis, un défi, un club | `/social`, `/defi` | `community/`, `commune/` | ✓ | ✓ |
| La même séance (F18) : reçue, en cours, envoyée, choisir son sport | `/social?vue=defis` | `commune/Memes` | ✓ | ✓ ; le sentier choisi par le propriétaire reste |
| Trouvailles et compagnon (F25), et leur scène de fin de séance | `/adventure#trouvailles` | `trouvailles/` | ✓ | ✓ ; la page de papier clair est devenue sombre |
| Détail d'une séance, carte et vue 3D | `/journal?seance=` | `session/SessionDetailScreen`, `CarteSortie` | ✓ | ✓ |
| Partager : image ou amis, le tracé, « Ton partage » (F41) | `share.js`, `traces-amis.js` | `session/ChoixPartage`, `PartageTrace` | ✓ | ✓ |
| Séances, calendrier | `/journal` | `progress/JournalScreen`, `Calendrier` | ✓ | ✓ |
| Statistiques, analyse, laboratoire | `/stats` | `progress/` | ✓ | ✓ |
| Records, un record | `/records` | `progress/RecordsScreen`, `RecordPageScreen` | ✓ | ✓ |
| Objectifs, avec la crête du plan (F20) | `/objectifs` | `planning/ObjectifsScreen`, `CretePlan` | ✓ | ✓ |
| Planning, prévoir, programmes, modèles | `/prevoir` | `planning/`, `modeles/` | ✓ | ✓ |
| Nouvelle séance, saisie, résultat | `/training` | `session/` | ✓ | ✓ |
| En direct, sortie GPS, itinéraires | `/seance-live`, `/sortie` | `live/`, `session/GpsRecordScreen`, `RoutesScreen` | ✓ | ✓ |
| Profil, fiche publique, rétrospective | `/profile`, `/athlete` | `profile/`, `share/` | ✓ | ✓ |
| Atelier | `/boutique` | `profile/AtelierScreen` | ✓ | ✓ |
| Réglages, zones privées, exports, aide | `/reglages` | `settings/` | ✓ | ✓ |
| Mon carnet, sa page de lecture, son réimport (F21) | `/reglages#exporter`, `/lire-mon-carnet` | `settings/MonCarnetScreen`, `CarnetImport` | ✓ | ✓ |
| Notifications | `/notifications` | `inbox/` | ✓ | ✓ |
| Mon coach, Espace coach | `/coaching` | `community/Coach*`, `MyCoachScreen` | ✓ | ✓ |
| TITAN+ | `/titan-plus` | `settings/` | ✓ | ✓ |
| Porte de l'Aventure (le jeu appartient à une autre session) | `/adventure` | `adventure/` | ✓ | ✓ ; relief calculé et cyan. Les portraits, les gardiens et la rencontre attendent la finition visuelle |
| Bienvenue, connexion, inscription, mot de passe | `/login`, `/onboarding`, `/update-password` | `auth/` | ✓ | ✓ |
| Erreur réseau, page introuvable, recours | `/network-error`, `/404`, `/recours` | `ui/Panne` | ✓ | ✓ |
| Administration | `/admin`, `/dynamic-page` | sans objet | ✓ | ✓ |
| Pages publiques, en français, anglais et allemand | racine, `en/`, `de/` | sans objet | ✓ | ✓ |

## Où sont passées les choses

| Avant | Maintenant |
|---|---|
| Portrait en haut à droite d'un téléphone | En haut à gauche, avant le titre ; toujours vers le Profil |
| Mon carnet : le contenu du fichier, le sceau, « Lire un carnet », « Garder la page de lecture » | Derrière « En savoir plus », sous le bouton. Un carnet sans sceau le dit sans rien ouvrir |
| Statistiques, Records, Objectifs, Défis, Clubs, Amis, Atelier : deux gestes sur ordinateur | Un raccourci chacun dans la colonne |
| Rangée de montagnes, « crête » | Barres fines, même lecture au doigt et au clavier, même tableau pour un lecteur d'écran |
| Accueil : image peinte, puis rangée de montagnes au téléphone | La dernière séance, avec sa carte ou son dessin. Les semaines passées s'ouvrent en touchant le temps de la semaine, vers Statistiques |
| Ordinateur : rangée d'onglets de Progrès et de Communauté, « Tout voir » de l'Accueil | La colonne, qui porte déjà ces liens ; au téléphone, rien ne change |
| Communauté : « Voir les précédents » | La suite arrive en descendant ; « Voir la suite » reste au bout |
| Accueil : deux rangées « Dernières séances » au téléphone | La plus récente est racontée en grand, la suivante garde sa rangée |
| Communauté : « Voir les N » à côté du titre de la semaine | Le dernier rond, « Tous », à la suite des visages |
| Communauté : « Bravo », bouton sous le partage | Au bout de la ligne des mesures ; même geste, même compte |
| Partager une sortie depuis sa page : une image, rien d'autre | L'image, ou « Montrer à mes amis », comme après une séance (F41, derrière son drapeau) |
| Application, Fil : « Répondre », « Encourager », « Proposer une séance » dans trois cadres, sur deux lignes | Une ligne de mots, comme sur le site ; la cible garde sa taille. À 320 px ou en grand texte, elle passe à la ligne (F41) |
| Feuille de partage : dessin en petit, tout en bas, sous deux réglages | La même image que dans le Fil, juste sous « Montrer le tracé » ; trois phrases de moins (F41) |
| Séance : la note, tout en bas | Sous le titre, avant les mesures |
| Séance : kilomètres en points | Des barres ; le plus rapide porte l'accent, la montée est écrite à côté |
| Application, Profil : le personnage et le niveau sous le nom | Sous les séances et l'année ; mêmes gestes, mêmes feuilles. Confirmé par le propriétaire le 29/12/2026 : rien ne passe au-dessus des séances |
| Accueil : une rangée pour le personnage, une pour les trouvailles, une pour le hameau | Une seule, celle dont la suite est la plus proche (F25) ; les autres sont dans l'Aventure |
| Trouvailles : la page de papier, ses intercalaires, les ombres sombres | Les trouvailles à même le fond sombre, les onglets d'un écran ; ce qui reste à trouver est une ombre grise où le relief se lit ; une page finie porte une coche |
| Page d'un objectif, sur ordinateur : les séances comptées sous la courbe ou la crête, un tiers de l'écran vide | À droite, en colonne, comme sur l'Accueil |
| Trouvailles : « Chaque journée active t'en rapproche… » | Retirée : chaque rangée de « La prochaine » dit déjà combien et avec quel sport |
| La même séance, à l'envoi : « Chacun choisit son sport… » | Dite une fois, sur la rangée qui ouvre l'envoi ; la personne invitée la lit toujours en entier |
| Profil : partage, cloche et réglages dans une barre | Sur la couverture, qui montre les dernières sorties |
| Profil : « Mon année », nombres en bas de page | Les nombres sous le nom, la rangée de semaines sous les séances |
| Réglages : une seconde liste de rubriques à côté de la première | Retirée : les titres des groupes suffisent |
| Objectifs vides : quatre lignes | Quatre tuiles, même geste |
| En direct, avant de partir : mesures à zéro en gris | Le sport et le temps à zéro, puis la dernière séance du sport : trois mesures et son dessin ; sur ordinateur, elle est à côté |
| Distance sans tracé : barres, puis ruban droit | Rien : le ruban se prenait pour un parcours. Les mesures et la case de couleur du sport suffisent |
| Records : le gain en grand, « 5 km » et « 10 km » vides | La marque en grand, en ambre, le gain en petit ; une distance jamais courue ne s'affiche pas |
| Records : une boucle personnelle en tête | Elle se lit depuis la séance qui l'a battue, avec sa page ; en tête et en liste, seulement une distance connue, la plus longue sortie ou une charge |
| Statistiques, une ou deux séances : un graphique d'exemple | Leurs vraies barres et la place des suivantes en pointillé ; l'exemple reste pour un carnet vide, et le mot « Exemple » se lit |
| Communauté sans compte ou sans ami : courbes de niveau | Un partage d'exemple, marqué « Exemple, personne inventée », puis un seul geste |
| Ordinateur, séance sans carte : « Partager » et « … » posés sur le contenu | Au bout de la ligne du titre |
| « Balise allumée » par-dessus le résultat, sur un paysage peint | Le résultat se ferme d'abord ; l'insigne en grand sur le relief calculé, une phrase, un bouton |
| Cadres, cartes, ambiances et portraits de la boutique | Rien : un objet possédé garde son aspect (`tests/objets-possedes.test.mjs`). Seule la carte par défaut suit le nouveau fond. Derrière une ambiance, le paysage peint est devenu le relief calculé ; son voile et son filtre n'ont pas changé |
| Personnaliser sur ordinateur : la moitié basse vide | Les choix en grand, sur toute la hauteur, à côté de l'aperçu |
| Image d'un record, modèle « Champ » : fond jaune | L'image d'une séance ordinaire : « Record sur 5 km », le record en très grand, l'ancien en ambre dessous ; « Feuille » n'a pas changé |
| Séance notée à la main, sur l'Accueil : trois chiffres | Trois chiffres et la phrase de son détail, quand elle existe et que la personne n'a pas écrit de note |
| Un temps total : 2 h 50 dans Séances, 3 h 05 dans Statistiques, 3,1 h dans le Profil | Le même partout, écrit « 3 h 05 » : `TitanProgress.minutesOf`, puis `TitanFormat.duration` |
| En direct, sans carte : le temps à 104 px | Le temps prend la largeur |
| TITAN+ (page publique) : « Commencer gratuitement » en tête | Dans l'offre Classique, juste dessous, et en bas de page ; la tête garde Google Play et la comparaison |
| Application, Statistiques : titre « Totaux » et réglage au-dessus des chiffres | Quatre chiffres sur une ligne, le réglage au bout, comme sur le site |
| Application : « Bilan », au bas de Comparer | Dans Statistiques, entre Comparer et Autres mesures, comme sur le site |
| « Noter une séance », « Faire une séance » | « Nouvelle séance » partout : le même geste, donc le même nom, dans les trois langues. « Démarrer » (en direct), « Déjà fait » et « Noter la séance » (celle du coach ou d'une sortie précise) gardent leur nom, ils font autre chose. Les pages publiques n'ont pas changé |
| « Espace coach », dans Profil et dans Mon coach | Une entrée : le Profil au téléphone, la colonne sur ordinateur. Mon coach garde « Accompagner un sportif » pour qui n'accompagne encore personne |
| Résultat : distance dans un coin d'un écran vide | La couleur et le signe du sport remplissent l'écran, le chiffre en grand |
| Image d'année : « Tous tes sports. Une seule progression. » | Le nom et l'adresse suffisent ; la phrase reste sur l'image d'une séance |

Le logo garde ses couleurs d'origine partout (décision du propriétaire, 28/12) : deux chevrons cyan sur leur plaque sombre, jeton `marque`.

## La vue 3D des sorties

Le site et l'application n'ont pas la même. Le site incline une vraie carte en relief et suit le tracé posé sur le terrain. MapLibre pour téléphone
ne sait pas encore lever le terrain : l'application incline la carte plate et lève le tracé à l'altitude de chaque point. Rien n'est chargé avant le
toucher, et le bouton n'existe pas sans carte ou sans altitudes. La vue de l'application a des essais de calcul et d'écran, mais n'a pas été vue sur
un vrai téléphone : à faire avant toute mise en ligne.

## Le Fil continue tout seul

Décision du propriétaire, le 28/12/2026. Elle remplace l'ancienne règle « deux ou trois partages, puis un bouton ». Le Fil s'ouvre toujours court ;
la suite arrive quand on descend, deux écrans avant le bas.

- Une demande à la fois, par pages, et rien quand l'onglet ou l'application est derrière. À l'ouverture, le Fil fait les mêmes lectures qu'avant.
- « Voir la suite » reste au bout, pour le clavier et le lecteur d'écran : avancer avec Tab ne charge rien, le bas de page reste atteignable.
- Une fin (« Tu as tout vu »), un échec et une coupure de réseau, chacun avec une phrase ; « Réessayer » quand il le faut.
- Ouvrir une séance puis revenir rend la même place.
- Code : `js/app/fil-continu.js` et `mobile/src/components/FilContinu.tsx`. Essais : `tests/e2e/fil-continu.e2e.mjs` et `communeFil.test.tsx`.
- Un partage peut porter un tracé simplifié : `trace`, au format de la mission F41 (`{ v, w, h, lines }`). Il est alors dessiné, sans carte ni lieu,
  et ses mesures se lisent comme celles de tout partage ; sans lui, une distance n'a pas de dessin. F41 le demande à part, juste avant que le partage arrive à l'écran : le dessin vient avec
  les mots et ne pousse rien. Après 700 ms, les mots se montrent sans lui et il les rejoint. Drapeau `screens.traces_amis`, fermé : rien n'est demandé.
- « Retirer le tracé » est dans « Ton partage », la feuille de son auteur : un toucher, et le partage reste.

Essais dont la règle a changé : ceux qui attendaient « Voir les précédents » et un nombre fixe de partages après un geste (`communaute`,
`commune-gestes`, `semaine-amis` et `one-communaute` sur le site ; `communeFil` et `semaineAmis` dans l'application). Le nombre de partages à
l'ouverture reste contrôlé.

## Avant et après, ce qui se voit sans défiler

Boutons, blocs et mots, navigation comprise, sur le site, avec les mêmes comptes d'essai. La colonne de l'ordinateur compte sept raccourcis de plus.

| Écran | Avant | Maintenant |
|---|---|---|
| Accueil, 390 px | 21, 0, 83 | 21, 1, 88 |
| Fil, 390 px | 20, 1, 65 | 20, 1, 70 |
| Une séance, 390 px | 9, 0, 39 | 9, 1, 43 |
| Statistiques, 390 px | 17, 1, 75 | 17, 0, 75 |
| Profil, 390 px | 18, 0, 49 | 20, 10, 65 |
| Partager avec le tracé, 390 px (F41) | 6, 5, 45 | 6, 5, 35 |
| Fil avec deux tracés, 390 px (F41) | 10, 5, 53 | 7, 5, 45 |
| Accueil, 1440 px | 27, 2, 121 | 36, 3, 126 |
| Fil, 1440 px | 30, 4, 136 | 31, 3, 130 |
| Une séance, 1440 px | 30, 5, 159 | 34, 3, 172 |
| Statistiques, 1440 px | 23, 3, 87 | 27, 1, 96 |
| Profil, 1440 px | 21, 2, 57 | 39, 15, 98 |

La colonne compte 23 mots, contre 13 avant : sans elle, l'Accueil de l'ordinateur passe de 108 à 103 mots. Au Profil, les blocs en plus sont la grille
des dernières séances, une image chacune.
