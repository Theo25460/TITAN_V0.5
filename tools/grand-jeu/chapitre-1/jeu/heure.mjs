// L'heure : de la nuit à l'aube, sans rien recalculer que des couleurs.
import * as T from "../lib/three.mjs";
import { U } from "./lumiere.mjs";

const H = {
  nuit: { lune: [0.46, 0.72, 1.06], ciel: [0.052, 0.092, 0.142], aube: [0, 0, 0], zen: [0.006, 0.016, 0.040], hor: [0.036, 0.082, 0.125], air: [0.017, 0.040, 0.062], brume: [0.012, 0.62, 1.6], expo: 1.0, etoiles: 1, luneV: 1 },
  bleue: { lune: [0.10, 0.15, 0.24], ciel: [0.13, 0.19, 0.28], aube: [0.10, 0.055, 0.04], zen: [0.022, 0.048, 0.105], hor: [0.20, 0.19, 0.22], air: [0.075, 0.095, 0.13], brume: [0.014, 0.9, 1.8], expo: 1.0, etoiles: 0.25, luneV: 0.35 },
  aube: { lune: [0.0, 0.0, 0.0], ciel: [0.36, 0.39, 0.45], aube: [3.25, 1.90, 0.96], zen: [0.06, 0.13, 0.27], hor: [0.56, 0.43, 0.38], air: [0.155, 0.180, 0.225], brume: [0.010, 0.8, 1.7], expo: 1.12, etoiles: 0, luneV: 0 },
  jour: { lune: [0.0, 0.0, 0.0], ciel: [0.66, 0.74, 0.84], aube: [3.0, 2.25, 1.45], zen: [0.10, 0.27, 0.56], hor: [0.60, 0.66, 0.70], air: [0.30, 0.36, 0.42], brume: [0.006, 0.25, 1.4], expo: 1.0, etoiles: 0, luneV: 0 },
};
export const ORDRE = ["nuit", "bleue", "aube", "jour"];
export class Heure {
  constructor(moteur, lieu) { this.l = lieu; this.h = 0; this.vise = 0; this.vite = 0.1; this.poser(0); moteur.boucles.push((dt) => { if (this.h !== this.vise) { const d = this.vise - this.h; this.h = Math.abs(d) < this.vite * dt ? this.vise : this.h + Math.sign(d) * this.vite * dt; this.poser(this.h); } }); }
  poser(h) {
    this.h = h; const i = Math.min(ORDRE.length - 2, Math.floor(h)), k = h - i, a = H[ORDRE[i]], b = H[ORDRE[i + 1]], m = (c, v) => v.set(...a[c].map((x, j) => x + (b[c][j] - x) * k)), n = (c) => a[c] + (b[c] - a[c]) * k;
    m("lune", U.uLuneC.value); m("ciel", U.uCielC.value); m("aube", U.uAubeC.value); m("air", U.uAirC.value); U.uExpo.value = n("expo");
    const q = a.brume.map((x, j) => x + (b.brume[j] - x) * k); U.uAir.value.set(q[0], q[1], q[2], -1.25);
    const c = this.l.uCiel; m("zen", c.uZen.value); m("hor", c.uHor.value); c.uLuneV.value = n("luneV"); this.l.etoiles.material.uniforms.uF.value = n("etoiles"); this.l.etoiles.visible = n("etoiles") > 0.02;
  }
}
