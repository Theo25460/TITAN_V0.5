// Le moteur du village : l'image, l'ombre du soleil (redessinée seulement quand quelque chose change), l'ombre des habitants, le compteur.
import * as T from "../../chapitre-1/lib/three.mjs"; import { U } from "./lumiere.mjs";
const Q = new URLSearchParams(location.search + (location.hash ? "&" + location.hash.slice(1) : "")); export const options = { pas: Q.has("pas"), points: +(Q.get("points") || 0), etat: Q.get("etat") || "", semaine: +(Q.get("semaine") || 0), vague: +(Q.get("vague") || 0), tour: +(Q.get("tour") || 0), leger: Q.has("leger"), arbre: +(Q.get("arbre") || 0), souvenirs: +(Q.get("souvenirs") || 0) };
const TRANCHE = 6500, carte = (n) => { const p = new T.DepthTexture(n, n, T.UnsignedIntType); p.compareFunction = 515; p.minFilter = p.magFilter = T.LinearFilter; return new T.WebGLRenderTarget(n, n, { depthTexture: p, depthBuffer: true, generateMipmaps: false }); };
const BIAIS = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Moteur {
  constructor(toile) {
    this.toile = toile; const r = (this.rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: options.pas })); r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.info.autoReset = false; r.setClearColor(0x9fc3e6, 1);
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(40, 1, 0.5, 1400); this.boucles = []; this.mesures = {}; this.t = 0;
    this.soleilS = new T.PerspectiveCamera(); this.carteS = carte(2048); this.carteB = carte(2048); this.carteG = carte(1024); U.uOS.value = this.carteS.depthTexture; U.uOG.value = this.carteG.depthTexture; for (const c of [this.carteS, this.carteB, this.carteG]) { r.setRenderTarget(c); r.clear(); } r.setRenderTarget(null); this.aRefaire = true; this.porteurs = []; this.gens = []; this.mobiles = []; this.travail = null;
    addEventListener("resize", () => this.taille()); this.taille();
  }
  taille() { const l = this.toile.clientWidth || innerWidth, h = this.toile.clientHeight || innerHeight; this.rendu.setPixelRatio(options.points || Math.min(this.finesse ||= 1.5, devicePixelRatio || 1)); this.rendu.setSize(l, h, false); this.camera.aspect = l / h; this.camera.updateProjectionMatrix(); }
  // une lumière parallèle : la boîte est posée à la main, vue depuis le soleil
  boite(cam, c, r, prof) {
    const d = U.uSol.value; cam.position.copy(c).addScaledVector(d, prof); cam.up.set(0, 0, 1); cam.lookAt(c); cam.updateMatrixWorld(); const p = 2 * prof; cam.projectionMatrix.set(1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / p, -1, 0, 0, 0, 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); return new T.Matrix4().multiplyMatrices(BIAIS, new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  }
  // l'ombre du soleil change : on la redessine en cachette, un morceau par image, puis on échange. Rien ne saccade.
  refaire(fin) {
    const L = []; for (const o of this.porteurs) { if (!o.visible && !o.userData.lot) continue; const l = o.userData.lot, t = o.geometry.index.count / 3; if (!l) { const k = Math.ceil(t / TRANCHE), n = Math.ceil(t / k); for (let i = 0; i < k; i++) L.push({ o, de: i * n * 3, nb: Math.min(n, t - i * n) * 3, t: Math.min(n, t - i * n) }); continue; } const pas = Math.max(1, Math.floor(TRANCHE / t)); for (let i = 0; i < l.n; i += pas) L.push({ o, l, i, k: Math.min(pas, l.n - i), t: t * Math.min(pas, l.n - i) }); }
    const G = []; for (const q of L.sort((a, b) => b.t - a.t)) { const g = G.find((g) => g.t + q.t <= TRANCHE && g.L.length < 3 && !g.L.some((x) => x.o === q.o)); if (g) { g.L.push(q); g.t += q.t; } else G.push({ t: q.t, L: [q] }); } this.travail = { G, k: 0, fin };
  }
  tranche() {
    const w = this.travail, r = this.rendu; if (!w.k) { r.setRenderTarget(this.carteB); r.clear(); r.setRenderTarget(null); } const g = w.G[w.k++]; for (const q of g.L) if (q.l) { q.l.A.array.set(q.l.a.subarray(q.i * 4, (q.i + q.k) * 4)); q.l.B.array.set(q.l.b.subarray(q.i * 4, (q.i + q.k) * 4)); q.l.A.needsUpdate = q.l.B.needsUpdate = true; q.o.geometry.instanceCount = q.k; q.o.visible = true; } else q.o.geometry.setDrawRange(q.de, q.nb);
    r.autoClear = false; const lots = g.L.filter((q) => q.l?.haut).map((q) => [q.o, q.o.geometry]); for (const q of g.L) if (q.l?.haut) { q.o.geometry = q.l.geo; q.l.geo.instanceCount = q.k; } this.ombrer(this.carteB, this.soleilS, g.L.map((q) => q.o), false); for (const [o, geo] of lots) o.geometry = geo; for (const q of g.L) if (!q.l) q.o.geometry.setDrawRange(0, Infinity); r.autoClear = true; this.retrier?.(); if (w.k < w.G.length) return; [this.carteS, this.carteB] = [this.carteB, this.carteS]; U.uOS.value = this.carteS.depthTexture; this.travail = null; w.fin?.();
  }
  ombrer(cible, cam, liste, vider = true) { const r = this.rendu; for (const o of liste) { o.userData.jour = o.material; o.material = o.userData.ombre; } this.camOmbre ||= 0; cam.layers.set(3); for (const o of liste) o.layers.enable(3); r.setRenderTarget(cible); if (vider) r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); for (const o of liste) { o.material = o.userData.jour; o.layers.disable(3); } }
  dessiner() {
    const r = this.rendu; r.info.reset(); this.scene.updateMatrixWorld(); this.camera.updateMatrixWorld(); const auto = this.scene.matrixWorldAutoUpdate; this.scene.matrixWorldAutoUpdate = false; this.apresMonde?.();
    // une image sur deux pendant ce travail : celle-là garde l'ombre des gens de l'image d'avant, pour ne pas faire les deux à la fois
    const tour = !this.aRefaire && this.travail && (this.demi = !this.demi);
    if (this.aRefaire) { U.uOSM.value.copy(this.boite(this.soleilS, new T.Vector3(0, 0, 4), 46, 90)); this.ombrer(this.carteS, this.soleilS, this.porteurs.filter((o) => o.visible)); this.aRefaire = false; }
    else if (tour) this.tranche();
    const fixe = r.info.render.triangles; this.avantTri?.(); const g = tour ? [] : [...this.gens, ...this.mobiles].filter((o) => o.visible && (!o.userData.vu || o.userData.vu())); if (!tour) U.uOGF.value = g.length ? 1 : 0;
    if (g.length) { this.camG ||= new T.PerspectiveCamera(); U.uOGM.value.copy(this.boite(this.camG, this.viseG || new T.Vector3(), this.rayonG || 22, 40)); const y = this.camera.position.y, k = this.peu || y > 16 ? 0 : y > 10 ? 1 : 2, t = g.filter((o) => o.userData.tailles); for (const o of t) o.geometry.setDrawRange(0, o.userData.tailles[k]); for (const o of g) o.userData.part?.(true); this.ombrer(this.carteG, this.camG, g); for (const o of t) o.geometry.setDrawRange(0, o.userData.tailles[2]); }
    for (const o of this.gens) o.userData.part?.(false);
    // vu de haut, un objet plus petit qu'un avant-bras ne se distingue plus : on ne le dessine pas
    const petits = this.camera.position.y > 19 ? this.mobiles.filter((o) => o.visible && o.userData.tailles) : []; for (const o of petits) o.geometry.setDrawRange(0, o.userData.tailles[1]);
    r.render(this.scene, this.camera); for (const o of petits) o.geometry.setDrawRange(0, o.userData.tailles[2]); this.scene.matrixWorldAutoUpdate = auto; this.mesures = { appels: r.info.render.calls, triangles: r.info.render.triangles, dontOmbreFixe: fixe };
  }
  avance(dt) { this.t += dt; U.uTemps.value = this.t; for (const f of this.boucles) f(dt, this.t); }
  image(dt) { this.avance(dt); this.dessiner(); }
  // un téléphone qui peine reçoit d'abord un brouillard plus simple (lumiere.mjs, uLeger), puis une image un peu moins fine, une fois pour toutes ; le village garde ses habitants et ses ombres
  soulager(ms) { this.lent = (this.lent || 0) * 0.96 + Math.min(ms, 90) * 0.04; if (++this.vues < 70 || this.lent < 27 || this.finesse <= 0.9 || options.points) return; this.vues = 0; if (U.uBrume.value.w > 0 && !U.uLeger.value) { U.uLeger.value = 1; return; } this.finesse = this.finesse > 1.3 ? 1.2 : this.finesse > 1.1 ? 1 : 0.85; this.taille(); }
  // on quitte l'écran : tout s'arrête et la mémoire est rendue
  fermer() { this.fini = true; this.scene.traverse((o) => { o.geometry?.dispose(); const m = o.material; if (m) { for (const q of Object.values(m.uniforms || {})) q.value?.isTexture && q.value.dispose(); m.dispose(); } }); for (const c of [this.carteS, this.carteB, this.carteG]) { c.depthTexture.dispose(); c.dispose(); } this.rendu.dispose(); this.rendu.forceContextLoss(); }
  demarrer() { this.vues = 0; U.uLeger.value = options.leger ? 1 : 0; if (options.pas) return; let av = performance.now(); const tour = (t) => { if (this.fini) return; requestAnimationFrame(tour); const ms = t - av; if (ms < 10) return; av = t; if (document.hidden || this.pause) return; if (ms < 400) this.soulager(ms); this.image(Math.min(ms / 1000, 0.1)); }; requestAnimationFrame(tour); }
}
