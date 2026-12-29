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

**Étape 1, faite : trois images fixes du vrai moteur**, dans `apercu/`, plus une quatrième à la hauteur où l'on jouera le plus.
La suite (gestes, vie des habitants, chantiers, attaque, sons) attend un accord sur ces images. Les boutons des images ne font encore rien.

Mesuré dans l'image de 390 x 844, limites entre parenthèses. Ce sont des comptes, pas une vitesse : **aucun téléphone n'a encore été mesuré**.

| Image | Appels de dessin (77) | Triangles (150 000) |
|---|---|---|
| Ensemble | 50 | 133 080 |
| Habitants de près | 29 | 114 747 |
| Fiche de l'auberge | 36 | 102 170 |
| Vue de jeu | 37 | 106 793 |

L'ombre du soleil est redessinée seulement quand un bâtiment change. Cette image-là, une seule, dépasse la limite : 69 appels et 254 104 triangles.
Il faudra l'étaler sur plusieurs images avant l'étape des chantiers.

## Ce qui reste faible

- Trois des quatre habitants ont le même corps et le même sac que le joueur du chapitre 1 : seuls la cape, la chemise et la taille changent.
- Dans la vue d'ensemble, un habitant mesure une vingtaine de points de haut. On le voit bouger, on ne voit pas ce qu'il fait.
- De tout près, l'écorce des rondins et le feuillage des arbres sont grossiers.
- Le puits n'a pas de prix dans `regles-definitives.md` : à décider.

## Entrer dans TITAN

Le village fait partie de la sortie. Ce que cela demande, à préparer avec l'étape 2 :

- **Poids** : 6,8 Mo de données et 0,5 Mo de code compressé. Les habitants en prennent 2,5 et les montagnes 0,9. La vue de haut n'a besoin que des
  silhouettes légères : le corps complet peut arriver après, au premier zoom.
- **Chargement** : jamais au démarrage de l'application. On charge quand la personne ouvre l'écran du village, avec une barre d'avancement.
- **Arrêt** : rien n'est dessiné quand la page est cachée. Il reste à tout arrêter et à rendre la mémoire quand on quitte l'écran.
- **Téléphones modestes** : une version allégée (moins d'herbe, ombre plus petite, image moins fine), choisie d'après une vraie mesure.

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
| Les images des fiches | `node vignettes.mjs` |

`JEU_TRAVAIL` est le dossier des fichiers intermédiaires, `JEU_OUTILS` celui des outils : voir `../chapitre-1/README.md`.
Les prix viennent de `regles-definitives.md` (branche `claude/grand-jeu-economie`). Les phrases sont dans `jeu/textes.mjs`.
