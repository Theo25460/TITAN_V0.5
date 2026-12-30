// Le déroulement : l'ouverture, ce que l'on touche, les pièces, les chantiers.
import { Vector3 } from "../../chapitre-1/lib/three.mjs"; import { T, NOMS, ABIME, VAGUE, PIEGE } from "./textes.mjs"; import { FICHES, plan as planDe } from "./batiments.mjs"; import { PAR_JOUR, aGarder, compte, etapesDe, ferme, phase, presents, prixEtape } from "./regles.mjs"; import { Ouvrages } from "./ouvrages.mjs"; import { calme, options } from "./moteur.mjs"; import { Chantier } from "./chantier.mjs"; import { Reserve } from "./reserve.mjs"; import { Treuil, PLACE } from "./treuil.mjs"; import { ESSAIS, Vague } from "./vague.mjs"; import { JOURS_AVANT, GAGNEE, DABORD, EQUIPE } from "./vagues.mjs"; import { DEPART, LARGE, CHOIX } from "./camera.mjs"; import { Paroles, duree } from "./parole.mjs"; import { RATELIER } from "./pieges.mjs"; import { Boite, BOITE } from "./boite.mjs"; import { Journal } from "./seances-essai.mjs";
// Les gains d'une semaine, dans l'ordre des jours où l'on a bougé, puis rien : regles-definitives.md, claude/grand-jeu-economie
const GAINS = [160, 40, 40, 20, 20], DEPART_PIECES = 200, P = new Vector3();
// pendant une vague : ce que les arbres ne doivent pas cacher
const DEGAGER = [[-4.3, 1.4, -6.4, 2.4], [0, 1, 0, 2], [-2.5, 1.2, 13, 2.5], [-2.5, 1.2, 21, 3], [3.5, 1.2, 12, 2.5], [4, 1.2, 20, 2.5], [-6.5, 4, 8, 2.5], [9, 6, 22, 3]].map(([x, y, z, r]) => ({ x, y, z, r }));
// la tour se répare d'abord, puis les remparts (regles de la progression)
// le râtelier de Thaïs, vu de près : sous le bord du toit de l'écurie, qui le cacherait vu de plus haut
const etal = (large) => ({ de: [RATELIER.x, large ? 3.0 : 3.6, RATELIER.z - (large ? 4.2 : 5.7)], vers: [RATELIER.x, large ? 0.2 : -0.27, RATELIER.z], f: 58, vif: 5 });
const rang = (n) => (DABORD.includes(n) ? DABORD.indexOf(n) : 9);
export class Partie {
  constructor(o) { Object.assign(this, o); this.pieces = DEPART_PIECES; // depuis : les semaines passées sans poser une étape ; jours : dans cette semaine ; actifs : depuis le début ; semaines : celles où l'on a bougé ; comptes : les jours qui donnent des étapes, posees : les étapes déjà posées
    Object.assign(this, { jours: 0, actifs: options.semaine * 3, semaines: options.semaine, comptes: 0, posees: 0, depuis: 0, nouveaux: [], regard: 0 }); this.ouvrages = new Ouvrages(this); this.i.partie = this; this.i.compter(this.pieces); this.etat = "libre"; this.treuil = new Treuil(this.m, this.l.sites.puits); this.l.boite = new Boite(this.metiers, this.ch); this.points = []; this.journal = new Journal(); this.paroles = new Paroles(this.journal); this.reserves = {}; for (const n in this.l.sites) this.preparer(n, true); this.vague = new Vague(this); this.patience = 9; for (const [n, s] of Object.entries(this.l.sites)) if (s.bati) this.apres(n, true);
  }
  commencer(mode) { const { v, i } = this; if (mode === "fixe") { v.poser(DEPART.x, DEPART.z, DEPART.zoom); return; } this.etat = "ouverture"; v.poser(LARGE.x, LARGE.z, LARGE.zoom); i.annoncer(T.ouverture[0], T.ouverture[1]); this.t = 0; }
  avance(dt) {
    if (this.etat === "ouverture") { this.t += dt; if (this.t > 1.5 && !this.descend) { this.descend = 1; this.v.aller(DEPART, 3.4, () => this.ouvert()); } }
    this.l.boite.avance(dt); this.chantier?.avance(dt); if (this.treuil.g.visible && !this.chantier) this.puiser(dt); if ((this.regard -= dt) < 0) { this.regard = 0.25; const q = this.vague.regard || this.v; this.soir.pres(q.x, q.z); }
    // ceux qui viennent d'arriver, dès que l'on ne lit rien d'autre
    if (this.nouveaux.length && this.libre && !this.nuit && !this.vague.enCours && this.i.annonce.hidden) { const L = this.nouveaux.splice(0, 3), f = L.includes("thais") && !this.l.sites.forge.niveau; this.i.annoncer(T.arrive(L.map((n) => NOMS[n])), f ? PIEGE.proposer : "", f ? 6000 : 4200); if (f) this.propose = 1; }
    // Thaïs est là : le jeu montre la forge à rebâtir, et sa fiche, une seule fois
    else if (this.propose && this.libre && !this.nuit && !this.vague.enCours && this.i.annonce.hidden) { this.propose = 0; if (!this.l.sites.forge.niveau && !this.l.sites.forge.etape) this.montrer("forge"); }
    // un chantier fini, on laisse regarder, puis la caméra recule et montre les ruines qui restent ; un doigt posé et elle ne bouge plus
    if (this.recul > 0 && (this.recul -= dt) <= 0 && !this.chantier && !this.i.ouverte && !this.i.qui) { this.v.aller(CHOIX, 2.8); if (!this.dit && Object.keys(this.l.sites).some((n) => !this.l.sites[n].bati && this.permis(n))) { this.dit = 1; this.i.annoncer(T.ensuite, "", 6500); } }
    // la première vague vient après quatre jours où l'on a bougé, puis une par semaine, quel que soit le nombre de bâtiments. Elle attend que l'on ne lise rien
    if (this.vague.etape === "loin" && this.libre && !this.nuit && (this.vague.annoncee || (this.jours > 0 && this.actifs >= JOURS_AVANT))) { this.vague.charger(); if (this.vague.pret && (this.patience -= dt) < 3 && !this.vague.enRoute && this.patience < 0) this.vague.commencer(); } this.vague.avance(dt); this.l.arbre.avance(dt); this.l.voiler(this.v, dt);
    if (this.finDans > 0 && !this.occupe && (this.finDans -= dt) <= 0) this.i.annoncer(...ABIME.fin, 7000);
    if (this.file?.length) this.equipes(); if (this.nuit) this.passer(dt); this.sons.avance(); this.cacher(dt);
  }
  // les arbres s'effacent devant les ruines, les chantiers et la personne que l'on regarde, s'ils sont à l'écran : ce qui est hors de vue n'a pas à être montré
  cacher(dt) { const L = this.points; L.length = 0; if (this.v.film) { for (const q of DEGAGER) L.push(q); const r = this.vague.regard; if (r) for (const [x, z] of [[0, 0], [3.2, 0], [-3.2, 0], [0, 3], [0, -3]]) L.push({ x: r.x + x, y: r.y, z: r.z + z, r: 2.2 }); } else if (this.v.zoom < 0.93) { for (const s of Object.values(this.l.sites)) L.push({ x: s.x, y: s.y + 1.2, z: s.z, r: 1.6 }); if (this.i.qui) L.push({ x: this.i.qui.x, y: this.i.qui.y + 0.9, z: this.i.qui.z, r: 0.9 }); else if (this.v.zoom < 0.8) for (const h of this.h.tous) if (!h.absent) L.push({ x: h.x, y: h.y + 0.9, z: h.z, k: 4, passant: this.v.zoom > 0.4 }); } const c = this.m.camera, vus = L.filter((q) => { P.set(q.x, q.y, q.z).project(c); return P.z < 1 && Math.abs(P.x) < 1.04 && Math.abs(P.y) < 1.04; }); this.l.effacer(c, this.vague.saute > 0 && this.vague.saute-- ? 0.5 : dt, vus, this.vague.enCours); this.l.arbre.nuit(this.soir.k); }
  ouvert() { this.etat = "libre"; this.i.jouer(); this.i.montrerDoigt("puits"); }
  debutAppui() { this.sons.ouvrir(); this.recul = 0; if (this.etat === "ouverture") { this.descend = 1; if (!this.v.finir()) { this.v.poser(DEPART.x, DEPART.z, DEPART.zoom); this.ouvert(); } return true; } return false; }
  get occupe() { return !!this.nuit || !!this.prepare || !!this.chantier || !!this.l.arbre.plonge || !!this.file || this.vague.occupe; }
  get libre() { return this.etat === "libre" && !this.prepare && !this.l.arbre.plonge && !this.chantier && !this.i.ouverte && !this.i.qui; }
  glisse() { if (!this.vague.enCours && this.i.ouverte !== "attaque") this.i.fermer(); }
  // ce qui est sous le doigt : quelqu'un d'abord, un bâtiment ensuite
  viser(x, y) {
    const c = this.m.camera, L = innerWidth, H = innerHeight, pt = (h, dy) => { P.set(h.x, h.y + dy, h.z).project(c); return P.z > 1 ? null : [(P.x * 0.5 + 0.5) * L, (0.5 - P.y * 0.5) * H]; };
    // des pieds à la tête, avec une marge de 30 points, et toute la largeur du corps vu de près
    let m = null, md = 0; for (const h of this.h.tous) { if (h.absent) continue; const a = pt(h, 0.15), b = pt(h, h.assis ? 1.15 : 1.55); if (!a || !b) continue; const u = b[0] - a[0], v = b[1] - a[1], l = u * u + v * v || 1, t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / l)), d = Math.max(30, Math.sqrt(l) * 0.28) - Math.hypot(a[0] + u * t - x, a[1] + v * t - y); if (d > md) { md = d; m = { gens: h }; } } if (m) return m; if (this.l.boite.touche(x, y, c)) return { boite: true }; if (this.l.arbre.touche(x, y, c)) return { arbre: 1 };
    // le bâtiment dont le milieu est le plus près du doigt, à sa taille : aucun n'en cache un autre
    let b0 = null, bd = 1; for (const [n, s] of Object.entries(this.l.sites)) { const o = s.la.geometry.boundingBox; let a = 1e9, b = 1e9, u = -1e9, w = -1e9; for (let k = 0; k < 8; k++) { P.set(k & 1 ? o.min.x : o.max.x, k & 2 ? o.min.y : o.max.y, k & 4 ? o.min.z : o.max.z).applyMatrix4(s.la.matrixWorld).project(c); if (P.z > 1) continue; const X = (P.x * 0.5 + 0.5) * L, Y = (0.5 - P.y * 0.5) * H; a = Math.min(a, X); u = Math.max(u, X); b = Math.min(b, Y); w = Math.max(w, Y); } const d = Math.max(Math.abs(x - (a + u) / 2) / ((u - a) / 2 + 6), Math.abs(y - (b + w) / 2) / ((w - b) / 2 + 6)); if (d < bd) { bd = d; b0 = n; } } return b0 && { site: b0 };
  }
  // devant la fiche d'attaque, on touche la forge ou Thaïs pour acheter ; ailleurs, la fiche se ferme et reviendra
  appui(x, y) { if (this.vague.enCours) return; const q = this.viser(x, y); if (this.l.arbre.plonge) return; if (this.i.ouverte === "pieges") return this.i.fermer(); if (this.i.ouverte === "attaque") return this.vend && (q?.site === "forge" || q?.gens?.nom === "thais") ? this.chezThais(true) : this.i.fermer(); if (q?.gens) return this.voir(q.gens); if (q?.boite && !this.vague.occupe) return this.courrier(); if (q?.arbre && !this.occupe) return this.souvenirs(); const s = q?.site && this.l.sites[q.site]; if (s && !this.occupe) return this.montrer(q.site); this.i.fermer(); }
  // la boîte aux lettres : « ouvrirBoite() » montre le courrier. Tant que personne ne le fournit, on s'approche et le drapeau remue
  courrier() { this.sons.ouvrir(); this.i.fermer(); this.sons.jouer("planche", { g: 0.7, vitesse: 1.5, x: BOITE.x, z: BOITE.z }); this.l.boite.remuer(); if (this.ouvrirBoite) return this.ouvrirBoite(); this.v.suivi = null; this.v.aller({ x: BOITE.x, z: BOITE.z + 0.3, zoom: Math.min(this.v.zoom, 0.10) }, 1.0); }
  // quelqu'un a un moment à montrer : on lui fait lever le bras de temps en temps (gens.mjs). Le toucher marche comme d'habitude
  signe(id = null) { this.h.signe = id; }
  // la tanière : « ouvrirTaniere() » montre ce que le renard a rapporté. Finie, elle s'ouvre au toucher ; avant, sa fiche a un bouton de plus
  trouvailles(n) { const s = this.l.sites[n]; return n === "renard" && !!this.ouvrirTaniere && s.niveau > 0 && !s.abime && !s.bord; }
  // l'arbre à souvenirs : on touche l'arbre entier. Quand on demande moins de mouvement, pas de plongée : l'écran s'ouvre tout de suite. Quand l'or couvre l'image, « ouvrirSouvenirs(revenir) » donne la main à l'écran des souvenirs, et le village ne se dessine plus derrière ; tant que personne ne le fournit, on ressort après une demi-seconde
  souvenirs() { const a = this.l.arbre; this.sons.ouvrir(); this.recul = 0; this.v.prendre(); this.i.fermer(); this.i.cacherDoigt(); this.i.regarder(true); a.fin = () => { this.i.regarder(false); if (!this.l.sites.puits.bati) this.i.montrerDoigt("puits"); }; const ecran = (revenir) => { this.m.pause = true; this.ouvrirSouvenirs(() => { this.m.pause = false; revenir(); }); }; if (calme()) { this.v.suivi = null; if (this.ouvrirSouvenirs) return ecran(a.fin); a.fin(); return this.v.aller({ x: a.x ?? this.v.x, z: a.z ?? this.v.z }, 0.6); } a.plonger(this.v, () => (this.ouvrirSouvenirs ? ecran(() => a.revenir()) : (a.attend = 0.5))); }
  voir(h) { if (this.parleur !== h) this.vie.taire(this.parleur); this.parleur = h; this.vie.ecouter(h, this.m.camera.position, () => { const t = this.paroles.dire(h.nom); this.i.dire(t); return duree(t); }); this.v.aller({ x: h.x, z: h.z, zoom: Math.min(this.v.zoom, 0.06) }, 1.0); this.v.suivi = h; this.i.habitant(h); }
  devant(n) { const s = this.l.sites[n], f = FICHES[n], casse = s.abime || s.bord, d = (casse && f.breche?.[s.niveau]) || (s.niveau < 2 && casse && f.devantAbime) || f.devants?.[s.niveau] || f.devant; return { x: d.x ?? s.x + (d.dx || 0), z: d.z ?? s.z + (d.dz || 0), zoom: d.zoom }; }
  // ------------------------------------------------------------------ bâtir : ce que disent les règles (regles.mjs)
  get niveaux() { return Object.fromEntries(Object.entries(this.l.sites).map(([n, s]) => [n, s.niveau])); }
  ferme(n) { return ferme(n, this.niveaux, (q) => !!this.h.par[q] || this.venus?.has(q)); }
  permis(n) { return !this.ferme(n); }
  // les étapes gagnées les jours où l'on a bougé, et pas encore posées : elles ne se perdent jamais
  get enMain() { return Math.max(0, this.comptes * PAR_JOUR - this.posees); }
  // le prochain travail d'un bâtiment : son niveau, l'étape k sur etapes, son prix, et ce qui l'empêche aujourd'hui
  travail(n) {
    const s = this.l.sites[n], niveau = s.niveau + 1; if (niveau > FICHES[n].max) return null; const k = s.etape + 1, q = s.etape ? null : this.ferme(n), empeche = q?.habitant ? T.attend(n) : q?.batiment ? T.apres(n, q.batiment) : q?.reste ? T.encore(q.reste) : this.enMain < compte(n, niveau) ? T.bouger : null;
    return { niveau, k, etapes: etapesDe(n, niveau), phase: phase(n, niveau, k), prix: prixEtape(n, niveau, k), empeche };
  }
  // ce qui attend devant : rien tant que le chantier n'a pas commencé (construire pose tout) ; ensuite, d'une étape à l'autre, posé quand personne ne regarde
  preparer(n, vite) { const s = this.l.sites[n], f = FICHES[n]; if (this.reserves[n] || s.niveau >= f.max || !s.etape || !this.permis(n)) return; if (vite) return this.poser(n); const d = this.devant(n); this.metiers.perdus.push({ x: d.x, z: d.z, r: 5, f: () => this.preparer(n, true) }); }
  // autant de choses à porter que de bras : à deux, un chantier ne doit pas durer deux fois plus
  poser(n) { const f = FICHES[n], s = this.l.sites[n], p = planDe(f, "reserve", s.niveau + 1), eq = this.h.tous.filter((q) => q.nom !== "nine").length, peu = eq < 4, plan = s.niveau ? { ...p, pierres: null, etabli: { ...p.etabli, n: 2 }, chevre: p.chevre && !peu ? { ...p.chevre, n: 1 } : null } : { ...p, etabli: { ...p.etabli, n: eq < 3 ? 2 : p.etabli.n }, pierres: p.pierres && { ...p.pierres, n: Math.min(p.pierres.n, eq < 3 ? 2 : 4) }, chevre: p.chevre && { ...p.chevre, n: Math.min(p.chevre.n, 2) } }; return (this.reserves[n] = new Reserve(this.m, this.l.im, this.ch, n, s, 17 + Object.keys(FICHES).indexOf(n) * 6, plan)); }
  montrer(n) { if (this.occupe) return; this.sons.ouvrir(); const s = this.l.sites[n]; if (this.trouvailles(n) && !this.travail(n)) return this.ouvrirTaniere(); if (n === "forge" && this.vend && !this.travail(n) && !s.abime && !s.bord) return this.chezThais(); this.v.suivi = null; this.v.aller(this.devant(n), 1.0); if (s.abime || s.bord) return this.i.ouvrirAbime(n, s.bord); this.i.ouvrir(n); const w = this.travail(n); if (w && !w.empeche) this.l.forme(n, w.niveau).catch(() => 0); if (this.i.doigt.but && n === "puits") this.i.montrerDoigt("construire"); }
  get plein() { return this.jours >= GAINS.length; }
  seance() { this.sons.ouvrir(); this.recul = 0; this.journal.suivante(); if (this.plein) { this.i.annoncer(...T.plein, 5200); return; } this.actifs++; if (this.vague.annoncee) this.patience = Math.min(this.patience, 6); if (!this.jours) this.semaines++; this.comptes++; const n = GAINS[this.jours++]; this.accueillir(); this.pieces += n; this.i.gagner(n, this.pieces); this.semaineFinie(); this.sons.jouer("piece", { g: 1 }); }
  // pour l'essai seulement : dans TITAN, la semaine suivante arrive toute seule, le lundi
  semaine() { if (this.nuit || this.vague.enCours) return; const L = this.seuls.map((n) => [n, this.l.sites[n]]); if (!L.length) return this.lundi(L); this.i.fermer(); this.nuit = { t: 0, f: () => { this.v.poser(...(L.length > 1 ? this.cadre(L.map((q) => q[0])) : this.vague.toits.vue(L[0][0]))); this.lundi(L); } }; }
  // pour l'essai seulement : une vague tout de suite, dans un village prêté. Tout se télécharge pendant que l'on voit encore le village ; l'écran ne s'assombrit que le temps de l'échange, puis les ombres viennent
  async essayer(k) {
    if (this.occupe || this.nuit) return; this.i.fermer(); this.i.cacherDoigt(); this.i.regarder(true); this.recul = 0; this.sons.ouvrir(); this.prepare = 1; const { l, h, vie } = this, B = ESSAIS[k].batiments, niveau = (n) => (n === "puits" ? 1 : B[n] || 0), semaines = Math.max(this.semaines, { 3: 4, 12: 15, 38: 44 }[k]);
    // au-delà d'un instant, on dit que ça charge
    const dit = setTimeout(() => this.i.annoncer(T.charge, "", 6e4), 350); try { h.lus ||= {}; await Promise.all([this.vague.charger(), this.vague.toits.charger(Object.keys(l.sites), niveau), ...Object.keys(l.sites).map((n) => l.forme(n, niveau(n))), ...presents(this.actifs, semaines).filter((n) => !h.lus[n]).map((n) => h.lire(n))]); for (const n in l.sites) if (niveau(n) && FICHES[n].gestes && !this.ouvrages.la[n]) { this.ouvrages.fabriquer(n); await new Promise((f) => setTimeout(f, 20)); } } catch { this.i.regarder(false); return; } finally { clearTimeout(dit); this.i.annonce.hidden = true; this.prepare = 0; } if (this.m.fini) return;
    this.nuit = { t: 0, tient: true }; await new Promise((f) => setTimeout(f, 550)); for (const [n, s] of Object.entries(l.sites)) { if (s.abime || s.bord) { s.laisse = false; this.vague.toits.guerir(n, 0); } const q = niveau(n); this.reserves[n]?.ranger(); delete this.reserves[n]; if (s.niveau !== q || s.etape) { await l.etat(n, q, true); this.ch.batir(FICHES[n].fichier, q); } if (q) this.apres(n, true); }
    // le village qui va avec : on y est depuis assez longtemps pour que tout ce monde soit là
    this.semaines = semaines; const av = new Set(h.tous); await this.accueillir(true); for (const p of h.tous) if (!av.has(p)) vie.installer(p);
    await this.m.preparerOmbre(); l.tous(); await this.vague.preter(k); this.pieces = Math.max(this.pieces, 500); this.i.compter(this.pieces); this.v.poser(CHOIX.x, CHOIX.z, CHOIX.zoom); this.nuit.t = 0.8; this.nuit.tient = false; this.nuit.g = () => this.vague.commencer();
  }
  // « Passer » : le résultat, tout de suite. Pendant l'attaque, et pendant qu'on répare
  passerVague() { if (this.vague.enCours) return this.vague.sauter(); const L = this.file || []; if (this.file) this.file = []; this.vague.toits.finir(L); }
  // l'attaque est finie : tout ce qui est cassé tient dans le haut de l'image, la fiche du bilan est en bas
  cadre(L) { if (!L.length) return [CHOIX.x, CHOIX.z, CHOIX.zoom]; if (L.length < 2) return Object.values(this.devant(L[0])).slice(0, 3); const X = L.map((n) => this.l.sites[n].x), Z = L.map((n) => this.l.sites[n].z), x = (Math.min(...X) + Math.max(...X)) / 2, z = (Math.min(...Z) + Math.max(...Z)) / 2, e = Math.max(Math.max(...X) - Math.min(...X), (Math.max(...Z) - Math.min(...Z)) * 0.5); return [x * 0.8, z - 7, Math.min(0.92, 0.6 + e * 0.014) * (innerWidth > innerHeight * 1.1 ? 0.8 : 1)]; }
  devantTout(L) { this.v.poser(...this.cadre(L)); }
  // ce qui est abîmé, dans l'ordre où l'on répare : la tour, les remparts, puis du moins cher au plus cher
  get abimes() { const S = this.l.sites, prix = (n) => this.vague.prix(n); return Object.keys(S).filter((n) => S[n].abime).sort((a, b) => rang(a) - rang(b) || prix(a) - prix(b)); }
  // ce que « Tout réparer » garde pour le prochain chantier, quand le dernier date d'une semaine et que tout payer l'empêcherait : le chantier en cours, sinon le moins cher (aGarder, regles de la progression). 0 : rien
  get garde() { if (!this.posees || !this.depuis || this.vague.essai) return 0; const S = this.l.sites, prix = (n) => this.vague.prix(n); return aGarder(this.pieces, this.abimes.reduce((a, n) => a + prix(n), 0), Object.keys(S).filter((n) => n !== "puits" && (S[n].etape || !this.ferme(n))).map((n) => [S[n], this.travail(n), n]).filter(([, w]) => w).map(([q, w, n]) => ({ prix: w.prix + (q.abime || q.bord ? prix(n) : 0), commence: !!q.etape }))); }
  // ce que les pièces permettent de réparer tout de suite, et ce que cela coûte
  get payables() { let prix = 0; const libres = this.pieces - this.garde, L = this.abimes.filter((n) => { const p = this.vague.prix(n); if (prix + p > libres) return false; prix += p; return true; }); return { L, prix }; }
  // ce que les habitants réparent seuls, une semaine où l'on a bougé : une chose pour trois abîmées ; la tour, les remparts, puis la plus chère
  get seuls() { const L = this.abimes, prix = (n) => this.vague.prix(n); return this.jours ? L.sort((a, b) => rang(a) - rang(b) || prix(b) - prix(a)).slice(0, Math.ceil(L.length / EQUIPE)) : []; }
  // ce que les habitants ont réparé pendant la semaine se découvre quand l'écran revient
  passer(dt) { const q = this.nuit; q.t = q.tient ? Math.min(0.75, q.t + dt) : q.t + dt; if (q.f && q.t > 0.6) { q.f(); q.f = null; } this.i.assombrir(Math.max(0, Math.min(1, q.t < 0.8 ? q.t / 0.5 : 1 - (q.t - 0.8) / 0.7))); if (q.t > 1.5) { this.nuit = null; q.g?.(); } }
  lundi(L) { this.jours = 0; this.depuis++; for (const [n, s] of L) { s.laisse = false; this.vague.toits.guerir(n, s.neuf ? 1 : 0); } this.vague.suivante(); this.patience = 14; this.semaineFinie(); L.length > 1 ? this.i.annoncer(...ABIME.seuls(L.length, this.abimes.length), 5200) : L.length ? (L[0][1].bord ? this.i.annoncer(ABIME.bord[L[0][0]][0] + ".", ABIME.bord[L[0][0]][1], 5200) : this.i.annoncer(ABIME.fini[L[0][0]], "", 5200)) : this.i.annoncer(T.lundi, "", 4200); if (L.length) this.toutRepare(); }
  semaineFinie() { this.i.finSemaine(this.plein || (this.vague.etape === "reste" && !Object.values(this.l.sites).some((s) => s.abime)) || (this.jours > 0 && Object.values(this.l.sites).some((s) => s.laisse))); }
  apresVague(touches) { const { entrent, tout } = this.vague.prevu; this.i.regarder(false); this.i.annonce.hidden = true; this.semaineFinie(); this.recul = 0; if (touches.length) return this.i.ouvrirBilan(...VAGUE.bilan(touches, tout)); this.i.annoncer(...(entrent ? VAGUE.peur : VAGUE.rien(GAGNEE)), 6000); if (!entrent) this.i.compter((this.pieces += GAGNEE)); this.recul = 5; }
  // on paie, et la fiche se ferme
  payer(prix, dit) { this.vague.vider(); this.pieces -= prix; this.i.compter(this.pieces); this.sons.jouer("piece", { g: 0.9 }); this.recul = 0; this.i.fermer(); this.i.regarder(true); this.i.passage(true); this.i.annoncer(dit, "", 5200); }
  // après un chantier de réparation : ce qui reste abîmé, ou plus rien
  repare(dit) { this.i.regarder(false); this.i.passage(false); this.semaineFinie(); this.toutRepare(); const L = this.abimes.filter((n) => !this.l.sites[n].laisse); if (L.length) { this.devantTout(L); this.i.ouvrirBilan(...VAGUE.suite(L)); } else this.i.annoncer(dit, "", 4600); }
  reparer(n) { const s = this.l.sites[n], prix = this.vague.prix(n); if (this.occupe || this.pieces < prix) return; s.laisse = false; this.payer(prix, ABIME.travaux[n]); this.vague.toits.reparer(n, () => this.repare(ABIME.fini[n])); }
  // plusieurs à la fois : autant d'équipes que de bras, et l'on voit tout le village réparer
  reparerTout() { const { L, prix } = this.payables; if (this.occupe || !L.length) return; if (L.length < 2) return this.reparer(L[0]); for (const n of L) this.l.sites[n].laisse = false; const [x, z, zoom] = this.cadre(L); this.payer(prix, ABIME.tous(L.length)); this.file = L; this.v.cadrer({ x, z, zoom }, 1.6); }
  equipes() { const { h, vie } = this, T_ = this.vague.toits, bras = () => h.tous.filter((p) => !p.absent && p.nom !== "nine" && !vie.appels.has(p.nom) && !vie.mainsPleines(p)).length; while (this.file.length && (bras() > 1 || (!T_.enCours && bras()))) T_.reparer(this.file.shift(), () => { if (!this.file.length && !T_.enCours) { this.file = null; this.repare(ABIME.tousFinis); } }, true); }
  // laisser faire les habitants pour tout ce qui est cassé
  laisserTout() { const L = this.abimes; for (const n of L) this.l.sites[n].laisse = true; this.laisser(L[0]); }
  laisser(n) { this.l.sites[n].laisse = true; this.i.fermer(); this.i.annoncer(...ABIME.laisse, 5200); this.semaineFinie(); }
  toutRepare() { if (!this.dernier && !Object.values(this.l.sites).some((s) => s.abime)) { this.dernier = 1; this.finDans = 6; this.recul = 5; } }
  async construire(n) {
    const w = this.travail(n), f = FICHES[n]; if (this.occupe || !w || w.empeche || this.pieces < w.prix) return; if (n !== "puits") this.vague.charger(); this.i.fermer(); this.i.cacherDoigt(); this.i.regarder(true); this.prepare = 1; try { await this.l.forme(n, w.niveau); } catch { this.i.regarder(false); return; } finally { this.prepare = 0; } if (this.m.fini) return;
    this.pieces -= w.prix; this.posees += compte(n, w.niveau); this.depuis = 0; this.i.compter(this.pieces); if (w.prix) this.sons.jouer("piece", { g: 0.9 }); this.i.annoncer(w.etapes > 1 ? T.etape(w.phase, w.k, w.etapes) : f.travaux, "", 5200); if (!this.reserves[n]) for (const [a, b, c, e] of this.poser(n).clos) { const x = (a + c) / 2, z = (b + e) / 2; this.pou.souffler(x, this.l.haut(x, z) + 0.15, z, { n: 4, r: 0.6, t: 1.1, v: 0.7, ton: [0.44, 0.38, 0.30] }); }
    if (w.k === w.etapes) this.ouvrages.annoncer(n); this.chantier = new Chantier(this, n, { cible: w.niveau, k: w.k, etapes: w.etapes }, () => { const fini = w.k === w.etapes; this.chantier = null; delete this.reserves[n]; this.i.regarder(false); if (fini) { this.i.annoncer(f.fini[w.niveau - 1], "", 5200); this.apres(n); for (const q in FICHES) this.preparer(q); } else this.preparer(n); this.recul = n === "puits" ? 10 : fini ? 6.5 : 0; });
  }
  // un bâtiment est debout, ou plus grand : sa fumée, son feu du soir, ses gestes ; puis ce qui n'appartient qu'à lui
  apres(n, vite) {
    const f = FICHES[n], s = this.l.sites[n], q = f.fumees?.[s.niveau]; this.ouvrages.ouvrir(n, s.niveau); this.soir.maisons[n] = (f.lampes?.[s.niveau] || f.lampes?.[1] || []).map((o) => (Array.isArray(o) ? o : [o.x, this.ch.sol(o.x, o.z) + o.h, o.z, o.f]));
    if (q) { const L = (Array.isArray(q) ? q : [q]).map((o) => ({ x: o.x ?? s.x + o.dx, y: o.h !== undefined ? this.ch.sol(o.x, o.z) + o.h : o.x === undefined ? s.y + o.y : o.y, z: o.z ?? s.z + o.dz, force: o.force })); (this.fumees ||= {})[n] = L; vite ? this.f.fumer(n, L) : this.metiers.pousse.push({ t: 0, d: 2.5, f: (e) => this.f.fumer(n, L, e) }); }
    this.f.brasier(n, f.flamme?.[s.niveau]); if (n !== "puits" || this.metiers.puits) return; this.treuil.montrer(true); this.vie.puits(s.x + PLACE.dx, s.z + PLACE.dz, this.treuil); if (!vite) { this.vie.donner("joren", this.vie.tirerEau()); this.v.aller({ x: 7.0, z: 6.0, zoom: 0.26 }, 2.2); }
  }
  // un bâtiment ravagé : son feu est éteint, et ce qui était posé dessus n'y est plus. Sans murs : il est réparé, tout revient
  ravager(n, murs, vite) { const L = this.fumees?.[n]; this.ouvrages.casser(n, murs); if (L) this.metiers.pousse.push({ t: 0, d: vite ? 0.01 : 2.5, f: (e) => this.f.fumer(n, L, murs ? 1 - e : e) }); }
  // ------------------------------------------------------------------ les pièges de Thaïs : rien à vendre tant que la forge est en ruine
  get vend() { return this.vague.enVente.length > 0; }
  // le râtelier, contre la forge. depuis : on vient de la fiche d'attaque, et l'on y retournera
  chezThais(depuis) { if (this.vague.enCours) return; const { v } = this; this.recul = 0; this.sons.ouvrir(); this.vie.taire(this.parleur); v.suivi = null; v.filmer(etal(innerWidth > innerHeight), 0.9); this.i.ouvrirPieges(depuis); }
  revenir() { this.v.filmer(null, 0.9); this.vague.annoncer(); this.i.ouvrirAttaque(); }
  // ce que l'on vient d'acheter, posé sur le chemin du lac
  montrerPieges() { const L = this.vague.achats.map((_, q) => this.vague.lieu(q)[1]); this.v.suivi = null; this.v.aller({ x: -1.6, z: (Math.min(...L) + Math.max(...L)) / 2 - 4.7, zoom: 0.26 }, 1.2); }
  // combien de séances pour gagner n pièces, à partir d'aujourd'hui
  seancesPour(n) { let k = 0; for (; n > 0 && k < 60; k++) n -= GAINS[(this.jours + k) % GAINS.length]; return k; }
  // Qui arrive, et quand : l'ordre des règles. On vient par la route du sud. Les formes de quelqu'un se chargent à ce moment-là, pas à l'ouverture du jeu
  async accueillir(vite) {
    this.venus ||= new Set(this.h.tous.map((h) => h.nom)); const L = presents(this.actifs, this.semaines).filter((n) => !this.venus.has(n)); for (const n of L) this.venus.add(n); if (!L.length) return; try { await Promise.all(L.map((n) => this.h.lus?.[n] || this.h.lire(n))); } catch { for (const n of L) this.venus.delete(n); return; } if (this.m.fini) return;
    L.forEach((n, i) => this.vie.arriver(this.h.villageois(n), 1.4 - (i % 3) * 0.9, -25 - i * 1.3)); if (!vite) this.nouveaux.push(...L); for (const n in FICHES) this.preparer(n);
  }
  puiser(dt) { const t = this.treuil, p = this.h.tous.find((q) => q.e?.eau); if (p?.gel && p.gel.s !== "attend") return t.poser(); if (p) { p.racine.updateWorldMatrix(true, true); if (p.t < 0.05) { t.t = 0; t.av = undefined; } if (p.vu) t.suivre(p); else t.a += dt * 4; t.t = Math.min(1, p.t / (p.e.d - 0.8)); this.sons.jouer("manivelle", { g: 0.6, x: p.x, z: p.z, ecart: 1.5 }); if (t.t >= 1 && !t.fait) { t.fait = 1; this.sons.jouer("seau", { g: 0.9, x: p.x, z: p.z }); } } else { t.fait = 0; t.av = undefined; } t.poser(); }
}
