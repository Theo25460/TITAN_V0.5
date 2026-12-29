// Une vague : le brouillard monte, Ruben sonne, tout le monde court au refuge. Les ombres sortent du brouillard, la tour les arrête une à une, les pièges les retiennent. Ce qui passe éteint une lanterne ou troue un toit. Puis le jour revient et l'on ressort. Personne n'est blessé.
import { VAGUE, nombre, passent, grande } from "./vagues.mjs"; import { Toits } from "./toits.mjs"; import { Refuge, REFUGE, dansRefuge } from "./refuge.mjs"; import { Pieges, PIEGES, H } from "./pieges.mjs"; import { Ombres, Faisceau } from "./ombres.mjs"; import { Horde, Guet } from "./horde.mjs"; import { options } from "./moteur.mjs"; import { VAGUE as D, compter } from "./textes.mjs";
const P = Math.PI, doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// là où Ruben sonne, la lampe de la tour, la fenêtre de l'auberge
const SONNE = [1.6, 21.4], LAMPE = { x: 7.6, y: 7.9, z: 21.9 }, FENETRE = [-9.6, 1.5, 6.0, 1.2];
// ce que la caméra regarde à chaque moment, seule. En hauteur (téléphone) et en largeur
const PLANS = { lac: { de: [-1.5, 9.5, 2.0], vers: [-0.6, 0.6, 27], f: 50, vif: 1.1 }, sonne: { de: [0.0, 2.6, 15.6], vers: [1.5, 1.45, 21.4], f: 34, vif: 3.2 }, village: { de: [-5.4, 18.0, -26.5], vers: [-1.4, -1.2, 7.0], f: 45, vif: 2.2 } }, LARGE = { village: { de: [-1.0, 13.5, -20.5], vers: [0.2, 0.2, 7.2], f: 42, vif: 1.6 } };
// où l'on attend son tour devant la porte (mesures du refuge), et où l'on ressort
const DEVANT = [[-0.75, -2.7], [0.75, -2.8], [-1.2, -3.35], [1.2, -3.4], [-0.75, -4.0], [0.8, -4.1], [-1.25, -4.7], [1.25, -4.8], [-0.75, -5.4], [0.8, -5.5], [-1.2, -6.1], [0.2, -6.2]].map(([x, z]) => dansRefuge(x, z)), SEUIL = dansRefuge(0, -2.0), DEDANS = dansRefuge(0, -0.55);
export class Vague {
  constructor(jeu) {
    this.jeu = jeu; this.toits = new Toits(jeu); this.refuge = new Refuge(jeu.metiers, jeu.ch); this.pieges = new Pieges(jeu.metiers, jeu.ch); this.soir = jeu.soir; this.etape = "loin"; this.t = 0; this.k = 0; this.n = Math.max(1, options.vague || 1); this.niveau = Math.min(3, Math.max(1, options.tour || 1)); this.touches = []; this.monde = [];
    this.lampes = this.pieges.lampes; this.soir.poser([...this.lampes.map((l) => [l.x, l.y, l.z, 1]), FENETRE, [...this.seuil(0.45), 1.5], [0, -60, 0, 0], [0, -60, 0, 0]]);
  }
  seuil(y) { const [x, z] = dansRefuge(0, -1.75); return [x, REFUGE.y + y, z]; }
  // on charge en avance, pendant un chantier : rien ne s'arrête quand la vague arrive
  async charger() { if (this.promis) return this.promis; return (this.promis = (async () => { const { m } = this.jeu; this.ombres = await new Ombres(m).charger(); this.faisceau = new Faisceau(m, this.soir); this.horde = new Horde(this.ombres, this.jeu.ch, this.lampes); await this.toits.charger(); this.pret = true; })().catch((e) => { console.warn("vague :", e.message); this.promis = null; })); }
  get enCours() { return !["loin", "reste"].includes(this.etape); }
  get occupe() { return this.enCours || !!this.toits.enCours; }
  aller(e) { this.etape = e; this.t = 0; }
  plan(n) { this.jeu.v.filmer((innerWidth > innerHeight * 0.9 && LARGE[n]) || PLANS[n]); }
  // une semaine plus tard, une autre vague
  suivante() { if (this.etape !== "reste") return; this.n++; this.etape = "loin"; this.touches = []; this.pieges.ranger(); }
  // ------------------------------------------------------------------ elle commence
  commencer() {
    const { i, sons, h, vie } = this.jeu, N = nombre(this.n), arrete = Math.min(N, VAGUE.tour[this.niveau].arrete), reste = passent(this.n, this.niveau); this.touches = []; this.eteintes = []; for (const l of this.soir.lampes) { l.vie = 1; l.rallume = 0; } this.retenues = 0; this.saute = false; this.sonne = false; this.monde = h.tous.filter((p) => !p.absent); this.dedans = 0; this.file = [];
    // ce que feront celles qui passent : les toits encore entiers, les lanternes l'une après l'autre
    const L = [...VAGUE.degats], lamp = [0, 3, 2, 1], passe = []; let k = 0; for (const d of L) { if (passe.length >= reste) break; if (d === "lanterne") { const j = lamp[k++]; if (j !== undefined) passe.push(this.eteindre(j)); } else if (this.jeu.l.sites[d].bati && !this.jeu.l.sites[d].abime) passe.push(this.trouer(d)); }
    while (passe.length < reste) passe.push(this.tourner(passe.length)); this.passe = passe;
    i.fermer(); i.regarder(true); i.vague(true); i.annoncer(...D.arrive(N, arrete), 4800); this.plan("lac"); sons.jouer("efface", { g: 0.8, vitesse: 0.7 }); this.aller("vient");
    if (h.par.ruben) { vie.appeler(["ruben"], () => [{ aller: SONNE, par: "course", dit: "sonne" }, { faire: "guette", cap: 0.1, d: 99, dit: "sonne", attend: () => this.etape !== "vient" }]); vie.rapprocher(h.par.ruben, 3); }
  }
  eteindre(j) { const l = this.lampes[j], a = Math.atan2(-l.x, 24 - l.z), ou = [l.x + Math.sin(a) * 1.35, l.z + Math.cos(a) * 1.35]; return { type: "lanterne", ou, face: l, quoi: () => { this.eteintes.push(j); this.jeu.sons.jouer("eteint", { g: 0.9, x: l.x, z: l.z }); } }; }
  trouer(n) { const ou = n === "auberge" ? [-3.3, 8.6] : [5.9, 19.6], t = this.toits.trous[n].ou; return { type: "toit", n, ou, face: { x: t[0], z: t[2] }, quoi: (q) => { const { pou, sons } = this.jeu; sons.jouer("souffle", { g: 0.9, x: q.x, z: q.z, vitesse: 0.7 }); this.monte = { t: 0, n, a: [q.x, q.y + 1.2, q.z], b: t, pou }; } }; }
  // au-delà des toits et des lanternes : elles tournent un moment autour de la place, puis se défont
  tourner(i) { const a = i * 1.7 + 1; return { type: "feu", ou: [Math.sin(a) * 4.6, 5.5 + Math.cos(a) * 3.2], face: { x: 0, z: 0 }, quoi: () => {} }; }
  // la brume d'une ombre monte jusqu'au toit, puis un morceau tombe
  monter(dt) { const q = this.monte; if (!q) return; q.t += dt; if ((q.p = (q.p || 0) - dt) < 0 && q.t < 0.9) { q.p = 0.07; const k = Math.min(1, q.t / 0.8), [a, b] = [q.a, q.b], y = a[1] + (b[1] + 0.4 - a[1]) * k; q.pou.souffler(a[0] + (b[0] - a[0]) * k * k, y, a[2] + (b[2] - a[2]) * k * k, { n: 3, r: 0.35, t: 1.1, v: 0.25, d: 1.0, ton: [0.10, 0.13, 0.19] }); } if (q.t > 1.0) { this.monte = null; if (this.toits.abimer(q.n)) this.touches.push(q.n); } }
  // ce que l'on touche pendant la vague
  piege(n) { const q = VAGUE.pieges[n], j = this.jeu; if (!this.enCours || !this.pose(n)) return; j.pieces -= q.prix; j.i.compter(j.pieces); this.pieges.allumer(n); this.retenues += this.horde.L.length ? this.horde.retenir(n, q.retient) : 0; this.avant = this.horde.L.length ? this.avant : [...(this.avant || []), n]; const w = PIEGES[n]; j.sons.jouer(n === "clochettes" ? "cloche_essai" : n === "lanternes" ? "lanterne" : "embrase", { g: 1, x: w.x, z: w.z, vitesse: n === "clochettes" ? 1.7 : 1 }); j.i.vague(true); }
  // peut-on s'en servir : pas déjà pris, assez de pièces, et encore quelque chose à retenir
  pose(n) { return this.enCours && !["leve", "rentre"].includes(this.etape) && !this.pieges.etat[n].but && this.jeu.pieces >= VAGUE.pieges[n].prix && this.utile; }
  get utile() { return this.horde.L.length ? this.horde.restent > 0 : (this.avant || []).reduce((a, n) => a + VAGUE.pieges[n].retient, 0) < this.passe.length; }
  // ------------------------------------------------------------------ au refuge
  courir() {
    const { vie, h } = this.jeu, loin = (p) => Math.hypot(p.x - SEUIL[0], p.z - SEUIL[1]), enfant = h.par.nine, L = this.monde.filter((p) => p.nom !== "ruben").sort((a, b) => loin(a) - loin(b)), grand = enfant && L.filter((p) => p !== enfant).sort((a, b) => Math.hypot(a.x - enfant.x, a.z - enfant.z) - Math.hypot(b.x - enfant.x, b.z - enfant.z))[0];
    this.ordre = enfant && !enfant.absent ? [enfant.nom, grand.nom, ...L.filter((p) => p !== enfant && p !== grand).map((p) => p.nom)] : L.map((p) => p.nom); this.refuge.ouvrir(true); vie.appeler(this.ordre, (n, i) => this.entrer(n, i)); this.ordre.forEach((n, i) => vie.rapprocher(h.par[n], i < 2 ? 4 : 5 + i * 1.1));
  }
  // on court devant la porte, on attend son tour, on entre. Nine et l'adulte qui l'accompagne passent les premiers
  entrer(n, i) {
    const a = DEVANT[i % DEVANT.length], cap = Math.atan2(DEDANS[0] - SEUIL[0], DEDANS[1] - SEUIL[1]);
    return [{ aller: a, par: "course", dit: "abriVa", fin: (p) => this.file.push(p.nom) }, { faire: "debout", cap: Math.atan2(SEUIL[0] - a[0], SEUIL[1] - a[1]), d: 99, dit: "abriVa", attend: (p) => { const F = this.file, prem = this.ordre.slice(0, 2).filter((q) => !this.jeu.h.par[q].absent && F.includes(q)); if ((prem.length ? prem[0] : F[0]) !== p.nom || this.jeu.m.t < (this.libre || 0) || this.refuge.k < 0.75) return false; F.splice(F.indexOf(p.nom), 1); this.libre = this.jeu.m.t + 0.5; return true; } }, { faire: "marche", vitesse: 1.45, vers: SEUIL, cap: Math.atan2(SEUIL[0] - a[0], SEUIL[1] - a[1]), d: Math.max(0.35, Math.hypot(SEUIL[0] - a[0], SEUIL[1] - a[1]) / 2.0), dit: "abriVa" }, { faire: "marche", vitesse: 1.2, vers: DEDANS, cap, d: 0.9, dit: "abriVa", fin: (p) => this.cacher(p) }];
  }
  cacher(p) { p.absent = true; p.x = DEDANS[0]; p.z = DEDANS[1]; this.dedans++; }
  // quand le jour revient : la porte s'ouvre, on sort un par un, on se disperse ; quelqu'un rallume les lanternes
  sortir() {
    const { vie, h } = this.jeu, L = ["ruben", ...(this.ordre || []).slice(2).reverse(), ...(this.ordre || []).slice(0, 2)].filter((n) => h.par[n]?.absent); this.refuge.ouvrir(true); this.dehors = 0; const rallume = L.filter((n) => n !== "nine" && n !== "isaure").slice(0, 2); this.aRallumer = [...this.eteintes]; const part = [[], []]; this.aRallumer.forEach((j, i) => part[i % 2].push(j));
    vie.appeler(L, (n, i) => { const p = h.par[n], a = DEVANT[(i * 5 + 3) % DEVANT.length], k = rallume.indexOf(n), t0 = this.jeu.m.t + 0.8 + i * Math.min(0.5, 5 / L.length); p.cap = P + REFUGE.a; return [{ faire: "debout", cap: P + REFUGE.a, d: 99, dit: "abri", attend: () => this.jeu.m.t > t0 && this.refuge.k > 0.75, fin: () => { p.absent = false; this.dehors++; } }, { faire: "marche", vers: SEUIL, cap: P + REFUGE.a, d: 1.05, dit: "abri" }, ...(k >= 0 && part[k].length ? [...part[k].flatMap((j) => this.rallumer(j)), { faire: "debout", d: 0.4, dit: "rallume", fin: () => vie.appels.delete(n) }] : [{ aller: a, par: "marche", dit: "abri" }, { faire: i % 2 ? "guette" : "debout", cap: 0.6 - (i % 4) * 0.4, d: 1.6 + (i % 3) * 0.7, dit: "abri", fin: () => vie.appels.delete(n) }])]; });
     }
  rallumer(j) { const l = this.lampes[j], [px, pz] = l.pied, dx = l.x - px, dz = l.z - pz, d = Math.hypot(dx, dz), ou = [l.x + (dx / d) * 0.36, l.z + (dz / d) * 0.36], cap = Math.atan2(-dx, -dz); return [{ aller: ou, par: "marche", dit: "rallume" }, { faire: "etendre", tours: 1, vitesse: 1.15, cap, place: ou, dit: "rallume", touches: [{ k: 0.5, avant: 0.35, tient: 0.10, apres: 0.3, nom: "rallumer", mains: { R: (q, o) => o.set(l.x + 0.02, l.y - 0.11, l.z), L: (q, o) => o.set(l.x - 0.03, l.y - 0.12, l.z) }, fait: () => { this.soir.lampes[j].rallume = 1; this.eteintes = this.eteintes.filter((q) => q !== j); this.jeu.sons.jouer("lanterne", { g: 1, x: l.x, z: l.z }); } }] }]; }
  // ------------------------------------------------------------------ le temps qui passe
  avance(dt) {
    this.refuge.avance(dt); this.pieges.avance(dt); this.toits.avance(dt, ["leve", "rentre", "reste"].includes(this.etape)); if (!this.pret) return;
    if (this.enCours) { this.t += dt; this["e_" + this.etape](dt); } this.monter(dt); this.lumiere(dt);
  }
  lumiere(dt) {
    if (!this.enCours && !this.sale) return; this.sale = this.enCours; const S = this.soir, L = S.lampes, F = this.jeu.f; L.slice(0, this.lampes.length).forEach((l, j) => { if (l.rallume) { l.vie = Math.min(1, l.vie + dt / 0.5); if (l.vie >= 1) l.rallume = 0; } else if (this.eteintes?.includes(j)) l.vie = Math.max(0, l.vie - dt / 0.45); });
    const n = this.lampes.length; for (const [i, q] of [["lanternes", n + 2], ["braises", n + 3]].map(([a, b]) => [this.pieges.lumiere(a), b])) Object.assign(L[q], { x: i[0], y: i[1], z: i[2], f: i[3] });
    // le feu baisse tant que les ombres approchent, et repart avec le jour
    const but = ["defend", "abri"].includes(this.etape) ? 0.40 : this.enCours && this.etape !== "vient" && this.etape !== "sonne" ? 0.8 : 1; this.feu = (this.feu ?? 1) + (but - (this.feu ?? 1)) * Math.min(1, dt * (but < 0.5 ? 0.16 : 0.5)); if (!this.enCours) this.feu = 1; F.haut.value = this.feu; S.feu = 0.35 + 0.65 * this.feu; S.regler(this.k);
    const plus = (this.faisceau.plus = []), on = doux(0.15, 0.6, this.k); if (on > 0.01) { this.pieges.halos(plus, on); const [x, y, z] = this.seuil(0.17); plus.push([x, y, z + 0.18, -(0.9 + 0.1 * Math.sin(this.jeu.m.t * 5)) * on * (1 - this.refuge.k * 0.6)]); } this.ombres.ranger(); this.faisceau.ranger(n + 1);
  }
  peutAgir(f) { return this.etape === "defend" && this.tv > 17 + this.passe.indexOf(f) * Math.min(2.6, 13 / this.passe.length); }
  e_vient(dt) { this.k = Math.max(this.k, 0.42 * doux(0, 3.3, this.t)); if (this.t > 3.0) { this.plan("sonne"); this.aller("sonne"); } }
  e_sonne(dt) {
    const { vie, h, sons } = this.jeu, r = h.par.ruben; this.k = 0.42 + 0.23 * doux(0, 3.4, this.t);
    if (!this.sonne && (!r || (!r.e?.aller && this.t > 0.35) || this.t > 4)) { this.sonne = true; this.t = 0; sons.cor(); if (r) vie.donner(r, [{ faire: "cor", outil: "soi", cap: P + 0.35, d: 2.9, dit: "sonne", pendant: (p) => { if (!p.pret_) { p.pret_ = 1; p.tg = Math.max(p.tg, 0.16); } }, fin: (p) => (p.pret_ = 0) }, ...this.entrer("ruben", 11)]); this.courir(); }
    if (this.sonne && this.t > 2.9) { this.plan("village"); if (r) vie.rapprocher(r, 9); this.horde.former(this.n, nombre(this.n), this.passe); this.guet = new Guet(LAMPE, this.faisceau, this.horde, this.niveau, Math.min(nombre(this.n) - this.passe.length, VAGUE.tour[this.niveau].arrete)); for (const n of this.avant || []) this.retenues += this.horde.retenir(n, VAGUE.pieges[n].retient); this.avant = null; this.tv = 0; this.jeu.i.vague(true); this.aller("abri"); }
  }
  jouer(dt, allume) { this.tv += dt; this.horde.avance(dt, this); this.guet.avance(dt, allume, (o) => { const n = this.guet.faites; this.jeu.sons.jouer("cloche_essai", { g: 0.34, x: o.q.x, z: o.q.z, vitesse: [2.4, 2.7, 3.2, 3.6, 2.4 * 1.5][n % 5] }); }); if (this.restaient !== this.horde.restent) { this.restaient = this.horde.restent; this.jeu.i.vague(true); } }
  e_abri(dt) {
    this.k = 0.65 + 0.35 * doux(0, 5, this.t); this.jouer(dt, this.t > 2.6); const { vie, h } = this.jeu, reste = this.monde.filter((p) => !p.absent); for (const p of reste) if (!p.vu && p.e?.par === "course") vie.rapprocher(p, 7);
    if (this.t > 15) for (const p of reste) if (!p.vu || this.t > 20) { vie.donner(p, []); this.cacher(p); } if (!reste.length) { this.refuge.ouvrir(false); if (this.refuge.but !== this.claque) { this.claque = 0; this.jeu.sons.jouer("planche", { g: 1.2, x: REFUGE.x, z: REFUGE.z, vitesse: 0.75 }); } this.aller("defend"); }
  }
  e_defend(dt) { this.jouer(dt, !this.horde.finie || this.t < 3); if ((this.horde.finie && this.t > 6 && !this.monte) || this.t > 48) { this.jeu.i.vague(false); this.jeu.sons.jouer("apaisement", { g: 0.7 }); this.aller("leve"); } }
  e_leve(dt) { this.guet.avance(dt, false, () => {}); this.horde.avance(dt, this); this.k = 1 - 0.58 * doux(0.2, 4.2, this.t); if (!this.sorti && this.t > 0.9) { this.sorti = 1; this.sortir(); } if (this.sorti && this.t > 4.4) { this.sorti = 0; this.aller("rentre"); } }
  e_rentre(dt) { this.k = 0.42 * (1 - doux(0, 3.4, this.t)); if (this.t > 1.4 && !this.rendu) { this.rendu = 1; this.refuge.ouvrir(false); this.jeu.v.filmer(null, 2.2); } if (this.t > 3.5 && this.dehors >= this.monde.length) { this.rendu = 0; this.finir(); } }
  finir() { this.k = 0; this.ombres.vider(); this.horde.L = []; this.guet = null; this.aller("reste"); this.lumiere(0.1); this.jeu.i.vague(false); this.jeu.apresVague(this.touches); }
  // « Passer » : l'écran s'assombrit, et l'on retrouve le village au matin, avec ce qui serait arrivé
  sauter() {
    const { vie, h, v } = this.jeu; if (!this.enCours) return; const F = this.horde.L.length ? this.horde.L.filter((o) => o.fin && !o.fait).map((o) => o.fin) : this.passe.slice(Math.min(this.passe.length, (this.avant || []).reduce((a, n) => a + VAGUE.pieges[n].retient, 0))); if (this.monte) { if (this.toits.abimer(this.monte.n)) this.touches.push(this.monte.n); this.monte = null; } for (const f of F) if (f.n && this.toits.abimer(f.n)) this.touches.push(f.n);
    this.avant = null; this.eteintes = []; for (const l of this.soir.lampes) { l.vie = 1; l.rallume = 0; } for (const p of this.monde) p.absent = false; this.monde.forEach((p, i) => { const a = 0.4 + i * 0.73, r = 3.0 + (i % 3) * 0.7; vie.donner(p, [{ faire: "debout", d: 0.5 + i * 0.3, dit: "pause" }]); const [cx, cz] = this.jeu.ch.case(Math.sin(a) * r, 1.6 + Math.cos(a) * r) || [0, 0]; p.x = this.jeu.ch.X(cx); p.z = this.jeu.ch.Z(cz); p.y = this.jeu.ch.sol(p.x, p.z); p.assis = 0; vie.appels.delete(p.nom); }); this.refuge.ouvrir(false); this.refuge.poser(0); v.film = null; if (this.guet) { this.guet.k = 0; for (const b of this.guet.B) this.faisceau.viser(LAMPE, b, 0, 0.1, b.i); } this.sorti = this.rendu = 0; this.finir();
  }
}
