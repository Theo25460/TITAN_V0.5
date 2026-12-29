// L'écurie. Le modèle, les places et les mesures viennent de la finition visuelle (ecurie.mjs) ; ici, ce que le jeu en fait.
import * as M from "./ecurie.mjs"; import { P, repere } from "./places.mjs"; const { ici, lieu } = repere(M.SITE);
export default {
  modele: M, nom: "L’écurie", le: "l’écurie", de: "de l’écurie", e: "e", apporte: ["Un habitant peut partir en expédition.", "Tu choisis où part l’expédition.", "Deux habitants partent à la fois."], fini: ["L’écurie est ouverte.", "L’écurie a sa grange.", "L’écurie est finie, avec sa remise."],
  degage: { arbres: [[11.6, -32.5, 1.5]] }, haut: 4.0, devant: { x: 8.4, z: -24.2, zoom: 0.55 },
  reserve: { L: 1.7, etabli: { x: 8.4, z: -26.3, n: 3 }, chevre: { x: 11.6, z: -26.2, quoi: "bois", n: 3 }, toit: { bois: [9.0, 3.6, -20.0] } },
  chantier: { d: 11, base: 0.1, vue: { x: 8.6, z: -21.6, zoom: 0.66 }, tour: 3.6, haut: [3.6, 5.5, 5.5], fete: [4.2, -24.6, 4.6] },
  trou: { L: 1.7, monte: [3.3, -18.2], sol: [[9.3, -26.4, 0.10], [7.9, -25.9, -0.30], [8.9, -27.6, 0.25]], attend: [9.6, -29.2], vue: { x: 8.4, z: -22.2, zoom: 0.60 }, haut: 0.5 },
  // le bout de la barrière, au bord de la cour : on en fait le tour
  clos: () => [[8.85, -24.5, 9.1, -24.3]],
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
