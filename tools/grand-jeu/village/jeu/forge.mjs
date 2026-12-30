// La forge : ce que le jeu doit savoir pour la brancher. pieces(f) reçoit un Moule de jeu/choses.mjs.
// Tout est dans le monde du village, en mètres ; les hauteurs « h » partent du sol, « y » est absolu.
const P = Math.PI, S = { x: 11.8, z: -5.6, t: -0.12, base: 0.62 }, c = Math.cos(S.t), s = Math.sin(S.t);
const ici = (x, z) => ({ x: S.x + x * c + z * s, z: S.z - x * s + z * c }), lieu = (x, z, cap) => ({ ...ici(x, z), cap: cap + S.t });
export const SITE = S;
// Les pieds, et vers où l'on se tourne. L'objet est juste devant : les mesures sont celles des gestes de Thaïs (village-habitants/outils.mjs).
export const LIEUX = { forger: lieu(-0.65, -0.75, P), tremper: lieu(-1.55, -0.95, -P / 2), limer: lieu(1.05, -0.85, P / 2), attiser: lieu(0.3, 0.52, 0) };
// Le contact, dans le repère de la personne (à sa gauche, en haut, devant), l'instant en secondes dans le geste, l'outil et la main, puis ce qui change après.
export const CONTACT = {
  forger: { t: [0], tour: 1.4, ou: [0.015, 0.853, 0.545], outil: "masse", main: "R", autre: "pince_fer", change: "le fer passe de fer_rouge à fer_noir au sixième coup, puis il faut le remettre au foyer" },
  tremper: { t: [1.05], tour: 5.0, ou: [0.01, 0.62, 0.62], outil: "pince_fer", main: "R", change: "de la vapeur, fer_noir, puis un fer à cheval de plus au mur (fers)" },
  limer: { t: [0], tour: 3.0, ou: [0, 0.99, 0.47], outil: "lime", main: "R", change: "limaille : une pièce de plus sur l'établi" },
  attiser: { t: [0], tour: 4.0, ou: [0, 0.80, 0.83], outil: "tisonnier", main: "R", change: "souffler(1) puis retour à 0 en deux secondes, étincelles à FEU" },
};
// Ce qui brûle et ce qui fume, par niveau. y absolu. force : comme Feu.cheminee(i, x, y, z, force).
// La nuit : la lueur du foyer et la lanterne de l'appentis, pour des places libres de soir.poser, [x, y, z, f].
export const LAMPE = { 1: [{ ...ici(0.3, 0.55), y: 1.9, f: 1.0 }], 2: [{ ...ici(0.3, 0.55), y: 1.9, f: 1.0 }, { ...ici(-3.32, -0.8), y: 2.2, f: 0.5 }], 3: [{ ...ici(0.3, 0.55), y: 1.9, f: 1.0 }, { ...ici(-3.32, -0.8), y: 2.2, f: 0.5 }] };
export { allumer } from "./places.mjs";
export const FEU = { ...ici(0.3, 1.35), y: 1.46 };
export const FUMEE = { 1: [{ ...ici(0.3, 1.76), y: 6.5, force: 0.7 }], 2: [{ ...ici(0.3, 1.76), y: 8.0, force: 0.85 }], 3: [{ ...ici(0.3, 1.76), y: 8.0, force: 0.85 }, { ...ici(4.35, -2.75), y: 4.1, force: 0.6 }] };
// Les étapes : la pose (uPose) où chaque journée s'arrête. Aux niveaux 2 et 3, ce qui était déjà là est en place dès .10 : on remplace la forme du niveau d'avant par la nouvelle à .10, sans que rien ne bouge.
const etapes = (n) => Array.from({ length: n + 1 }, (_, k) => (n === 1 ? k : +(0.1 + (0.9 * k) / n).toFixed(4)));
export const ETAPES = {
  1: { pose: etapes(1), noms: ["le foyer rallumé"] },
  2: { pose: etapes(4), noms: ["les murs", "la charpente", "les bardeaux", "la cheminée"] },
  3: { pose: etapes(7), noms: ["le pied du fourneau", "le fût", "le haut du fût", "les cercles de fer", "la passerelle", "le lanterneau", "on allume"] },
};
// Le toit abîmé, le même aux trois niveaux : ou et r pour uTrou, de et tombe pour les morceaux. bois : 1, il n'y a pas de paille ici.
export const TROU = { ou: [13.81, 3.65, -4.3], r: 1.3, de: [13.7, 3.5, -4.7], tombe: [0.25, -1], bois: 1 };
// Où se tiennent ceux qui réparent : dans la cour, sous le trou, sans gêner l'enclume.
export const REPARER = [lieu(2.1, -1.0, 0), lieu(1.0, 0.3, 0.5), lieu(0.4, -1.3, 0.9)];

const FER = [0.50, 0.52, 0.56], ACIER = [0.70, 0.72, 0.77], SOMBRE = [0.42, 0.42, 0.46], BOIS = [1.0, 0.80, 0.60], VIEUX = [0.80, 0.66, 0.52], CUIR = [0.50, 0.36, 0.26], ROUGE = [1.75, 0.70, 0.20], EAU = [0.36, 0.46, 0.50], U = { mat: "uni" }, uni = (te) => ({ mat: "uni", bout: te });
// Fabrique les objets, chacun autour des pieds de celui qui s'en sert (devant : +z). Rend [{ nom, i, x, z, ry, h, cache }] : i la pièce, h sa hauteur au-dessus du sol, cache : à montrer plus tard.
export function pieces(f) {
  const L = [], met = (nom, q, fn, plus = {}) => { const i = f.piece(); fn(); L.push({ nom, i, x: q.x, z: q.z, ry: q.cap ?? S.t, h: 0, ...plus }); };
  const bloc = (x, y, z, l, h, p, te) => f.barre([x - l / 2, y, z], [x + l / 2, y, z], p, h, te, uni(te)), tige = (a, b, r, te, r2 = r, n = 7) => f.rondin(a, b, r, te, { r2, n, mat: "uni", bout: te, bord: te });
  met("enclume", LIEUX.forger, () => { f.rondin([0, -0.05, 0.56], [0, 0.56, 0.56], 0.20, [0.92, 0.84, 0.76], { r2: 0.185, n: 11 }); bloc(0, 0.585, 0.56, 0.25, 0.05, 0.17, FER); bloc(0, 0.665, 0.56, 0.15, 0.12, 0.10, FER); bloc(0, 0.771, 0.56, 0.30, 0.112, 0.120, FER); bloc(0, 0.829, 0.56, 0.298, 0.006, 0.118, ACIER); bloc(-0.185, 0.800, 0.56, 0.09, 0.058, 0.10, FER); tige([0.145, 0.782, 0.56], [0.34, 0.805, 0.56], 0.050, FER, 0.010); });
  met("cuve", LIEUX.tremper, () => { const c0 = [0.03, 0, 0.62]; f.tour([[0.02, 0], [0.22, 0], [0.24, 0.35], [0.25, 0.70], [0.225, 0.70], [0.215, 0.62], [0.02, 0.62]], [BOIS, BOIS, BOIS, VIEUX, VIEUX, VIEUX], { n: 14, mat: "bois", c: c0, lisse: false }); f.tour([[0.02, 0.625], [0.218, 0.625]].reverse(), EAU, { n: 14, c: c0 }); for (const y of [0.14, 0.54]) f.tour([[0.232 + 0.02 * y, y - 0.018], [0.238 + 0.02 * y, y], [0.232 + 0.02 * y, y + 0.018]], SOMBRE, { n: 14, c: c0 }); });
  met("etabli", LIEUX.limer, () => { for (const z of [0.49, 0.62, 0.75]) f.barre([-0.525, 0.878, z], [0.525, 0.878, z], 0.125, 0.044, VIEUX); for (const x of [-0.42, 0.42]) { for (const z of [0.47, 0.77]) f.barre([x, -0.05, z], [x, 0.856, z], 0.07, 0.07, BOIS); f.barre([x, 0.30, 0.47], [x, 0.30, 0.77], 0.05, 0.06, BOIS); } f.barre([-0.42, 0.33, 0.62], [0.42, 0.33, 0.62], 0.22, 0.03, VIEUX); for (const k of [-1, 1]) bloc(k * 0.024, 0.945, 0.47, 0.030, 0.110, 0.075, FER); bloc(0, 0.900, 0.47, 0.10, 0.05, 0.10, FER); tige([-0.12, 0.925, 0.47], [0.05, 0.925, 0.47], 0.010, ACIER); tige([-0.12, 0.885, 0.47], [-0.12, 0.965, 0.47], 0.006, ACIER); bloc(0, 0.980, 0.47, 0.016, 0.058, 0.050, ACIER); bloc(0.34, 0.918, 0.64, 0.05, 0.036, 0.18, SOMBRE); for (const x of [-0.30, -0.22, 0.18]) tige([x, 0.37, 0.52], [x + 0.03, 0.37, 0.72], 0.018, SOMBRE); });
  for (let k = 0; k < 3; k++) met("limaille", LIEUX.limer, () => f.pierre([0.05 - 0.05 * k, 0.905, 0.42 + 0.02 * k], [0.035 + 0.012 * k, 0.012, 0.028], ACIER, { mat: "uni" }), { cache: 1 });
  // le fer, tenu dans la pince : son bout est à l'origine, il part vers +z
  for (const [nom, te] of [["fer_rouge", ROUGE], ["fer_noir", SOMBRE]]) met(nom, LIEUX.forger, () => f.barre([0, 0, 0], [0, 0, 0.17], 0.034, 0.018, te, uni(te)), { cache: 1 });
  // les fers à cheval finis : ils s'ajoutent un par un au clou, sous le toit, face à nous
  const clou = { ...ici(0.3, 0.80), cap: S.t };
  for (let k = 0; k < 6; k++) met("fers", clou, () => { const x = -0.80 + 0.36 * k, R = 0.075; for (let j = 0; j < 6; j++) { const a = -0.75 + (j / 6) * 4.64, b = -0.75 + ((j + 1) / 6) * 4.64; f.barre([x + R * Math.cos(a), R * 1.15 * Math.sin(a), 0], [x + R * Math.cos(b), R * 1.15 * Math.sin(b), 0], 0.030, 0.014, FER, { ...uni(FER), haut: [0, 0, 1] }); } }, { h: 1.86, cache: 1 });
  // le soufflet, à droite du foyer : le bas ne bouge pas ; le haut tourne autour de son bec (souffler)
  const bec = { ...ici(-0.92, 1.36), cap: S.t };
  met("soufflet_bas", bec, () => { f.barre([-1.15, -0.10, 0], [-0.10, -0.05, 0], 0.46, 0.045, VIEUX); tige([-0.14, -0.02, 0], [0.16, -0.02, 0], 0.045, SOMBRE, 0.022); for (const z of [-0.19, 0.19]) { f.barre([-0.95, -0.88, z * 1.2], [-0.95, -0.12, z], 0.07, 0.07, BOIS); f.barre([-0.25, -0.88, z * 1.2], [-0.25, -0.08, z], 0.07, 0.07, BOIS); } }, { h: 0.85 });
  met("soufflet_haut", bec, () => { f.barre([-1.16, 0.24, 0], [-0.10, 0.02, 0], 0.46, 0.045, BOIS); f.barre([-1.42, 0.295, 0], [-1.10, 0.23, 0], 0.06, 0.05, BOIS); f.faces([[-1.12, -0.10, -0.20], [-0.12, -0.05, -0.12], [-0.12, 0.00, -0.12], [-1.12, 0.21, -0.20], [-1.12, -0.10, 0.20], [-1.12, 0.21, 0.20]], [[0, 3, 2, 1], [0, 4, 5, 3]], () => [0, 0], "uni", CUIR); }, { h: 0.85 });
  return L;
}
// L'angle du haut du soufflet (autour de z) quand il est tiré de k, de 0 (ouvert) à 1 (vidé).
export const souffler = (k) => 0.19 * Math.min(1, Math.max(0, k));
