// Le four à pain, à côté de l'auberge. Le modèle, les places et les mesures viennent de la finition visuelle (four.mjs) ; ici, ce que le jeu en fait.
import * as M from "./four.mjs"; import { meubler } from "./meubles.mjs"; import { repere } from "./places.mjs"; const { ici } = repere(M.SITE), C = M.CONTACT.enfourner, F = M.FEU, N = 2, SUR = [[1.13, -1.34], [1.36, -1.26]], DANS = [[-0.16, -0.62], [0.17, -0.58]];
// la planche est pleine et le four vide : la fournée suivante se prépare quand personne ne regarde
const fournee = (o) => o.plusTard(-12.8, 0.4, 1.8, () => { o.cuits = 0; o.montrer(...o.P.paton); o.c.cacher(...o.P.miche); });
export default {
  modele: M, max: 1, nom: "Le four à pain", le: "le four à pain", de: "du four", e: "", toit_: "la voûte", apporte: ["Basile y cuit le pain du village."], fini: ["Le four est prêt. Basile y cuit le pain."],
  haut: 2.6, devant: { x: -12.8, z: 0.2, zoom: 0.36 }, abords: (f) => meubler(f, [...SUR.map(([x, z]) => ["paton", "paton", ici(x, z), { y: 1.345, niveaux: [1] }]), ...DANS.map(([x, z]) => ["miche", "miche", ici(x, z), { h: 0.80, niveaux: [1], cache: 1 }])]),
  reserve: { L: 1.5, pierres: { x: -12.6, z: -2.3, n: 4 }, murs: [[-13.5, 0.55, 0.1], [-11.9, 0.35, 0.1]], etabli: { x: -15.9, z: -0.7, n: 3 }, toit: { bois: [-12.8, 1.6, 1.4] } },
  chantier: { d: 10, base: 0.05, vue: { x: -12.8, z: 1.4, zoom: 0.44 }, tour: 1.7, haut: [2.4], mur: 0.80, pas: 1.6, fete: [-9.6, -2.4, 4.6] },
  trou: { 1: { ou: [-12.12, 1.95, 1.35], r: 0.45 }, L: 1.2, chevre: { x: -13.0, z: -1.3, quoi: "paille", n: 3 }, sol: [[-11.0, -0.4, 3.24], [-10.2, -1.2, 2.84], [-11.3, -1.4, 3.39]], attend: [-11.8, -4.0], recul: [-11.6, -2.9], vue: { x: -12.4, z: 1.4, zoom: 0.30 }, haut: 0.3 },
  fumees: M.FUMEE, lampes: { 1: [[F.x, F.y, F.z, 1.6]] },
  gestes: {
    // le pâton passe de la planche à la pelle, puis reste dans le four
    enfourner: { qui: ["basile"], f(o) {
      const k0 = o.cuits || 0; if (k0 >= N) { fournee(o); return null; } const un = (k) => [{ s: C.prise, tour: k - k0, d: 0.3, mesure: (p) => o.ecart(p, "pelle_pain", "paton"), fait: (p) => { o.c.cacher(o.P.paton[k]); o.tenir(p, "pelle_pain_pleine"); o.son("ramasse", p, { g: 0.4, vitesse: 1.5 }); } }, { s: C.depot, tour: k - k0, d: 0.3, mesure: (p) => Math.max(0, o.ecartMur(p, "pelle_pain_pleine") - 0.05), fait: (p) => { o.tenir(p, "pelle_pain"); o.montrer(o.P.miche[k]); o.cuits = k + 1; o.souffler(F.x, F.y, F.z, { n: 3, r: 0.16, t: 0.3, v: 0.5, d: 1.0, ton: [0.8, 0.7, 0.6] }); } }];
      return o.geste("enfourner", { tours: N - k0, contacts: Array.from({ length: N - k0 }, (_, i) => un(k0 + i)).flat(), tient: "pelle_pain" });
    } },
  },
};
