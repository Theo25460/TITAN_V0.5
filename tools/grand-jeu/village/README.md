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
  le village se met en rang devant le bâtiment et fait la fête.
- **Travailler** : chaque bâtiment a ses gestes, avec un vrai objet à toucher. Basile tire de la bière, remue la soupe, coupe le pain et met la pâte au four ; Ruben monte à l'échelle de la
  tour et guette du balcon ; on prend l'air sur la galerie de l'auberge ; Tomaz, Gil et Joren portent les sacs du moulin, dont les ailes tournent ; Maïa joue du luth, de la flûte ou du tambour sur
  la scène, Anselme y raconte, et ceux qui ont fini leur travail viennent s'asseoir sur les bancs, écouter, puis applaudir.
- **La vague** : après quatre jours où l'on a bougé, puis une fois par semaine, quel que soit le nombre de bâtiments, le brouillard monte du lac. Une phrase dit combien d'ombres viennent et combien
  seront arrêtées. Sans la tour, c'est le feu de la place qui les arrête, au bord de sa lumière. Ruben sonne du cor, chacun court au refuge : Nine entre la première avec un adulte, Ruben le dernier, et il ferme. Les ombres (cerf,
  chien, personne voûtée, personne qui porte une barque) sortent de l'eau, hésitent, regardent les lanternes. Le faisceau de la tour s'arrête sur
  l'une d'elles : elle retrouve ses couleurs, puis se défait en brume. Personne n'est tué, personne n'est blessé.
- **Par petits groupes** : trois ombres viennent une par une ; douze, en quatre groupes ; trente-huit, en huit groupes de trois à six, puis la grande, seule. Entre deux groupes, un temps calme.
  Chaque groupe a son passage au bord du lac (trois en tout) et son côté du village : ils ne se croisent pas. Une ombre touchée repart vers l'eau et s'efface en deux secondes. « Encore 14 » dit combien il en reste.
  La caméra montre d'abord le village où l'on court au refuge, puis la rive où la tour travaille, recule quand des ombres passent, et s'approche de la grande.
- **Les pièges** : lanternes 50 pièces, clochettes 85, braises 140. On les pose dès que Ruben sonne et jusqu'à ce que les ombres atteignent la place ;
  les boutons disparaissent alors, et le résultat est calculé une seule fois, avec les pièges posés. Le nombre d'ombres retenues est écrit dessus. Un
  piège qui ne servirait à rien ne se propose pas (décision de la session mère, 29/12).
- **La grande ombre** mène une vague sur quatre : un héron géant et sombre. Il faut trois coups de faisceau. Il retrouve alors toutes ses couleurs et
  s'envole au-dessus du lac.
- **Après** : ce qui est passé a éteint une lanterne ou troué un toit. Le brouillard s'en va, le jour revient, les gens sortent et rallument les
  lanternes à la main. La vague dure 26 secondes pour 3 ombres, 49 pour 12, 73 pour 38, et peut se passer d'un appui ; on arrive alors au même résultat.
- **Réparer** : un appui, 100 pièces pour un bâtiment de niveau 1, et trois habitants ramassent les morceaux tombés, dressent une chèvre et referment le toit botte par botte. Ou bien
  on les laisse faire : c'est gratuit et fini la semaine suivante, puis il reste le même prix à payer, une seule fois, quand on veut. La toute première fois, une seule chose est
  abîmée : 80 pièces au plus, et rien à payer ensuite si on laisse faire.
- **Le bouton d'un piège** dit combien il retient sur ce qui passe encore (« Retient 3 sur 5 »), et se met à jour quand un autre piège est posé. Le moins cher de ceux qui suffisent seuls est un peu plus clair.
- **Voir une vague** (bouton en haut, à côté du son, là où aucune étiquette ne passe) : le village est prêté tout construit avec 500 pièces, et 3, 12 ou 38 ombres arrivent tout de suite.
- **Gagner** : « J'ai fait une séance » donne les pièces de la semaine : 160, 40, 40, 20, 20, puis rien.

- **L'arbre à souvenirs** : au milieu du village, il grandit en quatre tailles avec les souvenirs gardés, une lanterne par souvenir. On s'assoit sur le banc qui l'entoure. On touche l'arbre
  entier : la vue plonge vers le creux du tronc et `J.p.ouvrirSouvenirs(revenir)` ouvre un écran à part (session mémoire). Pour l'essayer : `?arbre=4&souvenirs=20`.

Un arbre qui cache un bâtiment ou quelqu'un s'en va tout à fait, en un tiers de seconde. Il ne reste jamais à moitié effacé.

Le compte est fait d'avance dans `jeu/vagues.mjs` : ce que la phrase du début annonce arrive toujours, sans tirage au sort. **Les nombres et les
prix sont ceux de la session progression** (claude/grand-jeu-progression, b6d314d3f). `node atelier/nombres.mjs dossier` les lit chez elle, écrit
`jeu/nombres.mjs`, puis compare les deux calculs sur 4 000 villages inventés : aucun écart.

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

Des comptes, dans une image de 390 x 844. Ce n'est pas une vitesse : **aucun téléphone n'a encore été mesuré**.

| Moment | Appels de dessin (77) | Triangles (150 000) |
|---|---|---|
| Au téléphone, 192 vues de tout le village, les douze bâtiments au plus haut niveau, seize habitants | 72 | 136 761 |
| Au téléphone, au pire d'une vague de 38 ombres dans ce même village, 649 images de suite | 76 | 144 388 |
| Sur un écran large (640 x 400), les mêmes 192 vues | 72 | 149 820 |
| Sur un écran large, la même vague | 75 | 129 519 |

**Il ne reste presque plus de place** : 180 triangles sur un écran large, un appel de dessin pendant la grande vague. Ce qui s'ajoute doit remplacer quelque
chose. Pour y tenir, cinq habitants au plus ont leur forme complète (quatre de loin), une pièce cachée n'est plus envoyée au dessin, les petits objets ne font
plus d'ombre de loin, le décor passe plus tôt à sa forme légère sur un écran large, et là, pendant une vague, les outils posés à plus de 14 m ne sont plus dessinés.

Pendant une vague, on allège encore (`m.peu`) : une seule personne garde sa forme complète, et seules les grandes choses font une ombre au sol.

Le brouillard, les ombres et le faisceau se calculent pour chaque point de l'image : c'est ce qui risque le plus de peser sur un téléphone. Si l'image
ralentit, le jeu passe seul à un brouillard plus simple, avant de baisser sa finesse.

L'ombre fixe du soleil se calcule **une seule fois, sur la toute première image**. Village complet, au téléphone : cette image compte 77 appels et
231 652 triangles, dont 122 795 pour cette ombre. La toute première image dépasse donc la limite
des triangles, une seule fois, derrière l'écran de chargement. `J.m.mesures.dontOmbreFixe` donne cette part.

Après le choix d'une vague dans l'essai, l'écran restait noir 8,3 secondes. Le village reste maintenant à l'image, avec le mot « Chargement » au bout d'un
tiers de seconde, puis le noir du changement dure 0,65 à 0,78 seconde (ici, réseau bridé à 10 Mbit/s et processeur ralenti quatre fois ; ce n'est pas un
téléphone).

Quand un bâtiment change, l'ombre du soleil est redessinée par morceaux de 6 500 triangles, un par image. De loin, le décor et l'auberge passent à
une forme deux fois plus légère.

## Ce qui reste faible

- Touchées par la lumière, le cerf et le chien font encore un peu jouet. La session finition visuelle en prépare de plus beaux.
- Les ombres ne viennent que du lac. Les remparts sont posés, mais le côté des bois reste à faire.
- Le son du cor est fabriqué par le code et personne ne l'a encore écouté.
- Le faisceau de la tour part encore de la hauteur du niveau 1 : `faisceau`, dans `jeu/fiche-tour.mjs`, dit d'où il doit partir à chaque niveau. La vague doit le lire (`jeu/vague.mjs`).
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

**Qui fait quoi.** Cette branche (`claude/vrai-jeu`) garde la vague, les pièges, le refuge, la réparation, puis Gil et Anselme, l'album, et l'entrée
commune avec TITAN. `claude/village-batiments-poses` pose les autres bâtiments, leurs niveaux, leurs postes de travail et l'ordre d'arrivée ; son
travail sera réuni ici. `claude/grand-jeu-progression` donne les prix et les nombres (`tools/grand-jeu/progression/regles.mjs`, `vagues.mjs`,
`phrases.mjs`) : les lire, ne jamais les recopier à la main. `claude/finition-visuelle` dessine les habitants et les bâtiments.
`claude/village-integration` branche le jeu dans TITAN ; ce que le jeu reçoit et renvoie est dans son `tools/village/CONTRAT-JEU.md`, avec la liste
des noms de fonctions à ne pas changer.

**Où regarder.**

| Pour | Fichier |
|---|---|
| Le déroulé d'une vague, étape par étape (`e_vient`, `e_sonne`, `e_abri`, `e_defend`, `e_leve`, `e_rentre`) | `jeu/vague.mjs` |
| Combien d'ombres, combien d'arrêtées, les prix des pièges, ce qui s'abîme | `jeu/vagues.mjs`, `jeu/nombres.mjs` (écrit par `atelier/nombres.mjs`) |
| Qui vient avec qui, quand, et par quel passage | `jeu/groupes.mjs` |
| Par où passent les ombres, le faisceau qui choisit | `jeu/horde.mjs` |
| À quoi elles ressemblent | `jeu/ombres.mjs`, `atelier/ombres-os.mjs`, `atelier/ombres.py` |
| La grande ombre | `jeu/grande.mjs`, `jeu/heron.mjs` |
| Tout ce qui est propre à un bâtiment : place, phrases, chantier, toit troué, fumée, lampes, gestes, arbres à enlever | sa fiche, dans `jeu/batiments.mjs` et `jeu/fiche-*.mjs` |
| Ce que font les habitants à un bâtiment (prendre l'outil, toucher, laisser une trace) | `jeu/ouvrages.mjs` |
| Quand un niveau s'ouvre, ce qu'il coûte, qui arrive et quand | `jeu/regles.mjs`, avec les nombres de `jeu/nombres.mjs` |
| La nuit, les lampes, le brouillard | `jeu/soir.mjs`, `jeu/lumiere.mjs` |
| Ce que fait chacun, et comment on s'évite | `jeu/metiers.mjs`, `jeu/vie.mjs` |

**Ce qui surprend.** x va vers la gauche de l'écran, z vers le lac, y vers le haut. Le paquet de three.js est réduit : vérifier qu'une classe y est
avant de s'en servir. `J.m.avance(dt)` fait vivre sans dessiner, `J.m.image(dt)` dessine : une vague entière se vérifie en quelques secondes sans
image. Un habitant qui a `absent` est au refuge : tout ce qui compte les gens doit l'ignorer. Une place où l'on envoie quelqu'un, ou une ombre, doit
être une case libre (`ch.ferme`), sinon il tourne autour sans fin.

**Où reprendre (29/12, 21 h UTC).** Les douze bâtiments sont posés, tous les essais passent sauf un : vague de 38 avec un piège, deux croisements trop serrés devant
la porte du refuge (`prochain` et `entrer`, dans `jeu/vague.mjs`). Ensuite, le faisceau et la caméra de la vague doivent lire `faisceau` et `devants` dans la fiche de la tour.

**Ce qui reste, dans l'ordre.** Le côté des bois, maintenant que les remparts sont posés. Les vrais nombres de la progression. Gil et Anselme avec leur vrai
travail. L'entrée commune avec TITAN : partir de l'état reçu, demander chaque geste et attendre la réponse, pause, image fixe quand les
animations sont réduites, dire clairement que le jeu ne peut pas démarrer. Puis l'auberge le soir et son voyageur, la seconde monture de l'écurie, et
l'album : le dessin du village doit rester entièrement calculable à partir de son état et d'une date, sans rien qui dépende de ce qui a été affiché
avant.

## Ajouter un bâtiment

1. Ses formes : `donnees/<nom>-0.glb` (la ruine) à `-3.glb`, et le module livré par la finition visuelle dans `jeu/<nom>.mjs`, copié sans changement.
2. Sa fiche `jeu/fiche-<nom>.mjs`, puis une ligne dans `FICHES` (`jeu/batiments.mjs`, qui explique chaque champ). La clé est le nom des règles.
3. `python atelier/passages.py` : ce qu'il ferme au sol, niveau par niveau. `node atelier/vignettes.mjs <nom>` : ses images.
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

- **Poids** : 6,95 Mo pour un village neuf, tout compris, avant que le serveur ne compresse le code (1,60 Mo de code) ; 10,35 Mo quand tout est construit au plus haut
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
| Les habitants | Livrés par `claude/finition-visuelle` : copier `village-habitants/*.glb` et `*.png` dans `$JEU_TRAVAIL/village/gens/`, puis `node emballer.mjs habitants` ; recopier aussi `outils.mjs` dans `jeu/outils-gens.mjs` |
| Les chemins où l'on peut marcher | `python passages.py`, après tout changement du décor |
| Le refuge seul | `python refuge.py`, puis `node emballer.mjs` ; sa butte d'herbe est faite par `jeu/refuge.mjs` |
| Le cerf, le chien et la personne voûtée | Livrés par `claude/finition-visuelle` (commit `4fd4c0802`, modèles `-ombre`) : les copier dans `$JEU_TRAVAIL/village/ombres/`, puis `node ombres-os.mjs` écrit `donnees/ombres-os.bin` |
| La personne qui porte sa barque | `python ombres.py ../donnees` écrit `donnees/ombres.bin` |
| Les images des fiches | `node vignettes.mjs [forge,ecurie] [niveau]` |

Deux parties jouées par la machine, sans réseau : `node atelier/essai.mjs` (normale, au doigt : la première vague, puis 12 ombres, une réparation
payée, une laissée aux habitants, la remise à neuf, un piège, 38 ombres et « Passer ») et `node atelier/maladroit.mjs` (gestes au hasard, écran tourné, page cachée, puis à
la souris). Elles disent ce qui ne marche pas. Sur une machine lente, `LENT=6` devant la commande ne dessine qu'une image sur six ; le jeu, lui, avance
à chaque pas.

`node atelier/contacts.mjs` joue tous les ouvrages, les trois chantiers et sept vagues, et mesure la distance entre l'outil, ou la main, et sa cible au
moment du contact. Il échoue au-delà de 3 cm, si la personne n'est pas tournée vers ce qu'elle fait, si rien ne change après, ou si elle traverse
quelque chose. Pour une vague, il échoue aussi si le compte annoncé est faux, si Nine n'entre pas la première, si quelqu'un reste dehors, si une ombre
s'approche à moins de 2,50 m ou traverse un mur, si une lanterne reste éteinte, si trop d'ombres se montrent à la fois ou se marchent dessus, si la
grande n'est pas seule quand la tour l'éclaire, ou si cela dure trop (33 secondes pour 3 ombres, 55 pour 12, 76 pour 38). `node atelier/groupes.mjs` vérifie les groupes pour toutes les tailles de vague. `PARLE=1` refait tout en touchant
la personne toutes les cinq secondes. Ceux qui ne jouent pas sont écartés. `SEUL=buche,linge` n'en joue que quelques-uns, `VAGUE=0,2` quelques vagues.

`node atelier/longtemps.mjs [minutes]` laisse vivre le village dans trois états, sans y toucher : aucune erreur, et l'arbre à souvenirs garde ses feuilles.

`JEU_TRAVAIL` est le dossier des fichiers intermédiaires, `JEU_OUTILS` celui des outils : voir `../chapitre-1/README.md`.
Les prix viennent de `regles-definitives.md` (branche `claude/grand-jeu-economie`). Les textes de l'écran sont dans `jeu/textes.mjs`.
La page privée se prépare avec `node atelier/page.mjs dossier`.
