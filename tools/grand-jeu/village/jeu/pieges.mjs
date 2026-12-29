// Les lanternes du village et les trois pièges posés sur le chemin du lac : une corde à clochettes, une guirlande de lanternes, un cercle de braises. Ils attendent là toute la semaine ; pendant une vague, un appui les réveille. Ils retiennent les ombres, la tour fait le reste.
import * as T from "../../chapitre-1/lib/three.mjs"; import { BOIS, VIEUX, PALE, LIEN, mat4 } from "./choses.mjs"; import { doux } from "./prises.mjs";
const P = Math.PI, FER = [0.30, 0.30, 0.33], NOIR = [0.36, 0.30, 0.25], VERRE = [1.35, 1.15, 0.72], LAITON = [1.05, 0.78, 0.36], CHARBON = [0.13, 0.115, 0.11], CORDE = [0.62, 0.52, 0.36];
// x, z, de quel côté penche le bras ; H : la hauteur de la flamme, à portée de main
export const LANTERNES = [[1.75, 12.6, P], [-1.9, 20.4, 0], [-5.4, 5.6, 0], [5.2, 8.6, 0]], H = 1.86, BRAS = 0.34;
// où est chaque piège, et où se tiennent les ombres qu'il arrête (autour de son milieu)
export const PIEGES = { clochettes: { x: -2.6, z: 22.8, l: 2.15, ou: [[0.1, 0.9], [-1.6, 1.1], [1.7, 1.0], [-0.8, 2.7], [1.0, 2.6]] }, lanternes: { x: -2.7, z: 17.0, l: 2.5, h: 2.42, ou: [[-0.6, 0.9], [1.1, 1.0], [-2.3, 1.2], [0.2, 2.6], [-1.6, 2.8]] }, braises: { x: -0.1, z: 13.6, ou: [[-1.3, 0.7], [1.2, 0.9], [-0.1, 2.0], [-1.7, -1.0], [1.7, -0.8]] } };
const PEND = [-0.80, -0.48, -0.16, 0.16, 0.48, 0.80], creux = (u, l, c) => -c * (1 - u * u);
export function piecesPieges(f, n) {
  const A = {}, boite = (c, k = 1) => { const [x, y, z] = c; f.tour([[0.070 * k, 0.135], [0.036 * k, 0.185], [0.01, 0.19]], NOIR, { n: 8, c, lisse: false }).tour([[0.046 * k, -0.095], [0.046 * k, 0.130]], VERRE, { n: 8, c }).tour([[0.01, -0.125], [0.068 * k, -0.123], [0.064 * k, -0.095], [0.01, -0.095]], NOIR, { n: 8, c, lisse: false }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) f.barre([x + a * 0.037 * k, y - 0.10, z + b * 0.037 * k], [x + a * 0.037 * k, y + 0.14, z + b * 0.037 * k], 0.010, 0.010, NOIR, { mat: "uni", bout: NOIR }); };
  // une lanterne sur son poteau : le milieu de la lampe est à (0, H, 0)
  A.lampadaire = n(4, () => { f.rondin([-BRAS, -0.25, 0], [-BRAS, H + 0.42, 0], 0.052, [1, 1, 1], { n: 7, r2: 0.042 }).barre([-BRAS - 0.05, H + 0.33, 0], [0.07, H + 0.35, 0], 0.045, 0.045, BOIS).barre([-BRAS + 0.01, H + 0.10, 0], [-0.10, H + 0.33, 0], 0.03, 0.03, VIEUX).barre([0, H + 0.18, 0], [0, H + 0.34, 0], 0.012, 0.012, FER, { mat: "uni", bout: FER }); boite([0, H, 0]); });
  // la corde à clochettes : deux piquets, et une corde qui se tend
  A.piquet = n(2, () => f.rondin([0, -0.2, 0], [0, 0.98, 0], 0.05, [1, 1, 1], { n: 7, r2: 0.04 }).tour([[0.055, -0.02], [0.062, 0], [0.055, 0.02]], CORDE, { n: 7, c: [0, 0.86, 0] })); const lc = PIEGES.clochettes.l;
  [A.clochettes] = n(1, () => { const K = 10; for (let i = 0; i < K; i++) { const a = -1 + (2 * i) / K, b = -1 + (2 * (i + 1)) / K; f.barre([a * lc, creux(a, lc, 0.16), 0], [b * lc, creux(b, lc, 0.16), 0], 0.018, 0.018, CORDE, { mat: "uni", bout: CORDE }); } for (const u of PEND) { const c = [u * lc, creux(u, lc, 0.16) - 0.05, 0]; f.tour([[0.078, -0.135], [0.070, -0.11], [0.050, -0.03], [0.030, 0.0], [0.01, 0.008]], LAITON, { n: 9, c }).tour([[0.012, 0], [0.02, 0.02], [0.012, 0.045]], LAITON, { n: 6, c }).boule([c[0], c[1] - 0.142, 0], [0.018, 0.022, 0.018], FER, { n: 6, m: 4 }); } });
  // la guirlande : deux poteaux, six petites lanternes au-dessus du chemin
  const g = PIEGES.lanternes; A.poteau = n(2, (i) => { const s = i ? -1 : 1; f.rondin([0, -0.3, 0], [0, g.h + 0.12, 0], 0.062, [1, 1, 1], { n: 8, r2: 0.05 }).barre([s * -0.36, 0, 0], [0, 0.72, 0], 0.05, 0.05, VIEUX).tour([[0.062, -0.025], [0.072, 0], [0.062, 0.025]], CORDE, { n: 8, c: [0, g.h, 0] }); });
  [A.guirlande] = n(1, () => { const K = 10; for (let i = 0; i < K; i++) { const a = -1 + (2 * i) / K, b = -1 + (2 * (i + 1)) / K; f.barre([a * g.l, creux(a, g.l, 0.34), 0], [b * g.l, creux(b, g.l, 0.34), 0], 0.020, 0.020, CORDE, { mat: "uni", bout: CORDE }); } for (const u of PEND) { const y = creux(u, g.l, 0.34); f.barre([u * g.l, y - 0.12, 0], [u * g.l, y, 0], 0.010, 0.010, FER, { mat: "uni", bout: FER }); boite([u * g.l, y - 0.30, 0], 1.12); } });
  // le cercle de pierres et ses braises
  [A.foyer] = n(1, () => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * P; f.pierre([Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62], [0.15 + (i % 3) * 0.02, 0.11 + (i % 2) * 0.02, 0.13], [1.0, 0.93, 0.80], { fin: 1, mat: i % 2 ? "roche" : "mur", ech: 1.5 }); } for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.10 + 0.035 * i; f.pierre([Math.cos(a) * r, 0.05 + 0.02 * (i % 3), Math.sin(a) * r], [0.085, 0.055, 0.075], CHARBON, { fin: 1, mat: "uni", ech: 1 }); } f.rondin([-0.30, 0.10, -0.14], [0.26, 0.15, 0.17], 0.055, [0.34, 0.31, 0.30], { n: 7 }).rondin([-0.20, 0.12, 0.26], [0.18, 0.20, -0.24], 0.048, [0.34, 0.31, 0.30], { n: 7 }); });
  return A;
}
export class Pieges {
  constructor(metiers, ch) {
    const { c, A } = metiers, S = (x, z) => ch.sol(x, z); this.m = metiers; this.c = c; this.A = A; this.S = S; this.etat = {}; const pris = (x, z, r = 0.05) => ch.bloquer([x - r, z - r, x + r, z + r], 1);
    this.lampes = LANTERNES.map(([x, z, a], i) => { const X = x - Math.cos(a) * BRAS, Z = z + Math.sin(a) * BRAS, y = S(X, Z); c.mettre(A.lampadaire[i], mat4(x, y, z, a)); pris(X, Z); return { x, y: y + H, z, a, pied: [X, Z] }; });
    // les pièges arrivent quand la tour est debout, pendant qu'on ne regarde pas le chemin
    this.la = false;
  }
  poser() {
    if (this.la) return; this.la = true; const { c, A, S } = this, ch = this.m.ch; for (const n of ["clochettes", "lanternes"]) { const q = PIEGES[n], L = n === "clochettes" ? A.piquet : A.poteau; L.forEach((i, k) => { const x = q.x + (k ? 1 : -1) * q.l, y = S(x, q.z); c.mettre(i, mat4(x, y, q.z)); ch.bloquer([x - 0.05, q.z - 0.05, x + 0.05, q.z + 0.05], 1); }); }
    const b = PIEGES.braises; c.mettre(A.foyer, mat4(b.x, S(b.x, b.z), b.z, 0.4)); ch.bloquer([b.x - 0.6, b.z - 0.6, b.x + 0.6, b.z + 0.6], 1); this.ranger();
  }
  // tout est prêt pour une nouvelle vague : la corde est par terre, les lanternes et les braises sont éteintes
  ranger() { for (const n in PIEGES) this.etat[n] = { k: 0, but: 0, t: 0, choc: 0 }; if (this.la) this.dessiner(); }
  allumer(n) { const e = this.etat[n]; e.but = 1; e.t = 0; e.choc = 1; }
  dessiner() {
    const { c, A, S } = this, e = this.etat.clochettes, q = PIEGES.clochettes, y0 = Math.max(S(q.x - q.l, q.z), S(q.x + q.l, q.z)), k = doux(e.k), bal = Math.sin(e.t * 9) * 0.5 * e.choc; c.mettre(A.clochettes, mat4(q.x, y0 + 0.24 + 0.62 * k, q.z, 0, 0, 0).multiply(this.R ||= new T.Matrix4()).multiply(new T.Matrix4().makeRotationX((1 - k) * 1.35 + bal * k)));
    const g = PIEGES.lanternes, w = this.etat.lanternes, y1 = Math.max(S(g.x - g.l, g.z), S(g.x + g.l, g.z)); c.mettre(A.guirlande, mat4(g.x, y1 + g.h, g.z).multiply(new T.Matrix4().makeRotationX(Math.sin(w.t * 3.2) * 0.22 * w.choc)));
  }
  // les halos des lampes et des braises : [x, y, z, force], pour ombres.mjs
  halos(L, k) {
    const w = doux(this.etat.lanternes?.k || 0) * k, g = PIEGES.lanternes; if (w > 0.01) { const y1 = Math.max(this.S(g.x - g.l, g.z), this.S(g.x + g.l, g.z)); for (const u of PEND) L.push([g.x + u * g.l, y1 + g.h + creux(u, g.l, 0.34) - 0.29, g.z, 0.62 * w]); }
    const b = doux(this.etat.braises?.k || 0) * k, q = PIEGES.braises; if (b > 0.01) for (let i = 0; i < 5; i++) { const a = i * 2.4, r = 0.08 + 0.075 * i; L.push([q.x + Math.cos(a) * r, this.S(q.x, q.z) + 0.13, q.z + Math.sin(a) * r, 0.34 * b]); }
  }
  // la lumière que donnent les deux pièges qui brillent : [x, y, z, force]
  lumiere(n) { const q = PIEGES[n], k = doux(this.etat[n]?.k || 0); return n === "lanternes" ? [q.x, this.S(q.x, q.z) + 1.9, q.z, 1.5 * k] : [q.x, this.S(q.x, q.z) + 0.45, q.z, 1.5 * k]; }
  avance(dt) { if (!this.la) return; let vif = false; for (const e of Object.values(this.etat)) { if (e.k !== e.but) { e.k = Math.min(1, e.k + dt / 0.55); vif = true; } if (e.choc > 0.004) { e.t += dt; e.choc *= Math.exp(-dt * 0.9); vif = true; } } if (vif) this.dessiner(); }
}
