# Ce que disent les habitants quand on les touche

Préparation du grand jeu. Aucun écran ne lit encore ce dossier. **Pour lire les phrases : [PHRASES.md](PHRASES.md).**
En français, anglais et allemand, côte à côte : [LANGUES.md](LANGUES.md).

## L'appel

```js
import { phrase, MEMOIRE } from "./choisir.mjs";
import { seanceDeTitan } from "./depuis-titan.mjs";

const seances = journal.map(seanceDeTitan).filter(Boolean); // de la plus récente à la plus ancienne
const p = phrase({ habitant: "joren", derniere: seances[0] ?? null, historique: seances.slice(1), complet: true, jour: "2026-12-29", dites });
dites = [...dites, p.id].slice(-MEMOIRE); // UNE liste pour tout le village, gardée par l'appelant d'une ouverture à l'autre
// p = { id, situation, texte }
```

`phrase` est une fonction pure : même entrée, même phrase. Elle ne lit ni l'horloge, ni le stockage, ni le réseau. Sans `dites`, elle
redonne la même phrase dans la journée.

- `habitant` : isaure, tomaz, joren, lison, odile, sacha, marthe, gil, anselme, ruben, solene, basile, thais, cyprien, maia, nine (sans accent).
- `dites` : **une seule liste, commune à tout le village**, jamais une par habitant. C'est elle qui empêche deux voisins de dire à la suite la
  même phrase, « la semaine dernière » ou le même chiffre.

- `jour` : le jour de la personne, dans son fuseau, pas en UTC.
- `complet` : vrai seulement si l'historique contient **tout** le journal. Dans le doute, faux : les phrases « jamais », « premier », « ta plus
  longue » et le nombre de séances se taisent.
- `langue` : rien pour le français. Sinon le paquet `langues/en/index.mjs` ou `langues/de/index.mjs`, que l'écran charge seulement s'il en a besoin
  (environ 60 Ko chacun). Elle ne change que le texte : même phrase, même `id`. On garde donc les mêmes `dites` quand quelqu'un change de langue.
- `historique` : les séances les plus récentes, sans trou. « D'habitude » se mesure sur celles qu'on fournit.

## Ce qui a le droit d'être dit

`faits.mjs` calcule ce qui est vrai, `situations.mjs` dit quand une situation est là, `choisir.mjs` prend la plus rare d'abord. Une phrase dont
une valeur manque n'est pas proposée.

| La phrase dit | Il faut |
|---|---|
| « hier », « mardi » | moins de sept jours |
| « la semaine dernière » | sept jours ou plus, et du lundi au dimanche d'avant |
| « plus vite que d'habitude » | trois séances du même sport, à 25 % près de la même distance, même terrain, dénivelé proche, durée saisie ; 2 % de mieux que la médiane |
| « ta meilleure allure », « jamais », « premier 10 km » | tout l'historique, huit séances sur huit semaines, aucune mesure manquante |
| une heure (« à 5 h 40 ») | une montre, un fichier ou le GPS. L'heure d'une saisie à la main n'est pas sûre |

« Première séance » veut dire la première notée dans TITAN. Après quatorze jours sans séance, l'habitant accueille, sans compter les jours.

TITAN récompense la régularité, jamais le surentraînement. Deux séances le même jour, deux jours de suite, cinq séances dans la semaine
(`RARES` dans `situations.mjs`) : une réaction tendre, sans admiration, une fois au plus toutes les 40 phrases. Le lendemain, le repos est un bon moment.

## Ajouter

- **Un habitant** : `voix/son-nom.mjs`, sur le modèle des autres, puis son nom dans la liste de `voix/index.mjs`. Sans fichier, il parle déjà
  avec `voix/commun.mjs`. Aucune phrase ne nomme un autre habitant : il peut ne pas être encore arrivé.
- **Une phrase** : dans le fichier de la personne, sous la situation. Si elle demande plus : `["Tu soulèves des poids…", "charges"]`, où le second
  mot est un fait de `faits.mjs`. Valeurs possibles : `{quand}`, `{deQuand}`, `{km}`, `{metres}`, `{denivele}`, `{minutes}`, `{duree}`, `{heure}`.
- **Dans les deux autres langues** : la même phrase au même rang dans `langues/en/` et `langues/de/`, avec les mêmes valeurs. Changer une phrase
  française change son `id` et demande de revoir ses deux traductions. Un essai refuse une phrase sans traduction, et une bulle de plus de 90 signes.
- **Une situation** : une ligne dans `situations.mjs`, quatre voix au moins, et sa règle dans l'essai « chaque phrase dit vrai ».

Le ton : une ou deux phrases courtes, parfois un mot de plus (« Séance faite. Bon. C'est du solide. »), 90 signes au plus. On tutoie sans
donner de genre à la personne qui joue, ni à Sacha.

## Le reste du village, en anglais et en allemand

`langues/village/` : les vagues, le repos, les chantiers et les réparations (`progression.mjs`), les 191 petites choses (`surprises.mjs`) et les phrases du
jeu (`jeu.mjs`). Côte à côte avec le français : [LANGUES-VILLAGE.md](LANGUES-VILLAGE.md). Le français reste dans `progression/`, `economie/` et `village/jeu/`.

- `progression` : les mêmes fonctions, avec les mêmes arguments, que `progression/phrases.mjs` et `economie/phrases.mjs`. Les nombres viennent des règles (`calcul.mjs`).
- `surprise(prise)` : le texte d'une petite chose déjà choisie par `surprises()`. Changer de langue relit la même, avec les mêmes personnes.
- `jeu` : les mêmes noms que `village/jeu/textes.mjs` de `claude/vrai-jeu` (référence `f810c56f5`), et `FICHES` pour ce que disent les bâtiments de `batiments.mjs`. L'essai ne compare la vague et les réparations avec le français
  qu'une fois ces textes réunis ici. L'application a déjà ses propres libellés d'écran (`mobile/src/i18n/messages/village.ts`) et une partie des phrases du jeu
  (`tools/village/langues-jeu.mjs`) : mêmes mots ici.
- Le repos ne dit jamais sa raison. Une petite chose tirée au sort ne donne pas de genre à la personne.

## Vérifier

```
node tools/grand-jeu/phrases/lecture.mjs                      # récrit PHRASES.md, LANGUES.md et LANGUES-VILLAGE.md
node --test tests/grand-jeu-phrases*.test.mjs tests/grand-jeu-village-langues.test.mjs   # quelques secondes
JOURNAUX=30000 node --test tests/grand-jeu-phrases.test.mjs   # plus de journaux tirés au sort, une minute
```
