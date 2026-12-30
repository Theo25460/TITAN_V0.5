// Les monstres d'une attaque : par petits groupes, ils sortent du brouillard du lac ou d'entre les arbres, vont droit sur un bâtiment et le frappent. Battus, ils partent en fumée ; sinon ils filent dans la forêt. Les derniers se retournent un instant à la lisière. Qui fait quoi vient du plan (attaque.mjs), à quoi ils ressemblent de monstres.mjs ; ici, seulement comment ils bougent.
// Jamais plus de cinq vivants à la fois (A_LA_FOIS) : personne ne sort tant qu'il n'y a pas de place, et un groupe attend que le bâtiment du précédent ait cédé.
import { A_LA_FOIS, LISIERE, RESTENT, RIVE, SORTES, sorties } from "./attaque.mjs";
const borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), loin = (a, b, c, d) => Math.hypot(a - c, b - d), FORET = 22.4, presse = ({ sorte, hate = 1 }) => { const s = SORTES[sorte]; return { ...s, vite: s.vite * hate, vif: s.vif * hate, cogne: s.cogne / hate }; }, PRESENT = ["court", "attente", "fuit", "frappe", "recule", "pris"];
export class Horde {
  constructor(monstres, ch) { this.o = monstres; this.ch = ch; this.L = []; this.coins = {}; }
  // les cases d'où l'on peut marcher jusqu'à la place : pas un bout de rive fermé par les barques et les roseaux
  relier() { const ch = this.ch, { nx, nz } = ch.d, ok = (this.ok = new Uint8Array(nx * nz)), [i0, j0] = ch.case(0.5, 18), F = [[i0, j0]]; ok[j0 * nx + i0] = 1; while (F.length) { const [i, j] = F.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (j + b) * nx + i + a; if (ch.libre(i + a, j + b) && !ok[n]) { ok[n] = 1; F.push([i + a, j + b]); } } } }
  libre(x, z) { const c = this.ch.case(x, z, (k) => this.ok[k]); return c ? [this.ch.X(c[0]), this.ch.Z(c[1])] : [x, z]; }
  // où l'on se met pour frapper un bâtiment : à portée de griffes de ses murs, du côté du toit qui cèdera, et plutôt sur le côté : on les voit de profil, et non de dos
  autour(n, sorte) {
    if (this.coins[n + sorte]) return this.coins[n + sorte]; const { fichier, trou, z: z0 } = this.sites[n], ch = this.ch, D = this.o.portee(sorte).devant * SORTES[sorte].taille, E = D + 1, { x0, z0: w0, pas, nx } = ch.d, C = [], L = []; for (let i = 0; i < (ch.murs[fichier] || []).length; i += 2) for (let k = 0; k < ch.murs[fichier][i + 1]; k++) { const q = ch.murs[fichier][i] + k; C.push([x0 + ((q % nx) + 0.5) * pas, w0 + (Math.floor(q / nx) + 0.5) * pas]); } if (!C.length) return [];
    const X = C.map((c) => c[0]), Z = C.map((c) => c[1]), X0 = Math.min(...X), X1 = Math.max(...X), Z0 = Math.min(...Z), Z1 = Math.max(...Z); for (let x = X0 - E; x <= X1 + E; x += pas) for (let z = Z0 - E; z <= Z1 + E; z += pas) { const i = Math.floor((x - x0) / pas), j = Math.floor((z - w0) / pas); if (!this.ok[j * nx + i]) continue; let d = 9, m = null; for (const c of C) { const e = loin(x, z, c[0], c[1]); if (e < d) { d = e; m = c; } } if (d > D - 0.45 && d < D + 0.3 && !(x > X0 + 0.4 && x < X1 - 0.4 && z > Z0 + 0.4 && z < Z1 - 0.4)) L.push({ x, z, mur: m, pres: loin(x, z, trou[0], trou[2]) < 5.4 + D * 0.8, c: loin(m[0], m[1], trou[0], trou[2]) + (z > z0 + 1 ? 4 : 0) + 2.2 * Math.max(0, (m[1] - z) / d) ** 2 + Math.abs(d - D + 0.1) + (this.masque(x, z, n) ? 7 : 0) + (loin(x, z, trou[0], trou[2]) < 5.4 + D * 0.8 ? 0 : 7) }); }
    L.sort((a, b) => a.c - b.c); const P = [], l = SORTES[sorte].large * 1.8; for (const q of L) if (P.length < 14 && !P.some((p) => loin(p.x, p.z, q.x, q.z) < l)) P.push(q); return (this.coins[n + sorte] = P);
  }
  // caché, vu du sud, par un autre bâtiment plus haut que le regard : on ne verrait pas le coup
  masque(x, z, n) { for (const [m, x0, x1, z0, z1, h] of this.tours) if (m !== n && x > x0 - 0.8 && x < x1 + 0.8 && z > z0 + 0.6 && 0.8 + Math.max(0, z - z1) * 0.97 < h) return true; return false; }
  // la place libre la plus proche de l'endroit qui cèdera ; rang : plus loin, pour celui qui ne fait qu'aider
  prendre(o, n, rang) { const P = n === "place" ? this.cercle : this.autour(n, o.m.sorte), r = SORTES[o.m.sorte].large, L = P.filter((p) => !this.L.some((b) => b !== o && b.place && ["court", "frappe", "recule"].includes(b.etat) && loin(b.place.x, b.place.z, p.x, p.z) < (r + SORTES[b.m.sorte].large) * 0.9)); return L[Math.min(L.length - 1, rang)] || P[o.i % P.length]; }
  // sites : { nom: { fichier, trou: [x, y, z], z } } pour tous les bâtiments debout ; tours : [nom, x0, x1, z0, z1, hauteur], la place que prend chacun.
  // Chercher où l'on frappe et par où l'on vient prend du temps : on commence dès la fiche, un peu à chaque image (preparer), et reperer finit ce qui manque
  poser(sites, tours = []) {
    const R = {}; this.relier(); this.sites = sites; this.tours = tours; this.coins = {}; this.route = (a, b) => (R[a.join() + b.join()] ??= this.ch.aller(...this.libre(...a), ...this.libre(...b)).reduce(([l, x, z], [u, v]) => [l + loin(x, z, u, v), u, v], [0, ...a])[0]);
    const S = {}; this.sortir = (a) => (S[a.join()] ||= sorties(a, this.route, (x, z) => this.libre(x, z), (x, z) => this.masque(x, z))); const N = Object.keys(sites); this.afaire = [...N.flatMap((n) => Object.keys(SORTES).map((s) => () => this.autour(n, s))), ...["griffu", "colosse"].flatMap((s) => N.map((n) => () => this.sortir(this.ou(n, s))))];
  }
  preparer(ms = 3) { const t = performance.now(); while (this.afaire?.length && performance.now() - t < ms) this.afaire.shift()(); }
  ou(n, sorte) { const p = this.autour(n, sorte)[0], t = this.sites[n].trou; return p ? [p.x, p.z] : [t[0], t[2]]; }
  // pour le plan : où l'on frappe chacun, par où l'on vient, et la vraie longueur du chemin d'un endroit à l'autre
  reperer() { const L = (sorte) => Object.fromEntries(Object.keys(this.sites).map((n) => [n, this.ou(n, sorte)])); return { lieux: L("griffu"), grands: L("colosse"), route: this.route, sortir: this.sortir }; }
  // on refait la carte des passages : un piège posé avant la fiche y était encore fermé, et ils se seraient arrêtés au bord sans jamais y entrer
  lancer(plan) {
    this.relier(); this.plan = plan; this.t = 0; this.fait = 0; this.dernier = 0; this.g = 0; this.fuite = Infinity; this.o.vider(); this.L = [];
    // la place : quand il n'y a rien à casser, ils courent vers le feu
    this.cercle = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, [x, z] = this.libre(Math.sin(a) * 3.8, 1 + Math.cos(a) * 3.8); return { x, z, mur: [0, 0], pres: true, c: i }; });
    // la lisière la plus proche du dernier bâtiment : les derniers s'y retournent, côte à côte
    const dz = plan.bord[1]; this.cote = Math.sign(plan.bord[0]); this.bord = []; for (let i = 0; i < 24 && this.bord.length < Math.min(plan.fuient, A_LA_FOIS); i++) { const k = Math.ceil(i / 4) * (i % 4 < 2 ? 1 : -1), [x, z] = this.libre(this.cote * (LISIERE - (i % 2) * 2.4 - Math.abs(k) * 0.25), dz + k * 2.3 + (i % 2) * 1.1); if (!this.bord.some((b) => loin(b[0], b[1], x, z) < 1.7)) this.bord.push([x, z]); } const m = this.bord; this.milieu = m.length ? [0, 1].map((k) => m.reduce((a, b) => a + b[k], 0) / m.length) : [this.cote * 17.5, dz];
    // chacun à sa sortie, à côté des autres de son groupe
    this.L = plan.M.map((m, i) => { const G = plan.groupes[m.gr], r = G.L.indexOf(i), u = (r - (G.L.length - 1) / 2) * 1.75, w = m.k * 1.3, s = Math.sign(G.ou[0]), [x, z] = G.cote === "lac" ? this.libre(G.ou[0] + u, G.ou[1] + w) : this.libre(G.ou[0] + s * w, G.ou[1] + u);
      return { m, i, j: 0, pv: m.grand ? 3 : 1, s: presse(m), haut: this.o.F[m.sorte].haut * SORTES[m.sorte].taille, etat: "attend", R: [], v: 0, tc: 0, frappes: 0, q: { x, z, y: this.ch.sol(x, z), cap: Math.PI, taille: SORTES[m.sorte].taille * (m.grand ? 1 : 0.94 + m.k * 0.14), presence: 0 } }; });
  }
  nom(o) { const c = this.plan.casses[o.m.suite[o.j]]; return c ? c.n : o.j || o.m.suite.length ? null : o.m.tente; }
  // ceux que l'on voit vivants
  get vivants() { return this.L.filter((o) => PRESENT.includes(o.etat)).length; }
  // ceux qui attaquent encore : un monstre qui rentre dans les bois ne retarde pas le groupe suivant
  get attaquent() { return this.L.filter((o) => !["attend", "battu", "fuit", "fini"].includes(o.etat)).length; }
  get restent() { return this.L.filter((o) => !["fini", "battu", "fuit"].includes(o.etat)).length; }
  get finie() { return this.g >= this.plan.groupes.length && this.L.every((o) => o.etat === "fini" || o.ecarte || (o.etat === "battu" && o.tb > 0.75)); }
  // le groupe que l'on regarde
  get groupe() { return this.plan.groupes[this.g - 1]; }
  // le groupe suivant : quand le précédent a fini son bâtiment, qu'il n'en reste qu'un ou deux, et que c'est son heure. Le géant attend que tous les autres soient partis
  entrer(jeu) {
    const G = this.plan.groupes[this.g], C = this.plan.casses, a = this.groupe; if (!G || this.t < G.t || (G.seul ? this.vivants > 0 : this.attaquent > RESTENT) || (a && ((a.piege !== undefined && !a.pris) || a.casses.some((j) => !C[j].fait) || a.L.some((i) => this.L[i].etat === "attend" || (this.L[i].m.meurt !== null && !["battu", "fini"].includes(this.L[i].etat)))))) return; if (a?.casses.length && this.t < C[a.casses.at(-1)].quand + 0.35) return;
    this.g++; G.t0 = this.t; for (const i of G.L) { const o = this.L[i]; o.part = this.t + o.m.part; o.m.meurt = o.m.tir === null ? null : this.t + o.m.tir; } if (G.casses.length) C[G.casses[0]].t = this.t + G.casse; jeu.entre?.(G);
  }
  aller(o, x, z) { const q = o.q; o.pasAPas = 0; o.R = this.ch.aller(q.x, q.z, x, z); o.L = o.R.reduce(([l, a, b], [c, d]) => [l + loin(a, b, c, d), c, d], [0, q.x, q.z])[0]; o.etat = "court"; o.tc = 0; this.o.jouer(q, "course", { fondu: 0.12 }); }
  // vers le bâtiment suivant
  viser(o) {
    // droit dans le piège, côte à côte comme ils sont sortis : personne n'a à passer devant personne
    const piege = o.m.piege ?? o.m.detours?.[0]; if (piege !== undefined) { const G = this.plan.groupes[o.m.gr]; if (!G.pris) { const p = this.plan.pieges[piege], N = G.L.length, [x, z] = this.libre(p.ou[0] + ((G.L.indexOf(o.i) + 0.5) / N - 0.5) * 2.4, p.ou[1] + 0.9); o.n = null; o.place = null; this.aller(o, x, z); o.va = Math.min(8.4, o.s.vite * 1.1) * this.plan.presse; return; } if (o.m.piege !== undefined) o.m.meurt = this.t; }
    const n = this.nom(o), k = o.m.suite[o.j]; o.place = null; if (!n) return this.rejoindre(o); const c = this.plan.casses[k], sien = o.m.casse.includes(k), p = this.prendre(o, n, sien ? 0 : 1 + (o.i % 3)); if (!p) return this.rejoindre(o); o.place = p; o.n = n; this.aller(o, p.x, p.z); o.va = o.s.vite * 0.8;
    // son deuxième bâtiment, ou le premier après un piège : le temps d'y arriver
    if (sien && (c.t === undefined || o.surpris)) { o.surpris = 0; c.t = Math.max(c.t || 0, this.t + (o.j || o.m.loin ? Math.min(o.L, o.m.saut) : o.L) / o.s.vite + o.s.cogne + 0.12); } if (c) this.presser(o);
  }
  // il règle sa course sur le moment où son bâtiment doit céder : ni à attendre devant, ni en retard
  presser(o) { const c = this.plan.casses[o.m.suite[o.j]]; if (!c) return; let l = 0, x = o.q.x, z = o.q.z; for (const [u, v] of o.R) { l += loin(x, z, u, v); x = u; z = v; } o.va = Math.min(o.s.vite * 1.3, Math.max(o.s.vite * 0.55, (l + 0.8) / Math.max(0.2, c.t - o.s.cogne - this.t - 0.15))); }
  // un seul monstre pour tout un village : on ne le regarde pas traverser, l'image coupe et le voilà qui arrive. Vrai tant qu'il court sans se presser
  // Quand on regarde encore ailleurs, il passe hors de l'image ; sinon il attend que ce soit son tour
  couper(o) {
    const { saut } = o.m, j = o.m.suite[o.j], c = this.plan.casses[j]; if (!saut || !(o.j || o.m.loin) || !c || o.saute === j || !o.m.casse.includes(j)) return false; let l = 0, x = o.q.x, z = o.q.z; for (const [u, v] of o.R) { l += loin(x, z, u, v); x = u; z = v; } if (l < saut + 1.5) { o.saute = j; return false; } o.va = o.s.vite;
    if (this.t < c.t - o.s.cogne - saut / o.s.vite - 0.1) return true; let k = o.R.length - 1, r = saut; for (; k > 0; k--) { const d = loin(...o.R[k], ...o.R[k - 1]); if (d >= r) break; r -= d; } const b = o.R[k], a = k ? o.R[k - 1] : [o.q.x, o.q.z], d = loin(...a, ...b) || 1, X = b[0] + ((a[0] - b[0]) * r) / d, Z = b[1] + ((a[1] - b[1]) * r) / d, tour = this.fait === j; if (!tour && (this.jeu.voit(o.q.x, o.q.z) || this.jeu.voit(X, Z))) return true;
    o.saute = j; Object.assign(o.q, { x: X, z: Z, y: this.ch.sol(X, Z), cap: Math.atan2(b[0] - X, b[1] - Z) }); o.R = o.R.slice(k); o.v = o.s.vite; if (tour) this.jeu.coupe(c.n); return false;
  }
  // plus rien à casser pour lui : il file. Ceux du dernier groupe vont d'abord à la lisière, où ils se retournent
  rejoindre(o) { const b = this.g >= this.plan.groupes.length && this.plan.casses.length && this.bord.find((q) => !q.o); o.n = null; o.place = null; if (!b) return this.fuir(o, true); this.aller(o, b[0], b[1]); if (o.L > (o.m.grand ? 16 : 24)) return this.fuir(o, true); b.o = o; o.coin = b; o.va = o.s.vite * 1.1; }
  // la forêt la plus proche, d'un côté ou de l'autre
  fuir(o, seul) {
    o.ecarte = !!seul; this.jeu.fuite(o); o.place = null; o.n = null; const { x, z } = o.q, s = o.coin ? this.cote : x > 1 ? 1 : -1, lac = !o.coin && z > 20 && 33 - z < 24 - Math.abs(x), [a, b] = lac ? this.libre(Math.max(-9, Math.min(9, x)), 33) : this.libre(s * 26, z + ((o.i * 0.618) % 1 - 0.5) * 5); this.aller(o, a, b); o.fond = lac ? 30.6 : 0; o.etat = "fuit"; this.o.jouer(o.q, "fuite", { fondu: 0.1 }); o.va = o.s.vite * 1.15;
  }
  // jeu : ce qui répond dans le village (vague.mjs) : surgit(o), pas(o), coup(o, ou, premier), casser(n, o), tirer(o, battu), evaporer(o), pieger(piège, L), retourne(o), fuite(o), entre(groupe), resiste(o)
  avance(dt, jeu) {
    this.jeu = jeu; const t = (this.t += dt), P = this.plan; this.entrer(jeu); let vivants = this.vivants; for (const o of this.L) {
      if (o.etat === "fini") continue; if (o.etat === "attend") { if (!(t >= o.part) || vivants >= A_LA_FOIS) continue; vivants++; o.q = this.o.naitre(o.m.sorte, { ...o.q, graine: o.m.k }); this.viser(o); jeu.surgit(o); } const q = o.q; if (o.etat !== "fuit") q.presence = Math.min(1, q.presence + dt / 0.25);
      if (o.etat === "battu") { o.tb += dt; this.jeter(o, dt); if (o.tb > 0.17 && !o.fume) { o.fume = 1; this.o.evaporer(q); jeu.evaporer(o); } if (o.tb > 1.12) o.etat = "fini"; continue; }
      if (o.etat === "frappe") { this.frapper(o, dt); continue; }
      // pris dans un piège : il trébuche, se débat un instant, puis part en fumée
      if (o.etat === "pris") { o.tr += dt; if (o.tr > 0) { if (!o.crie) { o.crie = 1; this.o.jouer(q, "touche", { fondu: 0.05 }); } this.jeter(o, dt); } if (o.tr > 0.42) { o.etat = "battu"; o.tb = 0.17; } continue; }
      // surpris par un piège : il est jeté en arrière, puis repart
      if (o.etat === "recule") { o.tr += dt; this.jeter(o, dt); if (o.tr > 0.6) { o.v = 0; this.viser(o); } continue; }
      // à la lisière : il regarde le village, attend le dernier, ses yeux s'allument, puis il file
      if (o.etat === "attente") { const a = Math.atan2(-this.cote, -0.55); q.cap += borne(a - q.cap) * Math.min(1, dt * 9); if (t > this.fuite) { o.tc += dt; if (!o.crie) { o.crie = 1; jeu.retourne(o); } if (o.tc > 0.72 + o.m.k * 0.12) this.fuir(o); } continue; }
      // ce bâtiment-là vient de céder sans lui : il court au suivant
      if (o.etat === "court" && o.n && P.casses[o.m.suite[o.j]]?.fait && o.m.apres !== o.m.suite[o.j]) { o.j++; this.viser(o); }
      if (o.etat === "court" && o.n) this.couper(o) || this.presser(o);
      if (this.courir(o, dt)) jeu.pas(o);
      if (o.etat === "fuit") { if ((o.fond ? q.z > o.fond : Math.abs(q.x) > (o.ecarte ? LISIERE : FORET)) || !o.R.length) o.sorti = 1; if (o.sorti) { q.presence -= dt / 0.28 + dt / 1.1; if (q.presence <= 0) { q.fini = true; o.etat = "fini"; } } }
      else if (!o.R.length) { if (o.place) { o.etat = "frappe"; o.tc = 0; } else if (o.coin) { { o.etat = "attente"; o.tc = 0; this.o.jouer(q, "debout", { fondu: 0.2 }); } } }
    }
    this.pousser(dt); this.pieger(jeu); if (this.fuite === Infinity && this.g >= P.groupes.length && !P.casses.some((c) => !c.fait) && !this.L.some((o) => o.etat === "attend")) this.fuite = t + 0.3;
    // la tour : chacun son moment, prévu d'avance
    for (const o of this.L) if (o.m.meurt !== null && !o.vise && t > o.m.meurt - (o.pv - 1) * 0.55 && o.q.presence > 0.6 && ["court", "frappe"].includes(o.etat) && t > this.dernier + 0.13) { this.dernier = t; if (o.pv > 1) { o.pv--; o.q.coup = 1; jeu.tirer(o, false); } else if (o.m.detours?.length) continue; else { o.vise = 1; this.battre(o, jeu); } break; }
    // le géant qui passera est touché lui aussi, et l'on voit qu'il tient
    const g = this.groupe?.seul ? this.L[this.groupe.L[0]] : null; if (g?.m.tient?.length && g.etat === "court" && t > this.groupe.t0 + g.m.tient[0] + (g.m.casse.length ? 0 : 0.4)) { g.m.tient.shift(); g.q.coup = 1; jeu.resiste(g); }
    this.o.avance(dt); for (const o of this.L) if (o.etat === "attente" && o.tc > 0) o.q.presence = 1 + Math.min(1.1, o.tc * 5);                       // plus que présents : leurs yeux s'allument (monstres.mjs)
  }
  // projeté : il glisse en arrière, sans traverser un mur
  jeter(o, dt) { const q = o.q, x = q.x + o.rx * dt, z = q.z + o.rz * dt; if (!this.ch.ferme(x, z)) { q.x = x; q.z = z; } o.rx *= Math.exp(-dt * 6); o.rz *= Math.exp(-dt * 6); }
  // un piège se déclenche quand le groupe y est : ils trébuchent et partent en fumée l'un après l'autre. Le géant, lui, est jeté en arrière, puis repart
  pieger(jeu) {
    const G = this.groupe; if (!G || G.pris) return; const V = G.L.map((i) => this.L[i]).filter((o) => o.m.piege !== undefined || o.m.detours?.length); if (!V.length) return; const q = V[0].m.piege ?? V[0].m.detours[0], p = this.plan.pieges[q], R = (o) => loin(o.q.x, o.q.z, ...p.ou), la = (o, r) => ["court", "recule"].includes(o.etat) && R(o) < r;
    if (p.ici !== G.t0) { if (!V.some((o) => la(o, 1.7) || (o.etat === "court" && !o.R.length))) return; p.ici = G.t0; p.t0 = this.t; } if (this.t < p.t0 + 0.7 && !V.every((o) => la(o, this.t < p.t0 + 0.3 ? 3.4 : 6))) return;
    p.quand = this.t; const vers = (o, f) => { const a = Math.atan2(o.q.x - p.ou[0], o.q.z - p.ou[1]); o.rx = Math.sin(a) * f; o.rz = Math.cos(a) * f; };
    if (V[0].m.piege === undefined) { const o = V[0]; o.m.detours.shift(); p.ici = 0; o.surpris = 1; o.place = null; o.etat = "recule"; o.tr = 0; vers(o, 7); this.o.jouer(o.q, "touche", { fondu: 0.05 }); return jeu.pieger(p, []); }
    G.pris = true; const pris = V.filter((o) => la(o, 8)).sort((a, b) => R(a) - R(b)); pris.forEach((o, k) => { o.etat = "pris"; o.tr = -k * 0.09; vers(o, 5); }); for (const o of V) if (!pris.includes(o)) o.m.meurt = this.t + 0.2; jeu.pieger(p, pris);
  }
  // la lumière le frappe : il recule d'un coup, puis part en fumée
  battre(o, jeu) { o.etat = "battu"; o.tb = 0; o.rx = -Math.sin(o.q.cap) * 5; o.rz = -Math.cos(o.q.cap) * 5; o.place = null; this.o.jouer(o.q, "touche", { fondu: 0.04, vitesse: 1.4 }); jeu.tirer(o, true); }
  // il frappe sans s'arrêter
  frapper(o, dt) {
    const q = o.q, c = this.plan.casses[o.m.suite[o.j]], a = Math.atan2(o.place.mur[0] - q.x, o.place.mur[1] - q.z); q.cap += borne(a - q.cap) * Math.min(1, dt * 14); if (c?.fait) { if (o.m.apres === o.m.suite[o.j]) { if (o.m.meurt === null) o.m.meurt = this.t + 0.05; } else if (q.geste !== "frappe" || q.t > 0.75 * this.o.portee(q.nom).dure) { o.j++; return this.viser(o); } }
    // celui qui ne casse rien frappe deux fois, puis la lumière le bat, ou il file
    if (!c && o.m.frappes && o.frappes >= o.m.frappes && o.m.meurt === null && (q.geste !== "frappe" || q.t > 0.75 * this.o.portee(q.nom).dure)) { if (o.m.apres === undefined) return this.rejoindre(o); o.m.meurt = this.t + 0.05; }
    if (q.geste !== "frappe") this.o.jouer(q, "frappe", { fondu: 0.08, vitesse: o.s.vif, choc: (ou) => this.choc(o, ou) }); o.tc += dt;
  }
  // un coup porte. Le bâtiment cède sous un coup de celui qui doit le casser (ou d'un autre, s'il n'est pas arrivé), jamais tout seul. Si la tour doit battre le coupable, c'est juste après, sous nos yeux
  choc(o, ou) {
    if (o.etat !== "frappe") return; const j = o.m.suite[o.j], c = this.plan.casses[j], sien = o.m.casse.includes(j), dure = (o.frappes++, this.o.portee(o.m.sorte).dure / o.s.vif); this.jeu.coup(o, ou, sien && !c.fait);
    if (!c || c.fait || this.fait !== j || this.t < c.t - Math.min(0.5, dure * 0.5) || !(sien ? o.place.pres || this.t > c.t + 0.3 : o.m.meurt === null && o.place.pres && this.t > c.t + 0.35)) return;
    c.fait = true; c.quand = this.t; this.fait++; this.jeu.casser(c.n, o); let k = 0; for (const b of this.L) if (b.m.apres === j) b.m.meurt = this.t + 0.42 + k++ * 0.17 + (b.pv - 1) * 0.55;
  }
  // un point du chemin est atteint : au suivant
  passe(o) { o.R.shift(); if (o.pasAPas > 0 && !--o.pasAPas && o.R.length > 1) { const [u, v] = o.R.at(-1); o.R = this.ch.aller(o.q.x, o.q.z, u, v); } }
  // vrai quand une patte touche le sol
  courir(o, dt) {
    const q = o.q, ch = this.ch; let reste = 0; while (o.R.length && (reste = loin(o.R[0][0], o.R[0][1], q.x, q.z)) < (o.pasAPas > 0 && o.R.length > 1 ? 0.02 : o.R.length > 1 ? (ch.vue([q.x, q.z], o.R[1]) ? 0.9 : 0.1) : 0.12)) this.passe(o); if (!o.R.length) { o.pasAPas = 0; return false; }
    const [x, z] = o.R[0], a = Math.atan2(x - q.x, z - q.z), fin = o.R.length === 1 && o.etat === "court", d = borne(a - q.cap); q.cap += Math.sign(d) * Math.min(Math.abs(d), dt * (o.m.grand ? 5 : 11)); o.v += (o.va * (fin ? Math.min(1, 0.45 + reste * 0.35) : 1) * Math.max(0.45, 1 - Math.abs(d) * 0.35) - o.v) * Math.min(1, dt * 9);
    const l = Math.min(o.v * dt, reste); let X = q.x + Math.sin(a) * l, Z = q.z + Math.cos(a) * l;
    // poussé hors de son chemin, il longe ce qui gêne au lieu de le traverser ; s'il n'avance plus, il passe case par case sur quelques mètres (pasAPas) : une ligne droite recoupait le même coin, et il courait sur place sans fin
    if (ch.ferme(X, Z) && !ch.ferme(q.x, q.z)) { if (!ch.ferme(X, q.z) && Math.abs(X - q.x) > l * 0.2) Z = q.z; else if (!ch.ferme(q.x, Z) && Math.abs(Z - q.z) > l * 0.2) X = q.x; else { X = q.x; Z = q.z; } if ((o.gene = (o.gene || 0) + dt) > 0.12) { o.gene = 0; o.pasAPas = 7; const [u, v] = o.R.at(-1); o.R = ch.aller(q.x, q.z, u, v, null, true); } }
    const av = Math.floor(q.pas * 2); q.x = X; q.z = Z; if (loin(X, Z, x, z) < 0.02) this.passe(o); /* compté tout de suite : un voisin va peut-être le pousser, et il n'y serait plus à l'image suivante */ this.o.marche(q, l); q.y += (ch.sol(q.x, q.z) - q.y) * Math.min(1, dt * 14); return Math.floor(q.pas * 2) > av;
  }
  // deux monstres ne se marchent pas dedans : ils se poussent, sans entrer dans un mur ; le géant ne se laisse pas pousser
  pousser(dt) { const L = this.L.filter((o) => PRESENT.includes(o.etat)); for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k], dx = a.q.x - b.q.x, dz = a.q.z - b.q.z, d = Math.hypot(dx, dz) || 0.01, r = (a.s.large + b.s.large) * 0.95; if (d > r) continue; const l = Math.min(r - d, dt * 7), pese = (o) => (o.m.grand ? 0.06 : 1), S = pese(a) + pese(b); for (const [o, s] of [[a, 1], [b, -1]]) { if (o.etat === "frappe" || o.etat === "attente") continue; const p = (l * pese(o)) / S, x = o.q.x + (dx / d) * p * s, z = o.q.z + (dz / d) * p * s; if (!this.ch.ferme(x, z)) { o.q.x = x; o.q.z = z; } } } }
}
