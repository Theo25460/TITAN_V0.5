// Le déroulement : l'ouverture, ce que l'on touche, les pièces, les chantiers.
import { Vector3 } from "../../chapitre-1/lib/three.mjs"; import { T, BATIMENTS, ABIME, VAGUE } from "./textes.mjs"; import { Chantier } from "./chantier.mjs"; import { Reserve, RESERVES } from "./reserve.mjs"; import { Treuil, PLACE } from "./treuil.mjs"; import { Vague } from "./vague.mjs"; import { JOURS_AVANT, GAGNEE } from "./vagues.mjs"; import { DEPART, LARGE, CHOIX } from "./camera.mjs"; import { Paroles, duree } from "./parole.mjs"; import { Journal } from "./seances-essai.mjs";
// Les gains d'une semaine, dans l'ordre des jours où l'on a bougé, puis rien : regles-definitives.md, claude/grand-jeu-economie
const GAINS = [160, 40, 40, 20, 20], DEPART_PIECES = 200, P = new Vector3();
// pendant une vague : ce que les arbres ne doivent pas cacher
const DEGAGER = [[-4.3, 1.4, -6.4, 2.4], [0, 1, 0, 2], [-2.5, 1.2, 13, 2.5], [-2.5, 1.2, 21, 3], [3.5, 1.2, 12, 2.5], [4, 1.2, 20, 2.5], [-6.5, 4, 8, 2.5], [9, 6, 22, 3]].map(([x, y, z, r]) => ({ x, y, z, r }));
export class Partie {
  constructor(o) { Object.assign(this, o); this.pieces = DEPART_PIECES; this.jours = 0; this.actifs = 0; this.i.partie = this; this.i.compter(this.pieces); this.etat = "libre"; this.treuil = new Treuil(this.m, this.l.sites.puits); this.points = []; this.journal = new Journal(); this.paroles = new Paroles(this.journal); this.reserves = {}; Object.keys(RESERVES).forEach((n, i) => { const s = this.l.sites[n]; if (!s.bati) this.reserves[n] = new Reserve(this.m, this.l.im, this.ch, n, s, 17 + i * 6); }); this.vague = new Vague(this); this.patience = 9; for (const [n, s] of Object.entries(this.l.sites)) if (s.bati) this.apres(n, true); }
  commencer(mode) { const { v, i } = this; if (mode === "fixe") { v.poser(DEPART.x, DEPART.z, DEPART.zoom); return; } this.etat = "ouverture"; v.poser(LARGE.x, LARGE.z, LARGE.zoom); i.annoncer(T.ouverture[0], T.ouverture[1]); this.t = 0; }
  avance(dt) {
    if (this.etat === "ouverture") { this.t += dt; if (this.t > 1.5 && !this.descend) { this.descend = 1; this.v.aller(DEPART, 3.4, () => this.ouvert()); } }
    this.chantier?.avance(dt); if (this.treuil.g.visible && !this.chantier) this.puiser(dt); if (this.cheminee !== undefined && this.cheminee < 1) { this.cheminee = Math.min(1, this.cheminee + dt * 0.4); const s = this.l.sites.auberge; this.f.cheminee(1, s.x - 2.35, s.y + 6.5, s.z + 0.2, 0.8 * this.cheminee); }
    // un chantier fini, on laisse regarder, puis la caméra recule et montre les ruines qui restent ; un doigt posé et elle ne bouge plus
    if (this.recul > 0 && (this.recul -= dt) <= 0 && !this.chantier && !this.i.ouverte && !this.i.qui) { this.v.aller(CHOIX, 2.8); if (!this.dit && Object.values(this.l.sites).some((s) => !s.bati)) { this.dit = 1; this.i.annoncer(T.ensuite, "", 6500); } }
    // la première vague vient après quatre jours où l'on a bougé, puis une par semaine, quel que soit le nombre de bâtiments. Elle attend que l'on ne lise rien
    if (this.vague.etape === "loin" && this.libre && !this.nuit && this.jours > 0 && this.actifs >= JOURS_AVANT) { this.vague.charger(); if (this.vague.pret && (this.patience -= dt) < 0) this.vague.commencer(); } this.vague.avance(dt);
    if (this.finDans > 0 && !this.occupe && (this.finDans -= dt) <= 0) this.i.annoncer(...ABIME.fin, 7000);
    if (this.nuit) this.passer(dt); this.sons.avance(); this.cacher(dt);
  }
  // les arbres s'effacent devant les ruines, les chantiers et la personne que l'on regarde
  cacher(dt) { const L = this.points; L.length = 0; if (this.v.film) { for (const q of DEGAGER) L.push(q); } else if (this.v.zoom < 0.93) { for (const s of Object.values(this.l.sites)) L.push({ x: s.x, y: s.y + 1.2, z: s.z, r: 1.6 }); if (this.i.qui) L.push({ x: this.i.qui.x, y: this.i.qui.y + 0.9, z: this.i.qui.z, r: 0.9 }); else if (this.v.zoom < 0.8) for (const h of this.h.tous) if (!h.absent) L.push({ x: h.x, y: h.y + 0.9, z: h.z, k: 4 }); } this.l.effacer(this.m.camera, dt, L); }
  ouvert() { this.etat = "libre"; this.i.jouer(); this.i.montrerDoigt("puits"); }
  debutAppui() { this.sons.ouvrir(); this.recul = 0; if (this.etat === "ouverture") { this.descend = 1; if (!this.v.finir()) { this.v.poser(DEPART.x, DEPART.z, DEPART.zoom); this.ouvert(); } return true; } return false; }
  get occupe() { return !!this.nuit || !!this.chantier || this.vague.occupe; }
  get libre() { return this.etat === "libre" && !this.chantier && !this.i.ouverte && !this.i.qui; }
  glisse() { if (!this.vague.enCours) this.i.fermer(); }
  // ce qui est sous le doigt : quelqu'un d'abord, un bâtiment ensuite
  viser(x, y) {
    const c = this.m.camera, L = innerWidth, H = innerHeight, pt = (h, dy) => { P.set(h.x, h.y + dy, h.z).project(c); return P.z > 1 ? null : [(P.x * 0.5 + 0.5) * L, (0.5 - P.y * 0.5) * H]; };
    // des pieds à la tête, avec une marge de 30 points, et toute la largeur du corps vu de près
    let m = null, md = 0; for (const h of this.h.tous) { if (h.absent) continue; const a = pt(h, 0.15), b = pt(h, h.assis ? 1.15 : 1.55); if (!a || !b) continue; const u = b[0] - a[0], v = b[1] - a[1], l = u * u + v * v || 1, t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / l)), d = Math.max(30, Math.sqrt(l) * 0.28) - Math.hypot(a[0] + u * t - x, a[1] + v * t - y); if (d > md) { md = d; m = { gens: h }; } } if (m) return m;
    for (const [n, s] of Object.entries(this.l.sites)) { const o = s.e[s.bati ? 1 : 0].geometry.boundingBox; let a = 1e9, b = 1e9, u = -1e9, w = -1e9; for (let k = 0; k < 8; k++) { P.set(k & 1 ? o.min.x : o.max.x, k & 2 ? o.min.y : o.max.y, k & 4 ? o.min.z : o.max.z).applyMatrix4(s.e[s.bati ? 1 : 0].matrixWorld).project(c); if (P.z > 1) continue; const X = (P.x * 0.5 + 0.5) * L, Y = (0.5 - P.y * 0.5) * H; a = Math.min(a, X); u = Math.max(u, X); b = Math.min(b, Y); w = Math.max(w, Y); } if (x > a - 6 && x < u + 6 && y > b - 6 && y < w + 6) return { site: n }; } return null;
  }
  appui(x, y) { if (this.vague.enCours) return; const q = this.viser(x, y); if (q?.gens) return this.voir(q.gens); const s = q?.site && this.l.sites[q.site]; if (s && (!s.bati || s.abime || s.bord) && !this.occupe) return this.montrer(q.site); this.i.fermer(); }
  voir(h) { if (this.parleur !== h) this.vie.taire(this.parleur); this.parleur = h; this.vie.ecouter(h, this.m.camera.position, () => { const t = this.paroles.dire(h.nom); this.i.dire(t); return duree(t); }); this.v.aller({ x: h.x, z: h.z, zoom: Math.min(this.v.zoom, 0.06) }, 1.0); this.v.suivi = h; this.i.habitant(h); }
  devant(n) { const s = this.l.sites[n]; if (n === "tour" && (s.abime || s.bord)) return { x: s.x - 0.6, z: s.z - 1.2, zoom: 0.66 }; return { x: s.x, z: s.z - { puits: 2.0, auberge: 5.0, tour: 3.6 }[n], zoom: { puits: 0.22, auberge: 0.62, tour: 0.55 }[n] }; }
  montrer(n) { if (this.occupe) return; this.sons.ouvrir(); const s = this.l.sites[n]; this.v.suivi = null; this.v.aller(this.devant(n), 1.0); if (s.abime || s.bord) return this.i.ouvrirAbime(n, s.bord); this.i.ouvrir(n); if (this.i.doigt.but && n === "puits") this.i.montrerDoigt("construire"); }
  get plein() { return this.jours >= GAINS.length; }
  seance() { this.sons.ouvrir(); this.recul = 0; this.journal.suivante(); if (this.plein) { this.i.annoncer(...T.plein, 5200); return; } if (++this.actifs === 2) this.piegesPrets(); const n = GAINS[this.jours++]; this.pieces += n; this.i.gagner(n, this.pieces); this.semaineFinie(); this.sons.jouer("piece", { g: 1 }); }
  // pour l'essai seulement : dans TITAN, la semaine suivante arrive toute seule, le lundi
  semaine() { if (this.nuit || this.vague.enCours) return; const L = Object.entries(this.l.sites).filter(([, s]) => s.laisse && this.jours > 0); if (!L.length) return this.lundi(L); this.i.fermer(); this.nuit = { t: 0, f: () => { this.v.poser(...this.vague.toits.vue(L[0][0])); this.lundi(L); } }; }
  // pour l'essai seulement : une vague tout de suite, dans un village prêté. L'écran s'assombrit, les bâtiments sont debout, tout le monde est là, puis les ombres viennent
  async essayer(k) {
    if (this.occupe || this.nuit) return; this.i.fermer(); this.i.cacherDoigt(); this.i.regarder(true); this.recul = 0; this.sons.ouvrir(); this.nuit = { t: 0, tient: true }; const { l, h, vie, ch } = this;
    await new Promise((f) => setTimeout(f, 650)); for (const [n, s] of Object.entries(l.sites)) { if (s.abime || s.bord) { s.laisse = false; this.vague.toits.guerir(n, 0); } if (!s.bati) { l.etat(n, true); this.reserves[n]?.ranger(); this.apres(n, true); } }
    const V = ["odile", "ruben", "nine"], fin = performance.now() + 9000; while (V.some((n) => !h.par[n]) && performance.now() < fin) await new Promise((f) => setTimeout(f, 60)); V.forEach((n, i) => { const p = h.par[n]; if (!p || p.z > -12) return; const c = ch.case([3.4, 2.2, 2.9][i], [10.2, 15.0, 14.2][i]); p.x = ch.X(c[0]); p.z = ch.Z(c[1]); p.y = ch.sol(p.x, p.z); vie.donner(p, [{ faire: "debout", d: 1 + i, dit: "pause" }]); });
    await this.vague.preter(k); this.pieces = Math.max(this.pieces, 500); this.i.compter(this.pieces); this.v.poser(CHOIX.x, CHOIX.z, CHOIX.zoom); this.nuit.t = 0.8; this.nuit.tient = false; this.nuit.g = () => this.vague.commencer();
  }
  // « Passer » : la vague se finit pendant que l'écran est sombre
  passerVague() { if (this.nuit || !this.vague.enCours) return; this.i.vague(false); this.nuit = { t: 0, f: () => this.vague.sauter() }; }
  // ce que les habitants ont réparé pendant la semaine se découvre quand l'écran revient
  passer(dt) { const q = this.nuit; q.t = q.tient ? Math.min(0.75, q.t + dt) : q.t + dt; if (q.f && q.t > 0.6) { q.f(); q.f = null; } this.i.assombrir(Math.max(0, Math.min(1, q.t < 0.8 ? q.t / 0.5 : 1 - (q.t - 0.8) / 0.7))); if (q.t > 1.5) { this.nuit = null; q.g?.(); } }
  lundi(L) { this.jours = 0; for (const [n, s] of L) { s.laisse = false; this.vague.toits.guerir(n, s.neuf ? 1 : 0); } this.vague.suivante(); this.patience = 14; this.semaineFinie(); L.length ? (L[0][1].bord ? this.i.annoncer(ABIME.bord[L[0][0]][0] + ".", ABIME.bord[L[0][0]][1], 5200) : this.i.annoncer(ABIME.fini[L[0][0]], "", 5200)) : this.i.annoncer(T.lundi, "", 4200); if (L.length) this.toutRepare(); }
  semaineFinie() { this.i.finSemaine(this.plein || (this.vague.etape === "reste" && !Object.values(this.l.sites).some((s) => s.abime)) || (this.jours > 0 && Object.values(this.l.sites).some((s) => s.laisse))); }
  apresVague(touches) { this.i.regarder(false); this.i.annonce.hidden = true; this.semaineFinie(); if (this.nuit) { if (touches.length) { const { x, z, zoom } = this.devant(touches[0]); this.v.poser(x, z, zoom); } this.nuit.g = () => this.apresVague(touches); return; } if (touches.length) return this.montrer(touches[0]); this.i.annoncer(...(this.vague.prevu.vus ? VAGUE.lanternes : VAGUE.rien(GAGNEE)), 6000); if (!this.vague.prevu.vus) this.i.compter((this.pieces += GAGNEE)); this.recul = 5; }
  reparer(n) { const s = this.l.sites[n], prix = this.vague.prix(n); if (this.occupe || this.pieces < prix) return; this.pieces -= prix; this.i.compter(this.pieces); this.sons.jouer("piece", { g: 0.9 }); s.laisse = false; this.recul = 0; this.i.fermer(); this.i.regarder(true); this.i.annoncer(ABIME.travaux[n], "", 5200); this.vague.toits.reparer(n, () => { this.i.regarder(false); this.i.annoncer(ABIME.fini[n], "", 4600); this.semaineFinie(); this.toutRepare(); }); }
  laisser(n) { this.l.sites[n].laisse = true; this.i.fermer(); this.i.annoncer(...ABIME.laisse, 5200); this.semaineFinie(); }
  toutRepare() { if (!this.dernier && !Object.values(this.l.sites).some((s) => s.abime)) { this.dernier = 1; this.finDans = 6; this.recul = 5; } }
  construire(n) {
    const b = BATIMENTS[n]; if (this.occupe || this.pieces < b.prix) return; if (n !== "puits") this.vague.charger(); this.pieces -= b.prix; this.i.compter(this.pieces); if (b.prix) this.sons.jouer("piece", { g: 0.9 }); this.i.fermer(); this.i.cacherDoigt(); this.i.regarder(true); this.i.annoncer(b.travaux, "", 5200);
    this.chantier = new Chantier(this, n, () => { this.chantier = null; this.i.regarder(false); this.i.annoncer(b.fini, "", 5200); this.apres(n); this.recul = n === "puits" ? 10 : 6.5; });
  }
  apres(n, vite) {
    if (n === "auberge") { this.cheminee = vite ? 0.98 : 0; this.voyageur(["odile"], 0.6, -24); } if (n === "tour") { this.voyageur(["ruben", "nine"], 1.4, -26); this.piegesPrets(vite); } if (n !== "puits") return; this.treuil.montrer(true); this.vie.puits(this.l.sites.puits.x + PLACE.dx, this.l.sites.puits.z + PLACE.dz, this.treuil); if (!vite) { this.vie.donner("joren", this.vie.tirerEau()); this.v.aller({ x: 7.0, z: 6.0, zoom: 0.26 }, 2.2); }
  }
  // les trois pièges se posent sur le chemin du lac quand on ne le regarde pas, bien avant la première vague
  piegesPrets(vite) { const q = this.vague.pieges, f = () => q.la || q.poser(); vite ? f() : this.metiers.perdus.push({ x: -2, z: 17.5, r: 5, f }); }
  // un bâtiment ouvre : quelqu'un arrive par la route du sud. Ses formes se chargent à ce moment-là, pas à l'ouverture du jeu
  async voyageur(noms, x, z) { this.venus ||= new Set(); const L = noms.filter((n) => !this.venus.has(n)); for (const n of L) this.venus.add(n); try { await Promise.all(L.map((n) => this.h.lire(n))); } catch { for (const n of L) this.venus.delete(n); return; } if (this.m.fini) return; L.forEach((n, i) => this.vie.arriver(this.h.villageois(n), x - i * 0.9, z - i * 1.3)); }
  puiser(dt) { const t = this.treuil, p = this.h.tous.find((q) => q.e?.eau); if (p?.gel && p.gel.s !== "attend") return t.poser(); if (p) { p.racine.updateWorldMatrix(true, true); if (p.t < 0.05) { t.t = 0; t.av = undefined; } if (p.vu) t.suivre(p); else t.a += dt * 4; t.t = Math.min(1, p.t / (p.e.d - 0.8)); this.sons.jouer("manivelle", { g: 0.6, x: p.x, z: p.z, ecart: 1.5 }); if (t.t >= 1 && !t.fait) { t.fait = 1; this.sons.jouer("seau", { g: 0.9, x: p.x, z: p.z }); } } else { t.fait = 0; t.av = undefined; } t.poser(); }
}
