// Réparer : ce qui est tombé du toit est par terre. On le ramasse, on le met sous le crochet, on le hisse, et le trou se referme à mesure. Rien n'apparaît sous les yeux du joueur.
import { Vector3 as V3, Quaternion, Matrix4 } from "../../chapitre-1/lib/three.mjs"; import { Chantier } from "./chantier.mjs"; import { Reserve, CHARGE } from "./reserve.mjs"; import { cadre, gau, haut } from "./prises.mjs";
const P = Math.PI, G = 9.8, PAILLE = [0.60, 0.50, 0.32];
export class Reparation extends Chantier {
  // trou : ce que dit sa fiche (trouDe, dans batiments.mjs), avec ses réglages (toits.mjs)
  constructor(jeu, n, trou, graine) {
    super(); const s = jeu.l.sites[n], plan = trou; Object.assign(this, { jeu, n, s, trou, plan, neuf: s.la, etape: "rien", pris: [] }); const r = (this.r = new Reserve(jeu.m, jeu.l.im, jeu.ch, n, s, graine, { L: plan.L, chevre: plan.chevre })); this.tas = r.A.charge.map((i) => r.c.ou[i].clone()); r.c.cacher(...r.A.charge); r.dresser(false); r.c.o.userData.vu = () => jeu.m.camera.position.y < 17; /* de haut, trois planches par terre, ou un mât qui a fini de servir, ne se voient pas non plus */ r.c.tait = () => jeu.m.camera.position.y > 16 && (this.etape === "fini" || (this.etape !== "batir" && this.etape !== "joie" && !this.enTas && r.c.o.geometry.drawRange.count < 360));                       // de haut, l'ombre de trois planches couchées ne se voit pas, et il peut y avoir onze tas
    this.cases = plan.sol.map(([x, z]) => [x - 0.42, z - 0.18, x + 0.42, z + 0.18]); this.sol = plan.sol.map(([x, z, a]) => { const y = (u) => r.sol(x + Math.cos(a) * u, z - Math.sin(a) * u) + r.rayon, l = 0.42, p = (y(l) - y(-l)) / (2 * l); return cadre(x, (y(l) + y(-l)) / 2 + 0.005, z, [Math.cos(a), p, -Math.sin(a)], haut()); });
  }
  toit() { const [x, y, z] = this.trou.ou; return cadre(x, y + 0.10, z, [1, 0, 0.12], [0, 1, 0]).scale(new V3(0.8, 0.8, 0.8)); }
  // les morceaux volent, tombent là où ils doivent, rebondissent un peu et restent
  tomber(vite) {
    const { metiers, pou, sons } = this.jeu, { c, A } = this.r, [x, y, z] = this.plan.de || this.trou.ou, elan = this.plan.de ? 1.1 : 2.2, g = (a) => (Math.random() - 0.5) * a; this.oublier(); this.enTas = 0; this.cases.forEach((q, k) => { if (!this.pris[k]) this.jeu.ch.bloquer(q, 1); this.pris[k] = true; }); if (vite) return A.charge.forEach((i, k) => c.mettre(i, this.sol[k])); pou.souffler(x, y, z, { n: 14, r: 0.9, t: 0.9, v: 1.6, ton: PAILLE });
    A.charge.forEach((i, k) => {
      const fin = this.sol[k], p1 = new V3().setFromMatrixPosition(fin), q1 = new Quaternion().setFromRotationMatrix(fin), p0 = new V3(x + g(0.7), y + 0.15 + k * 0.12, z + g(this.plan.de ? 0.1 : 0.7)), vy = elan + k * 0.7, d = (vy + Math.sqrt(vy * vy + 2 * G * (p0.y - p1.y))) / G, axe = new V3(g(1), g(1), g(1)).normalize(), tours = (k % 2 ? -1 : 1) * (2.6 + Math.random() * 2), q = new Quaternion(), p = new V3(), M = new Matrix4(), UN = new V3(1, 1, 1); let sol = 0;
      const e_ = { t: 0, d: d + 0.34, f: () => {
        const u = e_.t; if (u < d) { const e = u / d; p.lerpVectors(p0, p1, e); p.y = p0.y + vy * u - (G * u * u) / 2; q.setFromAxisAngle(axe, tours * (1 - e)).multiply(q1); } else { if (!sol) { sol = 1; sons.jouer(this.plan.bois ? "planche" : "ramasse", { g: 1.1, x: p1.x, z: p1.z, vitesse: 0.75 + Math.random() * 0.2 }); pou.souffler(p1.x, p1.y, p1.z, { n: 3, r: 0.4, t: 0.7, v: 0.6 }); } const e = Math.min(1, (u - d) / 0.34); p.copy(p1); p.y += 0.10 * 4 * e * (1 - e); q.copy(q1); }
        c.mettre(i, M.compose(p, q, UN)); } }; metiers.pousse.push(e_);
    });
  }
  // le mât se dresse quand personne ne regarde cet endroit ; au pire, au moment de s'en servir
  dresser(tout) { const h = this.plan.chevre; if (!this.r.couchee || (!tout && this.jeu.metiers.vu(h.x, h.z, 2.4))) return false; this.r.dresser(true); return true; }
  // une semaine plus tard : le trou est bouché, et de quoi le refaire à neuf attend en tas
  attendreNeuf() { const { c, A } = this.r; A.charge.forEach((i, k) => { this.liberer(k); c.mettre(i, this.tas[k]); }); this.enTas = 1; this.r.dresser(true); }
  // large : plusieurs toits à la fois. Deux personnes suffisent alors par toit, pour que tous avancent ensemble
  commencer(bord, fin, large) {
    const { h, vie, v } = this.jeu, [x, , z] = this.trou.ou; Object.assign(this, { bord, fin, large, vite: 0, t: 0, k: 0, mis: 0, etape: "batir", arrives: 0, prete: null, accroche: 0, posees: 0 }); this.dresser(true); this.total = this.r.A.charge.length; if (!large) v.cadrer(this.plan.vue, 1.4);
    const L = h.tous.filter((p) => !p.absent && !vie.mainsPleines(p) && !vie.appels.has(p.nom) && p.nom !== "nine").sort((a, b) => Math.hypot(a.x - x, a.z - z) + (a.nom === "isaure" ? 40 : 0) - Math.hypot(b.x - x, b.z - z) - (b.nom === "isaure" ? 40 : 0)).slice(0, this.enTas || large ? 2 : 3); this.noms = L.map((p) => p.nom); const F = [(p) => this.f_hisse(p), ...(this.enTas ? [(p) => this.f_charges(p)] : large ? [() => this.f_ramasse([0, 1, 2], 0)] : []), () => this.f_ramasse([0, 2], 0), () => this.f_ramasse([1], 1)]; vie.appeler(this.noms, (q, i) => F[i](h.par[q])); for (const q of this.noms) vie.rapprocher(h.par[q], 7);
  }
  // un morceau par terre, sous le crochet, chacun son tour
  f_ramasse(L, qui) {
    // celui qui attend avec un morceau laisse d'abord ressortir celui qui vient de poser le sien ; couloir : jusqu'où, quand on n'accède au crochet que par un passage étroit
    const { h: gens, vie } = this.jeu, sorti = () => this.noms.slice(1).every((n) => { const o = gens.par[n]; return vie.mainsPleines(o) || Math.hypot(o.x - D[0], o.z - D[1]) > (this.plan.couloir || 0.9); });
    const { r } = this, { c } = r, h = r.chevre, ch = this.jeu.ch, paille = h.quoi === "paille", R = paille ? [-0.26, 0.05, -0.13] : [-0.31, 0.02, -0.066], G_ = [-R[0], R[1], R[2]], F = [], D = [h.x, h.z - CHARGE - 0.75], [ax, az] = this.plan.attend;
    // où il attend : à deux pas du crochet, sur une place libre d'où l'on y va sans détour
    const recul = this.plan.recul || [[-1.5, -0.4], [1.5, -0.4], [-1.5, -1.3], [1.5, -1.3], [0, -2.4]].map(([a, b]) => [D[0] + a, D[1] + b]).find(([a, b]) => { if (ch.ferme(a, b)) return false; let l = 0, q = [a, b]; for (const w of ch.aller(a, b, ...D)) { l += Math.hypot(w[0] - q[0], w[1] - q[1]); q = w; } return l < 4; }) || [D[0] - 0.2, D[1] - 1.2];
    for (const [n, k] of L.entries()) {
      const i = r.A.charge[k], M = this.enTas ? this.tas[k] : this.sol[k], e = M.elements, a = Math.atan2(-e[2], e[0]), cap = P + a, x = e[12], z = e[14];
      F.push({ aller: [x - Math.sin(cap) * 0.6, z - Math.cos(cap) * 0.6], par: n ? "marche" : "course", dit: "chantier", fin: n ? null : () => this.venu() }, { faire: "pencher", tours: 1, vitesse: 1.7, cap, pied: 0.47, dit: "chantier", touches: [{ k: 0.42, tient: 0.02, nom: "reparer", prend: { c, i, R, L: G_, rentre: () => c.cacher(i) }, fait: () => this.liberer(k) }] });
      if (k) F.push({ aller: qui ? [ax, az] : recul, par: "porte", dit: "chantier" }, this.attendre(() => this.posees >= k && sorti(), 0)); F.push({ aller: D, par: "porte", dit: "chantier" }, this.attendre(() => this.prete === null && h.charge === null && h.s === 0, 0));
      F.push({ faire: "pencher", tours: 1, vitesse: 1.7, cap: 0, pied: 0.47, dit: "chantier", touches: [{ k: 0.46, tient: 0.03, nom: "reparer", pose: { c, i, R, L: G_, ou: r.sousCrochet }, fait: (q) => { this.prete = i; this.jeu.sons.jouer(paille ? "ramasse" : "planche", { g: 0.6, x: q.x, z: q.z }); } }], fin: () => { this.posees++; } });
    }
    F.push({ aller: qui ? [ax + 0.4, az - 0.9] : [D[0] - 1.1, D[1] - 1.3], dit: "chantier" }, this.regarder(Math.atan2(this.trou.ou[0] - ax, this.trou.ou[2] - az))); return F;
  }
  avance(dt) {
    if (!["batir", "joie"].includes(this.etape)) return; this.t += dt; const { h, vie, sons, pou, v, metiers } = this.jeu, [x, y, z] = this.trou.vise;
    if (this.etape === "batir") { const tout = this.vite || this.mis >= this.total || this.t > 60, plafond = tout ? 1 : this.mis / this.total, a = this.k; this.k = this.vite ? 1 : Math.min(1, Math.max(this.k, Math.min(plafond, this.k + dt / 2.6))); this.jeu.vague.toits.refaire(this.n, this.k, this.bord); if (this.k > a && (this.nu = (this.nu || 0) - dt) < 0) { this.nu = 0.3; pou.souffler(x + (Math.random() - 0.5) * 1.5, y + Math.random() * 0.4, z + (Math.random() - 0.5) * 1.5, { n: 2, r: 0.3, t: 0.55, v: 0.5, ton: PAILLE }); }
      if (this.k >= 1) { this.etape = "joie"; this.t = 0; sons.jouer("motif_laine", { g: 1.0 }); this.refait?.(); for (const n of this.noms) { const p = h.par[n]; vie.donner(p, [{ faire: "joie", cap: Math.atan2(v.x - p.x, -14), d: 3.4, dit: "joie", vitesse: 0.9 + Math.random() * 0.2 }]); } } }
    else if (this.t > (this.vite ? 1.2 : this.large ? 2 : 3)) { this.etape = "fini"; vie.liberer(this.noms); this.ranger(); this.fin?.(); }
  }
  // « Passer » : le toit est refait tout de suite
  finir() { if (this.etape === "batir") this.vite = 1; }
  // la place d'un morceau ramassé est de nouveau libre
  liberer(k) { if (this.pris[k]) this.jeu.ch.bloquer(this.cases[k], -1); this.pris[k] = false; }
  // tout s'en va quand on ne regarde plus
  ranger() { const { x, z } = this.plan.chevre; this.oublier(); this.jeu.metiers.perdus.push((this.rangement = { x, z, r: 2.6, f: () => { this.rangement = null; this.r.c.cacher(...this.r.A.charge); this.cases.forEach((_, k) => this.liberer(k)); this.r.dresser(false); this.enTas = 0; } })); }
  // le toit s'abîme de nouveau avant qu'on ait rangé : ce qui vient de tomber ne doit pas disparaître
  oublier() { const L = this.jeu.metiers.perdus, i = L.indexOf(this.rangement); if (i >= 0) L.splice(i, 1); this.rangement = null; }
  fermer() { this.oublier(); this.r.dresser(false); this.cases.forEach((_, k) => this.liberer(k)); this.r.c.fermer(); }
}
