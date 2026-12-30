// Les habitants : chacun son corps, ses cheveux, ses habits. De près la forme complète, de loin une forme légère ; le même squelette pour les deux.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import * as HB from "./habits.mjs"; import { modele, image } from "./charge.mjs"; import { Outils } from "./outils.mjs"; import { PORTE } from "./outils-gens.mjs"; import { membres, rendre, garder, tendre, tordre, regarder } from "./bras.mjs"; import { Prises } from "./prises.mjs"; import { Foule } from "./foule.mjs"; import { Pieds } from "./pieds.mjs"; import { naitre, animer } from "./vivant.mjs";
const V = new T.Vector3(), W = new T.Vector3(), PRES = 24, PLEINS = 3, FINS = new Set(["isaure", "tomaz", "sacha", "cyprien", "gil", "anselme", "ruben", "thais", "joren", "marthe", "odile", "solene", "basile", "maia", "nine", "lison"]);                               // en deçà de PRES mètres, et pour les PLEINS plus proches seulement : la forme complète
export const PAS = { marche: 1.36, outil_marche: 1.36, porte: 1.36 / 1.1, seau: 1.36 / 1.1, course: 2.5 / 0.7 };              // mètres par seconde quand le geste va à sa vitesse naturelle : les pieds ne glissent pas
export class Habitants {
  constructor(m, chemins) { this.m = m; this.ch = chemins; this.tous = []; this.par = {}; this.prises = new Prises((x, z) => this.ch.sol(x, z)); }
  // noms : ceux qui sont déjà au village
  async charger(noms) {
    this.foule = new Foule(this.m); this.pieds = new Pieds(this.m, this); this.m.apresMonde = () => { this.foule.suivre(this.m.camera.position.y > 16); this.pieds.suivre(); this.outils.ranger(); }; this.outils = new Outils(this.m); await Promise.all(noms.map((n) => this.lire(n))); for (const n of noms) this.villageois(n); return this;
  }
  // quelqu'un qui n'est pas encore là : on le charge pendant que le reste du jeu tourne, il entre plus tard
  async lire(n) { (this.lus ||= {})[n] = await Promise.all([modele("gens/" + n), image("gens/" + n, { boucle: false, net: 2 }), FINS.has(n) ? image("gens/" + n + "-r", { boucle: false, net: 2 }) : null]); }
  creer(nom, lods) { const h = { nom, x: 0, z: 0, y: 0, cap: 0, racine: new T.Group(), lods, geste: "", fondu: 0.3, tenus: [], tient: "", tg: 0, tv: 1 }; for (const l of lods) h.racine.add(l.g); this.m.scene.add(h.racine); this.tous.push(h); this.par[nom] = h; return h; }
  villageois(nom) { const [s, carte, relief] = this.lus[nom], g = s.scene, mat = relief ? HB.villageois(carte, relief) : L.villageois(carte), l = { g, mx: new T.AnimationMixer(g) }; const F = [], pres = []; g.traverse((o) => { if (o.isMesh) (/loin$|mini$/.test(o.name) ? F : pres).push(o); }); for (const o of pres) { o.material = mat; o.frustumCulled = false; } l.pres = pres; F.sort((a) => (a.name.endsWith("loin") ? -1 : 1)); l.a = Object.fromEntries(s.animations.map((a) => [a.name, l.mx.clipAction(a)])); const h = this.creer(nom, [l]); h.haut = 1.1; h.mains = [g.getObjectByName("prise_R"), g.getObjectByName("prise_L")]; h.noeud = (n) => g.getObjectByName(n); h.racine.updateWorldMatrix(true, true); h.membres = membres(g); this.foule.entrer(h, F, carte); naitre(h, this.tous.length); h.uCligne = mat.uniforms.uCligne; if (relief) mat.uniforms.uPaupiere.value.set(...(pres.find((o) => o.userData.paupiere)?.userData.paupiere || [0.4, 0.22, 0.15])); return h; }
  geste(h, nom, { vitesse = 1, phase = 0, fondu = 0.3, fois = 0 } = {}) {
    // tg compte les tours du geste depuis qu'il a commencé : les contacts se règlent dessus, même quand la personne est hors de l'image
    h.tv = vitesse; if (h.geste === nom && !fois) { h.tg -= Math.floor(h.tg + 1e-6); for (const l of h.lods) l.act.timeScale = vitesse; return; } h.geste = nom; h.tg = phase; const n = h.noms?.[nom] || nom;
    for (const l of h.lods) { const a = l.a[n]; if (!a) throw new Error(h.nom + " ne sait pas : " + nom); if (l.act === a) { a.timeScale = vitesse; continue; } a.reset(); a.setLoop(fois ? T.LoopRepeat : T.LoopRepeat, Infinity); a.timeScale = vitesse; a.time = phase * a.getClip().duration; a.play(); if (l.act) l.act.crossFadeTo(a, fondu, false); l.act = a; }
  }
  duree(h, nom) { return h.lods[0].a[h.noms?.[nom] || nom].getClip().duration; }
  // outil : un nom, ou « soi » pour ce que la personne porte d'habitude avec ce geste-là
  tenir(h, outil, geste = "") {
    const cle = outil === "soi" ? "soi " + geste : outil || ""; if (h.tient === cle) return; h.tient = cle; for (const q of h.tenus) this.outils.rendre(q); h.tenus = [];
    const L_ = outil === "soi" && PORTE[h.nom][geste]; if (L_) for (const [n, k] of L_) h.tenus.push(this.outils.prendre(n, k && h.noeud(k))); else if (outil && outil !== "soi") h.tenus.push(this.outils.prendre(outil));
  }
  // sur un écran large, le village entier tient dans l'image : si elle devient trop lourde, jusqu'à trois personnes de plus passent à leur forme de loin, puis le décor (lieu.mjs, trier)
  alleger(c) { const n = this.m.mesures?.triangles || 0; if (c.aspect <= 1.1) this.trop = 0; else if (n > 146000) this.trop = Math.min(3, (this.trop || 0) + 1); else if (n < 130000 && this.trop) this.trop--; this.m.lourd = this.trop === 3; return this.trop; }
  avance(dt) {
    const c = this.m.camera, trop = this.alleger(c); for (const h of this.tous) { V.set(h.x, h.y, h.z); h.loinDe = c.position.distanceTo(V) + (this.dedans(h) ? 0 : 50) - (h.plein ? 0.8 : 0); } this.rang = [...this.tous].sort((a, b) => a.loinDe - b.loinDe); this.rang.forEach((h, i) => (h.plein = i < (this.m.peu ? 1 : PLEINS - trop - (c.position.y > 16 || c.aspect > 1.1 ? 1 : 0)) && h.loinDe < PRES));
    for (const h of this.tous) {                                                                 // qui entre dans l’image y est déjà dans son geste : les fondus en retard sont finis (update(1))
      h.racine.position.set(h.x, h.y, h.z); h.racine.rotation.y = h.cap; const vu = h.vu = this.dedans(h), t0 = h.tg, revient = vu && !h.vuAv; h.vuAv = vu; if (h.geste) h.tg += (dt * h.tv) / this.duree(h, h.geste); const maj = vu || !h.lods[0].pose; if (h.membres && maj) rendre(h.membres);
      for (const l of h.lods) { if (maj) { if (revient && l.pose) l.mx.update(1); if (h.membres && l.act) l.act.time = (t0 % 1) * l.act.getClip().duration; l.mx.update(dt); l.pose = true; } for (const o of l.pres) o.visible = h.plein && vu; }
      if (h.tenus.length) { h.racine.updateWorldMatrix(true, true); for (const q of h.tenus) this.outils.suivre(q, h, V, W); }
      if (h.membres) { const g = vu && h.gel?.k > 0.001 ? h.gel : null; if (maj) { garder(h.membres); if (h.loinDe < 34) animer(h, dt, this.tous, this.evenement); } if (g?.torsion) tordre(h.membres, g.torsion * g.k); this.prises.suivre(h, t0, h.tg, dt); if (vu && this.signe === h.nom) this.saluer(h, dt); if (g) regarder(h.membres, c.position, g.k, h.cap + g.torsion * g.k, 1.15); }
    }
  }
  // il lève le bras vers nous et agite la main, deux secondes, puis reprend ; jamais avec un outil ou une charge, ni en pleine prise
  saluer(h, dt) {
    const m = h.membres, pris = (n) => (h.ports || []).some((o) => o.noeud?.endsWith(n)), c0 = !pris("_R") ? "R" : !pris("_L") ? "L" : null, libre = !h.gel && !h.touches?.length && !h.assis && !!c0; h.bonjour = (h.bonjour ?? 1.5) - dt; if (h.bonjour > 0) return;
    if (h.leve === undefined) { h.guette = (h.guette || 0) + dt; if (!libre || (Math.cos(h.cap) > 0.25 && h.guette < 8)) return; h.leve = 0; h.main = c0; } h.leve += dt; const t = h.leve, k = Math.min(1, t / 0.35, (2.3 - t) / 0.4); if (k <= 0 || !libre || c0 !== h.main) { h.leve = undefined; h.guette = 0; h.bonjour = 8; return; }
    const p = k * k * (3 - 2 * k), o = Math.sin(t * 9) * 0.13, s = Math.sin(h.cap), c = Math.cos(h.cap), g = h.main === "R" ? 1 : -1; m[h.main][0].getWorldPosition(W); W.x += -g * c * (0.20 + o) + s * 0.12; W.z += g * s * (0.20 + o) + c * 0.12; W.y += m.long[h.main] * 0.86; tendre(m, h.main, W, p); regarder(m, this.m.camera.position, p * 0.8, h.cap, 0.9);
  }
  dedans(h) { if (h.absent) return false; V.set(h.x, h.y + 1, h.z).project(this.m.camera); return Math.abs(V.x) < 1.35 && Math.abs(V.y) < 1.25; }
}
