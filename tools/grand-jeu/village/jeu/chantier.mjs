// Bâtir : les habitants accourent, déblaient la ruine, puis montent le bâtiment avec ce qui attend devant. Il ne monte que si une pierre, une poutre ou une botte de paille y arrive vraiment.
import { Vector3 as V3 } from "../../chapitre-1/lib/three.mjs"; import { cadre, dev, gau, haut } from "./prises.mjs"; import { TABLE, CHARGE } from "./reserve.mjs"; import { FICHES, plan as planDe } from "./batiments.mjs";
const P = Math.PI, C = (x, z, ax, az) => Math.atan2(ax - x, az - z), pas = (cap, touches, o = {}) => ({ faire: "pencher", tours: 1, vitesse: 1.9, cap, touches, pied: 0.47, dit: "chantier", ...o });
// qui fait quoi, selon combien l'on est : personne ne monte de charge s'il n'y a personne pour tirer sur la corde
function postes(r, n) { if (!r.chevre) return ["charpente", "pierres", "pierres", "poutres"].slice(0, n); if (n < 3 || (n === 3 && r.pierres)) return ["charpente", "poutres", "pierres"].slice(0, n); return ["charpente", "charges", "hisse", "poutres", ...(r.pierres ? ["pierres"] : [])].slice(0, n); }
export class Chantier {
  // cible : le niveau que l'on bâtit ; k sur etapes : l'étape que l'on pose. Un premier niveau n'en a qu'une : on déblaie la ruine, puis tout monte
  constructor(jeu, n, { cible = 1, k = 1, etapes = 1 } = {}, fin) {
    if (!jeu) return;                                                             // reparation.mjs reprend les mêmes postes, sans chantier
    const { m, l, v, vie, h } = jeu, s = jeu.l.sites[n], f = FICHES[n], neuve = s.montre !== cible; Object.assign(this, { jeu, n, fin, plan: planDe(f, "chantier", cible), haut: f.chantier.haut[cible - 1], cible, num: k, entier: k >= etapes, t: 0, etape: "venir", s, arrives: 0, k: 0, mis: 0, surBanc: 0, prete: null }); this.duree = etapes > 1 ? 7 : this.plan.d; const part = (q) => (cible === 1 ? this.plan.base + (1 - this.plan.base) * q / etapes : 0.1 + (0.9 * q) / etapes); this.de = part(k - 1); this.a = this.entier ? 1 : part(k);
    const r = (this.r = jeu.reserves[n]); s.chantier = true; this.po = (o) => (m.mobiles.includes(o) || m.mobiles.push(o)); this.ote = (o) => { const i = m.mobiles.indexOf(o); if (i >= 0) m.mobiles.splice(i, 1); }; this.ruine = cible === 1 && neuve ? s.la : null; this.neuf = s.e[cible];
    // un bâtiment qui grandit : sa forme suivante commence comme l'ancienne, on la met à sa place sans que rien ne bouge
    if (this.ruine) { this.po(this.ruine); this.neuf.visible = false; } else { const av = s.montre; if (neuve) { l.montrer(n, cible); l.oublier(n, av); } this.neuf.userData.pose.value = this.de; this.po(this.neuf); l.tous(); }
    jeu.ch.batir(f.fichier, s.niveau, cible); const garde = m.porteurs; m.porteurs = garde.filter((o) => o !== this.ruine && o !== this.neuf); m.refaire(); m.porteurs = garde;               // ce qui change passe dans l'ombre qui bouge
    this.pierres = (r.tasPierre || []).map((L) => [...L]);
    // chacun prend le poste le plus proche ; Tomaz est charpentier, Isaure a sa canne. Nine ne travaille pas : elle vient regarder
    v.cadrer(this.plan.vue, 1.5); const libres = h.tous.filter((p) => !p.absent && p.nom !== "nine"), loin = (p) => Math.hypot(p.x - s.x, p.z - s.z) + (p.nom === "isaure" ? 60 : 0); libres.sort((a, b) => loin(a) - loin(b)); const P_ = (this.postes = postes(r.plan, libres.length)), eq = libres.slice(0, P_.length), i = libres.findIndex((p) => p.nom === "tomaz"), a = (q) => P_.includes(q); if (i >= 0) { const T = libres[i]; if (eq.includes(T)) eq.splice(eq.indexOf(T), 1); else eq.pop(); eq.unshift(T); }
    this.noms = eq.map((p) => p.nom); let mur = 0;
    this.total = (a("pierres") ? r.A.pierre.length : 0) + (a("poutres") ? r.A.bois.length : 1) + (a("hisse") ? r.A.charge.length : 0);          // on n'attend que ce que quelqu'un apporte
    vie.appeler(this.noms, (q, i) => { const n = this.postes[i]; return this["f_" + n](h.par[q], n === "pierres" ? mur++ : 0); }); for (const q of this.noms) vie.rapprocher(h.par[q], 9);
  }
  get g() { return this.jeu.h.prises; }
  // la hauteur où en est le mur, et ce que le bâtiment gagne quand une pièce y arrive
  mur() { return Math.min(this.plan.mur, Math.max(0.02, ((this.neuf.userData.pose.value * 1.12 - 0.05) / 0.4) * (this.plan.pas || 3.4))); }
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
    const { c, mains, plan } = this.r, q = plan.pierres, N = plan.murs.length, n = this.postes.filter((x) => x === "pierres").length, F = []; let cap = 0;
    for (let r = 0; r < Math.ceil(q.n / n); r++) {
      // seul, on va d'un tas à l'autre
      const g = (j + (n < N ? r : 0)) % N, [mx, mz, vers] = plan.murs[g], tas = [q.x + (g - (N - 1) / 2) * 1.35, q.z + 0.62]; cap = vers; if (!r) F.push({ aller: tas, par: "course", dit: "chantier", fin: () => this.venu() });
      let i = null, b = null; const choix = () => (i === null && (i = this.pierres[g].pop() ?? null), i), m = { c, get i() { return choix(); }, get R() { return mains[choix()]?.R; }, get L() { return mains[choix()]?.L; } }; if (r * n + j >= q.n) break; if (r) F.push({ aller: tas, dit: "chantier" });
      F.push(pas(P, [{ k: 0.42, tient: 0.02, nom: "chantier", prend: m }]), { aller: [mx - Math.sin(vers) * 0.5, mz - Math.cos(vers) * 0.5], par: "porte", dit: "chantier" });
      F.push(pas(vers, [{ k: 0.46, tient: 0.03, nom: "chantier", pose: { c, get i() { return choix(); }, get R() { return m.R; }, get L() { return m.L; }, ou: () => (b ||= cadre(mx, this.s.y + this.mur() - 0.03, mz, gau(vers), haut())) }, fait: (h) => { this.jeu.sons.jouer("ramasse", { g: 0.9, x: h.x, z: h.z, vitesse: 0.8 }); this.jeu.pou.souffler(mx, b.elements[13] + 0.05, mz, { n: 3, r: 0.25, t: 0.5 }); const f = dev(vers, this.plan.fond || 0.34); this.poseur(i, cadre(mx + f.x, b.elements[13] - (this.plan.fond ? 0.16 : 0.02), mz + f.z, gau(vers), haut()).scale(new V3(0.8, 0.8, 0.8)), { d: 0.7, son: "ramasse" }); } }]));
    } F.push(this.regarder(cap)); return F;
  }
  // une poutre du tas jusqu'à l'établi
  f_poutres(p) {
    const r = this.r, { c } = r, e = r.etabli, t = r.tasBois, R = [-0.31, 0.02, -0.066], L = [0.31, 0.02, -0.066], F = [{ aller: [t.x, t.z + 0.6], par: "course", dit: "chantier", fin: () => this.venu() }];
    for (let k = 1; k < r.A.bois.length; k++) { const i = r.A.bois[r.A.bois.length - k], q = r.A.cheville[r.A.bois.length - k]; if (k > 1) F.push({ aller: [t.x, t.z + 0.6], dit: "chantier" }); F.push(pas(P, [{ k: 0.42, tient: 0.02, nom: "chantier", prend: { c, i, R, L, avec: [[q, r.cheville0]] } }]), { aller: [e.x, e.z - 0.95], par: "porte", dit: "chantier" }, this.attendre(() => !this.surBanc && this.bancLibre, 0), { faire: "ouvrage", tours: 1, vitesse: 1.3, cap: 0, pied: 0.46, dit: "chantier", touches: [{ k: 0.55, avant: 0.4, tient: 0.03, apres: 0.2, nom: "chantier", pose: { c, i, R, L, ou: r.surBanc }, fait: (h) => { this.surBanc = [i, q]; this.bancLibre = 0; this.jeu.sons.jouer("planche", { g: 0.8, x: h.x, z: h.z, vitesse: 0.9 }); } }] }); } F.push(this.regarder(C(e.x, e.z - 0.9, this.s.x, this.s.z))); return F;
  }
  // le charpentier enfonce la cheville ; la poutre finie part sur le toit
  f_charpente(p) {
    const r = this.r, { c } = r, { metiers, sons, pou } = this.jeu, e = r.etabli, cap = P, im = r.A.marteau, F = [{ aller: [e.x, e.z + 0.60], par: "course", dit: "chantier", fin: () => this.venu() }], S = [e.x, e.z + 0.60]; this.surBanc = [r.A.bois[0], r.A.cheville[0]]; const y = e.y + TABLE + 0.13;
    const H = { v: 0 }, tete = (o) => o.set(e.x, y + 0.115 - H.v, e.z), pose = () => { const q = this.surBanc[1]; c.mettre(q, r.surBanc().multiply(r.cheville0).setPosition(e.x, y - 0.02 - H.v, e.z)); };
    const coup = (n) => ({ k: n + 0.71, avant: 0.16, tient: 0.03, apres: 0.14, nom: "chantier", frappe: { i: im, pointe: [0, 0.27, 0.075], axe: [0, 0, 1], manche: [0, 1, 0], deux: 1, vers: () => new V3(0, -1, 0), tenu: (q) => dev(q.cap).add(haut(0.05)), cible: (_, o) => tete(o), sur: () => [c, this.surBanc[1]] }, fait: (q) => { H.v += 0.030; pose(); sons.jouer("planche", { g: 0.75, x: q.x, z: q.z, vitesse: 1.15 + 0.06 * n, ecart: 0.1 }); pou.souffler(e.x, y + 0.03, e.z, { n: 1, r: 0.08, t: 0.35 }); } });
    F.push({ faire: "ouvrage", vitesse: 1.6, tours: 1, cap, place: S, dit: "chantier", touches: [{ k: 0.42, avant: 0.3, tient: 0.02, nom: "marteau", prend: { c, i: im, sorte: "R", R: [0, 0.02, 0], rentre: () => c.mettre(im, r.ouMarteau()) }, fait: (q) => this.g.changer(q, im, { sorte: "noeud", noeud: "prise_R", fondu: 0.35 }) }] });
    for (let k = 0; k < (this.postes.includes("poutres") ? r.A.bois.length : 1); k++) { if (k) F.push(this.attendre(() => this.surBanc, cap)); F.push({ faire: "marteau", tours: 3, cap, place: S, dit: "chantier", debut: () => { H.v = 0; }, touches: [{ k: 0.30, avant: 0.28, tient: 2.5, apres: 0.2, mains: { L: (_, o) => o.set(e.x - 0.23, y, e.z + 0.03) } }, ...[0, 1, 2].map(coup)], fin: () => { const [i, q] = this.surBanc, l = r.cheville0.clone().setPosition(0, 0.045 - H.v, 0); this.surBanc = 0; this.poseur(i, this.toit("bois"), { saut: 0.5, d: 0.75, avec: [q, l] }); this.bancLibre = 1; } }); }
    F.push({ faire: "ouvrage", vitesse: 1.6, tours: 1, cap, place: S, dit: "chantier", debut: (q) => this.g.changer(q, im, { sorte: "R", noeud: null, R: [0, 0.02, 0], fondu: 0.3 }), touches: [{ k: 0.5, avant: 0.3, tient: 0.02, nom: "marteau", pose: { c, i: im, R: [0, 0.02, 0], ou: r.ouMarteau } }] }); F.push(this.regarder(C(...S, this.s.x, this.s.z))); return F;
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
        fin: () => { const i = h.charge; h.charge = null; this.prete = null; if (i === null) { r.hisser(0); return; } r.c.cacher(r.A.elingue); this.poseur(i, this.toit(h.quoi), { saut: 0.35, d: 0.7, son: h.quoi === "paille" ? "ramasse" : "planche" }); const s0 = h.s; this.jeu.metiers.pousse.push({ t: 0, d: 0.9, f: (e) => { if (h.charge === null) r.hisser(e >= 1 ? 0 : s0 * (1 - e * e * (3 - 2 * e))); } }); } });
    } F.push(this.regarder(C(...S, this.s.x, this.s.z))); return F;
  }
  avance(dt) {
    const { m, pou, sons, vie, metiers } = this.jeu, s = this.s, pl = this.plan; this.t += dt; const pR = this.ruine?.userData.pose, pN = this.neuf.userData.pose;
    if (this.arrives < this.noms.length && this.etape !== "joie") for (const q of this.noms) { const p = this.jeu.h.par[q]; if (p.e?.par === "course") vie.rapprocher(p, 7); }                        // ceux que l'on ne voit pas ne se font pas attendre
    if (this.etape === "venir" && !m.travail && (this.arrives > 1 || this.t > 4.5)) { this.t = 0; if (!pR) { this.etape = "batir"; this.nu = 0; return; } this.etape = "deblayer"; pR.value = 2; sons.jouer("ramasse", { g: 1.2, x: s.x, z: s.z, vitesse: 0.6 }); }
    if (this.etape === "deblayer") { const k = Math.min(1, this.t / 1.9); pR.value = 2 + k; if ((this.nu = (this.nu || 0) - dt) < 0) { this.nu = 0.16; const a = Math.random() * 6.28; pou.souffler(s.x + Math.cos(a) * pl.tour * 0.8, s.y + 0.2 + Math.random() * 1.0, s.z + Math.sin(a) * pl.tour * 0.8, { n: 3, r: 0.6, t: 1.1, v: 0.8 }); } if (k > 0.2 && !this.neuf.visible) { this.neuf.visible = true; this.po(this.neuf); } if (this.neuf.visible) pN.value = this.de * Math.min(1, (k - 0.2) / 0.6); if (k >= 1) { this.etape = "batir"; this.t = 0; this.jeu.l.montrer(this.n, this.cible); pN.value = this.de; this.ote(this.ruine); this.jeu.l.oublier(this.n, 0); } }
    if (this.etape === "batir") {
      const D = this.duree, tout = this.mis >= this.total || this.t > D * 2 + 14, plafond = tout ? 1 : Math.min(0.80, (this.mis + 0.45) / this.total); this.k = Math.min(1, Math.max(this.k, Math.min(plafond, this.k + (dt / D) * (tout ? 2 : 1)))); const k = this.k, kN = this.de + (this.a - this.de) * k; pN.value = kN; if (this.n === "puits") this.jeu.treuil.batir(kN); if (this.entier && this.mis >= this.total - 2 && !this.invites) this.inviter();
      if ((this.nu -= dt) < 0 && k < plafond) { this.nu = 0.42; const a = Math.random() * 6.28, r = pl.tour * (0.75 + Math.random() * 0.2), H = this.haut * kN; pou.souffler(s.x + Math.cos(a) * r, s.y + H * Math.random(), s.z + Math.sin(a) * r, { n: 2, r: 0.3, t: 0.65, v: 0.5 }); }
      if (k >= 1) { this.etape = "joie"; this.t = this.entier ? 0 : 3.4; pN.value = this.a; s.etape = this.entier ? 0 : this.num; if (this.entier) s.niveau = this.cible; s.chantier = false; this.jeu.ch.batir(FICHES[this.n].fichier, this.cible, ...(this.entier ? [] : [s.niveau])); this.entier ? this.joie() : this.r.ranger(metiers); }
    }
    if (this.etape === "joie" && this.t > 4.4 && !m.travail && !this.rendu) { this.rendu = 1; m.refaire(() => { this.ote(this.neuf); }); }
    if (this.etape === "joie" && this.t > 5.0 && this.rendu && !m.travail) { this.etape = "fini"; if (this.entier) for (const n of [...this.noms, ...(this.invites || [])]) vie.appels.delete(n); else vie.liberer(this.noms); this.fin?.(); }
  }
  // la fête : tout le village vient se mettre en rang, en rangs de six, sans se croiser : de quoi passer entre deux personnes, devant le bâtiment, face à nous, un pas entre chacun
  rang(k, n) { const [x, z, l] = this.plan.fete, R = Math.ceil(n / 6), r = k % R, i = Math.floor(k / R), N = Math.ceil((n - r) / R), a = N > 1 ? i / (N - 1) - 0.5 : 0; return [x - a * l + (r ? 0.3 : 0), z - (1 - 4 * a * a) * 0.6 + (i % 2) * 0.25 - r * 0.8]; }
  // la même chose sur le sol libre : une place prise par un étal ou une souche se décale, sans se rapprocher à moins de 70 cm d'une autre
  place(k, n) {
    if (this.places?.length !== n) { const { ch } = this.jeu, L = (this.places = []), seul = (x, z) => !ch.ferme(x, z) && L.every(([a, b]) => Math.hypot(a - x, b - z) >= 0.7); for (let i = 0; i < n; i++) { const [x, z] = this.rang(i, n); let q = [x, z]; for (let r = 0; r < 12 && !seul(...q); r++) for (let a = 0; a < 16; a++) { const t = [x + Math.cos(a / 2.546) * (r + 1) * 0.2, z - Math.sin(a / 2.546) * (r + 1) * 0.2]; if (seul(...t)) { q = t; break; } } L.push(q); } } return this.places[k];
  }
  fete(p, k, n) { const q = this.place(k, n), v = this.jeu.v; return [{ aller: q, par: "course", dit: "joie", aPeuPres: 1 }, { faire: "joie", cap: C(q[0], q[1], v.x, q[1] - 14), d: 99, dit: "joie", vitesse: 0.9 + Math.random() * 0.2, attend: (p) => p.t > 7 + k * 0.5 }]; }
  // Les autres laissent leur ouvrage et viennent voir la fin. Le premier arrivé va le plus loin : personne n'a à passer devant personne. Ceux du chantier gardent les places du bout le plus proche d'eux
  inviter() {
    const { vie, h } = this.jeu, [fx, fz] = this.plan.fete, A = h.tous.filter((p) => !this.noms.includes(p.nom) && !p.absent), n = (this.monde = this.noms.length + A.length), R = Array.from({ length: n }, (_, k) => this.place(k, n)), moi = this.noms.map((q) => h.par[q]), mx = moi.reduce((a, p) => a + p.x, 0) / moi.length, mz = moi.reduce((a, p) => a + p.z, 0) / moi.length;
    const L = [...R.keys()].sort((a, b) => Math.hypot(R[a][0] - mx, R[a][1] - mz) - Math.hypot(R[b][0] - mx, R[b][1] - mz)); this.gardees = L.slice(0, moi.length); const D = (p) => Math.hypot(p.x - fx, p.z - fz), cx = A.reduce((a, p) => a + p.x, 0) / (A.length || 1), cz = A.reduce((a, p) => a + p.z, 0) / (A.length || 1), P_ = L.slice(moi.length).sort((a, b) => Math.hypot(R[b][0] - cx, R[b][1] - cz) - Math.hypot(R[a][0] - cx, R[a][1] - cz)); A.sort((a, b) => D(a) - D(b)); this.invites = A.map((p) => p.nom);
    const { v } = this.jeu, vue = this.plan.vue; if (v.regarde(vue)) v.rassembler(vue, [...R, [this.s.x, this.s.z]], 2.4);          // tout le monde arrive : la vue glisse pour montrer le bâtiment et ceux qui le fêtent
    vie.appeler(this.invites, (q, i) => [{ aller: R[P_[i]], par: "course", dit: "chantier", aPeuPres: 1 }, { faire: "guette", cap: C(...R[P_[i]], this.s.x, this.s.z), d: 99, dit: "chantier", attend: () => this.etape === "joie" }, ...this.fete(h.par[q], P_[i], n).slice(1)]); for (const q of this.invites) vie.rapprocher(h.par[q], 9);
  }
  // à chacun sa place, de sorte que les chemins ne se croisent pas : le partage où l'on marche le moins
  partager(P_, L, n) { let mieux = null, md = 1e9; const D = P_.map((p) => L.map((k) => { const [x, z] = this.place(k, n); return (p.x - x) ** 2 + (p.z - z) ** 2; })), va = (i, pris, d) => { if (d >= md) return; if (i === P_.length) { md = d; mieux = pris; return; } L.forEach((k, j) => { if (!pris.includes(k)) va(i + 1, [...pris, k], d + D[i][j]); }); }; va(0, [], 0); return mieux; }
  joie() { const { vie, h, sons, metiers } = this.jeu; if (!this.invites) this.inviter(); const n = this.monde; this.r.ranger(metiers); const L = this.partager(this.noms.map((q) => h.par[q]), this.gardees, n); this.noms.forEach((q, i) => vie.donner(h.par[q], this.fete(h.par[q], L[i], n))); sons.jouer("motif_laine", { g: 1.1 }); }
}
// la hauteur des mains quand on tire sur une corde, lue dans l'animation
const TIRE = [1.85, 1.84, 1.81, 1.75, 1.66, 1.53, 1.38, 1.24, 1.16, 1.16, 1.25, 1.38, 1.52, 1.65, 1.75, 1.80, 1.84, 1.85], HAUTEUR = (u) => { const a = u * 17, i = Math.floor(a); return TIRE[i] + (TIRE[Math.min(17, i + 1)] - TIRE[i]) * (a - i); };
