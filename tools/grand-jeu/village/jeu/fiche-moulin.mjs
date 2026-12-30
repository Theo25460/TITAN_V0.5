// Le moulin à vent, au bord du lac. Le modèle, les places et les mesures viennent de la finition visuelle (moulin.mjs) ; ici, ce que le jeu en fait.
import * as M from "./moulin.mjs"; import { Ailes } from "./ailes.mjs"; import { meubler } from "./meubles.mjs"; import { mat4 } from "./choses.mjs"; const { LIEUX: L } = M, TAS = [[6.05, 27.75], [6.55, 27.95]], SEUIL = [5.55, 27.95], P = Math.PI;
export default {
  modele: M, max: 1, nom: "Le moulin", le: "le moulin", de: "du moulin", e: "", apporte: ["Ses ailes tournent avec le vent du lac."], fini: ["Le moulin tourne. Le grain devient farine."],
  haut: 6.2, devant: { x: 4.8, z: 28.6, zoom: 0.58 }, vit: Ailes, abords: (f) => meubler(f, TAS.map(([x, z], i) => ["sac", "sac", { x, z, cap: i * 1.3 }, { niveaux: [1] }])), clos: (n) => (n ? [[5.95, 27.75, 6.6, 27.95]] : []),
  reserve: { L: 1.7, etabli: { x: 1.4, z: 27.6, n: 3 }, chevre: { x: 8.7, z: 29.7, quoi: "bois", n: 3 }, toit: { bois: [4.8, 5.4, 30.0] } },
  chantier: { d: 11, base: 0.05, vue: { x: 4.8, z: 30.6, zoom: 0.68 }, tour: 2.4, haut: [6.5], mur: 0.95, fete: [4.6, 24.9, 4.4] },
  trou: { L: 1.7, sol: [[7.4, 27.0, 0.10], [8.6, 26.6, -0.30], [7.8, 26.0, 0.25]], attend: [6.4, 25.6], chevre: { x: 9.2, z: 28.1, quoi: "bois", n: 3 }, vue: { x: 5.4, z: 30.4, zoom: 0.62 }, haut: 0.5 },
  photo: [0, 3.0, -0.4, 12.5, 16, 42, -0.42], lampes: { 1: [{ x: 4.8, z: 27.7, h: 1.9, f: 3.5 }] },
  gestes: {
    // un sac de grain, du tas à la porte ; le meunier le rentre quand personne ne regarde
    sacs: { qui: ["tomaz", "gil", "joren"], place: () => ({ ...L.sacs, x: 6.3, z: 27.3 }), f(o) {
      const [i] = o.P.sac.filter((j) => o.c.vus[j] && !o.porte?.has(j)); o.porte ||= new Set(); if (i === undefined) { o.plusTard(5.8, 27.8, 1.6, () => { o.porte.clear(); for (const j of o.P.sac) o.c.mettre(j, o.place(o.par[j])); }); return null; }
      const c = o.c, R = [-0.17, 0.20, 0], G = [0.17, 0.20, 0], q = o.par[i], pas = (touches) => ({ faire: "pencher", tours: 1, vitesse: 1.2, cap: 0, pied: 0.47, dit: "sacs", touches });
      return [{ aller: [q.x, q.z - 0.6], dit: "marche" }, pas([{ k: 0.42, tient: 0.02, nom: "sac", prend: { c, i, R, L: G, rentre: () => c.mettre(i, o.place(q)) }, fait: () => o.porte.add(i) }]), { aller: [SEUIL[0], SEUIL[1] - 0.7], par: "porte", dit: "sacs" }, pas([{ k: 0.46, tient: 0.03, nom: "sac", pose: { c, i, R, L: G, ou: () => mat4(SEUIL[0], o.sol(...SEUIL), SEUIL[1], 0.4) }, fait: (p) => { o.son("ramasse", p, { g: 0.6, vitesse: 0.8 }); o.souffler(SEUIL[0], o.sol(...SEUIL) + 0.1, SEUIL[1], { n: 3, r: 0.2, t: 0.3, v: 0.4, ton: [0.9, 0.85, 0.75] }); o.plusTard(SEUIL[0], SEUIL[1], 1.2, () => { c.cacher(i); }); } }])];
    } },
  },
};
