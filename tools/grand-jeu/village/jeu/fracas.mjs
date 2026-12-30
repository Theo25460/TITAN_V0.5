// Ce que l'on voit quand ça cogne : des éclats qui volent et restent par terre, de la fumée, un bâtiment qui tremble, l'image aussi. Un seul dessin pour tous les éclats, un seul pour toute la fumée.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Poussiere } from "./poussiere.mjs";
import { Moule, Choses, VIEUX, PAILLE } from "./choses.mjs";
const G = 13, POUSSIERE = { bois: [0.56, 0.38, 0.22], pierre: [0.70, 0.53, 0.36], paille: [0.70, 0.52, 0.26], toile: [0.66, 0.52, 0.38] }, hz = (a) => (Math.random() - 0.5) * a, ton = (t, k) => t.map((c) => c * k);
// des morceaux de la même matière que les bâtiments : planches brisées et bardeaux, pierres de mur, brins de chaume, bouts de toile
const SORTES = {
  bois: [40, (f, i) => { const g = f.g, l = g(0.34, 0.95), t = ton(VIEUX, g(0.62, 1.05)); i % 3 ? f.barre([-l / 2, 0, 0], [l / 2, g(-0.02, 0.02), g(-0.05, 0.05)], g(0.08, 0.19), g(0.035, 0.07), t, { bout: ton([0.62, 0.47, 0.29], g(0.6, 1)) }) : f.barre([-0.2, 0, 0], [0.2, 0, 0], g(0.17, 0.26), 0.028, ton([0.80, 0.74, 0.68], g(0.55, 0.95)), { bout: [0.40, 0.32, 0.24] }); }],
  pierre: [28, (f) => { const g = f.g, r = g(0.10, 0.21); f.pierre([0, 0, 0], [r * g(1, 1.5), r * g(0.7, 0.95), r], ton([1.02, 0.95, 0.83], g(0.68, 1.0)), { fin: 0, carre: 0.6 }); }],
  paille: [16, (f) => { const g = f.g, l = g(0.4, 0.8); for (let k = 0; k < 3; k++) f.barre([-l / 2, k * 0.03, g(-0.06, 0.06)], [l / 2, k * 0.03 + g(-0.03, 0.03), g(-0.10, 0.10)], g(0.05, 0.09), 0.03, ton(PAILLE, g(0.7, 1.1)), { mat: "chaume", bout: ton(PAILLE, 0.5) }); }],
  toile: [8, (f, i) => { f.drap(f.g(0.35, 0.6), f.g(0.3, 0.5), [[1.35, 1.28, 1.12], [0.42, 0.62, 0.86], [1.30, 1.02, 0.42]][i % 3], { nx: 2, ny: 2, plis: 0.08 }); }],
};
export class Fracas {
  constructor(jeu) {
    this.jeu = jeu; this.fumee = new Poussiere(jeu.m); this.S = {}; this.eclairs = []; this.file = []; const f = new Moule(11); this.lots = Object.fromEntries(Object.entries(SORTES).map(([n, [k, fait]]) => [n, { L: Array.from({ length: k }, (_, i) => { const q = f.piece(); fait(f, i); return q; }), i: 0 }])); this.E = new Map();
    // un seul dessin, sans ombre : ils sont petits, et ils bougent vite
    this.c = new Choses(jeu.m, jeu.l.im, f); jeu.m.mobiles.splice(jeu.m.mobiles.indexOf(this.c.o), 1); this.o = this.c.o; this.o.visible = false; this.q = new T.Quaternion(); this.v = new T.Vector3(); this.w = new T.Vector3(); this.M = new T.Matrix4();
  }
  // n morceaux partent d'un point ; force : jusqu'où ils volent. sorte : une matière, ou ce dont le bâtiment est fait : { bois: 0.6, pierre: 0.4 }
  // [dx, dz] de longueur 1 : une griffe vient de frapper un mur, et c'est le côté d'où elle vient. Alors de petits éclats seulement, une bouffée de poussière, une lueur, et le mur qui bouge là où il est touché. Plus court, ou rien : quelque chose cède ou se détache
  eclater(x, y, z, sorte, n, force = 1, dx = 0, dz = 0) {
    const coup = Math.hypot(dx, dz) > 0.95, cote = Math.abs(dx) > 0.35 ? -Math.sign(dx) : (this.cote = -(this.cote || 1)), r = Math.random; if (coup) { n = Math.min(10, n + 4); this.heurter(x, y, z, sorte, force, dx, dz); }
    for (let k = 0; k < n; k++) {
      let m = sorte; if (typeof sorte === "object") { let r = Math.random(); m = "bois"; for (const [q, p] of Object.entries(sorte)) if ((r -= p) <= 0) { m = q; break; } } const l = this.lots[m], i = l.L[l.i++ % l.L.length], lourd = m === "pierre" ? 0.8 : m === "bois" ? 1 : 0.9, axe = new T.Vector3(hz(2), hz(2), hz(2)).normalize(), a = r() * 6;
      // sous la griffe : ils sautent du mur vers celui qui frappe, emportés de côté, plutôt vers nous quand le mur est de profil : sinon le monstre les cache. Beaucoup de miettes, deux ou trois éclats plus gros
      if (coup) { const s = 1.5 + r() * 2.3, b = cote * (0.9 + r() * 2.7), f = Math.sqrt(force); this.E.set(i, { x: x + dx * 0.22 + hz(0.26), y: y + 0.15 + hz(0.4), z: z + dz * 0.22 + hz(0.26), vx: (dx * s - dz * b) * f + hz(0.5), vy: (2.0 + r() * 2.6) * f, vz: (dz * s + dx * b) * f + hz(0.5), axe, a, w: hz(26), t: 1, sol: 0, k: (k < 3 ? 0.56 + r() * 0.20 : 0.26 + r() * 0.22) * (m === "pierre" ? 1 : 0.9), reste: 3.5 + r() * 2 }); continue; }
      this.E.set(i, { x: x + hz(0.7), y: y + hz(0.6), z: z + hz(0.7), vx: (dx * 2.2 + hz(5)) * force * lourd, vy: (1.8 + r() * 3.4) * Math.sqrt(force) * lourd, vz: (dz * 2.2 + hz(5)) * force * lourd, axe, a, w: hz(22) * lourd, t: 1, sol: 0, k: 0.32 + r() * r() * (m === "pierre" ? 0.45 : 0.68) });
    }
  }
  // l'endroit touché : une lueur brève et chaude, la poussière de cette matière, et le mur qui vibre à cet endroit, plus que le reste
  heurter(x, y, z, sorte, force, dx, dz) {
    this.eclair(x + dx * 0.1, y, z + dz * 0.1, 0.20 + 0.12 * force, 0.09); this.choc = { x, y, z, dx, dz, f: 0.09 * Math.min(1.6, 0.6 + force * 0.6), r: 1.5 + 0.8 * force, t: 0 };
    const m = typeof sorte === "string" ? sorte : "bois"; this.jeu.pou.souffler(x + dx * 0.45, y + 0.1, z + dz * 0.45, { n: 7, r: 0.35, t: 0.8 + 0.45 * force, v: 0.9, d: 0.7, ton: POUSSIERE[m] });
  }
  poudrer(x, y, z, sorte, { n = 6, r = 0.6, t = 1.2, v = 1.4, d = 0.9 } = {}) { this.jeu.pou.souffler(x, y, z, { n, r, t, v, d, ton: POUSSIERE[sorte] }); }
  // un bâtiment tremble sous le coup, puis se calme
  secouer(n, force, dx = 0, dz = 0) { const o = this.jeu.l.sites[n].la, s = this.S[n]; if (s && s.o === o) return Object.assign(s, { f: Math.min(1.6, s.f * 0.5 + force), t: 0, dx, dz }); this.S[n] = { o, f: force, t: 0, dx, dz, p: o.position.clone(), r: o.rotation.clone() }; }
  // un éclair bref : chaud pour la tour, froid pour une évaporation
  eclair(x, y, z, force, d = 0.16) { this.eclairs.push({ x, y, z, f: force, t: 0, d }); }
  // les morceaux restent par terre jusqu'à ce que le village soit rangé
  ranger() { for (const e of this.E.values()) e.va = 1; }
  // f se fait dans s secondes : la poussière d'un morceau part quand il se détache
  apres(s, f) { s > 0 ? this.file.push({ s, f }) : f(); }
  avance(dt, halos) {
    if (this.file.length) { const F = this.file; this.file = []; for (const e of F) (e.s -= dt) > 0 ? this.file.push(e) : e.f(); }
    for (const [n, s] of Object.entries(this.S)) { s.t += dt; s.f *= Math.exp(-dt * 7); const k = s.f * Math.sin(s.t * 46), j = s.f * Math.sin(s.t * 39 + 1); if (s.f < 0.02) { s.o.position.copy(s.p); s.o.rotation.copy(s.r); delete this.S[n]; } else { s.o.position.set(s.p.x + (s.dx * k) * 0.06 + j * 0.02, s.p.y + Math.abs(j) * 0.02, s.p.z + (s.dz * k) * 0.06); } s.o.updateMatrix(); s.o.updateMatrixWorld(true); }
    if (this.choc) { const c = this.choc, k = -c.f * Math.exp(-(c.t += dt) * 8) * Math.cos(c.t * 55); L.U.uChoc.value.set(c.x, c.y, c.z, c.r); L.U.uChocD.value.set(c.dx * k, Math.abs(k) * 0.25, c.dz * k); if (c.t > 0.6) { this.choc = null; L.U.uChocD.value.set(0, 0, 0); } }
    this.eclairs = this.eclairs.filter((e) => (e.t += dt) < e.d); if (halos) for (const e of this.eclairs) halos.push([e.x, e.y, e.z, e.f * (1 - e.t / e.d)]);
    const sol = this.jeu.ch; for (const [i, e] of this.E) {
      if (e.sol >= 3 && e.reste && (e.reste -= dt) <= 0) e.va = 1; if (e.va) e.t -= dt / 0.6; if (e.t <= 0) { this.E.delete(i); this.c.cacher(i); continue; } if (e.sol >= 3 && !e.va) continue;
      if (e.sol < 3) { e.vy -= G * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.a += e.w * dt; const h = sol.sol(e.x, e.z) + 0.05 * e.k; if (e.y < h) { e.y = h; e.vy = Math.abs(e.vy) * 0.32; e.vx *= 0.5; e.vz *= 0.5; e.w *= 0.4; if (++e.sol === 1 && Math.abs(e.vy) < 0.5) e.sol = 3; if (e.sol >= 3) { e.w = 0; e.axe.set(0, 1, 0); } } }
      const t = Math.min(1, e.t) * e.k; this.c.mettre(i, this.M.compose(this.v.set(e.x, e.y, e.z), this.q.setFromAxisAngle(e.axe, e.a), this.w.set(t, t, t)));
    }
    this.o.visible = this.E.size > 0;
  }
}
