// Le marché. Le modèle, les places et les mesures viennent de la finition visuelle (marche.mjs) ; ici, ce que le jeu en fait.
import * as M from "./marche.mjs"; const TABLE = ["poids", "pieces", "etoffe"];
// ce qu'il y a sur le comptoir : les poids, les pièces ou une étoffe. On change quand personne ne regarde, jamais sous les yeux du joueur
const surTable = (o, quoi) => { const la = (o.table || "poids") === quoi; if (!la) suivante(o, quoi); return la; };
const suivante = (o, quoi) => o.plusTard(7.4, 12.2, 1.2, () => { o.table = quoi; for (const n of TABLE) { if (n === o.table) o.montrer(...o.P[n]); else o.c.cacher(...o.P[n]); } });
export default {
  modele: M, nom: "Le marché", le: "le marché", de: "du marché", e: "", apporte: ["Deux styles à découvrir chaque semaine.", "Quatre styles à découvrir chaque semaine.", "Huit styles à découvrir chaque semaine."], fini: ["Le marché est ouvert.", "Le marché a sa halle.", "Le marché est fini, avec sa fontaine."],
  clos: () => [[7.2, 12.2, 7.8, 12.3]],                                          // le comptoir : on en fait le tour
  haut: 3.2, devant: { x: 7.8, z: 11.0, zoom: 0.50 }, degage: { arbres: [[12.8, 11.6, 1]] },
  reserve: { L: 1.7, etabli: { x: 7.0, z: 9.4, n: 3 }, chevre: { x: 9.8, z: 8.0, quoi: "bois", n: 3 }, toit: { bois: [8.2, 2.8, 14.2] } },
  chantier: { d: 11, base: 0.1, vue: { x: 7.8, z: 12.4, zoom: 0.62 }, tour: 3.6, haut: [2.6, 3.8, 5.2], fete: [1.6, 15.2, 4.4] },
  lampes: { 1: [{ x: 7.6, z: 12.6, h: 1.9, f: 2.4 }] },                                        // une lanterne au-dessus du comptoir
  trou: { L: 1.7, monte: [4.6, 16.6], sol: [[8.3, 10.0, 0.10], [7.0, 9.8, -0.30], [7.9, 9.1, 0.25]], attend: [6.6, 7.4], vue: { x: 7.8, z: 12.2, zoom: 0.55 }, haut: 0.5 },
  gestes: {
    peser: { qui: ["cyprien"], f(o) { return surTable(o, "poids") ? o.geste("peser", { tours: 2, contacts: [0.4, 5.8].flatMap((s) => [{ s, sansSuite: 1, mesure: (p) => o.ecartMain(p, "R", "poids") }, { s: s + 1.9, sansSuite: 1, mesure: (p) => o.ecartMainOutil(p, "R", "balance") }]) }) : null; } },
    compter: { qui: ["cyprien"], f(o) { return surTable(o, "pieces") ? o.geste("compter", { tours: 2, contacts: [0.94, 2.64, 4.34, 6.04].map((s) => ({ s, sansSuite: 1, mesure: (p) => o.ecartMain(p, "R", "pieces"), fait: (p) => o.son("ramasse", p, { g: 0.3, vitesse: 2 }) })) }) : null; } },
    auner: { qui: ["cyprien"], f(o) { return surTable(o, "etoffe") ? o.geste("auner", { tours: 2, contacts: [1, 5.4].flatMap((s) => [{ s, sansSuite: 1, mesure: (p) => o.ecartMain(p, "R", "etoffe") }, { s: s + 1.2, sansSuite: 1, mesure: (p) => o.ecartMain(p, "L", "etoffe") }]) }) : null; } },
    deplier: { qui: ["cyprien"], f(o) { return o.geste("deplier", { tours: 1 }); } },
  },
};
