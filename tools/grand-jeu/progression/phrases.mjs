/* Les phrases des étapes, avec les vrais nombres. Les autres (réparer, malus, caravane) restent dans ../economie/phrases.mjs. */
import { NOMS as HUIT } from "../economie/phrases.mjs";
import { empeche, etapesEnMain, ouvert, prochain } from "./partie.mjs";
import { NIVEAUX_AVANT, OUVRE, niveaux } from "./regles.mjs";
import { HABITANTS } from "./habitants.mjs";

export const NOMS = Object.freeze({ ...HUIT, four: "le four", moulin: "le moulin", scene: "la petite scène" });
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), grand = (t) => t[0].toUpperCase() + t.slice(1), pieces = (n) => `${fr(n)} pièce${n > 1 ? "s" : ""}`;

/** « Tu as bougé : une étape à poser. » Rien à dire quand il n'y en a pas. */
export const enMain = (s) => { const n = etapesEnMain(s); return n ? `Tu as bougé : ${n > 1 ? `${n} étapes` : "une étape"} à poser.` : ""; };
/** Le prix de la prochaine étape, avant l'appui. */
export function etape(s, id) {
  const p = prochain(s, id);
  return p && `${grand(NOMS[id])}, niveau ${p.niveau} : ${p.sur > 1 ? `étape ${p.etape} sur ${p.sur}, ` : ""}${pieces(p.prix)}.`;
}
/** Pourquoi l'étape attend, ou "" si elle peut se poser. Jamais un reproche. */
export function attend(s, id, jour) {
  const non = empeche(s, id, jour), o = OUVRE[id];
  if (non === "PIECES") return `Il manque ${pieces(prochain(s, id).prix - s.pieces)}. Ça attendra.`;
  if (non === "TROP_TOT" && !(s.batiments[id] || ouvert(s, id))) return o.habitant ? `${grand(NOMS[id])} attend l’arrivée de quelqu’un : ${HABITANTS[o.habitant].metier}.` : `${grand(NOMS[id])} viendra après ${NOMS[o.batiment]}.`;
  if (non === "TROP_TOT") { const n = NIVEAUX_AVANT[s.batiments[id]] - niveaux(s.batiments); return `Encore ${n} niveau${n > 1 ? "x" : ""} à finir ailleurs, et ce sera possible.`; }
  return { FINI: "C’est fini, et c’est beau.", PAUSE: "Le village est en pause.", ABIME: "On répare d’abord.", ATTAQUE: "Un Effacé est là. On regarde d’abord.", BOUGER: "La prochaine étape viendra un jour où tu bouges." }[non] || "";
}
