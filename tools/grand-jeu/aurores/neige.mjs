// La règle des Aurores, posée autour du vrai moteur (js/core/atlas-moteur.js), sans le changer. C'est le modèle exact de ce que la mission qui codera la
// région devra ajouter au moteur et à sa copie SQL. Quatre phrases :
//   1. Un sentier sous la neige ne se prend pas tant qu'on ne l'a pas lu.
//   2. On le lit d'une hauteur, en face. Jamais depuis l'un de ses bouts : on ne voit pas ce qu'on a sous les pieds.
//   3. Regarder est gratuit, autant de fois que l'on veut. Ce qui est lu reste lu.
//   4. Quelques plis trop plats ne se voient que dans une lumière de côté : une balise allumée.
// Rien ne se referme jamais. Tout tient dans les faits de la région, « lu.sapin~clocher ». Ni horloge, ni hasard, ni météo.
import { createRequire } from "node:module";
import { Atlas } from "../../atlas/robot.mjs";
const require = createRequire(import.meta.url);
export const AURORES = require("./atlas-aurores.js");
export { Atlas };
const copie = (x) => JSON.parse(JSON.stringify(x)), refus = (code) => Object.assign(new Error(code), { code });

export const sousLaNeige = (pack = AURORES) => Object.keys(pack.chemins).filter((id) => pack.chemins[id].neige);
/** Les lieux d'où l'on lit la neige. */
export const hauteurs = (pack = AURORES) => [...new Set(sousLaNeige(pack).flatMap((id) => Object.keys(pack.chemins[id].neige)))];
/** Ce que l'on lirait d'ici, maintenant, et que l'on n'a pas encore lu. */
export const lisibles = (pack, s, lieu = Atlas.ici(pack, s).lieu) => sousLaNeige(pack).filter((id) => { const d = pack.chemins[id].neige[lieu]; return d && !Atlas.vrai(pack, s, `lu.${id}`) && Atlas.si(pack, s, d); });
/** Ce qui se verra d'ici plus tard, avec une balise de plus. L'écran dit « un pli, peut-être » et rien d'autre. */
export const tropPlats = (pack, s, lieu = Atlas.ici(pack, s).lieu) => sousLaNeige(pack).filter((id) => { const d = pack.chemins[id].neige[lieu]; return d && !Atlas.vrai(pack, s, `lu.${id}`) && !Atlas.si(pack, s, d); });

/** Une personne qui arrive d'Obsidienne : sa partie continue, avec une région de plus. */
export function entrer(etat, pack = AURORES) {
  const s = copie(etat);
  s.regions[pack.id] ||= { version: pack.version, lieu: pack.depart, chapitres: 0, faits: { [`vu.${pack.depart}`]: 1 } };
  s.region = pack.id;
  return s;
}
/** Une partie neuve qui commence ici, pour les preuves seulement. */
export const neuf = (elan = 0, pack = AURORES) => ({ ...Atlas.nouveau(pack), elan });

/** Comme Atlas.agir, plus la lecture : { v: "voyager", lire: true }. On ne bouge pas, on ne paie rien. Ne rien voir de neuf n'est pas une erreur. */
export function agir(pack, s, action) {
  if (action.v !== "voyager" || !action.lire) return Atlas.agir(pack, s, action);
  const lieu = Atlas.ici(pack, s).lieu;
  if (!hauteurs(pack).includes(lieu)) throw refus("ATLAS_HAUTEUR");
  const chemins = lisibles(pack, s, lieu);
  if (!chemins.length) return { etat: s, cout: 0, evenements: [{ t: "lecture", lieu, chemins }], note: null };
  const n = copie(s);
  for (const id of chemins) Atlas.ici(pack, n).faits[`lu.${id}`] = 1;
  return { etat: n, cout: 0, evenements: [{ t: "lecture", lieu, chemins }], note: { t: "lecture", lieu } };
}
/** Comme Atlas.motif. Un sentier pas encore lu dit « neige » et, avec la carte des plis en main, d'où on le lirait. */
export function motif(pack, s, jeton) {
  if (Array.isArray(jeton) || !jeton.startsWith("lu.")) return Atlas.motif(pack, s, jeton);
  return { cle: "neige", ...(s.talisman === "plis" ? { depuis: Object.keys(pack.chemins[jeton.slice(3)].neige) } : {}) };
}
