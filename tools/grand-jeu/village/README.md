# Le village, vu de haut

Un prototype : on regarde le village depuis le ciel, les habitants vivent seuls, on touche une ruine pour la reconstruire. Aucun personnage à
diriger. Rien n'est branché dans TITAN.

## Pourquoi cette version

L'avis de Théo sur la version 2 du chapitre 1, mot pour mot :

> Le texte c'est un peu bateau, faut que ce soit plus claire pas besoin de faire le mysterieux un peu mais pas trop ca suffit, le passage avec le
> puit c'est pas tres claire la facon de le reconstruire mais les animations sont tres sympa peut etre indiquer ce qu'il faut faire avec le doit,
> les controles sont un peu moyens (directionnel), le heron est parfois desarticuler, la cloche c'est galère ca marche pas et c'est peut etre
> beaucoup pour une appli de sport ? peut etre faire plus simple non ? au début j'imaginais plus un jeu vue du dessus avec les gens qui se déplace
> quoi pas un avatar a controler ce sera bcp plus simple en plus tu en penses quoi ?

Son avis après avoir joué au village, mot pour mot :

> Cest très bien ! Franchement cest au dessus de mes espérances, si tu as de nouvelles idées de bâtiments et de villageois n'hésite pas a en rajouter
> (toujours avec leurs propres animations et habitudes), attention par contre par exemple un des villageois coupait du bois dans le vide bien
> vérifier la coherence, ce serait cool que quand on clique sur des personnages ils regardent le ciel (donc le joeur) et disent un truc en rapport
> avec la derniere seance, genre "impressionnant ton allure de la semaine dernière" tu vois préparer une 50aine de scénarios differents ca pourrait
> etre chouette

La direction est donc validée. Deux suites ont été données : chaque geste touche un vrai objet, et un habitant que l'on touche répond.

Sur l'attaque du héron, où l'on choisissait une défense, mot pour mot, le 29 décembre :

> de base je voulais pas que ce soit un jeu a choix... je voulais que les habitants fuient vers le refuge et que le village soit défendue par la tour
> de gaie, les monstres auraient du etre des ombres tu vois un peu mysterieux ca colle parfaitement avec le lore ils sortent du brouillard, les hordes
> deviennent de plus en plus grosses (proportionnelles au niveau du joeur), le joueur peux activer des pièges pour ralentir les monstres (ils coutent
> des pieces) comme ca ca ralonge encore plus la durée du jeu, et on reste à une vague par semaine

Le choix, les casseroles et la corde ont donc disparu. La vague d'ombres les remplace.

Sur la vague d'ombres et l'arbre à souvenirs, mot pour mot, le 29 décembre :

> oui l'arbre me plaît, continue comme ça, par contre pour les vagues la les ombres arrivent toutes en mêmes temps cest un bordel...

Sur la vague par petits groupes, mot pour mot, le 29 décembre :

> pour l'attaque, le meme son se repete en boucle, […] trouve des nouveaux sons, cest très mou et très lent, faut que ce soit rapide on va pas passer
> 30min a regarder une attaque tu vois et faut qupn puisse passer et que ca simule les dégâts, fin jsp je trouve l'attaque pas chouette du tout et en
> plus on les vois meme pas faire des degats genre ca se casse tout seul sans contexte a lautre bout tu sais pas pq et oublie les objets et les animaux
> juste des monstres qui s'évapore quand elles sont battue tant que cest pas battue ca reste en vie donc le village peut etre détruit a 100% une fois
> que cest fait elles s'enfuient dans la foret

L'attaque a donc été refaite : des monstres qui courent, frappent et s'évaporent, en quinze secondes pour douze. Un bâtiment ne casse que sous un coup.

Le chapitre 1 reste tel quel dans `../chapitre-1/` (commit `1ac471b1c`). Le village lui emprunte ses matières, ses personnages et leurs gestes.

## Où on en est

Jouable du début à la fin, au doigt et à la souris :

- **Regarder** : un doigt déplace, deux doigts rapprochent ou éloignent, un appui choisit.
- **Vivre** : Isaure, Marthe, Tomaz, Joren, Lison et Sacha ont chacun leurs tâches et leur outil, se croisent et se parlent. Personne ne les
  dirige. Odile arrive par la route quand l'auberge ouvre, Ruben et Nine quand la tour est debout. Ruben guette, Nine cueille des fleurs et saute
  d'une dalle à l'autre. Nine ne travaille jamais aux chantiers.
- **Se parler** : on touche quelqu'un, il finit son geste, se tourne, lève la tête vers nous et dit une phrase sur la dernière séance, puis reprend là
  où il en était. Une petite ligne dit toujours ce qu'il fait. Le toucher encore donne une autre phrase.
- **Toucher de vrais objets** : la bûche se fend, le linge monte sur la corde, le seau se remplit, Isaure prend son bâton contre un piquet, Odile
  pose son panier sur la table avant de s'asseoir. Un essai mesure chaque contact (plus bas).
- **Bâtir** : les douze bâtiments des règles. Le puits a un niveau ; l'auberge, la tour, la forge, l'écurie, les remparts, la tanière, l'infirmerie et le marché en ont trois, en 8 puis 14 étapes que l'on voit monter ; le four, le moulin et la petite scène, un seul, en quatre étapes. À deux, un chantier dure autant qu'à plusieurs : il y a autant de choses à porter que de bras. Les habitants accourent, déblaient, vident les tas de pierres, de bois et de paille, puis tout
  le village se met en rang devant le bâtiment et fait la fête. La vue glisse alors juste ce qu'il faut pour montrer le bâtiment et tout le monde (`rassembler`, `jeu/camera.mjs`), sauf si le joueur a bougé la vue.
- **Travailler** : chaque bâtiment a ses gestes, avec un vrai objet à toucher. Basile tire de la bière, remue la soupe, coupe le pain et met la pâte au four ; Ruben monte à l'échelle de la
  tour et guette du balcon ; on prend l'air sur la galerie de l'auberge ; Tomaz, Gil et Joren portent les sacs du moulin, dont les ailes tournent ; Maïa joue du luth, de la flûte ou du tambour sur
  la scène, Anselme y raconte, et ceux qui ont fini leur travail viennent s'asseoir sur les bancs, écouter, puis applaudir.
- **L'attaque** : après quatre jours où l'on a bougé, puis une fois par semaine. Une fiche dit combien de monstres arrivent, combien la défense en arrêtera et combien de
  bâtiments seront abîmés. Une fois la forge rebâtie, elle dit aussi ce qu'il faut pour que rien ne passe. On appuie sur « Défendre le village ». Ruben sonne du cor, chacun court au refuge : Nine entre la première avec un adulte, Ruben le
  dernier. Personne n'est blessé.
- **Des monstres** : le rôdeur, le griffu, le massif et le géant, qui mène une attaque sur quatre. Ils sortent du brouillard en courant. Un trait de la tour en touche un : il recule, puis part en
  fumée. Il en faut trois pour le géant. Sans la tour, c'est le feu de la place qui les arrête.
- **Les dégâts ont une cause** : un bâtiment ne casse que sous la patte d'un monstre collé à son mur, et la caméra y est avant. Le morceau qu'il touche cède au premier coup ; au second, la chute part de ce trou et gagne le reste.
  Une façade ou un pan de toit bascule et se brise par terre. Le monstre choisit une place que la caméra voit, jamais derrière un toit ou un arbre, et ne frappe que lorsqu'il est à l'image. Les douze ont deux états de dégâts. Les règles ne cassent jamais le puits : les siens servent si elles changent. Ce qui vole est de la
  matière du bâtiment : planches, pierres, chaume ou toile. Tant qu'un monstre n'est pas battu, il passe au bâtiment suivant : tout le
  village peut être abîmé. À la fin, les survivants se retrouvent à la lisière, se retournent, leurs yeux s'allument, et la forêt les avale. Trop loin d'elle, le géant se retourne là où il est et se fond dans le brouillard.
- **Par petits groupes** : jamais plus de cinq monstres à la fois, et le géant vient seul, à la fin. Un groupe sort du brouillard ; le suivant entre quand il n'en reste qu'un ou deux. Ils viennent
  du lac, puis de la forêt, d'un côté et de l'autre. En haut à gauche : « Encore 24 », et pourquoi l'un d'eux passe (« La tour recharge, il passe ! », puis « La forge est touchée »). La caméra est sur chaque coup.
- **Vite** : 7 secondes pour 3 monstres, 15 pour 12, 38 pour 38, et 40 au plus. Un appui sur « Passer », dès le début, montre tout de suite le même résultat.
- **Les pièges** : aucun au début du jeu, et avant la forge personne n'en parle. À l'arrivée de Thaïs, le jeu montre la forge à rebâtir. Niveau 1 : lanternes (50 pièces) et clochettes (85) ; niveau 2 : braises
  (140) ; niveau 3 : les trois plus forts. Dès l'annonce d'une attaque, la fiche dit ce qu'il faut : « Pour que rien ne passe : un piège à clochettes, 85 pièces. », et un seul bouton achète tout. S'il manque des
  pièces, elle dit combien, et combien de séances cela fait. Si rien ne peut tout arrêter, elle dit combien de bâtiments seront abîmés avec la meilleure défense. Pour choisir un par un, on touche la forge ou Thaïs :
  la vue va au râtelier. Un piège est payé tout de suite, reste jusqu'à l'attaque, agit une fois sous nos yeux, puis disparaît. On peut en prendre deux du même, trois en tout.
- **Réparer** : le bilan tient en deux phrases. « Tout réparer, 450 » : un appui, et une équipe de deux va à chaque bâtiment, ramasse les morceaux, dresse une chèvre et referme le toit ; « Passer » finit
  tout de suite. Si le dernier chantier date d'une semaine et que tout payer empêcherait le suivant, « Tout réparer » garde de quoi le payer et le dit : « On garde 110 pièces pour ton prochain chantier. » (`aGarder` de la progression, comparé sur 6 000 villages.) S'il manque des pièces, un seul appui répare tout ce qu'elles permettent, dans l'ordre de la règle (la tour, les remparts, puis du moins cher au plus cher) : « Réparer trois bâtiments ». S'il n'y a pas de quoi en réparer deux, le bouton nomme le premier. Ou bien on laisse faire les habitants : c'est gratuit,
  un tiers des toits est bouché chaque semaine où l'on bouge, puis il reste à payer la remise à neuf, une seule fois, quand on veut. Un bâtiment abîmé garde son niveau.
- **Voir une attaque** (bouton en haut, à côté du son) : le village est prêté tout construit avec 500 pièces, et 3, 12 ou 38 monstres arrivent.
- **Gagner** : « J'ai fait une séance » donne les pièces de la semaine : 160, 40, 40, 20, 20, puis rien.

- **L'arbre à souvenirs** : au milieu du village, il grandit en quatre tailles avec les souvenirs gardés, une lanterne par souvenir. On s'assoit sur le banc qui l'entoure. On touche l'arbre
  entier : la vue plonge vers le creux du tronc et `J.p.ouvrirSouvenirs(revenir)` ouvre un écran à part (session mémoire). Pour l'essayer : `?arbre=4&souvenirs=20`.
  Quand on demande moins de mouvement, il n'y a pas de plongée. Tant que cet écran est ouvert, le village ne se dessine plus.
- **La boîte aux lettres** : à côté du puits, visible dès la première vue. Quand il y a du courrier, un petit drapeau bleu se lève et une enveloppe dépasse : ni chiffre, ni bulle.
  `J.p.l.boite.lever(oui)` la règle ; la toucher appelle `J.p.ouvrirBoite()`. Tant que personne ne le fournit, on s'en approche et le drapeau remue.
- **La tanière finie** s'ouvre au toucher avec `J.p.ouvrirTaniere()`, s'il est fourni ; avant, sa fiche a un bouton de plus, « Voir les trouvailles ». Sinon, la fiche habituelle.
- **Quelqu'un a quelque chose à montrer** : `J.p.signe("odile")` lui fait lever le bras vers nous de temps en temps, quand il a une main libre. `J.p.signe(null)` arrête. Le toucher marche comme d'habitude.

Un arbre qui cache un bâtiment ou quelqu'un s'en va tout à fait, en un tiers de seconde. Il ne reste jamais à moitié effacé.

Le compte est fait d'avance dans `jeu/vagues.mjs` : ce que la phrase du début annonce arrive toujours, sans tirage au sort. **Les nombres et les
prix sont ceux de la session progression** (claude/grand-jeu-progression, 11292ae92). `node atelier/nombres.mjs dossier` les lit chez elle, écrit
`jeu/nombres.mjs`, puis compare les deux calculs sur 4 000 villages inventés (les vagues, les pièges en vente, ce qu'il faut acheter), et la réserve de « Tout réparer » sur 6 000 : aucun écart. La clôture n'est pas dessinée : elle n'est pas comptée.

## Règles propres à l'essai

Elles ne changent rien à `regles-definitives.md`.

- **Le puits est offert.** Les règles ne lui donnent pas de prix. C'est le premier geste, montré par un doigt dessiné.
- **On peut enchaîner les travaux.** Les règles disent un travail par semaine active.
- **« Passer à la semaine suivante »** est un bouton d'essai. Dans TITAN, la semaine change toute seule, le lundi.
- Une séance compte ici pour un jour actif, sans vérifier les dix minutes.
- **Les séances sont inventées** (`jeu/seances-essai.mjs`), et la fiche le dit. Chaque appui sur « J'ai fait une séance » en ajoute une autre et
  avance le jour de l'essai. Les phrases et la règle qui choisit viennent de `../phrases/` (branche `claude/grand-jeu-phrases`), copiées sans
  changement ; `jeu/parole.mjs` est le seul endroit qui les appelle.
- Rien n'est gardé, sauf la liste des phrases déjà dites : recharger la page recommence l'essai.

## Ce qui a été mesuré

Des comptes, au téléphone dans une image de 390 x 844, et sur un écran large de 1440 x 900. Ce n'est pas une vitesse : **aucun téléphone n'a encore été mesuré**.

| Moment | Appels de dessin (80) | Triangles (150 000) |
|---|---|---|
| Au téléphone, 192 vues de tout le village calme, les douze bâtiments au plus haut niveau, seize habitants | 52 | 107 891 |
| Au téléphone, une attaque de 38 monstres dans ce même village, sans piège ou avec trois | 55 | 106 870 |
| Au téléphone, une attaque de 12 monstres avec un piège ; de 3 monstres | 49 ; 45 | 87 748 ; 83 398 |
| Au téléphone, après l'attaque de 38 : le bilan, puis les réparations | 58 | 112 921 |
| Au téléphone, la fête à la fin d'un chantier (marché, auberge et tanière, niveau 3), avant le changement de formes du 30/12 | 47 | 80 418 |
| Sur un écran large, les mêmes 192 vues | 56 | 135 603 |
| Sur un écran large, la même attaque ; la fiche juste avant | 52 ; 54 | 123 151 ; 132 801 |
| Sur un écran large, après l'attaque : le bilan, puis les réparations | 61 | 135 783 |

Une seule image a dépassé ces nombres : 145 468 triangles sur un écran large, au moment où la vue saute sur tout le village abîmé, avant que chacun reprenne sa forme légère. Mesurée une fois avant le 30/12, elle n'est pas revenue dans les dernières mesures (135 783 au pire).

**Quelle forme on voit** (30/12). La forme complète ou légère se choisit d'après la taille à l'écran, en pixels par mètre (`moteur.mjs`, `parMetre`), la même règle pour un téléphone et un écran
large : un bâtiment est complet à partir de 17 pixels par mètre, un habitant n'est réduit au plus simple qu'au-dessous de 14. Avant, un écran large montrait l'étal du marché
sans ses fruits, et Isaure avait un visage gris dès que la caméra était haute. La foule vue de loin reçoit aussi les mêmes matières et la même lumière que de près (`habits.mjs`, `foule`).
`atelier/formes.mjs` le vérifie sur trois écrans : aucune forme légère là où elle se verrait, et la même couleur de près et de loin.

Une partie de la marge gagnée par l'allègement a servi à cela. Pour tenir le budget, chacun cède dans cet ordre (`gens.mjs`, `alleger`) : au-dessus de 118 000 triangles, les trois habitants
complets passent à leur forme de loin ; au-dessus de 134 000, le décor et les bâtiments passent plus tôt à la leur. Un téléphone lent n'a que des formes de loin pour les habitants.
`atelier/poids.mjs` dit ce que pèse chaque chose, et échoue au-delà d'une limite (`MAX=150000,80`). D'où vient la place : les faces que l'on ne voit jamais ne sont plus dessinées
(`atelier/vues.mjs`, à relancer si un modèle change), le décor est rangé par cases et tient en un dessin (`jeu/mosaique.mjs`), les objets lointains ont une forme simple (`jeu/choses.mjs`).
Un bâtiment change de forme en un tiers de seconde, les deux mêlées point par point : rien ne saute quand on zoome. Une pièce cachée n'est plus envoyée au dessin, les petits objets ne font
plus d'ombre de loin, et sur un écran large, pendant une attaque, les outils posés à plus de 14 m ne sont plus dessinés.

Pendant une attaque, on allège encore (`m.peu`) : une seule personne garde sa forme complète, et seules les grandes choses font une ombre au sol.

Le brouillard et le trait de la tour se calculent pour chaque point de l'image : c'est ce qui risque le plus de peser sur un téléphone. Si l'image
ralentit, le jeu passe seul à un brouillard plus simple, avant de baisser sa finesse.

L'ombre fixe du soleil se calcule une fois, avant la première image, en plusieurs morceaux (`m.preparerOmbre`). La première image compte 84 386 triangles
au téléphone et 125 537 sur un écran large (377 356 et 394 201 avant ce partage). `m.premiere` garde la pire image du chargement.

Après le choix d'une attaque dans l'essai, l'écran restait noir 8,3 secondes. Le village reste maintenant à l'image, avec le mot « Chargement » au bout d'un
tiers de seconde, puis le noir du changement dure 0,65 à 0,78 seconde (ici, réseau bridé à 10 Mbit/s et processeur ralenti quatre fois ; ce n'est pas un
téléphone).

Quand un bâtiment change, l'ombre du soleil est redessinée par morceaux de 6 500 triangles, un par image. De loin, le décor et l'auberge passent à
une forme deux fois plus légère.

## Ce qui reste faible

- Un bâtiment entier tombe en une demi-seconde environ : la chute part bien de la patte, mais les morceaux du bout opposé se détachent jusqu'à 10 m d'elle à la fin (forge, auberge, infirmerie, remparts).
- Entre deux groupes, la caméra traverse le village sans monstre à l'image : 1,4 seconde de suite au plus, et 8 à 30 % d'une attaque de 38 selon les bâtiments et les pièges.
- Sur quelques coups (quatre au plus par attaque), le bout de la patte passe derrière un poteau ou un bord de toit. Le corps et l'endroit frappé restent visibles.
- Dans de rares villages (17 fois sur 3 000 attaques calculées), un monstre coincé par les débris se fond dans le brouillard et ressort plus loin.
- La limite de 40 secondes n'est pas tenue partout : la plus longue de ces 3 000 attaques dure 40,9 secondes.
- Personne n'a encore écouté les sons de l'attaque. Ce sont ceux de la proposition A, en attendant un choix.
- Quand quelqu'un se retourne en marchant, ses pieds glissent encore un peu. De très près, les feuilles des choux restent simples.
- Assise et vue de loin, la jupe de Solène perce encore un peu son tablier ; sa forme complète n'a pas ce défaut. Et quand on touche quelqu'un toutes les cinq secondes pendant les réparations, Joren prend un sac à 3,1 cm de sa main, pour une limite de 3.
- Dans un passage étroit, deux personnes bloquées face à face se serrent pour passer : on les voit à 37 cm l'une de l'autre, un court instant.
- Un arbre du bord cache parfois le pied d'un mur abîmé quand personne n'y travaille ; il s'efface dès que les habitants réparent.
- À l'échelle de la tour, les mains tiennent chaque barreau, mais les pieds marchent sans s'y poser.
- Au niveau 3 de la tour, la cloche et la poulie barrent la galerie : Ruben reste du côté du village.
- Quand un arbre s'en va, son ombre reste au sol.
- Un habitant assis dos à la vue, ou qui tient un outil à deux mains, tourne seulement le buste et la tête : on voit son profil, pas son visage.
- Un habitant qui travaille finit d'abord son geste : on attend parfois une à trois secondes avant qu'il parle. Trois points le montrent.
- Le toit du puits cache une partie de ce qui se passe derrière lui.
- Les murs de l'auberge montent d'un bloc, rangée par rangée : on ne voit pas chaque pierre arriver, comme au puits.
- Dans la vue d'ensemble, un habitant mesure une vingtaine de points : on le voit bouger, on ne voit pas ce qu'il fait.

## Pour reprendre ce travail

Écrit pour une session qui arrive. L'ordre des demandes vient de la session qui suit les missions ; elle joue avant de prévenir Théo.

**Qui fait quoi.** Cette branche (`claude/vrai-jeu`) garde l'attaque, les pièges, le refuge, la réparation, puis Gil et Anselme, l'album, et l'entrée
commune avec TITAN. `claude/village-batiments-poses` pose les autres bâtiments, leurs niveaux, leurs postes de travail et l'ordre d'arrivée ; son
travail sera réuni ici. `claude/grand-jeu-progression` donne les prix et les nombres (`tools/grand-jeu/progression/regles.mjs`, `vagues.mjs`,
`phrases.mjs`) : les lire, ne jamais les recopier à la main. `claude/finition-visuelle` dessine les habitants et les bâtiments.
`claude/village-integration` branche le jeu dans TITAN ; ce que le jeu reçoit et renvoie est dans son `tools/village/CONTRAT-JEU.md`, avec la liste
des noms de fonctions à ne pas changer.

**Où regarder.**

| Pour | Fichier |
|---|---|
| Le déroulé d'une attaque (`loin`, `fiche`, `attaque`, `calme`, `reste`), « Passer » | `jeu/vague.mjs` |
| La caméra pendant l'attaque : qui elle suit, quand elle se pose, à quelle vitesse elle glisse | `jeu/oeil.mjs` |
| Combien de monstres, combien d'arrêtés, les prix des pièges, ce qui s'abîme | `jeu/vagues.mjs`, `jeu/nombres.mjs` (écrit par `atelier/nombres.mjs`) |
| La fiche d'attaque, l'achat, le râtelier de Thaïs | `jeu/interface.mjs` (`ouvrirAttaque`, `ouvrirPieges`), `jeu/vague.mjs` (`conseil`, `acheter`), `jeu/partie.mjs` (`chezThais`), leurs phrases : `PIEGE` dans `jeu/textes.mjs` |
| Le plan : qui casse quoi, à quelle seconde, qui est battu et quand (calcul pur, fait une seule fois) | `jeu/attaque.mjs` |
| Comment chacun court, frappe, recule, s'enfuit | `jeu/horde.mjs` |
| À quoi ils ressemblent | `jeu/monstres.mjs`, `donnees/monstres/` (copiés de `claude/village-personnages`, 6b2f6d2bd) |
| Les bâtiments abîmés, ce qui en tombe | `jeu/toits.mjs`, `jeu/degats.mjs` (tous les gravats en un seul dessin), `jeu/eclats.mjs` et `donnees/*-degats.glb` (`claude/finition-visuelle`, cae8b2678), `jeu/fracas.mjs` (les petits morceaux, et de quoi ils sont faits) |
| Les sons, jamais deux fois de suite le même | `jeu/bruits.mjs`, `sons-attaque/` |
| Tout ce qui est propre à un bâtiment : place, phrases, chantier, toit troué, fumée, lampes, gestes, arbres à enlever | sa fiche, dans `jeu/batiments.mjs` et `jeu/fiche-*.mjs` |
| Ce que font les habitants à un bâtiment (prendre l'outil, toucher, laisser une trace) | `jeu/ouvrages.mjs` |
| Quand un niveau s'ouvre, ce qu'il coûte, qui arrive et quand | `jeu/regles.mjs`, avec les nombres de `jeu/nombres.mjs` |
| La nuit, les lampes, le brouillard | `jeu/soir.mjs`, `jeu/lumiere.mjs` |
| Ce que fait chacun, et comment on s'évite | `jeu/metiers.mjs`, `jeu/vie.mjs` |

**Ce qui surprend.** x va vers la gauche de l'écran, z vers le lac, y vers le haut. Le paquet de three.js est réduit : vérifier qu'une classe y est
avant de s'en servir. `J.m.avance(dt)` fait vivre sans dessiner, `J.m.image(dt)` dessine : une attaque entière se vérifie en quelques secondes sans
image. Un habitant qui a `absent` est au refuge : tout ce qui compte les gens doit l'ignorer. Une place où l'on envoie quelqu'un, ou un monstre, doit
être une case libre (`ch.ferme`), sinon il tourne autour sans fin. Une grue de réparation (`chevre`) ferme deux mètres sur six : si elle bouche le seul passage, on fait le tour du village avec sa planche. Après
l'avoir placée, `node atelier/encore.mjs <nom>` doit dire « réparé » en moins de 60 secondes.

**Ne pas demander la taille d'une image à la carte graphique** (`textureSize`). Dans l'émulateur Android, le village tombait 12 fois sur 20 à l'ouverture ; sans cette question, 0 fois sur 20
(mesure de la session d'installation, 30/12). La taille des quatre images du sol est posée au chargement (`uTailles`, `lumiere.mjs`, fonction `sol`), et `atelier/niveaux.mjs` refuse son retour.

**Où reprendre (30/12, 2 h UTC).** L'attaque refaite est jouable avec les douze bâtiments, et acceptée par la session qui suit les missions. Les seize habitants refaits sont réunis. Un modèle ravagé retouché se branche seul : copier `<nom>-<niveau>.glb` et
`<nom>-<niveau>-degats.glb` dans `donnees/`, `eclats.mjs` dans `jeu/`, puis `node atelier/vues.mjs <nom>-<niveau>,…` (les faces que l'on ne voit jamais ; `verifier` dit lesquelles sont à refaire) et
`node atelier/vignettes.mjs <nom>`.

**Ce qui reste, dans l'ordre.** Le côté des bois, maintenant que les remparts sont posés. Gil et Anselme avec leur vrai
travail. L'entrée commune avec TITAN : partir de l'état reçu, demander chaque geste et attendre la réponse, pause, image fixe quand les
animations sont réduites, dire clairement que le jeu ne peut pas démarrer. Puis l'auberge le soir et son voyageur, la seconde monture de l'écurie, et
l'album : le dessin du village doit rester entièrement calculable à partir de son état et d'une date, sans rien qui dépende de ce qui a été affiché
avant.

## Ajouter un bâtiment

1. Ses formes : `donnees/<nom>-0.glb` (la ruine) à `-3.glb`, et le module livré par la finition visuelle dans `jeu/<nom>.mjs`, copié sans changement.
2. Sa fiche `jeu/fiche-<nom>.mjs`, puis une ligne dans `FICHES` (`jeu/batiments.mjs`, qui explique chaque champ). La clé est le nom des règles.
3. `node atelier/emballer.mjs clair`, puis `python atelier/passages.py sites` : ce qu'il ferme au sol, niveau par niveau (à refaire dès qu'une forme change). `node atelier/vignettes.mjs <nom>` : ses images.
4. Vérifier : `SEUL=chantier CHANTIER=<nom> node atelier/contacts.mjs`, `SEUL=<geste>,<geste> node atelier/contacts.mjs` (avec `NIVEAU=1`, `2`, `3`) et
   `node atelier/encore.mjs <nom>`. Puis le regarder de près, le jour et le soir.

Rien d'autre dans le jeu ne nomme un bâtiment. Ce qu'une fiche peut dire en plus, quand il le faut :

| Champ | Ce que cela fait |
|---|---|
| `abords` | des objets que le jeu ajoute autour (le tonneau, la marmite, le tambour : `jeu/meubles.mjs`), par niveau |
| `clos` | des cases où l'on ne marche plus, par niveau |
| `reserve`, `chantier` avec `2: {…}`, `3: {…}` | ce qui change pour bâtir ce niveau-là ; `devants` et `photos` : la vue et l'image de la fiche, par niveau |
| `vit` | une chose qui bouge toute seule : le renard, les ailes du moulin (`jeu/ailes.mjs`) |
| `etages`, puis `etage` dans un geste | un endroit où l'on monte : `bas`, `haut`, `d` ; avec `barreaux`, c'est une échelle |
| `flamme` | un feu de plus, comme au sommet de la tour |
| `faisceau` | d'où part chaque lumière de la tour, par niveau |
| `presse` dans un geste | on y va dès que l'on a fini ce que l'on faisait : le public d'un concert |
| `des`, `jusque` dans un geste | à partir de quel niveau, jusqu'à quel niveau |

## Entrer dans TITAN

- **Poids** : 7,42 Mo pour un village neuf, tout compris, avant que le serveur ne compresse le code (7,78 millions d'octets ; un Mo compte ici 1 048 576 octets) ; environ 5,8 Mo une fois compressé (calculé ici, pas mesuré en ligne) ; environ 12,3 Mo avant compression quand tout est construit au plus haut
  niveau, avec les seize habitants. Un niveau ne se charge que quand il est bâti.
- **Chargement** : jamais au démarrage de l'application. On charge quand la personne ouvre l'écran du village. La barre d'avancement est faite.
- **Arrêt** : page cachée, plus rien n'est dessiné. `J.quitter()` arrête tout et rend la mémoire ; c'est essayé.
- **Téléphones modestes** : si les images prennent trop de temps, le village réduit sa finesse d'affichage par paliers. À régler d'après une vraie
  mesure.

## Regarder et refaire

```
node atelier/photo.mjs "village/index.html?pas" /tmp/vues "J.v.poser(0,2,1); J.m.image(.1)"
```

`?pas` arrête le temps. `&etat=puits,auberge,tour,forge:3` montre les bâtiments finis, au niveau voulu ; `&semaine=44` fait venir les habitants de cette semaine-là. `J.v.poser(x, z, zoom)` place la vue, de 0 (tout près) à 1 (tout loin).

| Pour refaire | Commande, dans `atelier/` |
|---|---|
| Les matières dessinées | `python matieres.py` |
| Le gazon, les touffes, les feuilles | `python matieres_sol.py [gazon] [touffes] [houppier]`, puis `node emballer.mjs images`. La grille de l'image et ses réglages : `IMAGE.md` |
| Le lieu et les bâtiments | `python village.py` (Python avec `bpy`), plan dans `plan.py` |
| Les fichiers de `donnees/` | `node emballer.mjs` |
| Les habitants | Livrés par `claude/village-personnages` (1438ec044), déjà emballés : copier `donnees/gens/`, `jeu/habits.mjs` (leur matière) et `jeu/vivant.mjs` (souffle, regard, paupières) sans changement. `FINS` (`jeu/gens.mjs`) liste ceux qui ont une image de relief `-r.ktx2` : n'y mettre un nom que si le fichier est là, sinon la page ne s'ouvre pas |
| Les chemins où l'on peut marcher | `python passages.py`, après tout changement du décor |
| Le refuge seul | `python refuge.py`, puis `node emballer.mjs` ; sa butte d'herbe est faite par `jeu/refuge.mjs` |
| Les monstres | Livrés par `claude/village-personnages` : copier `jeu/monstres.mjs` et `donnees/monstres/` sans changement |
| Les images des fiches | `node vignettes.mjs [forge,ecurie] [niveau]` |
| Les trois pièges et le râtelier de Thaïs | `python pieges.py /tmp/jeu/pieges 1024` (avec `bpy`, une minute), puis `node pieges-emballer.mjs /tmp/jeu/pieges` ; leurs images : `node vignettes-pieges.mjs` ; pour les regarder posés, en action et usés : `node planche-pieges.mjs dossier` |

Deux parties jouées par la machine, sans réseau : `node atelier/essai.mjs` (normale, au doigt : la première attaque, puis 12 monstres et tout réparer, 12 encore
et laisser faire les habitants, la remise à neuf, un piège, 38 monstres et « Passer », puis 38 en entier) et `node atelier/maladroit.mjs` (gestes au hasard, écran tourné, page cachée, puis à
la souris). Elles disent ce qui ne marche pas. Sur une machine lente, `LENT=6` devant la commande ne dessine qu'une image sur six ; le jeu, lui, avance
à chaque pas. `node atelier/boutique.mjs` suit les pièges, du début du jeu à l'attaque : rien avant la forge, la forge proposée à l'arrivée de Thaïs, l'achat, le piège qui sert puis disparaît.

`node atelier/blocage.mjs 3000` joue des milliers d'attaques au hasard avec les vrais monstres sur la vraie carte, sans dessiner (village, pièges, rythme des images, pièges achetés avant
ou après l'ouverture de la fiche) : chacune doit finir, casser ce qui est annoncé et montrer chaque piège. Les tas de débris y ferment vraiment le passage : un monstre coincé plus de 0,7 seconde se fond dans le brouillard et ressort plus loin, et l'essai compte ces « déblocages ». À relancer après tout changement dans `horde.mjs`, `chemins.mjs` ou `pieges.mjs` : le
30 décembre, une attaque restait bloquée sans fin quand le piège était posé avant la fiche, et aucun autre essai ne le voyait.

`node atelier/contacts.mjs` joue tous les ouvrages, les chantiers et douze attaques, et mesure la distance entre l'outil, ou la main, et sa cible au
moment du contact. Il échoue au-delà de 3 cm, si la personne n'est pas tournée vers ce qu'elle fait, si rien ne change après, ou si elle traverse
quelque chose. Pour une attaque, il échoue aussi si ce que la fiche annonce n'arrive pas, si Nine n'entre pas la première, si quelqu'un reste dehors, si un monstre s'approche à moins de 2,50 m de
quelqu'un ou traverse un mur, si un bâtiment casse sans coup, sous le coup d'un monstre battu, hors de l'image, ou si le premier morceau qui se détache est à plus de 3,5 m de l'endroit frappé (de milieu à point : un pan de façade est large), si un piège n'emporte pas le compte annoncé, si les survivants ne se retrouvent pas à la
lisière, ou si cela dure trop (9 secondes pour 3 monstres, 17 pour 12, 40 pour 38). `node atelier/plan.mjs 20000` vérifie le calcul seul, sur des villages au hasard. `PARLE=1` refait tout en touchant
la personne toutes les cinq secondes. Ceux qui ne jouent pas sont écartés. `SEUL=buche,linge` n'en joue que quelques-uns, `VAGUE=0,2` quelques attaques.

`SEUL=bords node atelier/contacts.mjs` (compris dans la série entière) suit pas à pas tous les habitants et toutes les bêtes de trois villages, avant, pendant et après une attaque : personne ne doit
passer à moins de 30 cm des pierres du feu, du puits, du décor ou d'un bâtiment, mesuré sur les vraies formes et non sur la grille. Qui a sa place contre un mur s'en approche sur le dernier mètre, sans
jamais traverser. `BORDS=feu`, `12` ou `38` n'en suit qu'un ; `--tout` donne chaque passage trop près et chaque place contre un mur. Le jeu tient cette distance dans `jeu/chemins.mjs` : `marcher` pour les gens
et le renard (une largeur, `MARGE`), `aller` pour les monstres (inchangé). Une grille d'un demi-mètre ne voit pas le milieu d'un passage de 70 cm : `BORDS`, dans ce fichier, en donne le vrai bord.
Deux limites voulues (`jeu/vie.mjs`) : sur un chantier ou une réparation, celui qui travaille au milieu du passage se contourne en frôlant un mur, jamais le feu (`frole`) ; et quand deux personnes sont face à face dans
une ruelle depuis six secondes, l'une revient sur ses pas jusqu'au premier endroit dégagé, puis reprend son trajet (`ceder`).

`node atelier/coups.mjs [dossier] [3|1,2,3]` joue une attaque de 38 et s'arrête à chaque dégât des onze bâtiments. Il échoue si :
- la patte est à plus de 1 m de ce qui casse, ou à plus de 0,80 m du mur. Quand le bâtiment s'effondre, le morceau frappé est déjà tombé : on mesure alors de la patte au trou (1 m), puis du trou à ce qui part en premier (0,35 m) ;
- la chute, qui avance par vagues de 0,07 seconde, saute un vide de plus de 0,35 m. Sans ces deux mesures, une chute partie de l'autre bout du bâtiment passait inaperçue ; essayé exprès, elle est maintenant refusée sur neuf bâtiments sur onze (le marché et le four sont trop petits pour faire la différence) ;
- moins de la moitié du corps du monstre est visible à l'écran ;
- plus de 15 % de l'image défile en un trentième de seconde (un saut sec), ou si aucun monstre n'est à l'écran pendant plus de 1,5 seconde.

`ATTAQUE=12` change le nombre de monstres (3, 12 ou 38), `PIEGES=conseil` ou `PIEGES=lanternes,braises` pose des pièges, `VILLAGE=40` tire une autre attaque : en changer après chaque réglage, une seule attaque ne prouve rien.

La colonne « patte vue » informe, elle ne fait pas échouer. Avec un dossier, il garde trois photos par dégât : les regarder, un chiffre ne dit pas si l'on comprend. `TAILLE=1440x900` pour un grand écran.

`node atelier/touches.mjs` touche la boîte aux lettres, l'arbre et la tanière, demande le signe de la main à chacun, vérifie la réserve de « Tout réparer », et que toute la
fête d'un chantier tient à l'écran, pour chaque bâtiment.

`node atelier/longtemps.mjs [minutes]` laisse vivre le village dans trois états, sans y toucher : aucune erreur, et l'arbre à souvenirs garde ses feuilles.

`JEU_TRAVAIL` est le dossier des fichiers intermédiaires, `JEU_OUTILS` celui des outils : voir `../chapitre-1/README.md`.
Les prix viennent de `regles-definitives.md` (branche `claude/grand-jeu-economie`). Les textes de l'écran sont dans `jeu/textes.mjs`.
La page privée se prépare avec `node atelier/page.mjs dossier`.
