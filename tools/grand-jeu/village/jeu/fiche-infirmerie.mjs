// L'infirmerie. Le modèle, les places et les mesures viennent de la finition visuelle (infirmerie.mjs) ; ici, ce que le jeu en fait.
import * as M from "./infirmerie.mjs"; const F = M.FEU[1][0], VAPEUR = [0.62, 0.70, 0.74], [X3, Y3, Z3] = M.FUMEE[3];
export default {
  modele: M, nom: "L’infirmerie", le: "l’infirmerie", de: "de l’infirmerie", e: "e", apporte: ["Réparer coûte 20 % de moins.", "Réparer coûte 35 % de moins.", "Réparer coûte moitié moins."], fini: ["L’infirmerie est ouverte.", "L’infirmerie a ses murs et son jardin.", "L’infirmerie est finie, avec sa serre et ses bains."],
  // les deux tables et la corbeille : on en fait le tour
  clos: (n) => [[-16.1, 22.7, -15.7, 22.8], ...(n < 3 ? [[-17.3, 22.7, -17.1, 22.8]] : []), [-13.6, 21.7, -13.4, 21.75]],
  haut: 3.8, devant: { x: -13.4, z: 19.6, zoom: 0.55 }, degage: { arbres: [[-17.4, 17.6, 1], [-9.8, 28.0, 1]] },
  reserve: { L: 1.7, etabli: { x: -15.4, z: 18.6, n: 3 }, chevre: { x: -12.6, z: 17.3, quoi: "bois", n: 3 }, toit: { bois: [-12.6, 3.4, 23.4] } },
  chantier: { d: 11, base: 0.1, vue: { x: -13.4, z: 21.6, zoom: 0.68 }, tour: 3.6, haut: [3.6, 4.4, 4.4], fete: [-9.8, 14.6, 5.6] },
  trou: {
    L: 1.7, monte: [-17.6, 20.4], attend: [-14.6, 18.4], vue: { x: -13.6, z: 21.2, zoom: 0.60 }, haut: 0.5,
    1: { sol: [[-12.9, 20.9, 0.10], [-14.3, 21.2, -0.30], [-13.7, 20.1, 0.25]] }, 2: { sol: [[-10.6, 17.6, 0.10], [-9.3, 17.9, -0.30], [-10.0, 16.8, 0.25]], attend: [-8.4, 16.4], monte: [-8.2, 19.0] }, 3: { sol: [[-15.6, 21.4, 0.10], [-16.9, 21.6, -0.30], [-16.2, 20.5, 0.25]] },
  },
  fumees: { 1: [{ x: F.x, z: F.z, h: 0.75, force: 0.35 }], 2: [{ x: F.x, z: F.z, h: 0.75, force: 0.35 }], 3: [{ x: F.x, z: F.z, h: 0.75, force: 0.35 }, { x: X3, y: Y3, z: Z3, force: 0.7 }] },
  lampes: { 1: [{ x: F.x, z: F.z, h: 0.35, f: 0.8 }, { x: -14.2, z: 22.6, h: 1.8, f: 2 }] },
  gestes: {
    // les herbes du mortier deviennent poudre
    piler: { qui: ["solene"], f(o) { return o.geste("piler", { tours: 3, contacts: [0.467, 0.933, 1.4].map((s) => ({ s, d: 0.15, mesure: (p) => o.ecart(p, "pilon", "table_mortier"), fait: (p) => { const a = o.devant(p, 0, 0.96, 0.43); o.souffler(a.x, a.y, a.z, { n: 2, r: 0.05, t: 0.12, v: 0.4, d: 0.5, ton: [0.45, 0.6, 0.3] }); o.son("ramasse", p, { g: 0.4, vitesse: 1.4 }); } })) }); } },
    // l'eau chaude tombe dans le bol
    verser: { qui: ["solene"], jusque: 2, f(o) { return o.geste("verser", { via: [-16.3, 23.72], tours: 1, contacts: [{ s: 2.4, d: 0.6, mesure: (p) => Math.max(0, o.ecart(p, "cruche", "table_bol") - 0.14), fait: (p) => { const a = o.devant(p, 0.055, 0.98, 0.425); o.souffler(a.x, a.y, a.z, { n: 6, r: 0.06, t: 0.25, v: 0.5, d: 1.2, ton: VAPEUR }); o.son("eau", p, { g: 0.6, vitesse: 1.4 }); } }] }); } },
    // un brin de plus dans le panier
    cueillir: { qui: ["solene"], des: 2, f(o) { return o.geste("cueillir", { tours: 2, contacts: [{ s: 1.12, d: 0.3, sansSuite: 1, mesure: (p) => o.ecartMur(p, "serpe") }, { s: 2.4, d: 0.3, sansSuite: 1, mesure: (p) => Math.max(0, o.ecartMain(p, "L", "panier") - 0.02) }] }); } },
    bander: { qui: ["solene"], f(o) { return o.geste("bander", { tours: 3, contacts: [0.5, 1.7, 2.9].map((k) => ({ k, sansSuite: 1, mesure: (p) => o.ecartMainOutil(p, "L", "bande") })) }); } },
  },
};
