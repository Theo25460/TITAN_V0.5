/* Écrit une petite chose dans une langue. La langue change le texte, jamais le choix : même chose, mêmes personnes. Pur. */
import { SURPRISES } from "../../../progression/bibliotheque.mjs";
import { NOMS } from "./noms.mjs";
/** « Joren’s », « Thaïs’s » ; « Jorens », « Thaïs’ ». */
export const DE = Object.freeze({ en: (nom) => `${nom}’s`, de: (nom) => (/[sßxz]$/.test(nom) ? `${nom}’` : `${nom}s`) });
export const poser = (texte, noms, de) => texte.replace(/\{(de )?([ab])\}/g, (_, a, k) => (a ? de(noms[k]) : noms[k]));
export function dire(textes, de, { id, qui }) {
  const x = SURPRISES.find((s) => s.id === id), fixes = x && x.qui.filter((q) => q.length > 1).length;
  if (!x || !textes[id]) throw new Error(`sans traduction : ${id}`);
  return poser(textes[id], Object.fromEntries(x.qui.filter((q) => q.length === 1).map((l, i) => [l, NOMS[qui[fixes + i]]])), de);
}
