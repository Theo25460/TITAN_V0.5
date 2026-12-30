// Toute la foule en un seul dessin : les habitants vus de loin, et l'ombre de tous. Les os de chacun sont rangés dans une petite image, une ligne par personne ;
// leurs habits dans une grande image, une case par personne. Une personne de plus ne coûte que ses triangles.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import * as HB from "./habits.mjs";
const OS = 28, GENS = 16, CASE = 256, RANGS = 4, PLACE = 3600, FACES = 2400, M = new T.Matrix4(), V = new T.Vector3();
export class Foule {
  constructor(m) {
    this.m = m; this.L = []; this.cle = ""; this.os = new Float32Array(OS * 16 * GENS); this.tex = new T.DataTexture(this.os, OS * 4, GENS, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; this.habits = new T.WebGLRenderTarget(CASE * RANGS, CASE * RANGS, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
    const g = (this.geo = new T.BufferGeometry()), n = PLACE * GENS; for (const [nom, A, k, norme] of [["position", Float32Array, 3, false], ["normal", Int8Array, 4, true], ["aTeinte", Uint16Array, 4, true], ["aOs", Uint8Array, 4, false], ["aPoids", Uint8Array, 4, true], ["aQui", Uint8Array, 1, false], ["aMatiere", Uint8Array, 4, true]]) g.setAttribute(nom, new T.BufferAttribute(new A(n * k), k, norme)); const ix = new T.BufferAttribute(new Uint32Array(FACES * 3 * GENS), 1); ix.setUsage(35048); g.setIndex(ix);
    const o = (this.o = new T.Mesh(g, HB.foule(this.habits.texture, this.tex))); o.frustumCulled = false; o.userData.ombre = L.profondeur.foule(L.u(this.tex)); o.userData.vu = () => this.nO > 0; o.userData.part = (ombre) => { g.setDrawRange(ombre ? this.nJ : 0, ombre ? this.nO : this.nJ); o.layers[this.nJ || ombre ? "enable" : "disable"](0); }; m.scene.add(o); m.gens.push(o); this.nJ = this.nO = 0;
  }
  // quelqu'un arrive : ses deux formes légères rejoignent les autres, son image se peint dans sa case
  entrer(h, formes, carte) {
    const r = this.L.length; if (r >= GENS) throw new Error("trop de monde"); const A = this.geo.attributes, q = { h, r, faces: [], sk: formes[0].skeleton }; let b = r * PLACE; const debut = b;
    for (const o of formes) { const G = o.geometry.attributes, n = G.position.count, C = G.color, K = G._mat; if (b + n > (r + 1) * PLACE) throw new Error("forme trop lourde : " + h.nom); for (let i = 0; i < n; i++) { V.fromBufferAttribute(G.position, i).applyMatrix4(o.bindMatrix).toArray(A.position.array, (b + i) * 3); V.fromBufferAttribute(G.normal, i).normalize(); A.normal.setXYZW(b + i, V.x, V.y, V.z, 0); if (C) A.aTeinte.setXYZW(b + i, C.getX(i), C.getY(i), C.getZ(i), 1); else A.aTeinte.setXYZW(b + i, ((r % RANGS) + G.uv.getX(i)) / RANGS, (Math.floor(r / RANGS) + G.uv.getY(i)) / RANGS, 0, 0); for (let k = 0; k < 4; k++) { A.aOs.setComponent(b + i, k, G.skinIndex.getComponent(i, k)); A.aPoids.setComponent(b + i, k, G.skinWeight.getComponent(i, k)); } A.aQui.setX(b + i, r); if (K) A.aMatiere.setXYZW(b + i, K.getX(i), K.getY(i), K.getZ(i), K.getW(i)); else A.aMatiere.setXYZW(b + i, 0.625, 1, 1, 1); } q.faces.push(Uint32Array.from(o.geometry.index.array, (i) => i + b)); b += n; o.removeFromParent(); o.geometry.dispose(); }
    for (const a of Object.values(A)) { a.addUpdateRange(debut * a.itemSize, (b - debut) * a.itemSize); a.needsUpdate = true; } this.L.push(q); this.peindre(r, carte); this.cle = "";
  }
  peindre(r, carte) { const R = this.m.rendu, c = this.habits, s = new T.Scene(), p = new T.Mesh(new T.PlaneGeometry(2, 2), L.recopier(carte)); p.frustumCulled = false; s.add(p); const av = R.autoClear; R.autoClear = false; c.viewport.set((r % RANGS) * CASE, Math.floor(r / RANGS) * CASE, CASE, CASE); R.setRenderTarget(c); R.render(s, this.m.camera); R.setRenderTarget(null); R.autoClear = av; p.geometry.dispose(); p.material.dispose(); }
  // chacun a sa forme de loin ; la plus simple seulement s'il est tout petit à l'écran (gens.mjs)
  suivre() {
    const d = this.os; let cle = ""; for (const q of this.L) { if (!q.h.vu) continue; cle += q.r + (q.h.plein ? "p" : q.h.petit ? "m" : "") + ","; const B = q.sk.bones, I = q.sk.boneInverses; for (let i = 0; i < B.length; i++) M.multiplyMatrices(B[i].matrixWorld, I[i]).toArray(d, (q.r * OS + i) * 16); } this.tex.needsUpdate = true;
    if (cle === this.cle) return; this.cle = cle; const a = this.geo.index.array; let n = 0; const met = (F) => { a.set(F, n); n += F.length; }; for (const q of this.L) if (q.h.vu && !q.h.plein) met(q.faces[q.h.petit ? 1 : 0]); this.nJ = n; for (const q of this.L) if (q.h.vu) met(q.faces[1]); this.nO = n - this.nJ; this.geo.index.clearUpdateRanges(); if (n) this.geo.index.addUpdateRange(0, n); this.geo.index.needsUpdate = true;
  }
  fermer() { this.tex.dispose(); this.habits.dispose(); }
}
