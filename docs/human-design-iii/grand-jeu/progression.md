# Le grand jeu : la progression, règles de référence

**Version du 29/12/2026.** Cette page fait foi pour bâtir, ouvrir, défendre, réparer, s'arrêter, accueillir et surprendre. **Rien n'est encore branché.** Le mode d'emploi pour coder est dans
`tools/grand-jeu/progression/LISEZMOI.md`. En cas de doute, le code de ce dossier a raison ; `tests/grand-jeu-progression.test.mjs` le vérifie.

### Ce qu'elle remplace dans `regles-definitives.md`

| Passage | Devient |
|---|---|
| « Bâtir », premier paragraphe : un travail par semaine, niveau 2 après 5 travaux, niveau 3 après 14 | B1, B2, B3 ci-dessous. **Les niveaux 2 et 3 coûtent 30 % de plus** : le tableau est en B1. **Les effets de la tour, des remparts et de la forge deviennent ceux de B5** |
| « Se défendre », en entier : un Effacé, un géant, un point faible, une défense à choisir | B5 : une vague de monstres par semaine, sans rien à choisir. Trois pièges |
| « Gagner » : 20 pièces pour un Effacé bien reçu | 10 pièces pour une vague arrêtée |
| « Réparer », le tableau et la fermeture du village | B6. Le village ne ferme plus ; plus tard coûte le même prix, une seule fois |
| Les malus « brume » et « rancune » | Supprimés : ils punissaient une mauvaise défense. Le bâtiment à l'arrêt aussi : depuis les vagues, il ne retirait plus rien. Seul le pacte reste |
| La caravane, « renseignement » | Des lanternes offertes pour la prochaine vague, dès que la forge est debout |
| La pause | B7 : pause et blessure, une seule règle |
| « Réparer », dernier point : complet à 24 travaux | 27 niveaux, avec les trois petits bâtiments |
| « Les phrases », les exemples de prix | Les mêmes phrases, avec les prix de B6 ; les étapes sont dans `progression/phrases.mjs` |

Tout le reste de `regles-definitives.md` tient : ce qui ne change jamais, les gains, les styles, la caravane, l'aventurier.

## En une minute

**La première semaine, tout commence.** En trois séances, quatre habitants sont là et trois bâtiments sont debout. Tu choisis lequel monter, dès le premier jour.

**Le premier mois reste plein.** Tomaz arrive au douzième jour. Au vingt-deuxième, Ruben monte à la tour, avec sa fille Nine, sept ans, et ses cailloux. Jamais plus de deux semaines sans une arrivée ou un
bâtiment.

**Ensuite, ça ralentit doucement.** Un habitant toutes les quatre ou cinq semaines, jusqu'à la fin de la première année. Tout bâtir demande un an
et demi à trois séances par semaine, et presque toujours plus d'un an.

**On ne regarde jamais une barre qui se remplit.** Chaque jour où tu bouges te donne deux étapes de chantier. Un gros bâtiment monte morceau par morceau :
les fondations, les murs, le toit.

**Il y a toujours une raison de passer.** Chaque jour, une ou deux petites choses à voir : deux personnes qui se disputent un banc, un renard, la première neige. Elles ne rapportent rien. Si tu ne passes pas,
tu ne perds rien.

**Les habitants se dévoilent.** Seize personnes, six moments importants chacune. Ils t'attendent, dans l'ordre, aussi longtemps qu'il faut. Un moment par semaine environ, pendant deux ans.

**La deuxième année vit aussi.** Quand tout est bâti, il reste les moments, neuf fêtes par an, les saisons qui ne reviennent pas pareilles, un arbre qui grandit, et Nine aussi.

**Une fois par semaine, les monstres sortent du brouillard.** Les habitants courent au refuge. La lumière de la tour et le rempart défendent. Tu n'as rien à choisir. Plus le village est grand, plus les monstres
sont nombreux : trois au début, quarante à la fin.

**Tu sais tout avant.** Deux jours avant, le jeu dit combien de monstres viennent et ce qui sera abîmé. Quand la forge de Thaïs est debout, tu peux lui acheter des pièges, de l'annonce jusqu'au moment où tu lances l'attaque : des lanternes, des clochettes, des braises. Ils ralentissent les monstres. Avec une
tour et un rempart entretenus, deux vagues sur trois passent sans piège.

**Tant qu'un monstre n'est pas arrêté, il abîme.** Un bâtiment, puis un autre. Avec une tour et un rempart entretenus, cela arrive une vague sur quatre, pour deux choses en général. Sans défense, tout le village
peut être abîmé ; les monstres s'enfuient alors dans la forêt. Tu répares, ou les habitants le font gratuitement. Aucun niveau n'est jamais perdu, et personne n'est jamais blessé.

**Blessé, tu mets le village au repos avec toi.** Aucun monstre ne vient, aucune pièce ne rentre, rien ne se perd. Tu peux encore bâtir et réparer avec ce que tu as.

**Se reposer n'est jamais puni.** La sixième séance de la semaine ne donne rien de plus. Un jour de repos montre toujours quelque chose. Après deux mois d'absence, personne n'est parti et rien n'a cassé.

**Ce qu'on ne sait pas.** Un ordinateur a compté les nouveautés. Il ne sait pas si elles font sourire. Pour cela, il faut des gens qui jouent.

## Avant et après, le 29/12/2026

| | Avant | Maintenant |
|---|---|---|
| Vagues en un an, à trois séances | 24 | **51**, une par semaine où l'on a bougé |
| Qui défend | La personne choisit une défense | La tour, le rempart, et trois pièges si l'on veut |
| Vagues qui abîment quelque chose, en deux ans | 15 | 26 |
| Pièges et réparations, part des gains sur deux ans, à trois séances | 5,5 % | **13 %** |
| Prix de tous les bâtiments | 17 010 pièces | **21 350** : 30 % de plus aux niveaux 2 et 3, accord de Théo du 29/12 |
| Plus longue attente entre deux étapes, à trois séances | 11 jours | **9 jours** |
| Première semaine | 4 habitants, 3 bâtiments, aucune attaque | La même |

**Combien de temps pour tout bâtir ?** En semaines, avec les gains de TITAN déjà décidés : la moitié d'un gain de niveau, 25 pièces par semaine tenue, rien pour un succès. « Avec pub » : 12 pièces chaque jour
où l'on ouvre le jeu, quatre jours de repos sur cinq ; c'est la même chose avec TITAN+. Le milieu de sept parties.

| Séances par semaine | Avant, sans pub | Avant, avec pub | Maintenant, sans pub | Maintenant, avec pub | Plus longue attente entre deux étapes, sans et avec pub |
|---|---|---|---|---|---|
| Une | 102 | 102 | **118** | **102** | 14 et 7 jours |
| Trois | 57 | 46 | **76** | **63** | 9 et 7 jours |
| Cinq | 48 | 39 | **64** | **52** | 7 et 7 jours |

**Plus d'un an, sauf à cinq séances avec la pub.** Ces durées comptent les vingt styles réels de l'ouverture. À cinq séances avec la pub, le village finit au bout d'une
année, à deux semaines près : au jour 359 au milieu de soixante parties, entre les jours 344 et 388. Une partie sur deux environ finit avant le 365e jour. Décision du 29/12/2026 : la limite est « pas avant la 52e semaine » pour ce cas, et aucun prix ne monte. Quelqu'un qui, en plus, ne
s'habille jamais finit en 48 ou 49 semaines ; à trois séances avec la pub, en 58. Si la liste des styles change avant la sortie, on recalcule.

Les vagues seules n'y suffisaient pas : avec les anciens prix, trois séances avec la pub finissaient en 50 semaines, cinq en 42.

**L'attente dépasse rarement deux semaines.** Sur soixante parties sans la pub, jamais, à une, trois ou cinq séances, si l'on suit le conseil du jeu. Si l'on répare toujours tout avant de bâtir : jamais à trois ou cinq séances ; à une
séance, cinq fois sur soixante, 28 jours au pire. Avec les nouveaux prix, elle montait
d'abord à 28 jours, 42 au pire. Deux changements l'ont réduite, sans baisser le total : des étapes deux fois plus petites, et le chantier proposé avant les réparations quand il attend depuis une semaine.

### La règle des dégâts, avant et après

Théo, 29/12 : un monstre qui n'est pas arrêté continue, le village peut être abîmé en entier, puis ils s'enfuient dans la forêt.

| | Ancienne règle | Nouvelle règle |
|---|---|---|
| Choses abîmées, quand la vague passe, à trois séances | 2 au milieu, 3 au plus | 2 au milieu, 3 ou moins neuf fois sur dix, 8 au plus |
| Sans tour ni rempart | 3 au plus | Tout ce qui est debout |
| Réparer : clôture, niveau 1, 2, 3 | 60, 100, 160, 300 | **60, 90, 130, 220** |
| Une réparation habituelle, en séances : une, trois, cinq par semaine | 0,5 ; 1,8 ; 3,1 | 0,7 ; **1,5** ; 2,1 |
| Une grosse réparation, une fois sur dix, en séances | 1,2 ; 2,6 ; 4,1 | 2,4 ; 2,9 ; 4,5 |
| Les habitants réparent, par semaine où l'on bouge | 1 chose | 1 chose pour 3 abîmées, 1 au moins |
| Pièges et réparations, part des gains : une, trois, cinq séances | 20, 13 et 12 % | 16, 13 et 12 % |
| Tout bâtir, en jours : trois séances, cinq avec la pub | 528 et 358 | 533 et 359 |
| Irrégulier : plus longue attente entre deux étapes, au milieu et au pire | 22 et 41 jours | 22 et 41 jours |

Soixante parties neuves pour les lignes en séances, en pour cent et en jours ; sept pour le nombre de choses abîmées. À cinq séances, les deux dernières de la semaine rapportent 20 pièces au lieu de 40 : la même note demande plus de séances, mais
moins d'une demi-semaine.

### Réparer ou bâtir

**« Tout réparer » garde de quoi bâtir.** Quand la dernière étape date d'une semaine et que tout payer empêcherait la suivante, le bouton garde le prix de cette étape et répare avec le reste, la tour d'abord. Le jeu l'écrit
sous le bouton. Une chose choisie se répare toujours. Sans cela, à une séance par semaine, qui réparait toujours tout d'abord attendait plus de deux semaines dans 47 parties sur 60, 70 jours au pire ; il en reste 5, et 28 jours.

**Ce qui bloque un niveau.** Un bâtiment abîmé ne monte pas sans être réparé : sa réparation s'ajoute au prix de l'étape. Le reste du village, lui, peut monter.

**Ne jamais payer fait finir un peu plus vite que réparer**, et c'est connu : 745 jours contre 815 à une séance, 498 contre 533 à trois, 428 contre 449 à cinq, 345 contre 365 à cinq avec la pub. Le village reste alors
souvent abîmé. Quatre corrections essayées, aucune gardée :

| Correction | Ce qu'elle donne |
|---|---|
| Un bâtiment abîmé ne défend plus | L'écart reste ; à une séance, l'attente monte à 28 jours une fois sur dix |
| Ce que les habitants ont réparé se finit dès l'étape suivante, au même prix | L'écart reste |
| Aucun niveau ne se finit tant que le village est abîmé | L'écart reste ; qui ne paie pas attend jusqu'à 98 jours |
| Réparer coûte moins (40, 60, 90, 200), finir plus tard trois fois plus | L'écart disparaît, mais **se reposer exprès fait gagner trois à cinq semaines** |

## A. Le calendrier, à trois séances par semaine

| Quand | Qui est là | Ce qui est bâti | Ce qu'on découvre |
|---|---|---|---|
| Jour 1 | Isaure et Joren | Le puits (offert), la tour | Le village vit déjà ; chacun a une manie |
| Jour 3 | Marthe | Les remparts | Qui parle à qui |
| Jour 7 | Lison : **4 habitants** | L'auberge : **3 bâtiments** | Une ou deux petites choses par jour |
| Semaine 2 | Tomaz, jour 12 | La tour passe au niveau 2 au jour 15 | **La première vague, trois monstres, jour 10**, le premier moment de vie, une première fête |
| Semaine 4 | **Ruben et Nine**, jour 22 : 7 | L'écurie au jour 17, la tanière au jour 22 : **5 bâtiments** | Un père qui guette, une fille qui compte ses cailloux |
| 3 mois | Thaïs, Odile : 9 | La forge, jour 43 : 6, et les premiers pièges. L'auberge, la tanière et les remparts au niveau 2 | Le printemps. Les amitiés se voient. Le premier grand monstre, jour 59 |
| 6 mois | Solène, Cyprien, Sacha : 12 | L'infirmerie (jour 106), puis le marché, huitième, au jour 173 | L'été. 25 moments de vie vécus |
| 1 an | Basile, Gil, Maïa, Anselme : 16 | Le four (jour 204), le moulin (215), la scène (292) : 11. 22 niveaux sur 27 | 51 moments. Le tour des saisons |
| Vers 18 mois | 16 | **Tout est bâti**, semaine 76 (71 sans rien dépenser en styles) | Un moment tous les huit jours |
| 2 ans | 16 | Rien à bâtir depuis six mois | Les 96 moments. Nine touche enfin la corde du puits |

## B. Les règles

**Les gains, les prix des premiers niveaux et les styles ne bougent pas.** Les niveaux 2 et 3 coûtent 30 % de plus, à la dizaine :

| Bâtiment | Niveau 1 | Niveau 2 | Niveau 3 |
|---|---|---|---|
| Tour de guet | 70 | 750 | 1 430 |
| Remparts | 110 | 850 | 1 650 |
| Auberge | 130 | 810 | 1 380 |
| Forge | 160 | 960 | 1 690 |
| Écurie | 180 | 910 | 1 500 |
| Infirmerie | 200 | 870 | 1 400 |
| Tanière du renard | 230 | 810 | 1 340 |
| Marché | 250 | 940 | 1 470 |
| Four, moulin, scène | 320, 420, 520 | | |


| | Avant | Règle | Pourquoi |
|---|---|---|---|
| 1. Bâtir | Un travail par semaine | **Deux étapes par jour où l'on a bougé**, cinq jours par semaine au plus, comme les pièces. Un premier niveau prend les deux. Elles ne se perdent jamais et se posent aussi un jour de repos. Annulable le jour même | La première semaine ne donnait qu'un bâtiment |
| 2. Gros travaux | Un niveau se paie d'un coup | 30 % de plus, en **huit étapes** au niveau 2, **quatorze** au niveau 3, de 90 à 140 pièces chacune : un tiers pour les fondations, un tiers pour les murs, un tiers pour le toit. Le bâtiment sert pendant les travaux | On ne regarde plus ses économies pendant cinq semaines. Qui a des semaines vides attend moins |
| 3. Ouvrir | Tout le niveau 1 dès le début | Tour, remparts, auberge d'abord. Écurie avec Tomaz, forge avec Thaïs, infirmerie avec Solène, marché avec Cyprien, four avec Basile, scène avec Maïa. Tanière après l'écurie, moulin après le four. Niveau 2 après 2 niveaux finis, niveau 3 après 8 | Étaler les découvertes sans rien augmenter. Il reste toujours deux choix au moins |
| 4. Habitants | Dix, tous là en huit semaines | Seize. Les premiers selon les jours où l'on a bougé, puis selon les **semaines où l'on a bougé** : 4, 6, 11, 15, 19, 24, 29, 34, 39, 44. Tomaz au sixième jour, ou à la troisième semaine | La régularité compte, pas la quantité : une ou six séances font venir les gens au même rythme |
| 5. Vagues de monstres | Un Effacé, une défense à choisir | **Une par semaine où l'on a bougé.** Voir plus bas | Théo, 29/12 : pas un jeu à choix ; des ombres mystérieuses, de plus en plus nombreuses |
| 6. Réparer | 40, 50, 90, 120, puis le double plus tard | **60 la clôture, 90, 130, 220 selon le niveau**, moins avec l'infirmerie. Bâtiment par bâtiment : la tour d'abord, le rempart ensuite, puis ce qu'on peut payer. Laissé aux habitants : gratuit, dans le même ordre, une chose par semaine où l'on bouge, plus vite quand c'est grave (**une pour trois abîmées**) ; avant le niveau suivant, le même prix, **une seule fois par bâtiment**. **La première vague qui abîme : une chose, 80 pièces au plus, rien à payer plus tard.** Le village reste ouvert | Avec une vague par semaine, une dette au double et un village fermé bloquaient jusqu'à 54 jours |
| 7. Absence et arrêt | L'Effacé annoncé frappait le jour du retour | Après sept jours sans séance, la vague laisse deux jours. Pause et blessure : voir plus bas | L'absence ne coûte rien et n'attire personne |
| 8. Trois petits bâtiments | Rien | Four 320, moulin 420, scène 520. Un seul niveau, quatre étapes. Aucun effet sur les pièces ni les attaques | De quoi bâtir entre sept et dix mois |
| 9. Chaque jour | Rien de prévu | Une ou deux petites choses à voir, un moment de vie quand il est prêt, un changement du village quand il y en a un. **Aucune pièce, aucune série, aucun compte à rebours** | Une raison de passer, jamais une obligation |

**Laisser faire les habitants reste gratuit, et s'affiche en même temps que les prix**, avant tout appui (`laisserFaire`). Personne n'est jamais obligé de payer.

### Les vagues de monstres

- **Quand.** Une par semaine où l'on a bougé, jamais deux la même semaine, quatre jours au moins entre deux. Annoncée deux jours avant. La première vient après quatre jours actifs : trois monstres, que le feu
  de la place arrête seul.
- **Combien.** De 3 à 40 monstres. La taille suit les niveaux finis du village, jamais le sport ni le niveau TITAN. Elle varie d'un quart en plus ou en moins. **Une fois sur quatre, à partir de la huitième vague, un grand
  monstre vient le dernier** : il pèse alors 2,3 fois plus.
- **Ce qui les arrête, sans rien faire.** Le feu de la place : 3 monstres.

| Niveau | La tour arrête | Le rempart retient | La forge rend les pièges |
|---|---|---|---|
| 1 | 4 | 3 | 10 % plus forts |
| 2 | 12 | 10 | 20 % plus forts |
| 3 | 21 | 16 | 30 % plus forts |

- **Une tour et un rempart finis arrêtent quarante monstres** : toutes les vagues ordinaires, pour toujours. Un grand monstre demande encore des pièges.
- **La prévision dit exactement ce qui arrivera**, avec les pièges déjà posés. Il n'y a pas de hasard caché. Avant de bâtir autre chose, le jeu prévient si les vagues ordinaires passeront (`fragile`).
- **Les pièges s'achètent chez Thaïs.** Aucun tant que sa forge n'est pas rebâtie. Niveau 1 : lanternes et clochettes. Niveau 2 : braises. Niveau 3 : les mêmes, plus forts. Une forge abîmée vend toujours.
- **Trois pièges à usage unique.** Ils donnent du temps à la tour : elle arrête plus de monstres. Trois au plus par vague. On les paie avec les pièces gagnées. Ils se posent de
  l'annonce jusqu'au lancement de l'attaque, jamais après : le résultat est calculé une seule fois, à ce moment. Les poser tôt ou le jour même ne change pas la durée du jeu. Le jeu refuse d'en vendre un inutile.

| Piège | Prix | La tour et le feu arrêtent |
|---|---|---|
| Lanternes | 50 | 40 % de plus |
| Clochettes | 85 | 70 % de plus |
| Braises | 140 | 110 % de plus |

- **À l'écran, par petits groupes** de trois à cinq. Le suivant entre quand il n'en reste qu'un du précédent ; le grand vient seul, à la fin. Trente-huit monstres font huit groupes. Le résultat est calculé
  avant, et ne dépend pas des groupes.
- **Si des monstres passent**, chacun abîme une chose, puis une autre. Entre deux coups, la tour et le feu en arrêtent encore. Les petits tombent d'abord, le grand le dernier. Cela finit quand il n'y a plus de monstre,
  ou plus rien debout : ceux qui restent s'enfuient dans la forêt. **La liste des coups, dans l'ordre, est calculée une seule fois** : regarder ou passer donne le même résultat.
- **Une chose déjà abîmée ne l'est pas deux fois.** Un village abîmé en entier ne peut donc pas coûter plus : la note a un plafond : 1 045 pièces pour un village
  entièrement fini, infirmerie comprise.
- **Le village abîmé en entier ne bloque pas.** À mi-parcours, sans une pièce, on pose une nouvelle étape en 7 jours à trois séances, en 16 au plus à une séance. Tout remettre en état demande deux semaines à trois
  séances, cinq à une séance, parfois bien plus à une séance, car d'autres vagues passent pendant ce temps.
- **Le chantier d'abord.** Si la dernière étape date d'une semaine et que tout réparer empêcherait la suivante, le jeu propose de poser l'étape. Les habitants réparent gratuitement pendant ce temps.
- Une vague arrêtée donne 10 pièces. Un bâtiment abîmé garde son niveau, et la tour comme le rempart défendent toujours.

### Peut-on s'en sortir sans dégât ?

Théo, 30/12/2026 : trop de monstres d'un coup, impossible à éviter, et des pièges trop tôt. Part des attaques finies sans aucun dégât, soixante parties sur deux ans :

| Séances | Que fait la personne | Début, 8 niveaux ou moins | Milieu | Fin, 18 niveaux ou plus | 30 monstres ou plus | Grands monstres |
|---|---|---|---|---|---|---|
| Deux | aucun piège | 83 % | 62 % | 63 % | 61 % | 0 % |
| Deux | les bons pièges | 98 % | 90 % | 92 % | 91 % | **68 %** |
| Trois | aucun piège | 94 % | 63 % | 67 % | 65 % | 0 % |
| Trois | les bons pièges | 99 % | 96 % | 100 % | 100 % | **96 %** |
| Cinq | aucun piège | 79 % | 66 % | 67 % | 65 % | 0 % |
| Cinq | les bons pièges | 98 % | 98 % | 100 % | 99 % | **97 %** |

- **« Les bons pièges »** : la personne rebâtit la forge dès que Thaïs arrive, achète ce qui arrête tout (`parade`) dès l'annonce, et sinon ne bâtit rien pendant ces deux jours. **Suivre le conseil le moins cher ne suffit pas** : il
  arrête 7, 16 et 29 % des grands monstres, car réparer coûte souvent moins que se défendre. Le jeu montre donc les deux : `conseiller` et `parer`.
- **Presque toujours possible.** Rien n'arrête 1 à 2 % des vagues : 2 à 5 % des grands monstres. Un piège par niveau de forge en laissait 17 à 23 % à deux et trois séances, car le niveau 2 vient tard.
- **La forge.** Thaïs arrive au jour 36, et la forge peut être rebâtie ce jour-là. En bâtissant toujours le moins cher : jour 51, 43 et 64 à deux, trois et cinq séances. Le niveau 2 : jours 303, 218 et 100. Le niveau 3 : jours 642, 512 et 429.
- **Avant la forge**, quatre à neuf vagues. À deux et trois séances, aucune n'abîme rien. À cinq, le village grandit plus vite : si la forge attend le jour 64, une vague sur cinq abîme une à trois choses, quatre au pire. Rebâtie au
  jour 36 : 2 %.
- **Aucun prix ni aucune force n'a changé.** Seul le premier grand monstre attend la huitième vague au lieu de la quatrième : il venait avant la forge.

### Le repos : pause ou blessure

**Une seule règle pour les deux boutons.** Pendant un repos, aucune vague et **aucune pièce** : ni séance, ni niveau, ni semaine tenue, ni pub. Rien ne se rattrape ensuite. Les séances restent dans les
statistiques. Ce qui est déjà gagné se dépense : on peut bâtir, réparer et s'habiller. Un pacte signé attend.

- **Les jours sans pièces** vont de l'appui à la veille du retour. Le jour de l'appui paie encore si l'on avait déjà bougé. Le jour du retour paie toujours, **mais jamais moins de cinq jours après l'appui**. Se
  raviser le jour même ne change rien.
- **La vague attendue recule**, une fois : trois jours au moins après le retour des pièces, sept après un repos de plus de quatorze jours. Si elle a déjà reculé et que sa date passe pendant un deuxième repos,
  elle est là au retour.
- **La vague suivante garde sa date normale**, cinq jours au moins après. Après un repos de plus de quatorze jours, une seule vague, sans rien rattraper.
- Si les monstres sont déjà là au moment de l'appui, cette vague se termine d'abord.
- **Une vraie blessure de cinq jours ou plus ne perd que ses jours de repos.**
- **Pourquoi cinq jours.** Sans délai, le tricheur reçoit autant de vagues que les autres, mais il en choisit le jour sans rien payer : à deux séances par semaine, il finissait jusqu'à deux semaines plus tôt sur
  soixante-quinze. Avec trois ou quatre jours, il restait une semaine à gagner entre deux séances espacées. Avec cinq, plus rien : se reposer la veille de chaque vague coûte des mois. À une séance par semaine,
  ou avec des séances groupées sur deux ou trois jours, se reposer entre deux séances fait finir au même moment ou plus tard.
- **Pourquoi la suivante garde sa date.** Sinon, se reposer d'une séance à l'autre faisait sauter une vague sur deux, gratuitement. En échange, après un court repos, deux vagues peuvent se suivre à cinq jours.
- **La raison ne s'enregistre pas.** Une blessure est une donnée de santé ; le village n'en a pas besoin.

## C. Les surprises

`surprises.mjs` choisit, `bibliotheque.mjs` contient les textes. Même village, même jour : même réponse, sans horloge ni hasard ni lieu.

- **191 petites choses**, en quinze familles : à deux 28, bâtiments 23, manies 22, animaux 16, liens 15, en solitaire 14, météo 14, matin et soir 12, fausses alertes 9, été, automne et hiver 7 chacun,
  printemps 6, jour de séance 6, jour de repos 5. Rareté : 116 courantes, 66 rares, 9 très rares.
- **Une ou deux par jour.** Le premier mois, presque tout est inédit. Ensuite, une chose jamais vue tous les cinq jours environ : la réserve dure deux ans.
- **Pas de répétition visible** : 24 jours au moins avant de revoir une courante, 60 une rare, 200 une très rare. Jamais moins de 14 jours, même quand le village est petit.
- La météo est **inventée** d'après la saison. L'application ne demande aucun lieu. Les saisons sont celles de l'hémisphère nord.
- Les fausses alertes (un monstre au loin, Ruben qui sonne pour un nuage) comblent l'espace entre deux vagues.
- **98 surprises et 23 moments de vie sont faisables avec les gestes et les objets relevés dans le prototype.** Ils n'y ont pas été essayés. Les autres portent la liste de ce qu'il faut dessiner
  (`dessins.mjs`) ; le moteur sait se limiter à ce qui est dessiné.

### Ce qu'il faudrait dessiner d'abord

| Dessin | Ce qu'il débloque |
|---|---|
| **Nine et Ruben** | Ils arrivent au jour 22 : les premiers dont l'absence se verrait. Nine compte dans 8 surprises et 15 moments de vie |
| Thaïs, puis Solène, Cyprien, Basile, Maïa | Dans l'ordre où ils arrivent. Avec Ruben, 13 surprises et 45 moments de vie, dont certains demandent aussi autre chose |
| La lumière du soir et de la nuit | 13 surprises et deux fêtes |
| La pluie, la neige, la brume, l'orage | 13 surprises et le visage des saisons |
| Une flûte, un bol | 12 moments de vie |
| Un petit animal au sol (renard, chat, hérisson) | Une surprise ou deux chacun : à faire en dernier |

### L'année qui change toute seule

`annee.mjs` : neuf fêtes par an, trois visages par saison, dix-sept changements lents (l'arbre, le lierre, Nine qui grandit). Une seule chose par jour. Une fête attend un mois que la personne passe ; un
changement attend toujours.

## D. Les seize habitants

Jour d'arrivée à trois séances par semaine. Le détail des 96 moments est dans `habitants.mjs`.

| Jour | Qui | Manie | Liens | Au fil des mois | Ce qui reste visible |
|---|---|---|---|---|---|
| 1 | **Isaure**, éclaireuse, garde le feu | remet une bûche dès qu’on la regarde | Joren : il remplit son bol sans rien demander ; Nine : elle lui confie le feu | seule près du feu → laisse sa porte ouverte le jour → partage la garde du feu avec Nine | un deuxième bol près du feu ; sa porte ouverte le jour ; Nine garde parfois le feu |
| 1 | **Joren**, porteur d’eau et de nouvelles | arrive toujours un peu en retard | Isaure : il s’inquiète pour elle en silence ; Gil : ils parlent d’eau pendant des heures | compte ses seaux → ses nouvelles arrivent un peu plus tôt → ses nouvelles sont écrites, avec la date | un tambour près du feu ; un panneau de nouvelles au puits |
| 3 | **Marthe**, jardinière | fait la leçon aux mauvaises herbes | Lison : des pommes contre du pain ; Nine : elle lui donne un rang | jardine seule, tôt le matin → échange ses récoltes → apprend à Nine | le rouge-gorge de Marthe ; une rangée de plus au potager ; le rang de Nine ; un banc au potager |
| 5 | **Lison**, boulangère | fait goûter tout le monde | Marthe : du pain contre des pommes ; Basile : il commande, elle rit | cuit au bord du feu → nourrit tout le village → apprend le pain à Nine | le pain de Nine, plus petit, dans la corbeille |
| 12 | **Tomaz**, charpentier | tape le bois pour l’écouter | Thaïs : son bois, son fer ; Nine : elle lit ses marques | parle à ses poutres → travaille avec Thaïs → explique enfin ses marques | une marque sous chaque toit ; leur banc sur la place |
| 22 | **Ruben**, guetteur | voit très loin, trébuche de près | Nine : c’est sa fille ; Basile : un bol chaud contre une histoire | reste là-haut → descend quand on l’appelle → descend tout seul pour la soupe | un caillou sur le rebord de la tour ; sa place au coin du feu |
| 22 | **Nine**, sept ans | donne un nom à ses cailloux | Ruben : c’est son père ; Tomaz : il grave sa taille | cache ses cailloux partout → aide à tout, surtout à goûter → a grandi, et sait écrire son nom | un caillou planté au potager ; une première marque sur le poteau ; « Nine » écrit un peu partout ; une deuxième marque, plus haute |
| 36 | **Thaïs**, forgeronne | donne un prénom à ses marteaux | Tomaz : ils travaillent sans un mot ; Maïa : elles battent la mesure ensemble | parle fort, travaille seule → forge pour les autres → ses coups de marteau suivent la musique | le marteau suit la musique |
| 71 | **Odile**, messagère | une pomme dans chaque poche | Basile : il lui garde une chambre ; Gil : ils attendent bien ensemble | repart chaque matin → laisse des choses derrière elle → pose son sac pour de bon | des fleurs inconnues au potager ; son bâton contre le mur ; son sac pendu à un clou |
| 99 | **Solène**, guérisseuse | sent tout avant d’y toucher | Marthe : la moitié d’un pied de menthe ; Isaure : elles se taisent bien ensemble | fait boire tout le monde → connaît le goût de chacun → laisse Nine soigner les branches | des herbes qui sèchent ; une branche avec un fil rouge |
| 127 | **Cyprien**, marchand | marchande même quand c’est offert | Lison : il paie toujours le double ; Nine : elle vend mieux que lui | vend des choses inutiles → perd ses paris et reste → laisse son étal à Nine | l’enclume en collier de Thaïs ; un tas de cailloux sur l’étal |
| 162 | **Sacha**, invente des jeux, pend les lanternes | tout de travers, exprès | Isaure : elle redresse ses lanternes ; Gil : une minute de silence | joue à tout, tout le temps → invente des jeux pour les autres → laisse Nine gagner | une lanterne penchée sur la place ; un jeu tracé sur la place |
| 197 | **Basile**, aubergiste | ajoute une chaise, au cas où | Ruben : un bol chaud, chaque soir ; Odile : une chambre toujours prête | compte les chaises vides → connaît le plat préféré de chacun → n’a plus de chaise libre | une chaise de plus devant l’auberge |
| 232 | **Gil**, pêcheur | relâche presque tout | Joren : l’eau du puits contre l’eau du lac ; Isaure : une seule sortie en barque | pêche seul au ponton → emmène Nine écouter → emmène Isaure sur le lac | deux places dans la barque |
| 267 | **Maïa**, musicienne | cherche une note dans chaque objet | Thaïs : le marteau donne la mesure ; Ruben : il siffle, elle répond | joue les airs des autres → joue avec chacun → a écrit l’air du village | l’air du village, certains soirs |
| 302 | **Anselme**, écrit ce que le village oublierait | cherche ses lunettes, sur son front | Isaure : il lui lit un nom ; Nine : il lui apprend à écrire | pose des questions à tous → connaît les secrets, n’en dit aucun → lit l’histoire du village à voix haute | un livre sur la table de l’auberge |

**Comment on les découvre.** Le premier moment de chacun montre une manie, les suivants un lien, le dernier ce qui a changé. Un moment tous les sept jours la première année, tous les huit ensuite. Celui
d'Anselme, où il lit l'histoire du village, vient après tous les autres. Un moment n'exige jamais un bâtiment : qui ne bâtit pas les vit quand même.

**Ruben et Nine.** Il l'a trouvée en guettant, et il l'élève. Nine le dit une fois, dans son premier moment. Partout ailleurs, il est son père, tout simplement.

**Les noms.** Basile et Solène restent ceux du village. Dans l'histoire, l'Artisan de braise doit s'appeler **Gustave** au lieu de Basile, et la gardienne des phares **Clarisse** au lieu de Solenne : à
corriger dans les textes de l'histoire et de l'Atlas. Les identifiants `basile` et `solenne` du code restent : la migration de l'Atlas porte déjà `solenne`.

## E. La simulation

Neuf personnes, deux ans, jour après jour, avec les gains de TITAN et sans la pub. « Grande nouveauté » : un habitant, un bâtiment, un niveau, la première vague, le premier grand monstre, un moment de vie, une
fête ou un changement.

| Personne | Habitants à 7 j, 30 j, 1 an | Bâtiments à 7 j, 30 j, 1 an | Tout bâti | Sans rien de neuf, au plus long : an 1, an 2 | Sans grande nouveauté : an 1, an 2 | Attente entre deux étapes, au plus long |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 2, 7, 16 | 1, 4, 11 | semaine 119 | 7 et 7 jours | 7 et 13 jours | 14 jours |
| Régulier, 3 séances | 4, 7, 16 | 3, 5, 11 | semaine 76 | 5 et 6 jours | 7 et 9 jours | 9 jours |
| Très actif, 5 ou 6 séances | 4, 7, 16 | 3, 5, 11 | semaine 62 | 5 et 6 jours | 7 et 10 jours | 7 jours |
| Irrégulier, 0 à 4 séances | 2, 5, 14 | 0, 4, 10 | semaine 109 | 7 et 9 jours | 9 et 12 jours | 22 jours |
| Interruption de 8 semaines | 4, 7, 16 | 3, 5, 11 | semaine 84 | 5 et 6 jours | 7 et 9 jours | 7 jours |
| Constructeur, 3 séances | 4, 7, 16 | 3, 5, 11 | semaine 71 | 5 et 6 jours | 7 et 9 jours | 7 jours |
| Personnalisation, 3 séances | 4, 7, 16 | 3, 5, 8 | ne bâtit que le début | 5 et 6 jours | 7 et 9 jours | sans objet |
| Blessure de 6 semaines, avec le bouton | 4, 7, 16 | 3, 5, 11 | semaine 84 | 5 et 6 jours | 8 et 9 jours | 45 jours, le repos compris |
| Tricheur : un repos la veille de chaque vague | 4, 5, 9 | 3, 3, 6 | jamais | 6 et 16 jours | 26 et 32 jours | 105 jours |

Valeurs du milieu sur sept graines pour les quatre dernières colonnes ; les autres viennent de la graine de référence. Tous les tableaux : `tools/grand-jeu/progression/resultats.md`.

- **Premier mois**, à trois séances : jamais plus de 14 jours sans arrivée ni bâtiment pendant les 45 premiers jours.
- **Récompenses.** Une tous les 2 jours en moyenne à trois séances, tous les 3 à 6 jours à une séance ; jamais plus de 3 et 7 jours. L'irrégulier peut attendre 16 jours : ses semaines vides ne paient pas.
- **Équilibre.** Pièges et réparations ensemble, sur deux ans : 12,5 % des gains pour le régulier, 13 % pour l'irrégulier, 14 % pour l'occasionnel, et **11 % pour le très actif, sous le but de 12 à 18 %** : on
  a préféré des réparations qui se paient en une à deux séances. La première année, 12 % environ à trois séances. Avec la pub : 11,6 % à trois séances, 10,7 % à cinq, 15 % à une.
- **La blessure ne perd rien** : pièces, étapes, chantiers, habitants et pièges posés sont les mêmes au retour, et le village finit six semaines plus tard, pour six de repos.
- **Ennui** (plus de dix jours sans grande nouveauté), sept graines : aucun la première année, sauf chez l'irrégulier pour une graine et chez le tricheur ; la seconde, une à six fois chez l'occasionnel, deux fois
  au plus chez l'irrégulier, une fois au plus chez le très actif, jamais chez les autres, sauf le tricheur. Il reste alors les petites surprises.
- **La preuve que le contenu porte la deuxième année** : sans les moments, les fêtes ni les surprises, le régulier passe 217 jours sans grande nouveauté, le très actif 302.
- **Passer chaque jour ne rapporte rien** : même nombre de pièces, à 2 % près, que passer seulement les jours de séance.

Les essais échouent si l'une de ces exigences n'est plus tenue.

### Ce que la simulation ne prouve pas

1. **Elle compte, elle ne ressent rien.** Une surprise jamais vue peut laisser froid ; une surprise revue peut plaire encore.
2. Ses joueurs regardent tout et choisissent bien. Une vraie personne passe à côté de certaines choses.
3. Elle suppose **tout dessiné**. Aujourd'hui, 9 habitants sur 16, 3 bâtiments sur 12 et une seule lumière existent.

### Ce qui reste faible

1. **L'occasionnel démarre lentement** : deux habitants et un bâtiment la première semaine, puisqu'il ne bouge qu'une fois. Marthe arrive la deuxième.
2. **L'irrégulier attend longtemps entre deux étapes** : 22 à 25 jours au milieu de deux fois soixante parties, plus de 28 jours dans une partie sur six, 42 au pire. Ses semaines vides ne paient pas. C'était déjà vrai avec l'ancienne règle. Il garde deux choix et des moments de vie pendant ce temps.
3. **Qui passe tous les jours a vu presque toutes les surprises en deux ans.** Il faudra en écrire d'autres pour la troisième année.
4. **Une vague sur quatre abîme quelque chose**, et une fois sur dix cela demande environ trois séances à une personne régulière, quatre ou cinq à une personne très active. Laisser faire les habitants reste gratuit.
5. **Qui ne paie jamais finit un peu plus vite, mais garde longtemps un village abîmé** : des mois à mi-parcours, car une vague passe avant que tout soit réparé. On bâtit quand même, dès les premiers jours.
6. **Thaïs suit Ruben de deux semaines seulement**, au lieu de trois : c'est ce qui garde le premier mois et demi plein.
