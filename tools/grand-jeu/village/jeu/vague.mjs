// Une attaque. Une fiche dit qui arrive et ce que l'on risque ; on choisit ses pièges, on lance. Ruben sonne, tout le monde rentre au refuge, les monstres sortent du brouillard en courant, la tour en bat, les autres cassent. Puis ils s'enfuient dans la forêt, le jour revient et l'on répare. Personne n'est blessé.
// Tout est décidé au moment où l'on lance (attaque.mjs) : ce que l'on regarde et ce que montre « Passer » sont la même chose.
import { PIEGES as PRIX, essais, prevision, prixReparer, prixNeuf } from "./vagues.mjs"; import { FICHES } from "./batiments.mjs"; import { Toits } from "./toits.mjs"; import { Refuge, REFUGE, dansRefuge } from "./refuge.mjs"; import { Pieges, PIEGES } from "./pieges.mjs"; import { Monstres } from "./monstres.mjs"; import { Faisceau } from "./faisceau.mjs"; import { Horde } from "./horde.mjs"; import { plan } from "./attaque.mjs"; import { Fracas } from "./fracas.mjs"; import { Bruits } from "./bruits.mjs"; import { calme, options } from "./moteur.mjs"; import { Vector3 } from "../../chapitre-1/lib/three.mjs";
const P = Math.PI, borne = (x, a, b) => Math.min(b, Math.max(a, x)), doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, entre2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), vers2 = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
// là où Ruben sonne : sur la place, tourné vers le lac ; la fenêtre de l'auberge ; la nuit la plus noire
const SONNE = [-1.5, -3.4], FENETRE = [-9.6, 1.5, 6.0, 1.2], NUIT = 0.62;
// l'image du cor : derrière Ruben, le lac et le brouillard au fond
const COR = { de: [-3.1, 3.3, -10.2], vers: [-0.9, 1.7, 6], f: 46, vif: 5 };
// de quoi sont faits les murs et ce qui tombe : lu dans la forme du bâtiment (degats.mjs), ou du bois si elle manque
const EN_BOIS = { mur: "bois", toit: "bois", tombe: { bois: 1 } };
// deux files, une de chaque côté de l'allée : on arrive par son côté, personne ne coupe la file
const FILES = [-1, 1].map((s) => [[0.80, -2.75], [1.28, -3.35], [0.78, -3.95], [1.25, -4.75], [0.78, -5.35], [1.28, -6.00], [0.80, -6.65], [1.30, -7.30]].map(([x, z]) => dansRefuge(s * x, z))), SEUIL = dansRefuge(0, -2.0), DEDANS = dansRefuge(0, -0.55), COURT = 3.4;
// les villages prêtés de l'essai, aux niveaux que le jeu sait dessiner
export const ESSAIS = essais(Object.fromEntries(Object.entries(FICHES).map(([n, f]) => [n, f.max])));
export class Vague {
  constructor(jeu) {
    this.jeu = jeu; this.toits = new Toits(jeu); this.refuge = new Refuge(jeu.metiers, jeu.ch); this.pieges = new Pieges(jeu.metiers, jeu.ch); this.soir = jeu.soir; this.bruits = new Bruits(jeu.sons); this.etape = "loin"; this.t = 0; this.k = 0; this.n = Math.max(1, options.vague || 1); this.poses = []; this.touches = []; this.monde = []; this.regard = null;
    this.lampes = this.pieges.lampes; this.soir.poser([...this.lampes.map((l) => [l.x, l.y, l.z, 1]), FENETRE, [...this.seuil(0.45), 1.5], [0, -60, 0, 0], [0, -60, 0, 0]]);
  }
  seuil(y) { const [x, z] = dansRefuge(0, -1.75); return [x, REFUGE.y + y, z]; }
  // on charge en avance, pendant un chantier : rien ne s'arrête quand l'attaque arrive
  async charger() { if (this.promis) return this.promis; return (this.promis = (async () => { const { m } = this.jeu; this.monstres = await new Monstres(m).charger(); this.faisceau = new Faisceau(m, this.soir); this.fracas = new Fracas(this.jeu); this.horde = new Horde(this.monstres, this.jeu.ch); this.pret = true; })().catch((e) => { console.warn("attaque :", e.message); this.promis = null; })); }
  get enCours() { return this.etape === "attaque" || this.etape === "calme"; }
  get occupe() { return this.enCours || !!this.toits.enCours; }
  aller(e) { this.etape = e; this.t = 0; }
  // le village tel que le calcul le voit. Un bâtiment en travaux ne s'abîme pas. Pour l'essai, un village prêté (3, 12 ou 38 monstres)
  get village() { const b = {}; const S = this.jeu.l.sites, D_ = Object.keys(FICHES).filter((n) => FICHES[n].trou && S[n].bati && !S[n].etape); for (const n in S) if (n !== "puits" && S[n].bati) b[n] = S[n].niveau; return { graine: 7, n: this.n, premiere: !this.dejaAbime, batiments: b, ...ESSAIS[this.essai], dessines: D_, deja: Object.keys(S).filter((n) => S[n].abime) }; }
  preter(k) { this.essai = k; if (["loin", "reste"].includes(this.etape)) { this.etape = "loin"; this.touches = []; this.pieges.ranger(); this.fracas?.ranger(); } return this.charger(); }
  // une semaine plus tard, une autre attaque
  suivante() { if (this.etape !== "reste") return; if (!this.essai) this.n++; this.essai = null; this.etape = "loin"; this.touches = []; this.pieges.ranger(); this.fracas?.ranger(); }
  // ce qui arrivera avec ces pièges. La clôture n'a pas encore d'image abîmée : on ne la compte pas
  calculer(poses) { const pr = prevision(this.vil, poses), coups = pr.coups.filter((c) => this.vil.dessines.includes(c.chose)); return { ...pr, coups, choses: coups.map((c) => c.chose) }; }
  // ------------------------------------------------------------------ la fiche : qui arrive, ce que l'on risque, ses pièges
  commencer() {
    const { i, h } = this.jeu; this.vil = this.village; this.poses = []; this.prevu = this.calculer([]); if (!this.pieges.la) this.pieges.poser(); this.bruits.charger(); this.monde = h.tous.filter((p) => !p.absent); this.aller("fiche"); this.toits.charger(this.vil.dessines); this.rassembler(); i.ouvrirAttaque();
  }
  // on ferme la fiche sans lancer : chacun retourne à ce qu'il faisait, et la fiche reviendra
  remettre() { if (this.etape !== "fiche") return; this.etape = "loin"; this.refuge.ouvrir(false); this.jeu.vie.liberer(this.monde.map((p) => p.nom)); this.jeu.patience = 25; }
  // un piège : on le choisit ou on le retire, et la fiche dit tout de suite ce que cela change
  // arrete : combien de monstres n'arriveront pas aux maisons grâce à lui ; affaiblit : il sert à quelque chose, même quand c'est seulement le géant qui en ressort plus faible
  sert(n) { const mis = this.poses.includes(n), autre = this.calculer(mis ? this.poses.filter((q) => q !== n) : [...this.poses, n]), [sans, avec] = mis ? [autre, this.prevu] : [this.prevu, autre]; return { arrete: sans.entrent - avec.entrent, affaiblit: avec.passent < sans.passent && sans.passent > 0 }; }
  get cout() { return this.poses.reduce((a, n) => a + PRIX[n].prix, 0); }
  pose(n) { return this.poses.includes(n) || (this.jeu.pieces >= this.cout + PRIX[n].prix && this.sert(n).affaiblit); }
  piege(n) { if (this.etape !== "fiche" || !this.pose(n)) return; this.poses = this.poses.includes(n) ? this.poses.filter((q) => q !== n) : [...this.poses, n]; this.prevu = this.calculer(this.poses); this.jeu.sons.jouer("ramasse", { g: 0.7 }); this.jeu.i.ouvrirAttaque(); }
  // ce qu'une réparation coûte, et ce qu'il reste à payer plus tard quand les habitants l'ont faite
  prix(n) { const s = this.jeu.l.sites[n]; return (s.bord ? s.neuf : s.tarif) ?? (s.bord ? prixNeuf : prixReparer)(n, this.village.batiments); }
  // pendant que l'on lit la fiche, tout le monde vient déjà devant le refuge
  rassembler() {
    const { vie, h } = this.jeu, loin = (p) => entre2([p.x, p.z], SEUIL), enfant = h.par.nine, L = this.monde.filter((p) => p.nom !== "ruben").sort((a, b) => loin(a) - loin(b)), grand = enfant && L.filter((p) => p !== enfant).sort((a, b) => entre2([a.x, a.z], [enfant.x, enfant.z]) - entre2([b.x, b.z], [enfant.x, enfant.z]))[0];
    this.ordre = enfant && !enfant.absent ? [enfant.nom, grand.nom, ...L.filter((p) => p !== enfant && p !== grand).map((p) => p.nom)] : L.map((p) => p.nom); this.enPlace(this.ordre); this.refuge.ouvrir(true); vie.appeler(this.ordre, (n) => [{ aller: this.places[n], par: "course", dit: "abriVa" }, { faire: "guette", cap: 0.25 - (this.rangs[n] % 3) * 0.2, d: 999, dit: "abriVa", attend: () => this.etape === "attaque" && this.t >= this.departs[n] }, ...this.entrer(n)]);
    if (h.par.ruben && !h.par.ruben.absent) vie.appeler(["ruben"], () => [{ aller: SONNE, par: "course", dit: "sonne" }, { faire: "guette", cap: 0.12, d: 999, dit: "sonne", attend: () => this.etape === "attaque" }, { faire: "cor", outil: "soi", cap: 0.12, d: 1.15, dit: "sonne", pendant: (p) => { if (!p.pret_) { p.pret_ = 1; p.tg = Math.max(p.tg, 0.2); } }, fin: (p) => (p.pret_ = 0) }, { aller: dansRefuge(0.75, -2.9), par: "course", dit: "abriVa" }, { faire: "guette", cap: 0.3, d: 9, dit: "abriVa", attend: () => this.dedans >= this.ordre.length }, ...this.entrer("ruben")]);
  }
  // chacun prend place dans la file de son côté, les plus proches devant ; ses places se vident une par une, un côté puis l'autre
  enPlace(L) {
    const n = [0, 0], R = []; this.places = {}; this.rangs = {}; this.departs = {}; for (const nom of L) { const p = this.jeu.h.par[nom], x = (p.x - REFUGE.x) * Math.cos(REFUGE.a) - (p.z - REFUGE.z) * Math.sin(REFUGE.a); let s = x > 0 ? 1 : 0; if (n[s] > n[1 - s]) s = 1 - s; R.push([nom, n[s] * 2 + (s === R[0]?.[2] || !R.length ? 0 : 1), s]); this.places[nom] = FILES[s][n[s]++ % 8]; }
    R.sort((a, b) => a[1] - b[1]).forEach(([nom], i) => { this.rangs[nom] = i; this.departs[nom] = Math.max(0, 0.42 + i * 0.235 - entre2(this.places[nom], SEUIL) / COURT); });
  }
  entrer(n) { const a = this.places[n] || dansRefuge(0.75, -2.9), v = COURT / 3.571; return [{ faire: "course", vitesse: v, vers: SEUIL, cap: vers2(a, SEUIL), lie: 1, d: entre2(a, SEUIL) / COURT, dit: "abriVa" }, { faire: "course", vitesse: v, vers: DEDANS, cap: vers2(SEUIL, DEDANS), lie: 1, d: entre2(SEUIL, DEDANS) / COURT, dit: "abriVa", fin: (p) => this.cacher(p) }]; }
  // mis à sa place d'un coup ; s'il était encore en haut, sur un balcon ou une échelle, il est en bas
  mettre(p, [x, z], cap) { if (!p.e?.aller && !p.etage) return; if (!p.e?.aller) { const k = p.file.findIndex((e) => e.aller); if (k >= 0) p.file.splice(0, k + 1); p.e = null; } Object.assign(p, { etage: null, x, z, cap, y: this.jeu.ch.sol(x, z), assis: 0, route: [] }); }
  cacher(p) { p.absent = true; p.etage = null; p.x = DEDANS[0]; p.z = DEDANS[1]; this.dedans++; }
  // ------------------------------------------------------------------ on lance
  lancer() {
    if (this.etape !== "fiche") return; const j = this.jeu, { i, vie, h } = j, pr = this.prevu, casse = pr.choses; j.pieces -= this.cout; i.compter(j.pieces); this.toits.preparer(this.vil.dessines); this.touches = []; this.dedans = 0; this.claque = this.sorti = this.ombres = this.sec = false; this.sur = null; for (const n of this.poses) this.pieges.allumer(n); this.sale = true;
    // ceux qui n'étaient pas encore arrivés sont à leur place : derrière la caméra, personne ne les voit
    for (const n of this.ordre) this.mettre(h.par[n], this.places[n], 0); const r = h.par.ruben; if (r && !r.absent) this.mettre(r, SONNE, 0.12); const s = j.l.sites.tour; this.feux = s.bati ? FICHES.tour.faisceau[s.niveau] : [{ x: 0, y: 1.1, z: 0 }];
    // ce qu'ils visent : les bâtiments qui casseront ; si la tour les bat tous, ils courent quand même vers un bâtiment, ou vers la place
    const vises = casse.length ? casse : this.vil.dessines.filter((n) => n !== "tour"), S = Object.fromEntries(vises.map((n) => [n, { fichier: FICHES[n].fichier, trou: this.toits.trous[n].vise, z: j.l.sites[n].z }]));
    // les pièges : combien chacun en arrête, dans l'ordre où on les a posés
    let av = this.calculer([]).entrent; const pieges = this.poses.map((n, q) => { const v = this.calculer(this.poses.slice(0, q + 1)).entrent, k = av - v; av = v; return { n, k, ou: [PIEGES[n].x, PIEGES[n].z] }; });
    this.plan = plan({ ombres: pr.ombres, entrent: pr.entrent, fuient: pr.fuient, coups: pr.coups, ...this.horde.reperer(S), pieges, tentes: casse.length ? [] : vises, grand: pr.grande, n: this.vil.n }); this.horde.lancer(this.plan); this.aller("attaque");
    i.fermer(); i.regarder(true); j.m.peu = true; this.vue = null; if (r && !r.absent) j.v.filmer(COR, 0.3); this.bruits.jouer("cor"); this.bruits.fond(true); this.cote = 1; this.cris = this.souffles = this.foulee = 0; this.tirs = []; i.vague(true);
  }
  // ------------------------------------------------------------------ ce qui répond aux monstres
  surgit(o) { const { q } = o; this.bruits.jouer(o.m.grand ? "grand_arrive" : "elan", { x: q.x, z: q.z }); this.fracas.fumee.souffler(q.x, q.y + 0.6, q.z, { n: 2, r: 0.5, t: 1.7, v: 0.9, d: 0.7, ton: [0.36, 0.44, 0.56] }); }
  // la course de la meute s'entend d'un bloc, à peine une fois par seconde, et de temps en temps un grognement ; le grand, lui, on entend chacun de ses pas
  pas(o) { const d = { x: o.q.x, z: o.q.z }; if (o.m.grand) { this.bruits.jouer("course", { ...d, haut: 0.6 }); this.trembler(0.25); } else if (this.t > (this.foulee || 0)) { this.foulee = this.t + 0.8 + Math.random() * 0.25; this.bruits.jouer("course", { ...d, g: 1.3 }); } if (Math.random() < 0.035) this.bruits.jouer("souffle", { ...d, haut: o.m.grand ? 0.55 : 1 }); }
  // un coup sur un mur : le bruit du coup, celui du mur, des éclats, de la poussière, le bâtiment tremble
  coup(o, [px, py, pz], premier) {
    const { x, z } = o.q, [mx, mz] = o.place.mur, a = Math.atan2(mx - x, mz - z), dx = Math.sin(a), dz = Math.cos(a), k = o.m.grand ? 2 : o.m.sorte === "massif" ? 1.4 : 1, { mur } = this.fait(o.n), F = this.fracas, d = { x: px, z: pz };
    this.bruits.jouer(mur, { ...d, haut: k > 1 ? 0.7 : 1 }); F.eclater(px, py, pz, mur, Math.round(4 * k), 0.75 * k, -dx, -dz); F.poudrer(px, py - 0.2, pz, mur, { n: Math.round(5 * k), r: 0.4, t: 1.2 * k, v: 1.2, d: 0.6 }); F.secouer(o.n, 0.55 * k, dx, dz); this.trembler(0.16 * k);
    if (premier) for (const [x, y, z] of this.toits.entamer(o.n)) { F.eclater(x, y, z, this.fait(o.n).tombe, 5, 1.1, 0, -0.8); F.poudrer(x, y, z, this.fait(o.n).toit, { n: 4, r: 0.7, t: 1.5, v: 1.6, d: 0.8 }); }
  }
  fait(n) { return this.toits.trous[n]?.casse || EN_BOIS; }
  // le toit cède sous ce coup-là
  casser(n, o) {
    const t = this.toits.trous[n], [x, y, z] = t.vise, F = this.fracas, { mur, toit, tombe } = this.fait(n), a = Math.atan2(x - o.q.x, z - o.q.z); if (!this.abimer(n)) return; F.eclater(x, y + 0.2, z, tombe, 14, 1.7, 0, -0.8); F.eclater(x, y, z, mur, 10, 1.4, 0, -0.6); F.poudrer(x, y, z, toit, { n: 9, r: 1.1, t: 2.2, v: 2.2, d: 1.1 }); F.poudrer(x, y - 1.2, z - 1.2, mur, { n: 7, r: 1.4, t: 2.0, v: 1.6, d: 1.2 }); for (const [u, v, w] of t.cede || []) { F.eclater(u, v, w, tombe, 4, 1.2, 0, -0.8); F.poudrer(u, v * 0.6, w - 0.6, toit, { n: 5, r: 1.1, t: 2.4, v: 1.8, d: 1.2 }); } F.secouer(n, 1.5, Math.sin(a), Math.cos(a)); this.bruits.jouer("casse", { x, z }); if ((tombe.pierre || 0) > 0.25) this.bruits.jouer("eboulis", { x, z, retard: 0.12 }); this.trembler(0.55);
  }
  // un toit que les habitants avaient bouché, et qui n'était pas encore payé : les deux prix s'ajoutent, et le toit sera comme neuf
  abimer(n, vite) { const s = this.jeu.l.sites[n], du = s.bord ? s.neuf : 0; if (!this.toits.abimer(n, vite, n === "tour" && !this.plan?.fuient ? 1 : 2)) return false; const { batiments: b, premiere } = this.vil; s.tarif = prixReparer(n, b, premiere) + du; s.neuf = premiere ? 0 : prixNeuf(n, b); this.touches.push(n); this.abima = true; return true; }
  // la tour : un trait de lumière, court, et le monstre s'évapore. Sans tour, c'est une gerbe du feu de la place
  tirer(o, battu) {
    const { q } = o, C = { x: q.x, y: q.y + o.haut * 0.6, z: q.z }, F = this.fracas, de = this.feux[(this.cote = 1 - this.cote) % this.feux.length]; this.tirs[this.cote] = { C, de, t: 0 }; this.bruits.jouer("tour", { x: (de.x + q.x) / 2, z: (de.z + q.z) / 2 }); this.bruits.jouer("touche", q); F.eclair(C.x, C.y, C.z, 2.2, 0.3); if (!battu) this.trembler(0.3);
  }
  evaporer(o) { const { q } = o, F = this.fracas, k = o.haut / 1.7; this.bruits.jouer(o.m.grand ? "grand_fin" : "evapore", { x: q.x, z: q.z }); F.fumee.souffler(q.x, q.y + 0.9 * k, q.z, { n: 4, r: 0.4 * k, t: 1.3 * k, v: 1.5 * k, d: 0.8, ton: [0.55, 0.66, 0.82] }); if (o.m.grand) this.trembler(0.8); }
  // un piège que l'on a payé agit une fois, devant nous
  pieger(n, L) { const w = PIEGES[n], F = this.fracas, y = this.jeu.ch.sol(w.x, w.z), chaud = n !== "clochettes"; this.pieges.allumer(n); this.bruits.jouer(n, { x: w.x, z: w.z, g: 1.5 }); for (const k of [-1, 0, 1]) F.eclair(w.x + k * 1.6, y + 1.2, w.z, chaud ? 4 : 2.6, 0.4); F.fumee.souffler(w.x, y + 0.4, w.z, { n: 10, r: 2.0, t: 1.7, v: 1.8, d: 0.7, ton: chaud ? [1.5, 0.95, 0.45] : [0.9, 0.9, 0.8] }); this.trembler(0.4); }
  // à la lisière, ils se retournent : un souffle, et leurs yeux
  retourne(o) { if (this.souffles < 2) this.bruits.jouer("souffle", { x: o.q.x, z: o.q.z, g: 1.4, retard: this.souffles++ * 0.16, haut: o.m.grand ? 0.6 : 0.9 }); }
  // deux cris au plus, l'un après l'autre
  fuite(o) { if (this.cris < 2) this.bruits.jouer("fuite", { x: o.q.x, z: o.q.z, g: 1.5, retard: this.cris++ * 0.35, haut: o.m.grand ? 0.6 : 1 }); }
  // l'image tremble un peu : jamais quand on a demandé moins de mouvement
  trembler(f) { const F = this.jeu.v.film; if (calme() || !F) return; const h = () => (Math.random() - 0.5) * f; F.r.x += h(); F.r.y += h(); F.r.z += h(); }
  // ------------------------------------------------------------------ la caméra : toujours du sud vers le nord, on ne perd jamais le sens du village
  viser(x, y, z, large, vif, pente = 44) { const a = innerWidth / innerHeight, f = 42, D = Math.max(large / a, large * 0.72) / (2 * Math.tan((f * P) / 360)), r = (pente * P) / 180, bas = a < 1 ? -D * 0.06 : 0; this.regard = { x, y: y + 1, z }; this.jeu.v.filmer({ de: [x, y + Math.sin(r) * D, z - bas - Math.cos(r) * D], vers: [x, y, z - bas], f, vif }); if (this.sec) { const F = this.jeu.v.film; F.p.copy(F.w.p); F.r.copy(F.w.r); F.f = F.w.f; this.sec = false; } }
  // l'image coupe : on est tout de suite devant ce bâtiment (horde.mjs, couper)
  coupe(n) { this.sec = true; this.sur = n; }
  voit(x, z) { const p = (this.pv ||= new Vector3()).set(x, 1, z).project(this.jeu.m.camera); return p.z < 1 && Math.abs(p.x) < 1.15 && Math.abs(p.y) < 1.15; }
  // le morceau de bâtiment que l'on regarde, autour de ce qui cède
  boite(n) { const t = this.toits.trous[n]; if (!t.boite) { const g = t.o.geometry; g.boundingBox || g.computeBoundingBox(); const { min, max } = g.boundingBox.clone().applyMatrix4(t.o.matrixWorld), [x, , z] = t.vise; t.boite = [Math.max(min.x, x - 5.5), Math.min(max.x, x + 5.5), Math.max(min.z, z - 4), Math.min(max.z, z + 4), min.y, max.y]; } return t.boite; }
  // assez près pour que le bâtiment et ceux qui le frappent remplissent l'image, ni plus haut ni plus bas ; un peu moins près quand toute une meute est dessus
  devant(n, A, k, vif) {
    const [x0, x1, z0, z1, y0, y1] = this.boite(n), c = Math.cos((44 * P) / 180), s = Math.sin((44 * P) / 180), T = this.toits.trous[n].vise, large = borne(Math.max((x1 - x0) * 1.15 + 2.6, (y1 - y0) * 0.85) + (k > 6 ? 1.6 : 0), 8.2, 11.8); let a = x0, b = x1, bas = y0 * c + z0 * s, haut = y1 * c + ((z0 + z1) / 2) * s; for (const [x, z] of A) { a = Math.min(a, x - 1.2); b = Math.max(b, x + 1.2); bas = Math.min(bas, (y0 - 0.3) * c + z * s); haut = Math.max(haut, (y0 + 2) * c + z * s); }
    let x = borne((a + b) / 2, T[0] - large / 2 + 1.6, T[0] + large / 2 - 1.6); if (A.length) x = borne(x, A[0][0] - large / 2 + 0.9, A[0][0] + large / 2 - 0.9); const v = borne((bas + haut) / 2, T[1] * c + T[2] * s - 5, T[1] * c + T[2] * s + 5); return this.viser(x, 1.2, (v - 1.2 * c) / s, large, vif);
  }
  cadrer() {
    const t = this.t, C = this.plan.casses, L = this.horde.L.filter((o) => o.q.presence > 0.3 && !["fini", "battu"].includes(o.etat) && !o.ecarte); if (t < 0.85 && this.jeu.h.par.ruben && !this.jeu.h.par.ruben.absent) return; const moy = (M) => [M.reduce((a, o) => a + o.q.x, 0) / M.length, M.reduce((a, o) => a + o.q.z, 0) / M.length];
    // le bâtiment frappé : on y est avant le coup qui casse, et l'on reste le temps de voir ce qui tombe
    const j = C.findIndex((c) => !c.fait || t < c.la + 0.55), c = C[j], pres = c && L.filter((o) => o.n === c.n), la = c && (c.fait || pres.some((o) => o.etat === "frappe" || o.R.length < 3) || t > c.t - 1.1 || this.sur === c.n);
    if (la) { const T = this.toits.trous[c.n].vise, K = pres.filter((o) => o.etat === "frappe"); return this.devant(c.n, [...(K.length ? K.sort((o, q) => q.m.casse.includes(j) - o.m.casse.includes(j)) : pres.filter((o) => o.R.length < 3)), ...this.horde.L.filter((o) => o.etat === "battu" && o.tb < 0.9 && entre2([o.q.x, o.q.z], [T[0], T[2]]) < 8)].map((o) => [o.q.x, o.q.z]), pres.length, !c.fait && c.t - t < 0.8 ? 6.5 : 4.2); }
    // tout est cassé : la lisière, où les survivants se retournent ; ou l'endroit où le dernier est tombé
    if (j < 0 && C.length) { if (this.plan.fuient) { const [x, z] = this.horde.milieu; return this.viser(x - Math.sign(x) * 1.2, 1.2, z, 11.5, 6, 34); } const F = [...L, ...this.horde.L.filter((o) => o.etat === "battu" && o.tb < 1)], [mx, mz] = F.length ? moy(F) : this.fin || [0, 0]; this.fin = [mx, mz]; return this.viser(borne(mx, -19, 19), 0.8, mz, 11, 4.2); }
    // le piège : on le voit de près quand ils arrivent dessus, et le temps qu'il agisse
    const p = this.plan.pieges.find((p, i) => (p.fait ? this.horde.t - p.quand < 1.1 : p.t0 !== undefined || L.some((o) => o.m.piege === i && entre2([o.q.x, o.q.z], p.ou) < 5))); if (p) return this.viser(p.ou[0], 1, p.ou[1] + 1, 8.5, 6);
    // rien ne cassera : on suit celui que la lumière va frapper, puis le temps qu'il parte en fumée
    if (!C.length) { const V = this.horde.L.filter((o) => o.q.presence > 0.3 && (o.etat === "battu" ? o.tb < 0.75 : o.etat !== "fini")), v = V.slice().sort((a, b) => (a.m.meurt ?? 99) - (b.m.meurt ?? 99))[0], [ax, az] = V.length ? moy(V) : this.fin || [0, 14]; if (v) this.fin = [v.q.x * 0.65 + ax * 0.35, v.q.z * 0.65 + az * 0.35]; const [x, z] = this.fin || [ax, az]; return this.viser(borne(x, -14, 14), 0.8, borne(z - 0.8, -30, 26), V.length > 5 ? 12 : V.length > 2 ? 10.5 : 9, 3.2); }
    // sinon la meute : ceux qui courent devant
    let M = L.filter((o) => o.etat !== "fuit" && (!c || o.n === c.n)); if (!M.length) M = L.filter((o) => o.etat !== "fuit"); const [mx, mz] = M.length ? moy(M) : [-0.6, 27]; this.viser(borne(mx * 0.7 + 1.2, -12, 12), 0.8, borne(mz - 2.5, -30, 24), M.length > 12 ? 13.5 : 11, 4);
  }
  // ------------------------------------------------------------------ le temps qui passe
  avance(dt) {
    this.refuge.avance(dt); this.pieges.avance(dt); this.toits.avance(dt, this.etape === "reste"); if (this.sorti && !this.monde.some((p) => p.absent)) { this.sorti = false; this.refuge.ouvrir(false); } if (!this.pret) return; if (this.enCours) { this.t += dt; this["e_" + this.etape](dt); } else if (this.k > 0) this.k = Math.max(0, this.k - dt * 0.8); this.lumiere(dt);
  }
  lumiere(dt) {
    if (!this.sale) { this.fracas.avance(dt); return; } const S = this.soir, L = S.lampes, F = this.faisceau, n = this.lampes.length; for (const [a, b] of [["lanternes", n + 2], ["braises", n + 3]]) { const i = this.pieges.lumiere(a); Object.assign(L[b], { x: i[0], y: i[1], z: i[2], f: i[3] }); } S.regler(this.k);
    const plus = (F.plus = []), on = doux(0.1, 0.45, this.k); this.fracas.avance(dt, plus); if (on > 0.01) { this.pieges.halos(plus, on); const [x, y, z] = this.seuil(0.17); plus.push([x, y, z + 0.18, -(0.9 + 0.1 * Math.sin(this.jeu.m.t * 5)) * on * (1 - this.refuge.k * 0.6)]); }
    // le trait de la tour : plein tout de suite, éteint en trois dixièmes de seconde
    for (const i of [0, 1]) { const q = this.tirs?.[i]; if (!q) continue; q.t += dt; const k = q.t < 0.12 ? 1 : Math.max(0, 1 - (q.t - 0.12) / 0.2); F.viser(q.de, q.C, k * 3, 0.5 / Math.hypot(q.C.x - q.de.x, q.C.y - q.de.y, q.C.z - q.de.z), i, 1.0, false); if (k <= 0) this.tirs[i] = null; }
    this.monstres.ranger(); F.ranger(n + 1); if (!this.enCours && this.k <= 0) { this.sale = false; F.h.visible = false; }
  }
  e_attaque(dt) {
    this.k = NUIT * doux(0, 1.5, this.t); this.horde.avance(dt, this); for (const c of this.plan.casses) if (c.fait && c.la === undefined) c.la = this.t; this.cadrer(); if (this.restaient !== this.horde.restent) { this.restaient = this.horde.restent; this.jeu.i.vague(true); }
    if (!this.claque && this.dedans >= this.monde.length) { this.claque = true; this.refuge.ouvrir(false); this.jeu.sons.jouer("planche", { g: 1.0, x: REFUGE.x, z: REFUGE.z, vitesse: 0.75 }); }
    // les ombres des bâtiments ravagés se refont pendant que l'on regarde la lisière : il reste de la place dans l'image
    if (!this.ombres && this.t > this.plan.fuite && this.touches.length === this.plan.casses.length) { this.ombres = true; if (this.touches.some((n) => this.toits.trous[n].casse)) this.jeu.m.refaire(); }
    if (this.t > this.plan.fuite && (this.horde.finie || this.t > this.plan.duree + 0.2)) this.calmer();
  }
  // c'est fini : le jour revient, la fiche du bilan vient tout de suite, et l'on ressort pendant qu'on la lit
  calmer(vite) { const j = this.jeu; this.aller("calme"); this.regard = null; this.noir = this.k; j.i.vague(false); this.monstres.vider(); this.horde.L = []; if (vite) this.bruits.silence(); else { this.bruits.fond(false); this.sortir(); } this.bruits.jouer(this.touches.length ? "abime" : "gagne"); if (!this.ombres && this.touches.some((n) => this.toits.trous[n].casse)) j.m.refaire(); j.devantTout(this.touches); j.v.filmer(null, vite ? 0.01 : 1.1); }
  e_calme(dt) { this.k = this.noir * (1 - doux(0, 1.1, this.t)); if (this.t > 0.55) this.finir(); }
  finir() { this.aller("reste"); this.retour = this.k; if (this.abima) this.dejaAbime = true; this.jeu.m.peu = false; this.jeu.apresVague(this.touches); }
  // où l'on va en sortant : des places libres en éventail devant la porte, les plus loin d'abord
  eventail(k) {
    const L = [], ch = this.jeu.ch; for (const [r, A] of [[2.1, [-60, -28, 4, 36]], [3.5, [-70, -44, -14, 20, 48, 72]], [4.9, [-56, -30, -4, 32, 58]], [6.2, [-42, -16, 14, 44]], [7.5, [-60, -30, -6, 24, 54]], [8.8, [-46, -20, 6, 34]]]) for (const d of A) { const a = (d * P) / 180, q = dansRefuge(r * Math.sin(a), -2.0 - r * Math.cos(a)); let ok = true; for (let i = 1; i <= 24 && ok; i++) if (ch.ferme(SEUIL[0] + ((q[0] - SEUIL[0]) * i) / 24, SEUIL[1] + ((q[1] - SEUIL[1]) * i) / 24)) ok = false; if (ok) L.push(q); }
    // au-delà, on contourne ce qui gêne : des places libres, un peu plus loin, jamais à moins d'un mètre et demi l'une de l'autre
    for (let r = 4; r < 13 && L.length < k; r += 1.1) for (let d = -80; d <= 80 && L.length < k; d += 20) { const a = (d * P) / 180, q = dansRefuge(r * Math.sin(a), -2.0 - r * Math.cos(a)); if (!ch.ferme(...q) && !ch.aller(...SEUIL, ...q).coupe && !L.some((p) => entre2(p, q) < 1.5)) { q.loin = true; L.push(q); } }
    return L.slice(0, k).reverse();
  }
  // on ressort en petite foulée, un par un ; quand le dernier est dehors, chacun retourne à ses occupations
  sortir() {
    const { vie, h, m } = this.jeu, L = ["ruben", ...this.ordre.slice(2).reverse(), ...this.ordre.slice(0, 2)].filter((n) => h.par[n] && !h.par[n].mort && this.monde.includes(h.par[n])), E = this.eventail(L.length), t0 = m.t + 0.75; this.refuge.ouvrir(true); this.sorti = true; this.sorties = {}; for (const n of L) if (!h.par[n].absent) this.cacher(h.par[n]);
    vie.appeler(L, (n, i) => { const p = h.par[n], a = (this.sorties[n] = E[i]), v = 2.6; p.cap = P + REFUGE.a; return [{ faire: "debout", cap: P + REFUGE.a, d: 99, dit: "abri", attend: () => m.t > t0 + i * 0.26 && this.refuge.k > 0.75, fin: () => (p.absent = false) }, { faire: "course", vitesse: v / 3.571, vers: SEUIL, cap: P + REFUGE.a, lie: 1, d: 1.45 / v, dit: "abri" }, a.loin ? { aller: a, par: "course", dit: "abri" } : { faire: "course", vitesse: v / 3.571, vers: a, cap: vers2(SEUIL, a), lie: 1, d: entre2(a, SEUIL) / v, dit: "abri" }, { faire: i % 2 ? "guette" : "debout", cap: 0.6 - (i % 4) * 0.4, d: 0.8 + (i % 3) * 0.5, dit: "abri", attend: () => m.t > t0 + L.length * 0.26 + 1.4 + (i % 4) * 0.35, fin: () => vie.appels.delete(n) }]; });
  }
  // on n'attend pas les derniers : ceux qui sont encore au refuge sont dehors tout de suite
  vider() { const { vie, h, ch } = this.jeu; for (const [n, [x, z]] of Object.entries(this.sorties || {})) { const p = h.par[n]; if (!p.absent) continue; vie.donner(p, [{ faire: "debout", d: 0.5, dit: "abri" }]); Object.assign(p, { absent: false, etage: null, x, z, y: ch.sol(x, z), cap: P, assis: 0 }); vie.appels.delete(n); } this.sorties = null; }
  // « Passer » : tout de suite le même résultat, les mêmes bâtiments
  sauter() {
    if (this.etape !== "attaque") return; const { vie, h, ch, metiers } = this.jeu, F = this.fracas; for (const r of metiers.perdus.splice(0)) r.f(); /* l'image saute : les outils lâchés sont déjà rangés */ for (const c of this.plan.casses) if (!c.fait) { c.fait = true; if (!this.abimer(c.n, true)) continue; const [x, y, z] = this.toits.trous[c.n].vise, { mur, tombe } = this.fait(c.n); F.eclater(x, y, z, tombe, 9, 1.15, 0, -0.6); F.eclater(x, y, z, mur, 7, 1, 0, -0.4); } for (let i = 0; i < 80; i++) F.avance(1 / 30);
    const L = [...this.ordre, "ruben"].filter((n) => this.monde.includes(h.par[n])), E = this.eventail(L.length); L.forEach((n, i) => { const p = h.par[n], [x, z] = E[i]; vie.donner(p, [{ faire: "debout", d: 0.5 + i * 0.2, dit: "pause" }]); Object.assign(p, { absent: false, etage: null, x, z, y: ch.sol(x, z), cap: P - 0.5 + (i % 5) * 0.25, assis: 0 }); vie.appels.delete(n); }); this.refuge.ouvrir(false); this.refuge.poser(0); this.tirs = []; this.calmer(true); this.k = 0; this.finir();
  }
}
