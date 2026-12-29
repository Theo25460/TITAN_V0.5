# L'arbre à souvenirs : ce qu'il reçoit, ce qu'il dit

L'intérieur est accepté par Théo (29/12/2026). Aucun écran de TITAN ne l'ouvre encore : l'installation le branche. L'arbre vu du dehors est celui du
village ; ce module n'en dessine aucun.

## Deux morceaux

1. **Les règles**, pures : `js/core/village-souvenirs.js` (`TitanVillageSouvenirs`, français compris) et `js/core/village-souvenirs-langues.js` (`en`, `de`), produits par
   `tools/build-village.mjs` et copiés dans l'application. Se chargent après `village-moteur.js` et `village-vie.js`.
2. **L'écran** : `emballer()` de `emballer.mjs` rend `{ js, css }`, à placer dans la page du village (`tools/build-village-jeu.mjs`). Le programme pose
   `TitanArbreSouvenirs = { ouvrirArbre, preparer, LUMIERE }`. Il lui faut une page et WebGL 2 ; sans WebGL, il montre la liste. 60 Ko, 21 Ko compressés.

`entree`, ce que rend `arbreSouvenirs`, est un objet simple : il passe tel quel dans un message. Rien n'y est calculé après coup, textes compris.

## `arbreSouvenirs` reçoit

| Champ | Quoi |
|---|---|
| `seances` | `journal.map(seanceDeSouvenir)`. Ni note, ni ressenti, ni cœur, ni lieu ne passent |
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
| `village()` | `"lumiere"`, ou `{ image, creux }`, ou `null`, ou une promesse. Appelé en entrant **et** en sortant |
| `calme` | Vrai si la personne demande moins de mouvement : la liste, sans plongée |
| `quand` | Les réponses, ci-dessous |

### Le passage, avec l'arbre du village

1. On touche l'arbre. Le jeu joue `entree(taille)` de `village-batiments/arbre.mjs`, puis `regler({ plonge })` de 0 à 1 : l'écran entier est `LUMIERE`, rgb(255, 242, 199).
2. Là, `ouvrirArbre(hote, entree, { village: () => "lumiere", … })`. L'intérieur commence sur la même couleur ; `dedans()` dit que le jeu peut s'arrêter.
3. On sort. `dehors()` : le jeu reprend, à `plonge: 1`, sous l'intérieur. `sorti()` : l'intérieur a rendu la main sur la même couleur ; le jeu rejoue 1 vers 0, caméra à reculons.

Dans le jeu de `claude/vrai-jeu` (`f810c56f5`), les étapes 1 et 3 sont déjà faites par `J.p` ; il reste à fournir l'étape 2 :

```js
J.p.ouvrirSouvenirs = (revenir) => ouvrirArbre(hote, entree, { village: () => "lumiere", calme, quand: { ...ecrans, sorti: revenir } });
```

- `revenir` va dans `sorti`, pas dans `dehors` : avant, on verrait le village sous l'intérieur qui se referme.
- `hote` : un élément fixe, plein écran, au-dessus de l'interface du jeu, et qui laisse passer les doigts (`pointer-events: none`) tant que l'écran est fermé.
- Le jeu continue de dessiner derrière l'intérieur : l'arrêter à `dedans` et le reprendre à `dehors` épargne un téléphone modeste. Il n'a pas encore de quoi le faire.
- Le jeu plonge aussi quand la personne a demandé moins de mouvement. Dans ce cas, appeler `ouvrirArbre` tout de suite, sans plongée.

Essayé dans un navigateur, réseau coupé, avec `?arbre=4&souvenirs=20` : deux allers-retours de suite, avec et sans mouvement réduit, sans erreur, et le village répond ensuite.

Avec `calme`, pas de plongée du tout : ni `entree()`, ni `plonge`. L'intérieur s'ouvre en liste.

Le secours, quand la caméra ne peut pas y aller : `village()` rend `{ image, creux: { x, y, r } }` et l'intérieur zoome lui-même dans l'image. `image` : exactement ce qui est à
l'écran, sans boutons ; une toile WebGL se donne juste après un dessin, dans le même tour, ou en copie. `creux` : le milieu du creux et son demi-diamètre, en parts de l'image
(`x` et `r` de la largeur, `y` de la hauteur). Sans réponse au bout d'une demi-seconde, ou avec `null` : un simple fondu.

### Si le jeu vit dans son cadre isolé

Un message d'entrée, `souvenirs` : ce que rend `arbreSouvenirs()`, à renvoyer quand une séance change. Quatre de sortie : `{ seance: id }`, `{ page: jour }`, `{ masquer: id }`,
`{ remettre: [ids] }`. `village-messages.js` refuse ce qu'il ne connaît pas : les y inscrire. La police Archivo doit être dans le cadre.

`preparer()` calcule d'avance le bois et les images : à appeler quand le village ne fait rien.

## L'écran dit

| `quand` | L'appelant fait |
|---|---|
| `seance(id)` | Ouvre la séance |
| `page(jour)` | `accesPage(pages, jour, { plus, garde })` : ouvre la page, ou montre l'offre. Les bulles sont gratuites pour tous |
| `masquer(id)`, `remettre(ids)` | Ajoute ou retire de sa liste. L'écran s'est déjà mis à jour |
| `dedans()`, `dehors()` | Le village n'est plus visible : il peut s'arrêter de dessiner. Il va l'être : il reprend, avant l'appel à `village()` |
| `sorti()` | L'écran s'est retiré tout seul |

Il rend `{ mettre(entree), sortir(), retour(), fermer(), liste(oui) }`. `mettre` : une séance ajoutée, corrigée ou supprimée, une autre langue. `retour` : la
touche retour d'Android. `fermer` : sans passage, au changement de compte par exemple.

## Pour l'installation

- **Les souvenirs masqués** se gardent avec le compte : une liste d'identifiants, `seance <id>` ou `village <type>`. `masquer(id)` en ajoute un, `remettre(ids)` en retire. Un
  identifiant inconnu ne gêne pas : ne jamais nettoyer la liste, surtout quand le journal n'est pas complet.
- **Le temps de chaque kilomètre du GPS de TITAN** (`js/app/sortie-model.js`, `sessionDetails`, et l'application) n'est pas gardé avec la séance. S'il l'était dans
  `details.gpxStats.splits`, comme pour une montre, « 5 km sous 30 minutes » marcherait aussi à l'intérieur d'une longue sortie. Rien à changer ici.
