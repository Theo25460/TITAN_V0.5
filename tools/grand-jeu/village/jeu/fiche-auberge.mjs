// L'auberge. Aux niveaux 2 et 3, le modèle, les places et les mesures viennent de la finition visuelle (auberge.mjs) ; ici, ce que le jeu en fait.
import * as M from "./auberge.mjs"; import { meubler } from "./meubles.mjs"; const { LIEUX: L, ESCALIER: E } = M, VAPEUR = [0.80, 0.78, 0.72], fumee = (Q) => Q.map(([x, y, z], i) => ({ x, y, z, force: i ? 0.6 : 0.8 }));
const palier = [E.haut.x, E.haut.z, E.haut.y], assez = (d) => ({ n: 2, r: 0.05, t: 0.14, v: 0.4, d: 0.5, ton: d });
export default {
  modele: M, nom: "L’auberge", le: "l’auberge", de: "de l’auberge", e: "e", apporte: ["Un voyageur s’y arrête toutes les deux semaines et te propose une quête.", "Le voyageur te laisse choisir entre deux quêtes.", "Ses quêtes mènent à un lieu caché."], fini: ["L’auberge est ouverte. Un voyageur viendra bientôt.", "L’auberge a une aile et une galerie.", "L’auberge est finie, avec sa treille et son colombier."],
  haut: 4.6, devant: { x: -10, z: 4.6, zoom: 0.62 }, devants: { 2: { x: -13.4, z: 5.0, zoom: 0.76 }, 3: { x: -15.2, z: 5.2, zoom: 0.88 } }, degage: { arbres: [[-16.2, 6.6, 1], [-21.6, 12.2, 1]] },
  // le tonneau, la marmite et la table à pain de Basile : on en fait le tour
  abords: (f) => meubler(f, ["tonneau", "marmite", "table_pain"].map((n, i) => [n, n, L[["tonneau", "remuer", "trancher"][i]], { niveaux: [1, 2, 3] }])), clos: (n) => (n ? [[-5.1, 7.3, -4.6, 7.9], [-9.8, 4.15, -9.5, 4.35], [-5.15, 4.1, -4.25, 4.45], ...(n > 2 ? [[-9.0, 3.3, -8.68, 3.6]] : [])] : []),
  reserve: { L: 1.8, pierres: { x: -10.7, z: 3.2, n: 3 }, murs: [[-9.4, 6.22, 0]], etabli: { x: -15.6, z: 4.0, n: 3 }, chevre: { x: -3.5, z: 8.5, quoi: "paille", n: 3 }, toit: { bois: [-8.6, 3.5, 7.6], paille: [-6.9, 4.0, 8.6] }, 2: { etabli: { x: -20.6, z: 3.2, n: 3 }, chevre: { x: -15.5, z: 3.5, quoi: "bois", n: 3 }, toit: { bois: [-15.6, 5.4, 8.4] } }, 3: { etabli: { x: -23.4, z: 3.4, n: 3 }, chevre: { x: -20.4, z: 4.2, quoi: "bois", n: 3 }, toit: { bois: [-20.6, 5.2, 8.6] } } },
  chantier: { d: 13, base: 0.13, vue: { x: -9.2, z: 12.6, zoom: 0.72 }, tour: 4.6, haut: [3.4, 7, 8.6], mur: 0.86, fete: [-11.6, -2.2, 5.2], 2: { vue: { x: -14.4, z: 9.6, zoom: 0.74 } }, 3: { vue: { x: -16.6, z: 9.6, zoom: 0.76 } } }, photo: [0, 2.3, 0, 16.5, 24, 42, 0.28], photos: { 2: [-3.3, 2.9, 0, 24.5, 26, 42, 0.58], 3: [-5.6, 3.2, 0, 24, 24, 42, 0.2] },
  trou: {
    L: 1.8, attend: [-2.5, 5.9], haut: 0.55, vue: { x: -6.0, z: 8.4, zoom: 0.42 }, 1: { ou: [-6.15, 3.72, 7.75], r: 1.7, bois: false, sol: [[-4.35, 5.95, 0.12], [-5.35, 5.6, -0.35], [-2.4, 7.0, 0.42]] },
    2: { sol: [[-16.4, 2.7, 0.10], [-16.5, 1.4, -0.30], [-16.3, 0.2, 0.25]], attend: [-14.0, -0.9], chevre: { x: -15.2, z: 3.5, quoi: "bois", n: 3 }, vue: { x: -15.0, z: 8.0, zoom: 0.62 } }, 3: { sol: [[-21.8, 3.6, 0.10], [-19.0, 3.5, -0.30], [-21.8, 2.3, 0.25]], attend: [-19.0, 1.4], chevre: { x: -20.4, z: 4.2, quoi: "bois", n: 3 }, vue: { x: -19.6, z: 8.0, zoom: 0.62 } },
  },
  fumees: { 1: [{ dx: -2.35, y: 6.5, dz: 0.2, force: 0.8 }], 2: fumee(M.FUMEE[2]), 3: fumee(M.FUMEE[3]) }, lampes: { 1: [{ x: L.remuer.x, z: L.remuer.z + 0.64, h: 0.3, f: 0.9 }], 2: [{ x: L.remuer.x, z: L.remuer.z + 0.64, h: 0.3, f: 0.9 }, { x: -16.2, z: 4.4, h: 3.6, f: 2.4 }], 3: [{ x: L.remuer.x, z: L.remuer.z + 0.64, h: 0.3, f: 0.9 }, { x: -16.2, z: 4.4, h: 3.6, f: 2.4 }, { x: -20.6, z: 6.6, h: 2.0, f: 2 }] },
  etages: { galerie: { bas: [E.bas.x, E.bas.z - 0.35], haut: palier, d: 3.6 } },
  gestes: {
    // la bière coule dans la chope, d'un jet de dix centimètres
    tonneau: { qui: ["basile"], f: (o) => o.geste("tonneau", { tours: 1, contacts: [1.35, 3.2].map((s) => ({ s, d: 0.2, mesure: (p) => Math.max(0, o.ecart(p, "chope", "tonneau") - 0.10), fait: (p) => { const a = o.devant(p, -0.012, 0.66, 0.56); o.souffler(a.x, a.y, a.z, assez([1.0, 0.80, 0.45])); o.son("eau", p, { g: 0.4, vitesse: 1.7 }); } })) }) },
    remuer: { qui: ["basile"], f: (o) => o.geste("remuer", { tours: 4, contacts: [0.5, 1.5, 2.5, 3.5].map((k) => ({ k, d: 0.2, mesure: (p) => o.ecart(p, "cuillere", "marmite"), fait: (p) => { const a = o.devant(p, 0.01, 0.76, 0.64); o.souffler(a.x, a.y, a.z, { n: 3, r: 0.10, t: 0.25, v: 0.35, d: 1.2, ton: VAPEUR }); } })) }) },
    trancher: { qui: ["basile"], f: (o) => o.geste("trancher", { tours: 2, contacts: [0, 1].map((k) => ({ s: 2.72, tour: k, d: 0.12, mesure: (p) => o.ecart(p, "couteau_pain", "table_pain"), fait: (p) => { const a = o.devant(p, -0.02, 0.91, 0.475); o.souffler(a.x, a.y, a.z, assez([1.0, 0.85, 0.6])); o.son("ramasse", p, { g: 0.35, vitesse: 1.8 }); } })) }) },
    // on monte prendre l'air sur la galerie
    galerie: { qui: ["odile", "anselme", "cyprien"], des: 2, etage: "galerie", f: (o) => o.geste("guette", { lieu: "galerie", outil: null, dit: "galerie", tours: undefined, etape: { d: 9 + (o.fois = ((o.fois || 0) + 1) % 4) * 1.5, tours: undefined } }) },
  },
};
