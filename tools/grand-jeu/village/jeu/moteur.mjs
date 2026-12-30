// Le moteur du village : l'image, l'ombre du soleil (redessinée seulement quand quelque chose change), l'ombre des habitants, le compteur.
import * as T from "../../chapitre-1/lib/three.mjs"; import { U } from "./lumiere.mjs";
const Q = new URLSearchParams(location.search + (location.hash ? "&" + location.hash.slice(1) : "")); export const options = { pas: Q.has("pas"), points: +(Q.get("points") || 0), etat: Q.get("etat") || "", semaine: +(Q.get("semaine") || 0), vague: +(Q.get("vague") || 0), tour: +(Q.get("tour") || 0), image: Q.has("leger") ? "leger" : Q.get("image") || "", arbre: +(Q.get("arbre") || 0), souvenirs: +(Q.get("souvenirs") || 0) };
const CALME = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)"); export const calme = () => options.calme ?? !!CALME?.matches;      // moins de mouvement demandé : plus de vent, l'eau et le feu très lents
const NIVEAUX = ["leger", "moyen", "fort"], FINESSES = [1.2, 1.5, 2], MORCEAU = 6500, carte = (n) => { const p = new T.DepthTexture(n, n, T.UnsignedIntType); p.compareFunction = 515; p.minFilter = p.magFilter = T.LinearFilter; return new T.WebGLRenderTarget(n, n, { depthTexture: p, depthBuffer: true, generateMipmaps: false }); };
const BIAIS = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Moteur {
  constructor(toile) {
    this.toile = toile; const o = { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: options.pas }, r = (this.rendu = new T.WebGLRenderer({ canvas: toile, context: toile.getContext("webgl2", o) || undefined, ...o, })); r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.info.autoReset = false; r.setClearColor(0x9fc3e6, 1);
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(40, 1, 0.5, 1400); this.boucles = []; this.mesures = {}; this.t = 0;
    this.soleilS = new T.PerspectiveCamera(); this.carteS = carte(2048); this.carteB = carte(2048); this.carteG = carte(1024); U.uOS.value = this.carteS.depthTexture; U.uOG.value = this.carteG.depthTexture; for (const c of [this.carteS, this.carteB, this.carteG]) { r.setRenderTarget(c); r.clear(); } r.setRenderTarget(null); this.aRefaire = true; this.porteurs = []; this.gens = []; this.mobiles = []; this.travail = null;
    addEventListener("resize", () => this.taille()); this.taille();
  }
  // combien de pixels d'écran pour un mètre, à cette distance de la caméra. C'est la taille vue par la personne : ni la largeur de l'écran ni la finesse du dessin n'y changent rien
  parMetre(distance) { return (this.hauteur * this.camera.projectionMatrix.elements[5]) / 2 / Math.max(distance, 0.1); }
  taille() { const l = this.toile.clientWidth || innerWidth, h = this.toile.clientHeight || innerHeight; this.rendu.setPixelRatio(options.points || Math.min(this.finesse ||= FINESSES[1], devicePixelRatio || 1)); this.rendu.setSize(l, h, false); this.hauteur = h; this.camera.aspect = l / h; U.uEcran.value.set(1 / this.toile.width, 1 / this.toile.height); this.camera.updateProjectionMatrix(); }
  // une lumière parallèle : la boîte est posée à la main, vue depuis le soleil
  boite(cam, c, r, prof) {
    const d = U.uSol.value; cam.position.copy(c).addScaledVector(d, prof); cam.up.set(0, 0, 1); cam.lookAt(c); cam.updateMatrixWorld(); const p = 2 * prof; cam.projectionMatrix.set(1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / p, -1, 0, 0, 0, 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); return new T.Matrix4().multiplyMatrices(BIAIS, new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  }
  // l'ombre du soleil change : on la redessine en cachette, un morceau par image, puis on échange. Rien ne saccade.
  refaire(fin, TRANCHE = MORCEAU) {
    const L = []; for (const o of this.porteurs) { if (!o.visible && !o.userData.lot) continue; const l = o.userData.lot, t = o.geometry.index.count / 3; if (!l) { const k = Math.ceil(t / TRANCHE), n = Math.ceil(t / k); for (let i = 0; i < k; i++) L.push({ o, de: i * n * 3, nb: Math.min(n, t - i * n) * 3, t: Math.min(n, t - i * n) }); continue; } const pas = Math.max(1, Math.floor(TRANCHE / t)); for (let i = 0; i < l.n; i += pas) L.push({ o, l, i, k: Math.min(pas, l.n - i), t: t * Math.min(pas, l.n - i) }); }
    const G = []; for (const q of L.sort((a, b) => b.t - a.t)) { const g = G.find((g) => g.t + q.t <= TRANCHE && g.L.length < (TRANCHE > MORCEAU ? 50 : 3) && !g.L.some((x) => x.o === q.o)); if (g) { g.L.push(q); g.t += q.t; } else G.push({ t: q.t, L: [q] }); } this.travail = { G, k: 0, fin, tour: 0 };
  }
  tranche() {
    const w = this.travail, r = this.rendu, C = w.tour ? this.creux : null, cible = C ? C.fond : this.carteB, cam = C ? C.cam : this.soleilS; if (!w.k) { r.setRenderTarget(cible); r.clear(); r.setRenderTarget(null); } const g = w.G[w.k++]; for (const q of g.L) if (q.l) { q.l.A.array.set(q.l.a.subarray(q.i * 4, (q.i + q.k) * 4)); q.l.B.array.set(q.l.b.subarray(q.i * 4, (q.i + q.k) * 4)); q.l.A.needsUpdate = q.l.B.needsUpdate = true; q.o.geometry.instanceCount = q.k; q.o.visible = true; } else q.o.geometry.setDrawRange(q.de, q.nb);
    r.autoClear = false; const lots = g.L.filter((q) => q.l?.haut).map((q) => [q.o, q.o.geometry]); for (const q of g.L) if (q.l?.haut) { q.o.geometry = q.l.geo; q.l.geo.instanceCount = q.k; } this.ombrer(cible, cam, g.L.map((q) => q.o), false); for (const [o, geo] of lots) o.geometry = geo; for (const q of g.L) if (!q.l) q.o.geometry.setDrawRange(0, Infinity); r.autoClear = true; this.retrier?.(); if (w.k < w.G.length) return; if (!C && this.creux) { w.tour = 1; w.k = 0; return; } C?.finir(); [this.carteS, this.carteB] = [this.carteB, this.carteS]; U.uOS.value = this.carteS.depthTexture; this.travail = null; w.fin?.();
  }
  ombrer(cible, cam, liste, vider = true) { const r = this.rendu; for (const o of liste) { const q = o.userData; q.jour = o.material; o.material = q.ombre; if (q.geoOmbre) { q.geoJour = o.geometry; o.geometry = q.geoOmbre; } } this.camOmbre ||= 0; cam.layers.set(3); for (const o of liste) o.layers.enable(3); r.setRenderTarget(cible); if (vider) r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); for (const o of liste) { o.material = o.userData.jour; if (o.userData.geoOmbre) o.geometry = o.userData.geoJour; o.layers.disable(3); } }
  viserSoleil() { U.uOSM.value.copy(this.boite(this.soleilS, new T.Vector3(0, 0, 4), 46, 90)); }
  // la toute première ombre, derrière l'écran d'attente : en plusieurs images, pour ne jamais demander d'un coup plus qu'une image de jeu
  async preparerOmbre() {
    const r = this.rendu; this.scene.updateMatrixWorld(); this.viserSoleil(); this.aRefaire = false; this.refaire(null, 60000); while (this.travail) { r.info.reset(); this.tranche(); const q = { appels: r.info.render.calls, triangles: r.info.render.triangles }; if (!this.premiere || q.triangles > this.premiere.triangles) this.premiere = q; await new Promise((ok) => { const t = setTimeout(ok, 60); requestAnimationFrame(() => { clearTimeout(t); ok(); }); }); }
  }
  dessiner() {
    const r = this.rendu; r.info.reset(); this.scene.updateMatrixWorld(); this.camera.updateMatrixWorld(); const auto = this.scene.matrixWorldAutoUpdate; this.scene.matrixWorldAutoUpdate = false; this.apresMonde?.();
    // une image sur deux pendant ce travail : celle-là garde l'ombre des gens de l'image d'avant, pour ne pas faire les deux à la fois
    const tour = !this.aRefaire && this.travail && (this.demi = !this.demi);
    if (this.aRefaire) { this.viserSoleil(); this.ombrer(this.carteS, this.soleilS, this.porteurs.filter((o) => o.visible)); if (this.creux) { this.ombrer(this.creux.fond, this.creux.cam, this.porteurs.filter((o) => o.visible)); this.creux.finir(); } this.aRefaire = false; }
    else if (tour) this.tranche();
    const fixe = r.info.render.triangles; this.avantTri?.(); const C = this.viseG || new T.Vector3(), R = this.rayonG || 22, y = this.camera.position.y, k = this.peu || y > 16 ? 0 : y > 10 ? 1 : 2, M = this.mobiles.filter((o) => o.visible); for (const o of M) o.userData.choses?.choisir();
    // l'ombre des gens et des choses : les choses ont une forme toute simple pour cela, et seulement celles du rond que l'on regarde
    const g = tour ? [] : [...this.gens.filter((o) => o.visible && (!o.userData.vu || o.userData.vu())), ...M.filter((o) => (!o.userData.vu || o.userData.vu()) && (!o.userData.choses || o.userData.choses.ombrer(k, C, R)))]; if (!tour) U.uOGF.value = g.length ? 1 : 0;
    if (g.length) { this.camG ||= new T.PerspectiveCamera(); U.uOGM.value.copy(this.boite(this.camG, C, R, 40)); for (const o of g) o.userData.part?.(true); this.ombrer(this.carteG, this.camG, g); }
    for (const o of this.gens) o.userData.part?.(false);
    // les faces que la caméra ne voit jamais ne partent pas au dessin (lieu.mjs, tailler)
    const V = this.toutEntier ? [] : (this.taillees || []).filter((o) => !o.userData.entier()); for (const o of V) { o.userData.toute = o.geometry; o.geometry = o.userData.vue; } r.render(this.scene, this.camera); for (const o of V) o.geometry = o.userData.toute; this.scene.matrixWorldAutoUpdate = auto; this.mesures = { appels: r.info.render.calls, triangles: r.info.render.triangles, dontOmbreFixe: fixe }; if (!this.vue1) { this.vue1 = true; if (!this.premiere || this.mesures.triangles > this.premiere.triangles) this.premiere = this.mesures; }
  }
  avance(dt) { this.t += dt; const doux = calme(); U.uTemps.value = this.t * (doux ? 0.25 : 1); U.uVent.value = doux ? 0 : 1; for (const f of this.boucles) f(dt, this.t); }
  image(dt) { this.avance(dt); this.dessiner(); }
  // Trois niveaux d'image. On commence au moyen ; la durée mesurée des images décide, jamais la marque du téléphone. Fort : une image plus fine et toute l'herbe. Léger (uLeger, lumiere.mjs) : des matières plus simples, moins de touffes.
  // Le village garde toujours ses habitants, ses ombres et ses couleurs. Qui est redescendu ne remonte plus : l'image ne change pas sans cesse sous les yeux.
  regler(n, finesse = FINESSES[n]) { this.niveau = n; this.vues = 0; U.uLeger.value = n ? 0 : 1; if (finesse !== this.finesse) { this.finesse = finesse; this.taille(); } this.retrier?.(); }
  soulager(ms) {
    this.lent = (this.lent || 0) * 0.96 + Math.min(ms, 90) * 0.04; this.vues += ms > 100 ? 5 : 1; if (this.vues < 70 || options.points || options.image) return; const n = this.niveau;
    if (n === 2 && this.lent > 20) { this.descendu = true; this.regler(1); } else if (n === 1 && this.lent > 27) { this.descendu = true; this.regler(0); } else if (!n && this.lent > 27 && this.finesse > 0.9) this.regler(0, this.finesse > 1.1 ? 1 : 0.85);
    else if (n === 1 && !this.descendu && this.vues > 240 && this.lent < 17.6 && !(U.uBrume.value.w > 0) && (devicePixelRatio || 1) > FINESSES[1]) this.regler(2);      // quatre secondes sans une image en retard
  }
  // on quitte l'écran : tout s'arrête et la mémoire est rendue
  fermer() { this.fini = true; this.scene.traverse((o) => { o.geometry?.dispose(); const m = o.material; if (m) { for (const q of Object.values(m.uniforms || {})) q.value?.isTexture && q.value.dispose(); m.dispose(); } }); for (const c of [this.carteS, this.carteB, this.carteG]) { c.depthTexture.dispose(); c.dispose(); } this.creux?.fermer(); this.rendu.dispose(); this.rendu.forceContextLoss(); }
  demarrer() { this.regler(options.image ? Math.max(0, NIVEAUX.indexOf(options.image)) : 1); if (options.pas) return; let av = performance.now(); const tour = (t) => { if (this.fini) return; requestAnimationFrame(tour); const ms = t - av; if (ms < 10) return; av = t; if (document.hidden || this.pause) return; if (ms < 3000) this.soulager(ms); this.image(Math.min(ms / 1000, 0.1)); }; requestAnimationFrame(tour); }
}
