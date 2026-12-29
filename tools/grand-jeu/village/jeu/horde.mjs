// Les ombres d'une vague : elles sortent du brouillard par petits groupes (groupes.mjs), s'arrêtent face au village, et le faisceau de la tour les touche une à une. Le compte est fait d'avance (vagues.mjs) : ce que la phrase du début annonce arrive toujours.
import { hasard } from "./lieu.mjs"; import { PIEGES } from "./pieges.mjs"; import { PASSAGES, BORD, BANDES, TOUR, COURSE, groupes, places } from "./groupes.mjs";
// leur allure en mètres par seconde, la longueur d'un pas complet, la hauteur visée par le faisceau
const FORMES = { cerf: { v: 1.55, l: 2.4, h: 1.5 }, porteur: { v: 1.30, l: 1.6, h: 1.4 }, voutee: { v: 1.18, l: 1.03, h: 1.1 }, chien: { v: 1.95, l: 1.36, h: 0.8 } };
// le pied ne glisse pas ; mais celle qui se presse allonge le pas au lieu de trottiner
const marche = (q, f, d, dt) => { const l = f.l * q.taille; q.pas += Math.min(d / l, 1.65 * dt); };
const borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Horde {
  constructor(ombres, ch, lampes) { this.o = ombres; this.ch = ch; this.lampes = lampes; this.L = []; }
  // passe : ce que font celles que la tour n'arrêtera pas, une ligne par ombre : { quoi, ou: [x, z], face: [x, z] }. foyer : pas encore de tour, elles viennent jusqu'à la lumière du feu
  former(n, total, passe, cote = "lac", foyer = false) {
    this.relier(); const g = hasard(n * 71 + 5), P = PASSAGES[cote], loin = (f, p) => Math.hypot(f.ou[0] - p.x, f.ou[1] - p.z); this.L = []; this.G = groupes(total, passe.length); const F = { toit: [], lanterne: [], feu: [] }; for (const f of passe) F[f.type].push(f); F.toit.sort((a, b) => loin(b, P[0]) - loin(a, P[0]));       // celles qui vont le plus loin partent d'abord
    this.G.forEach((G, k) => {
      const bande = BANDES[TOUR[(k + n) % TOUR.length]], p = P[(k + n) % P.length], Q = places(G.n), fait = {}; const bord = BORD[(k + n) % P.length]; let rang = 0;
      // dans un groupe, une seule s'en prend à un toit et une seule à une lanterne, tant qu'il y en a d'autres
      const suivante = () => { const t = ["toit", "lanterne", "feu"].find((t) => F[t].length && !fait[t]) || ["feu", "lanterne", "toit"].find((t) => F[t].length), f = F[t].splice(t === "lanterne" ? F[t].reduce((m, q, i) => (loin(q, p) < loin(F[t][m], p) ? i : m), 0) : 0, 1)[0]; fait[t] = t !== "feu"; return t === "feu" ? { ...f, ou: bord[rang++ % bord.length] } : f; };
      for (let i = 0; i < G.n; i++) {
        const nom = bande[Math.min(i, bande.length - 1)], f = FORMES[nom], fin = i >= G.n - G.passent ? suivante() : null, a = ((k % 3) - 1) * 0.62 + (i - (G.n - 1) / 2) * 0.46, but = fin ? [...fin.ou, 0.3, fin.face] : foyer ? [Math.sin(a) * 4.8, Math.cos(a) * 4.8, 0.5, { x: 0, z: 0 }] : [p.x + Q[i][0], p.z + Q[i][1], 99, { x: p.x * 0.3, z: 0 }], [x, z] = this.libre(p.x + Q[i][0] * 1.05, p.z + Q[i][1] + COURSE), D = Math.hypot(but[0] - x, but[1] - z);
        const v = fin ? Math.min(3.5, Math.max(2.6, D / 9)) : foyer ? 2.3 : 1.9; this.L.push({ k, i, q: this.o.naitre(nom, { x, z, y: this.ch.sol(x, z), cap: Math.PI, ampleur: 0, taille: 1.16 + g() * 0.18 }), f, a: g() * 6.3, b: g() * 6.3, vif: v / f.v, t: -G.t - i * (fin ? 0.75 : 0.35) - g() * 0.2, pause: 0, v: 0, fin, but: null, etat: "vient", R: [], P: [but] });
      }
    });
    const i = this.G.findIndex((G) => G.passent), d = this.G.at(-1).t; this.fige = i < 0 ? d + 3 : this.G[i].t + 4.6; this.apres = d + 5.4; this.fini = d + 16; this.g = g; return this.L;       // fige : la première qui passe arrive aux pièges, on n'en pose plus ; apres : la grande ombre peut sortir
  }
  // les cases d'où l'on peut marcher jusqu'à la place : pas un bout de rive fermé par les barques et les roseaux
  relier() { const ch = this.ch, { nx, nz } = ch.d, ok = (this.ok = new Uint8Array(nx * nz)), [i0, j0] = ch.case(0.5, 18), F = [[i0, j0]]; ok[j0 * nx + i0] = 1; while (F.length) { const [i, j] = F.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (j + b) * nx + i + a; if (ch.libre(i + a, j + b) && !ok[n]) { ok[n] = 1; F.push([i + a, j + b]); } } } }
  // l'endroit libre le plus proche : ni dans une barque, ni dans un mur
  libre(x, z) { const { x0, z0, pas, nx, nz } = this.ch.d, i = Math.floor((x - x0) / pas), j = Math.floor((z - z0) / pas), bon = (a, b) => a >= 0 && b >= 0 && a < nx && b < nz && this.ok[b * nx + a]; if (bon(i, j)) return [x, z]; for (let r = 1; r < 14; r++) { let m = null, md = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && bon(i + a, j + b)) { const X = this.ch.X(i + a), Z = this.ch.Z(j + b), d = Math.hypot(X - x, Z - z); if (d < md) { md = d; m = [X, Z]; } } if (m) return m; } return [x, z]; }
  suite(o) { const p = o.P.shift(); if (!p) return false; [p[0], p[1]] = this.libre(p[0], p[1]); o.but = p; o.dm = undefined; o.sur = 0; o.droit = false; o.R = this.ch.aller(o.q.x, o.q.z, p[0], p[1]); return true; }
  // un piège retient d'abord celles qui seraient passées. Elles vont le voir, et c'est lui qui leur rend leurs couleurs
  retenir(nom, k, garde = []) {
    const q = PIEGES[nom], D = (o) => Math.hypot(o.q.x - q.x, o.q.z - q.z), place = (i) => { const [a, b] = q.ou[i] || [Math.sin(i * 2.4) * 2.5, Math.cos(i * 2.4) * 2.5]; return [q.x + a, q.z + b]; };
    const libere = (o) => (o.fin.type === "toit" ? (garde.includes(o.fin.n) ? 1 : -1) : 0), n = {};         // d'abord celles dont le toit est sauvé, puis les autres, dans l'ordre où elles arrivent ; jamais celles dont le toit reste perdu
    for (const o of this.L.filter((o) => o.fin && !o.pris && o.etat === "vient").sort((a, b) => libere(a) - libere(b) || a.k - b.k || D(a) - D(b)).slice(0, k)) { const i = (n[o.k] = (n[o.k] ?? -1) + 1); o.fin = null; o.piege = nom; o.P = [[...place(i), 99, { x: q.x, z: q.z }]]; o.pause = 0; if (o.t > 0) this.suite(o); }
  }
  get restent() { return this.L.filter((o) => o.etat === "vient" && !(o.grande ? o.partie : o.pris)).length; }
  // plus rien à regarder : tout ce qui reste s'en va déjà
  get finie() { return this.L.every((o) => (o.grande ? o.partie : o.etat === "fini" || o.q.brume > 0.3)); }
  avance(dt, jeu) {
    this.presse = jeu.tv > this.fini;                                            // la vague ne dure jamais beaucoup plus que prévu
    for (const o of this.L) {
      const q = o.q; if (o.grande) continue; o.t += dt; if (o.t < 0 || o.etat === "fini") continue; q.presence = Math.min(1, q.presence + dt / 1.1);
      // touchée : ses couleurs reviennent, elle lève la tête, fait demi-tour, et s'en va dans le brouillard d'où elle vient
      if (o.pris) {
        o.pris += dt; q.couleur = lisse(0, 0.35, o.pris); q.brume = lisse(1.35, 2.35, o.pris); q.leve = Math.min(0.999, o.pris / 1.5); const va = o.pris > 0.9 ? 1 : 0, k = Math.min(1, dt * 4), l = va * 1.5 * lisse(0.9, 1.5, o.pris); q.cap += va * Math.sign(borne(-q.cap) || 1) * Math.min(Math.abs(borne(-q.cap)), dt * 3.4); q.ampleur += (Math.min(1, l) - q.ampleur) * k;
        const [sx, sz] = this.ecart(o, 1.5), x = q.x + (Math.sin(q.cap) * l + sx) * dt, z = q.z + (Math.cos(q.cap) * l + sz) * dt; if (!this.ch.ferme(x, z)) { q.x = x; q.z = z; marche(q, o.f, l * dt, dt); q.y += (this.ch.sol(x, z) - q.y) * Math.min(1, dt * 8); } if (q.brume >= 1) o.etat = "fini"; continue;
      }
      if (o.etat === "agit") { o.te += dt; q.ampleur *= Math.exp(-dt * 4); if (!o.fait && o.te > 0.4) { o.fait = 1; o.fin.quoi(q); } q.brume = lisse(0.55, 1.5, o.te); q.y += dt * 0.55 * q.brume; if (q.brume >= 1) o.etat = "fini"; continue; }
      this.marcher(o, dt); if (!o.arrive || o.P.length) { o.la = 0; continue; } o.la = (o.la || 0) + dt;
      if (o.fin) { if (o.la > 0.45 && jeu.peutAgir(o.fin)) { o.etat = "agit"; o.te = 0; } } else if (o.piege && o.la > 0.5) { o.pris = 0.001; jeu.touchee(o); }
    }
    this.decoller(dt);
  }
  // deux ombres ne se touchent pas : si l'une arrive sur l'autre malgré tout, elles s'écartent d'un pas
  decoller(dt) { const L = this.L.filter((o) => !o.grande && o.t > 0 && o.etat !== "fini" && o.q.brume < 0.6), fixe = (o) => o.etat !== "vient"; L.forEach((a, i) => L.slice(i + 1).forEach((b) => { const dx = a.q.x - b.q.x, dz = a.q.z - b.q.z, d = Math.hypot(dx, dz) || 0.01; if (d > 1 || (fixe(a) && fixe(b))) return; const l = Math.min(1 - d, dt * 2.4) * (fixe(a) || fixe(b) ? 1 : 0.5); for (const [o, s] of [[a, 1], [b, -1]]) { const x = o.q.x + (dx / d) * l * s, z = o.q.z + (dz / d) * l * s; if (!fixe(o) && !this.ch.ferme(x, z)) { o.q.x = x; o.q.z = z; } } })); }
  // jamais les unes dans les autres
  ecart(o, R) { let sx = 0, sz = 0; const q = o.q; for (const p of this.L) { if (p === o || p.t < 0 || p.q.brume >= 1) continue; const dx = q.x - p.q.x, dz = q.z - p.q.z, d = Math.hypot(dx, dz) || 0.01, r = p.grande ? 3.6 : R; if (d < r) { sx += (dx / d) * (r - d); sz += (dz / d) * (r - d); } } return [sx, sz]; }
  marcher(o, dt) {
    const { q, f } = o; let v = 0, vers = null;
    if (!o.but) this.suite(o); o.arrive = false;
    if (o.pause > 0) { o.pause -= dt; const l = o.regarde; vers = l ? Math.atan2(l.x - q.x, l.z - q.z) : q.cap + Math.sin(o.t * 1.3 + o.a) * 0.5; if (!o.P.length && !o.R.length) { o.arrive = true; if (o.pause <= 0) o.pause = 1; } }
    else if (o.R.length) {
      const [x, z] = o.R[0], dx = x - q.x, dz = z - q.z, l = Math.hypot(dx, dz), dernier = o.R.length === 1; if (l < (o.dm ?? 1e9) - 0.25) { o.dm = l; o.sur = 0; } else o.sur = (o.sur || 0) + dt; if (l < (o.droit ? 0.2 : dernier ? 0.45 : 1.0)) { o.dm = undefined; o.sur = 0; o.R.shift(); if (!o.R.length) { o.droit = false; o.pause = o.but[2] || 0.1; o.regarde = o.but[3]; } }
      else { const n = o.droit ? 0 : Math.min(1, l / 6); vers = Math.atan2(dx, dz) + n * Math.sin(o.t * 0.9 + o.a) * 0.26; v = f.v * o.vif * (this.presse ? 1.45 : 0.92 + 0.12 * Math.sin(o.t * 0.7 + o.b)) * (dernier ? Math.min(1, 0.3 + l * 0.45) : 1); }
    } else if (!this.suite(o)) o.pause = 1;
    // celles qui passent se suivent : aucune ne marche sur les talons de l'autre
    if (o.fin && v) for (const p of this.L) { if (p === o || p.t < 0 || p.q.brume > 0.5) continue; const dx = p.q.x - q.x, dz = p.q.z - q.z, d = Math.hypot(dx, dz) || 0.01; if (d < 2.6 && (dx * Math.sin(q.cap) + dz * Math.cos(q.cap)) / d > 0.55) v *= Math.max(0.2, Math.min(1, (d - 1.2) / 1.2)); }
    if (vers !== null) { const e = borne(vers - q.cap); q.cap += Math.sign(e) * Math.min(Math.abs(e), dt * (v ? (this.presse ? 2.8 : 1.9) : 1.2)); v *= Math.max(0.25, 1 - Math.abs(e) * 0.6); }
    o.v += (v - o.v) * Math.min(1, dt * 3); const [sx, sz] = this.ecart(o, o.fin ? 2 : 1.7);
    // elle tourne autour d'un point ou bute contre une barque : elle reprend un chemin d'où elle est, et le suit tout droit sans se laisser pousser
    if (o.sur > 1.2 && o.R.length && !o.droit) { o.droit = true; if (!this.ch.ferme(q.x, q.z)) o.R = this.ch.aller(q.x, q.z, ...o.R.at(-1)); if (!o.R.length) return; }
    if (o.droit && o.R.length) { const [a, b] = o.R[0], l = Math.hypot(a - q.x, b - q.z) || 1, m = f.v * o.vif * (o.fin ? 0.95 : 0.8), k = Math.min(m, l / Math.max(dt, 1e-3)) * dt; o.v = Math.min(o.v, m); q.cap += borne(Math.atan2(a - q.x, b - q.z) - q.cap) * Math.min(1, dt * 4); const X = q.x + ((a - q.x) / l) * k, Z = q.z + ((b - q.z) / l) * k, F = (x, z) => this.ch.ferme(x, z); const cale = (v) => Math.max(-k, Math.min(k, v)), E = F(X, Z) && !F(q.x, q.z) && [[q.x + cale(a - q.x), q.z], [q.x, q.z + cale(b - q.z)]].find((e) => !F(...e) && Math.abs(e[0] - q.x) + Math.abs(e[1] - q.z) > k * 0.4); [q.x, q.z] = E || [X, Z]; marche(q, f, k, dt); q.y += (this.ch.sol(q.x, q.z) - q.y) * Math.min(1, dt * 8); q.ampleur += (0.9 - q.ampleur) * Math.min(1, dt * 4); return; }
    let x = q.x + (Math.sin(q.cap) * o.v + sx * 0.7) * dt, z = q.z + (Math.cos(q.cap) * o.v + sz * 0.7) * dt; if (this.ch.ferme(x, z) && !this.ch.ferme(q.x, q.z)) { const [a, b] = o.R[0] || [q.x, q.z], l = Math.hypot(a - q.x, b - q.z) || 1, E = [[q.x + ((a - q.x) / l) * o.v * dt, q.z + ((b - q.z) / l) * o.v * dt], [x, q.z], [q.x, z]].find((e) => !this.ch.ferme(...e)) || [q.x, q.z]; [x, z] = E; }
    marche(q, f, Math.hypot(x - q.x, z - q.z), dt); q.x = x; q.z = z; q.y += (this.ch.sol(x, z) - q.y) * Math.min(1, dt * 8); q.ampleur += (Math.min(1, o.v / 0.9) - q.ampleur) * Math.min(1, dt * 4);
  }
}
// La tour : un ou deux faisceaux qui balaient, s'arrêtent sur une ombre, puis passent à la suivante
export class Guet {
  constructor(lampe, faisceau, horde, r) { Object.assign(this, { P: lampe, f: faisceau, h: horde, r, k: 0, t: 0, faites: 0 }); const nb = r.faisceaux; this.B = Array.from({ length: nb }, (_, i) => ({ i, x: 3 - i * 6, y: 0, z: 21 + i * 2, o: null, t: 0 })); }
  // combien de temps rester sur chacune : un groupe est fini avant que le suivant soit là
  tient() { const L = this.h.L.filter((o) => !o.grande && !o.fin && !o.piege && !o.pris && o.etat === "vient"), k = Math.min(...L.map((o) => o.k)), n = L.filter((o) => o.k === k).length, G = this.h.G[k + 1], reste = (G ? G.t + 0.6 : this.h.apres - 1.2) - this.tv; return n ? Math.min(1.3, Math.max(0.3, (reste * this.B.length) / n - 0.6)) : 1; }
  viser(o) { return { x: o.q.x, y: o.q.y + o.f.h * 0.62, z: o.q.z }; }
  // un groupe après l'autre, et dans un groupe la plus avancée d'abord. Celles qui passent sont celles que la tour n'a pas le temps de voir
  choisir(b) { let m = null, md = 1e9; for (const o of this.h.L) { if ((o.grande ? o.attend : o.t < 1.9 || o.piege) || o.pris || o.fin || o.etat !== "vient" || this.B.some((c) => c.o === o)) continue; if (Math.hypot(o.q.x - this.P.x, o.q.z - this.P.z) > this.r.portee && !o.grande) continue; const d = (o.grande ? 90 : o.k * 10) + o.q.z * 0.2 + Math.hypot(o.q.x - b.x, o.q.z - b.z) * 0.25; if (d < md) { md = d; m = o; } } return m; }
  avance(dt, allume, touchee, tv = 0) {
    this.t += dt; this.tv = tv; this.k += ((allume ? 1 : 0) - this.k) * Math.min(1, dt * (allume ? 3 : 2)); if (this.k < 0.004 && !allume) this.k = 0;
    for (const b of this.B) {
      if (b.o && (b.o.etat === "fini" && !b.o.pris)) b.o = null; if (!b.o && this.k > 0.7 && (b.repos = (b.repos || 0) - dt) < 0) { b.o = this.choisir(b); b.t = 0; if (!b.o) b.repos = 0.3; }
      const c = b.o ? this.viser(b.o) : { x: 0.2 + 5.6 * Math.sin(this.t * 0.62 + b.i * 2.6), y: 0, z: 19.5 + 4.6 * Math.cos(this.t * 0.47 + b.i * 1.9) }, dx = c.x - b.x, dz = c.z - b.z, l = Math.hypot(dx, dz), v = b.o ? this.r.vitesse : this.r.vitesse * 0.55, m = l < 1e-3 ? 0 : Math.min(1, (v * dt * Math.min(1, 0.35 + l * 0.5)) / l); b.x += dx * m; b.z += dz * m; const y = b.o ? c.y : this.h.ch.sol(b.x, b.z) + 0.3; b.y += (y - b.y) * Math.min(1, dt * 8);
      if (b.o) { if (!b.o.pris && l < 0.7) { b.o.pris = 0.001; touchee(b.o); } if (b.o.pris) { b.t += dt; if (b.t > this.tient()) { b.o = null; b.repos = 0.12; } } }
      this.f.viser(this.P, b, this.k, 0.105, b.i);
    }
  }
}
// Tant que la tour n'est pas debout, le feu de la place veille : les ombres viennent jusqu'au bord de sa lumière, et c'est là qu'elles retrouvent leurs couleurs
export class Foyer {
  constructor(horde) { this.h = horde; this.faites = 0; this.B = []; this.k = 0; }
  avance(dt, allume, touchee) { for (const o of this.h.L) { if (o.pris || o.fin || o.etat === "fini") continue; if (o.grande ? !o.attend && (o.la = (o.la || 0) + dt) > 1.6 : o.arrive && !o.P.length && !o.R.length) { o.la = 0; o.pris = 0.001; touchee(o); } } }
}
