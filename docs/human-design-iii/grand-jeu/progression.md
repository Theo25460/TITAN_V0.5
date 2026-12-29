# Le grand jeu : la progression, règles de référence

**Version du 29/12/2026.** Cette page fait foi pour bâtir, ouvrir, réparer, accueillir et surprendre. **Rien n'est encore branché.** Le mode d'emploi pour coder est dans
`tools/grand-jeu/progression/LISEZMOI.md`. En cas de doute, le code de ce dossier a raison ; `tests/grand-jeu-progression.test.mjs` le vérifie.

### Ce qu'elle remplace dans `regles-definitives.md`

| Passage | Devient |
|---|---|
| « Bâtir », premier paragraphe : un travail par semaine, niveau 2 après 5 travaux, niveau 3 après 14 | B1, B2, B3 ci-dessous. **Le tableau des prix et des effets reste valable** |
| « Se défendre », premier point : 2 jours actifs et 7 jours entre deux Effacés | B5. Le premier Effacé vient toujours après 4 jours actifs |
| « Réparer », le tableau des prix | B6. Le délai, la fermeture et les trois choix ne changent pas |
| « Réparer », dernier point : complet à 24 travaux | 27 niveaux, avec les trois petits bâtiments |
| « Les phrases », les exemples de prix | Les mêmes phrases, avec les prix de B6 ; les étapes sont dans `progression/phrases.mjs` |

Tout le reste de `regles-definitives.md` tient : ce qui ne change jamais, les gains, les styles, les malus, la caravane, l'aventurier.

## En une minute

**La première semaine, tout commence.** En trois séances, quatre habitants sont là et trois bâtiments sont debout. Tu choisis lequel monter, dès le premier jour.

**Le premier mois reste plein.** Tomaz arrive au douzième jour. Au vingt-deuxième, Ruben monte à la tour, avec sa fille Nine, sept ans, et ses cailloux. Jamais plus de deux semaines sans une arrivée ou un
bâtiment.

**Ensuite, ça ralentit doucement.** Un habitant toutes les quatre ou cinq semaines, jusqu'à la fin de la première année. Tout finir demande environ seize mois à trois séances par semaine, et plus d'un an même en
bougeant six fois.

**On ne regarde jamais une barre qui se remplit.** Chaque jour où tu bouges te donne une étape de chantier. Un gros bâtiment monte morceau par morceau.

**Il y a toujours une raison de passer.** Chaque jour, une ou deux petites choses à voir : deux personnes qui se disputent un banc, un renard, la première neige. Elles ne rapportent rien. Si tu ne passes pas,
tu ne perds rien.

**Les habitants se dévoilent.** Seize personnes, six moments importants chacune. Ils t'attendent, dans l'ordre, aussi longtemps qu'il faut. Un moment par semaine environ, pendant deux ans.

**La deuxième année vit aussi.** Quand tout est bâti, il reste les moments, neuf fêtes par an, les saisons qui ne reviennent pas pareilles, un arbre qui grandit, et Nine aussi.

**Les attaques font mal, mais rarement.** Deux par mois au plus, et réparer coûte plus cher. La toute première coûte 80 pièces au plus. On peut toujours laisser faire les habitants.

**Se reposer n'est jamais puni.** La sixième séance de la semaine ne donne rien de plus. Un jour de repos montre toujours quelque chose. Après deux mois d'absence, personne n'est parti et rien n'a cassé.

**Ce qu'on ne sait pas.** Un ordinateur a compté les nouveautés. Il ne sait pas si elles font sourire. Pour cela, il faut des gens qui jouent.

## A. Le calendrier, à trois séances par semaine

| Quand | Qui est là | Ce qui est bâti | Ce qu'on découvre |
|---|---|---|---|
| Jour 1 | Isaure et Joren | Le puits (offert), la tour | Le village vit déjà ; chacun a une manie |
| Jour 3 | Marthe | Les remparts | Qui parle à qui |
| Jour 7 | Lison : **4 habitants** | L'auberge : **3 bâtiments** | Une ou deux petites choses par jour |
| Semaine 2 | Tomaz, jour 12 | La tour passe au niveau 2 au jour 15 | Le premier Effacé, le premier moment de vie, une première fête |
| Semaine 4 | **Ruben et Nine**, jour 22 : 7 | L'écurie ; la tanière au jour 29 : **5 bâtiments** | Un père qui guette, une fille qui compte ses cailloux |
| 3 mois | Thaïs, Odile : 9 | La forge : 6. L'auberge et la tanière au niveau 2 | Le printemps. Les amitiés se voient |
| 6 mois | Solène, Cyprien, Sacha : 12 | L'infirmerie, puis le marché, huitième, au jour 141 | L'été. 25 moments de vie vécus |
| 1 an | Basile, Gil, Maïa, Anselme : 16 | Le four (jour 225), le moulin (239), la scène (283) : 11. 23 niveaux sur 27 | 51 moments. Le tour des saisons |
| Vers 16 mois | 16 | **Tout est bâti**, semaine 72 (65 sans rien dépenser en styles) | Un moment tous les huit jours |
| 2 ans | 16 | Rien à bâtir depuis sept mois | Les 96 moments. Nine touche enfin la corde du puits |

## B. Les règles

**Les gains, les prix des huit bâtiments, les malus, les styles et la caravane ne bougent pas.**

| | Avant | Règle | Pourquoi |
|---|---|---|---|
| 1. Bâtir | Un travail par semaine | **Une étape par jour où l'on a bougé**, cinq par semaine au plus, comme les pièces. Elle ne se perd jamais et se pose aussi un jour de repos. Annulable le jour même | La première semaine ne donnait qu'un bâtiment |
| 2. Gros travaux | Un niveau se paie d'un coup | Même prix, en **quatre étapes** au niveau 2, **sept** au niveau 3. Le bâtiment sert pendant les travaux | On ne regarde plus ses économies pendant cinq semaines. Qui a des semaines vides attend moins |
| 3. Ouvrir | Tout le niveau 1 dès le début | Tour, remparts, auberge d'abord. Écurie avec Tomaz, forge avec Thaïs, infirmerie avec Solène, marché avec Cyprien, four avec Basile, scène avec Maïa. Tanière après l'écurie, moulin après le four. Niveau 2 après 2 niveaux finis, niveau 3 après 8 | Étaler les découvertes sans rien augmenter. Il reste toujours deux choix au moins |
| 4. Habitants | Dix, tous là en huit semaines | Seize. Les premiers selon les jours où l'on a bougé, puis selon les **semaines où l'on a bougé** : 4, 6, 11, 15, 19, 24, 29, 34, 39, 44. Tomaz au sixième jour, ou à la troisième semaine | La régularité compte, pas la quantité : une ou six séances font venir les gens au même rythme |
| 5. Effacés | 7 jours et 2 jours actifs entre deux | **10 jours et 3 jours actifs, deux au plus en 30 jours** | 51 attaques par an deviennent 24 |
| 6. Réparer | 40, 50, 90, 120 | **80 la clôture, 110, 190, 250 selon le niveau.** Plus tard, le double, comme avant. **La première attaque qui abîme ne touche qu'une chose et coûte 80 au plus**, même sur un gros bâtiment ; laissée aux habitants, elle ne laisse rien à payer | Moins d'attaques, donc chacune compte. Les réparations prennent environ 7 % des gains |
| 7. Absence | L'Effacé annoncé frappe le jour du retour | Après sept jours sans séance, il laisse deux jours | **Défaut constaté** : après 68 jours d'absence, le village était abîmé au retour |
| 8. Trois petits bâtiments | Rien | Four 320, moulin 420, scène 520. Un seul niveau, deux étapes. Aucun effet sur les pièces ni les attaques | De quoi bâtir entre sept et dix mois |
| 9. Chaque jour | Rien de prévu | Une ou deux petites choses à voir, un moment de vie quand il est prêt, un changement du village quand il y en a un. **Aucune pièce, aucune série, aucun compte à rebours** | Une raison de passer, jamais une obligation |

**Laisser faire les habitants reste gratuit ce jour-là, et s'affiche en même temps que les prix**, avant tout appui (`laisserFaire`). Personne n'est jamais obligé de payer.

## C. Les surprises

`surprises.mjs` choisit, `bibliotheque.mjs` contient les textes. Même village, même jour : même réponse, sans horloge ni hasard ni lieu.

- **191 petites choses**, en quinze familles : à deux 28, bâtiments 23, manies 22, animaux 16, liens 15, en solitaire 14, météo 14, matin et soir 12, fausses alertes 9, été, automne et hiver 7 chacun,
  printemps 6, jour de séance 6, jour de repos 5. Rareté : 116 courantes, 66 rares, 9 très rares.
- **Une ou deux par jour.** Le premier mois, presque tout est inédit. Ensuite, une chose jamais vue tous les cinq jours environ : la réserve dure deux ans.
- **Pas de répétition visible** : 24 jours au moins avant de revoir une courante, 60 une rare, 200 une très rare. Jamais moins de 14 jours, même quand le village est petit.
- La météo est **inventée** d'après la saison. L'application ne demande aucun lieu. Les saisons sont celles de l'hémisphère nord.
- Les fausses alertes (une ombre au loin, Ruben qui sonne pour un nuage) comblent l'espace entre deux Effacés.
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

Sept personnes, deux ans, jour après jour. « Grande nouveauté » : un habitant, un bâtiment, un niveau, un Effacé jamais vu, un moment de vie, une fête ou un changement.

| Personne | Habitants à 7 j, 30 j, 1 an | Bâtiments à 7 j, 30 j, 1 an | Tout bâti | Sans rien de neuf, au plus long : an 1, an 2 | Sans grande nouveauté : an 1, an 2 | Attente entre deux étapes, au plus long |
|---|---|---|---|---|---|---|
| Occasionnel, 1 séance | 2, 7, 16 | 1, 4, 11 | semaine 103 | 7 et 7 jours | 7 et 13 jours | 14 jours |
| Régulier, 3 séances | 4, 7, 16 | 3, 5, 11 | semaine 72 | 5 et 6 jours | 7 et 9 jours | 14 jours |
| Très actif, 5 ou 6 séances | 4, 7, 16 | 3, 5, 11 | semaine 63 | 5 et 7 jours | 7 et 10 jours | 13 jours |
| Irrégulier, 0 à 4 séances | 2, 5, 14 | 0, 3, 10 | semaine 97 | 7 et 9 jours | 9 et 11 jours | 26 jours |
| Interruption de 8 semaines | 4, 7, 16 | 3, 5, 11 | semaine 81 | 5 et 6 jours | 7 et 9 jours | 14 jours |
| Constructeur, 3 séances | 4, 7, 16 | 3, 5, 11 | semaine 65 | 5 et 6 jours | 7 et 9 jours | 12 jours |
| Personnalisation, 3 séances | 4, 7, 16 | 3, 5, 8 | ne bâtit que le début | 5 et 6 jours | 7 et 9 jours | sans objet |

Valeurs du milieu sur sept graines pour les quatre dernières colonnes ; les autres viennent de la graine de référence. Tous les tableaux : `tools/grand-jeu/progression/resultats.md`.

- **Premier mois**, à trois séances : jamais plus de 14 jours sans arrivée ni bâtiment pendant les 45 premiers jours.
- **Récompenses.** Une tous les 2 jours en moyenne à trois séances, tous les 3 à 6 jours à une séance ; jamais plus de 3 et 7 jours. L'irrégulier peut attendre 16 jours : ses semaines vides ne paient pas.
- **Équilibre.** Les réparations prennent 6 à 8 % des gains la première année : 7,0 % pour le régulier, 7,4 % pour le très actif, 6,6 % pour l'irrégulier.
- **Ennui** (plus de dix jours sans grande nouveauté), sept graines : aucun la première année, sauf chez l'irrégulier pour deux graines ; la seconde, deux à cinq fois chez l'occasionnel, une fois au plus
  chez l'irrégulier et le très actif, jamais chez les autres. Il reste alors les petites surprises.
- **La preuve que le contenu porte la deuxième année** : sans les moments, les fêtes ni les surprises, le régulier passe 240 jours sans grande nouveauté, le très actif 289.
- **Passer chaque jour ne rapporte rien** : même nombre de pièces, à 2 % près, que passer seulement les jours de séance.

Les essais échouent si l'une de ces exigences n'est plus tenue.

### Ce que la simulation ne prouve pas

1. **Elle compte, elle ne ressent rien.** Une surprise jamais vue peut laisser froid ; une surprise revue peut plaire encore.
2. Ses joueurs regardent tout et choisissent bien. Une vraie personne passe à côté de certaines choses.
3. Elle suppose **tout dessiné**. Aujourd'hui, 9 habitants sur 16, 3 bâtiments sur 12 et une seule lumière existent.

### Ce qui reste faible

1. **L'occasionnel démarre lentement** : deux habitants et un bâtiment la première semaine, puisqu'il ne bouge qu'une fois. Marthe arrive la deuxième.
2. **L'irrégulier attend 26 jours entre deux étapes au plus long, 32 dans le pire cas** (37 avant le passage à quatre et sept étapes). Il garde deux choix et des moments de vie pendant ce temps.
3. **Qui passe tous les jours a vu presque toutes les surprises en deux ans.** Il faudra en écrire d'autres pour la troisième année.
4. **Thaïs suit Ruben de deux semaines seulement**, au lieu de trois : c'est ce qui garde le premier mois et demi plein.
