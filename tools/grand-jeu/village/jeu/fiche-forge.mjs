// La forge. Le modèle, les places et les mesures viennent de la finition visuelle (forge.mjs) ; ici, ce que le jeu en fait.
import * as M from "./forge.mjs"; import { Etal } from "./etal.mjs"; const { FEU } = M, ROUGE = [1.5, 0.55, 0.12], VAPEUR = [0.62, 0.70, 0.74];
export default {
  modele: M, nom: "La forge", le: "la forge", de: "de la forge", e: "e", apporte: ["Thaïs y vend des pièges : lanternes et clochettes.", "Thaïs y vend aussi des braises, et tous les pièges sont plus forts.", "Tous les pièges sont encore plus forts."], fini: ["La forge est rallumée.", "La forge a une vraie cheminée.", "Le grand fourneau est allumé."],
  haut: 3.6, devant: { x: 12.2, z: -9.6, zoom: 0.5 }, degage: { arbres: [[12.4, -13.6, 1.5], [6.6, -13.2, 1.5]] },
  reserve: { L: 1.7, etabli: { x: 12.0, z: -10.4, n: 3 }, chevre: { x: 14.6, z: -9.6, quoi: "bois", n: 3 }, toit: { bois: [12.6, 3.4, -4.6] } },
  chantier: { d: 11, base: 0.1, vue: { x: 12.0, z: -7.2, zoom: 0.62 }, tour: 3.2, haut: [3.6, 6.5, 6.5], fete: [9.0, -10.6, 4.6] },
  trou: { L: 1.7, monte: [11.6, -8.6], sol: [[13.0, -8.8, 0.10], [11.7, -8.7, -0.30], [12.4, -9.6, 0.25]], attend: [10.6, -10.4], vue: { x: 12.8, z: -7.4, zoom: 0.55 }, haut: 0.5 },
  lampes: { 1: [[FEU.x, FEU.y + 0.3, FEU.z - 0.5, 1]] },
  vit: Etal,                                                                                     // le râtelier aux pièges
  // l'enclume, la cuve et l'établi : on en fait le tour
  clos: () => [[11.0, -7.15, 11.45, -6.75], [9.55, -7.0, 10.0, -6.55], [13.35, -6.75, 13.7, -5.85]],
  gestes: {
    // elle ravive le feu, bat le fer rouge, le remet au feu, le bat encore, le trempe : un fer à cheval de plus au mur
    forger: { qui: ["thais"], f(o) {
      const fers = o.P.fers, k = fers.findIndex((i) => !o.c.vus[i]); if (k < 0) { o.plusTard(12, -7, 4, () => o.c.cacher(...fers)); return null; }
      const feu = () => o.geste("attiser", { tours: 1.3, contacts: [{ k: 1, d: 0.3, mesure: (p) => o.ecartMur(p, "tisonnier"), fait: () => { o.souffler(FEU.x, FEU.y + 0.1, FEU.z, { n: 6, r: 0.2, t: 0.22, v: 1.4, d: 0.7, ton: ROUGE }); o.anime(2, (e) => o.placer("soufflet_haut", { rz: M.souffler(e < 0.2 ? e * 5 : 1 - (e - 0.2) / 0.8) })); } }] });
      const battre = () => o.geste("forger", { tours: 6.35, contacts: [1, 2, 3, 4, 5, 6].map((k) => ({ k, d: 0.2, mesure: (p) => o.ecartOutils(p, "masse", "pince_fer"), fait: (p) => { const a = o.devant(p, 0.015, 0.87, 0.545); o.souffler(a.x, a.y, a.z, { n: 5, r: 0.05, t: 0.13, v: 1.9, d: 0.4, ton: ROUGE }); o.son("planche", p, { g: 0.7, vitesse: 2.1 + (k % 2) * 0.12 }); } })) });
      return [...feu(), ...battre(), ...feu(), ...battre(), ...o.geste("tremper", { tours: 1, contacts: [{ k: 0.21, d: 0.15, mesure: (p) => o.ecart(p, "pince_fer", "cuve"), fait: (p) => { const a = o.devant(p, 0.01, 0.66, 0.62); o.souffler(a.x, a.y, a.z, { n: 10, r: 0.16, t: 0.6, v: 1.3, d: 1.5, ton: VAPEUR }); o.son("eau", p, { g: 0.8, vitesse: 1.5 }); o.plusTard(12, -5, 0, () => o.montrer(fers[k])); } }] })];
    } },
    limer: { qui: ["thais"], f(o) { const L = o.P.limaille; if (L.every((i) => o.c.vus[i])) o.c.cacher(...L); return o.geste("limer", { tours: 3.3, contacts: [1, 2, 3].map((k) => ({ k, d: 0.3, mesure: (p) => o.ecart(p, "lime", "etabli"), fait: (p) => { o.montrer(L[k - 1]); o.son("ramasse", p, { g: 0.35, vitesse: 1.9 }); } })) }); } },
  },
};
