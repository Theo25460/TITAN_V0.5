// La vie du village : chacun a ses occupations, y va par les chemins, les fait vraiment (metiers.mjs), puis passe à la suite. De temps en temps, deux personnes se retrouvent pour parler.
import { PAS } from "./gens.mjs"; import { hasard } from "./lieu.mjs"; import { LIEUX, ZONE } from "./metiers.mjs"; import { MARGE } from "./chemins.mjs";
const P = Math.PI, DEVANT = 0.44, borne = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// les moments sans ouvrage : s'asseoir, regarder, attendre. « libre » : on peut l'interrompre
const REPOS = { bancEst: { faire: "assis", d: [10, 16], assis: 1 }, bancSud: { faire: "assis", d: [10, 16], assis: 1 }, auberge: { faire: "assis", d: [14, 20], assis: 1 }, arbreEst: { faire: "assis", d: [14, 20], assis: 1, dit: "arbre" }, arbreOuest: { faire: "assis", d: [14, 20], assis: 1, dit: "arbre" }, lac: { faire: "guette", d: [8, 12], libre: 1 }, porteSud: { faire: "guette", d: [6, 9], libre: 1 }, guet: { faire: "longue_vue", outil: "soi", d: [13, 20], libre: 1 }, guetRive: { faire: "longue_vue", outil: "soi", d: [13, 20], libre: 1 }, musique: { faire: "luth_assis", outil: "soi", d: [20, 30], assis: 1 }, fleurs: { faire: "fleurs", outil: "soi", d: [9, 13], libre: 1 }, bouquet: { faire: "fleurs", outil: "soi", d: [8, 11], libre: 1 } };
const ROLES = { isaure: ["conter", "ronde"], tomaz: ["buche", "poutre", "charrette", "bancEst"], joren: ["puiser", "arroser", "ponton", "bancSud", "arbreOuest"], lison: ["balayer", "pain", "linge", "bancSud"], marthe: ["becher", "pommes", "potager", "bancEst", "arbreEst"], sacha: ["gerbe", "lanterne", "bancSud", "pierres", "lac"], odile: ["auberge", "pommes", "arbreEst", "rive"], ruben: ["guet", "bancEst", "guetRive", "porteSud"], nine: ["fleurs", "dalles", "bouquet", "dalles"],
  thais: ["bancEst", "buche", "pierres", "lac"], solene: ["potager", "rive", "bancSud"], cyprien: ["pommes", "porteSud", "auberge"], basile: ["pain", "auberge", "gerbe", "bancSud"], gil: ["ponton", "lac", "bancEst", "rive"], maia: ["musique", "linge", "lac"], anselme: ["bancSud", "porteSud", "auberge", "rive"] };
const PARLE = [[-1.2, 5.6], [2.2, 4.0], [1.6, -5.2], [-2.0, 12.0], [1.4, -10.5]];
// deux chemins qui se coupent : vont-ils se toucher dans la seconde ? alors l'un des deux laisse passer l'autre
const croise = (p, o, cap) => { if (!o.e?.aller || Math.cos(o.cap - cap) < -0.75) return false; const a = p.pas * p.lent, b = o.pas * o.lent, x = o.x - p.x, z = o.z - p.z, vx = Math.sin(o.cap) * b - Math.sin(cap) * a, vz = Math.cos(o.cap) * b - Math.cos(cap) * a, w = vx * vx + vz * vz || 1e-6, t = -(x * vx + z * vz) / w; return t > 0 && t < 1.2 && Math.hypot(x + vx * t, z + vz * t) < 0.55; };
// deux personnes l'une au-dessus de l'autre, sur un balcon et dessous, ne se gênent pas
const ailleurs = (p, o) => o.absent || Math.abs(o.y - p.y) > 1.2;
// la largeur d'une personne : deux habitants qui marchent ne s'approchent pas davantage
// LEVER : on attend la place de quelqu’un d’assis un peu plus loin, il se lève par devant
const CORPS = 0.46, SERRE = 0.37, LEVER = 0.95;
export class Vie {
  constructor(h, ch, metiers) {
    this.h = h; this.ch = ch; this.metiers = metiers; const g = (this.g = hasard(23)); this.entre = ([a, b]) => a + (b - a) * g(); this.prises = {}; metiers.pris = this.prises; this.rencontre = null; this.attente = 9; this.appels = new Set(); this.hote = null;
    for (const p of h.tous) this.installer(p);
  }
  // tout ce que quelqu'un sait faire ici : ses habitudes, et les gestes des bâtiments debout
  roles(p) { return [...(this.metiers.ouvrages?.de(p.nom) || []), ...ROLES[p.nom]].filter((n) => LIEUX[n]); }
  // il était déjà là : on le trouve au milieu de son ouvrage
  installer(p) {
    const n = p.nom, g = this.g, R = this.roles(p), ch = this.ch; this.quitter(p); Object.assign(p, { file: [], allure: 0.94 + g() * 0.1, cote: 0, e: null }); if (n === "tomaz" && !p.ports?.length) this.metiers.ceinture(p); if (n === "odile") this.metiers.posees(); let f = null, k = null; for (p.tour = 0; p.tour < R.length && !f; p.tour++) if (!this.prises[ZONE[R[p.tour]] || R[p.tour]]) f = this.plan((k = R[p.tour]), p);
    const E = f && f.find((e) => e.monte)?.monte; if (E) f.splice(0, f.findIndex((e) => e.monte) + 1); const a = f ? LIEUX[k] : { x: 1.6 - g() * 3, z: -6 - g() * 4, cap: 0 }; p.x = a.x; p.z = a.z; p.cap = a.cap; p.etage = E || null; p.y = E ? E.haut[2] : ch.sol(a.x, a.z); if (f) { p.tour--; this.prendre(p, k); } else p.tour = 0; p.file = f || [{ faire: "debout", d: 3, dit: "pause" }]; if (p.file[0].assis) p.assis = 1; this.debuter(p, REPOS[k] ? g() : 0); if (p.e?.d) p.e.d *= 0.35 + g() * 0.6;
  }
  plan(n, p) { const r = REPOS[n], a = LIEUX[n]; return r ? [{ faire: r.faire, outil: r.outil, cap: a.cap, d: this.entre(r.d), dit: r.dit || n, assis: r.assis, vers: r.assis && [a.x, a.z], libre: r.libre }] : this.metiers.plan(n, p); }
  // l'ouvrage, précédé du chemin qui y mène
  ouvrage(n, p) { if (!LIEUX[n]) return null; const a = LIEUX[n], r = REPOS[n], f = this.plan(n, p), b = f?.[0].assis ? DEVANT : 0, s = [a.x + Math.sin(a.cap) * b, a.z + Math.cos(a.cap) * b]; if (b) f.unshift({ faire: "debout", cap: a.cap, d: 0.45, dit: "marche" }); if (f && !f[0].aller && !f[0].haut) f.unshift({ aller: s, par: r?.par, porte: r?.porte, dit: r?.par ? n + "Va" : "marche" }); return f; }
  prendre(p, n) { p.lieu = n; this.prises[ZONE[n] || n] = p.nom; }
  // Monter quelque part : un balcon, les planches d'une scène. E : bas [x, z], haut [x, z, y], d (la durée) ; pour une échelle : cap, et barreaux { y, pas, n, loin, penche } (le premier, l'écart, combien, la distance aux pieds, et ce qu'elle gagne par mètre). On y reste tant que l'ouvrage dure ; pour en partir, on redescend par le même chemin
  monter(E) { return [{ faire: "marche", cap: E.cap ?? Math.atan2(E.haut[0] - E.bas[0], E.haut[1] - E.bas[1]), vers: E.haut, y: E.haut[2], d: E.d, lie: 1, dit: "monte", touches: this.barreaux(E), debut: (p) => { p.etage = E; }, monte: E }]; }
  descendre(p) { const E = p.etage, [x, z, y] = E.haut, loin = Math.hypot(x - p.x, z - p.z); return [...(p.y > y - 0.4 && loin > 0.05 ? [{ faire: "marche", cap: Math.atan2(x - p.x, z - p.z), vers: [x, z], y, d: Math.max(0.3, loin / 0.9), lie: 1, dit: "marche" }] : []), { faire: "marche", vitesse: E.barreaux ? -1 : 1, cap: E.cap ?? Math.atan2(E.bas[0] - x, E.bas[1] - z), vers: E.bas, y: this.ch.sol(...E.bas), d: E.d, lie: 1, dit: "descend", touches: this.barreaux(E), fin: () => { p.etage = null; } }]; }
  // à l'échelle, chaque main tient un barreau, l'une après l'autre
  barreaux(E) { const b = E.barreaux; if (!b) return []; const main = (c, k) => (p, o) => { const v = (p.y + 1.28 - b.y) / b.pas, n = Math.floor((v - k) / 2) * 2 + k, u = Math.max(0, (v - n) / 2 - 0.7) / 0.3, h = Math.min(b.n, n + 2 * u), y = b.y + h * b.pas, f = b.loin + (y - p.y) * b.penche - 0.12 * Math.sin(Math.PI * u), g = c === "R" ? -0.14 : 0.14; return o.set(p.x + Math.sin(E.cap) * f + Math.cos(E.cap) * g, y, p.z + Math.cos(E.cap) * f - Math.sin(E.cap) * g); }; return [{ k: 0, avant: 0.01, tient: 99, apres: 0.2, mains: { R: main("R", 0), L: main("L", 1) } }]; }
  // une suite d'étapes : { aller:[x,z], par, porte } ou { faire, cap, d (secondes) ou tours (gestes entiers), outil, touches, dit }
  debuter(p, phase = 0) {
    if (p.assis && !p.file[0]?.assis) { const c = p.cap, [x, z] = p.siege || [p.x, p.z], a = [x + Math.sin(c) * DEVANT, z + Math.cos(c) * DEVANT];
      if ((p.retenu = (p.retenu || 0) + 1) < 4 && this.h.tous.some((o) => o !== p && o.e?.aller && !ailleurs(p, o) && Math.hypot(o.x - a[0], o.z - a[1]) < 0.7)) { p.e = { faire: p.geste, assis: 1, d: 0.3 }; p.t = 0; p.touches = []; return; }      // quelqu'un passe juste devant : on le laisse passer, une seconde au plus
      p.retenu = p.assis = 0; p.file.unshift({ faire: "debout", d: 0.6, leve: 1, vers: a }); }      // on se lève par devant le banc ; compté depuis le siège, même si l'on n'avait pas fini de s'asseoir : sinon on avançait d'autant, jusque dans le feu
    if (p.etage && p.y < this.ch.sol(p.x, p.z) + 0.25) p.etage = null; if (p.etage && p.file[0]?.aller) p.file.unshift(...this.descendre(p));                 // il était en haut
    const n0 = p.file[0]; if (n0 && !n0.aller && !n0.vers && !n0.assis) { const a = this.place(p, n0), d = a ? Math.hypot(a[0] - p.x, a[1] - p.z) : 0; if (d > 0.035) { const f = (a[0] - p.x) * Math.sin(n0.cap ?? p.cap) + (a[1] - p.z) * Math.cos(n0.cap ?? p.cap), v = Math.min(0.75, 0.35 + d); p.file.unshift({ faire: "marche", cap: n0.cap, d: d / v, vitesse: (f < -0.02 ? -1 : 1) * (v / PAS.marche), vers: a, outil: n0.outil }); } }
    const e = (p.e = p.file.shift()); if (!e) return; p.t = 0; p.touches = []; if (e.vers) p.de = [p.x, p.z, p.y]; if (e.dit) p.dit = e.dit; if (e.debut) e.debut(p);
    if (e.aller) { const [x, z] = this.place(p, p.file[0], e.aller) || e.aller; const r = Math.hypot(x - p.x, z - p.z); p.route = r < 0.6 || (r < 1.3 && this.ch.large([p.x, p.z], [x, z])) ? [[x, z]] : this.ch.marcher([p.x, p.z], [x, z]); p.but = [x, z]; p.dou = [p.x, p.z]; const v = e.par || "marche"; this.h.tenir(p, e.porte || null, v); this.h.geste(p, v, { vitesse: p.allure, phase: this.g(), fondu: p.assis ? 0.55 : 0.3 }); p.pas = PAS[v] * p.allure; p.lent = p.assis ? 0 : 1; p.assis = 0; }
    else { this.h.tenir(p, e.outil || null, e.faire); this.h.geste(p, e.faire, { phase, vitesse: e.vitesse || 1, fondu: e.assis ? 0.6 : 0.35 }); p.assis = e.assis || 0; if (p.assis) p.siege = e.vers || [p.x, p.z]; p.touches = (e.touches || []).map((t) => Object.assign(Object.create(t), { vu: 0 })); }
  }
  donner(p, file) { if (typeof p === "string") p = this.h.par[p]; p.gel = null; this.metiers.lacher(p); if (this.hote === p) this.hote = null; this.quitter(p); p.file = file; p.e = null; this.debuter(p); }
  appeler(noms, plan) { this.finirRencontre(); for (const n of noms) this.appels.add(n); noms.forEach((n, i) => this.donner(n, plan(n, i))); }
  liberer(noms = [...this.appels]) { for (const n of noms) { this.appels.delete(n); const p = this.h.par[n]; p.file = []; p.e = null; } }
  // où se tenir pour avoir l'objet à portée de main. pied : la distance voulue entre la personne et ce qu'elle touche
  place(p, e, de = [p.x, p.z]) {
    if (!e || e.aller || e.vers) return null; if (e.place) return e.place; if (!e.pied) return null; const L = []; for (const t of e.touches) { const q = t.prend || t.pose; if (!q) continue; const m = q.ou ? q.ou(p, t.k) : q.i !== null && q.c.ou[q.i]; if (!m) return null; L.push(...this.h.prises.mainsPour(p, q, m, e.cap, !!t.pose)); } if (!L.length) return null;
    const c = e.cap, s = Math.sin(c), k = Math.cos(c), n = L.length, f = L.reduce((a, q) => a + (q[1] - de[0]) * s + (q[2] - de[1]) * k, 0) / n; let l = L.reduce((a, q) => a + (q[1] - de[0]) * k - (q[2] - de[1]) * s, 0) / n; if (L.every((q) => q[0] === L[0][0])) l += L[0][0] === "R" ? 0.14 : -0.14; if (Math.abs(l) < (e.large ?? 0.06)) l = 0; return [de[0] + (f - e.pied) * s + l * k, de[1] + (f - e.pied) * k - l * s];
  }
  quitter(p) { const z = p.lieu && (ZONE[p.lieu] || p.lieu); if (z && this.prises[z] === p.nom) delete this.prises[z]; p.lieu = null; }
  mainsPleines(p) { return !!p.ports?.some((o) => !o.garde); }
  suite(p) {                                                                       // la prochaine occupation qui n'est prise par personne, et où il y a quelque chose à faire
    this.quitter(p); const R = this.roles(p), plein = this.mainsPleines(p); if (!plein) for (const n of this.metiers.ouvrages?.presse(p.nom) || []) { const f = !this.prises[n] && this.ouvrage(n, p); if (f) { this.prendre(p, n); p.file = f; return this.debuter(p); } } if (!plein && this.seRetrouver(p)) return;
    for (let k = 1; k <= R.length; k++) { const n = plein ? "arroser" : R[(p.tour + k) % R.length]; if (plein && k > 1) break; if (!LIEUX[n] || this.prises[ZONE[n] || n]) continue; const f = this.ouvrage(n, p); if (!f) continue; p.tour = plein ? R.indexOf(n) : (p.tour + k) % R.length; this.prendre(p, n); p.file = f; return this.debuter(p); }
    p.file = [{ faire: "debout", d: 3, dit: "pause", libre: 1 }]; this.debuter(p);
  }
  // entre deux ouvrages, l'un attend, l'autre le rejoint, et ils parlent
  seRetrouver(p) {
    if (this.appels.size || this.rencontre || p.nom === "isaure") return false; const q = this.hote; if (q && q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 26) { this.hote = null; this.parler(q, p); this.attente = 20 + this.g() * 14; return true; }
    if (q || this.attente > 0) return false; const [x, z] = PARLE.reduce((m, a) => (Math.hypot(a[0] - p.x, a[1] - p.z) < Math.hypot(m[0] - p.x, m[1] - p.z) ? a : m)); if (Math.hypot(x - p.x, z - p.z) > 16) return false; this.hote = p; p.lieuParle = [x, z]; p.file = [{ aller: [x, z], dit: "marche" }, { faire: "guette", d: 15, dit: "pause", fin: () => { if (this.hote === p) { this.hote = null; this.attente = 12; } } }]; this.debuter(p); return true;
  }
  parler(a, b) {
    const [x, z] = a.lieuParle, c = this.g() * 6.28, dx = Math.sin(c) * 0.62, dz = Math.cos(c) * 0.62, r = (this.rencontre = { a, b, la: 0, fin: false });
    for (const [p, s, premier] of [[a, 1, true], [b, -1, false]]) { this.quitter(p); const cap = Math.atan2(-dx * s, -dz * s), tours = []; for (let i = 0; i < 4; i++) tours.push({ faire: (i % 2 === 0) === premier ? "parler" : "debout", cap, d: 3.1, dit: "parle" }); tours.at(-1).fin = () => { if (this.rencontre === r) this.rencontre = null; }; p.file = [{ aller: [x + dx * s, z + dz * s], dit: "marche" }, { faire: "debout", cap, d: 60, dit: "parle", attend: () => { if (!p.compte) { p.compte = 1; r.la++; } return r.la > 1 || r.fin; } }, ...tours]; p.compte = 0; p.avec = p === a ? b.nom : a.nom; this.debuter(p); }
  }
  // quelqu'un que l'on ne voit pas et qui est loin prend de l'avance : on n'attend pas
  rapprocher(p, reste) {
    if (!p.e?.aller || p.vu) return; const L_ = [[p.x, p.z], ...p.route]; let l = -reste; for (let i = 1; i < L_.length; i++) l += Math.hypot(L_[i][0] - L_[i - 1][0], L_[i][1] - L_[i - 1][1]);
    // jamais à la place de quelqu'un : on s'arrête un peu avant
    for (; l >= 2; l -= 0.8) { let saut = l, k = 1, [x, z] = L_[0]; for (; k < L_.length - 1; k++) { const d = Math.hypot(L_[k][0] - x, L_[k][1] - z); if (d > saut) break; saut -= d; [x, z] = L_[k]; } const [a, b] = L_[k], d = Math.hypot(a - x, b - z) || 1; x += ((a - x) / d) * Math.min(saut, d); z += ((b - z) / d) * Math.min(saut, d); if (this.h.tous.some((o) => o !== p && !o.absent && Math.hypot(o.x - x, o.z - z) < 0.8)) continue; p.route = p.route.slice(k - 1); p.x = x; p.z = z; p.y = this.ch.sol(x, z); return; }
  }
  // quelqu'un arrive par la route et entre dans la vie du village
  arriver(p, x, z) { Object.assign(p, { x, z, cap: 0, y: this.ch.sol(x, z), file: [], tour: 0, allure: 0.98, cote: 0 }); if (p.nom === "tomaz") this.metiers.ceinture(p); const R = this.roles(p); let f = null; for (const n of R) if (!this.prises[ZONE[n] || n] && (f = this.ouvrage(n, p))) { this.prendre(p, n); p.tour = R.indexOf(n); break; } p.file = [...(p.nom === "odile" ? this.metiers.arrivee(p) : []), ...(f || [{ aller: [1.6, -5.2], dit: "route" }])]; this.debuter(p); }
  // le puits marche : plus besoin de descendre jusqu'au lac
  puits(x, z, treuil) { Object.assign(LIEUX.puiser, { x, z, cap: P }); this.metiers.puits = true; this.metiers.treuil = treuil; }
  tirerEau() { const a = LIEUX.puiser, p = this.h.par.joren; p.tour = 0; return [{ aller: [a.x, a.z], dit: "marche" }, ...this.metiers.f_puits(p)]; }
  // On touche quelqu'un : il finit son geste, lève la tête vers nous, parle, puis reprend là où il en était. dire() montre la phrase et rend le temps qu'il faut pour la lire.
  ecouter(p, vers, dire) { const g = p.gel; if (g?.s === "parle") { g.t = 0; g.d = dire(); return; } if (g && g.s !== "retour") return; if (g) { g.s = "tourne"; g.t = 0; g.dire = dire; return; } p.gel = { s: "attend", t: 0, k: 0, torsion: 0, vers, dire }; const r = this.rencontre, q = r && p.dit === "parle" && (r.a === p ? r.b : r.b === p ? r.a : null); if (q && !q.gel) q.gel = { s: "attend", t: 0, k: 0, torsion: 0, vers, avec: p }; }
  taire(p) { const g = p?.gel; if (!g) return; if (g.s === "attend") p.gel = null; else if (g.s !== "retour") { g.s = "retour"; g.t = 0; } }
  // peut-on l'arrêter ici ? Assis, debout ou en marche, tout de suite ; en plein ouvrage, quand le geste est revenu à son début
  pret(p) {
    const e = p.e, u = p.tg, g = p.gel, tour = Math.floor(u) > Math.floor(g.av ?? u); g.av = u; if (!e) return true; if (p.assis) return p.t > 0.7; if (e.aller) return true; if (e.vers || e.leve) return false; const T_ = p.touches; if (!T_.length && !e.tours && !e.eau) return true;
    if (!tour || (e.tours && e.tours < 2)) return false; const pris = T_.filter((t) => u > t.k - (t.avant ?? 0.2) && u < t.k + (t.tient ?? 0) + (t.apres ?? 0.2)); return !pris.length || (!e.pendant && pris.every((t) => t.va || (t.mains && !t.frappe)));
  }
  geler(p, dt) {
    const g = p.gel, e = p.e, G = (n, o) => this.h.geste(p, n, o); if (g.s === "attend") {
      if (!this.pret(p)) return false; g.t = 0; g.s = "tourne"; Object.assign(g, { geste: p.geste, tg: p.tg, tv: p.tv, cap: p.cap, touches: p.touches }); const pris = p.touches.some((t) => { const u = p.tg; return u > t.k - (t.avant ?? 0.2) && u < t.k + (t.tient ?? 0) + (t.apres ?? 0.2); }), deux = (p.ports || []).some((o) => o.sorte === "manche"); g.tenu = !!p.assis || deux || pris; g.fige = g.tenu && !p.assis && !!e && !!(e.tours || e.eau); g.appui = (p.ports || []).some((o) => o.noeud === "manche_R");
      if (p.assis) { if (p.geste !== "assis") G("assis", { fondu: 0.5 }); } else if (!g.tenu) { p.touches = []; G(g.appui ? "outil" : "debout", { fondu: 0.35 }); } else if (g.fige) p.tv = 0;
    }
    g.t += dt; const a = Math.atan2(g.vers.x - p.x, g.vers.z - p.z); if (g.fige) p.tg = Math.max(0, g.tg - 0.006 * (1 - Math.cos(g.t * 2.2))); const part = g.s === "retour";
    let reste = 0; if (!part) { if (!g.tenu) reste = this.tourner(p, a, dt, 5); else { const d = borne(a - g.cap); g.torsion += (Math.sign(d) * Math.min(0.5, Math.max(0, Math.abs(d) - 0.55)) - g.torsion) * Math.min(1, dt * 6); if (!p.assis) this.tourner(p, g.cap + Math.sign(d) * Math.min(0.45, Math.max(0, Math.abs(d) - 1.1)), dt, 2.5); } } else if (e && !e.aller && !p.assis) reste = this.tourner(p, g.cap, dt, 5);
    g.k = part ? Math.max(0, g.k - dt / 0.4) : reste < 1.2 ? Math.min(1, g.k + dt / 0.35) : g.k;
    if (g.s === "tourne" && reste < 0.3 && g.k > 0.6) { g.s = "parle"; g.t = 0; g.d = g.dire ? g.dire() : 1e9; if (g.dire && !g.tenu && !p.ports?.length) G("parler", { fondu: 0.3 }); }
    if (g.s === "parle" && (g.t > g.d || (g.avec && !g.avec.gel))) { g.s = "retour"; g.t = 0; }
    if (g.s === "retour" && g.k <= 0 && (reste < 0.04 || g.t > 1.6)) { p.gel = null; if (!e) return false; if (e.aller) { p.lent = 0; G(e.par || "marche", { vitesse: p.allure }); } else if (p.assis) { if (g.geste !== p.geste) G(g.geste, { vitesse: g.tv, fondu: 0.5 }); } else { if (!g.tenu) G(g.geste, { vitesse: g.tv, phase: g.tg % 1, fondu: 0.3 }); p.tg = g.tg; p.tv = g.tv; p.touches = g.touches; } }
    e?.tient?.(p); return true;
  }
  // sur un chantier, quelqu'un travaille au milieu du passage : pour le contourner, on peut frôler un mur (jamais le feu). travaux : un bâtiment se construit ; pour une réparation, seulement ceux qui y travaillent
  frole(p) { return this.travaux || p.dit === "chantier"; }
  // a-t-il la place d'être là ? Autant que MARGE, ou pas moins que là où il est
  tient(p, x, z) { const m = !this.frole(p); return !this.ch.ferme(x, z) && this.ch.place(x, z, null, m) >= Math.min(MARGE, this.ch.place(p.x, p.z, null, m)) - 1e-4; }
  // personne ne passe à travers personne : on tourne autour, du côté libre ; si c'est bouché, on attend un peu. Quelqu'un se tient juste là où l'on va : on lui laisse le temps de partir
  glisser(p, x, z, a, but, dt) {
    if (p.traverse > 0) { p.x = x; p.z = z; return; } let gene = false; const pres = p.serre > 0 ? SERRE : CORPS;                    // quand on a choisi de se serrer, on passe vraiment plus près : sinon deux personnes piétinent face à face sans fin
    for (const o of this.h.tous) {
      if (o === p || ailleurs(p, o)) continue; const d = Math.hypot(x - o.x, z - o.z), avant = Math.hypot(p.x - o.x, p.z - o.z), R = o.e?.aller ? pres : Math.min(pres, Math.hypot(but[0] - o.x, but[1] - o.z) - 0.02); if (d >= Math.max(R, 0) || d >= avant) { if (!(d < (o.assis || o.e?.leve ? LEVER : CORPS) && d < avant && R < 0.38 && !o.e?.aller && (p.occupe || 0) < 4)) continue; p.occupe = (p.occupe || 0) + dt; p.fige = 0; return; } gene = true;
      const r = Math.max(Math.min(R, avant), 0.05), ux = (p.x - o.x) / (avant || 1), uz = (p.z - o.z) / (avant || 1), cote = ux * (z - p.z) - uz * (x - p.x) >= 0 ? 1 : -1; let bon = null;
      for (const s of [cote, -cote]) { const k = (s * Math.max(a, 0.35 * dt)) / r, c = Math.cos(k), q = Math.sin(k), X = o.x + (ux * c - uz * q) * r, Z = o.z + (ux * q + uz * c) * r; if (this.tient(p, X, Z) && !this.h.tous.some((w) => w !== p && w !== o && !ailleurs(p, w) && Math.hypot(w.x - X, w.z - Z) < Math.min(Math.min(pres, CORPS - 0.06), Math.hypot(w.x - p.x, w.z - p.z)))) { if (s !== cote && p.bute !== o.nom) continue; bon = [X, Z]; break; } }
      if (bon) { [x, z] = bon; p.patience = 0; } else { p.bute = o.nom; p.patience = (p.patience || 0) + dt; if (p.patience > 0.9 && !p.devie) { p.devie = true; if (this.contourner(p, o)) return; } if (p.patience < 2.5 && !(p.serre > 0)) return; let place = p.patience > 14; for (const s of [cote, -cote]) { const k = (s * Math.max(a, 0.35 * dt)) / SERRE, c = Math.cos(k), q = Math.sin(k), X = o.x + (ux * c - uz * q) * SERRE, Z = o.z + (ux * q + uz * c) * SERRE; if (this.tient(p, X, Z) && !this.h.tous.some((w) => w !== p && w !== o && !ailleurs(p, w) && Math.hypot(w.x - X, w.z - Z) < Math.min(SERRE - 0.01, Math.hypot(w.x - p.x, w.z - p.z)))) { x = X; z = Z; place = true; break; } } if (!place) return; }
    }
    if (gene) p.pousse = 1; else { p.patience = 0; p.devie = false; p.occupe = Math.max(0, (p.occupe || 0) - dt * 0.2); } p.x = x; p.z = z;
  }
  // où il en est de son pas ou de son saut : il part doucement et finit doucement. barre regarde au même endroit que là où il ira
  elan(p, e) { const k = Math.min(1, p.t / (e.assis ? 0.6 : e.d)); return e.lie ? k : k * k * (3 - 2 * k); }
  // un petit pas vers son ouvrage alors que quelqu'un passe juste là : on le laisse passer
  barre(p, e, dt) { if (e.assis || e.leve || (e.tient || 0) > 2.4) return false; const q = this.elan(p, e), x = p.de[0] + (e.vers[0] - p.de[0]) * q, z = p.de[1] + (e.vers[1] - p.de[1]) * q; if (!this.h.tous.some((o) => { if (o === p || ailleurs(p, o)) return false; const d = Math.hypot(o.x - x, o.z - z); return d < 0.44 && d < Math.hypot(o.x - p.x, o.z - p.z) - 1e-3; })) { e.tient = Math.max(0, (e.tient || 0) - dt); return false; } e.tient = (e.tient || 0) + dt; p.t -= dt; return true; }
  // à trois, il arrive que chacun attende les deux autres : après une seconde et demie sans avancer, on refait son chemin autour de tous ceux qui sont là ; si c'est bouché, on se serre pour passer ; après six secondes, l'un des deux revient sur ses pas (ceder). Ceux que l'on attend, au refuge ou sur un chantier, passent quand même. Pour une fête, si l'on n'y arrive toujours pas, on reste où l'on est : c'est assez près (rend vrai)
  demeler(p, dt) {
    const i = p.ici; p.serre = Math.max(0, (p.serre || 0) - dt); p.traverse = Math.max(0, (p.traverse || 0) - dt); if (!i || i[2] !== p.e || Math.hypot(p.x - i[0], p.z - i[1]) > 0.3) { p.ici = [p.x, p.z, p.e]; p.fige = p.bloque = p.coince = 0; return false; } if ((p.fige += dt) < 1.5) return false; p.fige = 0; if ((p.coince = (p.coince || 0) + 1) > 3) { if (this.ceder(p)) return true; if (this.h.tous.some((o) => o !== p && o.e?.aller && !ailleurs(p, o) && Math.hypot(o.x - p.x, o.z - p.z) < 1.2 && this.ceder(o))) return false; p.traverse = 1.8; p.route = this.ch.marcher([p.x, p.z], p.but); return false; } if (p.e.aPeuPres && (p.bloque = (p.bloque || 0) + 1) > 1) { p.route = []; p.e = null; return true; } if (!this.contourner(p, ...this.h.tous.filter((o) => o !== p && !ailleurs(p, o) && Math.hypot(o.x - p.x, o.z - p.z) < 1.6))) p.serre = 1.5; return false;
  }
  // il retourne d'où il vient, jusqu'au premier endroit dégagé, laisse passer, puis reprend le même trajet ; il garde ce qu'il porte
  ceder(p) {
    if (this.frole(p) || this.appels.has(p.nom)) return false; let l = 0, a = [p.x, p.z], bon = null;
    for (const q of this.ch.marcher(a, p.dou)) { const d = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.ceil(d / 0.5); for (let k = 1; k <= n && !bon; k++) { const x = a[0] + ((q[0] - a[0]) * k) / n, z = a[1] + ((q[1] - a[1]) * k) / n; if (l + (d * k) / n > 2.5 && this.ch.ouvert(x, z) && !this.h.tous.some((o) => o !== p && Math.hypot(o.x - x, o.z - z) < 0.9)) bon = [x, z]; } l += d; a = q; }
    if (!bon) return false; const e = p.e; p.file.unshift({ aller: bon, par: e.par, porte: e.porte, dit: e.dit }, e); p.e = null; for (const o of this.h.tous) if (Math.hypot(o.x - p.x, o.z - p.z) < 1.6) o.coince = o.fige = 0; return true;
  }
  // face à face dans un passage étroit : on refait son chemin comme si l'autre était un mur
  contourner(p, ...L) {
    const ici = [p.x, p.z], R = this.ch.autour(ici, p.but, L.map((o) => [o.x - 0.32, o.z - 0.32, o.x + 0.32, o.z + 0.32])), va = !R.coupe && (R.length > 1 || (this.ch.vue(ici, R[0]) && this.ch.large(ici, R[0], Math.min(this.ch.place(...ici), this.ch.place(...R[0]))))); let l = 0, a = ici; for (const q of R) { l += Math.hypot(q[0] - a[0], q[1] - a[1]); a = q; }
    if (!va || l > Math.hypot(p.but[0] - p.x, p.but[1] - p.z) * 1.6 + 6) return false; p.route = R; p.patience = 0; return true;
  }
  finirRencontre() { const r = this.rencontre; if (r) r.fin = true; this.rencontre = null; this.hote = null; }
  avance(dt) {
    this.attente -= dt;
    for (const p of this.h.tous) { if (p.fixe || (p.gel && this.geler(p, dt))) continue; if (!p.e) { if (p.file.length) this.debuter(p); else if (this.appels.has(p.nom)) continue; else this.suite(p); } const e = p.e; if (!e) continue; p.t += dt; if (e.pendant && !(e.aller && !p.route.length)) e.pendant(p, dt); if (e.aller) this.marcher(p, dt); else { if (e.vers && !this.barre(p, e, dt)) { const q = this.elan(p, e); p.x = p.de[0] + (e.vers[0] - p.de[0]) * q; p.z = p.de[1] + (e.vers[1] - p.de[1]) * q; if (e.y !== undefined) p.y = p.de[2] + (e.y - p.de[2]) * q; else if (!p.etage) p.y += (this.ch.sol(p.x, p.z) - p.y) * Math.min(1, dt * 12); } if (e.cap !== undefined) this.tourner(p, typeof e.cap === "function" ? e.cap() : e.cap, dt, 4.5); if (e.tours ? p.tg >= e.tours : e.attend ? e.attend(p) : p.t >= e.d) { p.e = null; if (e.fin) e.fin(p); } } }
  }
  tourner(p, cap, dt, v) { const d = borne(cap - p.cap); p.cap += Math.sign(d) * Math.min(Math.abs(d), v * dt * Math.min(1, 0.25 + Math.abs(d))); return Math.abs(d); }
  marcher(p, dt) {
    if (this.demeler(p, dt)) return;
    // arrivé : si l'outil a été rangé pendant qu'on marchait vers lui, on va le chercher là où il est
    const q = p.route[0]; if (!q) { p.cote = 0; const e = p.e, a = (e.refait || 0) < 2 && this.place(p, p.file[0], e.aller); if (a && Math.hypot(a[0] - p.but[0], a[1] - p.but[1]) > 0.12) { e.refait = (e.refait || 0) + 1; p.but = a; p.route = this.ch.marcher([p.x, p.z], a); return; } p.e = null; if (e.fin) e.fin(p); return; } const dx = q[0] - p.x, dz = q[1] - p.z, r = Math.hypot(dx, dz), dernier = p.route.length === 1; if (r < 0.03 || (!dernier && r < 0.35 && this.ch.large([p.x, p.z], p.route[1], r < 0.08 ? Math.min(this.ch.place(...q), this.ch.place(...p.route[1])) - 0.02 : MARGE, !this.frole(p)))) { if (dernier) { /* juste à sa place, et les pieds au sol : sinon la main manque ce qu'elle doit prendre */ [p.x, p.z] = q; const h = this.ch.sol(...q) - p.y; p.y += h * Math.min(1, dt * 12); if (Math.abs(h) > 0.01) return; } p.route.shift(); return; }
    // en évitant quelqu'un, il a quitté son chemin : la ligne droite ne va peut-être plus. Il en refait un d'où il est
    if (p.pousse && (p.refaire = (p.refaire || 0) - dt) < 0 && !(dernier && r < 1)) { p.pousse = 0; if (!this.ch.large([p.x, p.z], q, MARGE, !this.frole(p))) { p.refaire = 0.5; p.route = this.ch.marcher([p.x, p.z], p.but); return; } }
    const cap = Math.atan2(dx, dz), ecart = r < 0.12 ? 0 : this.tourner(p, cap, dt, 5.5); p.lent = Math.min(1, p.lent + dt * 1.8); let v = p.pas * p.lent * (ecart > 1.2 ? 0.15 : ecart > 0.5 ? 0.6 : 1), sx = 0, sz = 0;
    // on contourne celui qui est là, et on laisse passer celui qui marche devant
    const c = Math.cos(cap), s = Math.sin(cap), vif = Math.max(1, v / 1.36); for (const o of this.h.tous) { if (o === p || p.traverse > 0 || ailleurs(p, o)) continue; const ox = p.x - o.x, oz = p.z - o.z, d = Math.hypot(ox, oz); const face = o.e?.aller && Math.cos(o.cap - cap) < 0.3 ? 2.1 : 1.15; if (d > face || d < 1e-3) continue; if (croise(p, o, cap)) { if (p.nom > o.nom && !(o.patience > 0.1 && o.bute === p.nom)) v *= 0.05; continue; } const av = -(ox * s + oz * c), lat = ox * c - oz * s, va = !!o.e?.aller && Math.cos(o.cap - cap) > 0.3; if (va && av > 0.12 && d < 1.0) { v *= av > 0.3 ? 0.35 : 0.6; continue; } if (r < 0.8 || av < -0.35 || Math.abs(lat) > 1.0) continue; const k = Math.min(1.15, (face - d) * (face > 2 ? 0.8 : 1)) * 2.4 * vif * (lat < 0 ? -1 : 1); sx += c * k; sz -= s * k; }
    // on ne s'écarte que là où il y a la place, d'ici jusqu'au prochain coin : jamais vers le feu, le puits ou un mur
    if (sx || sz) { if (this.ch.large([p.x + sx * 0.12, p.z + sz * 0.12], q, MARGE, !this.frole(p))) p.pousse = 1; else sx = sz = 0; } const a = Math.min(r, v * dt); this.glisser(p, p.x + (dx / r) * a + sx * dt, p.z + (dz / r) * a + sz * dt, a, dernier ? q : p.route.at(-1), dt); const y = this.ch.sol(p.x, p.z); p.y += (y - p.y) * Math.min(1, dt * 12);
  }
}
