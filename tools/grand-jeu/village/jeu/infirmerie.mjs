// L'infirmerie, dans la vieille arche au bord du lac : ce que le jeu doit savoir pour la brancher. Monde du village, en mètres ; h part du sol, y est absolu.
import { P, repere, atelier, etapes, TON } from "./places.mjs";
export const SITE = { x: -13.5, z: 23.5, t: 0.5, base: 0.05 };
const { ici, lieu } = repere(SITE);
// Les quatre gestes de Solène. « sonner » est à n'importe qui, au niveau 1, tant que la cloche pend à sa potence.
export const LIEUX = { piler: lieu(-1.75, -1.45, P), verser: lieu(-2.95, -1.75, P + 0.12), cueillir: lieu(1.66, -2.62, P / 2), bander: lieu(0.55, -1.25, P + 0.25), sonner: lieu(3.55, -1.12, 0) };
export const GESTE = { sonner: "tirer" };
export const CONTACT = {
  piler: { t: [0.467, 0.933, 1.4], ou: [0, 0.905, 0.43], outil: "pilon", main: "R", change: "les herbes du mortier deviennent poudre ; le petit pot se remplit" },
  verser: { t: [1.75, 3.1], ou: [0.055, 1.085, 0.425], outil: "cruche", main: "R", change: "l'eau tombe dans le bol" },
  cueillir: { t: [1.12], ou: [0.04, 0.185, 0.53], outil: "serpe", main: "R", change: "un brin de plus dans le panier ; au huitième, elle le pend sous la galerie" },
  bander: { t: [], ou: [0.045, 1.085, 0.385], outil: "bande", main: "L", change: "un rouleau de plus dans la corbeille" },
  sonner: { t: [0.65], ou: [0, 1.14, 0.36], outil: null, change: "la cloche sonne une fois", niveaux: [1] },
};
// Le feu sous le chaudron, et la vapeur des bains au niveau 3.
const chaudron = ici(-3.75, -2.75);
export const FEU = { 1: [{ ...chaudron, h: 0.12 }], 2: [{ ...chaudron, h: 0.12 }], 3: [{ ...chaudron, h: 0.12 }] };
export const FUMEE = { 3: [-7.93, 3.2, 21.08] };
export const ETAPES = {
  1: { pose: etapes(1, 1), noms: ["un demi-toit, une toile, trois couches"] },
  2: { pose: etapes(4), noms: ["les murs et le pignon", "la charpente et les bardeaux", "la cloche, la porte et la vitre ronde", "la galerie aux herbes et le jardin"] },
  3: { pose: etapes(7), noms: ["le muret de la serre", "ses bois blancs", "ses carreaux", "ce qui y pousse", "les murs des bains", "leur toit", "la cuve et la toile verte"] },
};
export const TROU = { 1: { ou: [-11.68, 3.8, 24.22], r: 0.85, de: [-11.6, 3.0, 23.2], tombe: [0.6, -0.8], bois: 1 }, 2: { ou: [-10.59, 2.5, 21.11], r: 0.95, de: [-10.9, 1.9, 20.4], tombe: [-0.3, -0.9], bois: 1 }, 3: { ou: [-16.39, 2.3, 25.19], r: 0.95, de: [-16.7, 1.6, 24.3], tombe: [-0.4, -0.9], bois: 1 } };
export const REPARER = { 1: [lieu(3.2, 0.9, -P / 2)], 2: [lieu(3.1, -2.0, 0.1), lieu(5.3, -1.6, -0.6)], 3: [lieu(-3.35, -1.35, 0), lieu(-4.5, -1.3, 0.2)] };
export function pieces(f) {
  const { L, met, tige, uni, bloc, pot, table } = atelier(f, SITE.t), { FER, SOMBRE, BOIS, VIEUX, LIN, OSIER, TERRE, EAU, ROUGE } = TON, PIERRE = [0.78, 0.78, 0.76], HERBE = [0.46, 0.66, 0.30], LAV = [0.62, 0.50, 1.0];
  const brins = (x, y, z, te, h, n = 7, r = 0.05) => { for (let k = 0; k < n; k++) { const a = k * 2.4, u = r * (0.4 + 0.9 * ((k * 7) % 5) / 5), X = x + u * Math.cos(a), Z = z + u * Math.sin(a); tige([x + u * 0.3 * Math.cos(a), y, z + u * 0.3 * Math.sin(a)], [X, y + h * 0.7, Z], 0.006, HERBE, 0.005, 3); tige([X, y + h * 0.62, Z], [X + 0.01, y + h, Z], 0.017, te, 0.004, 4); } };
  met("table_mortier", LIEUX.piler, () => { table(0, 0.5, 0.95, 0.46, 0.87, BOIS, VIEUX); pot(0, 0.87, 0.43, 0.088, 0.092, PIERRE, HERBE); pot(0.32, 0.87, 0.58, 0.055, 0.1, TERRE, HERBE); pot(0.19, 0.87, 0.63, 0.04, 0.075, LIN, [0.7, 0.5, 0.2]); f.barre([-0.44, 0.885, 0.52], [-0.24, 0.885, 0.50], 0.16, 0.012, LIN, uni(LIN)); for (let k = 0; k < 5; k++) tige([-0.44 + 0.02 * k, 0.90, 0.47 + 0.02 * k], [-0.22, 0.905, 0.47 + 0.018 * k], 0.012, k % 2 ? LAV : HERBE, 0.006, 4); });
  met("table_bol", LIEUX.verser, () => { table(0, 0.5, 0.95, 0.46, 0.87, BOIS, VIEUX); pot(0.06, 0.87, 0.43, 0.07, 0.075, LIN, EAU); bloc(-0.32, 0.885, 0.5, 0.2, 0.03, 0.15, LIN); pot(0.34, 0.87, 0.56, 0.05, 0.12, TERRE); brins(0.34, 0.96, 0.56, LAV, 0.2, 8, 0.06); });
  met("panier", LIEUX.cueillir, () => { pot(0.42, 0, 0.36, 0.17, 0.18, OSIER, HERBE, 12); brins(0.42, 0.13, 0.36, LAV, 0.17, 9, 0.09); });
  met("corbeille", LIEUX.bander, () => { const b = [-0.42, 0.30]; for (const s of [-1, 1]) f.rondin([b[0] + s * 0.12, -0.03, b[1]], [b[0] + s * 0.1, 0.40, b[1]], 0.02, BOIS, { n: 5 }); f.rondin([b[0], 0.38, b[1]], [b[0], 0.43, b[1]], 0.19, VIEUX, { r2: 0.19, n: 10 }); pot(b[0], 0.43, b[1], 0.15, 0.11, OSIER, LIN, 11); for (let k = 0; k < 4; k++) { const a = k * 1.7; tige([b[0] + 0.06 * Math.cos(a), 0.52, b[1] + 0.06 * Math.sin(a)], [b[0] + 0.06 * Math.cos(a), 0.585, b[1] + 0.06 * Math.sin(a)], 0.034, LIN, 0.034, 7); } });
  met("chaudron", { ...chaudron, cap: SITE.t }, () => { for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; tige([0.52 * Math.cos(a), -0.05, 0.52 * Math.sin(a)], [0.03 * Math.cos(a), 1.45, 0.03 * Math.sin(a)], 0.022, VIEUX, 0.018, 5); } tige([0, 1.40, 0], [0, 0.66, 0], 0.007, SOMBRE, 0.007, 4); f.tour([[0.02, 0.28], [0.15, 0.31], [0.235, 0.46], [0.205, 0.62], [0.225, 0.65], [0.19, 0.65], [0.19, 0.60], [0.01, 0.60]], [SOMBRE, SOMBRE, SOMBRE, FER, FER, FER, [0.42, 0.52, 0.28], [0.42, 0.52, 0.28]], { n: 12 }); for (let k = 0; k < 5; k++) { const a = k * 1.257; f.rondin([0.30 * Math.cos(a), 0.05, 0.30 * Math.sin(a)], [0.02 * Math.cos(a), 0.10, 0.02 * Math.sin(a)], 0.034, VIEUX, { n: 5 }); } for (let k = 0; k < 9; k++) { const a = k * 0.698; f.pierre([0.44 * Math.cos(a), 0.03, 0.44 * Math.sin(a)], [0.085, 0.06, 0.075], PIERRE, { fin: 0 }); } f.pierre([0, 0.09, 0], [0.12, 0.05, 0.12], ROUGE, { mat: "uni", fin: 0 }); });
  met("corde", LIEUX.sonner, () => { tige([0, 1.02, 0.36], [0, 1.80, 0.37], 0.010, LIN, 0.010, 4); f.boule([0, 1.0, 0.36], [0.024, 0.045, 0.024], LIN, { n: 6, m: 4 }); }, { niveaux: [1] });
  return L;
}
