// Le marché, au nord du puits : ce que le jeu doit savoir pour le brancher. Monde du village, en mètres ; h part du sol, y est absolu.
import { P, repere, atelier, etapes, TON } from "./places.mjs";
export const SITE = { x: 7.6, z: 14.2, t: 0.1, base: 0.07 };
const { ici, lieu } = repere(SITE), comptoir = lieu(0, -1.62, P);
// Cyprien tient le comptoir du milieu : peser, compter, auner y partagent la même table. « deplier » se fait devant.
export const LIEUX = { peser: comptoir, compter: comptoir, auner: comptoir, deplier: lieu(-0.7, -3.35, P + 0.3), acheter: lieu(1.75, -3.25, 0.05), choisir: lieu(-1.9, -3.3, 0.05), puiser: lieu(3.95, -2.98, 0) };
export const GESTE = { acheter: "parler", choisir: "ouvrage", puiser: "pencher" };
export const CONTACT = {
  peser: { t: [], ou: [-0.2, 0.97, 0.5], outil: "balance", main: "R", change: "un poids de moins sur la table, un de plus sur le plateau" },
  compter: { t: [], ou: [-0.12, 0.99, 0.5], outil: null, main: "R", change: "une pile de pièces de plus" },
  auner: { t: [], ou: [-0.07, 0.955, 0.51], outil: null, change: "l'étoffe avance sur la règle ; au bout, le rouleau rejoint l'étal" },
  choisir: { t: [], ou: [0, 1.02, 0.47], outil: null, change: "une étoffe de plus sur le bras" },
  puiser: { t: [1.5], ou: [-0.1, 0.5, 0.47], outil: "seau", change: "le seau se remplit, l'eau du bassin tremble", niveaux: [3] },
};
export const FEU = {}, FUMEE = {};
export const ETAPES = {
  1: { pose: etapes(1, 1), noms: ["deux étals et un fanion"] },
  2: { pose: etapes(4), noms: ["les piles et les poteaux", "la charpente de la halle", "les bardeaux", "les liens, les tonneaux, les sacs"] },
  3: { pose: etapes(7), noms: ["les piles de pierre", "les bois du lanterneau", "son bandeau de verre", "son toit", "la fontaine", "la balance", "les guirlandes"] },
};
export const TROU = { 1: { ou: [9.43, 2.05, 12.36], r: 0.62, de: [9.4, 1.6, 11.8], tombe: [0, -1], bois: 1 }, 2: { ou: [9.22, 3.15, 14.79], r: 1.05, de: [9.2, 2.3, 13.6], tombe: [0.2, -1], bois: 1 }, 3: { ou: [9.41, 3.05, 14.67], r: 1.05, de: [9.4, 2.3, 13.6], tombe: [0.2, -1], bois: 1 } };
export const REPARER = { 1: [lieu(0.75, -2.4, 0.9)], 2: [lieu(3.2, -0.6, -0.5), lieu(0.4, -0.5, 0.5)], 3: [lieu(3.2, -0.6, -0.5), lieu(0.4, -0.5, 0.5)] };
export function pieces(f) {
  const { L, met, tige, uni, bloc, pot, table } = atelier(f, SITE.t), { BOIS, VIEUX, LIN, OSIER } = TON, OR = [0.95, 0.72, 0.32], BLEU = [0.34, 0.5, 0.6];
  met("comptoir", comptoir, () => { table(0, 0.58, 1.2, 0.5, 0.94, BOIS, VIEUX); pot(0.36, 0.94, 0.6, 0.09, 0.095, OSIER, [0.62, 0.34, 0.2]); pot(0.14, 0.94, 0.69, 0.08, 0.095, OSIER, [0.8, 0.6, 0.24]); });
  met("poids", comptoir, () => { for (const [x, z, r] of [[-0.2, 0.5, 0.018], [-0.255, 0.53, 0.022], [-0.325, 0.55, 0.027]]) tige([x, 0.94, z], [x, 0.94 + r * 1.7, z], r, OR, r * 0.86, 7); });
  met("pieces", comptoir, () => { for (const [x, z, n] of [[-0.105, 0.5, 7], [-0.16, 0.515, 9], [-0.13, 0.555, 5], [-0.215, 0.545, 8]]) tige([x, 0.94, z], [x, 0.94 + 0.0055 * n, z], 0.018, OR, 0.018, 8); bloc(0.24, 0.965, 0.6, 0.22, 0.05, 0.16, [0.55, 0.4, 0.3]); }, { cache: 1 });
  met("etoffe", comptoir, () => { bloc(-0.04, 0.945, 0.53, 0.84, 0.012, 0.3, BLEU); tige([0.42, 0.985, 0.38], [0.42, 0.985, 0.7], 0.045, BLEU, 0.045, 9); f.barre([-0.38, 0.956, 0.51], [0.24, 0.956, 0.51], 0.03, 0.01, BOIS); }, { cache: 1 });
  met("panier", { ...ici(2.75, -3.15), cap: SITE.t }, () => { pot(0, 0, 0, 0.2, 0.2, OSIER, [0.7, 0.72, 0.36], 12); for (let k = 0; k < 6; k++) f.boule([0.09 * Math.cos(k * 2.4), 0.185, 0.09 * Math.sin(k * 2.4)], [0.05, 0.045, 0.05], k % 2 ? [0.9, 0.6, 0.26] : [0.6, 0.72, 0.3], { n: 6, m: 4 }); });
  met("seau", ici(3.25, -2.95), () => f.tour([[0.02, 0], [0.115, 0], [0.15, 0.285], [0.138, 0.285], [0.12, 0.04], [0.02, 0.04]], [BOIS, BOIS, BOIS, VIEUX, VIEUX, VIEUX], { n: 10, mat: "bois" }), { niveaux: [3] });
  return L;
}
