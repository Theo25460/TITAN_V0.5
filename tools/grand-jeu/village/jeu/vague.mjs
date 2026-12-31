// Une attaque. Une fiche dit qui arrive, ce que l'on risque et, une fois la forge rebâtie, ce qu'il faut acheter à Thaïs pour que rien ne passe ; on lance. Ruben sonne, tout le monde rentre au refuge, les monstres viennent par petits groupes, du lac ou des bois : la tour et le rempart en battent, celui qui passe casse un bâtiment, puis le groupe suivant entre ; le géant vient seul, à la fin. Puis ils s'enfuient dans la forêt, le jour revient et l'on répare. Personne n'est blessé.
// Tout est décidé au moment où l'on lance (attaque.mjs) : ce que l'on regarde et ce que montre « Passer » sont la même chose.
import { PIEGES_MAX, combinaisons, essais, parade, prevision, prixPieges, prixReparer, prixNeuf, vendus } from "./vagues.mjs"; import { FICHES } from "./batiments.mjs"; import { Toits } from "./toits.mjs"; import { Refuge, REFUGE, dansRefuge } from "./refuge.mjs"; import { Pieges, PIEGES } from "./pieges.mjs"; import { Monstres } from "./monstres.mjs"; import { Faisceau } from "./faisceau.mjs"; import { Horde } from "./horde.mjs"; import { plan } from "./attaque.mjs"; import { Oeil } from "./oeil.mjs"; import { PORTE } from "./remparts.mjs"; import { Fracas } from "./fracas.mjs"; import { Bruits } from "./bruits.mjs"; import { MARGE } from "./chemins.mjs"; import { calme, options } from "./moteur.mjs"; import { VAGUE } from "./textes.mjs";
const P = Math.PI, borne = (x, a, b) => Math.min(b, Math.max(a, x)), doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, entre2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), vers2 = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
// là où Ruben sonne : sur la place, tourné vers le lac ; la fenêtre de l'auberge ; la nuit la plus noire
const SONNE = [-1.5, -3.4], FENETRE = [-9.6, 1.5, 6.0, 1.2], NUIT = 0.62;
// l'image du cor : derrière Ruben, le lac et le brouillard au fond
const COR = { de: [-3.1, 3.3, -10.2], vers: [-0.9, 1.7, 6], f: 46, vif: 5 };
// de quoi sont faits les murs et ce qui tombe : lu dans la forme du bâtiment (degats.mjs), ou du bois si elle manque
const EN_BOIS = { mur: "bois", toit: "bois", tombe: { bois: 1 } };
// deux files, une de chaque côté de l'allée : on arrive par son côté, personne ne coupe la file. Dix-huit places à plus d'un demi-mètre l'une de l'autre, loin du mur, des gerbes et de la tanière, et d'où l'on va tout droit à la porte
const FILES = [[[-0.80, -2.75], [-0.70, -3.35], [-1.50, -2.90], [-0.60, -3.95], [0, -4.25], [-0.60, -4.55], [0, -4.85], [-0.60, -5.15]], [[0.80, -2.75], [0.50, -3.35], [1.05, -3.50], [0.60, -3.95], [1.20, -4.10], [0.65, -4.55], [1.35, -4.70], [0.75, -5.15], [1.80, -5.15], [1.20, -5.60]]].map((f) => f.map(([x, z]) => dansRefuge(x, z))), SEUIL = dansRefuge(0, -2.0), DEDANS = dansRefuge(0, -0.55), COURT = 3.4;
// les villages prêtés de l'essai, aux niveaux que le jeu sait dessiner
export const ESSAIS = essais(Object.fromEntries(Object.entries(FICHES).map(([n, f]) => [n, f.max])));
export class Vague {
  constructor(jeu) {
    this.jeu = jeu; this.toits = new Toits(jeu); this.refuge = new Refuge(jeu.metiers, jeu.ch); this.pieges = new Pieges(jeu.metiers, jeu.ch); this.soir = jeu.soir; this.oeil = new Oeil(jeu, this); this.bruits = new Bruits(jeu.sons); this.etape = "loin"; this.t = 0; this.k = 0; this.n = Math.max(1, options.vague || 1); this.achats = []; this.touches = []; this.monde = [];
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
  preter(k) { this.essai = k; if (["loin", "reste"].includes(this.etape)) this.oublier(); return this.charger().then(() => this.toits.charger(this.village.dessines)); }
  // les morceaux de ce village-ci : tant qu'il en manque, l'attaque n'est pas annoncée
  get enRoute() { const L = this.toits.manquent(this.village.dessines); if (L.length) this.toits.charger(L); return L.length > 0; }
  // une semaine plus tard, une autre attaque
  suivante() { if (this.etape !== "reste") return; if (!this.essai) this.n++; this.essai = null; this.oublier(); }
  oublier() { this.etape = "loin"; this.touches = []; this.achats = []; this.dite = this.aPoser = false; this.pieges.poser([]); this.pieges.ranger(); this.fracas?.ranger(); }
  // ce qui arrivera avec ces pièges. La clôture n'a pas encore d'image abîmée : on ne la compte pas
  calculer(poses) { const pr = prevision(this.vil, poses), coups = pr.coups.filter((c) => this.vil.dessines.includes(c.chose)); return { ...pr, coups, choses: coups.map((c) => c.chose) }; }
  // ------------------------------------------------------------------ la fiche : qui arrive, ce que l'on risque, ses pièges
  commencer() {
    const { i, h } = this.jeu; this.annoncer(); this.dite = true; this.bruits.charger(); this.monde = h.tous.filter((p) => !p.absent); this.aller("fiche"); this.repere = false; this.toits.charger(this.vil.dessines).then(() => { if (this.etape === "fiche" && !this.repere) this.reperer(); }); this.rassembler(); i.ouvrirAttaque();
  }
  // on ferme la fiche sans lancer : chacun retourne à ce qu'il faisait, et la fiche reviendra
  remettre() { if (this.etape !== "fiche") return; this.etape = "loin"; this.refuge.ouvrir(false); this.jeu.vie.liberer(this.monde.map((p) => p.nom)); this.jeu.patience = 25; }
  // ------------------------------------------------------------------ les pièges : Thaïs les vend quand sa forge est debout, de l'annonce au lancement. Payés tout de suite, gardés jusque-là, usés après
  annoncer() { this.vil = this.village; this.prevu = this.calculer(this.achats); }
  get enVente() { return vendus(this.village.batiments); }
  // une attaque est annoncée, et pas encore lancée : c'est le moment d'acheter
  get annoncee() { return !!this.dite && ["loin", "fiche"].includes(this.etape); }
  // ce qu'un piège de plus changerait. arrete : combien de monstres n'arriveront pas aux maisons grâce à lui ; affaiblit : il sert à quelque chose, même quand c'est seulement le géant qui en ressort plus faible
  sert(n) { const sans = this.prevu, avec = this.calculer([...this.achats, n]); return { arrete: sans.entrent - avec.entrent, affaiblit: avec.passent < sans.passent && sans.passent > 0 }; }
  // ce que la fiche conseille : le moins cher pour que rien ne passe ; quand rien n'y suffit, ce qui sauve le plus de bâtiments. null : rien à craindre, rien en vente, ou rien qui aide
  get conseil() {
    const { vil, achats: la, prevu } = this, n = prevu.choses.length; if (!n || !vendus(vil.batiments).length) return null; const p = parade(vil, la); if (p) return { ...p, tout: true, casses: 0 };
    const m = combinaisons(vil.batiments, la).filter((L) => L.length).map((pieges) => ({ pieges, prix: prixPieges(pieges), casses: this.calculer([...la, ...pieges]).choses.length })).sort((a, b) => a.casses - b.casses || a.prix - b.prix)[0]; return m && m.casses < n ? m : null;
  }
  // on achète d'un coup tout ce qui est dans la liste, ou rien
  peut(L) { return this.annoncee && L.length > 0 && this.achats.length + L.length <= PIEGES_MAX && this.jeu.pieces >= prixPieges(L) && L.every((n) => this.enVente.includes(n)); }
  acheter(L) { const j = this.jeu; if (!this.peut(L)) return false; j.pieces -= prixPieges(L); this.achats = [...this.achats, ...L]; this.annoncer(); this.aPoser = true; this.installer(); j.i.compter(j.pieces); j.sons.jouer("piece", { g: 0.9 }); j.sons.jouer("planche", { g: 0.7, vitesse: 0.8 }); return true; }
  // ils se posent sur le chemin du lac dès que personne n'y marche ; au lancement, tout de suite
  installer(vite) { if (!vite && this.jeu.h.tous.some((p) => !p.absent && Object.values(PIEGES).some((q) => entre2([p.x, p.z], [q.x, q.z]) < 3))) return; this.aPoser = false; this.pieges.poser(this.achats); }
  // la place du piège numéro q, dans l'ordre où on les a achetés
  lieu(q) { const w = this.pieges.places[q] || PIEGES[this.achats[q]]; return [w.x, w.z]; }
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
    const n = [0, 0], R = []; this.places = {}; this.rangs = {}; this.departs = {}; for (const nom of L) { const p = this.jeu.h.par[nom], x = (p.x - REFUGE.x) * Math.cos(REFUGE.a) - (p.z - REFUGE.z) * Math.sin(REFUGE.a); let s = x > 0 ? 1 : 0; if ((n[s] > n[1 - s] && n[1 - s] < FILES[1 - s].length) || n[s] >= FILES[s].length) s = 1 - s; R.push([nom, n[s] * 2 + (s === R[0]?.[2] || !R.length ? 0 : 1), s]); this.places[nom] = FILES[s][n[s]++ % FILES[s].length]; }
    R.sort((a, b) => a[1] - b[1]).forEach(([nom], i) => { this.rangs[nom] = i; this.departs[nom] = Math.max(0, 0.42 + i * 0.235 - entre2(this.places[nom], SEUIL) / COURT); });
  }
  entrer(n) { const a = this.places[n] || dansRefuge(0.75, -2.9), v = COURT / 3.571; return [{ faire: "course", vitesse: v, vers: SEUIL, cap: vers2(a, SEUIL), lie: 1, d: entre2(a, SEUIL) / COURT, dit: "abriVa" }, { faire: "course", vitesse: v, vers: DEDANS, cap: vers2(SEUIL, DEDANS), lie: 1, d: entre2(SEUIL, DEDANS) / COURT, dit: "abriVa", fin: (p) => this.cacher(p) }]; }
  // mis à sa place d'un coup ; s'il était encore en haut, sur un balcon ou une échelle, il est en bas
  mettre(p, [x, z], cap) { if (!p.e?.aller && !p.etage) return; if (!p.e?.aller) { const k = p.file.findIndex((e) => e.aller); if (k >= 0) p.file.splice(0, k + 1); p.e = null; } Object.assign(p, { etage: null, x, z, cap, y: this.jeu.ch.sol(x, z), assis: 0, route: [] }); }
  cacher(p) { p.absent = true; p.etage = null; p.x = DEDANS[0]; p.z = DEDANS[1]; this.dedans++; }
  // ce qu'ils visent : les bâtiments qui casseront ; ceux que la tour ou un piège arrêtera courent aussi vers un bâtiment, ou vers la place
  reperer() {
    const L = this.vil.dessines, S = this.jeu.l.sites; this.repere = true; this.toits.preparer(L);
    this.horde.poser(Object.fromEntries(L.map((n) => [n, { fichier: FICHES[n].fichier, trou: this.toits.trous[n].vise, bas: this.basses(n) }])), L.map((n) => S[n].la));
  }
  // les morceaux qui cèderont et qu'une patte atteint ; s'ils sont tous trop hauts, les plus bas
  basses(n) {
    const F = this.toits.frappables(n); if (F.length) return F; const t = this.toits.trous[n], y0 = this.jeu.ch.sol(t.vise[0], t.vise[2]); if (!t.casse) return [[t.vise[0], y0 + 1.5, t.vise[2]]]; const G = {}, B = t.casse.tombent(2).filter((b) => b.tombe).map((b) => [(b.min.x + b.max.x) / 2, borne(y0 + 1.2, b.min.y, b.max.y), (b.min.z + b.max.z) / 2]), min = Math.min(...B.map((b) => b[1])), h = Math.max(y0 + 2.6, min + 0.5);
    for (const b of B) if (b[1] < h) { const k = Math.round(b[0] * 2) + "," + Math.round(b[2] * 2); (G[k] ||= [...b, 0])[3]++; if (b[1] < G[k][1]) G[k][1] = b[1]; } return Object.values(G);
  }
  // ------------------------------------------------------------------ on lance
  lancer() {
    if (this.etape !== "fiche") return; const j = this.jeu, { i, vie, h } = j, pr = this.prevu; if (this.aPoser) this.installer(true); this.touches = []; this.dedans = 0; this.claque = this.sorti = this.ombres = false; for (const t of Object.values(this.toits.trous)) t.touche = null; for (const q of this.achats.keys()) this.pieges.allumer(q); this.dite = false; this.sale = true;
    // ceux qui n'étaient pas encore arrivés sont à leur place : derrière la caméra, personne ne les voit
    for (const n of this.ordre) this.mettre(h.par[n], this.places[n], 0); const r = h.par.ruben; if (r && !r.absent) this.mettre(r, SONNE, 0.12); const s = j.l.sites.tour; this.feux = s.bati ? FICHES.tour.faisceau[s.niveau] : [{ x: 0, y: 1.1, z: 0 }]; this.murs = j.l.sites.remparts.bati ? PORTE.x.map((x) => ({ x, y: j.ch.sol(x, PORTE.z) + 3.1, z: PORTE.z + 0.4 })) : null;
    if (!this.repere) this.reperer(); const vises = this.vil.dessines.filter((n) => n !== "tour");
    // les pièges : combien chacun en arrête, dans l'ordre où on les a achetés
    let av = this.calculer([]).entrent; const pieges = this.achats.map((n, q) => { const v = this.calculer(this.achats.slice(0, q + 1)).entrent, k = av - v; av = v; return { n, q, k, ou: this.lieu(q) }; });
    this.plan = plan({ ombres: pr.ombres, entrent: pr.entrent, fuient: pr.fuient, coups: pr.coups, ...this.horde.reperer(), pieges, tentes: vises, grand: pr.grande, n: this.vil.n }); this.horde.lancer(this.plan); this.aller("attaque");
    i.fermer(); i.regarder(true); j.m.peu = true; this.vue = null; this.dit = null; this.oeil.debut(r && !r.absent ? [COR.vers[0], COR.vers[2]] : null); if (r && !r.absent) j.v.filmer(COR, 0.5); this.bruits.jouer("cor"); this.bruits.fond(true); this.cote = 1; this.cris = this.souffles = this.foulee = 0; this.tirs = []; i.vague(true);
  }
  // ------------------------------------------------------------------ ce qui répond aux monstres
  // un groupe sort : une bouffée de brouillard, là où il apparaît
  entre(G) { const [x, z] = G.ou, y = this.jeu.ch.sol(x, z), n = G.L.length; this.dit = null; for (let i = 0; i < 3; i++) { const u = (i - 1) * n * 0.55, a = G.cote === "lac" ? [x + u, z] : [x, z + u]; this.fracas.fumee.souffler(a[0], y + 0.8, a[1], { n: 3, r: 1.0, t: 2.8, v: 0.7, d: 1.0, ton: [0.36, 0.44, 0.56] }); } }
  surgit(o) { const { q } = o; this.bruits.jouer(o.m.grand ? "grand_arrive" : "elan", { x: q.x, z: q.z }); this.fracas.fumee.souffler(q.x, q.y + 0.6, q.z, { n: 2, r: 0.5, t: 1.7, v: 0.9, d: 0.7, ton: [0.36, 0.44, 0.56] }); }
  // la course de la meute s'entend d'un bloc, à peine une fois par seconde, et de temps en temps un grognement ; le grand, lui, on entend chacun de ses pas
  pas(o) { const d = { x: o.q.x, z: o.q.z }; if (o.m.grand) { this.bruits.jouer("course", { ...d, haut: 0.6 }); this.trembler(0.25); } else if (this.t > (this.foulee || 0)) { this.foulee = this.t + 0.8 + Math.random() * 0.25; this.bruits.jouer("course", { ...d, g: 1.3 }); } if (Math.random() < 0.035) this.bruits.jouer("souffle", { ...d, haut: o.m.grand ? 0.55 : 1 }); }
  // un coup sur un mur : le bruit du coup, celui du mur, des éclats, de la poussière, le bâtiment tremble
  coup(o, [px, py, pz], premier) {
    const { x, z } = o.q, [mx, mz] = o.place.mur, a = Math.atan2(mx - x, mz - z), dx = Math.sin(a), dz = Math.cos(a), k = o.m.grand ? 2 : o.m.sorte === "massif" ? 1.4 : 1, { mur } = this.fait(o.n), F = this.fracas, d = { x: px, z: pz };
    this.bruits.jouer(mur, { ...d, haut: k > 1 ? 0.7 : 1 }); F.eclater(px, py, pz, mur, Math.round(4 * k), 0.75 * k, -dx, -dz); F.poudrer(px, py - 0.2, pz, mur, { n: Math.round(5 * k), r: 0.4, t: 1.2 * k, v: 1.2, d: 0.6 }); F.secouer(o.n, 0.55 * k, dx, dz); this.trembler(0.16 * k);
    // ce qui cède part de là où il frappe (toits.mjs)
    // la tour qui ne fait que plier (personne ne passe) cède au coup décisif, pas avant : elle n'a qu'un seul morceau de dégâts
    this.ou = [mx, py, mz]; if (premier && this.niveauDe(o.n) > 1) { const L = this.toits.entamer(o.n, this.ou), t = this.toits.trous[o.n]; if (L.length) t.touche = L[0]; for (const [x, y, z] of L) { F.eclater(x, y, z, this.fait(o.n).tombe, 5, 1.1, 0, -0.8); F.poudrer(x, y, z, this.fait(o.n).toit, { n: 4, r: 0.7, t: 1.5, v: 1.6, d: 0.8 }); } }
  }
  fait(n) { return this.toits.trous[n]?.casse || EN_BOIS; }
  // le toit cède sous ce coup-là. Les éclats partent de là où la chute commence, puis de chaque morceau, à l'instant où il se détache
  casser(n, o) {
    const t = this.toits.trous[n], F = this.fracas, { mur, toit, tombe } = this.fait(n); if (!this.abimer(n, false, this.ou)) return; const [x, y, z] = t.depart || t.cede?.[0] || t.touche || t.vise, a = Math.atan2(x - o.q.x, z - o.q.z); F.eclater(x, y + 0.2, z, tombe, 14, 1.7, 0, -0.8); F.eclater(x, y, z, mur, 10, 1.4, 0, -0.6); F.poudrer(x, y, z, toit, { n: 9, r: 1.1, t: 2.2, v: 2.2, d: 1.1 }); F.poudrer(x, y - 1.2, z - 1.2, mur, { n: 7, r: 1.4, t: 2.0, v: 1.6, d: 1.2 }); for (const [u, v, w, s] of t.cede || []) F.apres(s, () => { F.eclater(u, v, w, tombe, 4, 1.2, 0, -0.8); F.poudrer(u, v * 0.6, w - 0.6, toit, { n: 5, r: 1.1, t: 2.4, v: 1.8, d: 1.2 }); }); for (const [u, v, w, s, m2, q, bas, d] of t.pans || []) { const n = Math.min(7, 2 + Math.round(m2)), g = Math.min(3, 1.5 + 0.25 * m2); F.apres(s, () => { F.poudrer(u, v - 0.4, w - 0.5, q, { n: 2, r: 0.8, t: g, v: 1.1, d: 1.1 }); if (!bas) F.eclater(u, v, w - 0.2, q, n, 0.8, 0, -0.5); }); if (bas) F.apres(s + d, () => { F.eclater(bas[0], bas[1] + 0.3, bas[2], q, n, 0.8, 0, -0.4); F.poudrer(bas[0], bas[1] + 0.2, bas[2], q, { n: 4, r: 0.9, t: g, v: 1.3, d: 1.2 }); }); } F.secouer(n, 1.5, Math.sin(a), Math.cos(a)); this.bruits.jouer("casse", { x, z }); if ((tombe.pierre || 0) > 0.25) this.bruits.jouer("eboulis", { x, z, retard: 0.12 }); this.trembler(0.55);
  }
  // un toit que les habitants avaient bouché, et qui n'était pas encore payé : les deux prix s'ajoutent, et le toit sera comme neuf
  niveauDe(n) { return n === "tour" && !this.plan?.fuient ? 1 : 2; }
  abimer(n, vite, ou) { const s = this.jeu.l.sites[n], du = s.bord ? s.neuf : 0; if (!this.toits.abimer(n, vite, this.niveauDe(n), ou)) return false; const { batiments: b, premiere } = this.vil; s.tarif = prixReparer(n, b, premiere) + du; s.neuf = premiere ? 0 : prixNeuf(n, b); this.touches.push(n); this.abima = true; if (!vite) this.dire("touche", n); return true; }
  // un trait de lumière, court, et le monstre s'évapore. Il part de la tour, ou de la porte du rempart quand elle est plus près ; sans tour, ou si elle vient de céder, c'est une gerbe du feu de la place
  tirer(o, battu) {
    const { q } = o, C = { x: q.x, y: q.y + o.haut * 0.6, z: q.z }, F = this.fracas, A = this.murs && !this.touches.includes("remparts") && entre2([this.murs[0].x, this.murs[0].z], [q.x, q.z]) < entre2([this.feux[0].x, this.feux[0].z], [q.x, q.z]) ? this.murs : this.touches.includes("tour") ? [{ x: 0, y: 1.1, z: 0 }] : this.feux, de = A[(this.cote = 1 - this.cote) % A.length]; this.tirs[this.cote] = { C, de, t: 0 }; this.bruits.jouer("tour", { x: (de.x + q.x) / 2, z: (de.z + q.z) / 2 }); this.bruits.jouer("touche", q); F.eclair(C.x, C.y, C.z, 2.2, 0.3); if (!battu) this.trembler(0.3);
    // plus personne à venir battre dans ce groupe, et il en reste un : on dit pourquoi il passe
    const H = this.horde, G = H.groupe; if (battu && G?.casses.length && !this.plan.casses[G.casses[0]].fait && !G.L.some((i) => H.L[i].m.tir !== null && !["battu", "fini"].includes(H.L[i].etat))) this.dire(A === this.murs ? "mur" : this.jeu.l.sites.tour.bati ? "tour" : "feu", H.vivants);
  }
  // le géant encaisse : la lumière le touche, et il continue
  resiste(o) { this.tirer(o, false); this.dire("geant"); }
  // une ligne sous le compte : pourquoi un monstre passe, puis ce qu'il casse
  dire(quoi, n) { if (!this.enCours) return; this.dit = quoi === "touche" ? VAGUE.touche(n) : VAGUE.passe[quoi](n); this.jeu.i.vague(true); }
  evaporer(o) { const { q } = o, F = this.fracas, k = o.haut / 1.7; this.bruits.jouer(o.m.grand ? "grand_fin" : "evapore", { x: q.x, z: q.z }); F.fumee.souffler(q.x, q.y + 0.9 * k, q.z, { n: 4, r: 0.4 * k, t: 1.3 * k, v: 1.5 * k, d: 0.8, ton: [0.55, 0.66, 0.82] }); if (o.m.grand) this.trembler(0.8); }
  // un piège que l'on a payé agit à chaque groupe qui passe dessus, devant nous
  pieger({ n, q, ou: [x, z] }, L) { const w = { x, z }, F = this.fracas, y = this.jeu.ch.sol(x, z), chaud = n !== "clochettes"; this.pieges.agir(q); this.bruits.jouer(n, { x: w.x, z: w.z, g: 1.5 }); for (const k of [-1, 0, 1]) F.eclair(w.x + k * 1.6, y + 1.2, w.z, chaud ? 4 : 2.6, 0.4); F.fumee.souffler(w.x, y + 0.4, w.z, { n: 10, r: 2.0, t: 1.7, v: 1.8, d: 0.7, ton: chaud ? [1.5, 0.95, 0.45] : [0.9, 0.9, 0.8] }); this.trembler(0.4); }
  // à la lisière, ils se retournent : un souffle, et leurs yeux
  retourne(o) { if (this.souffles < 2) this.bruits.jouer("souffle", { x: o.q.x, z: o.q.z, g: 1.4, retard: this.souffles++ * 0.16, haut: o.m.grand ? 0.6 : 0.9 }); }
  // deux cris au plus, l'un après l'autre
  // il se fond dans le brouillard, là où il est
  fondre(o) { const { q } = o, k = o.haut / 1.7; this.fracas.fumee.souffler(q.x, q.y + 0.5 * k, q.z, { n: 5, r: 0.7 * k, t: 1.9 * k, v: 1.0, d: 1.0, ton: [0.36, 0.44, 0.56] }); }
  fuite(o) { if (this.cris < 2) this.bruits.jouer("fuite", { x: o.q.x, z: o.q.z, g: 1.5, retard: this.cris++ * 0.35, haut: o.m.grand ? 0.6 : 1 }); }
  // l'image tremble un peu : jamais quand on a demandé moins de mouvement
  trembler(f) { const F = this.jeu.v.film; if (calme() || !F) return; const h = () => (Math.random() - 0.5) * f; F.r.x += h(); F.r.y += h(); F.r.z += h(); }
  // ce que la horde demande à l'image (oeil.mjs)
  voit(x, z, part) { return this.oeil.voit(x, z, part); }
  get regard() { return this.enCours ? this.oeil.regard : null; }
  // ------------------------------------------------------------------ le temps qui passe
  avance(dt) {
    this.refuge.avance(dt); if (this.aPoser) this.installer(); this.pieges.avance(dt); this.toits.avance(dt, this.etape === "reste"); if (this.sorti && !this.monde.some((p) => p.absent)) { this.sorti = false; this.refuge.ouvrir(false); } if (!this.pret) return; if (this.etape === "fiche" && this.repere) this.horde.preparer(); if (this.enCours) { this.t += dt; this["e_" + this.etape](dt); } else if (this.k > 0) this.k = Math.max(0, this.k - dt * 0.8); this.lumiere(dt);
  }
  lumiere(dt) {
    if (!this.sale) { this.fracas.avance(dt); return; } const S = this.soir, L = S.lampes, F = this.faisceau, n = this.lampes.length; for (const [a, b] of [["lanternes", n + 2], ["braises", n + 3]]) { const i = this.pieges.lumiere(a); Object.assign(L[b], { x: i[0], y: i[1], z: i[2], f: i[3] }); } S.regler(this.k);
    const plus = (F.plus = []), on = doux(0.1, 0.45, this.k); this.fracas.avance(dt, plus); if (on > 0.01) { this.pieges.halos(plus, on); const [x, y, z] = this.seuil(0.17); plus.push([x, y, z + 0.18, -(0.9 + 0.1 * Math.sin(this.jeu.m.t * 5)) * on * (1 - this.refuge.k * 0.6)]); }
    // le trait de la tour : plein tout de suite, éteint en trois dixièmes de seconde
    for (const i of [0, 1]) { const q = this.tirs?.[i]; if (!q) continue; q.t += dt; const k = q.t < 0.12 ? 1 : Math.max(0, 1 - (q.t - 0.12) / 0.2); F.viser(q.de, q.C, k * 3, 0.5 / Math.hypot(q.C.x - q.de.x, q.C.y - q.de.y, q.C.z - q.de.z), i, 1.0, false); if (k <= 0) this.tirs[i] = null; }
    this.monstres.ranger(); F.ranger(n + 1); if (!this.enCours && this.k <= 0) { this.sale = false; F.h.visible = false; }
  }
  e_attaque(dt) {
    this.k = NUIT * doux(0, 1.5, this.t); this.horde.avance(dt, this); if (this.t >= 0.4 || !this.jeu.h.par.ruben || this.jeu.h.par.ruben.absent) this.oeil.suivre(dt); if (this.restaient !== this.horde.restent) { this.restaient = this.horde.restent; this.jeu.i.vague(true); }
    if (!this.claque && this.dedans >= this.monde.length) { this.claque = true; this.refuge.ouvrir(false); this.jeu.sons.jouer("planche", { g: 1.0, x: REFUGE.x, z: REFUGE.z, vitesse: 0.75 }); }
    // les ombres des bâtiments ravagés se refont pendant que l'on regarde la lisière : il reste de la place dans l'image
    if (!this.ombres && this.horde.t > this.horde.fuite && this.touches.length === this.plan.casses.length) { this.ombres = true; if (this.touches.some((n) => this.toits.trous[n].casse)) this.jeu.m.refaire(); }
    const H = this.horde, d = Math.max(0, ...this.plan.casses.map((c) => c.quand || 0)); if (H.t > H.fuite && H.t > d + 1.1 && (H.finie || H.t > H.fuite + 3.5)) this.calmer();
    // dernier recours : une attaque ne reste jamais sans fin. Le résultat est décidé d'avance, on l'applique comme « Passer » (atelier/blocage.mjs vérifie que cela n'arrive pas)
    else if (H.t > this.plan.duree + 8) { console.warn("attaque trop longue : passée", Math.round(H.t)); this.sauter(); }
  }
  // c'est fini : le jour revient, la fiche du bilan vient tout de suite, et l'on ressort pendant qu'on la lit
  calmer(vite) { const j = this.jeu; this.aller("calme"); this.oeil.regard = null; this.noir = this.k; j.i.vague(false); this.monstres.vider(); this.horde.L = []; for (const q of this.achats.keys()) this.pieges.user(q); if (vite) this.bruits.silence(); else { this.bruits.fond(false); this.sortir(); } this.bruits.jouer(this.touches.length ? "abime" : "gagne"); if (!this.ombres && this.touches.some((n) => this.toits.trous[n].casse)) j.m.refaire(); j.devantTout(this.touches); j.v.filmer(null, vite ? 0.01 : 1.1); }
  e_calme(dt) { this.k = this.noir * (1 - doux(0, 1.1, this.t)); if (this.t > 0.55) this.finir(); }
  finir() { this.aller("reste"); this.retour = this.k; if (this.abima) this.dejaAbime = true; this.jeu.m.peu = false; this.jeu.apresVague(this.touches); }
  // où l'on va en sortant : des places libres en éventail devant la porte, les plus loin d'abord
  eventail(k) {
    const L = [], ch = this.jeu.ch; for (const [r, A] of [[2.1, [-60, -28, 4, 36]], [3.5, [-70, -44, -14, 20, 48, 72]], [4.9, [-56, -30, -4, 32, 58]], [6.2, [-42, -16, 14, 44]], [7.5, [-60, -30, -6, 24, 54]], [8.8, [-46, -20, 6, 34]]]) for (const d of A) { const a = (d * P) / 180, q = dansRefuge(r * Math.sin(a), -2.0 - r * Math.cos(a)); let ok = true; for (let i = 1; i <= 24 && ok; i++) { const x = SEUIL[0] + ((q[0] - SEUIL[0]) * i) / 24, z = SEUIL[1] + ((q[1] - SEUIL[1]) * i) / 24; if (ch.ferme(x, z) || ((r * i) / 24 > 0.9 && ch.place(x, z) < MARGE - 0.005)) ok = false; } if (ok) { q.va = [q]; L.push(q); } }
    // au-delà, on contourne ce qui gêne : des places libres, un peu plus loin, jamais à moins d'un mètre et demi l'une de l'autre
    for (let r = 4; r < 13 && L.length < k; r += 1.1) for (let d = -80; d <= 80 && L.length < k; d += 20) { const a = (d * P) / 180, q = dansRefuge(r * Math.sin(a), -2.0 - r * Math.cos(a)); if (!ch.ferme(...q) && ch.place(...q) >= MARGE - 0.005 && !ch.marcher(SEUIL, q).coupe && !L.some((p) => entre2(p, q) < 1.5)) L.push(q); }
    // le plus long chemin d'abord : à la même allure, on ne passe jamais à côté de quelqu'un déjà arrivé
    const E = L.slice(0, k); for (const q of E) { let a = SEUIL; q.va = q.va || ch.marcher(SEUIL, q); q.l = q.va.reduce((l, b) => { const d = entre2(a, b); a = b; return l + d; }, 0); } return E.sort((a, b) => b.l - a.l);
  }
  // on ressort en petite foulée, un par un, tous à la même allure, même dans un virage : personne ne rattrape celui de devant ; quand le dernier est dehors, chacun retourne à ses occupations
  sortir() {
    const { vie, h, m } = this.jeu, L = ["ruben", ...this.ordre.slice(2).reverse(), ...this.ordre.slice(0, 2)].filter((n) => h.par[n] && !h.par[n].mort && this.monde.includes(h.par[n])), E = this.eventail(L.length), t0 = m.t + 0.75; this.refuge.ouvrir(true); this.sorti = true; this.sorties = {}; for (const n of L) if (!h.par[n].absent) this.cacher(h.par[n]);
    vie.appeler(L, (n, i) => { const p = h.par[n], a = (this.sorties[n] = E[i]), v = 2.6; p.cap = P + REFUGE.a; return [{ faire: "debout", cap: P + REFUGE.a, d: 99, dit: "abri", attend: () => m.t > t0 + i * 0.26 && this.refuge.k > 0.75, fin: () => (p.absent = false) }, { faire: "course", vitesse: v / 3.571, vers: SEUIL, cap: P + REFUGE.a, lie: 1, d: 1.45 / v, dit: "abri" }, ...a.va.map((q, k, R) => ({ faire: "course", vitesse: v / 3.571, vers: q, cap: vers2(R[k - 1] || SEUIL, q), lie: 1, d: entre2(q, R[k - 1] || SEUIL) / v, dit: "abri" })), { faire: i % 2 ? "guette" : "debout", cap: 0.6 - (i % 4) * 0.4, d: 0.8 + (i % 3) * 0.5, dit: "abri", attend: () => m.t > t0 + L.length * 0.26 + 1.4 + (i % 4) * 0.35, fin: () => vie.appels.delete(n) }]; });
  }
  // on n'attend pas les derniers : ceux qui sont encore au refuge sont dehors tout de suite
  vider() { const { vie, h, ch } = this.jeu; for (const [n, [x, z]] of Object.entries(this.sorties || {})) { const p = h.par[n]; if (!p.absent) continue; vie.donner(p, [{ faire: "debout", d: 0.5, dit: "abri" }]); Object.assign(p, { absent: false, etage: null, x, z, y: ch.sol(x, z), cap: P, assis: 0 }); vie.appels.delete(n); } this.sorties = null; }
  // « Passer » : tout de suite le même résultat, les mêmes bâtiments
  sauter() {
    if (this.etape !== "attaque") return; const { vie, h, ch, metiers } = this.jeu, F = this.fracas; for (const r of metiers.perdus.splice(0)) r.f(); /* l'image saute : les outils lâchés sont déjà rangés */ for (const c of this.plan.casses) if (!c.fait) { c.fait = true; if (!this.abimer(c.n, true)) continue; const [x, y, z] = this.toits.trous[c.n].vise, { mur, tombe } = this.fait(c.n); F.eclater(x, y, z, tombe, 9, 1.15, 0, -0.6); F.eclater(x, y, z, mur, 7, 1, 0, -0.4); } for (let i = 0; i < 80; i++) F.avance(1 / 30);
    const L = [...this.ordre, "ruben"].filter((n) => this.monde.includes(h.par[n])), E = this.eventail(L.length); L.forEach((n, i) => { const p = h.par[n], [x, z] = E[i]; vie.donner(p, [{ faire: "debout", d: 0.5 + i * 0.2, dit: "pause" }]); Object.assign(p, { absent: false, etage: null, x, z, y: ch.sol(x, z), cap: P - 0.5 + (i % 5) * 0.25, assis: 0 }); vie.appels.delete(n); }); this.refuge.ouvrir(false); this.refuge.poser(0); this.tirs = []; this.calmer(true); this.k = 0; this.finir();
  }
}
