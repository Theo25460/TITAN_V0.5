// Les habitants : chacun son corps, ses cheveux, ses habits. De près la forme complète, de loin une forme légère ; le même squelette pour les deux.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import * as HB from "./habits.mjs"; import { modele, image } from "./charge.mjs"; import { Outils } from "./outils.mjs"; import { PORTE } from "./outils-gens.mjs"; import { membres, rendre, garder, tendre, tordre, regarder } from "./bras.mjs"; import { Prises } from "./prises.mjs"; import { Foule } from "./foule.mjs"; import { Pieds } from "./pieds.mjs"; import { naitre, animer, replacer } from "./vivant.mjs";
const V = new T.Vector3(), W = new T.Vector3(), PRES = 30, LEGER = 14, PLEINS = 3, FINS = new Set(["isaure", "tomaz", "sacha", "cyprien", "gil", "anselme", "ruben", "thais", "joren", "marthe", "odile", "solene", "basile", "maia", "nine", "lison"]);   // PRES : pixels par mètre à partir desquels on voit la forme complète, pour les PLEINS premiers seulement. Sous LEGER, la forme la plus simple suffit
export const PAS = { marche: 1.36, outil_marche: 1.36, porte: 1.36 / 1.1, seau: 1.36 / 1.1, course: 2.5 / 0.7 };              // mètres par seconde quand le geste va à sa vitesse naturelle : les pieds ne glissent pas
export class Habitants {
  constructor(m, chemins) { this.m = m; this.ch = chemins; this.tous = []; this.par = {}; this.prises = new Prises((x, z) => this.ch.sol(x, z)); }
  // noms : ceux qui sont déjà au village
  async charger(noms) {
    this.foule = new Foule(this.m); this.pieds = new Pieds(this.m, this); this.m.apresMonde = () => { this.foule.suivre(); this.pieds.suivre(); this.outils.ranger(); }; this.outils = new Outils(this.m); await Promise.all(noms.map((n) => this.lire(n))); for (const n of noms) this.villageois(n); return this;
  }
  // quelqu'un qui n'est pas encore là : on le charge pendant que le reste du jeu tourne, il entre plus tard
  async lire(n) { (this.lus ||= {})[n] = await Promise.all([modele("gens/" + n), image("gens/" + n, { boucle: false, net: 2 }), FINS.has(n) ? image("gens/" + n + "-r", { boucle: false, net: 2 }) : null]); }
  creer(nom, lods) { const h = { nom, x: 0, z: 0, y: 0, cap: 0, racine: new T.Group(), lods, geste: "", fondu: 0.3, tenus: [], tient: "", tg: 0, tv: 1 }; for (const l of lods) h.racine.add(l.g); this.m.scene.add(h.racine); this.tous.push(h); this.par[nom] = h; return h; }
  villageois(nom) { const [s, carte, relief] = this.lus[nom], g = s.scene, mat = relief ? HB.villageois(carte, relief) : L.villageois(carte), l = { g, mx: new T.AnimationMixer(g) }; const F = [], pres = []; g.traverse((o) => { if (o.isMesh) (/loin$|mini$/.test(o.name) ? F : pres).push(o); }); for (const o of pres) { o.material = mat; o.frustumCulled = false; } l.pres = pres; F.sort((a) => (a.name.endsWith("loin") ? -1 : 1)); l.a = Object.fromEntries(s.animations.map((a) => [a.name, l.mx.clipAction(a)])); const h = this.creer(nom, [l]); h.haut = 1.1; h.mains = [g.getObjectByName("prise_R"), g.getObjectByName("prise_L")]; h.noeud = (n) => g.getObjectByName(n); h.racine.updateWorldMatrix(true, true); h.membres = membres(g); this.foule.entrer(h, F, carte); naitre(h, this.tous.length); h.uCligne = mat.uniforms.uCligne; h.uMine = mat.uniforms.uMine; { const q = relief && pres.map((o) => HB.visage(o.geometry)).find(Boolean); if (q) mat.uniforms.uVisage.value.set(...q); } if (relief) mat.uniforms.uPaupiere.value.set(...(pres.find((o) => o.userData.paupiere)?.userData.paupiere || [0.4, 0.22, 0.15])); return h; }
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
  // le budget est de 150 000 triangles. À cette taille, la forme de loin ressemble presque à la complète : les habitants cèdent donc les premiers, dès 118 000 ; ils reprennent leur forme complète
  // sous 100 000. Le décor et les bâtiments ne cèdent (« lourd », lieu.mjs) qu'au-dessus de 134 000. On ne compte qu'une fois par image dessinée ; au départ, et quand la vue saute ailleurs, on se méfie
  alleger() {
    const s = this.m.mesures, n = s.triangles || 0, C = this.m.camera.position; if (!this.vue || this.vue.distanceTo(C) > 5) this.trop = 3; (this.vue ||= new T.Vector3()).copy(C); if (s === this.lue || !n) return this.trop; this.lue = s;
    if (this.m.niveau === 0) this.trop = 3; /* un téléphone lent : tout le monde de loin, la différence ne se voit presque pas */ else if (n > 118000) this.trop = n > 134000 ? 3 : Math.min(3, this.trop + 1); else if (n < 100000) this.trop = Math.max(0, this.trop - 1); if (n > 134000) this.m.lourd = true; else if (n < 118000) this.m.lourd = false; return this.trop;
  }
  avance(dt) {
    const c = this.m.camera, trop = this.alleger(); for (const h of this.tous) { V.set(h.x, h.y, h.z); h.loinDe = c.position.distanceTo(V) + (this.dedans(h) ? 0 : 50) - (h.plein ? 0.8 : 0); } // assis, un corps se plie beaucoup : c'est là que la forme de loin se déforme le plus. Ils passent devant, à six mètres près
    const rang = (h) => h.loinDe - (h.assis ? 6 : 0), un = this.m.parMetre(1); this.rang = [...this.tous].sort((a, b) => rang(a) - rang(b)); this.rang.forEach((h, i) => { h.plein = i < (this.m.peu ? 1 : PLEINS - trop) && h.loinDe < un / PRES; h.petit = h.loinDe > un / LEGER - (h.petit ? 1.5 : 0); });
    for (const h of this.tous) {                                                                 // qui entre dans l’image y est déjà dans son geste : les fondus en retard sont finis (update(1))
      h.racine.position.set(h.x, h.y, h.z); h.racine.rotation.y = h.cap; const vu = h.vu = this.dedans(h), t0 = h.tg, revient = vu && !h.vuAv; h.vuAv = vu; this.cadence(h, dt); if (h.geste) h.tg += (dt * h.tv) / this.duree(h, h.geste); const maj = vu || !h.lods[0].pose; if (h.membres && maj) rendre(h.membres);
      for (const l of h.lods) { if (maj) { if (revient && l.pose) l.mx.update(1); if (h.membres && l.act) l.act.time = (t0 % 1) * l.act.getClip().duration; l.mx.update(dt); l.pose = true; } for (const o of l.pres) o.visible = h.plein && vu; }
      if (h.tenus.length) { h.racine.updateWorldMatrix(true, true); for (const q of h.tenus) this.outils.suivre(q, h, V, W); }
      if (h.membres) { const g = vu && h.gel?.k > 0.001 ? h.gel : null; if (maj) { garder(h.membres); if (h.loinDe < 34) { animer(h, dt, this.tous, this.evenement); replacer(h, dt); } } if (g?.torsion) tordre(h.membres, g.torsion * g.k); this.prises.suivre(h, t0, h.tg, dt); if (vu && this.signe === h.nom) this.saluer(h, dt); if (g) regarder(h.membres, c.position, g.k, h.cap + g.torsion * g.k, 1.15); }
    }
  }
  // les jambes vont à la vitesse du corps : quand il démarre, s'ajuste d'un pas ou se retourne, les pieds ne patinent plus. Un geste où la main touche quelque chose garde son rythme
  cadence(h, dt) {
    const W0 = PAS[h.geste], x = h.xAv, z = h.zAv, c = h.capAv; h.xAv = h.x; h.zAv = h.z; h.capAv = h.cap; if (!W0 || x === undefined || !(dt > 0) || h.gel || h.touches?.length) return; const dx = h.x - x, dz = h.z - z, v = Math.hypot(dx, dz) / dt; if (v > 5) return;
    const tour = Math.abs(Math.atan2(Math.sin(h.cap - c), Math.cos(h.cap - c))) / dt, sens = dx * Math.sin(h.cap) + dz * Math.cos(h.cap) < -0.3 * v * dt ? -1 : 1, but = sens * Math.max(0.25, Math.min(1.7, Math.hypot(v, 0.16 * tour) / W0)); h.tv += (but - h.tv) * Math.min(1, dt * 14); for (const l of h.lods) if (l.act) l.act.timeScale = h.tv;
  }
  // il lève le bras vers nous et agite la main, deux secondes, puis reprend ; jamais avec un outil ou une charge, ni en pleine prise
  saluer(h, dt) {
    const m = h.membres, pris = (n) => (h.ports || []).some((o) => o.noeud?.endsWith(n)), c0 = !pris("_R") ? "R" : !pris("_L") ? "L" : null, libre = !h.gel && !h.touches?.length && !h.assis && !!c0; h.bonjour = (h.bonjour ?? 1.5) - dt; if (h.bonjour > 0) return;
    if (h.leve === undefined) { h.guette = (h.guette || 0) + dt; if (!libre || (Math.cos(h.cap) > 0.25 && h.guette < 8)) return; h.leve = 0; h.main = c0; } h.leve += dt; const t = h.leve, k = Math.min(1, t / 0.35, (2.3 - t) / 0.4); if (k <= 0 || !libre || c0 !== h.main) { h.leve = undefined; h.guette = 0; h.bonjour = 8; return; }
    const p = k * k * (3 - 2 * k), o = Math.sin(t * 9) * 0.13, s = Math.sin(h.cap), c = Math.cos(h.cap), g = h.main === "R" ? 1 : -1; m[h.main][0].getWorldPosition(W); W.x += -g * c * (0.20 + o) + s * 0.12; W.z += g * s * (0.20 + o) + c * 0.12; W.y += m.long[h.main] * 0.86; tendre(m, h.main, W, p); regarder(m, this.m.camera.position, p * 0.8, h.cap, 0.9);
  }
  dedans(h) { if (h.absent) return false; V.set(h.x, h.y + 1, h.z).project(this.m.camera); return Math.abs(V.x) < 1.35 && Math.abs(V.y) < 1.25; }
}
