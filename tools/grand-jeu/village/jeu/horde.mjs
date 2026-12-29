// Les ombres d'une vague : par où elles passent, où elles hésitent, et le faisceau de la tour qui les arrête une à une. Le compte est fait d'avance (vagues.mjs) : ce que la phrase du début annonce arrive toujours.
import { hasard } from "./lieu.mjs"; import { PIEGES } from "./pieges.mjs";
// leur allure en mètres par seconde, la longueur d'un pas complet, la hauteur visée par le faisceau
const FORMES = { cerf: { v: 1.55, l: 2.4, h: 1.5 }, porteur: { v: 1.30, l: 1.6, h: 1.4 }, voutee: { v: 1.18, l: 1.5, h: 1.1 }, chien: { v: 1.95, l: 1.7, h: 0.8 } }, ORDRE = ["voutee", "cerf", "chien", "porteur", "voutee", "chien", "cerf", "voutee", "porteur", "chien"];
// d'où elles sortent : le lac d'abord, les bois quand le rempart est debout
const COTES = { lac: (g) => [-9 + 14.5 * g(), 27.6 + 2.6 * g()], bois: (g) => [-9 + 22 * g(), -29 - 3 * g()] };
const borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Horde {
  constructor(ombres, ch, lampes) { this.o = ombres; this.ch = ch; this.lampes = lampes; this.L = []; }
  // passe : ce que font celles que la tour n'arrêtera pas, une ligne par ombre : { quoi, ou: [x, z], face: [x, z] }
  former(n, total, passe, cotes = ["lac"], foyer = false) {
    this.relier(); const g = hasard(n * 71 + 5); this.L = []; const pas = Math.max(1, Math.floor(total / (passe.length + 1)));
    for (let i = 0; i < total; i++) { const rang = Math.floor(i / pas), fin = i % pas === pas - 1 && passe[rang] ? passe[rang] : null, nom = ORDRE[(i + n) % ORDRE.length], [x, z] = this.libre(...COTES[cotes[i % cotes.length]](g)); this.L.push({ q: this.o.naitre(nom, { x, z, y: this.ch.sol(x, z), cap: Math.PI + (g() - 0.5), ampleur: 0, taille: 1.16 + g() * 0.18 }), f: FORMES[nom], a: g() * 6.3, b: g() * 6.3, vif: fin ? Math.max(1.05, 1.75 / FORMES[nom].v) : 0.88 + g() * 0.3, t: -(i / total) * Math.min(10, total * 0.9) - g() * 0.8, hes: 2 + g() * 4, pause: 0, v: 0, fin, but: null, etat: "vient", R: [] }); }
    this.L.forEach((o, i) => { o.foyer = foyer && !o.fin; this.chemin(o, g); if (o.foyer) { const a = -0.75 + (1.5 * (i + 0.5)) / total; o.P = [o.P[0], [Math.sin(a) * 4.7, Math.cos(a) * 4.7, 0.5, { x: 0, z: 0 }]]; } }); this.g = g; return this.L;
  }
  // les cases d'où l'on peut marcher jusqu'à la place : pas un bout de rive fermé par les barques et les roseaux
  relier() { const ch = this.ch, { nx, nz } = ch.d, ok = (this.ok = new Uint8Array(nx * nz)), [i0, j0] = ch.case(0.5, 18), F = [[i0, j0]]; ok[j0 * nx + i0] = 1; while (F.length) { const [i, j] = F.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (j + b) * nx + i + a; if (ch.libre(i + a, j + b) && !ok[n]) { ok[n] = 1; F.push([i + a, j + b]); } } } }
  // l'endroit libre le plus proche : ni dans une barque, ni dans un mur
  libre(x, z) { const { x0, z0, pas, nx, nz } = this.ch.d, i = Math.floor((x - x0) / pas), j = Math.floor((z - z0) / pas), bon = (a, b) => a >= 0 && b >= 0 && a < nx && b < nz && this.ok[b * nx + a]; if (bon(i, j)) return [x, z]; for (let r = 1; r < 14; r++) { let m = null, md = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && bon(i + a, j + b)) { const X = this.ch.X(i + a), Z = this.ch.Z(j + b), d = Math.hypot(X - x, Z - z); if (d < md) { md = d; m = [X, Z]; } } if (m) return m; } return [x, z]; }
  // une promenade, pas une ligne droite : un détour dans l'herbe, une lanterne que l'on regarde, puis la place
  chemin(o, g) {
    const P = [[-7.5 + 11.5 * g(), 22 + 3 * g()]], k = g() < 0.6 ? 0 : 1, l = this.lampes[k], a = g() * 6.3; if (!o.fin) P.push([l.x + Math.cos(a) * 1.5, l.z + Math.sin(a) * 1.5, 0.8 + g() * 1.4, l]); if (!o.fin) P.push([-4.2 + 6.6 * g(), 11.4 + 2.6 * g(), 2 + g() * 2]);
    o.P = P.sort((p, q) => q[1] - p[1]); if (o.fin) o.P.push([...o.fin.ou, 0.3, o.fin.face]);
  }
  suite(o) { const p = o.P.shift(); if (!p) return false; [p[0], p[1]] = this.libre(p[0], p[1]); o.but = p; o.dm = undefined; o.sur = 0; o.droit = false; o.R = this.ch.aller(o.q.x, o.q.z, p[0], p[1]); return true; }
  // un piège retient d'abord celles qui seraient passées
  retenir(nom, k, garde = []) {
    const q = PIEGES[nom], D = (o) => Math.hypot(o.q.x - q.x, o.q.z - q.z); let n = 0; const place = (i) => [q.x + q.ou[i % q.ou.length][0], q.z + q.ou[i % q.ou.length][1]], envoyer = (o, i) => { o.P = [[...place(i), 99, { x: q.x, z: q.z }]]; o.pause = 0; o.piege = nom; o.vif = Math.max(o.vif, 1.25); this.suite(o); };
    const libere = (o) => (o.fin.type === "toit" ? (garde.includes(o.fin.n) ? 1 : -1) : 0);                 // d'abord celles dont le toit est sauvé, puis les autres, les plus proches du piège en premier ; jamais celles dont le toit reste perdu
    for (const o of this.L.filter((o) => o.fin && !o.pris && o.etat !== "agit" && o.etat !== "fini").sort((a, b) => libere(a) - libere(b) || D(a) - D(b)).slice(0, k)) { o.fin = null; envoyer(o, n++); }
    // celles qui passent tout près s'arrêtent aussi pour regarder
    for (const o of this.L.filter((o) => !o.fin && !o.pris && !o.piege && o.t > 0 && D(o) < 6).sort((a, b) => D(a) - D(b)).slice(0, Math.max(0, q.ou.length - n))) envoyer(o, n++);
    return n;
  }
  get restent() { return this.L.filter((o) => o.fin && o.etat !== "fini").length; }
  get finie() { return this.L.every((o) => o.etat === "fini" || o.q.brume >= 1); }
  avance(dt, jeu) {
    this.presse = jeu.tv > 25;                                                   // la vague ne dure pas plus d'une minute : à la fin, les dernières n'hésitent plus
    for (const o of this.L) {
      const q = o.q; if (o.grande) continue; o.t += dt; if (o.t < 0 || o.etat === "fini") continue; q.presence = Math.min(1, q.presence + dt / 1.7);
      // le faisceau l'a touchée : ses couleurs reviennent, elle lève la tête, puis elle se défait
      if (o.pris) { o.pris += dt; q.couleur = lisse(0, 0.35, o.pris); q.brume = lisse(1.15, 2.6, o.pris); q.ampleur *= Math.exp(-dt * 5); q.y += dt * 0.12 * q.brume; if (q.brume >= 1) o.etat = "fini"; continue; }
      if (o.etat === "agit") { o.te += dt; q.ampleur *= Math.exp(-dt * 4); if (!o.fait && o.te > 0.7) { o.fait = 1; o.fin.quoi(q); } q.brume = lisse(0.9, 2.2, o.te); q.y += dt * 0.55 * q.brume; if (q.brume >= 1) o.etat = "fini"; continue; }
      this.marcher(o, dt); if (o.fin && !o.P.length && o.arrive && o.t0 === undefined) o.t0 = 0; if (o.t0 !== undefined && o.fin) { o.t0 += dt; if (o.t0 > 1.3 && jeu.peutAgir(o.fin)) { o.etat = "agit"; o.te = 0; } }
    }
  }
  marcher(o, dt) {
    const { q, f } = o; let v = 0, vers = null;
    if (!o.but) this.suite(o); o.arrive = false;
    if (o.pause > 0) { o.pause -= dt; const l = o.regarde; vers = l ? Math.atan2(l.x - q.x, l.z - q.z) : q.cap + Math.sin(o.t * 1.3 + o.a) * 0.5; if (o.pause <= 0 && !o.P.length && !o.R.length) { o.pause = 1; o.arrive = true; } }
    else if (o.R.length) {
      const [x, z] = o.R[0], dx = x - q.x, dz = z - q.z, l = Math.hypot(dx, dz), dernier = o.R.length === 1; if (l < (o.dm ?? 1e9) - 0.25) { o.dm = l; o.sur = 0; } else o.sur = (o.sur || 0) + dt; if (l < (o.droit ? 0.2 : dernier ? 0.45 : 1.0)) { o.dm = undefined; o.sur = 0; o.R.shift(); if (!o.R.length) { o.droit = false; o.pause = o.but[2] || 0.1; o.regarde = o.but[3]; } }
      else { const n = o.droit ? 0 : Math.min(1, l / 3.5); vers = Math.atan2(dx, dz) + n * (Math.sin(o.t * 0.85 + o.a) * 0.62 + Math.sin(o.t * 2.0 + o.b) * 0.26); v = f.v * o.vif * (this.presse ? 1.45 : 0.74 + 0.36 * Math.sin(o.t * 0.7 + o.b)) * (dernier ? Math.min(1, 0.3 + l * 0.35) : 1); if ((o.hes -= dt) < 0 && !this.presse) { o.hes = 3.5 + this.g() * 4; o.pause = 0.6 + this.g() * 1.1; o.regarde = null; } }
    } else if (!this.suite(o)) o.pause = 1;
    if (vers !== null) { const e = borne(vers - q.cap); q.cap += Math.sign(e) * Math.min(Math.abs(e), dt * (v ? (this.presse ? 2.8 : 1.9) : 1.2)); v *= Math.max(0.25, 1 - Math.abs(e) * 0.6); }
    o.v += (v - o.v) * Math.min(1, dt * 3); let sx = 0, sz = 0; for (const p of this.L) { if (p === o || p.t < 0 || p.q.brume >= 1) continue; const dx = q.x - p.q.x, dz = q.z - p.q.z, d = Math.hypot(dx, dz) || 0.01; const r = p.grande ? 3.6 : 1.5; if (d < r) { sx += (dx / d) * (r - d); sz += (dz / d) * (r - d); } }
    // elle tourne autour d'un point ou bute contre une barque : elle reprend un chemin d'où elle est, et le suit tout droit sans se laisser pousser
    if (o.sur > 1.2 && o.R.length && !o.droit) { o.droit = true; if (!this.ch.ferme(q.x, q.z)) o.R = this.ch.aller(q.x, q.z, ...o.R.at(-1)); if (!o.R.length) return; }
    if (o.droit && o.R.length) { const [a, b] = o.R[0], l = Math.hypot(a - q.x, b - q.z) || 1, k = Math.min(1.4, l / Math.max(dt, 1e-3)) * dt; o.v = Math.min(o.v, 1.4); q.cap += borne(Math.atan2(a - q.x, b - q.z) - q.cap) * Math.min(1, dt * 4); const X = q.x + ((a - q.x) / l) * k, Z = q.z + ((b - q.z) / l) * k, F = (x, z) => this.ch.ferme(x, z); const cale = (v) => Math.max(-k, Math.min(k, v)), E = F(X, Z) && !F(q.x, q.z) && [[q.x + cale(a - q.x), q.z], [q.x, q.z + cale(b - q.z)]].find((e) => !F(...e) && Math.abs(e[0] - q.x) + Math.abs(e[1] - q.z) > k * 0.4); [q.x, q.z] = E || [X, Z]; q.pas += k / (f.l * q.taille); q.y += (this.ch.sol(q.x, q.z) - q.y) * Math.min(1, dt * 8); q.ampleur += (0.9 - q.ampleur) * Math.min(1, dt * 4); return; }
    let x = q.x + (Math.sin(q.cap) * o.v + sx * 0.7) * dt, z = q.z + (Math.cos(q.cap) * o.v + sz * 0.7) * dt; if (this.ch.ferme(x, z) && !this.ch.ferme(q.x, q.z)) { const [a, b] = o.R[0] || [q.x, q.z], l = Math.hypot(a - q.x, b - q.z) || 1, E = [[q.x + ((a - q.x) / l) * o.v * dt, q.z + ((b - q.z) / l) * o.v * dt], [x, q.z], [q.x, z]].find((e) => !this.ch.ferme(...e)) || [q.x, q.z]; [x, z] = E; }
    q.pas += (Math.hypot(x - q.x, z - q.z) / (f.l * q.taille)) ; q.x = x; q.z = z; q.y += (this.ch.sol(x, z) - q.y) * Math.min(1, dt * 8); q.ampleur += (Math.min(1, o.v / 0.9) - q.ampleur) * Math.min(1, dt * 4);
  }
}
// La tour : un ou deux faisceaux qui balaient, s'arrêtent sur une ombre, puis passent à la suivante
export class Guet {
  constructor(lampe, faisceau, horde, r) { Object.assign(this, { P: lampe, f: faisceau, h: horde, r, k: 0, t: 0, faites: 0 }); const nb = r.faisceaux; this.B = Array.from({ length: nb }, (_, i) => ({ i, x: 3 - i * 6, y: 0, z: 21 + i * 2, o: null, t: 0 })); }
  // combien de temps rester sur chacune : il faut avoir fini avant que le brouillard ne se lève
  tient() { let n = 0; for (const o of this.h.L) if (!o.fin && !o.pris && o.etat !== "fini") n++; return Math.min(1.7, Math.max(0.35, (Math.max(5, 26 - this.t) * this.B.length) / Math.max(1, n) - 0.75)); }
  viser(o) { return { x: o.q.x, y: o.q.y + o.f.h * 0.62, z: o.q.z }; }
  // la plus avancée d'abord, celles qui passeront sont celles que la tour n'a pas le temps de voir
  choisir(b) { let m = null, md = 1e9; for (const o of this.h.L) { if ((o.grande ? o.attend : o.t < 4.5 || (o.q.z > 24.5 && o.t < 9)) || o.pris || o.fin || o.etat === "fini" || this.B.some((c) => c.o === o)) continue; const loin = Math.hypot(o.q.x - this.P.x, o.q.z - this.P.z); if (loin > this.r.portee && !o.grande) continue; const d = (o.grande ? -99 : 0) + o.q.z * 0.8 + Math.hypot(o.q.x - b.x, o.q.z - b.z) * 0.35; if (d < md) { md = d; m = o; } } return m; }
  avance(dt, allume, touchee) {
    this.t += dt; this.k += ((allume ? 1 : 0) - this.k) * Math.min(1, dt * (allume ? 3 : 2)); if (this.k < 0.004 && !allume) this.k = 0;
    for (const b of this.B) {
      if (b.o && (b.o.etat === "fini" && !b.o.pris)) b.o = null; if (!b.o && this.k > 0.7 && (b.repos = (b.repos || 0) - dt) < 0) { b.o = this.choisir(b); b.t = 0; if (!b.o) b.repos = 0.3; }
      const c = b.o ? this.viser(b.o) : { x: 0.2 + 5.6 * Math.sin(this.t * 0.62 + b.i * 2.6), y: 0, z: 19.5 + 4.6 * Math.cos(this.t * 0.47 + b.i * 1.9) }, dx = c.x - b.x, dz = c.z - b.z, l = Math.hypot(dx, dz), v = b.o ? this.r.vitesse : this.r.vitesse * 0.55, m = l < 1e-3 ? 0 : Math.min(1, (v * dt * Math.min(1, 0.35 + l * 0.5)) / l); b.x += dx * m; b.z += dz * m; const y = b.o ? c.y : this.h.ch.sol(b.x, b.z) + 0.3; b.y += (y - b.y) * Math.min(1, dt * 8);
      if (b.o) { if (!b.o.pris && l < 0.7) { b.o.pris = 0.001; if (!b.o.grande) this.faites++; touchee(b.o); } if (b.o.pris) { b.t += dt; if (b.t > this.tient()) { b.o = null; b.repos = 0.12; } } }
      this.f.viser(this.P, b, this.k, 0.105, b.i);
    }
  }
}
// Tant que la tour n'est pas debout, le feu de la place veille : les ombres viennent jusqu'au bord de sa lumière, et c'est là qu'elles retrouvent leurs couleurs
export class Foyer {
  constructor(horde) { this.h = horde; this.faites = 0; this.B = []; this.k = 0; }
  avance(dt, allume, touchee) { for (const o of this.h.L) { if (o.pris || o.fin || o.etat === "fini") continue; if (o.grande ? !o.attend && (o.la = (o.la || 0) + dt) > 1.6 : o.arrive && !o.P.length && !o.R.length) { o.la = 0; o.pris = 0.001; if (!o.grande) this.faites++; touchee(o); } } }
}
