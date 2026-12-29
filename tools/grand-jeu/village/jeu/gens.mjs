// Les habitants : chacun son corps, ses cheveux, ses habits. De près la forme complète, de loin une forme légère ; le même squelette pour les deux.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modele, image } from "./charge.mjs"; import { Outils, PAIRES } from "./outils.mjs"; import { PORTE } from "./outils-gens.mjs";
const V = new T.Vector3(), W = new T.Vector3(), PRES = 24;
export const VILLAGEOIS = ["isaure", "marthe", "tomaz", "joren", "lison", "sacha"], PAS = { marche: 1.36, outil_marche: 1.36, porte: 1.36 / 1.1, seau: 1.36 / 1.1, course: 2.5 / 0.7 };              // mètres par seconde quand le geste va à sa vitesse naturelle : les pieds ne glissent pas
export class Habitants {
  constructor(m, chemins) { this.m = m; this.ch = chemins; this.tous = []; this.par = {}; }
  async charger() {
    this.po = L.profondeur.gens(); this.outils = new Outils(this.m); await Promise.all(VILLAGEOIS.map((n) => this.lire(n))); for (const n of VILLAGEOIS) this.villageois(n); return this;
  }
  // quelqu'un qui n'est pas encore là : on le charge pendant que le reste du jeu tourne, il entre plus tard
  async lire(n) { (this.lus ||= {})[n] = await Promise.all([modele("gens/" + n), image("gens/" + n, { boucle: false, net: 2 })]); }
  creer(nom, lods) { const h = { nom, x: 0, z: 0, y: 0, cap: 0, racine: new T.Group(), lods, geste: "", fondu: 0.3, tenus: [], tient: "" }; for (const l of lods) h.racine.add(l.g); this.m.scene.add(h.racine); this.tous.push(h); this.par[nom] = h; return h; }
  villageois(nom) { const [s, carte] = this.lus[nom], g = s.scene, mat = L.villageois(carte), l = { g, mx: new T.AnimationMixer(g) }; g.traverse((o) => { if (o.isMesh) { const k = o.name.endsWith("loin") ? 1 : 0; o.material = mat; this.habille(o, k); } }); l.a = Object.fromEntries(s.animations.map((a) => [a.name, l.mx.clipAction(a)])); const h = this.creer(nom, [l]); h.haut = 1.1; h.mains = [g.getObjectByName("prise_R"), g.getObjectByName("prise_L")]; h.noeud = (n) => g.getObjectByName(n); return h; }
  habille(o, k) { o.frustumCulled = false; o.userData.ombre = this.po; o.userData.k = k; if (k) this.m.gens.push(o); }
  geste(h, nom, { vitesse = 1, phase = 0, fondu = 0.3, fois = 0 } = {}) {
    if (h.geste === nom && !fois) { for (const l of h.lods) l.act.timeScale = vitesse; return; } h.geste = nom; const n = h.noms?.[nom] || nom;
    for (const l of h.lods) { const a = l.a[n]; if (!a) throw new Error(h.nom + " ne sait pas : " + nom); if (l.act === a) { a.timeScale = vitesse; continue; } a.reset(); a.setLoop(fois ? T.LoopRepeat : T.LoopRepeat, Infinity); a.timeScale = vitesse; a.time = phase * a.getClip().duration; a.play(); if (l.act) l.act.crossFadeTo(a, fondu, false); l.act = a; }
  }
  duree(h, nom) { return h.lods[0].a[h.noms?.[nom] || nom].getClip().duration; }
  // outil : un nom, ou « soi » pour ce que la personne porte d'habitude avec ce geste-là
  tenir(h, outil, geste = "") {
    const cle = outil === "soi" ? "soi " + geste : outil || ""; if (h.tient === cle) return; h.tient = cle; for (const q of h.tenus) this.outils.rendre(q); h.tenus = [];
    const L_ = outil === "soi" ? PORTE[h.nom][geste] : PAIRES[outil]; if (L_) for (const [n, k] of L_) h.tenus.push(this.outils.prendre(n, k && h.noeud(k))); else if (outil) h.tenus.push(this.outils.prendre(outil));
  }
  avance(dt) {
    const c = this.m.camera; for (const h of this.tous) {
      h.racine.position.set(h.x, h.y, h.z); h.racine.rotation.y = h.cap; const d = c.position.distanceTo(h.racine.position), k = d < PRES ? 0 : 1, vu = h.vu = this.dedans(h);
      for (const l of h.lods) { if (l.k !== undefined) l.g.visible = l.k === k || l.k === 1; if (vu || !l.pose) { l.mx.update(dt); l.pose = true; } else l.mx.time += 0; l.g.traverse((o) => { if (o.isMesh) o.userData.k === k ? o.layers.enable(0) : o.layers.disable(0); }); }
      if (h.tenus.length) { h.racine.updateWorldMatrix(true, true); for (const q of h.tenus) this.outils.suivre(q, h, V, W); }
    }
  }
  dedans(h) { V.set(h.x, h.y + 1, h.z).project(this.m.camera); return Math.abs(V.x) < 1.35 && Math.abs(V.y) < 1.25; }
}
