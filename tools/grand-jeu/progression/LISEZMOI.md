# La progression : mode d'emploi pour le jeu

Les règles et leur pourquoi : `docs/human-design-iii/grand-jeu/progression.md`. Ici, seulement comment s'en servir. Tout est pur : ni page, ni réseau, ni horloge. **C'est vous qui donnez le jour et l'heure**,
et chaque fonction rend un nouvel état sans toucher à l'ancien. Aucun appel à `../economie/partie.mjs` : `partie.mjs` d'ici l'appelle pour vous.

## Ce qu'on garde

`village({ ouvert, graine, pieces })` rend `{ partie, memoire, changes }`. Du JSON, à enregistrer après chaque geste. `ouvert` : le jour de la première ouverture. `graine` : un nombre fixe par personne.

## Une visite, dans l'ordre

```js
import { agir, avancer } from "./partie.mjs";
import { aVoir, village, vu } from "./visite.mjs";

let v = village({ ouvert: "2027-01-04", graine: 7 });
const jour = "2027-01-04", seances = [{ jour, minutes: 45, cree: jour }], pas = [];

// 1. Relire le journal : gains, arrivées, Effacé annoncé. Sans danger si on le rappelle.
const r = avancer(v.partie, seances, jour, pas);
v = { ...v, partie: r.etat };

// 2. Ce qu'il y a à voir. Rouvrir le même jour rend les mêmes surprises.
const la = aVoir(v, { jour, heure: "matin", bouge: true, dessine: true });

// 3. Seulement quand la personne l'a vraiment vu. Le reste attend.
v = vu(v, jour, { surprises: la.surprises });

// 4. Un geste. Il lance une erreur avec un « code » s'il est refusé.
v = { ...v, partie: agir(v.partie, { v: "batir", id: "tour" }, { jour }).etat };
```

- `seances` : `{ jour, minutes, cree }`, au moins les 130 derniers jours. `pas` : `{ jour, pas, minutes }`, les 37 derniers jours, ou `[]`.
- `r.evenements` : `gain` (n), `habitant` (id), `annonce` (arrive), `aventurier`, `quete`, `retour`, `page`, `entraide`, `fin`. À montrer un par un, l'arrivée d'un habitant d'abord. Ruben et Nine
  arrivent dans la même visite : une seule scène.
- `la` : `change`, `moment`, `surprises`. Chacun a `texte`, et `dessin` quand quelque chose manque. Un moment a aussi `qui`, `gestes`, `objets`, et `reste` : ce qui se voit ensuite pour toujours.
- Une surprise rend `id`, `texte` et `qui` (les personnes choisies). Ses gestes et ses objets sont dans `SURPRISES` (`bibliotheque.mjs`), par `id`.
- `dessine: true` ne montre que les surprises déjà dessinables. **Quand un dessin arrive, l'ajouter dans `dessins.mjs`** : le reste suit. Les moments, eux, viennent toujours ; `aDessiner(moment)` dit ce qui manque.

## Bâtir

- `choix(s)` : les bâtiments ouverts. `prochain(s, id)` : `{ niveau, etape, sur, prix }`. `empeche(s, id, jour)` : un code, ou `null` si on peut.
- `s.progres.poses[id]` : étapes déjà posées. La hauteur du chantier est `poses / sur`.
- Phrases, ici dans `phrases.mjs` : `enMain(s)`, `etape(s, id)`, `attend(s, id, jour)`. **Ne pas prendre `batir` de `../economie/phrases.mjs`** : il annonce le prix du niveau entier.
- `{ v: "annuler" }` reprend la dernière étape, le jour même.

## L'attaque

1. `s.attaque.arrive` : le jour. `approche(s)` (`../economie/partie.mjs`) : qui vient. `indices(s, qui)` (`../economie/regles.mjs`) : les points faibles possibles.
2. Le jour venu : `agir(s, { v: "regarder", defenses: ["…"] }, { jour, rallumes })`. L'événement donne `bonne`, `crans`, `note`, `geant`, et `premiere: true` pour la première qui abîme.
3. S'il y a des dégâts, montrer **ensemble** : `reparerTout(s)`, `reparerUne(s, id)`, `laisserFaire(s)` (`../economie/phrases.mjs`). La première fois, la note est de 80 au plus, et laisser faire ne laisse rien à payer.
4. Payer : `{ v: "reparer" }`, ou `{ v: "reparer", id }`. Laisser faire : ne rien appeler.

Les autres gestes sont ceux de l'économie : `accepter`, `refuser`, `partir`, `choisir`, `finir`, `acheter`, `rendre`, `lever`, `pactiser`, `pause`, `reprendre`.

## À ne pas faire

- Donner une pièce, une série ou un compte à rebours pour une visite.
- Dire à la personne qu'elle a manqué quelque chose. Rien n'est manqué.
- Calculer un gain sur le téléphone : une fois branché, le serveur relit le journal.
