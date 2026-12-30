// Les monstres d'une attaque : ils sortent du brouillard en courant, vont droit sur un bâtiment et le frappent. Battus, ils partent en fumée ; sinon ils passent au suivant, se retrouvent à la lisière, se retournent un instant, et la forêt les avale. Qui fait quoi vient du plan (attaque.mjs), à quoi ils ressemblent de monstres.mjs ; ici, seulement comment ils bougent.
import { LISIERE, RIVE, SORTES } from "./attaque.mjs";
const borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), loin = (a, b, c, d) => Math.hypot(a - c, b - d), FORET = 22.4, presse = ({ sorte, hate = 1 }) => { const s = SORTES[sorte]; return { ...s, vite: s.vite * hate, vif: s.vif * hate, cogne: s.cogne / hate }; }, PRESENT = ["court", "attente", "fuit", "frappe", "recule", "pris"];
export class Horde {
  constructor(monstres, ch) { this.o = monstres; this.ch = ch; this.L = []; this.coins = {}; }
  // les cases d'où l'on peut marcher jusqu'à la place : pas un bout de rive fermé par les barques et les roseaux
  relier() { const ch = this.ch, { nx, nz } = ch.d, ok = (this.ok = new Uint8Array(nx * nz)), [i0, j0] = ch.case(0.5, 18), F = [[i0, j0]]; ok[j0 * nx + i0] = 1; while (F.length) { const [i, j] = F.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (j + b) * nx + i + a; if (ch.libre(i + a, j + b) && !ok[n]) { ok[n] = 1; F.push([i + a, j + b]); } } } }
  libre(x, z) { const c = this.ch.case(x, z, (k) => this.ok[k]); return c ? [this.ch.X(c[0]), this.ch.Z(c[1])] : [x, z]; }
  // où l'on se met pour frapper un bâtiment : à portée de griffes de ses murs, du côté du toit qui cèdera, et plutôt sur le côté : on les voit de profil, et non de dos
  autour(n, sorte) {
    if (this.coins[n + sorte]) return this.coins[n + sorte]; const { fichier, trou, z: z0 } = this.sites[n], ch = this.ch, D = this.o.portee(sorte).devant * SORTES[sorte].taille, E = D + 1, { x0, z0: w0, pas, nx } = ch.d, C = [], L = []; for (let i = 0; i < (ch.murs[fichier] || []).length; i += 2) for (let k = 0; k < ch.murs[fichier][i + 1]; k++) { const q = ch.murs[fichier][i] + k; C.push([x0 + ((q % nx) + 0.5) * pas, w0 + (Math.floor(q / nx) + 0.5) * pas]); } if (!C.length) return [];
    const X = C.map((c) => c[0]), Z = C.map((c) => c[1]), X0 = Math.min(...X), X1 = Math.max(...X), Z0 = Math.min(...Z), Z1 = Math.max(...Z); for (let x = X0 - E; x <= X1 + E; x += pas) for (let z = Z0 - E; z <= Z1 + E; z += pas) { const i = Math.floor((x - x0) / pas), j = Math.floor((z - w0) / pas); if (!this.ok[j * nx + i]) continue; let d = 9, m = null; for (const c of C) { const e = loin(x, z, c[0], c[1]); if (e < d) { d = e; m = c; } } if (d > D - 0.45 && d < D + 0.3 && !(x > X0 + 0.4 && x < X1 - 0.4 && z > Z0 + 0.4 && z < Z1 - 0.4)) L.push({ x, z, mur: m, pres: loin(x, z, trou[0], trou[2]) < 5.4 + D * 0.8, c: loin(m[0], m[1], trou[0], trou[2]) + (z > z0 + 1 ? 4 : 0) + 2.2 * Math.max(0, (m[1] - z) / d) ** 2 + Math.abs(d - D + 0.1) }); }
    L.sort((a, b) => a.c - b.c); const P = [], l = SORTES[sorte].large * 1.8; for (const q of L) if (P.length < 14 && !P.some((p) => loin(p.x, p.z, q.x, q.z) < l)) P.push(q); return (this.coins[n + sorte] = P);
  }
  // la place libre la plus proche de l'endroit qui cèdera ; rang : plus loin, pour celui qui ne fait qu'aider
  prendre(o, n, rang) { const P = n === "place" ? this.cercle : this.autour(n, o.m.sorte), r = SORTES[o.m.sorte].large, L = P.filter((p) => !this.L.some((b) => b !== o && b.place && ["court", "frappe", "recule"].includes(b.etat) && loin(b.place.x, b.place.z, p.x, p.z) < (r + SORTES[b.m.sorte].large) * 0.9)); return L[Math.min(L.length - 1, rang)] || P[o.i % P.length]; }
  // sites : { nom: { fichier, trou: [x, y, z], z } } pour tous les bâtiments visés. Rend, pour le plan, où l'on frappe chacun, et la vraie longueur du chemin d'un endroit à l'autre
  reperer(sites) {
    this.relier(); this.sites = sites; this.coins = {}; const lieux = {}, R = {}; for (const n in sites) { const p = this.autour(n, "griffu")[0]; lieux[n] = p ? [p.x, p.z] : [sites[n].trou[0], sites[n].trou[2]]; }
    return { lieux, route: (a, b) => (R[a.join() + b.join()] ??= this.ch.aller(...this.libre(...a), ...this.libre(...b)).reduce(([l, x, z], [u, v]) => [l + loin(x, z, u, v), u, v], [0, ...a])[0]) };
  }
  lancer(plan) {
    this.plan = plan; const sites = this.sites; this.t = 0; this.fait = 0; this.dernier = 0; this.o.vider(); this.L = [];
    // la place : quand il n'y a rien à casser, ils courent vers le feu
    this.cercle = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, [x, z] = this.libre(Math.sin(a) * 3.8, 1 + Math.cos(a) * 3.8); return { x, z, mur: [0, 0], pres: true, c: i }; });
    // la lisière la plus proche du dernier bâtiment : ils s'y retrouvent, côte à côte, sur deux rangs
    const dz = plan.bord[1]; this.cote = Math.sign(plan.bord[0]); this.bord = []; for (let i = 0; i < 40 && this.bord.length < plan.fuient; i++) { const k = Math.ceil(i / 4) * (i % 4 < 2 ? 1 : -1), [x, z] = this.libre(this.cote * (LISIERE - (i % 2) * 2.4 - Math.abs(k) * 0.25), dz + k * 2.3 + (i % 2) * 1.1); if (!this.bord.some((b) => loin(b[0], b[1], x, z) < 1.7)) this.bord.push([x, z]); } const m = this.bord.slice(0, 12); this.milieu = m.length ? [0, 1].map((k) => m.reduce((a, b) => a + b[k], 0) / m.length) : [this.cote * 17.5, dz];
    const X = []; this.L = plan.M.map((m, i) => { const vers = this.nom({ m, j: 0 }), bx = sites[vers]?.trou[0] || 0, r = SORTES[m.sorte].large; let x = RIVE[0] + Math.max(-5, Math.min(5, bx * 0.35)) + ((i * 0.618) % 1 - 0.5) * 10, z = RIVE[1] + ((i * 0.377) % 1) * 2.4; [x, z] = this.libre(x, z); for (let k = 0; k < 16 && X.some((q) => loin(q[0], q[1], x, z) < (r + q[3]) * 0.9 && Math.abs(q[2] - m.part) < 0.6); k++) [x, z] = this.libre(RIVE[0] + ((k * 0.618 + m.k) % 1 - 0.5) * 13, RIVE[1] - 2 + ((k * 0.377 + m.k) % 1) * 4.6); X.push([x, z, m.part, r]);
      return { m, i, j: 0, pv: m.grand ? 3 : 1, s: presse(m), haut: this.o.F[m.sorte].haut * SORTES[m.sorte].taille, etat: "attend", R: [], v: 0, tc: 0, q: { x, z, y: this.ch.sol(x, z), cap: Math.PI, taille: SORTES[m.sorte].taille * (m.grand ? 1 : 0.94 + m.k * 0.14), presence: 0 } }; });
  }
  nom(o) { const c = this.plan.casses[o.m.suite[o.j]]; return c ? c.n : o.j || this.plan.casses.length ? null : o.m.tente; }
  get vivants() { return this.L.filter((o) => o.etat !== "fini" && o.etat !== "battu"); }
  get restent() { return this.L.filter((o) => !["fini", "battu", "fuit"].includes(o.etat)).length; }
  get finie() { return this.L.every((o) => o.etat === "fini" || o.ecarte || (o.etat === "battu" && o.tb > 0.75)); }
  // au départ de la rive, chacun prend son côté du pré : une meute large, pas une file
  aller(o, x, z) { const q = o.q; o.R = null; if (q.z > 22 && z < 14 && !o.large) { o.large = 1; const [a, b] = this.libre(RIVE[0] + ((o.i * 0.618) % 1 - 0.5) * 14 + (x - RIVE[0]) * 0.2, 17 + ((o.i * 0.377) % 1) * 4), R = this.ch.aller(q.x, q.z, a, b); if (!R.coupe) o.R = [...R, ...this.ch.aller(a, b, x, z)]; } o.R ||= this.ch.aller(q.x, q.z, x, z); o.L = o.R.reduce(([l, a, b], [c, d]) => [l + loin(a, b, c, d), c, d], [0, o.q.x, o.q.z])[0]; o.etat = "court"; o.tc = 0; this.o.jouer(q, "course", { fondu: 0.12 }); }
  // vers le bâtiment suivant
  viser(o) {
    // droit dans le piège
    const piege = o.m.piege ?? o.m.detour; if (piege !== undefined) { const p = this.plan.pieges[piege]; if (!p.fait) { const [x, z] = this.libre(p.ou[0] + (o.m.k - 0.5) * 2.4, p.ou[1] + 0.9); o.n = null; o.place = null; this.aller(o, x, z); o.va = Math.min(8.4, o.s.vite); return; } if (o.m.piege !== undefined) o.m.meurt = this.t; }
    const n = this.nom(o); o.place = null; if (!n) return this.rejoindre(o); const c = this.plan.casses[o.m.suite[o.j]], p = this.prendre(o, n, o.m.casse.includes(o.m.suite[o.j]) ? 0 : 1 + (o.i % 3)); if (!p) return this.rejoindre(o); o.place = p; o.n = n; this.aller(o, p.x, p.z); o.va = o.s.vite * 0.8; if (c) this.presser(o);
  }
  // il règle sa course sur le moment où son bâtiment doit céder : ni à attendre devant, ni en retard
  presser(o) { const c = this.plan.casses[o.m.suite[o.j]]; if (!c) return; let l = 0, x = o.q.x, z = o.q.z; for (const [u, v] of o.R) { l += loin(x, z, u, v); x = u; z = v; } o.va = Math.min(o.s.vite * 1.3, Math.max(o.s.vite * 0.55, (l + 0.8) / Math.max(0.2, c.t - o.s.cogne - this.t - 0.15))); }
  // un seul monstre pour tout un village : on ne le regarde pas traverser, l'image coupe et le voilà qui arrive. Vrai tant qu'il court sans se presser
  // Quand on regarde encore ailleurs, il passe hors de l'image ; sinon il attend que ce soit son tour
  couper(o) {
    const { saut } = o.m, j = o.m.suite[o.j], c = this.plan.casses[j]; if (!saut || !c || o.saute === j || !o.m.casse.includes(j)) return false; let l = 0, x = o.q.x, z = o.q.z; for (const [u, v] of o.R) { l += loin(x, z, u, v); x = u; z = v; } if (l < saut + 1.5) { o.saute = j; return false; } o.va = o.s.vite;
    if (this.t < c.t - o.s.cogne - saut / o.s.vite - 0.1) return true; let k = o.R.length - 1, r = saut; for (; k > 0; k--) { const d = loin(...o.R[k], ...o.R[k - 1]); if (d >= r) break; r -= d; } const b = o.R[k], a = k ? o.R[k - 1] : [o.q.x, o.q.z], d = loin(...a, ...b) || 1, X = b[0] + ((a[0] - b[0]) * r) / d, Z = b[1] + ((a[1] - b[1]) * r) / d, tour = this.fait === j; if (!tour && (this.jeu.voit(o.q.x, o.q.z) || this.jeu.voit(X, Z))) return true;
    o.saute = j; Object.assign(o.q, { x: X, z: Z, y: this.ch.sol(X, Z), cap: Math.atan2(b[0] - X, b[1] - Z) }); o.R = o.R.slice(k); o.v = o.s.vite; if (tour) this.jeu.coupe(c.n); return false;
  }
  // plus rien à casser pour lui : il va attendre les autres à la lisière. Trop loin pour y être à temps, il s'en va de son côté, on ne l'attend pas
  rejoindre(o) { const D = this.plan.casses.at(-1), b = this.bord.find((q) => !q.o); o.n = null; o.place = null; if (!D || !b || loin(o.q.x, o.q.z, b[0], b[1]) / o.s.vite > this.plan.fuite + 0.7 - this.t) return this.fuir(o, true); this.aller(o, b[0], b[1]); if (o.L / (o.s.vite * 1.05) > this.plan.fuite + 0.35 - this.t) return this.fuir(o, true); b.o = o; o.coin = b; o.va = o.s.vite * 1.05; }
  // la forêt la plus proche, d'un côté ou de l'autre
  fuir(o, seul) { o.ecarte = !!seul && this.plan.casses.length > 0; if (!o.ecarte) this.jeu.fuite(o); o.place = null; o.n = null; const s = o.coin ? this.cote : o.q.x > 1 ? 1 : -1, [x, z] = this.libre(s * 27, o.q.z + ((o.i * 0.618) % 1 - 0.5) * 5); this.aller(o, x, z); o.etat = "fuit"; this.o.jouer(o.q, "fuite", { fondu: 0.1 }); o.va = o.s.vite * 1.1; }
  // jeu : ce qui répond dans le village (vague.mjs) : surgit(o), pas(o), coup(o, ou, premier), casser(n, o), tirer(o, battu), evaporer(o), pieger(n, L), retourne(o), fuite(o)
  avance(dt, jeu) {
    this.jeu = jeu; const t = (this.t += dt), P = this.plan; for (const o of this.L) {
      if (o.etat === "fini") continue; if (o.etat === "attend") { if (t < o.m.part) continue; o.q = this.o.naitre(o.m.sorte, { ...o.q, graine: o.m.k }); this.viser(o); jeu.surgit(o); } const q = o.q; if (o.etat !== "fuit") q.presence = Math.min(1, q.presence + dt / 0.25);
      if (o.etat === "battu") { o.tb += dt; this.jeter(o, dt); if (o.tb > 0.17 && !o.fume) { o.fume = 1; this.o.evaporer(q); jeu.evaporer(o); } if (o.tb > 1.12) o.etat = "fini"; continue; }
      if (o.etat === "frappe") { this.frapper(o, dt); continue; }
      // pris dans un piège : il trébuche, se débat un instant, puis part en fumée
      if (o.etat === "pris") { o.tr += dt; if (o.tr > 0) { if (!o.crie) { o.crie = 1; this.o.jouer(q, "touche", { fondu: 0.05 }); } this.jeter(o, dt); } if (o.tr > 0.42) { o.etat = "battu"; o.tb = 0.17; } continue; }
      // surpris par un piège : il est jeté en arrière, puis repart
      if (o.etat === "recule") { o.tr += dt; this.jeter(o, dt); if (o.tr > 0.6) { o.v = 0; this.viser(o); } continue; }
      // à la lisière : il regarde le village, attend le dernier, ses yeux s'allument, puis il file
      if (o.etat === "attente") { const a = Math.atan2(-this.cote, -0.55); q.cap += borne(a - q.cap) * Math.min(1, dt * 9); if (t > P.fuite && !P.casses.some((c) => !c.fait)) { o.tc += dt; if (!o.crie) { o.crie = 1; jeu.retourne(o); } if (o.tc > 0.72 + o.m.k * 0.12) this.fuir(o); } continue; }
      if (t > P.fuite && o.etat === "court" && o.m.meurt === null && !o.coin && !P.casses.some((c) => !c.fait)) this.rejoindre(o);
      // ce bâtiment-là vient de céder sans lui : il court au suivant
      if (o.etat === "court" && o.n && P.casses[o.m.suite[o.j]]?.fait && o.m.apres !== o.m.suite[o.j]) { o.j++; this.viser(o); }
      if (o.etat === "court" && o.n) this.couper(o) || this.presser(o);
      if (this.courir(o, dt)) jeu.pas(o);
      if (o.etat === "fuit") { if (Math.abs(q.x) > (o.ecarte ? LISIERE : FORET) || !o.R.length) o.part = 1; if (o.part) { q.presence -= dt / 0.28 + dt / 1.1; if (q.presence <= 0) { q.fini = true; o.etat = "fini"; } } }
      else if (!o.R.length) { if (o.place) { o.etat = "frappe"; o.tc = 0; } else if (o.coin) { if (t > P.fuite + 0.5) this.fuir(o); else { o.etat = "attente"; o.tc = 0; this.o.jouer(q, "debout", { fondu: 0.2 }); } } }
    }
    this.pousser(dt); this.pieger(jeu);
    // la tour : chacun son moment, prévu d'avance
    for (const o of this.L) if (o.m.meurt !== null && !o.vise && t > o.m.meurt - (o.pv - 1) * 0.55 && o.q.presence > 0.6 && ["court", "frappe"].includes(o.etat) && t > this.dernier + 0.13) { this.dernier = t; if (o.pv > 1) { o.pv--; o.q.coup = 1; jeu.tirer(o, false); } else { o.vise = 1; this.battre(o, jeu); } break; }
    this.o.avance(dt); for (const o of this.L) if (o.etat === "attente" && o.tc > 0) o.q.presence = 1 + Math.min(1.1, o.tc * 5);                       // plus que présents : leurs yeux s'allument (monstres.mjs)
  }
  // projeté : il glisse en arrière, sans traverser un mur
  jeter(o, dt) { const q = o.q, x = q.x + o.rx * dt, z = q.z + o.rz * dt; if (!this.ch.ferme(x, z)) { q.x = x; q.z = z; } o.rx *= Math.exp(-dt * 6); o.rz *= Math.exp(-dt * 6); }
  // un piège se déclenche quand les premiers y sont : ceux qu'il bat trébuchent et partent en fumée l'un après l'autre, les voisins reculent
  pieger(jeu) {
    // celui qui court vers un autre piège ne se laisse pas arrêter par celui-ci
    const attendu = (o) => { const q = this.plan.pieges[o.m.piege ?? o.m.detour]; return q && !q.fait; };
    for (const [i, p] of this.plan.pieges.entries()) { if (p.fait) continue; const la = (o, r) => ["court", "recule"].includes(o.etat) && loin(o.q.x, o.q.z, ...p.ou) < r, V = this.L.filter((o) => o.m.piege === i); if (p.t0 === undefined) { if (this.L.some((o) => la(o, 1.7))) p.t0 = this.t; else continue; } if (this.t < p.t0 + 0.9 && !V.every((o) => la(o, this.t < p.t0 + 0.35 ? 3.4 : 6))) continue; const R = (o) => loin(o.q.x, o.q.z, ...p.ou);
      p.fait = true; p.quand = this.t; const vers = (o, f) => { const a = Math.atan2(o.q.x - p.ou[0], o.q.z - p.ou[1]); o.rx = Math.sin(a) * f; o.rz = Math.cos(a) * f; }, pris = V.filter((o) => la(o, 8)).sort((a, b) => R(a) - R(b)); pris.forEach((o, k) => { o.etat = "pris"; o.tr = -k * 0.09; vers(o, 5); }); for (const o of V) if (!pris.includes(o)) o.m.meurt = this.t + 0.2;
      for (const o of this.L) if (o.m.piege !== i && la(o, 5) && !attendu(o)) { o.place = null; o.etat = "recule"; o.tr = 0; vers(o, 7); this.o.jouer(o.q, "touche", { fondu: 0.05 }); } jeu.pieger(p.n, pris); }
  }
  // la lumière le frappe : il recule d'un coup, puis part en fumée
  battre(o, jeu) { o.etat = "battu"; o.tb = 0; o.rx = -Math.sin(o.q.cap) * 5; o.rz = -Math.cos(o.q.cap) * 5; o.place = null; this.o.jouer(o.q, "touche", { fondu: 0.04, vitesse: 1.4 }); jeu.tirer(o, true); }
  // il frappe sans s'arrêter
  frapper(o, dt) {
    const q = o.q, c = this.plan.casses[o.m.suite[o.j]], a = Math.atan2(o.place.mur[0] - q.x, o.place.mur[1] - q.z); q.cap += borne(a - q.cap) * Math.min(1, dt * 14); if (c?.fait) { if (o.m.apres === o.m.suite[o.j]) { if (o.m.meurt === null) o.m.meurt = this.t + 0.05; } else if (q.geste !== "frappe" || q.t > 0.75 * this.o.portee(q.nom).dure) { o.j++; return this.viser(o); } }
    if (q.geste !== "frappe") this.o.jouer(q, "frappe", { fondu: 0.08, vitesse: o.s.vif, choc: (ou) => this.choc(o, ou) }); o.tc += dt;
  }
  // un coup porte. Le bâtiment cède sous un coup de celui qui doit le casser (ou d'un autre, s'il n'est pas arrivé), jamais tout seul. Si la tour doit battre le coupable, c'est juste après, sous nos yeux
  choc(o, ou) {
    if (o.etat !== "frappe") return; const j = o.m.suite[o.j], c = this.plan.casses[j], sien = o.m.casse.includes(j), dure = this.o.portee(o.m.sorte).dure / o.s.vif; this.jeu.coup(o, ou, sien && !c.fait);
    if (!c || c.fait || this.fait !== j || this.t < c.t - Math.min(0.5, dure * 0.5) || !(sien ? o.place.pres || this.t > c.t + 0.3 : o.m.meurt === null && o.place.pres && this.t > c.t + 0.35)) return;
    c.fait = true; this.fait++; this.jeu.casser(c.n, o); let k = 0; for (const b of this.L) if (b.m.apres === j) b.m.meurt = this.t + 0.42 + k++ * 0.17 + (b.pv - 1) * 0.55;
  }
  // vrai quand une patte touche le sol
  courir(o, dt) {
    const q = o.q, ch = this.ch; let reste = 0; while (o.R.length && (reste = loin(o.R[0][0], o.R[0][1], q.x, q.z)) < (o.R.length > 1 ? (ch.vue([q.x, q.z], o.R[1]) ? 0.9 : 0.1) : 0.12)) o.R.shift(); if (!o.R.length) return false;
    const [x, z] = o.R[0], a = Math.atan2(x - q.x, z - q.z), fin = o.R.length === 1 && o.etat === "court", d = borne(a - q.cap); q.cap += Math.sign(d) * Math.min(Math.abs(d), dt * (o.m.grand ? 5 : 11)); o.v += (o.va * (fin ? Math.min(1, 0.45 + reste * 0.35) : 1) * Math.max(0.45, 1 - Math.abs(d) * 0.35) - o.v) * Math.min(1, dt * 9);
    const l = Math.min(o.v * dt, reste); let X = q.x + Math.sin(a) * l, Z = q.z + Math.cos(a) * l;
    // poussé hors de son chemin, il longe ce qui gêne au lieu de le traverser ; s'il n'avance plus, il cherche une autre route
    if (ch.ferme(X, Z) && !ch.ferme(q.x, q.z)) { if (!ch.ferme(X, q.z) && Math.abs(X - q.x) > l * 0.2) Z = q.z; else if (!ch.ferme(q.x, Z) && Math.abs(Z - q.z) > l * 0.2) X = q.x; else { X = q.x; Z = q.z; } if ((o.gene = (o.gene || 0) + dt) > 0.12) { o.gene = 0; const [u, v] = o.R.at(-1); o.R = ch.aller(q.x, q.z, u, v); } }
    const av = Math.floor(q.pas * 2); q.x = X; q.z = Z; this.o.marche(q, l); q.y += (ch.sol(q.x, q.z) - q.y) * Math.min(1, dt * 14); return Math.floor(q.pas * 2) > av;
  }
  // deux monstres ne se marchent pas dedans : ils se poussent, sans entrer dans un mur ; le géant ne se laisse pas pousser
  pousser(dt) { const L = this.L.filter((o) => PRESENT.includes(o.etat)); for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k], dx = a.q.x - b.q.x, dz = a.q.z - b.q.z, d = Math.hypot(dx, dz) || 0.01, r = (a.s.large + b.s.large) * 0.95; if (d > r) continue; const l = Math.min(r - d, dt * 7), pese = (o) => (o.m.grand ? 0.06 : 1), S = pese(a) + pese(b); for (const [o, s] of [[a, 1], [b, -1]]) { if (o.etat === "frappe" || o.etat === "attente") continue; const p = (l * pese(o)) / S, x = o.q.x + (dx / d) * p * s, z = o.q.z + (dz / d) * p * s; if (!this.ch.ferme(x, z)) { o.q.x = x; o.q.z = z; } } } }
}
