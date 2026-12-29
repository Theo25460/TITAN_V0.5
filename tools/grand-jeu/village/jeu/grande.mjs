// La grande ombre : elle vient en dernier, seule, une vague sur quatre. Un héron géant, sombre comme les autres, sort de l'eau. Le faisceau doit le toucher trois fois : à chaque fois ses couleurs montent un peu plus haut. À la troisième, il les retrouve toutes et s'envole au-dessus du lac.
import { Heron } from "./heron.mjs";
const ARRETS = [[3.0, 27.4], [2.4, 23.4], [1.6, 20.0]], DEPART = [3.4, 31.8], HAUT = [1.35, 2.7, 6.2], PAS = 1.95, GRANDEUR = 1.6, borne = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Grande {
  constructor(jeu) { this.jeu = jeu; this.h = new Heron(jeu.m); this.o = null; }
  async charger() { if (!this.pret) { await this.h.charger(); this.pret = true; } }
  // o : ce que la tour voit d'elle, dans la même liste que les autres ombres (horde.mjs)
  commencer() { this.seule = false; const h = this.h; h.placer(...[DEPART[0], 0, DEPART[1]], Math.PI + 0.1); h.y = this.sol(h.x, h.z); h.uVie.value = -1; h.uOmbre.value = 1; h.grandir(GRANDEUR); h.uPresence.value = 0; h.but = 0; h.montrer(true); h.geste("marche", { fondu: 0, vitesse: 0.8 }); this.n = 0; this.va = "marche"; this.t = 0; this.vie = -0.6; return (this.o = { grande: true, q: { x: h.x, y: h.y, z: h.z, brume: 0 }, f: { h: 3.4 * GRANDEUR }, t: 1, etat: "vient", fin: null, pris: 0, attend: true }); }
  sol(x, z) { return Math.max(this.jeu.l.haut(x, z), this.jeu.l.v.eau - 0.55); }
  finir() { this.h.montrer(false); if (this.o) this.o.etat = "fini"; this.o = null; }
  avance(dt, halos) {
    const o = this.o, h = this.h; if (!o) return; this.t += dt; o.t += dt; h.uPresence.value = Math.min(1, h.uPresence.value + dt / 2.6); h.uVie.value += (this.vie - h.uVie.value) * Math.min(1, dt * 1.5); this["e_" + this.va](dt, o, h); h.avance(dt); h.uSolY.value = Math.max(h.y, this.jeu.l.v.eau); Object.assign(o.q, { x: h.x, y: h.y, z: h.z });
    // ses yeux : deux lueurs froides de chaque côté de la tête
    if (this.o && this.vie < 5) for (const [x, y, z] of h.yeux()) halos.push([x, y, z, 5 + h.uPresence.value]);
  }
  aller(e) { this.va = e; this.t = 0; }
  e_marche(dt, o, h) {
    const [x, z] = ARRETS[this.n], dx = x - h.x, dz = z - h.z, l = Math.hypot(dx, dz), e = borne(Math.atan2(dx, dz) - h.cap); h.cap += Math.sign(e) * Math.min(Math.abs(e), dt * 0.7); h.x += Math.sin(h.cap) * PAS * dt; h.z += Math.cos(h.cap) * PAS * dt; h.y += (this.sol(h.x, h.z) - h.y) * Math.min(1, dt * 4);
    if (l < 0.5) { h.geste(this.n ? "guette" : "attente", { fondu: 0.6 }); this.aller("attend"); }
  }
  // au premier arrêt, elle se dresse et regarde le village : la tour attend que les autres soient parties avant de l'éclairer
  e_attend(dt, o, h) { o.attend = !this.seule; if (!o.pris) return; this.n++; this.vie = HAUT[this.n - 1]; h.geste(this.n < 3 ? "repousse" : "reprise", { fondu: 0.3 }); this.jeu.sons.jouer(this.n < 3 ? "cloche_essai" : "motif_laine", { g: this.n < 3 ? 0.6 : 1, x: h.x, z: h.z, vitesse: 1.2 }); this.aller("touche"); }
  e_touche(dt, o, h) {
    if (this.n < 3) { if (this.t < 1.5) return; o.pris = 0; o.attend = true; this.vie = HAUT[this.n - 1] * 0.45; h.geste("marche", { fondu: 0.5, vitesse: 0.8 }); return this.aller("marche"); }
    if (this.t > 2.2) { o.partie = true; h.geste("depart", { fondu: 0.3 }); this.jeu.sons.jouer("vent", { g: 1, x: h.x, z: h.z }); this.aller("envol"); }
  }
  e_envol(dt, o, h) { if (this.t > 0.7) { const k = Math.min(1, (this.t - 0.7) * 1.4), e = borne(0.25 - h.cap); h.cap += Math.sign(e) * Math.min(Math.abs(e), dt * 2.4 * k); h.y += dt * 3.2 * k; h.x += Math.sin(h.cap) * 4.5 * k * dt; h.z += Math.cos(h.cap) * 4.5 * k * dt; } if (this.t > h.duree("depart") - 0.05) { h.geste("vol", { fondu: 0.15 }); this.aller("vole"); } }
  e_vole(dt, o, h) { h.voler(dt, 3, 130, 11, { tour: 1.2 }); if (this.t > 2.2) h.uPresence.value = Math.max(0, h.uPresence.value - dt * 1.4); if (this.t > 3.4) this.finir(); }
}
