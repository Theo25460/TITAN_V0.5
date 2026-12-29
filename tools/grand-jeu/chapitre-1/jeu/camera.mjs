// La caméra. Dans l'histoire, des plans posés comme au cinéma, avec une main qui les tient. Dans le jeu, elle suit de près et ne traverse pas les murs.
import * as T from "../lib/three.mjs";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lire = (p, t) => (typeof p === "function" ? p(t) : p.isVector3 ? p : V(...p));
export const aise = { net: (k) => k, doux: (k) => k * k * (3 - 2 * k), part: (k) => 1 - Math.pow(1 - k, 3), sort: (k) => k * k };

export class Camera {
  constructor(moteur, lieu) {
    this.c = moteur.camera; this.l = lieu; this.m = moteur; this.P = V(0, 1.6, 5); this.R = V(0, 1, 0); this.F = 50; this.t = 0;
    this.plan = null; this.fondu = 0; this.avant = null; this.lacet = 2.6; this.pente = 0.16; this.dist = 3.3; this.reel = 3.3; this.main = 1; this.secousse = 0; this.suivi = null; this.repos = 9; this.biais = 0; this.haut = 0; this.epaule = 0.34;
    this.calme = matchMedia("(prefers-reduced-motion: reduce)").matches;      // animations réduites : des plans fixes, sans glissade, sans main qui tremble
  }
  // un plan : de [position, regard, focale] vers [position, regard, focale] en `s` secondes. `fondu` : on glisse depuis l'image d'avant au lieu de couper.
  poser(de, vers = null, s = 6, { fondu = 0, courbe = "doux", main = 1 } = {}) { this.plan = { de, vers: vers || de, s, courbe: aise[courbe], t: 0 }; this.main = this.calme ? 0 : main; if (fondu && !this.calme) this.glisser(fondu); else { this.fondu = 0; this.m.coupe(); } }
  glisser(s) { this.avant = { P: this.P.clone(), R: this.R.clone(), F: this.F }; this.fondu = s; this.fonduT = 0; }
  suivre(p, { fondu = 1.6, lacet = null } = {}) { this.suivi = p; if (lacet !== null) this.lacet = lacet; if (this.calme) this.main = 0; if (fondu && !this.calme) this.glisser(fondu); else this.fondu = 0; this.plan = null; this.reel = this.dist; }
  tourner(dx, dy) { this.lacet -= dx * 0.0062; this.pente = Math.max(-0.28, Math.min(0.75, this.pente + dy * 0.0045)); this.repos = 0; }

  libre(dt, P, R) {
    const j = this.suivi, p = j.pos, et = this.m.format < 0.8; this.repos += dt;
    // le but est hors de vue : elle se tourne vers lui, et l'on n'a plus qu'à pousser tout droit
    // s'il marche exprès ailleurs, elle le laisse faire (mais pousser du côté de la flèche, c'est chercher le but : elle tourne) ; tout près du but, elle tourne juste assez pour garder le but dans l'image
    let g = 0, large = 0.40; const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)); this.ailleurs = Math.max(0, (this.ailleurs || 0) - dt);
    if (this.but) { const x = p.x - this.but.x, z = p.z - this.but.z, loin = Math.hypot(x, z); if (loin > 1.6 && j.allure > 0.3 && Math.abs(tour(j.cap - Math.atan2(-x, -z))) > 1.35) this.ailleurs = this.pousse ? 0 : 1.6; if (this.repos > 1.2 && !this.ailleurs) { const az = (q) => Math.atan2(this.P.x - q.x, this.P.z - q.z), vue = Math.atan2(this.P.x - this.R.x, this.P.z - this.R.z);
      if (this.temoin && loin < 6) { const a = az(this.but); large = 0.05; g = tour(a + Math.max(-0.2, Math.min(0.2, tour(az(this.temoin) - a) * 0.5)) - vue); }   // au bout du ponton : la cloche d'un côté, celui qui regarde de l'autre
      else if (loin > 1.6) g = tour(Math.atan2(x, z) - this.lacet); else if (loin > 0.3) { large = et ? 0.15 : 0.40; g = tour(az(this.but) - vue); } } }
    if (Math.abs(g) > large) this.lacet += Math.sign(g) * Math.min(1.5, Math.abs(g) * 1.5) * (0.35 + 0.65 * Math.min(1, j.allure * 1.5)) * dt;
    // sinon elle revient doucement derrière celui qui marche
    else if (this.repos > 1.4 && j.allure > 0.1) { let d = j.cap + Math.PI - this.lacet; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.5) this.lacet += d * Math.min(1, dt * (0.35 + 1.15 * Math.abs(Math.sin(d)))) * Math.min(1, j.allure); this.pente += (0.15 - this.pente) * dt * 0.5; }
    const h = V(p.x, j.y + 1.38, p.z), cp = Math.cos(this.pente), d = V(Math.sin(this.lacet) * cp, Math.sin(this.pente), Math.cos(this.lacet) * cp); let D = this.dist * (et ? 1 : 1.1);
    // les murs : on s'approche au lieu de traverser
    for (const [a, b, c, e, w, ht] of this.l.d.segments) { const x1 = h.x, z1 = h.z, dx = d.x * D, dz = d.z * D, ex = c - a, ez = e - b, q = dx * ez - dz * ex; if (Math.abs(q) < 1e-6) continue; const mg = 0.42 / Math.hypot(ex, ez); const u = ((a - x1) * ez - (b - z1) * ex) / q, v = ((a - x1) * dz - (b - z1) * dx) / q; if (u > 0 && u < 1 && v > -mg && v < 1 + mg) { const y = h.y + d.y * D * u; if (y < (ht ?? 9) + 0.1) D = Math.max(0.9, D * u - 0.3 - w); } }
    this.reel += (D - this.reel) * Math.min(1, dt * (D < this.reel ? 12 : 1.8));
    P.copy(h).addScaledVector(d, this.reel); const s = Math.max(this.l.sol(P.x, P.z), this.l.eau) + 0.32; if (P.y < s) P.y = s;
    R.copy(h).addScaledVector(d, -1.4); R.y += 0.02 + (this.dist - this.reel) * 0.12 + this.haut * 0.95; { const pres = this.but && Math.hypot(p.x - this.but.x, p.z - this.but.z) < 3.1; this.epaule += ((pres ? (et ? 0.46 : 0.92) : et ? 0.28 : 0.34) - this.epaule) * Math.min(1, dt * 1.6); const q = this.epaule * Math.min(1, this.reel / 2.4), cx = Math.cos(this.lacet) * q, cz = -Math.sin(this.lacet) * q; P.x += cx; P.z += cz; R.x += cx; R.z += cz; } return (et ? 57 : 46) + this.haut * 9;
  }
  avance(dt) {
    this.t += dt; const P = V(), R = V(); let F;
    if (this.plan) { const q = this.plan; q.t += dt; const k = this.calme ? 0.6 : q.courbe(Math.min(1, q.t / q.s)); P.copy(lire(q.de[0], q.t)).lerp(lire(q.vers[0], q.t), k); R.copy(lire(q.de[1], q.t)).lerp(lire(q.vers[1], q.t), k); F = q.de[2] + (q.vers[2] - q.de[2]) * k; if (this.m.format > 0.8) F *= 0.72; }
    else if (this.suivi) F = this.libre(dt, P, R); else return;
    if (this.fondu > 0) { this.fonduT += dt; const k = aise.doux(Math.min(1, this.fonduT / this.fondu)), a = this.avant; P.lerpVectors(a.P, P, k); R.lerpVectors(a.R, R, k); F = a.F + (F - a.F) * k; if (k >= 1) this.fondu = 0; }
    this.P.copy(P); this.R.copy(R); this.F = F; const t = this.t, m = this.main * (this.plan ? 1 : 0.35), e = P.distanceTo(R) * 0.0042 * m, s = this.calme ? 0 : this.secousse; this.secousse = Math.max(0, s - dt * 0.9);
    this.c.position.copy(P); this.c.position.x += Math.sin(t * 0.83) * 0.006 * m; this.c.position.y += Math.sin(t * 1.07 + 1) * 0.006 * m + Math.sin(t * 31) * 0.02 * s * s;
    this.c.lookAt(R.x + (Math.sin(t * 0.61) + Math.sin(t * 1.37 + 2) * 0.5) * e, R.y + (Math.sin(t * 0.73 + 4) + Math.sin(t * 1.61) * 0.5) * e + Math.sin(t * 37) * 0.03 * s * s, R.z + Math.sin(t * 0.67 + 1) * e); this.c.rotateZ(Math.sin(t * 0.37) * 0.004 * m);
    if (Math.abs(this.c.fov - F) > 0.01) { this.c.fov = F; this.c.updateProjectionMatrix(); }
  }
}
