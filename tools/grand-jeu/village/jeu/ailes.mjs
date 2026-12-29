// Les ailes du moulin : une seule forme, qui tourne autour de son moyeu. Le vent tombe pendant une vague, sans arrêt net.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modele } from "./charge.mjs"; import { AILES, angle } from "./moulin.mjs";
export class Ailes {
  constructor(jeu) { this.jeu = jeu; this.t = 0; this.a = 0; this.vent = 1; this.pose = jeu.l.sites.moulin.niveau ? 1 : 0; this.g = new T.Group(); this.g.visible = false; this.g.position.set(AILES.x, AILES.y, AILES.z); jeu.m.scene.add(this.g); this.pret = modele(AILES.fichier).then((s) => { const o = (this.o = s.scene.getObjectByProperty("isMesh", true)); s.scene.updateMatrixWorld(true); o.matrixWorld.decompose(o.position, o.quaternion, o.scale); /* la taille est parfois écrite sur le nœud du dessus */ o.material = L.decor(jeu.l.im, L.u(1), true); o.userData.ombre = L.profondeur.decor(L.u(1)); o.userData.vu = () => this.g.visible && jeu.v.z > 12 && !jeu.m.peu; o.removeFromParent(); this.g.add(o); jeu.m.mobiles.push(o); this.la = 1; }); }
  // ce qui casse avec le moulin (degats.mjs)
  get morceaux() { return this.o ? [this.o] : []; }
  // elles montent à leur place dès que le moulin est fini
  static avant = true; ouvrir() {} placer() {} get debout() { return this.jeu.l.sites.moulin.niveau; }
  avance(dt) {
    if (!this.la || !this.debout) return; this.g.visible = true; const v = this.jeu.l.sites.moulin.abime ? 0.06 : this.jeu.vague?.enCours ? 0.18 : 1; this.vent += (v - this.vent) * Math.min(1, dt * 0.5); this.pose = Math.min(1, this.pose + dt / 1.4); const e = this.pose * this.pose * (3 - 2 * this.pose);
    this.a += (angle(this.t + dt) - angle(this.t)) * this.vent * e; this.t += dt; this.g.rotation.z = this.a; this.g.scale.setScalar(0.05 + 0.95 * e);
  }
}
