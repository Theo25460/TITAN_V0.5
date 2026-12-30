// La vue de haut : un point regardé, une hauteur. De près on voit les gens, de loin on relève la tête et la Cime apparaît.
import { Vector3, MathUtils as M } from "../../chapitre-1/lib/three.mjs";
const CLES = [[0, 9.5, 34, 34], [0.3, 19, 43, 36], [0.62, 31, 39, 40], [0.86, 49, 31, 46], [1, 66, 21.8, 57]];           // zoom, distance, inclinaison en degrés, ouverture. On ne s'approche jamais jusqu'au visage.
const lire = (z) => { let i = 0; while (i < CLES.length - 2 && z > CLES[i + 1][0]) i++; const a = CLES[i], b = CLES[i + 1], t = (z - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t); }, doux = (t) => t * t * t * (t * (6 * t - 15) + 10), PLUS_BAS = 0.9;                 // la personne suivie est un peu sous le milieu : sa bulle tient au-dessus d'elle
export const BORDS = { x: [-22, 22], z: [-31, 40] }, DEPART = { x: 4.0, z: 8.2, zoom: 0.68 }, LARGE = { x: 0, z: 13, zoom: 1 }, CHOIX = { x: -1.5, z: 11, zoom: 0.84 };
export class Vue {
  constructor(cam) { this.cam = cam; Object.assign(this, DEPART); this.y = 0.4; this.vx = this.vz = 0; this.trajet = null; this.suivi = null; this.r = new Vector3(); this.p = new Vector3(); }
  poser(x, z, zoom) { this.trajet = null; this.vx = this.vz = 0; this.x = x; this.z = z; this.zoom = zoom; this.appliquer(); }
  borner() { this.zoom = M.clamp(this.zoom, 0, 1); this.x = M.clamp(this.x, ...BORDS.x); this.z = M.clamp(this.z, ...BORDS.z); }
  // aller doucement voir un endroit ; un appui coupe court
  aller(b, duree = 1.1, fin = null) { this.vx = this.vz = 0; this.trajet = { a: { x: this.x, z: this.z, zoom: this.zoom }, b: { x: b.x ?? this.x, z: b.z ?? this.z, zoom: b.zoom ?? this.zoom }, t: 0, d: duree, fin }; }
  finir() { const t = this.trajet; if (!t) return false; Object.assign(this, t.b); this.trajet = null; t.fin?.(); return true; }
  prendre() { this.trajet = null; this.suivi = null; this.vx = this.vz = 0; }
  // le point du sol sous le doigt
  // une scène à regarder, cadrée pour un écran debout ; sur un écran couché, on s'approche, sinon les gens sont minuscules
  cadrer(b, duree, fin) { this.suivi = null; this.aller(this.debout(b), duree, fin); }
  debout(b) { return innerWidth > innerHeight ? { x: b.x, z: b.z - 6 * b.zoom, zoom: b.zoom * 0.72, ...b.couche } : b; }
  // est-ce que l'on regarde encore ce que cette scène montre ? Si le joueur a bougé la vue, on la lui laisse
  regarde(b) { const q = this.debout(b); return !this.suivi && !this.film && !this.tenu && Math.hypot(this.x - q.x, this.z - q.z) < 1 && Math.abs(this.zoom - q.zoom) < 0.06; }
  // la même scène, déplacée juste ce qu'il faut pour que tous ces points [x, z] tiennent à l'écran, au-dessus de la phrase du bas ; on ne recule que s'ils n'y tiennent pas ensemble
  rassembler(b, points, duree) {
    const av = { x: this.x, z: this.z, zoom: this.zoom }, { x, z, zoom } = this.debout(b), c = { x, z, zoom }, v = this.p;
    for (let i = 0; i < 24; i++) {
      Object.assign(this, c); this.appliquer(); let g = 9, d = -9, h = -9, bas = 9; for (const [a, e] of points) { v.set(a, this.y + 0.9, e).project(this.cam); g = Math.min(g, v.x); d = Math.max(d, v.x); h = Math.max(h, v.y); bas = Math.min(bas, v.y); }
      if (d - g > 1.72 && c.zoom < 0.84) { c.zoom += 0.03; continue; } const ex = g < -0.86 ? g + 0.86 : d > 0.86 ? d - 0.86 : 0, ey = bas < -0.5 ? bas + 0.5 : h > 0.7 ? h - 0.7 : 0; if (Math.abs(ex) + Math.abs(ey) < 0.01) break;
      const k = this.d * Math.tan((this.cam.fov * Math.PI) / 360); c.x -= ex * k * this.cam.aspect; c.z += ey * k * 1.5;
    }
    Object.assign(this, av); this.appliquer(); this.suivi = null; this.aller(c, duree);
  }
  sol(px, py, o = this.p) { const c = this.cam, l = innerWidth, h = innerHeight, r = this.r.set((px / l) * 2 - 1, 1 - (py / h) * 2, 0.5).unproject(c).sub(c.position).normalize(); r.y = Math.min(r.y, -0.13); const k = (this.y - c.position.y) / r.y; return o.set(c.position.x + r.x * k, this.y, c.position.z + r.z * k); }
  glisser(ax, ay, bx, by, dt) { if (this.film) return; const a = this.sol(ax, ay, new Vector3()), b = this.sol(bx, by), dx = a.x - b.x, dz = a.z - b.z; this.x += dx; this.z += dz; this.borner(); if (dt > 0) { const k = Math.min(1, dt * 18); this.vx += (dx / dt - this.vx) * k; this.vz += (dz / dt - this.vz) * k; } this.appliquer(); }
  pincer(rapport, px, py) { if (this.film) return; const a = this.sol(px, py, new Vector3()), d = lire(this.zoom)[0] / rapport; let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; lire(m)[0] < d ? (lo = m) : (hi = m); } this.zoom = (lo + hi) / 2; this.appliquer(); const b = this.sol(px, py); this.x += a.x - b.x; this.z += a.z - b.z; this.borner(); this.appliquer(); }
  // une scène que la caméra suit seule. de : où elle est ; vers : ce qu'elle regarde ; f : l'ouverture ; pres : ce qui est plus près que cette part de la distance n'est pas dessiné. Sans rien : elle revient où l'on était
  filmer(b, d = 2.6) { const F = this.film, V = (a) => new Vector3(...a); if (!b) { if (F) { F.but = 0; F.d = d; } return; } const w = { p: V(b.de), r: V(b.vers), f: b.f, pres: b.pres || 0 }; if (F) Object.assign(F, { w, but: 1, v: b.vif || 1.3 }); else this.film = { w, p: w.p.clone(), r: w.r.clone(), f: w.f, k: 0, but: 1, d, v: b.vif || 1.3 }; }
  avance(dt) {
    const F = this.film; if (F) { const m = 1 - Math.exp(-dt * F.v); F.p.lerp(F.w.p, m); F.r.lerp(F.w.r, m); F.f += (F.w.f - F.f) * m; F.k = F.but ? Math.min(1, F.k + dt / F.d) : Math.max(0, F.k - dt / F.d); if (!F.but && F.k <= 0) this.film = null; }
    const t = this.trajet; if (t) { t.t = Math.min(1, t.t + dt / t.d); const k = doux(t.t); if (this.suivi) { t.b.x = this.suivi.x; t.b.z = this.suivi.z + PLUS_BAS; } for (const q of ["x", "z", "zoom"]) this[q] = t.a[q] + (t.b[q] - t.a[q]) * k; if (t.t >= 1) { this.trajet = null; t.fin?.(); } }
    else if (this.suivi) { const k = 1 - Math.exp(-dt * 5); this.x += (this.suivi.x - this.x) * k; this.z += (this.suivi.z + PLUS_BAS - this.z) * k; }
    else if (!this.tenu && Math.abs(this.vx) + Math.abs(this.vz) > 0.02) {                       // l'élan ne joue qu'une fois le doigt levé : avant, le sol reste exactement sous lui
      this.x += this.vx * dt; this.z += this.vz * dt; const k = Math.exp(-dt * 4.2); this.vx *= k; this.vz *= k; this.borner(); }
    this.appliquer();
  }
  appliquer() { const z = M.clamp(this.zoom, 0, 1), [d, p, f] = lire(z), r = (p * Math.PI) / 180, k = M.smoothstep(z, 0.86, 1), x = this.x * (1 - 0.8 * k) - 0.4 * k, zz = this.z * (1 - k) + 13 * k, c = this.cam, F = this.film; c.position.set(x, this.y + Math.sin(r) * d, zz - Math.cos(r) * d); this.r.set(x, this.y, zz); c.fov = f; this.d = d; if (F) { const q = doux(F.k); c.position.lerp(F.p, q); this.r.lerp(F.r, q); c.fov += (F.f - f) * q; this.d += (F.p.distanceTo(F.r) - d) * q; } c.near = Math.max(0.5, this.d * (F?.w.pres || 0) * (F ? doux(F.k) : 0)); c.lookAt(this.r); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
}
