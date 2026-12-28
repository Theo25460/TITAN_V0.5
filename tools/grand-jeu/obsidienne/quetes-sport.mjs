// Zélie, courrière, et ses cinq quêtes de sport. Mêmes règles que Fantin (marees/quetes-sport.mjs) : des JOURS actifs de dix minutes, jamais un sport, une
// distance ou une vitesse ; au plus le rythme habituel ; aucune date limite ; une pause la fige ; quelques pièces et un signe, jamais d'Élan.
import { MINUTES, demande } from "../marees/quetes-sport.mjs";
export { MINUTES, demande };

export const ZELIE = {
  nom: "Zélie, courrière", nuit: "Elle dort à l’auberge les semaines où Fantin n’y est pas.",
  manie: "Elle pèse une lettre dans la main, et devine ce qu’elle dit.",
  manque: "Une lettre n’a pas d’adresse. Elle la porte depuis le début.",
  bonjour: ["Odile porte les lettres de la vallée. Moi, celles des autres.", "Ton courrier a trois ans de retard.", "C’est une carte d’anniversaire. Elle est encore juste, une fois par an."],
  refus: "Bien. Les lettres ne s’abîment pas.", pause: "Je garde le sac. J’en profite pour trier.",
};

const semaine = (j) => Math.floor(j / 7), compter = (l) => { const m = new Map(); for (const x of l) m.set(x, (m.get(x) || 0) + 1); return Math.max(0, ...m.values()); };
export const QUETES = {
  ligne: {
    nom: "Une lettre d’une ligne", pour: () => true, pieces: "petit", signe: "Une boîte aux lettres devant chez toi",
    offre: ["Celle-ci ne pèse rien. Une seule ligne, je dirais.", "Tu la portes ?"],
    aide: "Un jour actif. Dix minutes suffisent.",
    chaque: [],
    fin: ["Elle disait « oui ».", "Personne ne se souvient de la question."],
    fait: (jours) => [Math.min(1, jours.length), 1],
  },
  reponse: {
    nom: "L’aller et la réponse", pour: (h) => h >= 2, pieces: "petit", signe: "Un timbre rare dans ton carnet",
    offre: ["Une lettre à porter, et la réponse à rapporter.", "Dans la même semaine. Après, ils oublient ce qu’ils ont demandé."],
    aide: "Deux jours actifs dans une même semaine, n’importe laquelle.",
    chaque: ["L’aller est fait. Il cherche ses lunettes pour répondre."],
    fin: ["La réponse est plus longue que la lettre.", "C’est bon signe. Ou c’est une recette."],
    fait: (jours) => [Math.min(2, compter(jours.map(semaine))), 2],
  },
  tournee: {
    nom: "Le courrier du lundi", pour: () => true, pieces: "petit", signe: "Le sac de cuir de Zélie, accroché à l’auberge",
    offre: ["Trois villages, une fois par semaine chacun.", "Le lundi, ou le jour que tu appelles lundi."],
    aide: "Un jour actif dans trois semaines différentes. Elles n’ont pas à se suivre.",
    chaque: ["Premier village. On m’a donné des prunes.", "Deuxième village. Les prunes ont voyagé avec moi. Il ne faut pas faire ça."],
    fin: ["Troisième village. Le chien a mis dix minutes à aboyer.", "On devient des habitués."],
    fait: (jours) => [Math.min(3, new Set(jours.map(semaine)).size), 3],
  },
  memejour: {
    nom: "Le même jour", pour: () => true, pieces: "petit", signe: "Un petit drapeau, levé ce jour-là, à ta fenêtre",
    offre: ["Au moulin, ils attendent toujours sur le même banc.", "Reviens-y le même jour, une autre semaine. Ils aiment prévoir."],
    aide: "Deux jours actifs, le même jour de la semaine. Deux mardis, par exemple.",
    chaque: ["Vu. Ils ont noté le jour. Ils ont sorti une tasse de plus."],
    fin: ["La tasse était prête.", "Le café aussi. Depuis un moment, je pense."],
    fait: (jours) => [Math.min(2, compter(jours.map((j) => j % 7))), 2],
  },
  adresse: {
    nom: "La lettre sans adresse", pour: () => true, pieces: "petit", signe: "La lettre elle-même. Tu peux l’ouvrir ou non",
    offre: ["Combien de portes on essaie ? Une, deux, trois ?", "C’est toi qui dis. Moi, j’en ai déjà fait quatre cents."],
    aide: "Tu choisis le nombre de portes. Un jour actif par porte, sans date.",
    chaque: ["Pas ici. Ils ont quand même voulu la garder.", "Pas ici non plus. Mais ils connaissent l’écriture."],
    fin: ["La dernière porte, c’est la tienne.", "J’aurais pu commencer par là. J’aime bien marcher."],
    choix: (h) => Array.from({ length: demande(h) }, (_, i) => i + 1),
    fait: (jours, n) => [Math.min(n, jours.length), n],
  },
};
/** Les quêtes que Zélie peut proposer à cette personne. Une à la fois, jamais deux fois la même de suite. */
export const proposables = (habitude) => Object.keys(QUETES).filter((id) => QUETES[id].pour(habitude));
/** Où en est une quête : la même lecture des séances que Fantin. */
export function etat(id, accepte, seances, n = 1) {
  const minutes = new Map();
  for (const s of seances) if (s.jour >= accepte) minutes.set(s.jour, (minutes.get(s.jour) || 0) + s.minutes);
  const jours = [...minutes].filter(([, m]) => m >= MINUTES).map(([j]) => j).sort((a, b) => a - b), [atteint, voulu] = QUETES[id].fait(jours, n);
  return { atteint, voulu, finie: atteint >= voulu };
}
