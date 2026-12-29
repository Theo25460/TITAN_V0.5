// La tanière du renard, entre le potager et l'abri : ce que le jeu doit savoir pour la brancher. Monde du village, en mètres ; h part du sol, y est absolu.
import { P, repere, atelier, etapes, TON } from "./places.mjs";
export const SITE = { x: -4.7, z: -12.8, t: 0.05, base: 0.81 };
const { ici, lieu } = repere(SITE);
// Nine et les adultes. « caresser » est à Nine ; « nourrir » à n'importe qui.
export const LIEUX = { caresser: lieu(0.35, -1.72, -P / 2), nourrir: lieu(-0.85, -2.05, 0.15), imiter: lieu(3.0, -2.35, 0.2) };
export const GESTE = { nourrir: "pencher" };
export const CONTACT = {
  caresser: { ou: [0.07, 0, 0.42], outil: null, change: "le renard y joue « caresse » au même instant, tourné de +90 degrés" },
  nourrir: { t: [1.5], ou: [-0.08, 0.46, 0.48], outil: "seau", change: "l'écuelle se remplit ; le renard vient boire quand la personne s'éloigne" },
  imiter: { ou: [0, 0, 0.9], outil: null, change: "le renard passe les haies puis le cerceau, au trot ; Nine l'imite", niveaux: [2, 3] },
};
// Les places du renard lui-même. h : au-dessus du sol. Le saut n'est pas un geste du renard : il passe à côté des haies, ou dessous.
export const RENARD = {
  dort: { 1: lieu(0.35, -1.0, 0.6), 2: lieu(-0.75, -1.15, -0.9), 3: lieu(2.33, -0.35, 2.4, { h: 2.1 }) },
  assis: { 1: lieu(1.55, -1.25, P - 0.3), 2: lieu(-0.2, -1.35, P - 0.2), 3: lieu(-0.2, -1.35, P - 0.2) },
  // le tour qu'il fait au trot : les haies, le cerceau, la souche, retour
  tour: [lieu(-0.2, -1.6), lieu(1.3, -2.1), lieu(2.35, -1.95), lieu(3.45, -1.65), lieu(4.1, -0.8), lieu(3.3, 0.7), lieu(1.6, 1.5), lieu(0.2, 2.9), lieu(-2.7, 2.7), lieu(-3.4, 0.4), lieu(-1.8, -1.9)],
};
export const FEU = {}, FUMEE = { 2: [-5.94, 2.85, -11.64], 3: [-5.94, 2.85, -11.64] };
export const ETAPES = {
  1: { pose: etapes(1, 1), noms: ["un toit sur la souche, une petite porte"] },
  2: { pose: etapes(4), noms: ["la butte", "le mur et la porte ronde", "la cheminée", "le tronc creux, le cerceau, les haies"] },
  3: { pose: etapes(7), noms: ["les pieds de la tourelle", "l'osier", "son chapeau de chaume", "le perchoir", "le pont de rondins", "la rampe et le coussin", "le fanion et la lanterne"] },
};
export const TROU = { 1: { ou: [-3.64, 2.26, -12.65], r: 0.5, de: [-3.6, 1.6, -13.6], tombe: [0.3, -1], bois: 1 }, 2: { ou: [-5.48, 1.43, -13.31], r: 0.6, de: [-5.5, 1.3, -13.7], tombe: [0, -1], bois: 1 }, 3: { ou: [-6.59, 3.61, -11.55], r: 0.62, de: [-6.5, 2.4, -12.3], tombe: [0.5, -1], bois: 1 } };
const rep = [lieu(-0.75, -1.25, 0), lieu(0.15, -1.3, 0.3)]; export const REPARER = { 1: [lieu(1.05, -1.2, 0)], 2: rep, 3: [lieu(-2.7, -0.25, 0.3), lieu(-0.75, -1.25, 0)] };
export function pieces(f) {
  const { L, met, tige, uni } = atelier(f, SITE.t), { TERRE, EAU, LIN, BOIS } = TON;
  const e = ici(-0.78, -1.58);
  for (const plein of [0, 1]) met(plein ? "ecuelle_pleine" : "ecuelle", { ...e, cap: 0 }, () => f.tour([[0.01, 0], [0.12, 0], [0.165, 0.075], [0.148, 0.078], [0.125, plein ? 0.055 : 0.02], [0.01, plein ? 0.055 : 0.02]], [TERRE, TERRE, TERRE, TERRE, plein ? EAU : TERRE, plein ? EAU : TERRE], { n: 12 }), { cache: !plein });
  met("os", ici(-1.45, -1.55), () => { tige([-0.08, 0.02, 0], [0.08, 0.02, 0.02], 0.012, LIN, 0.012, 5); for (const s of [-1, 1]) for (const z of [-0.014, 0.014]) f.boule([s * 0.085, 0.02, z + (s > 0 ? 0.02 : 0)], [0.018, 0.016, 0.016], LIN, { n: 5, m: 4 }); });
  met("balle", ici(1.75, -1.15), () => { f.boule([0, 0.065, 0], [0.068, 0.065, 0.068], [0.95, 0.52, 0.26], { n: 9, m: 6 }); f.tour([[0.069, 0.052], [0.071, 0.065], [0.069, 0.078]], [0.98, 0.86, 0.62], { n: 9 }); });
  met("fagot", { ...ici(-3.0, -0.35), cap: 0.5 }, () => { for (let k = 0; k < 7; k++) f.rondin([-0.32 + 0.02 * (k % 3), 0.045 + 0.06 * (k > 3 ? 1 : 0), -0.12 + 0.07 * (k % 4)], [0.34 - 0.03 * (k % 2), 0.05 + 0.06 * (k > 3 ? 1 : 0), -0.11 + 0.07 * (k % 4)], 0.028, BOIS, { n: 5 }); });
  return L;
}
