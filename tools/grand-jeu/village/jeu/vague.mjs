// Une vague : le brouillard monte, Ruben sonne, tout le monde court au refuge. Les ombres sortent du brouillard, la tour les arrête une à une, les pièges les retiennent. Ce qui passe éteint une lanterne ou troue un toit. Puis le jour revient et l'on ressort. Personne n'est blessé.
import { PIEGES as PRIX, FAISCEAUX, essais, grande, prevision, prixReparer, prixNeuf } from "./vagues.mjs"; import { FICHES } from "./batiments.mjs"; import { Toits } from "./toits.mjs"; import { Refuge, REFUGE, dansRefuge } from "./refuge.mjs"; import { Pieges, PIEGES, H } from "./pieges.mjs"; import { Ombres, Faisceau } from "./ombres.mjs"; import { Horde, Guet, Foyer } from "./horde.mjs"; import { Grande } from "./grande.mjs"; import { options } from "./moteur.mjs"; import { VAGUE as D, compter } from "./textes.mjs";
const P = Math.PI, doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// là où Ruben sonne, la lampe de la tour, la fenêtre de l'auberge
const SONNE = [1.6, 21.4], LAMPE = { x: 7.6, y: 7.9, z: 21.9 }, FENETRE = [-9.6, 1.5, 6.0, 1.2];
// ce que la caméra regarde à chaque moment, seule. En hauteur (téléphone) et en largeur
const PLANS = { lac: { de: [-1.5, 9.5, 2.0], vers: [-0.6, 0.6, 27], f: 50, vif: 1.1 }, sonne: { de: [0.0, 2.6, 15.6], vers: [1.5, 1.45, 21.4], f: 34, vif: 3.2 }, village: { de: [-5.4, 18.0, -26.5], vers: [-1.4, -1.2, 7.0], f: 45, vif: 1.5 }, guet: { de: [-2.2, 12.5, -7.0], vers: [-0.6, -1.5, 15.0], f: 50, vif: 0.9 }, heron: { de: [-1.0, 10.5, -3.5], vers: [1.5, 1.6, 21.0], f: 50, vif: 0.8 } }, LARGE = { village: { de: [-1.0, 13.5, -20.5], vers: [0.2, 0.2, 7.2], f: 42, vif: 1.6 }, guet: { de: [-0.8, 10.0, -4.0], vers: [-0.6, 0.0, 17.0], f: 40, vif: 0.9 }, heron: { de: [-0.8, 9.0, -4.0], vers: [1.2, 2.6, 21.0], f: 42, vif: 0.8 } };
// où l'on attend son tour devant la porte (mesures du refuge), et où l'on ressort
// deux files, une de chaque côté de l'allée : on arrive par son côté, personne ne coupe la file
const FILES = [-1, 1].map((s) => [[0.80, -2.75], [1.28, -3.35], [0.78, -3.95], [1.25, -4.75], [0.78, -5.35], [1.28, -6.00], [0.80, -6.65], [1.30, -7.30]].map(([x, z]) => dansRefuge(s * x, z))), SEUIL = dansRefuge(0, -2.0), DEDANS = dansRefuge(0, -0.55), entre2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), vers2 = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
// les villages prêtés de l'essai, aux niveaux que le jeu sait dessiner
export const ESSAIS = essais(Object.fromEntries(Object.entries(FICHES).map(([n, f]) => [n, f.max])));
export class Vague {
  constructor(jeu) {
    this.jeu = jeu; this.toits = new Toits(jeu); this.refuge = new Refuge(jeu.metiers, jeu.ch); this.pieges = new Pieges(jeu.metiers, jeu.ch); this.grande = new Grande(jeu); this.soir = jeu.soir; this.etape = "loin"; this.t = 0; this.k = 0; this.n = Math.max(1, options.vague || 1); this.poses = []; this.touches = []; this.monde = []; this.montent = [];
    this.lampes = this.pieges.lampes; this.soir.poser([...this.lampes.map((l) => [l.x, l.y, l.z, 1]), FENETRE, [...this.seuil(0.45), 1.5], [0, -60, 0, 0], [0, -60, 0, 0]]);
  }
  seuil(y) { const [x, z] = dansRefuge(0, -1.75); return [x, REFUGE.y + y, z]; }
  // on charge en avance, pendant un chantier : rien ne s'arrête quand la vague arrive
  async charger() { if (this.promis) return this.promis; return (this.promis = (async () => { const { m } = this.jeu; this.ombres = await new Ombres(m).charger(); this.faisceau = new Faisceau(m, this.soir); this.horde = new Horde(this.ombres, this.jeu.ch, this.lampes); await (grande(this.village.n) && this.grande.charger()); this.pret = true; })().catch((e) => { console.warn("vague :", e.message); this.promis = null; })); }
  get enCours() { return !["loin", "reste"].includes(this.etape); }
  get occupe() { return this.enCours || !!this.toits.enCours; }
  aller(e) { this.etape = e; this.t = 0; }
  plan(n) { this.vue = n; this.jeu.v.filmer((innerWidth > innerHeight * 0.9 && LARGE[n]) || PLANS[n]); }
  // le village tel que le calcul le voit. Un bâtiment en travaux ne s'abîme pas. Pour l'essai, un village prêté (essai : 3, 12 ou 38 ombres)
  get village() { const b = {}; const S = this.jeu.l.sites, D_ = Object.keys(FICHES).filter((n) => FICHES[n].trou && S[n].bati && !S[n].etape); for (const n in S) if (n !== "puits" && S[n].bati) b[n] = S[n].niveau; return { graine: 7, n: this.n, premiere: !this.dejaAbime, batiments: b, ...ESSAIS[this.essai], dessines: D_ }; }
  preter(k) { this.essai = k; if (["loin", "reste"].includes(this.etape)) { this.etape = "loin"; this.touches = []; this.pieges.ranger(); } return this.charger().then(() => grande(this.village.n) && this.grande.charger()); }
  // une semaine plus tard, une autre vague
  suivante() { if (this.etape !== "reste") return; if (!this.essai) this.n++; this.essai = null; if (grande(this.n)) this.grande.charger(); this.etape = "loin"; this.touches = []; this.pieges.ranger(); }
  // ------------------------------------------------------------------ elle commence
  commencer() {
    const { i, sons, h, vie } = this.jeu; const vil = (this.vil = this.village), pr = (this.prevu = this.prevu0 = prevision(vil)), reste = pr.vus; this.toits.preparer(pr.choses); this.poses = []; this.avant = []; this.fige = false; this.mene = pr.grande && !!this.grande.pret; this.garde = this.jeu.l.sites.tour.bati; if (!this.pieges.la) this.pieges.poser(); this.touches = []; this.eteintes = []; for (const l of this.soir.lampes) { l.vie = 1; l.rallume = 0; } this.saute = false; this.sonne = false; this.monde = h.tous.filter((p) => !p.absent); this.dedans = 0; this.file = []; this.passes = new Set(); this.libre = 0;
    // ce que feront celles qui passent : les toits que le calcul a désignés, puis les lanternes l'une après l'autre
    const passe = pr.choses.filter((d) => this.toits.trous[d] && !this.jeu.l.sites[d].abime).map((d) => this.trouer(d)); for (const j of [0, 3, 2, 1]) if (passe.length < reste) passe.push(this.eteindre(j));
    while (passe.length < reste) passe.push(this.tourner()); this.passe = passe;
    // dans le brouillard, on allège : une seule personne en entier, l'ombre des grandes choses seulement (peu)
    i.fermer(); i.regarder(true); i.vague(true); i.annoncer(...D.arrive(pr.ombres, pr.arretees, this.mene, !this.garde ? "feu" : vil.batiments.remparts ? "deux" : "tour"), 4800); this.jeu.m.peu = true; this.plan("lac"); sons.jouer("efface", { g: 0.8, vitesse: 0.7 }); this.aller("vient");
    if (h.par.ruben) { vie.appeler(["ruben"], () => [{ aller: SONNE, par: "course", dit: "sonne" }, { faire: "guette", cap: 0.1, d: 99, dit: "sonne", attend: () => this.etape !== "vient" }]); vie.rapprocher(h.par.ruben, 3); }
  }
  eteindre(j) { const l = this.lampes[j], a = Math.atan2(-l.x, 24 - l.z), ou = [l.x + Math.sin(a) * 1.35, l.z + Math.cos(a) * 1.35]; return { type: "lanterne", ou, face: l, quoi: () => { this.eteintes.push(j); this.jeu.sons.jouer("eteint", { g: 0.9, x: l.x, z: l.z }); } }; }
  trouer(n) { const { ou: t, monte: ou } = this.toits.trous[n]; return { type: "toit", n, ou, face: { x: t[0], z: t[2] }, quoi: (q) => { const { pou, sons } = this.jeu; sons.jouer("souffle", { g: 0.9, x: q.x, z: q.z, vitesse: 0.7 }); this.montent.push({ t: 0, n, a: [q.x, q.y + 1.2, q.z], b: t, pou }); } }; }
  // au-delà des toits et des lanternes : elles vont jusqu'au bord de la place, regardent le feu, puis se défont (l'endroit : groupes.mjs, BORD)
  tourner() { return { type: "feu", face: { x: 0, z: 0 }, quoi: () => {} }; }
  // la brume d'une ombre monte jusqu'au toit, puis un morceau tombe
  monter(dt) { for (const q of [...this.montent]) this.monteUne(q, dt); }
  monteUne(q, dt) { q.t += dt; if ((q.p = (q.p || 0) - dt) < 0 && q.t < 0.9) { q.p = 0.07; const k = Math.min(1, q.t / 0.8), [a, b] = [q.a, q.b], y = a[1] + (b[1] + 0.4 - a[1]) * k; q.pou.souffler(a[0] + (b[0] - a[0]) * k * k, y, a[2] + (b[2] - a[2]) * k * k, { n: 3, r: 0.35, t: 1.1, v: 0.25, d: 1.0, ton: [0.10, 0.13, 0.19] }); } if (q.t > 1.0) { this.montent.splice(this.montent.indexOf(q), 1); this.abimer(q.n); } }
  // un toit que les habitants avaient bouché, et qui n'était pas encore payé : les deux prix s'ajoutent, et le toit sera comme neuf
  abimer(n) { const s = this.jeu.l.sites[n], du = s.bord ? s.neuf : 0; if (!this.toits.abimer(n)) return; const { batiments: b, premiere } = this.vil; s.tarif = prixReparer(n, b, premiere) + du; s.neuf = premiere ? 0 : prixNeuf(n, b); this.touches.push(n); this.abima = true; }
  // ce que l'on touche pendant la vague
  piege(n) {
    const j = this.jeu, w = PIEGES[n]; if (!this.pose(n)) return; j.pieces -= PRIX[n].prix; j.i.compter(j.pieces); this.pieges.allumer(n); const av = this.prevu; this.poses.push(n); this.prevu = prevision(this.vil, this.poses); const q = { n, k: av.vus - this.prevu.vus, choses: this.prevu.choses };
    if (this.horde.L.length) this.horde.retenir(q.n, q.k, q.choses); else this.avant.push(q); j.sons.jouer(n === "clochettes" ? "cloche_essai" : n === "lanternes" ? "lanterne" : "embrase", { g: 1, x: w.x, z: w.z, vitesse: n === "clochettes" ? 1.7 : 1 }); j.i.vague(true);
  }
  // les pièges se posent dès que Ruben sonne et jusqu'à ce que les ombres atteignent la place. Le compte est alors arrêté, une fois pour toutes
  get ouverts() { return this.enCours && this.sonne && !this.fige && !["leve", "rentre"].includes(this.etape); }
  // combien d'ombres ce piège retiendrait en plus de ceux qui sont posés. Zéro : on ne le propose pas
  sert(n) { if (this.poses.includes(n) || !this.prevu) return 0; const q = prevision(this.vil, [...this.poses, n]); return this.prevu.vus - q.vus; }
  pose(n) { return this.ouverts && !this.poses.includes(n) && this.jeu.pieces >= PRIX[n].prix && this.sert(n) > 0; }
  // ce qu'une réparation coûte, et ce qu'il reste à payer plus tard quand les habitants l'ont faite
  prix(n) { const s = this.jeu.l.sites[n]; return s.bord ? s.neuf : s.tarif; }
  // ------------------------------------------------------------------ au refuge
  courir() {
    const { vie, h } = this.jeu, loin = (p) => Math.hypot(p.x - SEUIL[0], p.z - SEUIL[1]), enfant = h.par.nine, L = this.monde.filter((p) => p.nom !== "ruben").sort((a, b) => loin(a) - loin(b)), grand = enfant && L.filter((p) => p !== enfant).sort((a, b) => Math.hypot(a.x - enfant.x, a.z - enfant.z) - Math.hypot(b.x - enfant.x, b.z - enfant.z))[0];
    this.ordre = enfant && !enfant.absent ? [enfant.nom, grand.nom, ...L.filter((p) => p !== enfant && p !== grand).map((p) => p.nom)] : L.map((p) => p.nom); this.places = this.enPlace([...this.ordre, "ruben"]); this.patiente = this.jeu.m.t + 9; this.refuge.ouvrir(true); vie.appeler(this.ordre, (n, i) => { const p = h.par[n], pres = this.ordre.slice(0, i).filter((m) => Math.hypot(h.par[m].x - p.x, h.par[m].z - p.z) < 1.8).length; return [...(pres ? [{ faire: "debout", d: 0.7 * pres, dit: "abriVa" }] : []), ...this.entrer(n)]; }); // ceux que l'on ne voit pas ont déjà fait une partie du chemin, mais jamais deux au même endroit
    this.ordre.forEach((n, i) => { const p = h.par[n], { x, y, z } = p, R = p.route && [...p.route], avant = this.ordre.slice(0, i).map((m) => h.par[m]); for (let k = 0, r = i < 2 ? 4 : 5 + i * 1.1; k < 7; k++, r += 1.3) { Object.assign(p, { x, y, z }); if (R) p.route = [...R]; vie.rapprocher(p, r); if (!avant.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.2)) break; } });
  }
  // chacun prend place dans la file de son côté, les plus proches devant
  enPlace(L) { const R = {}, n = [0, 0]; this.rangs = {}; for (const nom of L) { const p = this.jeu.h.par[nom]; if (!p) continue; const x = (p.x - REFUGE.x) * Math.cos(REFUGE.a) - (p.z - REFUGE.z) * Math.sin(REFUGE.a); let s = x > 0 ? 1 : 0; if (nom === L[1] && n[s]) s = 1 - s; else if (n[s] > n[1 - s] + 2) s = 1 - s; this.rangs[nom] = [s, n[s]]; R[nom] = FILES[s][n[s]++ % 8]; } return R; }
  // à qui le tour : le premier arrivé, sauf si quelqu'un de sa file doit encore passer devant lui (sinon il lui marcherait dessus). Ruben attend que tout le monde soit entré
  prochain(vite) { const R = this.rangs, F = this.file.filter((n) => n !== "ruben" || this.jeu.m.t > this.patiente + 14 || this.ordre.every((m) => this.passes.has(m))), libre = (n) => !Object.keys(R).some((m) => R[m][0] === R[n][0] && R[m][1] < R[n][1] && !this.passes.has(m)); return F.find(libre) || (vite ? null : F[0]); }
  // on court devant la porte, on attend son tour, on entre. Nine et l'adulte qui l'accompagne passent les premiers
  entrer(n) {
    const a = this.places[n], va = Math.max(0.35, entre2(a, SEUIL) / 1.9), cap = Math.atan2(DEDANS[0] - SEUIL[0], DEDANS[1] - SEUIL[1]);
    return [{ aller: a, par: "course", dit: "abriVa", fin: (p) => this.file.push(p.nom) }, { faire: "debout", cap: vers2(a, SEUIL), d: 99, dit: "abriVa", attend: (p) => { const F = this.file, t = this.jeu.m.t, [un, deux] = this.ordre, vite = t < this.patiente, seul = p.nom === un || (p.nom === deux && this.passes.has(un)); if (vite && !seul && !(this.passes.has(un) && this.passes.has(deux) && this.prochain(true) === p.nom)) return false; if ((!vite && this.prochain() !== p.nom) || t + va < (this.libre || 0) || this.refuge.k < 0.75) return false; F.splice(F.indexOf(p.nom), 1); this.passes.add(p.nom); this.libre = t + va + 0.62; return true; } }, { faire: "marche", vitesse: 1.45, vers: SEUIL, cap: vers2(a, SEUIL), lie: 1, d: va, dit: "abriVa" }, { faire: "marche", vitesse: 1.2, vers: DEDANS, cap, lie: 1, d: 0.8, dit: "abriVa", fin: (p) => this.cacher(p) }];
  }
  cacher(p) { p.absent = true; p.x = DEDANS[0]; p.z = DEDANS[1]; this.dedans++; }
  // où l'on va en sortant : des places libres en éventail devant la porte, les plus loin d'abord
  eventail(k) {
    const L = [], ch = this.jeu.ch; for (const [r, A] of [[2.1, [-60, -28, 4, 36]], [3.5, [-70, -44, -14, 20, 48, 72]], [4.9, [-56, -30, -4, 32, 58]], [6.2, [-42, -16, 14, 44]], [7.5, [-60, -30, -6, 24, 54]], [8.8, [-46, -20, 6, 34]]]) for (const d of A) { const a = (d * P) / 180, q = dansRefuge(r * Math.sin(a), -2.0 - r * Math.cos(a)); let ok = true; for (let i = 1; i <= 24 && ok; i++) if (ch.ferme(SEUIL[0] + ((q[0] - SEUIL[0]) * i) / 24, SEUIL[1] + ((q[1] - SEUIL[1]) * i) / 24)) ok = false; if (ok) L.push(q); }
    // au-delà, on contourne ce qui gêne : des places libres, un peu plus loin, jamais à moins d'un mètre et demi l'une de l'autre
    for (let r = 4; r < 13 && L.length < k; r += 1.1) for (let d = -80; d <= 80 && L.length < k; d += 20) { const a = (d * P) / 180, q = dansRefuge(r * Math.sin(a), -2.0 - r * Math.cos(a)); if (!ch.ferme(...q) && !ch.aller(...SEUIL, ...q).coupe && !L.some((p) => entre2(p, q) < 1.5)) { q.loin = true; L.push(q); } }
    return L.slice(0, k).reverse();
  }
  // quand le jour revient : la porte s'ouvre, on sort un par un, on se disperse ; quelqu'un rallume les lanternes
  sortir() {
    const { vie, h } = this.jeu, L = ["ruben", ...(this.ordre || []).slice(2).reverse(), ...(this.ordre || []).slice(0, 2)].filter((n) => h.par[n]?.absent); this.refuge.ouvrir(true); this.dehors = 0; const E = this.eventail(L.length), rallume = L.filter((n) => n !== "nine" && n !== "isaure").slice(0, 3); this.aRallumer = [...this.eteintes]; const part = [[], [], []]; this.aRallumer.forEach((j, i) => part[i % 3].push(j));
    vie.appeler(L, (n, i) => { const p = h.par[n], a = E[i], k = rallume.indexOf(n), t0 = this.jeu.m.t + 0.6 + i * 0.55; p.cap = P + REFUGE.a; return [{ faire: "debout", cap: P + REFUGE.a, d: 99, dit: "abri", attend: () => this.jeu.m.t > t0 && this.refuge.k > 0.75, fin: () => { p.absent = false; this.dehors++; } }, { faire: "marche", vers: SEUIL, cap: P + REFUGE.a, lie: 1, d: 1.0, dit: "abri" }, ...(k >= 0 && part[k].length ? [...part[k].flatMap((j) => this.rallumer(j)), { faire: "debout", d: 0.4, dit: "rallume", fin: () => vie.appels.delete(n) }] : [a.loin ? { aller: a, par: "marche", dit: "abri" } : { faire: "marche", vers: a, cap: vers2(SEUIL, a), lie: 1, d: entre2(a, SEUIL) / 1.4, dit: "abri" }, { faire: i % 2 ? "guette" : "debout", cap: 0.6 - (i % 4) * 0.4, d: 1.6 + (i % 3) * 0.7, dit: "abri", fin: () => vie.appels.delete(n) }])]; });
  }
  rallumer(j) { const l = this.lampes[j], [px, pz] = l.pied, dx = l.x - px, dz = l.z - pz, d = Math.hypot(dx, dz), ou = [l.x + (dx / d) * 0.36, l.z + (dz / d) * 0.36], cap = Math.atan2(-dx, -dz); return [{ aller: ou, par: "marche", dit: "rallume" }, { faire: "etendre", tours: 1, vitesse: 1.15, cap, place: ou, dit: "rallume", touches: [{ k: 0.5, avant: 0.35, tient: 0.10, apres: 0.3, nom: "rallumer", mains: { R: (q, o) => o.set(l.x + 0.02, l.y - 0.11, l.z), L: (q, o) => o.set(l.x - 0.03, l.y - 0.12, l.z) }, fait: () => { this.soir.lampes[j].rallume = 1; this.eteintes = this.eteintes.filter((q) => q !== j); this.jeu.sons.jouer("lanterne", { g: 1, x: l.x, z: l.z }); } }] }]; }
  // ------------------------------------------------------------------ le temps qui passe
  avance(dt) {
    this.refuge.avance(dt); this.pieges.avance(dt); this.toits.avance(dt, ["leve", "rentre", "reste"].includes(this.etape)); if (!this.pret) return;
    if (this.enCours) { this.t += dt; this["e_" + this.etape](dt); } this.monter(dt); this.lumiere(dt);
  }
  lumiere(dt) {
    const S = this.soir, L = S.lampes, F = this.jeu.f; L.slice(0, this.lampes.length).forEach((l, j) => { if (l.rallume) { l.vie = Math.min(1, l.vie + dt / 0.5); if (l.vie >= 1) l.rallume = 0; } else if (this.eteintes?.includes(j)) l.vie = Math.max(0, l.vie - dt / 0.45); }); if (!this.enCours && !this.sale) return; this.sale = this.enCours;
    const n = this.lampes.length; for (const [i, q] of [["lanternes", n + 2], ["braises", n + 3]].map(([a, b]) => [this.pieges.lumiere(a), b])) Object.assign(L[q], { x: i[0], y: i[1], z: i[2], f: i[3] });
    // le feu baisse tant que les ombres approchent, et repart avec le jour
    const but = ["defend", "abri"].includes(this.etape) ? 0.40 : this.enCours && this.etape !== "vient" && this.etape !== "sonne" ? 0.8 : 1; this.feu = (this.feu ?? 1) + (but - (this.feu ?? 1)) * Math.min(1, dt * (but < 0.5 ? 0.16 : 0.5)); if (!this.enCours) this.feu = 1; F.haut.value = this.feu; S.feu = 0.35 + 0.65 * this.feu; S.regler(this.k);
    const plus = (this.faisceau.plus = []), on = doux(0.15, 0.6, this.k); if (on > 0.01) { if (this.mene) this.grande.avance(dt, plus); this.pieges.halos(plus, on); const [x, y, z] = this.seuil(0.17); plus.push([x, y, z + 0.18, -(0.9 + 0.1 * Math.sin(this.jeu.m.t * 5)) * on * (1 - this.refuge.k * 0.6)]); } this.ombres.ranger(); this.faisceau.ranger(n + 1);
  }
  // une ombre n'abîme rien et n'éteint rien tant que quelqu'un est dehors ; celle qui vient seulement voir le feu n'attend pas
  peutAgir(fin) { return this.etape === "defend" || fin.type === "feu"; }
  // Ruben finissait un geste quand on l'a appelé : il a fait une partie du chemin pendant que l'on regardait le lac
  e_vient(dt) { const r = this.jeu.h.par.ruben; if (r?.e?.aller && this.t > 1.2 && this.t < 2.4 && Math.hypot(r.x - SONNE[0], r.z - SONNE[1]) > 6) this.jeu.vie.rapprocher(r, 4); this.k = Math.max(this.k, 0.42 * doux(0, 3.3, this.t)); if (this.t > 2.6) { if (this.jeu.h.par.ruben) this.plan("sonne"); this.aller("sonne"); } }
  e_sonne(dt) {
    const { vie, h, sons } = this.jeu, r = h.par.ruben; this.k = 0.42 + 0.23 * doux(0, 3.4, this.t);
    if (!this.sonne && (!r || (!r.e?.aller && this.t > 0.35) || this.t > 4)) { this.sonne = true; this.t = 0; if (r) sons.cor(); else sons.jouer("cloche_essai", { g: 1, x: 0, z: 0, vitesse: 0.9 }); this.jeu.i.vague(true); this.courir(); if (r) vie.donner(r, [{ faire: "cor", outil: "soi", cap: P + 0.35, d: 2.9, dit: "sonne", pendant: (p) => { if (!p.pret_) { p.pret_ = 1; p.tg = Math.max(p.tg, 0.16); } }, fin: (p) => (p.pret_ = 0) }, ...this.entrer("ruben")]); }
    if (this.sonne && this.t > 2.9) { this.plan("village"); if (r) vie.rapprocher(r, 9); this.horde.former(this.vil.n, this.prevu0.ombres - (this.mene ? 1 : 0), this.passe, "lac", !this.garde); this.venue = !this.mene; this.passees = false; this.tv = 0; this.guet = this.garde ? new Guet(LAMPE, this.faisceau, this.horde, FAISCEAUX[this.vil.batiments.tour || 1]) : new Foyer(this.horde); for (const q of this.avant) this.horde.retenir(q.n, q.k, q.choses); this.avant = []; this.jeu.i.vague(true); this.aller("abri"); }
  }
  // la caméra : d'abord tout le village, où l'on court au refuge ; puis la rive, où la tour travaille ; on recule quand des ombres passent, et l'on revient pour la grande
  cadrer() {
    const L = this.horde.L; this.grande.seule ||= L.filter((o) => !o.grande && o.etat !== "fini" && o.q.brume < 0.6).length < 2; this.passees ||= L.some((o) => o.fin && o.t > 0 && o.etat === "vient" && o.q.z < 17); const seule = this.venue && this.mene && !L.some((o) => !o.grande && o.etat !== "fini" && o.q.brume < 0.5);
    const n = this.tv < 3.4 ? "village" : seule ? "heron" : this.passees ? "village" : "guet"; if (n !== this.vue) this.plan(n);
  }
  // une ombre retrouve ses couleurs : une petite note
  touchee(o) { if (!o.grande || this.grande.n >= 2) this.guet.faites++; this.jeu.sons.jouer("cloche_essai", { g: 0.34, x: o.q.x, z: o.q.z, vitesse: [2.4, 2.7, 3.2, 3.6, 2.4 * 1.5][this.guet.faites % 5] }); }
  jouer(dt, allume) {
    this.tv += dt; if (!this.fige && this.tv > this.horde.fige) { this.fige = true; this.jeu.i.vague(true); } if (!this.venue && this.tv > this.horde.apres) { this.venue = true; this.horde.L.push(this.grande.commencer()); } this.horde.avance(dt, this); this.guet.avance(dt, allume, (o) => this.touchee(o), this.tv); this.cadrer();
    if (this.restaient !== this.restent) { this.restaient = this.restent; this.jeu.i.vague(true); } }
  e_abri(dt) {
    this.k = 0.65 + 0.35 * doux(0, 5, this.t); this.jouer(dt, this.t > 1.2); const { vie, h } = this.jeu, reste = this.monde.filter((p) => !p.absent); for (const p of reste) if (!p.vu && p.e?.par === "course") vie.rapprocher(p, 7);
    if (this.t > 15) for (const p of reste) if (!p.vu || this.t > 20) { vie.donner(p, []); this.cacher(p); } if (!reste.length) { this.refuge.ouvrir(false); if (this.refuge.but !== this.claque) { this.claque = 0; this.jeu.sons.jouer("planche", { g: 1.2, x: REFUGE.x, z: REFUGE.z, vitesse: 0.75 }); } this.aller("defend"); }
  }
  // ce qu'il reste d'ombres à voir, la grande comprise
  get restent() { return this.horde.restent + (this.venue === false ? 1 : 0); }
  e_defend(dt) { const fini = this.venue && this.horde.finie; this.jouer(dt, !fini); if ((fini && this.t > 0.5 && !this.montent.length) || this.tv > this.horde.fini + 22) { this.jeu.i.vague(false); this.jeu.sons.jouer("apaisement", { g: 0.7 }); this.aller("leve"); } }
  e_leve(dt) { if (this.t > 1.1 && this.vue !== "village") this.plan("village"); this.guet.avance(dt, false, () => {}); this.horde.avance(dt, this); this.k = 1 - 0.58 * doux(0.2, 4.2, this.t); if (!this.sorti && this.t > 0.5) { this.sorti = 1; this.sortir(); } if (this.sorti && this.t > 3.8) { this.sorti = 0; this.aller("rentre"); } }
  e_rentre(dt) { this.k = 0.42 * (1 - doux(0, 3.4, this.t)); const tous = this.dehors >= this.monde.length; if (this.t > 1.4 && !this.rendu) { this.rendu = 1; this.jeu.v.filmer(null, 2.2); } if (tous && !this.vide) this.vide = this.t + 0.9; if (this.vide && this.t > this.vide) this.refuge.ouvrir(false); if (this.t > 3.6 && this.vide && this.t > this.vide) { this.rendu = this.vide = 0; this.finir(); } }
  finir() { this.k = 0; this.jeu.m.peu = false; if (this.mene) this.grande.finir(); this.ombres.vider(); this.horde.L = []; this.guet = null; this.aller("reste"); if (this.abima) this.dejaAbime = true; this.lumiere(0.1); this.jeu.i.vague(false); this.jeu.apresVague(this.touches); }
  // « Passer » : l'écran s'assombrit, et l'on retrouve le village au matin, avec ce qui serait arrivé
  sauter() {
    const { vie, h, v } = this.jeu; if (!this.enCours) return; this.montent = []; for (const n of this.prevu.choses) if (this.toits.trous[n]) this.abimer(n);
    this.avant = []; this.eteintes = []; for (const l of this.soir.lampes) { l.vie = 1; l.rallume = 0; } for (const p of this.monde) p.absent = false; this.monde.forEach((p, i) => { const a = 0.4 + i * 0.73, r = 3.0 + (i % 3) * 0.7; vie.donner(p, [{ faire: "debout", d: 0.5 + i * 0.3, dit: "pause" }]); const [cx, cz] = this.jeu.ch.case(Math.sin(a) * r, 1.6 + Math.cos(a) * r) || [0, 0]; p.x = this.jeu.ch.X(cx); p.z = this.jeu.ch.Z(cz); p.y = this.jeu.ch.sol(p.x, p.z); p.assis = 0; vie.appels.delete(p.nom); }); this.refuge.ouvrir(false); this.refuge.poser(0); v.film = null; if (this.guet) { this.guet.k = 0; for (const b of this.guet.B) this.faisceau.viser(LAMPE, b, 0, 0.1, b.i); } this.sorti = this.rendu = this.vide = 0; this.finir();
  }
}
