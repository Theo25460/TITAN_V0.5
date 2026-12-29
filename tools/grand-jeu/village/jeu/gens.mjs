// Les habitants : le corps complet de près, une silhouette légère de loin. Ils marchent, s'assoient, travaillent avec les gestes du chapitre 1.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modele } from "./charge.mjs";
// ce que vaut un mètre dans les nombres du modèle (il est rangé en petits entiers)
const V = new T.Vector3(); function unite(o) { const s = o.skeleton, b = s.bones[0]; o.updateWorldMatrix(true, false); b.updateWorldMatrix(true, false); const m = new T.Matrix4().multiplyMatrices(b.matrixWorld, s.boneInverses[0]).multiply(o.bindMatrix); return 1 / V.setFromMatrixScale(m).x; }
// le sens des faces n'est pas le même partout : la capuche des habitants et tout le drap d'Isaure sont tournés vers l'intérieur
function capuche(o) { if (o.name !== "joueur") return [-9, -8, -2]; o.geometry.boundingBox || o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, h = b.max.y - b.min.y; return [b.max.y - h * 0.17, b.max.y - h * 0.12, -3]; }
export class Habitants {
  constructor(m, lieu) { this.m = m; this.l = lieu; this.tous = []; }
  async charger() {
    const [i, i2, j, j2] = await Promise.all([modele("1:isaure"), modele("isaure-loin"), modele("1:joueur"), modele("joueur-loin")]); this.src = { isaure: [i, i2], autre: [j, j2] }; this.po = L.profondeur.gens(); this.mats = {};
    for (const g of [i, j]) g.scene.traverse((o) => { if (o.isMesh) this.mats[o.name] = [o.material.map, o.material.normalMap]; }); return this;
  }
  // un habitant : son nom, sa cape, sa taille, son geste
  poser(nom, { genre = "autre", cape = null, nue = false, linge = undefined, taille = 1, x = 0, z = 0, y = null, cap = 0, geste = "repos", phase = 0, vitesse = 1 } = {}) {
    const h = { nom, x, z, y, cap, racine: new T.Group(), lods: [], phase }; h.racine.scale.setScalar(taille);
    this.src[genre].forEach((s, k) => { const g = T.cloneSquelette(s.scene); g.traverse((o) => { if (!o.isMesh) return; const [c, r] = this.mats[o.name] || [], tr = o.name === "cheveux" || o.name === "tete" ? 1 : 0; o.material = L.gens(c, r, { cape: genre === "autre" ? cape : null, nue, linge, genre: tr, fin: k === 0, gonfle: tr ? 0 : ((this.unite ||= {})[o.name] ||= unite(o)) * 0.016, capuche: capuche(o) }); o.frustumCulled = false; o.userData.ombre = this.po; o.userData.h = h; if (k === 1) this.m.gens.push(o); }); h.racine.add(g); const mx = new T.AnimationMixer(g); h.lods.push({ g, mx, a: Object.fromEntries(this.src[genre][0].animations.map((a) => [a.name, mx.clipAction(a)])) }); });
    this.m.scene.add(h.racine); this.tous.push(h); this.geste(h, geste, vitesse); return h;
  }
  geste(h, nom, vitesse = 1) { h.geste = nom; for (const l of h.lods) { const a = l.a[nom]; if (!a) throw new Error("geste " + nom); a.reset(); a.timeScale = vitesse; a.time = (h.phase % 1) * a.getClip().duration; a.play(); if (l.act && l.act !== a) l.act.crossFadeTo(a, 0.35, false); l.act = a; } }
  avance(dt) { const c = this.m.camera; for (const h of this.tous) { h.racine.position.set(h.x, h.y ?? this.l.haut(h.x, h.z), h.z); h.racine.rotation.y = h.cap; const d = c.position.distanceTo(h.racine.position), k = d < 15 ? 0 : 1; h.lods.forEach((l, i) => { l.g.visible = i === k || i === 1; l.mx.update(dt); l.g.traverse((o) => { if (o.isMesh) i === k ? o.layers.enable(0) : o.layers.disable(0); }); }); } }
}
