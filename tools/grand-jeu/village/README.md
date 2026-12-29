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

Le chapitre 1 reste tel quel dans `../chapitre-1/` (commit `1ac471b1c`). Le village lui emprunte ses matières, ses personnages et leurs gestes.

## Où on en est

Jouable du début à la fin, au doigt et à la souris :

- **Regarder** : un doigt déplace, deux doigts rapprochent ou éloignent, un appui choisit. Toucher quelqu'un montre ce qu'il fait.
- **Vivre** : Isaure, Marthe, Tomaz, Joren, Lison et Sacha ont chacun leurs tâches et leur outil, se croisent et se parlent. Personne ne les
  dirige. Odile arrive par la route quand l'auberge ouvre.
- **Bâtir** : le puits, l'auberge, la tour de guet. Les habitants accourent, déblaient, vident les tas de pierres, de bois et de paille, puis tout
  le village se met en rang devant le bâtiment et fait la fête.
- **Gagner** : « J'ai fait une séance » donne les pièces de la semaine : 160, 40, 40, 20, 20, puis rien.

L'attaque du héron et la réparation sont écrites mais fermées (`OUVERTE` dans `jeu/attaque.mjs`) tant qu'elles n'ont pas été regardées image par image.

## Règles propres à l'essai

Elles ne changent rien à `regles-definitives.md`.

- **Le puits est offert.** Les règles ne lui donnent pas de prix. C'est le premier geste, montré par un doigt dessiné.
- **On peut enchaîner les travaux.** Les règles disent un travail par semaine active.
- **« Passer à la semaine suivante »** est un bouton d'essai. Dans TITAN, la semaine change toute seule, le lundi.
- Une séance compte ici pour un jour actif, sans vérifier les dix minutes.
- Rien n'est gardé : recharger la page recommence l'essai.

## Ce qui a été mesuré

Des comptes, dans une image de 390 x 844. Ce n'est pas une vitesse : **aucun téléphone n'a encore été mesuré**.

| Moment | Appels de dessin (77) | Triangles (150 000) |
|---|---|---|
| Vue d'ensemble, les trois bâtiments finis | 59 | 91 475 |
| Au pire du chantier du puits | 45 | 98 419 |
| Au pire du chantier de l'auberge | 53 | 117 725 |
| Au pire du chantier de la tour | 58 | 92 746 |

Sur un écran d'ordinateur, plus large, on voit plus de forêt : 133 297 triangles et 60 appels au pire, pendant le chantier de l'auberge.

Quand un bâtiment change, l'ombre du soleil est redessinée par morceaux de 6 500 triangles, un par image. De loin, le décor et l'auberge passent à
une forme deux fois plus légère.

## Ce qui reste faible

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

Deux parties jouées par la machine, sans réseau, en quatre et sept minutes ici : `node atelier/essai.mjs` (normale, au doigt) et
`node atelier/maladroit.mjs` (gestes au hasard, écran tourné, page cachée, puis à la souris). Elles disent ce qui ne marche pas.

`JEU_TRAVAIL` est le dossier des fichiers intermédiaires, `JEU_OUTILS` celui des outils : voir `../chapitre-1/README.md`.
Les prix viennent de `regles-definitives.md` (branche `claude/grand-jeu-economie`). Les phrases sont dans `jeu/textes.mjs`.
