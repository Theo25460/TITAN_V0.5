// L'écurie. Le modèle, les places et les mesures viennent de la finition visuelle (ecurie.mjs) ; ici, ce que le jeu en fait.
import * as M from "./ecurie.mjs"; import { P, repere, atelier } from "./places.mjs"; const { ici, lieu } = repere(M.SITE);
export default {
  modele: M, nom: "L’écurie", le: "l’écurie", de: "de l’écurie", e: "e", apporte: ["Un habitant peut partir en expédition.", "Tu choisis où part l’expédition.", "Deux habitants partent à la fois."], fini: ["L’écurie est ouverte.", "L’écurie a sa grange.", "L’écurie est finie, avec sa remise."],
  degage: { arbres: [[11.6, -32.5, 1.5]] }, haut: 4.0, devant: { x: 8.4, z: -24.2, zoom: 0.55 },
  reserve: { L: 1.7, etabli: { x: 8.4, z: -26.3, n: 3 }, chevre: { x: 11.6, z: -26.2, quoi: "bois", n: 3 }, toit: { bois: [9.0, 3.6, -20.0] } },
  chantier: { d: 11, base: 0.1, vue: { x: 8.6, z: -21.6, zoom: 0.66 }, tour: 3.6, haut: [3.6, 5.5, 5.5], fete: [4.2, -24.6, 5.2] },
  lampes: { 1: [{ x: 7.6, z: -22.6, h: 1.9, f: 2 }] },                                       // une lanterne sous le toit, au-dessus des bêtes
  trou: { L: 1.7, monte: [3.3, -18.2], sol: [[9.2, -25.2, 0.10], [7.9, -25.0, -0.30], [8.7, -25.8, 0.25]], attend: [8.6, -27.2], recul: [7.4, -26.9], chevre: { x: 5.6, z: -24.0, quoi: "bois", n: 3 }, vue: { x: 7.8, z: -22.2, zoom: 0.60 }, haut: 0.5 },
  // autour : des gerbes dressées, du foin tombé, un bout de clôture sur le pré. Le dernier carré est le bout de la barrière, au bord de la cour : on en fait le tour
  clos: () => [[12.6, -23.0, 13.7, -21.9], [6.5, -24.5, 7.1, -23.9], [8.85, -24.5, 9.1, -24.3]],
  abords(f) {
    const { L, met } = atelier(f, M.SITE.t), B = [1, 0.8, 0.6], C = [[12.9, -25.4], [14.3, -24.2], [14.9, -22.4], [14.9, -20.6]];
    for (const [k, [x, z, r]] of [[12.9, -22.2, 0], [13.4, -22.6, 2], [13.0, -22.75, 4], [6.8, -24.2, 1]].entries()) met("gerbe", { x, z, cap: r }, () => f.gerbe(1.02 - (k % 2) * 0.08, 0.16));
    C.forEach(([x, z], k) => { met("cloture", { x, z, cap: 0 }, () => { f.rondin([0, -0.25, 0], [0, 0.98, 0], 0.055, [1, 1, 1], { n: 6, r2: 0.045 }); const q = C[k + 1]; if (q) for (const h of [0.42, 0.80]) f.rondin([0, h, 0], [q[0] - x, h - 0.03 + k * 0.02, q[1] - z], 0.035, B, { n: 5 }); }); }); return L;
  },
  balai: lieu(0.36, -2.75, -P / 2), sans: ["balai"],
  gestes: {
    // la paille éparpillée part vers la barrière, poussée par le balai ; elle revient quand on ne regarde pas
    balayerCour: { qui: ["sacha", "odile"], lieu: "balayer", f(o) {
      const L = o.P.brins; if (o.balaye) { o.plusTard(9.6, -23, 2.5, () => { o.balaye = 0; o.c.cacher(...L); o.montrer(...L); }); return null; }
      const F = o.balayer([lieu(1.2, -3.0, P), lieu(1.75, -3.0, P)], L, "balayerCour"); F.at(-1).fin = () => { o.balaye = 1; }; return F;
    } },
    // la selle, à cheval sur la barrière
    cirer: { qui: ["joren"], f(o) { return o.geste("ouvrage", { lieu: "cirer", dit: "cirer", outil: "chiffon", tours: 4, contacts: [0.25, 1.25, 2.25, 3.25].map((k) => ({ k, sansSuite: 1, mesure: (p) => o.ecart(p, "chiffon", "selle") })) }); } },
  },
};
