// Le héron géant. Le code le déplace (place, hauteur, cap) ; ses gestes se jouent sur place. Il est gris, ou sombre comme les autres ombres (uOmbre), tant qu'il n'a pas retrouvé ses couleurs.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modele, image } from "./charge.mjs";
export const VOL = 9, TAILLE = 4.2;                                               // mètres par seconde ; hauteur, debout
const UNE_FOIS = new Set(["arrivee", "coup_bec", "coup_aile", "repousse", "reprise", "depart"]), borne = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Heron {
  constructor(m) { this.m = m; this.visible = false; this.x = this.y = this.z = this.cap = this.roulis = 0; this.uVie = L.u(-1); this.uSolY = L.u(0); this.uOmbre = L.u(0); this.uPresence = L.u(1); this.uTaille = L.u(1); this.k = 1; }
  grandir(k) { this.k = this.uTaille.value = k; this.g.scale.setScalar(k); }
  async charger() {
    const [s, carte] = await Promise.all([modele("gens/heron"), image("gens/heron", { boucle: false, net: 4 })]); const g = (this.g = new T.Group()), mat = L.heron(carte, this.uVie, this.uSolY, this.uOmbre, this.uPresence, this.uTaille), po = L.profondeur.gens(); g.add(s.scene); g.visible = false; this.mx = new T.AnimationMixer(s.scene); this.a = {};
    s.scene.traverse((o) => { if (!o.isMesh) return; const loin = o.name.endsWith("loin"); o.material = mat; o.frustumCulled = false; o.userData.ombre = po; if (loin) { o.layers.disable(0); o.userData.vu = () => this.visible && this.uOmbre.value < 0.5; this.m.gens.push(o); } });
    for (const c of s.animations) { const a = (this.a[c.name] = this.mx.clipAction(c)); if (UNE_FOIS.has(c.name)) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } } this.m.scene.add(g); this.bec = s.scene.getObjectByName("jaw") || s.scene.getObjectByName("head"); this.tete = s.scene.getObjectByName("head") || this.bec; g.visible = true; try { this.m.rendu.compile(this.m.scene, this.m.camera); } finally { g.visible = false; } return this;
  }
  // ses deux yeux, à partir de la tête
  yeux() { const q = (this.q ||= new T.Vector3()), t = this.tete; t.getWorldPosition(q); const s = Math.sin(this.cap), c = Math.cos(this.cap); return [-1, 1].map((d) => [q.x + (c * 0.13 * d + s * 0.16) * this.k, q.y + 0.10 * this.k, q.z + (c * 0.16 - s * 0.13 * d) * this.k]); }
  montrer(v) { this.visible = this.g.visible = v; }
  geste(n, { fondu = 0.3, vitesse = 1 } = {}) { const a = this.a[n]; if (!a || (this.act === a && !UNE_FOIS.has(n))) return; if (this.act !== a) { a.reset(); a.setEffectiveWeight(1); a.play(); if (this.act) this.act.crossFadeTo(a, fondu, false); this.act = a; } else a.reset().play(); a.timeScale = vitesse; this.nom = n; this.depuis = 0; }
  duree(n) { return this.a[n].getClip().duration; }
  placer(x, y, z, cap) { Object.assign(this, { x, y, z, cap }); }
  // en vol : il tourne vers un point, sans jamais tourner plus vite qu'un grand oiseau, et penche dans le virage
  voler(dt, x, z, y, { v = VOL, tour = 0.85 } = {}) { const e = borne(Math.atan2(x - this.x, z - this.z) - this.cap), w = Math.max(-tour, Math.min(tour, e * 1.6)); this.vire = (this.vire || 0) + (w - (this.vire || 0)) * Math.min(1, dt * 2.5); this.cap = borne(this.cap + this.vire * dt); this.x += Math.sin(this.cap) * v * dt; this.z += Math.cos(this.cap) * v * dt; const dy = Math.max(-3.2, Math.min(3.6, (y - this.y) * 0.9)); this.y += dy * dt; this.but = -this.vire * 0.55; return Math.hypot(x - this.x, z - this.z); }
  avance(dt) { if (!this.visible) return; this.depuis += dt; this.roulis += ((this.but || 0) - this.roulis) * Math.min(1, dt * 4); this.g.position.set(this.x, this.y, this.z); this.g.rotation.set(0, this.cap, this.roulis, "YXZ"); this.mx.update(dt); }
}
