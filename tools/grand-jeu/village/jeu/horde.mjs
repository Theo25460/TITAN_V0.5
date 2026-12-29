// Les monstres d'une attaque : ils sortent du brouillard en courant, vont droit sur un bâtiment et le frappent. Battus, ils se défont ; sinon ils passent au suivant, puis s'enfuient dans la forêt. Qui fait quoi vient du plan (attaque.mjs) ; ici, seulement comment ils bougent.
import { FRAPPE, RIVE } from "./attaque.mjs";
const borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, loin = (a, b, c, d) => Math.hypot(a - c, b - d);
// un pas complet, en mètres, pour un monstre d'un mètre soixante-quinze ; la durée d'un coup, et où est le contact
const PAS = 2.5, COUP = 0.56, CONTACT = 0.47, FORET = 21.2;
export class Horde {
  constructor(monstres, ch) { this.o = monstres; this.ch = ch; this.L = []; this.places = {}; }
  // les cases d'où l'on peut marcher jusqu'à la place : pas un bout de rive fermé par les barques et les roseaux
  relier() { const ch = this.ch, { nx, nz } = ch.d, ok = (this.ok = new Uint8Array(nx * nz)), [i0, j0] = ch.case(0.5, 18), F = [[i0, j0]]; ok[j0 * nx + i0] = 1; while (F.length) { const [i, j] = F.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (j + b) * nx + i + a; if (ch.libre(i + a, j + b) && !ok[n]) { ok[n] = 1; F.push([i + a, j + b]); } } } }
  libre(x, z) { const c = this.ch.case(x, z, (k) => this.ok[k]); return c ? [this.ch.X(c[0]), this.ch.Z(c[1])] : [x, z]; }
  // où l'on se met pour frapper un bâtiment : à un mètre de ses murs, du côté du toit qui cèdera, et plutôt sur le côté : on les voit de profil, avec leurs griffes, et non de dos
  autour(n, trou, z0) {
    const ch = this.ch, { x0, z0: w0, pas, nx } = ch.d, C = [], L = []; for (let i = 0; i < (ch.murs[n] || []).length; i += 2) for (let k = 0; k < ch.murs[n][i + 1]; k++) { const q = ch.murs[n][i] + k; C.push([x0 + ((q % nx) + 0.5) * pas, w0 + (Math.floor(q / nx) + 0.5) * pas]); } if (!C.length) return [];
    const X = C.map((c) => c[0]), Z = C.map((c) => c[1]), X0 = Math.min(...X), X1 = Math.max(...X), Z0 = Math.min(...Z), Z1 = Math.max(...Z); for (let x = X0 - 2; x <= X1 + 2; x += pas) for (let z = Z0 - 2; z <= Z1 + 2; z += pas) { const i = Math.floor((x - x0) / pas), j = Math.floor((z - w0) / pas); if (!this.ok[j * nx + i]) continue; let d = 9, m = null; for (const c of C) { const e = loin(x, z, c[0], c[1]); if (e < d) { d = e; m = c; } } if (d > 0.85 && d < 1.5 && !(x > X0 + 0.4 && x < X1 - 0.4 && z > Z0 + 0.4 && z < Z1 - 0.4)) L.push({ x, z, mur: m, pres: loin(x, z, trou[0], trou[2]) < 6.4, c: loin(m[0], m[1], trou[0], trou[2]) + (z > z0 + 1 ? 4 : 0) + 2.2 * Math.max(0, (m[1] - z) / d) ** 2 + d * 0.6 }); }
    L.sort((a, b) => a.c - b.c); const P = []; for (const q of L) if (P.length < 14 && !P.some((p) => loin(p.x, p.z, q.x, q.z) < 1.5)) P.push(q); return P;
  }
  // sites : { nom: { trou: [x, y, z], z } } pour tous les bâtiments visés
  lancer(plan, sites) {
    this.relier(); this.plan = plan; this.t = 0; this.fait = 0; this.dernier = 0; this.places = {}; for (const n in sites) this.places[n] = this.autour(sites[n].fichier, sites[n].trou, sites[n].z).map((p) => ({ ...p, o: null }));
    // la place : quand il n'y a rien à casser, ils courent vers le feu
    this.places.place = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, [x, z] = this.libre(Math.sin(a) * 3.4, 1 + Math.cos(a) * 3.4); return { x, z, mur: [0, 0], o: null }; }); const X = [];
    this.L = plan.M.map((m, i) => { const vers = this.nom({ m, j: 0 }), bx = sites[vers]?.trou[0] || 0; let x = RIVE[0] + Math.max(-5, Math.min(5, bx * 0.35)) + ((i * 0.618) % 1 - 0.5) * 9, z = RIVE[1] + ((i * 0.377) % 1) * 2.4; [x, z] = this.libre(x, z); for (let k = 0; k < 12 && X.some((q) => loin(q[0], q[1], x, z) < 1.1 && Math.abs(q[2] - m.part) < 0.5); k++) [x, z] = this.libre(RIVE[0] + ((k * 0.618 + m.k) % 1 - 0.5) * 11, RIVE[1] - 1.5 + ((k * 0.377 + m.k) % 1) * 4); X.push([x, z, m.part]);
      const taille = m.grand ? 3.0 : 1.22 + m.k * 0.42; return { m, i, j: 0, pv: m.grand ? 3 : 1, etat: "attend", R: [], v: 0, tc: 0, q: this.o.naitre("monstre", { x, z, y: this.ch.sol(x, z), cap: Math.PI, taille, ampleur: 1 }) }; });
  }
  nom(o) { const c = this.plan.casses[o.m.suite[o.j]]; return c ? c.n : o.j ? null : o.m.tente; }
  get vivants() { return this.L.filter((o) => o.etat !== "fini" && o.etat !== "battu"); }
  get restent() { return this.L.filter((o) => !["fini", "battu", "fuit"].includes(o.etat)).length; }
  get finie() { return this.L.every((o) => o.etat === "fini" || o.ecarte || (o.etat === "battu" && o.tb > 0.5)); }
  // au départ de la rive, chacun prend son côté du pré : une meute large, pas une file
  aller(o, x, z) { const q = o.q; o.R = null; if (q.z > 22 && z < 14 && !o.large) { o.large = 1; const [a, b] = this.libre(RIVE[0] + ((o.i * 0.618) % 1 - 0.5) * 13 + (x - RIVE[0]) * 0.2, 17 + ((o.i * 0.377) % 1) * 4), R = this.ch.aller(q.x, q.z, a, b); if (!R.coupe) o.R = [...R, ...this.ch.aller(a, b, x, z)]; } o.R ||= this.ch.aller(q.x, q.z, x, z); o.L = o.R.reduce(([l, a, b], [c, d]) => [l + loin(a, b, c, d), c, d], [0, o.q.x, o.q.z])[0]; }
  // vers le bâtiment suivant : la place libre la plus proche de l'endroit qui cèdera
  viser(o) {
    // droit dans le piège
    const piege = o.m.piege ?? o.m.detour; if (piege !== undefined) { const p = this.plan.pieges[piege]; if (!p.fait) { const [x, z] = this.libre(p.ou[0] + (o.m.k - 0.5) * 2.4, p.ou[1] + 0.9); o.n = null; o.etat = "court"; this.aller(o, x, z); o.va = 8.4; return; } if (o.m.piege !== undefined) o.m.meurt = this.t; }
    const n = this.nom(o); if (o.place) o.place.o = null; o.place = null; if (!n) return this.fuir(o); const c = this.plan.casses[o.m.suite[o.j]], P = this.places[n].filter((p) => !p.o || p.o.etat === "battu" || p.o.etat === "fini"), sien = o.m.casse.includes(o.m.suite[o.j]), p = P[sien ? 0 : Math.min(P.length - 1, 2 + (o.i % 3))] || this.places[n][o.i % this.places[n].length]; if (!p) return this.fuir(o); p.o = o; o.place = p; o.n = n; o.etat = "court"; this.aller(o, p.x, p.z); o.tc = 0; o.va = Math.min(12, Math.max(6.5, c ? o.L / Math.max(0.4, c.t - FRAPPE - o.m.k * 0.35 - this.t) : 7));
  }
  // la forêt la plus proche, d'un côté ou de l'autre. Celui qui traînait loin du dernier bâtiment s'en va de son côté, on ne l'attend pas
  fuir(o) { const D = this.plan.casses.at(-1), T = D && this.places[D.n]?.[0]; o.ecarte = !!T && loin(o.q.x, o.q.z, T.x, T.z) > 13; if (!o.ecarte) this.jeu.fuite(o); if (o.place) o.place.o = null; o.place = null; o.etat = "fuit"; o.n = null; const s = o.q.x > 1 ? 1 : -1, [x, z] = this.libre(s * 25, o.q.z - 2 + ((o.i * 0.618) % 1 - 0.5) * 9); this.aller(o, x, z); o.va = 9 + o.m.k * 1.6; o.tc = 0; o.cri = 0.3 + o.m.k * 0.2; }
  // jeu : ce qui répond dans le village (vague.mjs) : surgit(o), pas(o), coup(o), casser(n, o), tirer(o, battu), pieger(n, L), fuite(o)
  avance(dt, jeu) {
    this.jeu = jeu; const t = (this.t += dt); for (const o of this.L) {
      const q = o.q; if (o.etat === "fini") continue; if (o.etat === "attend") { if (t < o.m.part) continue; this.viser(o); jeu.surgit(o); } q.presence = Math.min(1, q.presence + dt / 0.22);
      if (o.etat === "battu") { o.tb += dt; q.eclat = o.tb < 0.05 ? 1 : Math.max(0.35, 1 - (o.tb - 0.05) / 0.2); q.defait = lisse(0.05, 0.42, o.tb); q.x += o.rx * dt; q.z += o.rz * dt; o.rx *= Math.exp(-dt * 6); o.rz *= Math.exp(-dt * 6); if (o.tb > 0.44) { q.defait = 1; o.etat = "fini"; } continue; }
      q.eclat = Math.max(0, q.eclat - dt / 0.15);
      if (o.etat === "frappe") { this.frapper(o, dt, jeu); continue; }
      // pris dans un piège : il trébuche, se débat un instant, puis s'évapore
      if (o.etat === "pris") { o.tr += dt; if (o.tr > 0) { const x = q.x + o.rx * dt, z = q.z + o.rz * dt; if (!this.ch.ferme(x, z)) { q.x = x; q.z = z; } o.rx *= Math.exp(-dt * 6); o.rz *= Math.exp(-dt * 6); q.ampleur *= Math.exp(-dt * 12); q.coup = 0.1 + Math.abs(Math.sin(o.tr * 9)) * 0.22; q.eclat = Math.max(q.eclat, 0.15 + o.tr * 0.7); } if (o.tr > 0.5) { o.etat = "battu"; o.tb = 0; jeu.evaporer(o); } continue; }
      // surpris par un piège : il est jeté en arrière, puis repart
      if (o.etat === "recule") { o.tr += dt; const x = q.x + o.rx * dt, z = q.z + o.rz * dt; if (!this.ch.ferme(x, z)) { q.x = x; q.z = z; } o.rx *= Math.exp(-dt * 5); o.rz *= Math.exp(-dt * 5); q.ampleur *= Math.exp(-dt * 12); q.coup = o.tr < 0.5 ? 0.12 + o.tr * 0.35 : 0; if (o.tr > 0.6) { o.v = 0; this.viser(o); } continue; }
      if (t > this.plan.fuite && o.etat !== "fuit" && o.m.meurt === null && !this.plan.casses.some((c) => !c.fait)) this.fuir(o);
      // plus rien à casser : il se redresse, griffes en l'air, puis file
      if (o.etat === "fuit" && o.cri > 0) { o.cri -= dt; q.ampleur *= Math.exp(-dt * 14); q.coup = Math.min(0.3, q.coup > 0.3 ? 0.3 : q.coup + dt * 2.2); if (o.cri <= 0) o.v = 2; continue; }
      const pas = Math.floor(q.pas * 2); this.courir(o, dt); if (Math.floor(q.pas * 2) > pas) jeu.pas(o); if (o.etat === "fuit") { if (Math.abs(q.x) > FORET || !o.R.length) o.part = 1; if (o.part) { q.presence -= dt / 0.22 + dt / 0.4; if (q.presence <= 0) o.etat = "fini"; } } else if (!o.R.length && (o.n || o.place)) { o.etat = "frappe"; o.tc = COUP * 0.08 * (o.i % 3); }
    }
    this.pousser(dt); this.pieger(jeu);
    // la tour : chacun son moment, prévu d'avance
    for (const o of this.L) if (o.m.meurt !== null && !o.vise && t > o.m.meurt - (o.pv - 1) * 0.55 && o.q.presence > 0.6 && ["court", "frappe", "fuit"].includes(o.etat) && t > this.dernier + 0.13) { this.dernier = t; if (o.pv > 1) { o.pv--; o.q.eclat = 0.8; jeu.tirer(o, false); } else { o.vise = 1; this.battre(o, jeu); } break; }
  }
  // un piège se déclenche quand les premiers y sont : ceux qu'il bat trébuchent et s'évaporent l'un après l'autre, les voisins reculent
  pieger(jeu) {
    for (const [i, p] of this.plan.pieges.entries()) { if (p.fait) continue; const la = (o, r) => ["court", "recule"].includes(o.etat) && loin(o.q.x, o.q.z, ...p.ou) < r, V = this.L.filter((o) => o.m.piege === i); if (p.t0 === undefined) { if (this.L.some((o) => la(o, 1.7))) p.t0 = this.t; else continue; } if (this.t < p.t0 + 0.35 && !V.every((o) => la(o, 3.4))) continue;
      p.fait = true; p.quand = this.t; const pris = V.filter((o) => la(o, 6)); pris.forEach((o, k) => { o.etat = "pris"; o.tr = -k * 0.09; o.q.eclat = 0.6; const a = Math.atan2(o.q.x - p.ou[0], o.q.z - p.ou[1]); o.rx = Math.sin(a) * 5; o.rz = Math.cos(a) * 5; }); for (const o of V) if (!pris.includes(o)) o.m.meurt = this.t + 0.2;
      for (const o of this.L) if (o.m.piege !== i && la(o, 5)) { const a = Math.atan2(o.q.x - p.ou[0], o.q.z - p.ou[1]); if (o.place) o.place.o = null; o.place = null; o.etat = "recule"; o.tr = 0; o.q.eclat = 0.55; o.rx = Math.sin(a) * 6; o.rz = Math.cos(a) * 6; } jeu.pieger(p.n, pris); }
  }
  battre(o, jeu) { o.etat = "battu"; o.tb = 0; o.rx = -Math.sin(o.q.cap) * 2.2; o.rz = -Math.cos(o.q.cap) * 2.2; if (o.place) o.place.o = null; o.place = null; jeu.tirer(o, true); }
  // il frappe sans s'arrêter. Le bâtiment cède sous un coup de celui qui doit le casser (ou d'un autre, s'il n'est pas arrivé), jamais tout seul. Si la tour doit battre le coupable, c'est juste après, sous nos yeux
  frapper(o, dt, jeu) {
    const q = o.q, c = this.plan.casses[o.m.suite[o.j]], a = Math.atan2(o.place.mur[0] - q.x, o.place.mur[1] - q.z), av = o.tc % COUP; q.cap += borne(a - q.cap) * Math.min(1, dt * 14); q.ampleur *= Math.exp(-dt * 14); if (c?.fait) { if (o.m.apres === o.m.suite[o.j]) { if (o.m.meurt === null) o.m.meurt = this.t + 0.05; } else { q.coup = 0; o.j++; return this.viser(o); } }
    o.tc += dt; q.coup = Math.max(0.001, (o.tc % COUP) / COUP); if (av < CONTACT * COUP && o.tc % COUP >= CONTACT * COUP) { jeu.coup(o); if (c && !c.fait && this.t >= c.t - 0.18 && this.fait === o.m.suite[o.j] && (o.m.casse.includes(this.fait) ? o.place.pres || this.t > c.t + 1 : o.m.meurt === null && o.place.pres && this.t > c.t + 1)) { c.fait = true; const j = this.fait++; jeu.casser(c.n, o); let k = 0; for (const b of this.L) if (b.m.apres === j) b.m.meurt = this.t + 0.42 + k++ * 0.17 + (b.pv - 1) * 0.55; } }
  }
  courir(o, dt) {
    const q = o.q, ch = this.ch; q.coup = Math.max(0, q.coup - dt * 5); q.ampleur += (1 - q.ampleur) * Math.min(1, dt * 9); let reste = 0; while (o.R.length && (reste = loin(o.R[0][0], o.R[0][1], q.x, q.z)) < (o.R.length > 1 ? (ch.vue([q.x, q.z], o.R[1]) ? 0.9 : 0.1) : 0.12)) o.R.shift(); if (!o.R.length) return;
    const [x, z] = o.R[0], a = Math.atan2(x - q.x, z - q.z), fin = o.R.length === 1 && o.etat === "court", d = borne(a - q.cap); q.cap += Math.sign(d) * Math.min(Math.abs(d), dt * 11); o.v += (o.va * (fin ? Math.min(1, 0.45 + reste * 0.35) : 1) * Math.max(0.45, 1 - Math.abs(d) * 0.35) - o.v) * Math.min(1, dt * 9);
    const l = Math.min(o.v * dt, reste); let X = q.x + Math.sin(a) * l, Z = q.z + Math.cos(a) * l;
    // poussé hors de son chemin, il longe ce qui gêne au lieu de le traverser ; s'il n'avance plus, il cherche une autre route
    if (ch.ferme(X, Z) && !ch.ferme(q.x, q.z)) { if (!ch.ferme(X, q.z) && Math.abs(X - q.x) > l * 0.2) Z = q.z; else if (!ch.ferme(q.x, Z) && Math.abs(Z - q.z) > l * 0.2) X = q.x; else { X = q.x; Z = q.z; } if ((o.gene = (o.gene || 0) + dt) > 0.12) { o.gene = 0; const [u, v] = o.R.at(-1); o.R = ch.aller(q.x, q.z, u, v); } }
    q.x = X; q.z = Z; q.pas += l / (PAS * q.taille); q.y += (ch.sol(q.x, q.z) - q.y) * Math.min(1, dt * 14);
  }
  // deux monstres ne se marchent pas dedans : ils se poussent, sans entrer dans un mur
  pousser(dt) { const L = this.L.filter((o) => ["court", "fuit", "frappe", "recule", "pris"].includes(o.etat)); for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k], dx = a.q.x - b.q.x, dz = a.q.z - b.q.z, d = Math.hypot(dx, dz) || 0.01, r = (a.q.taille + b.q.taille) * 0.56; if (d > r) continue; const l = Math.min(r - d, dt * 7) * 0.5; for (const [o, s] of [[a, 1], [b, -1]]) { if (o.etat === "frappe") continue; const x = o.q.x + (dx / d) * l * s, z = o.q.z + (dz / d) * l * s; if (!this.ch.ferme(x, z)) { o.q.x = x; o.q.z = z; } } } }
}
