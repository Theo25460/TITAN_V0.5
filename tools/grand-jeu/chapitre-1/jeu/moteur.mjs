// Le moteur : l'image, l'ombre du feu, la qualité qui suit le téléphone, le compteur.
import * as T from "../lib/three.mjs";
import { U, profondeur, qualiteMatieres } from "./lumiere.mjs";

const Q = new URLSearchParams(location.search + (location.hash ? "&" + location.hash.slice(1) : ""));   // l'adresse d'une page privée ne garde que ce qui suit le #
export const options = { ips: Q.has("ips"), qualite: Q.has("qualite") ? +Q.get("qualite") : null, pas: Q.has("pas"), aller: Q.get("aller") || Q.get("acte"), vite: +(Q.get("vite") || 1) };

// du plus léger au plus beau : on démarre en bas, on ne monte que si le téléphone suit
export const NIVEAUX = [
  { nom: "léger", points: 0.75, relief: false, ombres: false, ombre: 256, herbe: 0.25 },
  { nom: "simple", points: 1.0, relief: false, ombres: true, ombre: 256, herbe: 0.45 },
  { nom: "moyen", points: 1.25, relief: true, ombres: true, ombre: 384, herbe: 0.7 },
  { nom: "beau", points: 1.5, relief: true, ombres: true, ombre: 512, herbe: 0.65 },
];

export class Moteur {
  constructor(toile) {
    this.toile = toile;
    const r = (this.rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: options.pas }));
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.info.autoReset = false; r.setClearColor(0x05080f, 1);
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(50, 1, 0.08, 900);
    this.scene.matrixWorldAutoUpdate = true;
    // l'ombre du feu : une petite carte, vue depuis la flamme, où l'on ne dessine que les personnages
    this.oeilFeu = new T.PerspectiveCamera(105, 1, 0.12, 14); this.oeilFeu.layers.set(1); this.viseOmbre = new T.Vector3(-1, 0.8, -0.7);
    this.niveau = options.qualite ?? 1; this.plafond = NIVEAUX.length - 1; this.temps = []; this.surNiveau = [];
    this.ips = 0; this.dernier = 0; this.mesures = { appels: 0, triangles: 0 };
    this.boucles = []; this.gens = []; this.temps0 = 0; this.pause = false;
    addEventListener("resize", () => this.taille());
    // le téléphone reprend parfois l'image pour lui : on s'arrête proprement, et on repart quand il la rend
    toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.perdu = true; }); toile.addEventListener("webglcontextrestored", () => { this.perdu = false; this.appliquer(); });
    this.appliquer();
  }
  appliquer() {
    const q = NIVEAUX[this.niveau]; qualiteMatieres(q);
    if (!this.carteOmbre || this.carteOmbre.width !== q.ombre) {
      this.carteOmbre?.dispose();
      const p = new T.DepthTexture(q.ombre, q.ombre, T.UnsignedIntType); p.minFilter = p.magFilter = T.NearestFilter;
      this.carteOmbre = new T.WebGLRenderTarget(q.ombre, q.ombre, { depthTexture: p, depthBuffer: true, generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
      U.uOmbre.value = p;
    }
    for (const f of this.surNiveau) f(q); this.taille();
  }
  taille() {
    const l = this.toile.clientWidth || innerWidth, h = this.toile.clientHeight || innerHeight, q = NIVEAUX[this.niveau];
    this.rendu.setPixelRatio(Math.min(q.points, devicePixelRatio || 1, 1.5)); this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h; this.camera.updateProjectionMatrix(); this.format = l / h;
  }
  dessiner() {
    const { rendu: r, scene: s, camera: c } = this; r.info.reset();
    s.updateMatrixWorld(); c.updateMatrixWorld(); s.matrixWorldAutoUpdate = false;
    this.trier(); if (U.uOmbreF.value > 0.01 && NIVEAUX[this.niveau].ombres && c.position.distanceToSquared(U.uFeu.value) < 200) {
      const o = this.oeilFeu; o.position.copy(U.uFeu.value); o.lookAt(this.viseOmbre); o.updateMatrixWorld(); o.updateProjectionMatrix();
      U.uOmbreM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(o.projectionMatrix).multiply(o.matrixWorldInverse);
      s.overrideMaterial = profondeur; r.setRenderTarget(this.carteOmbre); r.clear(); r.render(s, o); r.setRenderTarget(null); s.overrideMaterial = null;
    }
    r.render(s, c); s.matrixWorldAutoUpdate = true;
    this.mesures.appels = r.info.render.calls; this.mesures.triangles = r.info.render.triangles;
  }
  // les personnages hors de l'image ne se dessinent pas ; loin du feu, ils n'y portent plus d'ombre
  trier() {
    const V = (this.cone ||= new T.Frustum()), B = (this.boule ||= new T.Sphere()); V.setFromProjectionMatrix((this.mx ||= new T.Matrix4()).multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    for (const g of this.gens) { B.center.copy(g.racine.position).y += g.milieu; B.radius = g.rayon; const vu = V.intersectsSphere(B), pres = g.racine.position.distanceToSquared(U.uFeu.value) < 30; if (g.vu === vu && g.pres === pres) continue; g.vu = vu; g.pres = pres; g.racine.traverse((o) => { if (!o.isMesh) return; vu ? o.layers.enable(0) : o.layers.disable(0); pres && o.userData.ombre ? o.layers.enable(1) : o.layers.disable(1); }); }
  }
  avance(dt) { this.t = (this.t || 0) + dt; U.uTemps.value = this.t; for (const f of this.boucles) f(dt, this.t); }
  image(dt) { this.avance(dt); this.dessiner(); }
  // la qualité monte après deux secondes fluides, descend après une demi-seconde lente, et ne remonte plus au-dessus d'un niveau qui a échoué
  piloter(ms) {
    if (options.qualite !== null || ms > 250) return;
    this.temps.push(ms); if (this.temps.length < 45) return;
    const t = [...this.temps].sort((a, b) => a - b), m = t[Math.floor(t.length * 0.6)]; this.temps.length = 0;
    this.bons = m < 19 ? (this.bons || 0) + 1 : 0;
    // trente images pile, sans un écart : c'est l'économie d'énergie du téléphone, pas une faiblesse
    const bride = m > 32 && m < 34.5 && t[Math.floor(t.length * 0.9)] < 36 && t[Math.floor(t.length * 0.1)] > 30;
    if (m > 27 && !bride && this.niveau > 0) { this.plafond = this.niveau - 1; this.niveau--; this.appliquer(); }
    else if (this.bons >= 3 && this.niveau < this.plafond) this.monte = true;   // on monte au prochain changement de plan : jamais d'à-coup en marchant
  }
  coupe() { if (!this.monte || options.qualite !== null) return; this.monte = false; this.bons = 0; this.temps.length = 0; if (this.niveau < this.plafond) { this.niveau++; this.appliquer(); } }
  demarrer() {
    if (options.pas) return;
    let av = performance.now(), n = 0, t1 = av;
    const tour = (t) => {
      requestAnimationFrame(tour); if (document.hidden || this.pause || this.perdu) { av = t; return; }
      const ms = t - av; if (ms < 10) return;   // un écran à 120 images par seconde en reçoit 60 : la batterie d’abord
      av = t; this.piloter(ms);
      this.image(Math.min(ms / 1000, 0.1) * options.vite); n++;
      if (t - t1 > 500) { this.ips = (n * 1000) / (t - t1); n = 0; t1 = t; this.surIps?.(this); }
    };
    requestAnimationFrame(tour);
  }
}
