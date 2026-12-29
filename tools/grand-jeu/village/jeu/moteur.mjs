// Le moteur du village : l'image, l'ombre du soleil (redessinée seulement quand quelque chose change), l'ombre des habitants, le compteur.
import * as T from "../../chapitre-1/lib/three.mjs"; import { U } from "./lumiere.mjs";
const Q = new URLSearchParams(location.search + (location.hash ? "&" + location.hash.slice(1) : "")); export const options = { pas: Q.has("pas"), points: +(Q.get("points") || 0), etat: Q.get("etat") || "" };
const carte = (n) => { const p = new T.DepthTexture(n, n, T.UnsignedIntType); p.compareFunction = 515; p.minFilter = p.magFilter = T.LinearFilter; return new T.WebGLRenderTarget(n, n, { depthTexture: p, depthBuffer: true, generateMipmaps: false }); };
const BIAIS = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Moteur {
  constructor(toile) {
    this.toile = toile; const r = (this.rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: options.pas })); r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.info.autoReset = false; r.setClearColor(0x9fc3e6, 1);
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(40, 1, 0.5, 1400); this.boucles = []; this.mesures = {}; this.t = 0;
    this.soleilS = new T.PerspectiveCamera(); this.carteS = carte(2048); this.carteG = carte(1024); U.uOS.value = this.carteS.depthTexture; U.uOG.value = this.carteG.depthTexture; for (const c of [this.carteS, this.carteG]) { r.setRenderTarget(c); r.clear(); } r.setRenderTarget(null); this.aRefaire = true; this.porteurs = []; this.gens = [];
    addEventListener("resize", () => this.taille()); this.taille();
  }
  taille() { const l = this.toile.clientWidth || innerWidth, h = this.toile.clientHeight || innerHeight; this.rendu.setPixelRatio(options.points || Math.min(1.5, devicePixelRatio || 1)); this.rendu.setSize(l, h, false); this.camera.aspect = l / h; this.camera.updateProjectionMatrix(); }
  // une lumière parallèle : la boîte est posée à la main, vue depuis le soleil
  boite(cam, c, r, prof) {
    const d = U.uSol.value; cam.position.copy(c).addScaledVector(d, prof); cam.up.set(0, 0, 1); cam.lookAt(c); cam.updateMatrixWorld(); const p = 2 * prof; cam.projectionMatrix.set(1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / p, -1, 0, 0, 0, 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); return new T.Matrix4().multiplyMatrices(BIAIS, new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  }
  ombrer(cible, cam, liste) { const r = this.rendu; for (const o of liste) { o.userData.jour = o.material; o.material = o.userData.ombre; } this.camOmbre ||= 0; cam.layers.set(3); for (const o of liste) o.layers.enable(3); r.setRenderTarget(cible); r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); for (const o of liste) { o.material = o.userData.jour; o.layers.disable(3); } }
  dessiner() {
    const r = this.rendu; r.info.reset(); this.scene.updateMatrixWorld(); this.camera.updateMatrixWorld(); const auto = this.scene.matrixWorldAutoUpdate; this.scene.matrixWorldAutoUpdate = false;
    if (this.aRefaire) { U.uOSM.value.copy(this.boite(this.soleilS, new T.Vector3(0, 0, 4), 46, 90)); this.ombrer(this.carteS, this.soleilS, this.porteurs.filter((o) => o.visible)); this.aRefaire = false; }
    const fixe = r.info.render.triangles; this.avantTri?.(); const g = this.gens.filter((o) => o.visible); U.uOGF.value = g.length ? 1 : 0;
    if (g.length) { this.camG ||= new T.PerspectiveCamera(); U.uOGM.value.copy(this.boite(this.camG, this.viseG || new T.Vector3(), this.rayonG || 22, 40)); this.ombrer(this.carteG, this.camG, g); }
    r.render(this.scene, this.camera); this.scene.matrixWorldAutoUpdate = auto; this.mesures = { appels: r.info.render.calls, triangles: r.info.render.triangles, dontOmbreFixe: fixe };
  }
  avance(dt) { this.t += dt; U.uTemps.value = this.t; for (const f of this.boucles) f(dt, this.t); }
  image(dt) { this.avance(dt); this.dessiner(); }
  demarrer() { if (options.pas) return; let av = performance.now(); const tour = (t) => { requestAnimationFrame(tour); const ms = t - av; if (ms < 10 || document.hidden) return; av = t; this.image(Math.min(ms / 1000, 0.1)); }; requestAnimationFrame(tour); }
}
