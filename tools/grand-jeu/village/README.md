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

Le chapitre 1 reste tel quel dans `../chapitre-1/` (commit `1ac471b1c`). Le village lui emprunte ses matières, ses personnages et leurs gestes.

## Où on en est

Jouable du début à la fin, au doigt et à la souris :

- **Regarder** : un doigt déplace, deux doigts rapprochent ou éloignent, un appui choisit.
- **Vivre** : Isaure, Marthe, Tomaz, Joren, Lison et Sacha ont chacun leurs tâches et leur outil, se croisent et se parlent. Personne ne les
  dirige. Odile arrive par la route quand l'auberge ouvre.
- **Se parler** : on touche quelqu'un, il finit son geste, se tourne, lève la tête vers nous et dit une phrase sur la dernière séance, puis reprend là
  où il en était. Une petite ligne dit toujours ce qu'il fait. Le toucher encore donne une autre phrase.
- **Toucher de vrais objets** : la bûche se fend, le linge monte sur la corde, le seau se remplit, Isaure prend son bâton contre un piquet, Odile
  pose son panier sur la table avant de s'asseoir. Un essai mesure chaque contact (plus bas).
- **Bâtir** : le puits, l'auberge, la tour de guet. Les habitants accourent, déblaient, vident les tas de pierres, de bois et de paille, puis tout
  le village se met en rang devant le bâtiment et fait la fête.
- **Se défendre** : une fois le puits, l'auberge et la tour bâtis, le héron arrive. On choisit une défense d'un appui, des casseroles ou des cordes.
  Trois habitants décrochent les casseroles du râtelier et tapent dessus avec une louche ; deux tendent la corde. Les autres courent sous la toile de
  l'abri. Le héron donne un coup de bec, puis repart. Bien choisi : une chose abîmée, et il retrouve ses couleurs. Mal choisi : deux. Personne n'est
  blessé. L'attaque dure une demi-minute.
- **Réparer** : un appui, 50 pièces, et trois habitants ramassent les morceaux tombés, dressent une chèvre et referment le toit botte par botte. Ou bien
  on les laisse faire : c'est gratuit et fini la semaine suivante, puis la remise à neuf coûte 100 pièces, quand on veut.
- **Gagner** : « J'ai fait une séance » donne les pièces de la semaine : 160, 40, 40, 20, 20, puis rien.

Un arbre qui cache un bâtiment ou quelqu'un s'en va tout à fait, en un tiers de seconde. Il ne reste jamais à moitié effacé.

`OUVERTE` dans `jeu/attaque.mjs` ouvre ou ferme l'attaque ; `node atelier/page.mjs` n'emporte le héron que si elle est ouverte.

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
| Vue d'ensemble, les trois bâtiments finis | 62 | 109 313 |
| Au pire du chantier du puits | 50 | 115 686 |
| Au pire du chantier de l'auberge | 64 | 134 231 |
| Au pire du chantier de la tour | 70 | 114 854 |
| Au pire de l'attaque et des réparations | 63 | 119 361 |
| Au pire d'une partie entière, jouée au doigt | 63 | 132 291 |

Sur un écran d'ordinateur, plus large, on voit plus de choses : 148 468 triangles et 68 appels au pire, quand les habitants accourent à l'auberge.
C'est tout près de la limite. Pour y tenir, cinq habitants au plus ont leur forme complète (quatre de loin), une pièce cachée n'est plus envoyée au
dessin, les petits objets ne font plus d'ombre de loin, et le décor passe plus tôt à sa forme légère sur un écran large.

Quand un bâtiment change, l'ombre du soleil est redessinée par morceaux de 6 500 triangles, un par image. De loin, le décor et l'auberge passent à
une forme deux fois plus légère.

## Ce qui reste faible

- Le héron n'a qu'un point faible, le bruit. Les règles en prévoient quatre ; deux défenses sur quatre se jouent ici.
- L'attaque se passe toujours au même endroit, devant l'auberge, et se joue une seule fois.
- Quand un arbre s'en va, son ombre reste au sol.
- Un habitant assis dos à la vue, ou qui tient un outil à deux mains, tourne seulement le buste et la tête : on voit son profil, pas son visage.
- Un habitant qui travaille finit d'abord son geste : on attend parfois une à trois secondes avant qu'il parle. Trois points le montrent.
- Le toit du puits cache une partie de ce qui se passe derrière lui.
- Les murs de l'auberge montent d'un bloc, rangée par rangée : on ne voit pas chaque pierre arriver, comme au puits.
- Dans la vue d'ensemble, un habitant mesure une vingtaine de points : on le voit bouger, on ne voit pas ce qu'il fait.

## Entrer dans TITAN

- **Poids** : 7,2 Mo à l'ouverture, tout compris, avant que le serveur ne compresse le code ; 0,2 Mo de plus quand Odile arrive.
- **Chargement** : jamais au démarrage de l'application. On charge quand la personne ouvre l'écran du village. La barre d'avancement est faite.
- **Arrêt** : page cachée, plus rien n'est dessiné. `J.quitter()` arrête tout et rend la mémoire ; c'est essayé.
- **Téléphones modestes** : si les images prennent trop de temps, le village réduit sa finesse d'affichage par paliers. À régler d'après une vraie
  mesure.

## Regarder et refaire

```
node atelier/photo.mjs "village/index.html?pas" /tmp/vues "J.v.poser(0,2,1); J.m.image(.1)"
```

`?pas` arrête le temps. `&etat=puits,auberge,tour` montre les bâtiments finis. `J.v.poser(x, z, zoom)` place la vue, de 0 (tout près) à 1 (tout loin).

| Pour refaire | Commande, dans `atelier/` |
|---|---|
| Les matières dessinées | `python matieres.py` |
| Le lieu et les bâtiments | `python village.py` (Python avec `bpy`), plan dans `plan.py` |
| Les fichiers de `donnees/` | `node emballer.mjs` |
| Les habitants | Livrés par `claude/finition-visuelle` : copier `village-habitants/*.glb` et `*.png` dans `$JEU_TRAVAIL/village/gens/`, puis `node emballer.mjs habitants` ; recopier aussi `outils.mjs` dans `jeu/outils-gens.mjs` |
| Les chemins où l'on peut marcher | `python passages.py` |
| Les images des fiches | `node vignettes.mjs` |

Deux parties jouées par la machine, sans réseau : `node atelier/essai.mjs` (normale, au doigt ; `CHOIX=corde` joue le mauvais choix) et
`node atelier/maladroit.mjs` (gestes au hasard, écran tourné, page cachée, puis à la souris). Elles disent ce qui ne marche pas.

`node atelier/contacts.mjs` joue tous les ouvrages, les trois chantiers et trois attaques avec leurs réparations, et mesure la distance entre l'outil, ou la main, et sa cible au moment du
contact. Il échoue au-delà de 3 cm, si la personne n'est pas tournée vers ce qu'elle fait, si rien ne change après, ou si elle traverse quelque chose.
`PARLE=1` refait tout en touchant la personne toutes les cinq secondes. `SEUL=buche,linge` n'en joue que quelques-uns,
`SEUL=attaque` les attaques seules : personne à moins de 1,50 m du héron, la corde reste dans les mains, les outils reviennent au râtelier.

`JEU_TRAVAIL` est le dossier des fichiers intermédiaires, `JEU_OUTILS` celui des outils : voir `../chapitre-1/README.md`.
Les prix viennent de `regles-definitives.md` (branche `claude/grand-jeu-economie`). Les textes de l'écran sont dans `jeu/textes.mjs`.
La page privée se prépare avec `node atelier/page.mjs dossier`.
