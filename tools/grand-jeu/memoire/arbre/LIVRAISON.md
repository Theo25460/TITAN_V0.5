# L'arbre à souvenirs : ce qu'il reçoit, ce qu'il dit

L'intérieur est accepté par Théo (29/12/2026). Aucun écran de TITAN ne l'ouvre encore : l'installation le branche. L'arbre vu du dehors est celui du
village ; ce module n'en dessine aucun.

## Deux morceaux

1. **Les règles**, pures : `arbreSouvenirs(o)` de `../bulles.mjs`. Tournent partout, y compris dans l'application sans page web.
2. **L'écran** : `ouvrirArbre(hote, entree, o)` de `vue.mjs`, avec `arbre.css`. Il lui faut une page (WebGL 2) : le site, ou la vue isolée du jeu.

`entree`, ce que rend `arbreSouvenirs`, est un objet simple : il passe tel quel dans un message. Rien n'y est calculé après coup, textes compris.

## `arbreSouvenirs` reçoit

| Champ | Quoi |
|---|---|
| `seances` | `journal.map(seanceDeSouvenir)` de `../mesures.mjs`. Ni note, ni ressenti, ni cœur, ni lieu ne passent |
| `complet` | Vrai seulement si tout le journal est là. Sinon aucune première fois ni aucun record, et l'écran dit que les séances arrivent |
| `jour` | Aujourd'hui, `AAAA-MM-JJ` |
| `village` | La partie, comme pour `souvenirs()`. `null` : seulement le sport |
| `masques` | Les identifiants masqués, gardés par l'appelant. Un identifiant est lié à la séance, pas au nom de la bulle |
| `pages` | Les jours des pages de l'album : `souvenirs(…).map((p) => p.jour)`. Vide : pas de bouton |
| `langue` | Le paquet `fr`, `en` ou `de` de `../langues/arbre/`. Un seul suffit |
| `nomDuSport` | `(id) => TitanSports.label(id)`, dans la même langue |

## `ouvrirArbre` reçoit

| Option | Quoi |
|---|---|
| `hote` | Un élément positionné qui recouvre exactement l'image du village |
| `village()` | Rend `{ image, creux: { x, y, r } }`, ou une promesse, ou `null`. Appelé en entrant **et** en sortant : la lumière du village a pu changer |
| `calme` | Vrai si la personne demande moins de mouvement : la liste, sans plongée |
| `quand` | Les réponses, ci-dessous |

`image` : une toile, une image, une `ImageBitmap`, exactement ce qui est à l'écran, sans boutons. Avec une toile WebGL, la donner juste après un dessin, dans
le même tour, ou une copie : sinon elle est vide. `creux` : le milieu du creux du tronc et son demi-diamètre, en parts de l'image (`x` et `r` de la largeur, `y`
de la hauteur). Si la caméra s'approche d'abord de l'arbre, donner l'image à l'arrivée. Sans image au bout d'une demi-seconde : un simple fondu.

`preparer()` calcule d'avance le bois et les images : à appeler quand le village ne fait rien.

## L'écran dit

| `quand` | L'appelant fait |
|---|---|
| `seance(id)` | Ouvre la séance |
| `page(jour)` | `accesPage(pages, jour, { plus, garde })` de `../acces.mjs` : ouvre la page, ou montre l'offre. Les bulles sont gratuites pour tous |
| `masquer(id)`, `remettre(ids)` | Ajoute ou retire de sa liste. L'écran s'est déjà mis à jour |
| `dedans()`, `dehors()` | Le village n'est plus visible : il peut s'arrêter de dessiner. Il va l'être : il reprend, avant l'appel à `village()` |
| `sorti()` | L'écran s'est retiré tout seul |

Il rend `{ mettre(entree), sortir(), retour(), fermer(), liste(oui) }`. `mettre` : une séance ajoutée, corrigée ou supprimée, une autre langue. `retour` : la
touche retour d'Android. `fermer` : sans passage, au changement de compte par exemple.

## Reste à décider par l'installation

- **Où garder les souvenirs masqués.** Sur l'appareil seulement, ils reviennent sur un téléphone neuf. Avec le compte, il faut une migration : pas accordée.
- **Le temps de chaque kilomètre du GPS de TITAN** (`js/app/sortie-model.js`, `sessionDetails`, et l'application) n'est pas gardé avec la séance. S'il l'était dans
  `details.gpxStats.splits`, comme pour une montre, « 5 km sous 30 minutes » marcherait aussi à l'intérieur d'une longue sortie. Rien à changer ici.
