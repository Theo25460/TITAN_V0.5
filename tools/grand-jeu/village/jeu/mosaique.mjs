// Tout le décor en un seul dessin. Chaque objet est rangé dans une case du sol ; on ne garde que les cases que la caméra voit, entières de près, simples de loin.
// Un objet est tout entier dans sa case : il n'est jamais à moitié simple. L'ombre, elle, garde toute la forme.
import * as T from "../../chapitre-1/lib/three.mjs"; const V = new T.Vector3(), M = new T.Matrix4();
export class Mosaique {
  // o : la forme entière ; ix, ixL : ses faces et celles de la forme simple, déjà sans celles qu'on ne voit jamais. Les deux ont les mêmes points
  constructor(o, ix, ixL, pas = 6) {
    const g = o.geometry, P = g.attributes.position, n = P.count, W = new Float32Array(n * 3), pere = new Int32Array(n), a = new Map(), tete = (i) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }; o.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) { V.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(W, i * 3); const c = Math.round(W[i * 3] * 500) + "," + Math.round(W[i * 3 + 1] * 500) + "," + Math.round(W[i * 3 + 2] * 500); pere[i] = a.has(c) ? a.get(c) : (a.set(c, i), i); } const plein = g.index.array; for (let t = 0; t < plein.length; t += 3) { const r = tete(plein[t]); pere[tete(plein[t + 1])] = r; pere[tete(plein[t + 2])] = r; }
    const boites = new Map(), cases = new Map(); for (const i of plein) { const r = tete(i); if (!boites.has(r)) boites.set(r, new T.Box3()); boites.get(r).expandByPoint(V.fromArray(W, i * 3)); }
    for (const [r, b] of boites) { b.getCenter(V); const k = Math.floor(V.x / pas) + "," + Math.floor(V.z / pas); if (!cases.has(k)) cases.set(k, { b: new T.Box3(), L: [[], []] }); const c = cases.get(k); c.b.union(b); boites.set(r, c); }
    [ix, ixL].forEach((I, q) => { for (let t = 0; t < I.length; t += 3) boites.get(tete(I[t])).L[q].push(I[t], I[t + 1], I[t + 2]); });
    const Tab = n > 65535 ? Uint32Array : Uint16Array; this.C = [...cases.values()].map((c) => ({ s: c.b.getBoundingSphere(new T.Sphere()), L: c.L.map((l) => new Tab(l)), e: 0 })); const v = (this.vue = new T.BufferGeometry()); for (const [k, q] of Object.entries(g.attributes)) v.setAttribute(k, q); v.setIndex(new T.BufferAttribute(new Tab(this.C.reduce((s, c) => s + Math.max(c.L[0].length, c.L[1].length), 0)), 1)); v.index.setUsage(35048); v.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); this.cone = new T.Frustum(); o.userData.vue = v; o.frustumCulled = false; this.neuf = true;
  }
  choisir(cam, loin) {
    this.cone.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let change = this.neuf; this.neuf = false; for (const c of this.C) { const e = !this.cone.intersectsSphere(c.s) ? 0 : cam.position.distanceTo(c.s.center) - c.s.radius * 0.5 > loin - (c.e === 2 ? 1 : 0) ? 2 : 1; if (e !== c.e) { c.e = e; change = true; } } if (!change) return;
    const ix = this.vue.index; let n = 0; for (const c of this.C) if (c.e) { const l = c.L[c.e - 1]; ix.array.set(l, n); n += l.length; } ix.clearUpdateRanges(); if (n) ix.addUpdateRange(0, n); ix.needsUpdate = true; this.vue.setDrawRange(0, n);
  }
}
