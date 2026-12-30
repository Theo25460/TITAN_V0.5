// Le treuil du puits : il tourne avec les mains de la personne qui tient la manivelle, la corde s'enroule, le seau monte.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Forme } from "./outils.mjs";
const BOIS = [0.40, 0.31, 0.22], CLAIR = [0.50, 0.40, 0.29], CORDE = [0.60, 0.52, 0.38], FER = [0.16, 0.17, 0.19], AXE = 1.22, FOND = -0.55, HAUT = 0.80, CZ = -0.165; export const PLACE = { dx: 1.88, dz: 0.24 };
export class Treuil {
  constructor(m, s) {
    this.m = m; this.s = s = { ...s, z: s.z - 0.20 }; this.z = s.z + CZ; const mat = L.peint(), po = L.profondeur.uni(), g = (this.g = new T.Group()); g.position.set(s.x, s.y, s.z); const met = (f, x, y, z) => { const o = new T.Mesh(f.geo(), mat); o.position.set(x, y, z); o.frustumCulled = false; o.userData.ombre = po; g.add(o); return o; };
    this.axe = met(new Forme().tige([-1.20, 0, 0], [1.58, 0, 0], 0.085, BOIS, 0.06, 9).tige([-0.34, 0, 0], [0.34, 0, 0], 0.155, CORDE, 0.155, 10).tige([-0.40, 0, 0], [-0.34, 0, 0], 0.20, BOIS, 0.20, 10).tige([0.34, 0, 0], [0.40, 0, 0], 0.20, BOIS, 0.20, 10).bloc(1.60, 0.075, 0, 0.05, 0.26, 0.07, CLAIR).tige([1.61, 0.165, 0], [2.12, 0.165, 0], 0.021, CLAIR), 0, AXE, 0);
    this.corde = met(new Forme().tige([0, 0, 0], [0, -1, 0], 0.017, CORDE, 0.017, 5), 0, AXE, CZ); this.seau = met(new Forme().tige([0, -0.30, 0], [0, 0, 0], 0.115, CLAIR, 0.155, 12).tige([0, -0.012, 0], [0, -0.008, 0], 0.142, [0.08, 0.26, 0.32], 0.142, 12).tige([0, -0.10, 0], [0, -0.07, 0], 0.147, FER, 0.151, 12).tige([-0.15, 0, 0], [0, 0.20, 0], 0.008, FER).tige([0.15, 0, 0], [0, 0.20, 0], 0.008, FER), 0, HAUT, CZ);
    this.eau = met(new Forme().tige([0, 0.30, 0], [0, 0.32, 0], 0.72, [0.018, 0.075, 0.095], 0.72, 20), 0, 0, 0.20); this.eau.material = L.eauDuPuits(); this.t = 1; this.a = 0; g.visible = false; m.scene.add(g); this.ombres = [this.axe, this.seau]; this.poser();
  }
  montrer(v) { this.g.visible = v; const M = this.m.mobiles; for (const o of this.ombres) { const i = M.indexOf(o); if (v && i < 0) M.push(o); if (!v && i >= 0) M.splice(i, 1); } }
  // pendant les travaux : l'eau d'abord, puis l'axe qui descend entre les deux poteaux, puis le seau
  batir(k) { this.montrer(k > 0.06); const c = (o, y, a) => { const q = Math.min(1, Math.max(0, (k - a) * 9)); o.visible = q > 0; o.position.y = y + (1 - q) * (1 - q) * 1.6; }; c(this.eau, 0, 0.06); this.eau.position.y = 0; c(this.axe, AXE, 0.62); c(this.corde, AXE, 0.68); c(this.seau, HAUT, 0.72); }
  poser() { const y = FOND + (HAUT - FOND) * this.t; this.seau.position.y = y; this.seau.visible = !this.pris; this.corde.scale.y = Math.max(0.05, AXE - y - 0.2); this.axe.rotation.x = this.a; }
  // p tourne la manivelle : l'angle est lu dans ses mains, le treuil ne peut donc pas les quitter
  suivre(p) { const [r, l] = p.mains, a = r.getWorldPosition(new T.Vector3()), b = l.getWorldPosition(new T.Vector3()); a.add(b).multiplyScalar(0.5); const n = Math.atan2(a.z - this.s.z, a.y - this.s.y - AXE); if (this.av !== undefined) { let d = n - this.av; d = Math.atan2(Math.sin(d), Math.cos(d)); this.monte = (this.monte || 0) + Math.abs(d); } this.av = n; this.a = n; }
}
