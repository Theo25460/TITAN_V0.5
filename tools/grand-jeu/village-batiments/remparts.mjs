// Les remparts de l'entrée : ce que le jeu doit savoir pour les brancher. Tout est dans le monde du village, en mètres ; y est absolu.
import { P, atelier, etapes, TON } from "./places.mjs";
// Il n'y a pas de site : les fichiers sont dessinés à leur place, de part et d'autre du chemin. PORTE : son passage libre, ouvert à tous les niveaux.
export const PORTE = { x: [0.55, 4.15], z: -29.75, libre: 2.4 };
// Tous dehors, devant la porte : derrière, le mur les cacherait.
export const LIEUX = { guetter: { x: 3.55, z: -31.6, cap: P }, cor: { x: 2.1, z: -32.0, cap: P + 0.15 }, longue_vue: { x: 3.55, z: -31.6, cap: P }, chauffer: { x: -0.15, z: -32.2, cap: P - 0.35 }, entailler: { x: 6.5, z: -31.6, cap: P + 0.3 } };
export const CONTACT = {
  entailler: { t: [0.66, 1.86], tour: 2.4, ou: [-0.036, 1.07, 0.43], outil: "couteau", main: "R", change: "un copeau de plus au pied du pieu ; au sixième, le pieu fini rejoint le tas" },
  chauffer: { t: [], ou: [0, 0.72, 0.52], outil: null, main: "les deux, sans toucher", change: "les braises luisent un peu plus" },
};
// Les braises des deux paniers de fer, devant la porte (niveau 3).
export const FEU = { 3: [{ x: -0.6, z: -31, h: 1.14 }, { x: 5.15, z: -31, h: 1.14 }] };
export const FUMEE = {};
export const ETAPES = {
  1: { pose: etapes(1, 1), noms: ["la palissade et sa porte"] },
  2: { pose: etapes(4), noms: ["le mur du levant", "le mur du couchant", "les deux bouts", "la porte de pierre"] },
  3: { pose: etapes(7), noms: ["la petite tour", "la grande tour", "la chambre de la herse", "les toits", "le chemin de ronde", "la herse et les ancres", "les feux et la toile bleue"] },
};
// Un trou par niveau, toujours là où c'est du bois : la pierre ne se perce pas.
export const TROU = {
  1: { ou: [-4.6, 2.7, -27.9], r: 1.45, de: [-4.6, 2.4, -28.4], tombe: [-0.2, -1], bois: 1 },
  2: { ou: [-11.3, 2.8, -25.4], r: 1.45, de: [-11.3, 2.4, -25.9], tombe: [-0.4, -1], bois: 1 },
  3: { ou: [-5.6, 5.2, -28.6], r: 1.4, de: [-5.8, 4.6, -29.5], tombe: [-0.3, -1], bois: 1 },
};
export const REPARER = { 1: [{ x: -4.0, z: -30.2, cap: 0.1 }, { x: -5.6, z: -29.8, cap: 0.3 }], 2: [{ x: -11.0, z: -27.6, cap: 0 }, { x: -12.3, z: -27.0, cap: 0.4 }], 3: [{ x: -5.0, z: -30.6, cap: 0.1 }, { x: -6.6, z: -30.2, cap: 0.3 }] };
export function pieces(f) {
  const { L, met, tige, uni } = atelier(f), { FER, SOMBRE, NEUF, ROUGE } = TON;
  met("brasero", LIEUX.chauffer, () => {
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5, x = Math.cos(a), z = Math.sin(a); f.barre([0.25 * x, -0.04, 0.52 + 0.25 * z], [0.13 * x, 0.58, 0.52 + 0.13 * z], 0.03, 0.03, SOMBRE, uni(SOMBRE)); }
    f.tour([[0.02, 0.53], [0.12, 0.55], [0.19, 0.70], [0.165, 0.70], [0.15, 0.66], [0.01, 0.66]], [SOMBRE, SOMBRE, FER, FER, [0.5, 0.2, 0.1], [0.5, 0.2, 0.1]], { n: 10, c: [0, 0, 0.52] });
    for (let k = 0; k < 10; k++) { const a = k * 2.4, r = 0.043 * Math.sqrt(k); f.pierre([r * Math.cos(a), 0.69 + 0.012 * (k % 3), 0.52 + r * Math.sin(a)], [0.04, 0.03, 0.034], k % 3 ? ROUGE : [0.24, 0.20, 0.19], { mat: "uni", fin: 0 }); }
  });
  // le pieu en cours : planté dans un billot fendu, la pointe déjà claire
  met("pieu", LIEUX.entailler, () => { f.rondin([0, -0.05, 0.505], [0, 0.24, 0.505], 0.21, [0.92, 0.84, 0.76], { r2: 0.20, n: 10 }); f.rondin([0, 0.2, 0.505], [0, 1.34, 0.505], 0.072, [0.96, 0.84, 0.70], { r2: 0.070, n: 8 }); f.rondin([0, 1.34, 0.505], [0, 1.66, 0.505], 0.070, NEUF, { r2: 0.008, n: 7, mat: "bois", bout: NEUF, bord: NEUF }); f.barre([-0.035, 1.02, 0.440], [-0.035, 1.34, 0.440], 0.06, 0.012, NEUF); });
  for (let k = 0; k < 6; k++) met("copeaux", LIEUX.entailler, () => { for (let j = 0; j < 3; j++) { const a = k * 1.9 + j * 2.2, r = 0.24 + 0.05 * ((k + j) % 3); f.barre([r * Math.cos(a), 0.008, 0.44 + r * Math.sin(a) * 0.7], [r * Math.cos(a) + 0.07, 0.018, 0.47 + r * Math.sin(a) * 0.7], 0.03, 0.006, NEUF, uni(NEUF)); } }, { cache: 1 });
  // les pieux prêts, couchés sur deux cales, pointes du même côté
  const tas = { x: LIEUX.entailler.x + 1.5, z: LIEUX.entailler.z - 0.2, cap: 0.12 };
  for (const [k, x, y] of [[0, -0.32, 0.19], [1, -0.15, 0.19], [2, 0.02, 0.19], [3, 0.19, 0.19], [4, -0.23, 0.33], [5, -0.06, 0.33], [6, 0.11, 0.33]]) met("pieu_pret", tas, () => { const d = 0.03 * ((k * 7) % 5); f.rondin([x, y, -0.95 + d], [x, y, 0.75 + d], 0.082, [0.96 - 0.03 * (k % 3), 0.84 - 0.03 * (k % 3), 0.70], { r2: 0.078, n: 7 }); f.rondin([x, y, -0.95 + d], [x, y, -1.25 + d], 0.082, NEUF, { r2: 0.008, n: 6, mat: "bois", bout: NEUF, bord: NEUF }); });
  met("cales", tas, () => { for (const z of [-0.6, 0.5]) f.barre([-0.48, 0.05, z], [0.36, 0.05, z], 0.12, 0.12, TON.VIEUX); });
  // l'échelle de ronde, contre les pieux, côté village
  met("echelle", { x: 6.6, z: -27.75, cap: P }, () => { for (const x of [-0.21, 0.21]) tige([x, -0.05, -0.55], [x, 2.35, 0.12], 0.032, TON.BOIS, 0.028, 6); for (let k = 0; k < 7; k++) { const y = 0.28 + 0.29 * k, z = -0.55 + (0.67 * (y + 0.05)) / 2.4; tige([-0.23, y, z], [0.23, y, z], 0.018, TON.VIEUX, 0.018, 5); } });
  return L;
}
