// Bâtir : les habitants accourent, déblaient la ruine, puis montent le bâtiment avec ce qui attend devant. Il ne monte que si une pierre, une poutre ou une botte de paille y arrive vraiment.
import { Vector3 as V3 } from "../../chapitre-1/lib/three.mjs"; import { cadre, dev, gau, haut } from "./prises.mjs"; import { TABLE, CHARGE } from "./reserve.mjs";
const P = Math.PI, C = (x, z, ax, az) => Math.atan2(ax - x, az - z), pas = (cap, touches, o = {}) => ({ faire: "pencher", tours: 1, vitesse: 1.9, cap, touches, pied: 0.47, dit: "chantier", ...o });
// d : la durée quand tout s'enchaîne ; vue : ce que la caméra regarde ; mur : la hauteur des murs ; fete : où tout le monde se retrouve à la fin, bien en vue (x, z, largeur)
const PLANS = {
  puits: { d: 9, base: 0.2, vue: { x: 6.4, z: 6.4, zoom: 0.37 }, tour: 1.4, mur: 0.80, postes: ["charpente", "pierres", "pierres", "poutres"], fete: [6.6, 2.1, 5.0] },
  auberge: { d: 13, base: 0.13, vue: { x: -9.2, z: 12.6, zoom: 0.72 }, tour: 4.6, mur: 0.86, postes: ["charpente", "charges", "hisse", "pierres", "poutres"], fete: [-10.4, 1.3, 5.6] },
  tour: { d: 12, base: 0.1, vue: { x: 8.2, z: 24.2, zoom: 0.72, couche: { z: 22.4, zoom: 0.62 } }, tour: 2.6, mur: 1.0, postes: ["charpente", "charges", "hisse", "poutres"], fete: [8.7, 16.0, 5.2] },
};
export class Chantier {
  constructor(jeu, n, fin) {
    if (!jeu) return;                                                             // reparation.mjs reprend les mêmes postes, sans chantier
    Object.assign(this, { jeu, n, fin, plan: PLANS[n], t: 0, etape: "venir", s: jeu.l.sites[n], arrives: 0, k: 0, mis: 0, surBanc: 0, prete: null }); const { m, v, vie, h } = jeu, s = this.s, r = (this.r = jeu.reserves[n]); s.chantier = true; this.ruine = s.e[0]; this.neuf = s.e[1]; this.po = (o) => (m.mobiles.includes(o) || m.mobiles.push(o)); this.ote = (o) => { const i = m.mobiles.indexOf(o); if (i >= 0) m.mobiles.splice(i, 1); };
    this.pierres = (r.tasPierre || []).map((L) => [...L]); this.total = r.A.pierre.length + (r.A.bois?.length || 0) + (r.A.charge?.length || 0);
    this.po(this.ruine); this.neuf.visible = false; const garde = m.porteurs; m.porteurs = garde.filter((o) => o !== this.ruine && o !== this.neuf); m.refaire(); m.porteurs = garde;               // l'ombre de la ruine passe dans l'ombre qui bouge
    // chacun prend le poste le plus proche ; Tomaz a le marteau, Isaure sa canne. Nine ne travaille pas : elle vient regarder
    v.cadrer(this.plan.vue, 1.5); const libres = h.tous.filter((p) => !p.absent && p.nom !== "nine"), loin = (p) => Math.hypot(p.x - s.x, p.z - s.z) + (p.nom === "isaure" ? 60 : 0); libres.sort((a, b) => loin(a) - loin(b)); const eq = libres.slice(0, this.plan.postes.length), i = libres.findIndex((p) => p.nom === "tomaz"); if (this.plan.postes[0] === "charpente" && i >= 0) { const T = libres[i]; if (eq.includes(T)) eq.splice(eq.indexOf(T), 1); else eq.pop(); eq.unshift(T); }
    this.noms = eq.map((p) => p.nom); let mur = 0; vie.appeler(this.noms, (q, i) => { const n = this.plan.postes[i]; return this["f_" + n](h.par[q], n === "pierres" ? mur++ : 0); }); for (const q of this.noms) vie.rapprocher(h.par[q], 9);
  }
  get g() { return this.jeu.h.prises; }
  // la hauteur où en est le mur, et ce que le bâtiment gagne quand une pièce y arrive
  mur() { return Math.min(this.plan.mur, Math.max(0.02, ((this.neuf.userData.pose.value * 1.12 - 0.05) / 0.4) * (this.n === "puits" ? 1.0 : 3.4))); }
  venu() { this.arrives++; }
  poseur(i, a, { saut = 0, d = 0.5, avec, son = "planche" } = {}) {
    const { metiers, sons, pou } = this.jeu, c = this.r.c; metiers.glisse(c, i, a, d, { saut, fin: () => { const e = a.elements; c.cacher(i); this.mis++; pou.souffler(e[12], e[13], e[14], { n: 3, r: 0.35, t: 0.6, v: 0.5 }); sons.jouer(son, { g: 0.7, x: e[12], z: e[14], vitesse: 0.75 + Math.random() * 0.2 }); } }); if (avec) metiers.glisse(c, avec[0], a.clone().multiply(avec[1]), d, { saut, fin: () => c.cacher(avec[0]) });
  }
  toit(quoi) { const [x, y, z] = this.r.plan.toit[quoi], k = Math.max(0.35, Math.min(1, this.neuf.userData.pose.value + 0.1)); return cadre(x, this.s.y + y * k, z, [1, 0, 0.12], [0, 1, 0]).scale(new V3(0.8, 0.8, 0.8)); }
  attendre(si, cap, faire = "debout") { return { faire, cap, d: 1, dit: "chantier", attend: () => si() || this.etape === "joie" }; }
  regarder(cap) { return { faire: "guette", cap, d: 99, dit: "chantier", attend: () => this.etape === "joie" }; }
  // ------------------------------------------------------------------ les postes
  // une pierre du tas, posée sur le mur ; la maçonnerie la recouvre
  f_pierres(p, j) {
    const { c, mains, plan } = this.r, q = plan.pierres, [mx, mz, cap] = plan.murs[j % plan.murs.length], n = this.plan.postes.filter((x) => x === "pierres").length, F = [], tas = [q.x + (j - (n - 1) / 2) * 1.35, q.z + 0.62]; F.push({ aller: tas, par: "course", dit: "chantier", fin: () => this.venu() });
    for (let r = 0; r < Math.ceil(q.n / n); r++) {
      let i = null, b = null; const choix = () => (i === null && (i = this.pierres[j].pop() ?? null), i), m = { c, get i() { return choix(); }, get R() { return mains[choix()]?.R; }, get L() { return mains[choix()]?.L; } }; if (r * n + j >= q.n) break; if (r) F.push({ aller: tas, dit: "chantier" });
      F.push(pas(P, [{ k: 0.42, tient: 0.02, nom: "chantier", prend: m }]), { aller: [mx - Math.sin(cap) * 0.5, mz - Math.cos(cap) * 0.5], par: "porte", dit: "chantier" });
      F.push(pas(cap, [{ k: 0.46, tient: 0.03, nom: "chantier", pose: { c, get i() { return choix(); }, get R() { return m.R; }, get L() { return m.L; }, ou: () => (b ||= cadre(mx, this.s.y + this.mur() - 0.03, mz, gau(cap), haut())) }, fait: (h) => { this.jeu.sons.jouer("ramasse", { g: 0.9, x: h.x, z: h.z, vitesse: 0.8 }); this.jeu.pou.souffler(mx, b.elements[13] + 0.05, mz, { n: 3, r: 0.25, t: 0.5 }); const f = dev(cap, this.n === "puits" ? 0.06 : 0.34); this.poseur(i, cadre(mx + f.x, b.elements[13] - (this.n === "puits" ? 0.16 : 0.02), mz + f.z, gau(cap), haut()).scale(new V3(0.8, 0.8, 0.8)), { d: 0.7, son: "ramasse" }); } }]));
    } F.push(this.regarder(cap)); return F;
  }
  // une poutre du tas jusqu'à l'établi
  f_poutres(p) {
    const r = this.r, { c } = r, e = r.etabli, t = r.tasBois, R = [-0.31, 0.02, -0.066], L = [0.31, 0.02, -0.066], F = [{ aller: [t.x, t.z + 0.6], par: "course", dit: "chantier", fin: () => this.venu() }];
    for (let k = 1; k < r.A.bois.length; k++) { const i = r.A.bois[r.A.bois.length - k], q = r.A.cheville[r.A.bois.length - k]; if (k > 1) F.push({ aller: [t.x, t.z + 0.6], dit: "chantier" }); F.push(pas(P, [{ k: 0.42, tient: 0.02, nom: "chantier", prend: { c, i, R, L, avec: [[q, r.cheville0]] } }]), { aller: [e.x, e.z - 0.95], par: "porte", dit: "chantier" }, this.attendre(() => !this.surBanc && this.bancLibre, 0), { faire: "ouvrage", tours: 1, vitesse: 1.3, cap: 0, pied: 0.46, dit: "chantier", touches: [{ k: 0.55, avant: 0.4, tient: 0.03, apres: 0.2, nom: "chantier", pose: { c, i, R, L, ou: r.surBanc }, fait: (h) => { this.surBanc = [i, q]; this.bancLibre = 0; this.jeu.sons.jouer("planche", { g: 0.8, x: h.x, z: h.z, vitesse: 0.9 }); } }] }); } F.push(this.regarder(C(e.x, e.z - 0.9, this.s.x, this.s.z))); return F;
  }
  // le charpentier enfonce la cheville ; la poutre finie part sur le toit
  f_charpente(p) {
    const r = this.r, { c } = r, { metiers, sons, pou } = this.jeu, e = r.etabli, cap = P, m = p.ports?.find((o) => o.garde), F = [{ aller: [e.x, e.z + 0.60], par: "course", dit: "chantier", fin: () => this.venu() }], S = [e.x, e.z + 0.60]; this.surBanc = [r.A.bois[0], r.A.cheville[0]]; const y = e.y + TABLE + 0.13;
    const ceinture = (o) => o.setFromMatrixPosition(m.N), H = { v: 0 }, tete = (o) => o.set(e.x, y + 0.115 - H.v, e.z), pose = () => { const q = this.surBanc[1]; c.mettre(q, r.surBanc().multiply(r.cheville0).setPosition(e.x, y - 0.02 - H.v, e.z)); };
    const coup = (n) => ({ k: n + 0.71, avant: 0.16, tient: 0.03, apres: 0.14, nom: "chantier", frappe: { i: m?.i, pointe: [0, 0.27, 0.075], axe: [0, 0, 1], manche: [0, 1, 0], deux: 1, vers: () => new V3(0, -1, 0), tenu: (q) => dev(q.cap).add(haut(0.05)), cible: (_, o) => tete(o), sur: () => [c, this.surBanc[1]] }, fait: (q) => { H.v += 0.030; pose(); sons.jouer("planche", { g: 0.75, x: q.x, z: q.z, vitesse: 1.15 + 0.06 * n, ecart: 0.1 }); pou.souffler(e.x, y + 0.03, e.z, { n: 1, r: 0.08, t: 0.35 }); } });
    if (m) F.push({ faire: "debout", tours: 0.2, cap, place: S, dit: "chantier", touches: [{ k: 0.12, avant: 0.10, apres: 0.08, mains: { R: (q, o) => ceinture(o) }, fait: (q) => this.g.changer(q, m.i, { sorte: "noeud", noeud: "prise_R", fondu: 0.35 }) }] });
    for (let k = 0; k < r.A.bois.length; k++) { if (k) F.push(this.attendre(() => this.surBanc, cap)); F.push({ faire: "marteau", tours: 3, cap, place: S, dit: "chantier", debut: () => { H.v = 0; }, touches: [{ k: 0.30, avant: 0.28, tient: 2.5, apres: 0.2, mains: { L: (_, o) => o.set(e.x - 0.23, y, e.z + 0.03) } }, ...[0, 1, 2].map(coup)], fin: () => { const [i, q] = this.surBanc, l = r.cheville0.clone().setPosition(0, 0.045 - H.v, 0); this.surBanc = 0; this.poseur(i, this.toit("bois"), { saut: 0.5, d: 0.75, avec: [q, l] }); this.bancLibre = 1; } }); }
    if (m) F.push({ faire: "debout", tours: 0.24, cap, dit: "chantier", touches: [{ k: 0.13, avant: 0.10, apres: 0.10, fait: (q) => this.g.changer(q, m.i, { sorte: "noeud", noeud: "hips", local: metiers.hanche, fondu: 0.4 }) }] }); F.push(this.regarder(C(...S, this.s.x, this.s.z))); return F;
  }
  // une charge sous le crochet
  f_charges(p) {
    const r = this.r, { c } = r, h = r.chevre, t = r.tasCharge, paille = h.quoi === "paille", R = paille ? [-0.26, 0.05, -0.13] : [-0.31, 0.02, -0.066], L = [-R[0], R[1], R[2]], F = []; const n = r.A.charge.length;
    for (let k = 0; k < n; k++) { const i = r.A.charge[n - 1 - k]; F.push({ aller: [t.x, t.z + 0.75], par: k ? "marche" : "course", dit: "chantier", fin: k ? null : () => this.venu() }, pas(P, [{ k: 0.42, tient: 0.02, nom: "chantier", prend: { c, i, R, L } }]), { aller: [h.x, h.z - CHARGE - 0.75], par: "porte", dit: "chantier" }, this.attendre(() => this.prete === null && r.chevre.charge === null && r.chevre.s === 0, 0)); F.push(pas(0, [{ k: 0.46, tient: 0.03, nom: "chantier", pose: { c, i, R, L, ou: r.sousCrochet }, fait: (q) => { this.prete = i; this.jeu.sons.jouer(paille ? "ramasse" : "planche", { g: 0.6, x: q.x, z: q.z }); } }])); }
    F.push(this.regarder(C(t.x, t.z, this.s.x, this.s.z))); return F;
  }
  // tirer sur la corde : la charge monte de ce que les mains descendent
  f_hisse(p) {
    const r = this.r, h = r.chevre, S = [h.x, h.z + 0.62], cap = P, F = [{ aller: S, par: "course", dit: "chantier", fin: () => this.venu() }], n = r.A.charge.length, tours = 3, V = new V3();
    const main = (c) => (q, o) => { q.membres[c][3].getWorldPosition(o); return r.corde(o, o.y); }, ecart = () => { let e = 0; for (const c of ["R", "L"]) { p.membres[c][3].getWorldPosition(V); e = Math.max(e, Math.hypot(V.x - h.x, V.z - h.z - 0.285)); } return Math.max(0, e - 0.013); };
    for (let k = 0; k < n; k++) {
      F.push({ faire: "guette", cap, place: S, d: 1, dit: "chantier", attend: () => (this.prete !== null && (this.accroche = Math.min(1, (this.accroche || 0) + 0.06)) >= 1) || this.etape === "joie", pendant: () => { if (this.accroche) this.r.hisser(-this.r.creux * this.accroche); } });
      F.push({ faire: "tirer", tours, vitesse: 1.35, cap, place: S, dit: "chantier", debut: () => { h.charge = this.prete; this.accroche = 0; this.y0 = null; this.tire = 0; }, touches: [{ k: 0.22, avant: 0.22, tient: tours - 0.40, apres: 0.18, mains: { R: main("R"), L: main("L") } }, ...[0.3, 1.3, 2.3].map((k) => ({ k, avant: 0.01, apres: 0.01, nom: "chantier", va: { c: r.c, i: r.A.tire, ou: () => r.c.ou[r.A.tire], cible: (_, o) => r.corde(o, h.y + 1.4), mesure: ecart }, sansSuite: 1 }))], pendant: (q) => { const u = q.tg % 1, y = HAUTEUR(u); if (this.y0 !== null && y < this.y0) this.tire += this.y0 - y; this.y0 = y; const e = Math.min(1, this.tire / (tours * 0.69)); r.hisser(-r.creux + (r.course + r.creux) * e); if (u < 0.1 && !q.grince) { q.grince = 1; this.jeu.sons.jouer("manivelle", { g: 0.5, x: h.x, z: h.z }); } else if (u > 0.5) q.grince = 0; },
        fin: () => { const i = h.charge; h.charge = null; this.prete = null; r.c.cacher(r.A.elingue); this.poseur(i, this.toit(h.quoi), { saut: 0.35, d: 0.7, son: h.quoi === "paille" ? "ramasse" : "planche" }); const s0 = h.s; this.jeu.metiers.pousse.push({ t: 0, d: 0.9, f: (e) => { if (h.charge === null) r.hisser(e >= 1 ? 0 : s0 * (1 - e * e * (3 - 2 * e))); } }); } });
    } F.push(this.regarder(C(...S, this.s.x, this.s.z))); return F;
  }
  avance(dt) {
    const { m, pou, sons, vie } = this.jeu, s = this.s, pl = this.plan; this.t += dt; const pR = this.ruine.userData.pose, pN = this.neuf.userData.pose;
    if (this.arrives < this.noms.length && this.etape !== "joie") for (const q of this.noms) { const p = this.jeu.h.par[q]; if (p.e?.par === "course") vie.rapprocher(p, 7); }                        // ceux que l'on ne voit pas ne se font pas attendre
    if (this.etape === "venir" && !m.travail && (this.arrives > 1 || this.t > 4.5)) { this.etape = "deblayer"; this.t = 0; pR.value = 2; sons.jouer("ramasse", { g: 1.2, x: s.x, z: s.z, vitesse: 0.6 }); }
    if (this.etape === "deblayer") { const k = Math.min(1, this.t / 1.9); pR.value = 2 + k; if ((this.nu = (this.nu || 0) - dt) < 0) { this.nu = 0.16; const a = Math.random() * 6.28; pou.souffler(s.x + Math.cos(a) * pl.tour * 0.8, s.y + 0.2 + Math.random() * 1.0, s.z + Math.sin(a) * pl.tour * 0.8, { n: 3, r: 0.6, t: 1.1, v: 0.8 }); } if (k > 0.2 && !this.neuf.visible) { this.neuf.visible = true; this.po(this.neuf); } if (this.neuf.visible) pN.value = pl.base * Math.min(1, (k - 0.2) / 0.6); if (k >= 1) { this.etape = "batir"; this.t = 0; this.ruine.visible = false; this.ote(this.ruine); } }
    if (this.etape === "batir") {
      const tout = this.mis >= this.total || this.t > pl.d * 2.6, plafond = tout ? 1 : Math.min(0.80, (this.mis + 0.45) / this.total); this.k = Math.min(1, Math.max(this.k, Math.min(plafond, this.k + (dt / pl.d) * (tout ? 1.4 : 1)))); const k = this.k, kN = pl.base + (1 - pl.base) * k; pN.value = kN; if (this.n === "puits") this.jeu.treuil.batir(kN); if (this.mis >= this.total - 2 && !this.invites) this.inviter();
      if ((this.nu -= dt) < 0 && k < plafond) { this.nu = 0.42; const a = Math.random() * 6.28, r = pl.tour * (0.75 + Math.random() * 0.2), H = { puits: 1.2, auberge: 3.4, tour: 6 }[this.n] * k; pou.souffler(s.x + Math.cos(a) * r, s.y + H * Math.random(), s.z + Math.sin(a) * r, { n: 2, r: 0.3, t: 0.65, v: 0.5 }); }
      if (k >= 1) { this.etape = "joie"; this.t = 0; pN.value = 1; s.bati = true; s.chantier = false; this.joie(); }
    }
    if (this.etape === "joie" && this.t > 4.4 && !m.travail && !this.rendu) { this.rendu = 1; m.refaire(() => { this.ote(this.neuf); }); }
    if (this.etape === "joie" && this.t > 5.0 && this.rendu && !m.travail) { this.etape = "fini"; for (const n of [...this.noms, ...(this.invites || [])]) vie.appels.delete(n); this.fin?.(); }
  }
  // la fête : tout le village vient se mettre en rang devant le bâtiment, face à nous, un pas entre chacun
  rang(k, n) { const [x, z, l] = this.plan.fete, a = n > 1 ? k / (n - 1) - 0.5 : 0; return [x - a * l, z - (1 - 4 * a * a) * 0.6 + (k % 2) * 0.45]; }
  fete(p, k, n) { const q = this.rang(k, n), v = this.jeu.v; return [{ aller: q, par: "course", dit: "joie" }, { faire: "joie", cap: C(q[0], q[1], v.x, q[1] - 14), d: 99, dit: "joie", vitesse: 0.9 + Math.random() * 0.2, attend: (p) => p.t > 7 + k * 0.5 }]; }
  // les autres laissent leur ouvrage et viennent voir la fin
  inviter() { const { vie, h } = this.jeu, A = h.tous.filter((p) => !this.noms.includes(p.nom) && !p.absent); this.invites = A.map((p) => p.nom); this.monde = this.noms.length + A.length; vie.appeler(this.invites, (q, i) => { const k = i * 2 < this.monde ? i * 2 : i * 2 - this.monde + 1, r = this.rang(k, this.monde); return [{ aller: r, par: "course", dit: "chantier" }, { faire: "guette", cap: C(r[0], r[1], this.s.x, this.s.z), d: 99, dit: "chantier", attend: () => this.etape === "joie" }, ...this.fete(h.par[q], k, this.monde).slice(1)]; }); for (const q of this.invites) vie.rapprocher(h.par[q], 9); }
  joie() { const { vie, h, sons, metiers } = this.jeu; if (!this.invites) this.inviter(); const n = this.monde, pris = new Set(this.invites.map((_, i) => (i * 2 < n ? i * 2 : i * 2 - n + 1))), libres = [...Array(n).keys()].filter((k) => !pris.has(k)); this.r.ranger(metiers); [...this.noms].sort((a, b) => h.par[b].x - h.par[a].x).forEach((q, i) => vie.donner(h.par[q], this.fete(h.par[q], libres[i], n))); sons.jouer("motif_laine", { g: 1.1 }); }
}
// la hauteur des mains quand on tire sur une corde, lue dans l'animation
const TIRE = [1.85, 1.84, 1.81, 1.75, 1.66, 1.53, 1.38, 1.24, 1.16, 1.16, 1.25, 1.38, 1.52, 1.65, 1.75, 1.80, 1.84, 1.85], HAUTEUR = (u) => { const a = u * 17, i = Math.floor(a); return TIRE[i] + (TIRE[Math.min(17, i + 1)] - TIRE[i]) * (a - i); };
