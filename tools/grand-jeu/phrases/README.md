# Ce que disent les habitants quand on les touche

Préparation du grand jeu. Aucun écran ne lit encore ce dossier. **Pour lire les phrases : [PHRASES.md](PHRASES.md).**

## L'appel

```js
import { phrase, MEMOIRE } from "./choisir.mjs";
import { seanceDeTitan } from "./depuis-titan.mjs";

const seances = journal.map(seanceDeTitan).filter(Boolean); // de la plus récente à la plus ancienne
const p = phrase({ habitant: "joren", derniere: seances[0] ?? null, historique: seances.slice(1), complet: true, jour: "2026-12-29", dites });
dites = [...dites, p.id].slice(-MEMOIRE); // à garder par l'appelant, pour tout le village
// p = { id, situation, texte }
```

`phrase` est une fonction pure : même entrée, même phrase. Elle ne lit ni l'horloge, ni le stockage, ni le réseau. Sans `dites`, elle
redonne la même phrase dans la journée ; avec, jamais deux fois la même à la suite.

- `jour` : le jour de la personne, dans son fuseau, pas en UTC.
- `complet` : vrai seulement si l'historique contient **tout** le journal. Dans le doute, faux : les phrases « jamais », « premier », « ta plus
  longue » et le nombre de séances se taisent.
- `historique` : les séances les plus récentes, sans trou. « D'habitude » se mesure sur celles qu'on fournit.

## Ce qui a le droit d'être dit

`faits.mjs` calcule ce qui est vrai, `situations.mjs` dit quand une situation est là, `choisir.mjs` prend la plus rare d'abord. Une phrase dont
une valeur manque n'est pas proposée.

| La phrase dit | Il faut |
|---|---|
| « la semaine dernière » | du lundi au dimanche d'avant |
| « plus vite que d'habitude » | trois séances du même sport, à 25 % près de la même distance, même terrain, dénivelé proche, durée saisie ; 2 % de mieux que la médiane |
| « ta meilleure allure », « jamais », « premier 10 km » | tout l'historique, huit séances sur huit semaines, aucune mesure manquante |
| une heure (« à 5 h 40 ») | une montre, un fichier ou le GPS. L'heure d'une saisie à la main n'est pas sûre |

« Première séance » veut dire la première notée dans TITAN. Après quatorze jours sans séance, l'habitant accueille, sans compter les jours.

## Ajouter

- **Un habitant** : `voix/son-nom.mjs`, sur le modèle des autres, puis son nom dans la liste de `voix/index.mjs`. Sans fichier, il parle déjà
  avec `voix/commun.mjs`. Aucune phrase ne nomme un autre habitant : il peut ne pas être encore arrivé.
- **Une phrase** : dans le fichier de la personne, sous la situation. Si elle demande plus : `["Tu soulèves des poids…", "charges"]`, où le second
  mot est un fait de `faits.mjs`. Valeurs possibles : `{quand}`, `{deQuand}`, `{km}`, `{metres}`, `{denivele}`, `{minutes}`, `{duree}`, `{heure}`.
- **Une situation** : une ligne dans `situations.mjs`, quatre voix au moins, et sa règle dans l'essai « chaque phrase dit vrai ».

Le ton : une ou deux phrases courtes, parfois un mot de plus (« Séance faite. Bon. C'est du solide. »), 90 signes au plus. On tutoie sans
donner de genre à la personne qui joue, ni à Sacha.

## Vérifier

```
node tools/grand-jeu/phrases/lecture.mjs                      # récrit PHRASES.md
node --test tests/grand-jeu-phrases.test.mjs                  # quatre secondes
JOURNAUX=30000 node --test tests/grand-jeu-phrases.test.mjs   # plus de journaux tirés au sort, une minute
```
