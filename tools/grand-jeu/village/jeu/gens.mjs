// Les habitants : chacun son corps, ses cheveux, ses habits. De près la forme complète, de loin une forme légère ; le même squelette pour les deux.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modele, image } from "./charge.mjs"; import { Outils } from "./outils.mjs";
const V = new T.Vector3(), W = new T.Vector3(); function unite(o) { const s = o.skeleton, b = s.bones[0]; o.updateWorldMatrix(true, false); b.updateWorldMatrix(true, false); const m = new T.Matrix4().multiplyMatrices(b.matrixWorld, s.boneInverses[0]).multiply(o.bindMatrix); return 1 / V.setFromMatrixScale(m).x; }
export const VILLAGEOIS = ["odile", "tomaz", "joren", "lison", "sacha"], PAS = { marche: 1.36, porte: 1.36 / 1.1, seau: 1.36 / 1.1, course: 2.5 / 0.7 };              // mètres par seconde quand le geste va à sa vitesse naturelle : les pieds ne glissent pas
const ISAURE = { debout: "debout_repos", assis: "assise_repos", raconte: "assise_raconte", ouvrage: "assise_remue", parler: "debout_repos", saluer: "assise_montre", guette: "debout_repos", joie: "debout_repos", abri: "assise_fige" }, PRES = 24;
export class Habitants {
  constructor(m, chemins) { this.m = m; this.ch = chemins; this.tous = []; this.par = {}; }
  async charger() {
    this.po = L.profondeur.gens(); this.outils = new Outils(this.m); const [i, i2, ...v] = await Promise.all([modele("1:isaure"), modele("isaure-loin"), ...VILLAGEOIS.map((n) => Promise.all([modele("gens/" + n), image("gens/" + n, { boucle: false, net: 2 })]))]);
    this.isaure([i, i2]); v.forEach(([g, t], k) => this.villageois(VILLAGEOIS[k], g, t)); return this;
  }
  creer(nom, lods) { const h = { nom, x: 0, z: 0, y: 0, cap: 0, racine: new T.Group(), lods, geste: "", fondu: 0.3, tenu: null }; for (const l of lods) h.racine.add(l.g); this.m.scene.add(h.racine); this.tous.push(h); this.par[nom] = h; return h; }
  isaure(src) {
    const mats = {}; src[0].scene.traverse((o) => { if (o.isMesh) mats[o.name] = [o.material.map, o.material.normalMap]; });
    const lods = src.map((s, k) => { const g = s.scene; g.traverse((o) => { if (!o.isMesh) return; const [c, r] = mats[o.name] || [], tr = o.name === "cheveux" || o.name === "tete" ? 1 : 0; o.material = L.gens(c, r, { genre: tr, fin: k === 0, gonfle: tr ? 0 : unite(o) * 0.016, capuche: [-9, -8, -2] }); this.habille(o, k); }); const mx = new T.AnimationMixer(g); return { g, mx, k, a: Object.fromEntries(src[0].animations.map((a) => [a.name, mx.clipAction(a)])) }; }); const h = this.creer("isaure", lods); h.noms = ISAURE; h.haut = 1.0;
  }
  villageois(nom, s, carte) { const g = s.scene, mat = L.villageois(carte), l = { g, mx: new T.AnimationMixer(g) }; g.traverse((o) => { if (o.isMesh) { const k = o.name.endsWith("loin") ? 1 : 0; o.material = mat; this.habille(o, k); } }); l.a = Object.fromEntries(s.animations.map((a) => [a.name, l.mx.clipAction(a)])); const h = this.creer(nom, [l]); h.haut = 1.1; h.mains = [g.getObjectByName("prise_R"), g.getObjectByName("prise_L")]; }
  habille(o, k) { o.frustumCulled = false; o.userData.ombre = this.po; o.userData.k = k; if (k) this.m.gens.push(o); }
  geste(h, nom, { vitesse = 1, phase = 0, fondu = 0.3, fois = 0 } = {}) {
    if (h.geste === nom && !fois) { for (const l of h.lods) l.act.timeScale = vitesse; return; } h.geste = nom; const n = h.noms?.[nom] || nom;
    for (const l of h.lods) { const a = l.a[n]; if (!a) throw new Error(h.nom + " ne sait pas : " + nom); if (l.act === a) { a.timeScale = vitesse; continue; } a.reset(); a.setLoop(fois ? T.LoopRepeat : T.LoopRepeat, Infinity); a.timeScale = vitesse; a.time = phase * a.getClip().duration; a.play(); if (l.act) l.act.crossFadeTo(a, fondu, false); l.act = a; }
  }
  duree(h, nom) { return h.lods[0].a[h.noms?.[nom] || nom].getClip().duration; }
  tenir(h, outil) { if (h.tenu?.nom === outil) return; if (h.tenu) this.outils.rendre(h.tenu); h.tenu = outil ? this.outils.prendre(outil) : null; }
  avance(dt) {
    const c = this.m.camera; for (const h of this.tous) {
      h.racine.position.set(h.x, h.y, h.z); h.racine.rotation.y = h.cap; const d = c.position.distanceTo(h.racine.position), k = d < PRES ? 0 : 1, vu = h.vu = this.dedans(h);
      for (const l of h.lods) { if (l.k !== undefined) l.g.visible = l.k === k || l.k === 1; if (vu || !l.pose) { l.mx.update(dt); l.pose = true; } else l.mx.time += 0; l.g.traverse((o) => { if (o.isMesh) o.userData.k === k ? o.layers.enable(0) : o.layers.disable(0); }); }
      if (h.tenu) { h.racine.updateWorldMatrix(true, true); this.outils.suivre(h.tenu, h, V, W); }
    }
  }
  dedans(h) { V.set(h.x, h.y + 1, h.z).project(this.m.camera); return Math.abs(V.x) < 1.35 && Math.abs(V.y) < 1.25; }
}
