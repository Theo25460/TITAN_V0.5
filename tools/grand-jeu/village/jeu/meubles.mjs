// Les meubles de ceux qui travaillent dehors : le tonneau, la marmite et la table de Basile, le tambour de Maïa. Aux mesures de leurs gestes (OUVRAGE et CONTACT, outils-gens.mjs), avec les matières du village.
import * as T from "../../chapitre-1/lib/three.mjs"; import { TON, atelier } from "./places.mjs";
const FER = [0.25, 0.26, 0.29], SOMBRE = [0.17, 0.17, 0.19], { BOIS, VIEUX, LIN, OSIER } = TON, LAITON = [0.85, 0.60, 0.22], CROUTE = [1.12, 0.68, 0.36], DOREE = [1.35, 0.90, 0.48], MIE = [1.55, 1.36, 1.05], BRAISE = [2, 0.62, 0.14], SOUPE = [1.0, 0.56, 0.24];
// un geste par meuble : f, le moule ; a, ses outils (places.mjs). Les pieds de la personne sont à l'origine, elle regarde vers +z
const FORMES = {
  tonneau(f, a) {
    const d = f.ici; f.tour([[0.02, -0.38], [0.285, -0.38], [0.290, -0.40], [0.315, -0.40], [0.338, -0.18], [0.346, 0], [0.338, 0.18], [0.315, 0.40], [0.290, 0.40], [0.285, 0.38], [0.02, 0.38]], [VIEUX, VIEUX, BOIS, BOIS, BOIS, BOIS, BOIS, BOIS, VIEUX, VIEUX], { n: 10, mat: "bois", lisse: false });
    for (const y of [-0.33, -0.15, 0.15, 0.33]) { const r = 0.346 - 0.2 * y * y; f.tour([[r + 0.008, y - 0.022], [r + 0.008, y + 0.022]], FER, { n: 10 }); } f.bouger(d, new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.98, 1.06));
    for (const z of [0.80, 1.32]) { f.barre([-0.33, 0.585, z], [0.33, 0.585, z], 0.09, 0.12, BOIS); for (const x of [-0.24, 0.24]) f.barre([x, 0.53, z], [x * 1.12, -0.05, z], 0.08, 0.08, VIEUX); } for (const x of [-0.26, 0.26]) f.barre([x, 0.20, 0.78], [x, 0.20, 1.34], 0.05, 0.06, VIEUX);
    a.tige([-0.012, 0.745, 0.70], [-0.012, 0.745, 0.545], 0.016, LAITON, 0.013, 5); a.tige([-0.012, 0.745, 0.560], [-0.012, 0.700, 0.560], 0.012, LAITON, 0.011, 5); a.tige([-0.012, 0.745, 0.560], [-0.012, 0.800, 0.560], 0.008, LAITON, 0.008, 4); a.bloc(-0.012, 0.803, 0.560, 0.06, 0.016, 0.016, LAITON);
  },
  marmite(f, a) {
    f.tour([[0.01, 0.50], [0.17, 0.505], [0.222, 0.60], [0.208, 0.72], [0.224, 0.745], [0.200, 0.745], [0.186, 0.672], [0.01, 0.672]], [SOMBRE, SOMBRE, SOMBRE, FER, FER, SOMBRE, SOUPE], { n: 10, c: [0.01, 0, 0.64] }); for (let k = 0; k < 4; k++) { const w = k * 2.4 + 1, r = 0.055 * Math.sqrt(k + 0.4); f.boule([0.01 + r * Math.cos(w), 0.674, 0.64 + r * Math.sin(w)], [0.024, 0.011, 0.020], [[1.5, 0.75, 0.25], [0.62, 0.86, 0.36], [1.35, 1.12, 0.66]][k % 3], { n: 5, m: 2 }); }
    for (let k = 0; k < 3; k++) { const w = k * 2.094 + 0.5; a.tige([0.01 + 0.26 * Math.cos(w), -0.02, 0.64 + 0.26 * Math.sin(w)], [0.01 + 0.19 * Math.cos(w), 0.56, 0.64 + 0.19 * Math.sin(w)], 0.014, FER, 0.014, 4); } for (let k = 0; k < 5; k++) { const w = k * 1.257; f.rondin([0.01 + 0.22 * Math.cos(w), 0.03, 0.64 + 0.22 * Math.sin(w)], [0.01, 0.10, 0.64], 0.034, [0.9, 0.8, 0.7], { n: 4 }); } f.boule([0.01, 0.055, 0.64], [0.11, 0.05, 0.11], BRAISE, { n: 6, m: 3 });
  },
  table_pain(f, a) {
    a.table(0, 0.56, 1.15, 0.56, 0.838, BOIS, VIEUX); f.barre([-0.23, 0.861, 0.475], [0.23, 0.861, 0.475], 0.26, 0.046, [1.18, 0.98, 0.74]); f.boule([0.125, 0.905, 0.475], [0.155, 0.075, 0.082], CROUTE, { n: 9, m: 4 }); f.boule([0.125, 0.918, 0.475], [0.128, 0.066, 0.068], DOREE, { n: 9, m: 4 });
    for (const [x, w] of [[-0.075, 0.30], [-0.115, 0.16]]) { const d = f.ici; f.tour([[0.01, -0.008], [0.062, -0.008], [0.070, 0], [0.062, 0.008], [0.01, 0.008]], [MIE, CROUTE, CROUTE, MIE], { n: 9 }); f.bouger(d, new T.Matrix4().makeRotationZ(Math.PI / 2 - w - 1.1).setPosition(x, 0.905, 0.475)); }
    a.pot(-0.42, 0.838, 0.66, 0.05, 0.11, [0.86, 0.52, 0.36], undefined, 7); a.pot(0.44, 0.838, 0.68, 0.06, 0.07, OSIER, [1.5, 1.2, 0.8], 7);
  },
  tambour(f, a) {
    const P = [[0.01, 0]]; for (let i = 0; i <= 8; i++) { const u = i / 8; P.push([0.135 + 0.080 * Math.sin(Math.PI * (0.10 + 0.72 * u)), 0.03 + 0.815 * u]); } const r = P[9][0]; f.tour([...P, [r + 0.012, 0.846], [r + 0.012, 0.864], [r, 0.867], [0.01, 0.867]], [...Array(9).fill([0.86, 0.42, 0.26]), LIN, LIN, LIN, LIN], { n: 12, mat: "bois", c: [0, 0, 0.42] });
    for (const [y, R] of [[0.835, r + 0.012], [0.42, 0.216]]) f.tour([[R - 0.004, y - 0.012], [R + 0.009, y], [R - 0.004, y + 0.012]], VIEUX, { n: 12, c: [0, 0, 0.42] }); for (let k = 0; k < 8; k++) { const w = k * 0.785; for (const s of [0.39, -0.39]) a.tige([(r + 0.015) * Math.cos(w), 0.835, 0.42 + (r + 0.015) * Math.sin(w)], [0.221 * Math.cos(w + s), 0.42, 0.42 + 0.221 * Math.sin(w + s)], 0.004, LIN, 0.004, 4); }
  },
  // une trappe ouverte, son cadre et son panneau rabattu
  trappe(f, a) { a.bloc(0, 0.008, 0, 0.62, 0.012, 0.56, [0.10, 0.08, 0.06]); for (const s of [-1, 1]) { f.barre([s * 0.34, 0.025, -0.31], [s * 0.34, 0.025, 0.31], 0.06, 0.05, VIEUX); f.barre([-0.36, 0.025, s * 0.30], [0.36, 0.025, s * 0.30], 0.06, 0.05, VIEUX); } for (const k of [-1, 0, 1]) f.barre([-0.38 - 0.30 * 2, 0.045, k * 0.18], [-0.38, 0.045, k * 0.18], 0.17, 0.03, BOIS); },
  // un pâton cru, une miche cuite, un sac de grain
  paton(f) { f.boule([0, 0.048, 0], [0.112, 0.055, 0.112], [1.72, 1.55, 1.24], { n: 8, m: 5 }); },
  miche(f) { f.boule([0, 0.052, 0], [0.122, 0.062, 0.122], CROUTE, { n: 8, m: 4 }); f.boule([0, 0.062, 0], [0.102, 0.058, 0.102], DOREE, { n: 8, m: 4 }); },
  sac(f) { f.tour([[0.02, 0], [0.155, 0.01], [0.195, 0.12], [0.190, 0.28], [0.150, 0.40], [0.055, 0.455], [0.050, 0.475], [0.105, 0.545], [0.03, 0.53]], [[1.32, 1.16, 0.86], [1.32, 1.16, 0.86], [1.36, 1.20, 0.90], [1.36, 1.20, 0.90], [1.28, 1.10, 0.80], [0.75, 0.55, 0.34], [1.36, 1.20, 0.90], [1.2, 1.04, 0.76]], { n: 11, mat: "toile", ech: 1.2 }); },
};
// meubler(f, L) : L = [nom de la pièce, forme, place, plus]… place : { x, z, cap } ; plus : niveaux, h, cache
export function meubler(f, L_) { const a = atelier(f); for (const [nom, forme, q, plus] of L_) a.met(nom, q, () => FORMES[forme](f, a), plus); return a.L; }
