// La règle des Marées, posée autour du vrai moteur (js/core/atlas-moteur.js), sans le changer. C'est le modèle exact de ce que N11 devra ajouter au
// moteur et à sa copie SQL. Quatre phrases :
//   1. La mer est basse ou haute. On arrive dans l'archipel à marée basse.
//   2. Chaque voyage fait tourner la marée, quel que soit le chemin.
//   3. Un chemin de sable demande la marée basse, un trajet en canot la marée haute. La terre ferme ne demande rien.
//   4. Attendre fait tourner la marée sans bouger. C'est gratuit, possible partout, autant de fois que l'on veut.
// La marée tient dans un seul champ de la région : regions.marees.maree = "basse" ou "haute". Ni horloge, ni hasard.
import { createRequire } from "node:module";
import { Atlas } from "../../atlas/robot.mjs";
const require = createRequire(import.meta.url);
export const MAREES = require("./atlas-marees.js");
export { Atlas };

const autre = (m) => (m === "basse" ? "haute" : "basse");
export const maree = (pack, s) => Atlas.ici(pack, s).maree || pack.maree.depart;
const poser = (pack, s, m) => { const n = JSON.parse(JSON.stringify(s)); Atlas.ici(pack, n).maree = m; return n; };
const refus = (code) => Object.assign(new Error(code), { code });

/** Le paquet tel qu'il est à cette marée : seule l'épreuve du gardien change. */
const vus = new Map();
export function aCetteMaree(pack, m) {
  const cle = `${pack.id}#${pack.version}#${m}`;
  if (m !== "basse") return pack;
  if (vus.get(cle)?.source !== pack) vus.set(cle, { source: pack, pack: { ...pack, lieux: Object.fromEntries(Object.entries(pack.lieux).map(([id, l]) => [id, l.epreuveBasse ? { ...l, epreuve: l.epreuveBasse } : l])) } });
  return vus.get(cle).pack;
}

/** Une personne qui arrive de l'Aube : sa partie continue, avec une région de plus. */
export function entrer(etat, pack = MAREES) {
  const s = JSON.parse(JSON.stringify(etat));
  s.regions[pack.id] ||= { version: pack.version, lieu: pack.depart, chapitres: 0, faits: { [`vu.${pack.depart}`]: 1 }, maree: pack.maree.depart };
  s.region = pack.id;
  return s;
}
/** Une partie neuve qui commence ici, pour les preuves seulement. */
export const neuf = (elan = 0, pack = MAREES) => poser(pack, { ...Atlas.nouveau(pack), elan }, pack.maree.depart);

/** Comme Atlas.agir, plus la marée. « Attendre » est un voyage sur place : { v: "voyager", attendre: true }. */
export function agir(pack, s, action) {
  const m = maree(pack, s);
  if (action.v === "voyager" && action.attendre) return { etat: poser(pack, s, autre(m)), cout: 0, evenements: [{ t: "maree", maree: autre(m) }], note: null };
  const c = action.v === "voyager" && action.chemin ? pack.chemins[action.chemin] : null;
  if (c?.maree && c.maree !== m) throw refus("ATLAS_MAREE");
  const r = Atlas.agir(aCetteMaree(pack, m), s, action);
  if (action.v !== "voyager") return r;
  return { ...r, etat: poser(pack, r.etat, autre(m)), evenements: [...r.evenements, { t: "maree", maree: autre(m) }] };
}

/** Comme Atlas.sorties. « maree » : la marée qu'il faut attendre, ou null si le chemin s'emprunte tout de suite. */
export function sorties(pack, s, depuis) {
  const m = maree(pack, s);
  return Atlas.sorties(pack, s, depuis).map((o) => { const c = pack.chemins[o.id], attend = c?.maree && c.maree !== m ? c.maree : null; return { ...o, attend, maintenant: o.ok && !attend }; });
}
