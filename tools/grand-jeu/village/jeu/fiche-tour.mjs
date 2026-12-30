// La tour de guet. Aux niveaux 2 et 3, le modèle, les places et les mesures viennent de la finition visuelle (tour.mjs) ; ici, ce que le jeu en fait.
import * as M from "./tour.mjs"; import { repere } from "./places.mjs"; import { meubler } from "./meubles.mjs"; const { ici } = repere(M.SITE), { LIEUX: L, LAMPE, FEU } = M, Y = L.longue_vue.y, B = ici(-0.5, -3.34), H = ici(-0.5, -2.40), loin = (o, lieu) => o.geste("longue_vue", { lieu, dit: "guetTour", tours: 3 });
export default {
  modele: M, nom: "La tour de guet", le: "la tour de guet", de: "de la tour", e: "e", apporte: ["Elle éclaire les monstres qui sortent du brouillard et les arrête.", "Sa lumière va plus loin et arrête plus de monstres.", "Deux lumières arrêtent encore plus de monstres."], fini: ["La tour est debout. Elle éclaire le lac.", "La tour a son balcon et sa cloche.", "La tour est finie, avec ses deux lumières."],
  // le trou par où passe l'échelle, dans le plancher du balcon
  abords: (f) => meubler(f, [["trappe", "trappe", { ...H, cap: M.SITE.t }, { y: Y - 0.01, niveaux: [2, 3] }]]), haut: 3.6, devant: { x: 9.4, z: 19.8, zoom: 0.55 }, devants: { 1: { x: 9.4, z: 20.8, zoom: 0.60 }, 2: { x: 9.2, z: 22.2, zoom: 0.66 }, 3: { x: 9.2, z: 24.4, zoom: 0.76 } }, devantAbime: { dx: -0.6, dz: -1.2, zoom: 0.66 },
  reserve: { L: 1.7, etabli: { x: 3.2, z: 23.4, n: 3 }, chevre: { x: 5.9, z: 25.3, quoi: "bois", n: 3 }, toit: { bois: [8.8, 5.2, 21.8] }, 2: { toit: { bois: [8.8, 7.6, 21.8] } }, 3: { toit: { bois: [8.8, 10.4, 22.2] } } },
  chantier: { d: 12, base: 0.1, vue: { x: 7.4, z: 24.2, zoom: 0.72, couche: { z: 22.4, zoom: 0.62 } }, tour: 2.6, haut: [6, 10.5, 14], mur: 1.0, fete: [3.2, 20.2, 4.6], 2: { vue: { x: 7.0, z: 25.4, zoom: 0.78, couche: { z: 23.6, zoom: 0.68 } } }, 3: { vue: { x: 7.0, z: 26.8, zoom: 0.84, couche: { z: 25.0, zoom: 0.74 } } } }, photo: [0, 3.9, 0, 16.5, 12, 42, 0.35], photos: { 2: [0, 5.2, 0, 20, 14, 42, 0.35], 3: [0, 6.4, 0, 24, 14, 42, 0.35] },
  trou: {
    r: 1.5, bois: true, L: 1.7, haut: 0.9, attend: [4.0, 21.4], 1: { ou: [10.3, 8.3, 22.4], de: [9.5, 8.65, 21.0], sol: [[8.1, 18.9, 0.10], [6.6, 19.6, -0.30], [5.2, 20.0, 0.25]], vue: { x: 8.6, z: 23.2, zoom: 0.60 } },
    2: { r: M.TROU[2].r, sol: [[8.1, 18.9, 0.10], [6.6, 19.6, -0.30], [5.2, 20.0, 0.25]], vue: { x: 8.0, z: 24.0, zoom: 0.68 } }, 3: { r: M.TROU[3].r, sol: [[8.1, 18.9, 0.10], [6.6, 19.6, -0.30], [5.2, 20.0, 0.25]], vue: { x: 8.0, z: 24.4, zoom: 0.72 } },
  },
  // d'où part chaque faisceau. Au niveau 3, du feu du sommet
  faisceau: { 1: [{ x: 7.6, y: 7.9, z: 21.9 }], 2: [{ ...ici(-1.35, -1.9), y: 7.9 }], 3: [{ x: FEU[3].x - 0.35, y: FEU[3].y, z: FEU[3].z }, { x: FEU[3].x + 0.35, y: FEU[3].y, z: FEU[3].z }] },
  flamme: { 3: { x: FEU[3].x, y: FEU[3].y, z: FEU[3].z, haut: 0.75 } }, fumees: { 3: [{ x: FEU[3].x, y: FEU[3].y + 0.9, z: FEU[3].z, force: 0.45 }] }, lampes: { 1: [[7.6, 7.4, 21.4, 3]], 2: LAMPE[2].map((q) => [q.x, q.y, q.z, 4 * q.f]), 3: [...LAMPE[3].map((q) => [q.x, q.y, q.z, 3 * q.f]), [FEU[3].x, FEU[3].y + 0.4, FEU[3].z, 6]] },
  // l'échelle, du sol au balcon
  etages: { balcon: { bas: [B.x, B.z], haut: [H.x, H.z, Y], d: 7, cap: L.echelle.cap, barreaux: { y: M.SITE.base + 0.275, pas: 0.3924, n: 14, loin: 0.24, penche: 0.185 } } },
  gestes: {
    guetTour: { qui: ["ruben"], des: 2, etage: "balcon", f: (o) => loin(o, "longue_vue"), place: () => L.longue_vue },
  },
};
