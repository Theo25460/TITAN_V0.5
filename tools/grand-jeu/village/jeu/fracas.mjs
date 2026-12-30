// Ce que l'on voit quand ça cogne : des éclats qui volent et restent par terre, de la fumée, un bâtiment qui tremble, l'image aussi. Un seul dessin pour tous les éclats, un seul pour toute la fumée.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Poussiere } from "./poussiere.mjs";
import { Moule, Choses, VIEUX, PAILLE } from "./choses.mjs";
const G = 13, POUSSIERE = { bois: [0.44, 0.36, 0.26], pierre: [0.50, 0.48, 0.45], paille: [0.58, 0.48, 0.30], toile: [0.52, 0.48, 0.42] }, hz = (a) => (Math.random() - 0.5) * a, ton = (t, k) => t.map((c) => c * k);
// des morceaux de la même matière que les bâtiments : planches brisées et bardeaux, pierres de mur, brins de chaume, bouts de toile
const SORTES = {
  bois: [40, (f, i) => { const g = f.g, l = g(0.34, 0.95), t = ton(VIEUX, g(0.62, 1.05)); i % 3 ? f.barre([-l / 2, 0, 0], [l / 2, g(-0.02, 0.02), g(-0.05, 0.05)], g(0.08, 0.19), g(0.035, 0.07), t, { bout: ton([0.62, 0.47, 0.29], g(0.6, 1)) }) : f.barre([-0.2, 0, 0], [0.2, 0, 0], g(0.17, 0.26), 0.028, ton([0.80, 0.74, 0.68], g(0.55, 0.95)), { bout: [0.40, 0.32, 0.24] }); }],
  pierre: [28, (f) => { const g = f.g, r = g(0.10, 0.21); f.pierre([0, 0, 0], [r * g(1, 1.5), r * g(0.7, 0.95), r], ton([1.05, 1.0, 0.92], g(0.6, 0.95)), { fin: 0, carre: 0.6 }); }],
  paille: [16, (f) => { const g = f.g, l = g(0.4, 0.8); for (let k = 0; k < 3; k++) f.barre([-l / 2, k * 0.03, g(-0.06, 0.06)], [l / 2, k * 0.03 + g(-0.03, 0.03), g(-0.10, 0.10)], g(0.05, 0.09), 0.03, ton(PAILLE, g(0.7, 1.1)), { mat: "chaume", bout: ton(PAILLE, 0.5) }); }],
  toile: [8, (f, i) => { f.drap(f.g(0.35, 0.6), f.g(0.3, 0.5), [[1.35, 1.28, 1.12], [0.42, 0.62, 0.86], [1.30, 1.02, 0.42]][i % 3], { nx: 2, ny: 2, plis: 0.08 }); }],
};
export class Fracas {
  constructor(jeu) {
    this.jeu = jeu; this.fumee = new Poussiere(jeu.m); this.S = {}; this.eclairs = []; const f = new Moule(11); this.lots = Object.fromEntries(Object.entries(SORTES).map(([n, [k, fait]]) => [n, { L: Array.from({ length: k }, (_, i) => { const q = f.piece(); fait(f, i); return q; }), i: 0 }])); this.E = new Map();
    // un seul dessin, sans ombre : ils sont petits, et ils bougent vite
    this.c = new Choses(jeu.m, jeu.l.im, f); jeu.m.mobiles.splice(jeu.m.mobiles.indexOf(this.c.o), 1); this.o = this.c.o; this.o.visible = false; this.q = new T.Quaternion(); this.v = new T.Vector3(); this.w = new T.Vector3(); this.M = new T.Matrix4();
  }
  // n morceaux partent d'un point, dans la direction [dx, dz] ; force : jusqu'où ils volent. sorte : une matière, ou ce dont le bâtiment est fait : { bois: 0.6, pierre: 0.4 }
  eclater(x, y, z, sorte, n, force = 1, dx = 0, dz = 0) {
    if (dx || dz) this.eclair(x, y, z, Math.min(1.5, 0.55 + 0.5 * force), 0.10 + 0.05 * force);      // l'éclat du choc, très bref : on voit où le coup a porté
    for (let k = 0; k < n; k++) { let m = sorte; if (typeof sorte === "object") { let r = Math.random(); m = "bois"; for (const [q, p] of Object.entries(sorte)) if ((r -= p) <= 0) { m = q; break; } } const l = this.lots[m], i = l.L[l.i++ % l.L.length], lourd = m === "pierre" ? 0.8 : m === "bois" ? 1 : 0.9; this.E.set(i, { x: x + hz(0.7), y: y + hz(0.6), z: z + hz(0.7), vx: (dx * 2.2 + hz(5)) * force * lourd, vy: (1.8 + Math.random() * 3.4) * Math.sqrt(force) * lourd, vz: (dz * 2.2 + hz(5)) * force * lourd, axe: new T.Vector3(hz(2), hz(2), hz(2)).normalize(), a: Math.random() * 6, w: hz(22) * lourd, t: 1, sol: 0 }); }
  }
  poudrer(x, y, z, sorte, { n = 6, r = 0.6, t = 1.2, v = 1.4, d = 0.9 } = {}) { this.jeu.pou.souffler(x, y, z, { n, r, t, v, d, ton: POUSSIERE[sorte] }); }
  // un bâtiment tremble sous le coup, puis se calme
  secouer(n, force, dx = 0, dz = 0) { const o = this.jeu.l.sites[n].la, s = this.S[n]; if (s && s.o === o) return Object.assign(s, { f: Math.min(1.6, s.f * 0.5 + force), t: 0, dx, dz }); this.S[n] = { o, f: force, t: 0, dx, dz, p: o.position.clone(), r: o.rotation.clone() }; }
  // un éclair bref : chaud pour la tour, froid pour une évaporation
  eclair(x, y, z, force, d = 0.16) { this.eclairs.push({ x, y, z, f: force, t: 0, d }); }
  // les morceaux restent par terre jusqu'à ce que le village soit rangé
  ranger() { for (const e of this.E.values()) e.va = 1; }
  avance(dt, halos) {
    for (const [n, s] of Object.entries(this.S)) { s.t += dt; s.f *= Math.exp(-dt * 7); const k = s.f * Math.sin(s.t * 46), j = s.f * Math.sin(s.t * 39 + 1); if (s.f < 0.02) { s.o.position.copy(s.p); s.o.rotation.copy(s.r); delete this.S[n]; } else { s.o.position.set(s.p.x + (s.dx * k) * 0.10 + j * 0.03, s.p.y + Math.abs(j) * 0.02, s.p.z + (s.dz * k) * 0.10); } s.o.updateMatrix(); s.o.updateMatrixWorld(true); }
    this.eclairs = this.eclairs.filter((e) => (e.t += dt) < e.d); if (halos) for (const e of this.eclairs) halos.push([e.x, e.y, e.z, e.f * (1 - e.t / e.d)]);
    const sol = this.jeu.ch; for (const [i, e] of this.E) {
      if (e.va) e.t -= dt / 0.6; if (e.t <= 0) { this.E.delete(i); this.c.cacher(i); continue; } if (e.sol >= 3 && !e.va) continue;
      if (e.sol < 3) { e.vy -= G * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.a += e.w * dt; const h = sol.sol(e.x, e.z) + 0.05; if (e.y < h) { e.y = h; e.vy = Math.abs(e.vy) * 0.32; e.vx *= 0.5; e.vz *= 0.5; e.w *= 0.4; if (++e.sol === 1 && Math.abs(e.vy) < 0.5) e.sol = 3; if (e.sol >= 3) { e.w = 0; e.axe.set(0, 1, 0); } } }
      const t = Math.min(1, e.t); this.c.mettre(i, this.M.compose(this.v.set(e.x, e.y, e.z), this.q.setFromAxisAngle(e.axe, e.a), this.w.set(t, t, t)));
    }
    this.o.visible = this.E.size > 0;
  }
}
