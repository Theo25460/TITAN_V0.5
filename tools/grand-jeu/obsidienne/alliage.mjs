// La règle d'Obsidienne, posée autour du vrai moteur (js/core/atlas-moteur.js), sans le changer. C'est le modèle exact de ce que la mission qui codera la
// région devra ajouter au moteur et à sa copie SQL. Cinq phrases :
//   1. On pose deux trouvailles l'une à côté de l'autre. Si elles vont ensemble, une troisième apparaît dans le sac.
//   2. C'est gratuit, partout, autant de fois que l'on veut. On garde les deux trouvailles : combiner ne peut rien faire perdre.
//   3. Les recettes sont écrites dans les lieux. L'Atlas note celles que l'on a lues, mais on peut trouver sans avoir lu.
//   4. Un objet obtenu ouvre un passage, change une épreuve ou une réponse. Aucun n'est la seule façon d'ouvrir la porte de la région.
//   5. Deux trouvailles qui ne vont pas ensemble : une phrase, et rien d'autre. Pas de compteur, pas de pénalité.
// Tout tient dans s.objets, qui existe déjà. Ni horloge, ni hasard.
import { createRequire } from "node:module";
import { Atlas } from "../../atlas/robot.mjs";
const require = createRequire(import.meta.url);
export const OBSIDIENNE = require("./atlas-obsidienne.js");
export { Atlas };
const copie = (x) => JSON.parse(JSON.stringify(x)), refus = (code) => Object.assign(new Error(code), { code });

/** L'alliage de ces deux trouvailles, dans n'importe quel ordre, ou null. */
export const alliage = (pack, a, b) => Object.keys(pack.alliages).find((id) => { const [x, y] = pack.alliages[id].de; return (a === x && b === y) || (a === y && b === x); }) || null;
/** Ce que l'on peut combiner tout de suite et que l'on n'a pas encore. Le diapason vibre quand cette liste n'est pas vide. */
export const possibles = (pack, s) => Object.keys(pack.alliages).filter((id) => !s.objets.includes(id) && pack.alliages[id].de.every((o) => s.objets.includes(o)));
/** Les recettes notées dans l'Atlas : celles des scènes jouées. */
export const recettes = (pack, s) => Object.keys(pack.alliages).filter((id) => Atlas.vrai(pack, s, `scene.${pack.alliages[id].ecrite}`));

/** Le paquet tel qu'il est pour cette personne : seule l'épreuve d'un lieu « epreuveAvec » change. */
const vus = new Map();
export function avecSac(pack, s) {
  const autres = Object.entries(pack.lieux).filter(([, l]) => l.epreuveAvec && s.objets.includes(l.epreuveAvec.objet));
  if (!autres.length) return pack;
  const cle = `${pack.id}#${autres.map(([id]) => id)}`;
  if (vus.get(cle)?.source !== pack) vus.set(cle, { source: pack, pack: { ...pack, lieux: { ...pack.lieux, ...Object.fromEntries(autres.map(([id, l]) => [id, { ...l, epreuve: l.epreuveAvec.epreuve }])) } } });
  return vus.get(cle).pack;
}
/** Une personne qui arrive des Marées : sa partie continue, avec une région de plus. */
export function entrer(etat, pack = OBSIDIENNE) {
  const s = copie(etat);
  s.regions[pack.id] ||= { version: pack.version, lieu: pack.depart, chapitres: 0, faits: { [`vu.${pack.depart}`]: 1 } };
  s.region = pack.id;
  return s;
}
/** Une partie neuve qui commence ici, pour les preuves seulement. */
export const neuf = (elan = 0, pack = OBSIDIENNE) => ({ ...Atlas.nouveau(pack), elan });

/** Comme Atlas.agir, plus un verbe : { v: "combiner", avec: [a, b] }. Une paire qui ne donne rien n'est pas une erreur : l'état ne change pas. */
export function agir(pack, s, action) {
  if (action.v !== "combiner") return Atlas.agir(avecSac(pack, s), s, action);
  const [a, b] = Array.isArray(action.avec) ? action.avec : [];
  if (!a || !b || a === b || ![a, b].every((o) => s.objets.includes(o))) throw refus("ATLAS_OBJET");
  const id = alliage(pack, a, b);
  if (!id) return { etat: s, cout: 0, evenements: [{ t: "rien", avec: [a, b] }], note: null };
  if (s.objets.includes(id)) throw refus("ATLAS_DEJA");
  const n = copie(s);
  n.objets.push(id);
  return { etat: n, cout: 0, evenements: [{ t: "objet", id }, { t: "alliage", id }], note: { t: "alliage", id } };
}
