# Ce que le jeu du village reçoit et renvoie

Le jeu (`tools/grand-jeu/village`) est repris tel quel, à chaque version acceptée, et emballé par `node tools/build-village-jeu.mjs`. Il tourne dans
un cadre isolé, le même sur le site et dans l'application : aucun réseau, aucun stockage, aucun compte. `tools/village/liaison-jeu.mjs` fait le lien :
c'est lui qui change quand le jeu change de forme. Les messages, eux, sont ceux de `js/core/village-messages.js`.

## Le jeu reçoit

| Message | Contenu |
|---|---|
| `donnees` | Ses fichiers. D'abord la base d'un village neuf : `{ octets }` dans l'ordre, puis `{ fin: true }`. Ensuite chaque lot demandé, de même avec son nom (`{ lot, octets }`, `{ lot, fin: true }`), ou `{ lot, absent: true }` s'il n'a pas pu être lu : la chose garde alors son dessin d'avant. Le jeu les demande comme avant (`fetch(ou(f))`) : l'emballage répond à la place du réseau. |
| `etat` | L'état complet, à l'arrivée puis après chaque changement. Ses champs sont juste dessous. |
| `parole` | `{ id, texte }` : la phrase d'un habitant touché. Vide : montrer ce qu'il fait. |
| `refus` | `{ n, code, phrase }` : le geste `n` est refusé. Montrer `phrase`. |

`etat` contient :

- `jour` (aaaa-mm-jj), `langue` (`fr`, `en`, `de`), `calme` (vrai : pas de voyage de caméra, pas d'animation d'interface) ;
- `ecran.pieces` ; `ecran.gens` : les habitants arrivés, et eux seuls ;
- `ecran.batiments[]` : `id`, `niveau` (0 à 3, ce qui est debout), `vers` (le niveau en cours, ou null), `etape` et `sur` (« étape 2 sur 3 »), `prix`, `manque`,
  `commence`, `non` (null : on peut construire ; sinon la raison), `attend`, `phase` (0 à 3 : fondations, murs, toit), `fragile` (une réparation reste à finir) ;
- `ecran.geste` : la seule chose à faire maintenant. `genre` : `batir`, `choisir`, `defendre`, `reprendre`, `seance` ;
- `ecran.degats` : `choses[{ id, prix, manque }]`, `laisse` ; `ecran.quete`, `ecran.expedition`, `ecran.moment` ;
- `ecran.pause` : le village se repose, sans jamais dire pourquoi. Ni vague ni pièce ; on peut bâtir et réparer ;
- à la prochaine version du jeu acceptée, un seul oui ou non de plus : `platre`, le personnage porte un plâtre et une béquille. Jamais la date ;
- `ecran.attaque` a aussi, pour la fiche du jeu : `entrent` (combien arrivent aux maisons), `entrees[]` (le même nombre sans piège, avec le premier, avec les deux
  premiers…), `tout` (il ne restera rien debout), `sert[id]` `{ arrete, affaiblit, sauve, effet: { cle, n } }` (ce que
  chaque piège change ; `sauve` : les réparations de moins ; `effet` : ce que l'écran en dit. « avec » : utile seulement avec un autre ; « plusieurs » : seulement avec le même, ou à trois (« Un seul ne suffit pas ») ; « peu » : il ne change rien, et ne s'achète pas) ;
- `courrier` : combien de courriers à lire. Au-dessus de zéro, le drapeau de la boîte se lève. `ecran.moment.qui` : l'habitant qui fait signe ;
- `ecran.attaque` (null : rien ne vient, ou le village se repose) : `arrive`, `la` (les monstres sont là), `grande`, `ombres`, `force`, `arretees` et `passent`
  (en force : leur somme fait `force`), `choses` (ce qui sera abîmé), `cout`, `pieges` (posés), `offres[{ id, prix, manque, plus, effet, non }]`.
  `vente` : faux avant la forge ; `offres` est alors vide et `textes.thais` dit pourquoi. Un piège qui demande un niveau de plus : `non: "FORGE"`, `effet: { cle: "forge", n: niveau }`.
  `parade` `{ pieges, prix, manque, casses }` ou null : ce qu'il faut acheter. `casses` à 0 : le moins cher pour que rien ne passe. Sinon rien n'y suffit, et c'est ce qui sauve le plus
  de bâtiments, au plus bas prix ; `casses` dit combien seront abîmés quand même. Un seul calcul, dans les règles (`progression/vagues.mjs`, `secours`) : le serveur le refait et refuse
  toute autre liste. Un seul bouton, `{ v: "parer", pieges: ecran.attaque.parade.pieges }`, sans rien y changer : tout est posé, ou rien. L'événement rendu : `{ type: "parer", pieges, prix, casses }`.
  `textes.parade` `{ dit, bouton, manque }` : la phrase avec son prix, le mot du bouton, et ce qui manque. Quand `manque` n'est pas vide, la phrase se montre, pas le bouton. Le jeu et les deux listes montrent ces mots-là.
  Chez Thaïs, un piège à la fois : `{ v: "poser", piege }`. `pieges` garde l'ordre d'achat, et le même piège peut y être deux ou trois fois : le jeu les pose tous sur le chemin ;
  Rien n'est tiré au sort : ce qui est annoncé est ce qui se passe ;
- `evenements[]` : ce que le dernier geste a fait (`{ type: "batir", id, etape, sur, niveau, fini }`…), dit une seule fois : un état envoyé pour une autre raison n'en a pas ;
- `vie` : ce que le village a de nouveau à montrer aujourd'hui ;
- `textes` : `bouton` et `phrase` du geste du moment, `nouvelles[]`, `noms[id]`, `faits[id]` (« Auberge : niveau 1 terminé. ») et `fiches[id]`
  (`titre`, `dit`, `prix`, `ou`, `manque`, `bouton`).

## Le jeu renvoie

| Message | Quand |
|---|---|
| `pret` | Le programme est là, il attend ses données et l'état. |
| `besoin` | `{ lots: ["gens-lison", "auberge-2", "auberge-2-abime", "attaque"] }` : ce dont le village a besoin de plus que la base. Demandé tout de suite pour ce qui est déjà là, puis quand cela sert. Les noms viennent de l'emballage ; un autre nom fait refuser le message. |
| `recu` | Une tranche de données en texte est arrivée : l'application envoie alors la suivante. Le site envoie des octets et n'en a pas besoin. |
| `debout` `{ dessine: [ids] }` | Le village est à l'écran. `dessine` : les bâtiments que cette version sait dessiner. |
| `geste` `{ n, action: { v, id?, piege? } }` | Un seul geste, jamais un prix : `batir`, `poser`, `parer` (`pieges: [ids]`), `retirer`, `regarder`, `reparer`, `finir`, `laisser`, `annuler`, `partir`, `reprendre`… |
| `parler` `{ id }` | Un habitant est touché. |
| `ouvrir` `{ quoi }` | Une feuille de la page : `seance`, `batir`, `vague`, `reparer`, `gens`, `quete`, `autres`, `liste`, `souvenirs`, `boite`, `taniere`. |
| `vu` `{ nouvelles?, change?, surprises? }` | Ce qui a été montré, pour ne pas le montrer deux fois. |
| `panne` | Il ne peut pas continuer (carte graphique perdue, erreur) : la liste prend sa place. |

Une autre forme, une clé de trop : le message est ignoré.

## L'arbre à souvenirs

`tools/grand-jeu/memoire/arbre` est emballé dans le même cadre, avec sa police. Il se pose par-dessus le village, ou seul quand la personne joue en liste :
il ne reçoit alors ni les données du jeu, ni l'état. Les bulles sont à tout le monde ; le lien vers une page de l'album est réservé à TITAN+
(`js/core/village-arbre.js`).

| La page dit | Contenu |
|---|---|
| `souvenirs` `{ entree, calme, liste? }` | Ce que rend `arbreSouvenirs()`, des phrases déjà écrites. À l'entrée, puis à chaque changement du carnet. `entree: null` ferme. `liste` : ouvrir en liste. |
| `retour` | Le bouton retour d'Android : ferme le souvenir ouvert, puis l'arbre. |

| L'arbre dit | Quand |
|---|---|
| `arbre` `{ ouvert, echec? }` | Il est à l'écran ; il est sorti ; il n'a pas pu s'ouvrir. Sans réponse en douze secondes, la page y renonce, et le jeu reste. |
| `seance` `{ id }` | « Voir la séance ». La page n'ouvre qu'une séance du carnet de la personne. |
| `page` `{ jour }` | « Page de l'album ». Sans effet tant que l'écran de l'album n'existe pas : aucun bouton n'y mène. |
| `masquer` `{ id }`, `remettre` `{ ids }` | Un souvenir caché, ou remis (cinquante au plus par message). Le choix suit le compte. |

L'arbre du village, touché : le jeu y plonge, arrête son dessin et envoie `ouvrir` `{ quoi: "souvenirs" }`. Il attend alors une réponse, toujours : l'arbre qui
s'ouvre, ou `souvenirs` `{ entree: null }` si la page n'a pas pu lire les souvenirs. Sans réponse, le village resterait arrêté.

## Une vague

À l'écran, on dit « monstres ». Les champs gardent leurs noms, `ombre` et `ombres`.

1. Dès l'annonce, deux jours avant (`ecran.attaque` n'est plus null), et jusqu'au lancement, chaque piège touché envoie `poser` ; la réponse redonne `ecran.attaque`, et avec elle les offres,
   ce qui passe et ce qui sera abîmé. Quand `ecran.attaque.la` est vrai, la scène peut commencer. Une fois `regarder` envoyé, plus aucun piège.
2. « Défendre le village » : le jeu envoie `regarder`, une seule fois, et l'attaque se joue. Ses monstres ne se chargent pas : il l'envoie quand même, et montre le bilan seul.
3. L'événement `regarder` `{ id, ombres, grande, force, arretees, passent, pieges, entrent, coups, fuient, choses, crans, note, n, premiere }` est joué tel quel. « Passer » donne le même.

   `entrent` : les monstres à montrer sur la place (jamais `passent`, qui est un poids). `coups[{ tour, ombre, chose }]` : la liste des coups, dans l'ordre, calculée une seule fois par le serveur ;
   un monstre absent du tour suivant est tombé. `fuient` : ceux qui s'enfuient dans la forêt à la fin. Tout ce qui est debout peut être abîmé, petits bâtiments compris.

La page fermée entre les deux : les pièges payés restent posés, et la vague attend la prochaine ouverture. Un piège inutile est refusé, jamais payé.

## Ce que la page décide, et le jeu jamais

Les pièces, les prix, ce qui est possible, qui est arrivé, les textes des fiches et des boutons, le résultat d'une vague. Le jeu montre l'état reçu,
même si une animation disait autre chose : un geste annulé pendant un chantier revient à la ruine. Un prix affiché dans une fiche du jeu vient toujours de l'état reçu.

Les phrases du jeu viennent de lui (`textes.mjs`, `batiments.mjs`) ; en anglais et en allemand, de `tools/grand-jeu/phrases/langues/village/`. La clôture n'a pas de
dessin abîmé : ses quatre phrases sont dans `langues-jeu.mjs`. Ce que le jeu montre, la page ne le redit pas, sauf le début d'un chantier, qui porte « Annuler ».

## Ce que le lien attend du jeu

- `Partie`, `Interface`, `Vague`, `Vue`, `Paroles`, `Habitants` gardent leurs méthodes : la liste est dans `liaison-jeu.mjs`, sous « Ce que TITAN décide à la place du jeu ».
  `window.J` reste, avec `J.quitter()`.
- `options.etat` (`auberge:2,tour`), `options.arbre`, `options.calme`, `textes.mjs` et `FICHES` (objets modifiables), `vignette()`, `#voile` et sa barre.
- `ouvrirBoite`, `ouvrirTaniere`, `ouvrirSouvenirs(revenir)`, `signe(id)`, `boite.lever(oui)`.
- Un bâtiment en travaux ne se dessine pas abîmé : il ne l'est alors que dans les textes, et se répare d'un coup.
- Des fichiers du jeu s'appellent en rond : l'emballage les éveille dans l'ordre de `main.mjs`.
- Aucun `eval`, aucun fichier demandé hors de `donnees/` et du chapitre 1, aucune adresse.

La fabrication s'arrête si l'une des formes qu'elle change a disparu. `tests/village-jeu.test.mjs` et `tests/e2e/village*.e2e.mjs` disent le reste.
