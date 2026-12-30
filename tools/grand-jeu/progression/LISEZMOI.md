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

// 1. Relire le journal : gains, arrivées, vague annoncée. Sans danger si on le rappelle.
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
- Un jour où l'on a bougé donne deux étapes ; un premier niveau prend les deux.
- `s.progres.poses[id]` : étapes déjà posées. La hauteur du chantier est `poses / sur`. `prochain(s, id).phase` : « les fondations », « les murs » ou « le toit », à dessiner.
- Phrases, ici dans `phrases.mjs` : `enMain(s)`, `etape(s, id)`, `attend(s, id, jour)`. **Ne pas prendre `batir` de `../economie/phrases.mjs`** : il annonce le prix du niveau entier.
- `{ v: "annuler" }` reprend la dernière étape, le jour même.

## La vague de monstres

Rien à choisir. Les monstres sortent du brouillard, les habitants vont au refuge, la tour et le rempart défendent. Le calcul est dans `vagues.mjs`, les phrases dans `phrases.mjs`.
Dans le code, les champs s'appellent toujours `ombre` et `ombres` : ce sont les monstres. À l'écran, on dit « monstre ».

1. `s.attaque.arrive` : le jour, ou `null`. Dès l'annonce : `prevision(s)` rend `{ ombres, grande, force, arret, passent, entrent, coups, fuient, choses, premiere, cout }`. **C'est exactement ce qui arrivera.** Phrases : `approche(s)`,
   `prevue(s)`.
2. Les pièges se vendent à la forge de Thaïs : `vendus(s)` rend ceux que l'on peut acheter, vide avant la forge. `pasEnVente(s, id)` dit pourquoi ; refus `FORGE`. On les pose **de l'annonce jusqu'au lancement de l'attaque, jamais après** ; `poser` puis `regarder` peuvent s'enchaîner au même appui. Pour montrer l'effet sans payer : `prevision(s, [...poses(s), "lanternes"])`. Poser : `agir(s, { v: "poser", piege: "lanternes" }, { jour })`, ou `clochettes`, `braises`.
   `{ v: "retirer", piege }` rend les pièces ; le jeu n'en a plus de bouton. Refus : `INUTILE` (rien ne passerait, ou ce piège ne change rien : `utile(s, piege)`, qui compte aussi ceux que l'on peut encore payer), `COMPLET`, `PIECES`,
   `PAS_ENCORE`, `PAUSE`. `poses(s)` : ce qui est posé, avec les lanternes offertes par la caravane. `conseil(s)` et `conseiller(s)` : ce qui coûte le moins en tout, souvent sans tout arrêter.
   `parade(s)` et `parer(s)` : le moins cher pour que rien ne passe. **Montrer les deux dès l'annonce**, pour que la personne sache quoi garder avant de bâtir.
   Les lanternes offertes se montrent déjà allumées si `prevision(s, []).passent > 0`. Sinon, elles restent pour une autre vague.
3. Quand la personne lance l'attaque, une seule fois : `agir(s, { v: "regarder" }, { jour })`. L'événement donne `id` (`ombre` ou `grande`), `ombres`, `grande`, `arretees`, `passent`, `pieges`, `entrent`, `coups`, `fuient`, `choses`, `crans`, `note`, `n` (pièces gagnées) et
   `premiere: true` pour la première qui abîme. Phrase : `apres(e)`.
   - `entrent` : combien de monstres à montrer sur la place. **Ne pas compter avec `passent`** : c'est un poids, et un grand monstre pèse lourd.
   - `coups` : `[{ tour, ombre, chose }]`, dans l'ordre à montrer. À chaque `tour`, chaque monstre encore là abîme une chose ; un monstre absent du tour suivant est tombé. `ombre: 1` est le grand quand `grande` est vrai.
   - **`groupes(e)` : ce qu'il faut montrer, dans l'ordre.** `[{ nombre, geant, passent: [{ ombre, choses, fuit }] }]` ; marche avec l'événement comme avec la prévision. Cinq monstres au plus par groupe. Le groupe suivant entre quand il n'en
     reste que `GROUPE_RESTE` du précédent ; le grand entre seul, quand il n'en reste aucun. Dans un groupe, `nombre - passent.length` tombent avant la place. Chacun de `passent` abîme ses `choses`, puis tombe, ou part dans la forêt si `fuit`.
     Il n'y a jamais plus de six monstres à l'écran.
   - `fuient` : combien s'enfuient dans la forêt à la fin. `0` : tous ont été arrêtés.
   - **Regarder ou passer : le même appel, une seule fois.** Passer saute la scène et montre `choses`. Le combat à l'écran ne change jamais le résultat.
4. S'il y a des dégâts, montrer **ensemble** : `reparerTout(s)`, `reparerUne(s, id)` (`../economie/phrases.mjs`) et `laisserFaire(s)` (ici). Le village reste ouvert : on peut bâtir ailleurs.
   Si `chantierDabord(s, id, jour)` est vrai pour le chantier en cours, proposer d'abord l'étape : `etapeDabord()`. La personne reste libre.
5. Payer : `{ v: "reparer" }` répare la tour, le rempart, puis tout ce que les pièces permettent ; `{ v: "reparer", id }`, une seule chose. `PIECES` : rien n'est payable.
   Quand `aGarder(s, jour)` n'est pas nul, « Tout réparer » garde ces pièces pour la prochaine étape : montrer `onGarde(s, jour)` sous le bouton. L'événement a toujours `crans` et `prix`, plus `garde`.
   Refus `RESERVE` : rien n'est payable sans toucher à la réserve ; proposer une chose précise, ou de laisser faire. Laisser faire : ne rien appeler.
6. Avant de bâtir : `fragile(s, id)` prévient si les vagues ordinaires passeront. `null` : rien à dire.

## Le repos : pause ou blessure

Les deux boutons font le même geste, `{ v: "pause" }` puis `{ v: "reprendre" }`. **Ne pas enregistrer la raison** : c'est une donnée de santé, et le village n'en a pas besoin.

- Avant l'appui, montrer `avantArret()` en entier. Se raviser le jour même n'a aucun effet. Relire le journal avant l'appui : une séance déjà faite ce jour-là reste payée.
- Si les monstres sont déjà là, `pause` joue d'abord cette vague : ses `evenements` contiennent alors `regarder`, puis `pause`.
- Pendant le repos : `batir`, `reparer`, `finir`, `acheter` et `rendre` marchent, avec les pièces déjà gagnées. Les autres gestes sont refusés avec `PAUSE`.
- `sansPieces(s, jour)` : ce jour-là, **TITAN ne donne aucune pièce non plus** (niveau, semaine tenue, pub ou don de TITAN+), et rien ne se rattrape. Les séances comptent toujours dans les statistiques.
- `reprendre` rend `pieces` (le jour où elles reviennent) et `vague` (sa date, ou le premier jour où elle peut venir). Phrase : `rouvert(e, jour)`. Relire le journal juste après, pour payer la séance du jour.

`temoins.json` : quatre parties entières, geste par geste, avec leur résultat attendu, pour comparer un autre moteur. `rejouer` de `temoins.mjs` montre comment les lire.

Les autres gestes sont ceux de l'économie : `accepter`, `refuser`, `partir`, `choisir`, `finir`, `acheter`, `rendre`, `lever`, `pactiser`, `pause`, `reprendre`.

## À ne pas faire

- Donner une pièce, une série ou un compte à rebours pour une visite.
- Dire à la personne qu'elle a manqué quelque chose. Rien n'est manqué.
- Calculer un gain sur le téléphone : une fois branché, le serveur relit le journal.
