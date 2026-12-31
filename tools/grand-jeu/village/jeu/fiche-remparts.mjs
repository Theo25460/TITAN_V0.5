// Les remparts de l'entrée. Le modèle, les places et les mesures viennent de la finition visuelle (remparts.mjs) ; ici, ce que le jeu en fait. Tout le travail se fait dehors, devant la porte : derrière, le mur le cacherait.
import * as M from "./remparts.mjs"; const FER = [1.5, 0.55, 0.12], devant = { x: -8.2, z: -33.2, quoi: "bois", n: 3 };
export default {
  modele: M, site: { x: 2.35, z: -29.2 }, nom: "Les remparts", le: "les remparts", de: "des remparts", e: "s", est: "sont", toit_: "le mur", apporte: ["Ils retiennent 3 monstres.", "Ils retiennent 10 monstres.", "Ils retiennent 16 monstres."], fini: ["Les remparts ferment l’entrée du village.", "Les remparts ont leur porte de pierre.", "Les remparts sont finis, avec leurs deux tours."],
  photos: { 1: [-5.4, 1.2, 0.6, 14, 22, 42, 0.28], 2: [-8.4, 1.4, 0.8, 15, 22, 42, 0.28], 3: [-5.4, 2.2, 0.4, 16, 22, 42, 0.28] },     // une longue muraille : on montre le pan qui cède, avec la porte
  haut: 3.4, devant: { x: 1.6, z: -31.6, zoom: 0.72 }, breche: { 1: { x: -4.2, z: -31.2, zoom: 0.68 }, 2: { x: -8.4, z: -29.6, zoom: 0.72 }, 3: { x: -4.4, z: -31.6, zoom: 0.72 } }, degage: { arbres: [[-8.4, -31.5, 1], [-2.1, -35.1, 1.5], [10.6, -35.8, 1], [7.6, -40.4, 1], [-5.6, -37.2, 1], [11.6, -32.5, 1.5]] },
  reserve: { L: 1.7, etabli: { x: 5.6, z: -33.4, n: 3 }, chevre: { x: 9.0, z: -32.6, quoi: "bois", n: 3 }, toit: { bois: [6.4, 2.8, -29.2] } },
  chantier: { d: 13, base: 0, vue: { x: 1.4, z: -30.6, zoom: 0.86 }, tour: 6.0, haut: [3.4, 4.6, 6.6], fete: [-3.6, -32.6, 4.8] },
  voileBas: -3, voile: { 3: [-10, -26.8, 13, -12.4, 0.68] },                                                       // on regarde l'écurie ou le potager de près : les tours s'effacent
  trou: {
    L: 1.7, haut: 0.5, 1: { monte: [-4.6, -25.4], sol: [[-4.4, -30.7, 0.10], [-5.7, -30.5, -0.30], [-5.0, -31.4, 0.25]], attend: [-2.6, -33.8], chevre: devant, vue: { x: -5.2, z: -30.6, zoom: 0.62 } },
    2: { monte: [-10.6, -22.4], sol: [[-10.2, -28.0, 0.10], [-11.6, -27.7, -0.30], [-11.0, -28.7, 0.25]], attend: [-8.6, -30.6], chevre: { x: -13.4, z: -30.0, quoi: "bois", n: 3 }, vue: { x: -8.8, z: -28.8, zoom: 0.74 } },
    3: { monte: [-5.6, -25.0], sol: [[-4.9, -30.8, 0.10], [-6.3, -30.4, -0.30], [-5.6, -31.5, 0.25]], attend: [-2.6, -33.8], chevre: devant, vue: { x: -5.6, z: -30.6, zoom: 0.66 } },
  },
  lampes: { 1: [{ x: 1.0, z: -30.6, h: 1.8, f: 2 }], 3: M.FEU[3].map((q) => ({ x: q.x, z: q.z, h: q.h + 0.25, f: 0.8 })) },
  gestes: {
    // il guette la route ; il porte la longue-vue à son œil
    longueVue: { qui: ["ruben"], lieu: "longue_vue", f(o) { return o.geste("longue_vue", { tours: 2 }); } },
    // six copeaux, et le pieu fini rejoint le tas
    entailler: { qui: ["ruben"], f(o) {
      const L = o.P.copeaux, k = L.findIndex((i) => !o.c.vus[i]); if (k < 0) { o.plusTard(6.5, -31.6, 3, () => o.c.cacher(...L)); return null; }
      return o.geste("entailler", { tours: 3, contacts: [0.66, 1.86, 4.26, 5.46, 7.86, 9.06].map((s, i) => ({ s, d: 0.2, sansSuite: i % 2, mesure: (p) => o.ecart(p, "couteau", "pieu"), fait: (p) => { if (i % 2 === 0) { const j = L.findIndex((q) => !o.c.vus[q]); if (j >= 0) o.montrer(L[j]); } o.son("ramasse", p, { g: 0.35, vitesse: 1.7 }); } })) });
    } },
    // les mains au-dessus des braises, sans toucher
    chauffer: { qui: ["ruben"], f(o) { return o.geste("chauffer", { tours: 2, contacts: [{ k: 1, d: 0.4, mesure: (p) => Math.max(0, o.ecartMain(p, "R", "brasero") - 0.35), fait: (p) => { const a = o.devant(p, 0, 0.74, 0.52); o.souffler(a.x, a.y, a.z, { n: 4, r: 0.1, t: 0.12, v: 0.9, d: 0.8, ton: FER }); } }] }); } },
  },
};
