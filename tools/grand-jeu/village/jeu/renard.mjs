// La vie du renard : il dort en rond devant sa porte, s'assoit, regarde, fait un tour au trot, revient dormir. Le soir et pendant une attaque, il dort.
import { Bete } from "./bete.mjs"; import { RENARD } from "./taniere.mjs"; import { MARGE } from "./chemins.mjs"; const xz = (q) => [q.x, q.z];
export class Renard {
  constructor(jeu) { this.jeu = jeu; this.b = new Bete(jeu, "renard"); this.pret = this.b.charger().then(() => { this.la = 1; this.placer(); }); }
  // au niveau 3 il garde la place du niveau 2 : son coussin est trop haut pour y monter sans geste de saut
  ouvrir(niveau) { this.n = Math.min(2, niveau); if (this.la) this.placer(); }
  get dort() { return RENARD.dort[this.n]; } get assis() { return RENARD.assis[this.n]; }
  placer() { this.b.poser(this.dort, "dort"); this.ou = "dort"; this.t = 12; this.hote = null; }
  // comme les gens, il fait le tour des murs et de ce qui est posé : son tour passe par des points, et chaque bout de trajet se cherche
  trajet(L) { const { ch } = this.jeu, R = []; let a = [this.b.x, this.b.z]; L.forEach((q, i) => { const fin = i === L.length - 1; if (!fin && (ch.ferme(...q) || ch.place(...q) < MARGE - 0.01)) { const c = ch.case(...q); if (!c) return; q = ch.ecarter([ch.X(c[0]), ch.Z(c[1])]); } const P = ch.large(a, q) ? [q] : ch.marcher(a, q); if (P.coupe && !fin) return; R.push(...P); a = q; }); return R; }
  // de là où il est, se mettre debout
  lever() { const F = []; if (this.ou === "dort") F.push({ faire: "coucher", envers: 1 }); if (this.ou !== "debout") F.push({ faire: "assoir", envers: 1 }); this.ou = "debout"; return F; }
  aller(ou) { const q = this[ou], F = [...this.lever(), { va: this.trajet([xz(q)]) }, { cap: q.cap }, { faire: "assoir" }]; if (ou === "dort") F.push({ faire: "coucher" }); F.push({ faire: ou, d: 0.1, debut: () => { this.ou = ou; } }); this.b.donner(F); }
  tour() { const F = this.lever(), q = this.assis; this.b.donner([...F, { va: this.trajet([...RENARD.tour.map(xz), xz(q)]) }, { cap: q.cap }, { faire: "assoir" }, { faire: "assis", d: 0.1, debut: () => { this.ou = "assis"; } }]); }
  // quelqu'un l'appelle : il vient se mettre en (x, z), debout, et attend
  get disponible() { return !!this.la && this.b.vue && this.b.libre && !this.hote; }
  venir(p, x, z, cap) { this.hote = p; this.arrive = false; this.b.donner([...this.lever(), { va: this.trajet([[x, z]]), avec: p }, { cap }, { faire: "debout", d: 0.2, fin: () => { this.arrive = true; } }]); }
  laisser() { this.hote = null; this.t = 6; }
  avance(dt) {
    if (!this.la) return; const { jeu, b } = this, s = jeu.l.sites.renard, montre = s.niveau > 0 && !s.chantier; if (b.vue !== montre) { b.montrer(montre); if (montre) this.placer(); } if (!montre) return;
    if (this.hote && !["caresser", "marche"].includes(this.hote.dit)) this.laisser();
    if (!this.hote && b.libre && (this.t -= dt) < 0) { const calme = jeu.soir.k > 0.35 || jeu.vague.enCours, g = Math.random(); if (calme) { if (this.ou !== "dort") this.aller("dort"); this.t = 8; } else if (this.ou === "dort") { this.aller("assis"); this.t = 14 + g * 14; } else if (g < 0.5) { this.tour(); this.t = 10 + g * 20; } else { this.aller("dort"); this.t = 30 + g * 30; } }
    b.avance(dt);
  }
}
