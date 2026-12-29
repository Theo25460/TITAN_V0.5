// Réparer : ce que le héron a fait tomber du toit est par terre. On le ramasse, on le met sous le crochet, on le hisse, et le trou se referme à mesure. Rien n'apparaît sous les yeux du joueur.
import { Vector3 as V3, Quaternion, Matrix4 } from "../../chapitre-1/lib/three.mjs"; import { Chantier } from "./chantier.mjs"; import { Reserve, CHARGE } from "./reserve.mjs"; import { cadre, gau, haut } from "./prises.mjs";
const P = Math.PI, G = 9.8, PAILLE = [0.60, 0.50, 0.32];
// de : le bord du toit d'où ça glisse, quand il y a un plancher dessous ; où chaque morceau se couche (x, z, tourné) : devant, à l'écart du héron et des gens ; où l'on vient voir le résultat
const PLANS = {
  auberge: { L: 1.8, chevre: { x: -4.75, z: 8.5, quoi: "paille", n: 3 }, sol: [[-4.35, 6.25, 0.12], [-5.35, 4.95, -0.35], [-3.75, 5.45, 0.42]], attend: [-3.45, 6.75], vue: { x: -6.0, z: 8.4, zoom: 0.42 }, haut: 0.55 },
  tour: { L: 1.7, chevre: { x: 6.75, z: 20.4, quoi: "bois", n: 3 }, sol: [[8.1, 18.7, 0.10], [10.2, 18.9, -0.30], [9.0, 17.6, 0.25]], attend: [5.45, 18.6], vue: { x: 8.6, z: 23.2, zoom: 0.60 }, de: [9.5, 8.65, 21.0], haut: 0.9 },
};
export class Reparation extends Chantier {
  // trou : { ou, r, de } et ses réglages (attaque.mjs)
  constructor(jeu, n, trou, graine) {
    super(); const s = jeu.l.sites[n], plan = PLANS[n]; Object.assign(this, { jeu, n, s, trou, plan, neuf: s.e[1], etape: "rien", tombe: 0 }); const r = (this.r = new Reserve(jeu.m, jeu.l.im, jeu.ch, n, s, graine, { L: plan.L, chevre: plan.chevre })); this.tas = r.A.charge.map((i) => r.c.ou[i].clone()); r.c.cacher(...r.A.charge); r.dresser(false);
    this.cases = plan.sol.map(([x, z]) => [x - 0.42, z - 0.18, x + 0.42, z + 0.18]); this.sol = plan.sol.map(([x, z, a]) => { const y = (u) => r.sol(x + Math.cos(a) * u, z - Math.sin(a) * u) + r.rayon, l = 0.42, p = (y(l) - y(-l)) / (2 * l); return cadre(x, (y(l) + y(-l)) / 2 + 0.005, z, [Math.cos(a), p, -Math.sin(a)], haut()); });
  }
  toit() { const [x, y, z] = this.trou.ou; return cadre(x, y + 0.10, z, [1, 0, 0.12], [0, 1, 0]).scale(new V3(0.8, 0.8, 0.8)); }
  // les morceaux volent, tombent là où ils doivent, rebondissent un peu et restent
  tomber() {
    const { metiers, pou, sons } = this.jeu, { c, A } = this.r, [x, y, z] = this.plan.de || this.trou.ou, vite = this.plan.de ? 1.1 : 2.2, g = (a) => (Math.random() - 0.5) * a; this.tombe = 1; for (const q of this.cases) this.jeu.ch.bloquer(q, 1); pou.souffler(x, y, z, { n: 14, r: 0.9, t: 0.9, v: 1.6, ton: PAILLE });
    A.charge.forEach((i, k) => {
      const fin = this.sol[k], p1 = new V3().setFromMatrixPosition(fin), q1 = new Quaternion().setFromRotationMatrix(fin), p0 = new V3(x + g(0.7), y + 0.15 + k * 0.12, z + g(this.plan.de ? 0.1 : 0.7)), vy = vite + k * 0.7, d = (vy + Math.sqrt(vy * vy + 2 * G * (p0.y - p1.y))) / G, axe = new V3(g(1), g(1), g(1)).normalize(), tours = (k % 2 ? -1 : 1) * (2.6 + Math.random() * 2), q = new Quaternion(), p = new V3(), M = new Matrix4(), UN = new V3(1, 1, 1); let sol = 0;
      const e_ = { t: 0, d: d + 0.34, f: () => {
        const u = e_.t; if (u < d) { const e = u / d; p.lerpVectors(p0, p1, e); p.y = p0.y + vy * u - (G * u * u) / 2; q.setFromAxisAngle(axe, tours * (1 - e)).multiply(q1); } else { if (!sol) { sol = 1; sons.jouer(this.n === "tour" ? "planche" : "ramasse", { g: 1.1, x: p1.x, z: p1.z, vitesse: 0.75 + Math.random() * 0.2 }); pou.souffler(p1.x, p1.y, p1.z, { n: 3, r: 0.4, t: 0.7, v: 0.6 }); } const e = Math.min(1, (u - d) / 0.34); p.copy(p1); p.y += 0.10 * 4 * e * (1 - e); q.copy(q1); }
        c.mettre(i, M.compose(p, q, UN)); } }; metiers.pousse.push(e_);
    });
  }
  // le mât se dresse quand personne ne regarde cet endroit ; au pire, au moment de s'en servir
  dresser(tout) { const h = this.plan.chevre; if (!this.r.couchee || (!tout && this.jeu.metiers.vu(h.x, h.z, 2.4))) return false; this.r.dresser(true); return true; }
  // une semaine plus tard : le trou est bouché, et de quoi le refaire à neuf attend en tas
  attendreNeuf() { const { c, A } = this.r; A.charge.forEach((i, k) => { this.liberer(k); c.mettre(i, this.tas[k]); }); this.enTas = 1; this.r.dresser(true); }
  commencer(bord, fin) {
    const { h, vie, v } = this.jeu, [x, , z] = this.trou.ou; Object.assign(this, { bord, fin, t: 0, k: 0, mis: 0, etape: "batir", arrives: 0, prete: null, accroche: 0, posees: 0 }); this.dresser(true); this.total = this.r.A.charge.length; v.cadrer(this.plan.vue, 1.4);
    const L = h.tous.filter((p) => !p.absent && !vie.mainsPleines(p) && !vie.appels.has(p.nom) && !this.jeu.defense.occupe(p.nom)).sort((a, b) => Math.hypot(a.x - x, a.z - z) + (a.nom === "isaure" ? 40 : 0) - Math.hypot(b.x - x, b.z - z) - (b.nom === "isaure" ? 40 : 0)).slice(0, this.enTas ? 2 : 3); this.noms = L.map((p) => p.nom); const F = [(p) => this.f_hisse(p), ...(this.enTas ? [(p) => this.f_charges(p)] : []), () => this.f_ramasse([0, 2], 0), () => this.f_ramasse([1], 1)]; vie.appeler(this.noms, (q, i) => F[i](h.par[q])); for (const q of this.noms) vie.rapprocher(h.par[q], 7);
  }
  // un morceau par terre, sous le crochet, chacun son tour
  f_ramasse(L, qui) {
    const { r } = this, { c } = r, h = r.chevre, paille = h.quoi === "paille", R = paille ? [-0.26, 0.05, -0.13] : [-0.31, 0.02, -0.066], G_ = [-R[0], R[1], R[2]], F = [], D = [h.x, h.z - CHARGE - 0.75], [ax, az] = this.plan.attend;
    for (const [n, k] of L.entries()) {
      const i = r.A.charge[k], M = this.enTas ? this.tas[k] : this.sol[k], e = M.elements, a = Math.atan2(-e[2], e[0]), cap = P + a, x = e[12], z = e[14];
      F.push({ aller: [x - Math.sin(cap) * 0.6, z - Math.cos(cap) * 0.6], par: n ? "marche" : "course", dit: "chantier", fin: n ? null : () => this.venu() }, { faire: "pencher", tours: 1, vitesse: 1.7, cap, pied: 0.47, dit: "chantier", touches: [{ k: 0.42, tient: 0.02, nom: "reparer", prend: { c, i, R, L: G_, rentre: () => c.cacher(i) }, fait: () => this.liberer(k) }] });
      if (k) F.push({ aller: qui ? [ax, az] : [D[0] - 0.2, D[1] - 1.2], par: "porte", dit: "chantier" }, this.attendre(() => this.posees >= k, 0)); F.push({ aller: D, par: "porte", dit: "chantier" }, this.attendre(() => this.prete === null && h.charge === null && h.s === 0, 0));
      F.push({ faire: "pencher", tours: 1, vitesse: 1.7, cap: 0, pied: 0.47, dit: "chantier", touches: [{ k: 0.46, tient: 0.03, nom: "reparer", pose: { c, i, R, L: G_, ou: r.sousCrochet }, fait: (q) => { this.prete = i; this.jeu.sons.jouer(paille ? "ramasse" : "planche", { g: 0.6, x: q.x, z: q.z }); } }], fin: () => { this.posees++; } });
    }
    F.push({ aller: qui ? [ax + 0.4, az - 0.9] : [D[0] - 1.1, D[1] - 1.3], dit: "chantier" }, this.regarder(Math.atan2(this.trou.ou[0] - ax, this.trou.ou[2] - az))); return F;
  }
  avance(dt) {
    if (!["batir", "joie"].includes(this.etape)) return; this.t += dt; const { h, vie, sons, pou, v, metiers } = this.jeu, u = this.trou.uRefait.value, [x, y, z] = this.trou.ou;
    if (this.etape === "batir") { const tout = this.mis >= this.total || this.t > 60, plafond = tout ? 1 : this.mis / this.total, a = this.k; this.k = Math.min(1, Math.max(this.k, Math.min(plafond, this.k + dt / 2.6))); if (this.bord) u.set(1, 1 - this.k); else u.set(this.k, 0); if (this.k > a && (this.nu = (this.nu || 0) - dt) < 0) { this.nu = 0.3; pou.souffler(x + (Math.random() - 0.5) * 1.5, y + Math.random() * 0.4, z + (Math.random() - 0.5) * 1.5, { n: 2, r: 0.3, t: 0.55, v: 0.5, ton: PAILLE }); }
      if (this.k >= 1) { this.etape = "joie"; this.t = 0; sons.jouer("motif_laine", { g: 1.0 }); this.refait?.(); for (const n of this.noms) { const p = h.par[n]; vie.donner(p, [{ faire: "joie", cap: Math.atan2(v.x - p.x, -14), d: 3.4, dit: "joie", vitesse: 0.9 + Math.random() * 0.2 }]); } } }
    else if (this.t > 3.0) { this.etape = "fini"; vie.liberer(this.noms); this.ranger(); this.fin?.(); }
  }
  // la place d'un morceau ramassé est de nouveau libre
  liberer(k) { if (this.tombe && this.cases[k]) { this.jeu.ch.bloquer(this.cases[k], -1); this.cases[k] = null; } }
  // tout s'en va quand on ne regarde plus
  ranger() { const { x, z } = this.plan.chevre; this.jeu.metiers.perdus.push({ x, z, r: 2.6, f: () => { this.r.c.cacher(...this.r.A.charge); this.r.dresser(false); this.enTas = 0; } }); }
  fermer() { this.r.c.fermer(); }
}
