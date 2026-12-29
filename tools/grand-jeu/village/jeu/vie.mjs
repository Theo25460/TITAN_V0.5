// La vie du village : chacun a ses occupations, y va par les chemins, s'y tient un moment, puis passe à la suite. De temps en temps, deux personnes s'arrêtent pour se parler.
import { PAS } from "./gens.mjs"; import { hasard } from "./lieu.mjs"; import { VIE } from "./textes.mjs";
const P = Math.PI, borne = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// où, tourné vers où, quel geste, quel outil, combien de temps ; « par » : la façon d'y aller quand on porte quelque chose
const L = {
  buche: { x: 3.1, z: -3.2, cap: 0.4, geste: "fendre", outil: "hache", d: [11, 17] }, charrette: { x: 4.9, z: 9.0, cap: -P / 2 + 0.5, geste: "marteau", outil: "marteau", d: [8, 12] }, bancEst: { x: 1.95, z: -0.2, cap: -P / 2, geste: "assis", d: [10, 16], assis: 1 }, bancSud: { x: -1.55, z: -1.35, cap: 0.855, geste: "assis", d: [10, 16], assis: 1 },
  ponton: { x: -2.6, z: 46.6, cap: 0, geste: "pecher", outil: "canne", d: [24, 34] }, puiser: { x: -4.6, z: 30.0, cap: 0.2, geste: "pencher", d: [4, 6] }, arroser: { x: -3.3, z: -16.4, cap: P + 0.6, geste: "pencher", d: [6, 9], par: "outil_marche", porte: "soi" }, potager: { x: -5.4, z: -15.9, cap: P, geste: "pencher", d: [9, 14] },
  balayer: { x: -2.6, z: 3.4, cap: 0.9, geste: "balayer", outil: "balai", d: [10, 15] }, linge: { x: 7.6, z: -3.2, cap: 0.5, geste: "etendre", d: [9, 14], par: "porte", porte: "linge" }, pommes: { x: 2.6, z: 2.9, cap: P + 0.7, geste: "ouvrage", d: [8, 12], par: "seau", porte: "panier" },
  conter: { x: -0.35, z: 1.92, cap: P - 0.1, geste: "raconte", d: [26, 38], assis: 1, dit: "raconte", par: "outil_marche", porte: "soi" }, ronde: { x: -2.4, z: 26.6, cap: 0.1, geste: "outil", outil: "soi", d: [9, 13], par: "outil_marche", porte: "soi" }, becher: { x: -8.6, z: -15.4, cap: P - 0.5, geste: "outil", outil: "soi", d: [8, 12], par: "outil_marche", porte: "soi" }, pain: { x: 2.9, z: 1.7, cap: -P / 2 - 0.5, geste: "outil", outil: "soi", d: [8, 12], par: "outil_marche", porte: "soi" },
  poutre: { x: 4.2, z: 7.4, cap: 0.5, geste: "outil", outil: "soi", d: [4, 6], par: "outil_marche", porte: "soi" }, lanterne: { x: 3.9, z: -8.6, cap: P + 0.5, geste: "outil", outil: "soi", d: [8, 11], par: "outil_marche", porte: "soi" }, auberge: { x: -9.0, z: 5.1, cap: P - 0.4, geste: "outil", outil: "soi", d: [14, 20], par: "outil_marche", porte: "soi" },
  lac: { x: -5.6, z: 29.2, cap: 0.1, geste: "guette", d: [8, 12] }, porteSud: { x: 2.6, z: -23.0, cap: P, geste: "guette", d: [6, 9] }, gerbe: { x: -6.5, z: -9.5, cap: -P / 2, geste: "pencher", d: [4, 6], par: "porte", porte: "gerbe" }, pierres: { x: 5.6, z: 2.6, cap: 0.3, geste: "pencher", d: [6, 9] },
};
const ROLES = { isaure: ["conter", "ronde"], tomaz: ["buche", "poutre", "charrette", "bancEst"], joren: ["puiser", "arroser", "ponton", "bancSud"], lison: ["balayer", "pain", "linge", "bancSud", "pain"], marthe: ["becher", "potager", "pommes", "bancEst"], sacha: ["gerbe", "lanterne", "bancSud", "pierres", "lac"], odile: ["auberge", "pommes", "lac"] };
const DEPART = { isaure: 0, tomaz: 0, joren: 1, lison: 1, marthe: 3, sacha: 1 }, PARLE = [[-1.2, 5.4], [2.9, 6.8], [1.6, -5.2], [-2.6, 12.0], [1.4, -10.5]];
export class Vie {
  constructor(h, ch) {
    this.h = h; this.ch = ch; const g = (this.g = hasard(23)); this.entre = ([a, b]) => a + (b - a) * g(); this.prises = {}; this.rencontre = null; this.attente = 9; this.appels = new Set();
    for (const p of h.tous) { const n = p.nom; Object.assign(p, { file: [], tour: DEPART[n], allure: 0.94 + g() * 0.1, cote: 0 }); const a = L[ROLES[n][p.tour]]; p.x = a.x; p.z = a.z; p.cap = a.cap; p.y = ch.sol(a.x, a.z); this.prises[ROLES[n][p.tour]] = n; p.lieu = ROLES[n][p.tour]; p.file = [{ faire: a.geste, outil: a.outil, cap: a.cap, d: this.entre(a.d) * (0.35 + g() * 0.6), dit: a.dit || p.lieu, assis: a.assis }]; p.assis = a.assis; this.debuter(p, g()); }
  }
  get lieux() { return L; }
  // une suite d'étapes : { aller:[x,z], par, porte } puis { faire, cap, d, outil, dit }
  debuter(p, phase = 0) {
    const e = (p.e = p.file.shift()); if (!e) return; p.t = 0; if (e.dit) p.dit = e.dit; if (e.debut) e.debut(p);
    if (e.aller) { const [x, z] = typeof e.aller === "function" ? e.aller() : e.aller; p.route = this.ch.aller(p.x, p.z, x, z); p.but = [x, z]; const v = e.par || "marche"; this.h.tenir(p, e.porte || null, v); this.h.geste(p, v, { vitesse: p.allure, phase: this.g(), fondu: p.assis ? 0.55 : 0.3 }); p.pas = PAS[v] * p.allure; p.lent = p.assis ? 0 : 1; p.assis = 0; }
    else { this.h.tenir(p, e.outil || null, e.faire); this.h.geste(p, e.faire, { phase, vitesse: e.vitesse || 1, fondu: e.assis ? 0.6 : 0.35 }); p.assis = e.assis || 0; }
  }
  donner(p, file) { if (typeof p === "string") p = this.h.par[p]; this.quitter(p); p.file = file; p.e = null; this.debuter(p); }
  appeler(noms, plan) { this.finirRencontre(); for (const n of noms) this.appels.add(n); noms.forEach((n, i) => this.donner(n, plan(n, i))); }
  liberer(noms = [...this.appels]) { for (const n of noms) { this.appels.delete(n); const p = this.h.par[n]; p.file = []; p.e = null; } }
  quitter(p) { if (p.lieu && this.prises[p.lieu] === p.nom) delete this.prises[p.lieu]; p.lieu = null; }
  suite(p) {                                                                       // la prochaine occupation qui n'est prise par personne
    this.quitter(p); const R = ROLES[p.nom]; for (let k = 1; k <= R.length; k++) { const n = R[(p.tour + k) % R.length]; if (this.prises[n]) continue; const a = L[n]; if (this.ferme?.(n)) continue; p.tour = (p.tour + k) % R.length; p.lieu = n; this.prises[n] = p.nom; p.file = [{ aller: [a.x, a.z], par: a.par, porte: a.porte, dit: a.par ? n + "Va" : "marche" }, { faire: a.geste, outil: a.outil, cap: a.cap, d: this.entre(a.d), dit: a.dit || n, assis: a.assis, eau: a.eau }]; return this.debuter(p); }
    p.file = [{ faire: "debout", d: 3, dit: "pause" }]; this.debuter(p);
  }
  parler(a, b) {
    const [x, z] = PARLE.reduce((m, q) => (Math.hypot(q[0] - a.x, q[1] - a.z) + Math.hypot(q[0] - b.x, q[1] - b.z) < Math.hypot(m[0] - a.x, m[1] - a.z) + Math.hypot(m[0] - b.x, m[1] - b.z) ? q : m)), c = this.g() * 6.28, dx = Math.sin(c) * 0.62, dz = Math.cos(c) * 0.62, r = (this.rencontre = { a, b, la: 0, fin: false });
    for (const [p, s, premier] of [[a, 1, true], [b, -1, false]]) { this.quitter(p); const cap = Math.atan2(-dx * s, -dz * s), tours = []; for (let i = 0; i < 4; i++) tours.push({ faire: (i % 2 === 0) === premier ? "parler" : "debout", cap, d: 3.1, dit: "parle" }); p.file = [{ aller: [x + dx * s, z + dz * s], dit: "marche" }, { faire: "debout", cap, d: 60, dit: "parle", attend: () => { if (!p.compte) { p.compte = 1; r.la++; } return r.la > 1 || r.fin; } }, ...tours]; p.compte = 0; p.avec = p === a ? b.nom : a.nom; this.debuter(p); }
  }
  // quelqu'un que l'on ne voit pas et qui est loin prend de l'avance : on n'attend pas
  rapprocher(p, reste) { if (!p.e?.aller || p.vu) return; const L_ = [[p.x, p.z], ...p.route]; let saut = -reste; for (let i = 1; i < L_.length; i++) saut += Math.hypot(L_[i][0] - L_[i - 1][0], L_[i][1] - L_[i - 1][1]); if (saut < 2) return; while (p.route.length > 1 && saut > 0) { const [a, b] = p.route[0], d = Math.hypot(a - p.x, b - p.z); if (d > saut) { p.x += ((a - p.x) / d) * saut; p.z += ((b - p.z) / d) * saut; saut = 0; } else { p.x = a; p.z = b; p.route.shift(); saut -= d; } } p.y = this.ch.sol(p.x, p.z); }
  // quelqu'un arrive par la route et entre dans la vie du village
  arriver(p, x, z, dit) { const a = L[ROLES[p.nom][0]]; Object.assign(p, { x, z, cap: 0, y: this.ch.sol(x, z), file: [], tour: 0, allure: 0.98, cote: 0 }); p.lieu = ROLES[p.nom][0]; this.prises[p.lieu] = p.nom; p.file = [{ aller: [a.x, a.z], par: a.par, porte: a.porte, dit }, { faire: a.geste, outil: a.outil, cap: a.cap, d: 26, dit: p.lieu }]; this.debuter(p); }
  // le puits marche : plus besoin de descendre jusqu'au lac
  puits(x, z) { L.puiser = { x, z, cap: P, geste: "manivelle", d: [9.8, 9.8], eau: 1, dit: "eau" }; this.eau = [x, z]; }
  tirerEau() { const a = L.puiser; return [{ aller: [a.x, a.z], dit: "marche" }, { faire: "manivelle", cap: P, d: 9.8, eau: 1, dit: "eau", fin: (p) => { p.tour = 0; } }]; }
  finirRencontre() { const r = this.rencontre; if (r) r.fin = true; this.rencontre = null; }
  avance(dt) {
    this.attente -= dt; if (this.attente < 0) { const q = this.h.tous.filter((p) => !this.appels.has(p.nom) && p.e?.faire && !p.assis && p.t > 4 && p.lieu && p.lieu !== "ponton" && p.nom !== "isaure"); if (q.length > 1 && !this.appels.size) { const a = q[(this.g() * q.length) | 0], b = q.filter((x) => x !== a).sort((u, v) => Math.hypot(u.x - a.x, u.z - a.z) - Math.hypot(v.x - a.x, v.z - a.z))[0]; if (Math.hypot(a.x - b.x, a.z - b.z) < 22) this.parler(a, b); } this.attente = 16 + this.g() * 12; }
    for (const p of this.h.tous) { if (p.fixe) continue; if (!p.e) { if (p.file.length) this.debuter(p); else if (this.appels.has(p.nom)) continue; else this.suite(p); } const e = p.e; if (!e) continue; p.t += dt; if (e.aller) this.marcher(p, dt); else { if (e.cap !== undefined) this.tourner(p, typeof e.cap === "function" ? e.cap() : e.cap, dt, 4.5); if (e.pendant) e.pendant(p, dt); if (e.attend ? e.attend(p) : p.t >= e.d) { p.e = null; if (e.fin) e.fin(p); } } }
  }
  tourner(p, cap, dt, v) { const d = borne(cap - p.cap); p.cap += Math.sign(d) * Math.min(Math.abs(d), v * dt * Math.min(1, 0.25 + Math.abs(d))); return Math.abs(d); }
  marcher(p, dt) {
    const q = p.route[0]; if (!q) { p.cote = 0; const e = p.e; p.e = null; if (e.fin) e.fin(p); return; } const dx = q[0] - p.x, dz = q[1] - p.z, r = Math.hypot(dx, dz), dernier = p.route.length === 1; if (r < (dernier ? 0.06 : 0.35)) { p.route.shift(); return; }
    const cap = Math.atan2(dx, dz), ecart = this.tourner(p, cap, dt, 5.5); p.lent = Math.min(1, p.lent + dt * 1.8); let v = p.pas * p.lent * (ecart > 1.2 ? 0.15 : ecart > 0.5 ? 0.6 : 1), sx = 0, sz = 0;
    for (const o of this.h.tous) { if (o === p) continue; const ox = p.x - o.x, oz = p.z - o.z, d = Math.hypot(ox, oz); if (d < 0.95 && d > 0.01 && r > 0.9) { const k = (0.95 - d) * 1.9, c = Math.cos(p.cap), s = Math.sin(p.cap), cote = ox * c - oz * s >= 0 ? 1 : -1; sx += c * cote * k; sz += -s * cote * k; } }   // on se croise en s'écartant d'un pas
    const a = Math.min(r, v * dt); p.x += (dx / r) * a + sx * dt; p.z += (dz / r) * a + sz * dt; const y = this.ch.sol(p.x, p.z); p.y += (y - p.y) * Math.min(1, dt * 12);
  }
}
