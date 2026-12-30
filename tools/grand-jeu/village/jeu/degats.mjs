// Les bâtiments que la finition visuelle a dessinés abîmés, puis ravagés (nom-N-degats.glb, eclats.mjs, « degats » de places.mjs) : au premier coup, des planches partent et le toit s'ouvre ; si l'on s'acharne, il s'effondre. Des morceaux volent jusqu'à leur place par terre. Réparer remet les pièces une à une.
// Un seul dessin de plus pour tout le village (Gravats), et seulement tant qu'il est abîmé.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { degats } from "./places.mjs"; import { ECLATS } from "./eclats.mjs"; import { FICHES } from "./batiments.mjs"; import { modele } from "./charge.mjs";
const SORTE = ["pierre", "bois", "pierre", "bois", "paille", "toile"], LIGNES = 6, V3 = T.Vector3, G = 13, UN = new V3(1, 1, 1), PAS = 20;
export const eclats = (n, niveau) => ECLATS[FICHES[n].fichier]?.[niveau];
export class Degats {
  // la forme se télécharge pendant qu'on lit la fiche de l'attaque : une douzaine à une quarantaine de Ko
  static async lire(n, niveau) {
    const g = await modele(`${FICHES[n].fichier}-${niveau}-degats`); g.scene.updateMatrixWorld(true); let x = null; g.scene.traverse((o) => { if (o.isMesh) x = o; }); const geo = x.geometry, a = geo.attributes.uv, U = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { U[i * 2] = a.getX(i) * 24; U[i * 2 + 1] = a.getY(i) * 24; }
    geo.setAttribute("uv", new T.BufferAttribute(U, 2)); return { geo, place: x.matrixWorld.clone() };
  }
  constructor(jeu, n, s, { geo, place }) {
    this.jeu = jeu; this.n = n; this.la = s.la; this.repos = s.la.position.clone(); this.place = place; this.E = eclats(n, s.niveau); this.etat = 0; this.vols = []; this.dec = new V3(); this.d = new Float32Array(LIGNES * 12); this.o = new T.Mesh(geo); this.avec = jeu.metiers.ouvrages?.la[n]?.vit?.morceaux || []; this.poser();
    this.matieres(); // de quoi il est fait
    // le milieu de ce qui cède en premier : c'est là qu'ils frappent, et que l'on regarde
    const e1 = Math.min(...this.E.map((q) => q.etat)), P = this.E.filter((q) => q.etat === e1); this.vise = [0, 1, 2].map((k) => P.reduce((a, q) => a + q.de[k], 0) / P.length);
  }
  // les pièces à leur place par terre ; M : le chemin d'un morceau qui vole
  poser(i = -1, M) { const A = this.A ||= new T.Matrix4(); for (let k = i < 0 ? 0 : i; k < (i < 0 ? LIGNES : i + 1); k++) { A.copy(this.place); if (M && k === i) A.premultiply(M); const e = A.elements, D = this.dec; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.d[k * 12 + r * 4 + c] = e[c * 4 + r] + (c === 3 ? D.getComponent(r) : 0); } this.tas?.toucher(); }
  // « degats » écrit une nouvelle liste de triangles à chaque fois : on la recopie toujours au même endroit de la mémoire de l'écran
  montrer(etat, refait = 0) {
    this.etat = etat; this.tas?.changer(); for (const o of [this.la, this.o, ...this.avec]) { degats(o, etat, refait); o.traverse((x) => { const D = x.userData.degats, g = x.geometry; if (!D?.un || g.index === D.sain || g.index === x.userData.liste) return; const q = g.index, t = (x.userData.liste ||= new T.BufferAttribute(new q.array.constructor(D.sain.array.length), 1)); t.array.set(q.array); t.count = q.count; t.needsUpdate = true; g.setIndex(t); }); }
  }
  // tombe : la part de chaque matière dans ce qui cède ; toit, la plus grande ; mur : ce que l'on frappe, sous 1,60 m
  matieres() {
    degats(this.la, 0); const D = this.la.userData.degats, g = this.la.geometry, A = g.attributes.position, S = g.attributes._m, H = {}, B = {}, p = [new V3(), new V3(), new V3()]; this.tombe = { bois: 1 }; this.toit = this.mur = "bois"; if (!D?.un) return; const I = D.sain.array, M = this.la.matrixWorld, sol = this.jeu.ch.sol(this.jeu.l.sites[this.n].x, this.jeu.l.sites[this.n].z); this.la.updateWorldMatrix(true, false);
    for (let i = 0; i < D.c.length; i++) { p.forEach((v, k) => v.fromBufferAttribute(A, I[i * 3 + k]).applyMatrix4(M)); const m = SORTE[Math.floor((Math.round(S.getX(I[i * 3]) * 255) + 1) / 16)], y = p[0].y - sol; if (!m || !(D.c[i] || y < 1.6)) continue; const a = p[1].sub(p[0]).cross(p[2].sub(p[0])).length(); if (D.c[i]) H[m] = (H[m] || 0) + a; if (y < 1.6) B[m] = (B[m] || 0) + a; }
    const tout = Object.values(H).reduce((a, b) => a + b, 0), grand = (O) => Object.keys(O).sort((a, b) => O[b] - O[a])[0] || "bois"; if (tout) this.tombe = Object.fromEntries(Object.entries(H).map(([k, a]) => [k, a / tout])); this.toit = grand(H); this.mur = grand(B); if (this.mur === "toile") this.mur = "bois";
  }
  // les triangles du bâtiment, dans le village, et s'ils tombent à cet état : pour savoir ce qui n'est plus posé sur rien (ouvrages.mjs)
  tombent(etat) { const D = this.la.userData.degats, g = this.la.geometry, A = g.attributes.position, L_ = []; if (!D?.un) return L_; const I = D.sain.array, v = new V3(); this.la.updateWorldMatrix(true, false); for (let i = 0; i < D.c.length; i++) { const b = new T.Box3(); for (let k = 0; k < 3; k++) b.expandByPoint(v.fromBufferAttribute(A, I[i * 3 + k]).applyMatrix4(this.la.matrixWorld)); b.tombe = D.c[i] > 0 && D.c[i] <= etat; L_.push(b); } return L_; }
  // un coup : le bâtiment passe à cet état, et ce qui cède vole jusqu'à terre. vite : on ne regarde pas, tout est déjà par terre
  frapper(etat, vite) {
    const av = this.etat; if (etat <= av) return []; this.montrer(etat); const L_ = this.E.filter((q) => q.etat > av && q.etat <= etat); if (vite) { this.vols = []; this.poser(); return L_; }
    for (const q of L_) { const vy = 2.6 + Math.random() * 1.6, h = Math.max(0.1, q.de[1] - q.vers[1]), v = { q, t: 0, vy, d: (vy + Math.sqrt(vy * vy + 2 * G * h)) / G, axe: new V3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(), a: (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 2.6), M: new T.Matrix4(), Q: new T.Quaternion() }; this.vols.push(v); this.voler(v); } return L_;
  }
  voler(v) { const { de, vers, piece } = v.q, u = Math.min(1, v.t / v.d), p = new V3(de[0] + (vers[0] - de[0]) * u, u < 1 ? de[1] + v.vy * v.t - (G * v.t * v.t) / 2 : vers[1], de[2] + (vers[2] - de[2]) * u); v.M.compose(p, v.Q.setFromAxisAngle(v.axe, v.a * (1 - u)), UN).multiply(new T.Matrix4().makeTranslation(-vers[0], -vers[1], -vers[2])); this.poser(piece, v.M); return u >= 1; }
  // k, de 0 à 1 : où en est la réparation. Le toit que les habitants ont seulement bouché est entier : ses vieilles planches sont peintes (toits.mjs)
  refaire(k) { const q = Math.round(k * PAS) / PAS; if (q === this.q && this.etat) return; this.q = q; q >= 1 ? this.montrer(0) : this.montrer(this.etat || 2, q); }
  guerir() { this.vols = []; this.poser(); this.q = null; this.montrer(0); }
  avance(dt) {
    const p = this.la.position, D = this.dec; if (this.etat && (Math.abs(p.x - this.repos.x - D.x) > 1e-4 || Math.abs(p.z - this.repos.z - D.z) > 1e-4)) { D.subVectors(p, this.repos); this.poser(); for (const v of this.vols) this.voler(v); }
    if (this.vols.length) this.vols = this.vols.filter((v) => { v.t += dt; if (!this.voler(v)) return true; const [x, y, z] = v.q.vers; this.jeu.pou.souffler(x, y, z, { n: 3, r: 0.5, t: 0.9, v: 0.8, ton: [0.44, 0.38, 0.30] }); return false; });
  }
  fermer() { this.montrer(0); this.o.geometry.dispose(); }
}
// Tous les morceaux du village en un seul dessin : une forme pour tous les bâtiments, une liste de triangles que l'on recompose quand un bâtiment change ou sort de l'image.
export class Gravats {
  constructor(jeu) { this.jeu = jeu; this.L = []; this.cone = new T.Frustum(); this.M = new T.Matrix4(); }
  // les bâtiments prêts à céder ont changé : on refait la forme commune
  fondre(L_) {
    if (L_.length === this.L.length && L_.every((c, i) => c === this.L[i])) return; this.vider(); this.L = L_; if (!L_.length) return; const { m, l } = this.jeu, N = L_.reduce((a, c) => a + c.o.geometry.attributes.position.count, 0), nb = L_.reduce((a, c) => a + c.o.geometry.index.count, 0), un = L_[0].o.geometry.attributes, geo = new T.BufferGeometry(), ombre = new T.BufferGeometry(); let de = 0;
    for (const k of ["position", "normal", "uv", "_t", "_m"]) { const a = un[k], pareil = L_.every((c) => { const b = c.o.geometry.attributes[k]; return b.array.constructor === a.array.constructor && b.itemSize === a.itemSize && b.normalized === a.normalized && !b.isInterleavedBufferAttribute; }), A = new (pareil ? a.array.constructor : Float32Array)(N * a.itemSize); let i = 0; for (const c of L_) { const b = c.o.geometry.attributes[k]; if (pareil) { A.set(b.array, i); i += b.array.length; } else for (let j = 0; j < b.count; j++) for (let q = 0; q < a.itemSize; q++) A[i++] = b.getComponent(j, q); } geo.setAttribute(k, new T.BufferAttribute(A, a.itemSize, pareil && a.normalized)); }
    const O = new Float32Array(N), D = new Float32Array(L_.length * LIGNES * 12); L_.forEach((c, r) => { const p = c.o.geometry.attributes._piece; c.de = de; for (let j = 0; j < p.count; j++) O[de + j] = Math.round(p.getX(j)) + r * LIGNES; de += p.count; const d = D.subarray(r * LIGNES * 12, (r + 1) * LIGNES * 12); d.set(c.d); c.d = d; c.tas = this; const g = c.o.geometry; g.boundingSphere || g.computeBoundingSphere(); c.boule = g.boundingSphere.clone().applyMatrix4(c.place); c.boule.radius += 2; });
    geo.setAttribute("_o", new T.BufferAttribute(O, 1)); for (const k in geo.attributes) ombre.setAttribute(k, geo.attributes[k]); for (const g of [geo, ombre]) { g.setIndex(new T.BufferAttribute(new Uint32Array(nb), 1)); g.index.count = 0; } this.tex = new T.DataTexture(D, 3, L_.length * LIGNES, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; const u = { value: this.tex };
    // le dessin, et celui de son ombre : l'ombre du soleil garde tout, même ce qui est hors de l'image
    this.o = new T.Mesh(geo, L.choses(l.im, u)); this.os = new T.Mesh(ombre, this.o.material); this.os.userData.ombre = L.profondeur.choses(u); this.os.layers.set(31); for (const o of [this.o, this.os]) { o.frustumCulled = false; o.visible = false; m.scene.add(o); } m.porteurs.push(this.os); this.cle = ""; this.change = true;
  }
  toucher() { this.tex.needsUpdate = true; }
  changer() { this.change = true; }
  composer(o, L_) { const I = o.geometry.index; let n = 0; for (const c of L_) { const q = c.o.geometry.index, A = q.array; for (let i = 0; i < q.count; i++) I.array[n++] = A[i] + c.de; } I.count = n; I.clearUpdateRanges(); I.addUpdateRange(0, n); I.needsUpdate = true; o.visible = n > 0; }
  avance() {
    if (!this.o) return; const c = this.jeu.m.camera; this.cone.setFromProjectionMatrix(this.M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const la = this.L.filter((q) => q.etat), vus = la.filter((q) => this.cone.intersectsSphere(q.boule)), cle = vus.map((q) => q.de).join(); if (this.change) this.composer(this.os, la); if (this.change || cle !== this.cle) this.composer(this.o, vus); this.cle = cle; this.change = false;
  }
  vider() { if (!this.o) return; const P = this.jeu.m.porteurs, i = P.indexOf(this.os); if (i >= 0) P.splice(i, 1); for (const o of [this.o, this.os]) { o.removeFromParent(); o.geometry.dispose(); } this.o.material.dispose(); this.os.userData.ombre.dispose(); this.tex.dispose(); this.o = this.os = null; }
}
