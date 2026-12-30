// L'ombre sous les pieds. L'ombre du soleil part de côté, et à l'ombre ou le soir il n'y en a plus : sans rien dessous, on flotte. Une tache douce sous chaque pied, qui s'efface quand il se lève,
// et une plus large sous le bassin, plus forte quand on s'accroupit ou qu'on s'assoit. Un seul dessin pour tout le village.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs";
const N = 16 * 3, A = new T.Vector3(), B = new T.Vector3();
export class Pieds {
  constructor(m, h) {
    this.h = h; const p = new T.PlaneGeometry(2, 2, 2, 2), g = new T.InstancedBufferGeometry(); g.setAttribute("position", p.attributes.position); g.setIndex(p.index); [this.a, this.b] = ["aOu", "aComment"].map((n) => { const a = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(35048); g.setAttribute(n, a); return a; }); g.instanceCount = 0;
    const o = (this.o = new T.Mesh(g, L.pieds())); o.frustumCulled = false; o.renderOrder = 1; o.visible = false; m.scene.add(o); this.os = new Map();
  }
  // les os des pieds, une fois pour toutes
  de(h) { let q = this.os.get(h); if (!q) { q = { p: ["R", "L"].map((c) => [h.noeud("foot_" + c), h.noeud("toe_" + c)]), b: h.noeud("hips") }; this.os.set(h, q); } return q; }
  // après les gestes, juste avant de dessiner
  suivre() {
    let n = 0; const met = (x, y, z, cap, l, L_, k) => { if (k < 0.02 || n >= N) return; this.a.array.set([x, y, z, cap], n * 4); this.b.array.set([l, L_, k, 0], n * 4); n++; };
    for (const h of this.h.tous) {
      if (h.absent || !h.vu || !h.noeud) continue; const q = this.de(h); for (const [f, t] of q.p) if (f) { A.setFromMatrixPosition(f.matrixWorld); if (t) B.setFromMatrixPosition(t.matrixWorld); else B.copy(A); const bas = Math.min(A.y, B.y) - h.y, k = 1 - Math.min(1, Math.max(0, (bas - 0.05) / 0.22)); met((A.x + B.x) / 2, h.y, (A.z + B.z) / 2, Math.atan2(B.x - A.x, B.z - A.z), 0.15, 0.26, 0.68 * k); }
      if (q.b) { A.setFromMatrixPosition(q.b.matrixWorld); const k = Math.min(1, Math.max(0, 1.15 - (A.y - h.y) * 0.8)); met(A.x, h.y, A.z, h.cap, 0.46, 0.46, 0.18 + 0.32 * k); }
    }
    for (const a of [this.a, this.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.o.geometry.instanceCount = n; this.o.visible = n > 0;
  }
}
