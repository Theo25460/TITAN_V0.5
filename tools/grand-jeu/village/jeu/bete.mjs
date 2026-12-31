// Une bête du village : son corps, ses gestes, ses pas. De près la forme complète, de loin et pour l'ombre la forme légère. Où elle va et quand, c'est le module de son bâtiment qui le dit.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modele, image } from "./charge.mjs";
const UNE_FOIS = new Set(["assoir", "coucher"]), borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), V = new T.Vector3();
export class Bete {
  constructor(jeu, nom) { Object.assign(this, { jeu, nom, x: 0, y: 0, z: 0, cap: 0, vue: false, file: [] }); }
  async charger() {
    const [s, carte] = await Promise.all([modele("gens/" + this.nom), image("gens/" + this.nom, { boucle: false, net: 2 })]), { m } = this.jeu, g = (this.g = new T.Group()), mat = L.villageois(carte), po = L.profondeur.gens(); g.add(s.scene); g.visible = false; this.mx = new T.AnimationMixer(s.scene); this.a = {}; this.pres = []; this.loin = [];
    s.scene.traverse((o) => { if (!o.isMesh) return; const loin = o.name.endsWith("loin"); o.material = mat; o.frustumCulled = false; (loin ? this.loin : this.pres).push(o); if (loin) { o.userData.ombre = po; o.userData.vu = () => this.vue; m.gens.push(o); } });
    for (const c of s.animations) { const a = (this.a[c.name] = this.mx.clipAction(c)); if (UNE_FOIS.has(c.name)) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } } m.scene.add(g); return this;
  }
  montrer(v) { this.vue = this.g.visible = v; }
  poser(q, geste) { this.x = q.x; this.z = q.z; this.cap = q.cap; this.y = this.jeu.ch.sol(q.x, q.z) + (q.h || 0); this.file = []; this.e = null; if (geste) this.geste(geste, { fondu: 0 }); }
  duree(n) { return this.a[n].getClip().duration; }
  geste(n, { fondu = 0.3, vitesse = 1 } = {}) { const a = this.a[n]; if (this.act === a && !UNE_FOIS.has(n)) { a.timeScale = vitesse; return; } a.reset(); a.timeScale = vitesse; if (vitesse < 0) a.time = this.duree(n); a.setEffectiveWeight(1).play(); if (this.act && this.act !== a) { if (fondu) this.act.crossFadeTo(a, fondu, false); else this.act.stop(); } this.act = a; this.nom_ = n; }
  // une suite : { va: [[x, z]…], par } ou { faire, d, envers } ou { cap }, puis fin
  donner(file) { this.file = file; this.e = null; }
  get libre() { return !this.e && !this.file.length; }
  suivante() { const e = (this.e = this.file.shift()); if (!e) return; this.t = 0; e.debut?.(); if (e.va) { this.k = 0; this.geste(e.par || "trot", { fondu: 0.2 }); } else if (e.faire) { this.geste(e.faire, { fondu: e.fondu ?? 0.25, vitesse: e.envers ? -1 : 1 }); e.d ??= this.duree(e.faire); } else this.geste("marche"); }
  avance(dt) {
    if (!this.vue) return; if (!this.e && this.file.length) this.suivante(); const e = this.e, fini = () => { this.e = null; e.fin?.(); }, tourne = (c, v) => { const d = borne(c - this.cap); this.cap = borne(this.cap + Math.sign(d) * Math.min(Math.abs(d), v * dt)); return Math.abs(d); };
    if (e) {
      this.t += dt; if (e.va) {
        const q = e.va[this.k], dx = q[0] - this.x, dz = q[1] - this.z, r = Math.hypot(dx, dz), v = e.par === "marche" ? 0.644 : 1.84;
        if (r < (this.k < e.va.length - 1 ? 0.3 : 0.05)) { if (++this.k >= e.va.length) fini(); } else { const ec = tourne(Math.atan2(dx, dz), r < 0.4 ? 14 : 6), gene = this.jeu.h.tous.some((p) => { if (p.absent || p === e.avec) return false; const x = p.x - this.x, z = p.z - this.z; return Math.hypot(x, z) < 0.75 && x * Math.sin(this.cap) + z * Math.cos(this.cap) > 0.1; }), pas = gene ? 0 : v * dt * (ec > 1 ? 0.35 : 1); this.geste(gene ? "debout" : e.par || "trot", { fondu: 0.2 }); if (pas >= r) { this.x = q[0]; this.z = q[1]; } else { this.x += Math.sin(this.cap) * pas; this.z += Math.cos(this.cap) * pas; } }
      } else if (e.cap !== undefined && !e.faire) { if (tourne(e.cap, 3) < 0.02) fini(); } else { if (e.cap !== undefined) tourne(e.cap, 3); if (e.attend ? e.attend() : this.t >= e.d) fini(); }
      const y = this.jeu.ch.sol(this.x, this.z); this.y += (y - this.y) * Math.min(1, dt * 14);
    }
    const c = this.jeu.m.camera.position, pres = Math.hypot(c.x - this.x, c.y - this.y, c.z - this.z) < 17; for (const o of this.pres) o.visible = pres; for (const o of this.loin) o.layers[pres ? "disable" : "enable"](0);
    this.g.position.set(this.x, this.y, this.z); this.g.rotation.y = this.cap; this.mx.update(dt);
  }
  // la distance entre son pelage et un point
  ecart(points) { this.g.updateMatrixWorld(true); let d = 9; for (const o of this.pres) { o.skeleton.update(); const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 2) { o.getVertexPosition(i, V).applyMatrix4(o.matrixWorld); for (const p of points) { const k = V.distanceToSquared(p); if (k < d) d = k; } } } return Math.sqrt(d); }
}
