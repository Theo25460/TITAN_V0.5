// Une seule nappe de bouffées pour tout le village : poussière des chantiers, éclaboussures, fumée d'un coup de bec.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs";
const N = 120, TERRE = [0.42, 0.34, 0.24];
export class Poussiere {
  constructor(m) { this.m = m; const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = ["aOu", "aVie", "aTon"].map((n) => { const k = n === "aTon" ? 3 : 4, a = new T.InstancedBufferAttribute(new Float32Array(N * k).fill(n === "aVie" ? -99 : 0), k); g.setAttribute(n, a); return a; }); g.instanceCount = N; const o = (this.o = new T.Mesh(g, L.bouffees())); o.frustumCulled = false; o.renderOrder = 8; o.visible = false; m.scene.add(o); this.i = 0; this.fin = 0; m.boucles.push(() => (o.visible = m.t < this.fin)); }
  // trois traits qui s'ouvrent : un bruit se voit aussi, même sans le son
  bruit(x, y, z) { for (const [t, d] of [[1.3, 0.45], [2.3, 0.62]]) this.souffler(x, y, z, { n: 1, r: 0, t, v: 0, d, ton: [3, 3, 3] }); }
  // n bouffées autour d'un point ; r : l'étendue, t : la taille, v : la force
  souffler(x, y, z, { n = 5, r = 0.4, t = 0.7, v = 0.6, d = 1.3, ton = TERRE } = {}) { const [a, b, c] = this.A; for (let k = 0; k < n; k++) { const i = this.i++ % N, q = Math.random() * 6.283, e = Math.sqrt(Math.random()) * r, dd = d * (0.7 + Math.random() * 0.6), l = 0.8 + Math.random() * 0.35; a.array.set([x + Math.cos(q) * e, y + Math.random() * 0.15, z + Math.sin(q) * e, t * (0.7 + Math.random() * 0.7)], i * 4); b.array.set([this.m.t + Math.random() * 0.12, dd, q + Math.random(), v * (0.6 + Math.random() * 0.8)], i * 4); c.array.set(ton.map((w) => w * l), i * 3); this.fin = Math.max(this.fin, this.m.t + dd + 0.2); } a.needsUpdate = b.needsUpdate = c.needsUpdate = true; }
}
