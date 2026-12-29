// L'attaque : un héron géant arrive, on choisit une défense, les habitants l'appliquent (defense.mjs), on regarde. Personne n'est blessé. Quelque chose est abîmé, on le répare d'un appui (reparation.mjs).
import { ATTAQUE as D } from "./textes.mjs"; import { Heron, VOL } from "./heron.mjs"; import { Defense, FACE, RATELIER } from "./defense.mjs"; import { Reparation } from "./reparation.mjs"; import { dans } from "./chemins.mjs"; import * as L from "./lumiere.mjs"; import * as TH from "../../chapitre-1/lib/three.mjs";
// Les règles, recopiées de regles.mjs (claude/grand-jeu-economie) : ne pas les changer ici.
const COUP_DEBUT = 40, COUP_PAR_TRAVAIL = 5, COUP_GEANT = 1.5, ARRETE = 0.5, VIE = 30, VIE_PAR_HABITANT = 4, FAIBLESSES = ["lumiere", "bruit", "eau", "corde"]; export const REPARER = 50, PLUS_TARD = 2, FAIBLE = "bruit", OUVERTE = true;
export const possibles = (faible) => FAIBLESSES.filter((f, i) => f === faible || i === (FAIBLESSES.indexOf(faible) + 2) % 4);            // ce que la tour de niveau 1 laisse deviner : deux points faibles, dont le bon
export function degats(bonne, travaux, habitants) { const force = Math.round((COUP_DEBUT + COUP_PAR_TRAVAIL * travaux) * COUP_GEANT), manque = Math.max(0, force * (bonne ? 1 - ARRETE : 1) - VIE - VIE_PAR_HABITANT * habitants) / force; return manque <= 0 ? 1 : manque <= 0.2 ? 1 : manque <= 0.45 ? 2 : 3; }
const P = Math.PI, borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), vers = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
// où le héron se pose, son bec juste au-dessus du toit de l'auberge ; la place qu'on lui laisse ; où l'on s'abrite
const ICI = [-3.22, 7.92], LARGE = 3.1, ABRI = [[-0.5, -0.6], [0.45, -0.6], [-1.3, -0.65], [1.25, -0.7], [-0.05, -1.5], [0.85, -1.55], [-0.95, -1.5], [-0.5, -2.4], [0.45, -2.4]].map(([x, z]) => dans(x, z));
// le trou de chaque toit : son milieu est là où le bec (ou l'aile) touche
const TROUS = { auberge: { ou: [-6.15, 3.72, 7.75], r: 1.7 }, tour: { ou: [10.3, 8.3, 22.4], r: 1.5 } };
export class Attaque {
  constructor(jeu) { this.jeu = jeu; this.heron = new Heron(jeu.m); jeu.defense = this.defense = new Defense(jeu); this.etape = "loin"; this.t = 0; this.trous = {}; this.reps = {}; this.touches = []; }
  // on charge en avance, pendant un chantier : rien ne s'arrête quand il arrive
  async charger() {
    if (this.promis) return this.promis; return (this.promis = (async () => {
      const { l } = this.jeu; await this.heron.charger(); let g = 41;
      for (const [n, q] of Object.entries(TROUS)) { const o = l.sites[n].e[1], uT = { uTrou: L.u(new TH.Vector4(...q.ou, q.r)), uRefait: L.u(new TH.Vector2(1, 0)) }; const t = (this.trous[n] = { ...q, ...uT, sain: o.material, perce: L.decor(l.im, o.userData.pose, true, uT) }); this.reps[n] = new Reparation(this.jeu, n, t, g++); this.reps[n].refait = () => this.guerir(n, 0); await new Promise((f) => setTimeout(f, 0)); }
      this.pret = true;
    })().catch((e) => { console.warn("héron :", e.message); this.promis = null; }));
  }
  get rep() { return Object.values(this.reps).find((r) => ["batir", "joie"].includes(r.etape)); }
  aller(e) { this.etape = e; this.t = 0; }
  // ------------------------------------------------------------------ ce que le joueur décide
  commencer() {
    const { v, i } = this.jeu, h = this.heron; this.bonne = null; this.touches = []; i.fermer(); i.regarder(true); h.uVie.value = -1; h.placer(9, 12, 64, P + 0.2); h.montrer(true); h.geste("vol", { fondu: 0 }); v.cadrer({ x: -1.0, z: 20, zoom: 0.72 }, 2.6); i.annoncer(...D.arrive, 4400); this.jeu.sons.jouer("vent", { g: 0.6 }); this.aller("vient");
  }
  choisir(c) {
    const { vie, h, v, i, ch } = this.jeu; if (this.etape !== "choix") return; this.choix = c; this.bonne = c === FAIBLE; i.fermerChoix(); i.annoncer(D.pendant[c], D.abri, 5200); v.cadrer({ x: -3.8, z: 1.4, zoom: 0.72 }, 1.5); this.cercle = [ICI[0] - LARGE, ICI[1] - LARGE + 0.2, ICI[0] + LARGE, ICI[1] + LARGE]; ch.bloquer(this.cercle, 1);
    // les plus proches du râtelier se défendent ; les autres courent à l'abri
    const loin = (p) => Math.hypot(p.x - RATELIER.x, p.z - RATELIER.z) + (p.nom === "isaure" ? 9 : 0) + (vie.mainsPleines(p) ? 1.5 : 0), pres = h.tous.filter((p) => !p.absent).sort((a, b) => loin(a) - loin(b)).map((p) => p.nom), N = FACE[c].length; this.defend = pres.slice(0, N).sort((a, b) => (c === "corde" ? h.par[a].x - h.par[b].x : h.par[a].x - h.par[b].x)); const pas = (n) => Math.hypot(h.par[n].x - ABRI[0][0], h.par[n].z - ABRI[0][1]); this.cache = pres.slice(N).sort((a, b) => pas(a) - pas(b)); this.defense.noms = this.defend; this.tous = pres; this.arrives = 0;
    const self = this, etat = { bonne: this.bonne, get agit() { return self.agit; }, get calme() { return self.calme; }, get fini() { return self.fini; }, arrive: () => this.arrives++, vers: (q) => vers(q, [this.heron.x, this.heron.z]) }; this.agit = this.calme = this.fini = false;
    vie.appeler(pres, (n) => { const k = this.defend.indexOf(n); if (k >= 0) return this.defense.plan(c, n, k, etat); const a = ABRI[this.cache.indexOf(n) % ABRI.length]; return [{ aller: a, par: "course", dit: "abriVa" }, { faire: "abri", cap: P + 0.16 + (a[0] % 0.5), d: 99, dit: "abri", attend: () => this.fini }]; });
    for (const n of pres) vie.rapprocher(h.par[n], this.defend.includes(n) ? 5 : 12); this.aller("abri");
  }
  // ------------------------------------------------------------------ le héron
  // il tourne au-dessus du lac en attendant
  tourner(dt) { const h = this.heron, [cx, cz, y] = this.etape === "abri" ? [-2.5, 17, 9.5] : [-0.8, 27.5, 7.6], d = Math.hypot(h.x - cx, h.z - cz), a = Math.atan2(h.x - cx, h.z - cz) + 0.95, loin = d > 15; loin ? h.voler(dt, cx, cz, y, { v: 9 }) : h.voler(dt, cx + Math.sin(a) * 6.6, cz + Math.cos(a) * 6.6, y, { v: 6.6, tour: 1.15 }); if (h.nom === "vol" && h.depuis > 2.4) h.geste("plane", { fondu: 0.5 }); else if (h.nom === "plane" && h.depuis > 3.0) h.geste("vol", { fondu: 0.5 }); }
  // la courbe de l'arrivée : il descend du lac et se pose face à l'auberge
  courbe(k) { const [a, b, c, d] = this.B, q = 1 - k, f = (i) => q * q * q * a[i] + 3 * q * q * k * b[i] + 3 * q * k * k * c[i] + k * k * k * d[i]; return [f(0), f(1), f(2)]; }
  tracer() { const h = this.heron, sol = this.jeu.l.haut(...ICI), c = h.cap, l0 = Math.hypot(h.x - ICI[0], h.z - ICI[1]) * 0.4; this.B = [[h.x, h.y, h.z], [h.x + Math.sin(c) * l0, h.y - 0.5, h.z + Math.cos(c) * l0], [ICI[0] + 8, sol + 4.6, ICI[1] + 3.5], [ICI[0], sol, ICI[1]]]; let n = 0, w = this.B[0]; for (let k = 1; k <= 20; k++) { const p = this.courbe(k / 20); n += Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]); w = p; } this.dure = n / (VOL * 0.82); }
  // un toit perd un morceau, qui tombe devant
  abimer(n) { const s = this.jeu.l.sites[n], t = this.trous[n]; if (s.abime) return; s.abime = true; this.touches.push(n); t.uRefait.value.set(0, 0); this.peindre(n, t.perce); this.reps[n].tomber(); this.jeu.sons.jouer("planche", { g: 1.5, x: t.ou[0], z: t.ou[2], vitesse: 0.6 }); }
  peindre(n, mat) { const o = this.jeu.l.sites[n].e[1]; o.material = mat; for (const q of o.children) if (q.isMesh) q.material = mat; }
  avance(dt) {
    for (const r of Object.values(this.reps)) r.avance(dt); this.attente = (this.attente || 0) - dt; if (this.attente < 0 && this.pret) { this.attente = 0.4; if (["depart", "vole", "reste"].includes(this.etape)) for (const n of this.touches) if (this.jeu.l.sites[n].abime && !this.jeu.l.sites[n].laisse) this.reps[n].dresser(); }
    if (this.etape === "loin" || this.etape === "reste") return; const { i } = this.jeu, h = this.heron; this.t += dt; h.avance(dt); h.uSolY.value = h.y; this["e_" + this.etape](dt, h, this.jeu.l.haut(...ICI), i);
  }
  // les bras posés, la corde suit les mains
  suivre(dt) { this.defense.agite = this.agit && !this.calme; this.defense.suivre(dt); }
  e_vient(dt, h, sol, i) { this.tourner(dt); if (this.t > 4.2) { this.aller("choix"); i.ouvrirChoix(possibles(FAIBLE), D.indice[FAIBLE], (c) => this.choisir(c)); } }
  e_choix(dt) { this.tourner(dt); }
  e_abri(dt, h) { this.tourner(dt); if (this.t > 3.0 && (this.arrives >= this.defend.length || this.t > 10)) { this.tracer(); h.but = 0; h.geste("plane", { fondu: 0.4 }); this.jeu.v.cadrer({ x: -3.7, z: 9.0, zoom: 0.5 }, Math.min(2.6, this.dure)); this.aller("descend"); } }
  e_descend(dt, h, sol) {
    const { pou, sons } = this.jeu, k0 = Math.min(1, this.t / this.dure), k = k0 < 0.6 ? k0 : 0.6 + (1 - (1 - (k0 - 0.6) / 0.4) ** 1.6) * 0.4, p = this.courbe(k), a = this.courbe(Math.max(0, k - 0.02)); [h.x, h.y, h.z] = p; if (k0 < 1) h.cap += borne(vers([a[0], a[2]], [p[0], p[2]]) - h.cap) * Math.min(1, dt * 7); if (this.t > this.dure - 1.2 && h.nom !== "arrivee") h.geste("arrivee", { fondu: 0.4 });
    if (k0 > 0.72 && (this.air = (this.air || 0) - dt) < 0) { this.air = 0.16; pou.souffler(ICI[0] + (Math.random() - 0.5) * 3, sol + 0.1, ICI[1] + (Math.random() - 0.5) * 3, { n: 3, r: 1, t: 0.9, v: 1.3 }); } if (k0 >= 1) { sons.jouer("puits", { g: 0.5, x: h.x, z: h.z }); this.aller("pose"); }
  }
  e_pose(dt, h, sol) { h.cap += borne(-P / 2 - 0.12 - h.cap) * Math.min(1, dt * 5); h.y = sol; if (this.t > 0.7) { h.geste("guette", { fondu: 0.4 }); this.aller("guette"); } }
  e_guette(dt, h) { if (this.t > 0.4) this.agit = true; if (this.t > 1.9) { h.geste("coup_bec", { fondu: 0.15 }); this.frappe = h.duree("coup_bec") * 0.5; this.aller("bec"); } }
  e_bec(dt, h) { if (this.t > this.frappe && !this.touches.length) { this.abimer("auberge"); this.jeu.sons.jouer("bec", { g: 1.3, x: h.x - 2, z: h.z }); } if (this.t > h.duree("coup_bec")) { h.geste(this.bonne ? "repousse" : "coup_aile", { fondu: 0.2 }); this.nb = degats(this.bonne, 2, this.tous.length); this.aller(this.bonne ? "repousse" : "aile"); } }
  // bien choisi : il sursaute, se redresse, et ses couleurs reviennent
  e_repousse(dt, h) { if (this.t > 1.9) { h.geste("reprise", { fondu: 0.3 }); this.calme = true; this.jeu.sons.jouer("motif_laine", { g: 1.1 }); this.aller("couleurs"); } }
  e_couleurs(dt, h, sol, i) { h.uVie.value = -0.4 + Math.min(1, this.t / 2.6) * 6.4; if (this.t > 3.0) { i.annoncer(...D.bon, 6200); this.partir(); } }
  e_aile(dt, h, sol) { const { pou, sons } = this.jeu; if (this.t > 0.85 && !this.souffle) { this.souffle = 1; for (let k = 0; k < 5; k++) pou.souffler(h.x - 1.5 - k * 0.5, sol + 0.4, h.z + (k - 2) * 1.1, { n: 4, r: 0.8, t: 1.2, v: 2.2 }); sons.jouer("vent", { g: 1.6, x: h.x, z: h.z }); } if (this.t > 1.8) { this.calme = true; this.partir(); } }
  partir() { const h = this.heron; h.geste("depart", { fondu: 0.3 }); this.saut = 0.7; this.souffle = 0; this.aller("depart"); this.jeu.sons.jouer("vent", { g: 1.0, x: h.x, z: h.z }); }
  e_depart(dt, h) {
    // il monte et tourne le dos à l'auberge avant d'avancer : ses ailes ne traversent pas le toit
    if (this.t > this.saut) { const k = Math.min(1, (this.t - this.saut) * 1.5); const reste = borne(0.75 - h.cap); h.cap += Math.sign(reste) * Math.min(Math.abs(reste), dt * 2.2 * k); h.y += dt * 3.4 * Math.min(1, (this.t - this.saut) * 2); h.x += (Math.sin(h.cap) * 5 * k + 1.6 * k * (1 - Math.min(1, Math.abs(h.x - ICI[0]) / 3))) * dt; h.z += Math.cos(h.cap) * dt * 5 * k; }
    if (this.t > h.duree("depart") - 0.05) { h.geste("vol", { fondu: 0.15 }); this.jeu.v.cadrer(this.nb > 1 ? { x: 6.6, z: innerWidth > innerHeight ? 28.5 : 23.4, zoom: 0.7 } : { x: -1.5, z: innerWidth > innerHeight ? 37 : 31.5, zoom: 0.72 }, 2.4); if (this.cercle) { this.jeu.ch.bloquer(this.cercle, -1); this.cercle = null; } this.aller("vole"); }
  }
  e_vole(dt, h, sol, i) {
    const { l } = this.jeu, tour = this.nb > 1 && !this.touches.includes("tour"), s = l.sites.tour; if (tour) { if (h.voler(dt, s.x, s.z - 0.6, s.y + 8.4, { tour: 2.4 }) < 1.9) { this.abimer("tour"); i.annoncer(...D.rate, 6200); this.t = 0; } } else h.voler(dt, this.nb > 1 ? -4 : -1, 120, this.nb > 1 ? 26 : 9, { tour: this.nb > 1 ? 0.7 : 1.5 });
    if (!tour && this.t > 1.2) this.rentrer(); if (!tour && this.t > (this.nb > 1 ? 3.2 : 4.6)) { h.montrer(false); this.aller("reste"); this.jeu.apresAttaque(this.touches); }
  }
  // chacun rapporte ce qu'il a pris, ou retourne à son ouvrage
  rentrer() { if (this.fini) return; this.fini = true; const { vie, h } = this.jeu; for (const n of this.tous) { const p = h.par[n], F = this.defend.includes(n) ? this.defense.retour(n) : [{ faire: "debout", d: 0.1 + 0.55 * this.cache.indexOf(n), dit: "pause" }]; vie.appels.delete(n); p.file = F; p.e = null; } }
  // ------------------------------------------------------------------ réparer
  vue(n) { const { x, z, zoom } = this.reps[n].plan.vue; return [x, z, zoom]; }
  reparer(n, fin) { this.reps[n].commencer(this.jeu.l.sites[n].bord, fin); }
  // le toit est refait ; « bord » : par les habitants, avec ce qu'ils avaient, en attendant mieux
  guerir(n, bord) { const s = this.jeu.l.sites[n], t = this.trous[n]; s.abime = false; s.bord = !!bord; t.uRefait.value.set(1, bord); this.peindre(n, bord ? t.perce : t.sain); if (bord) this.reps[n].attendreNeuf(); }
}
