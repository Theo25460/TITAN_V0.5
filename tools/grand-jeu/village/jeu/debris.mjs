// Ce qui tombe d'un toit abîmé : quelques bottes de paille et des bouts de bois volent, se posent, et restent par terre jusqu'à la réparation.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Forme } from "./outils.mjs";
const PAILLE = [0.50, 0.375, 0.205], SOMBRE = [0.33, 0.24, 0.14], BOIS = [0.35, 0.265, 0.18], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), W = new T.Vector3(), UN = new T.Vector3(1, 1, 1), W2 = new T.Vector3();
export class Debris {
  // de : le trou ; vers : le côté où tout retombe ; bois : la part de planches
  constructor(m, haut, de, vers, { n = 11, bois = 0.35 } = {}) {
    this.m = m; this.haut = haut; const f = new Forme(); this.L = []; for (let i = 0; i < n; i++) { const a = f.P.length, k = 0.8 + Math.random() * 0.5; if (i / n < bois) f.bloc(0, 0, 0, 1.15 * k, 0.09, 0.15, BOIS).bloc(0.5 * k, 0, 0.02, 0.3, 0.06, 0.12, SOMBRE, 0.3); else f.tige([-0.42 * k, 0, 0], [0.42 * k, 0, 0], 0.12, PAILLE, 0.17, 7).tige([-0.06, 0, 0], [0.04, 0, 0], 0.158, SOMBRE, 0.158, 7);
      const c = Math.atan2(vers[1], vers[0]) + (Math.random() - 0.5) * 2.1, v = 1.4 + Math.random() * 2.4; this.L.push({ a, b: f.P.length, x: de[0] + (Math.random() - 0.5) * 1.2, y: de[1] + (Math.random() - 0.2) * 0.8, z: de[2] + (Math.random() - 0.5) * 1.4, vx: Math.cos(c) * v, vy: 1.6 + Math.random() * 2.6, vz: Math.sin(c) * v, r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 9], s: 1 }); }
    this.g = f.geo(); this.P0 = this.g.attributes.position.array.slice(); this.N0 = this.g.attributes.normal.array.slice(); const o = (this.o = new T.Mesh(this.g, L.peint())); o.frustumCulled = false; o.userData.ombre = L.profondeur.uni(); m.scene.add(o); m.mobiles.push(o); this.reste = 1; this.bouge = true; this.avance(0);
  }
  avance(dt) {
    if (!this.bouge) return; let vit = false; const P = this.g.attributes.position, N = this.g.attributes.normal; for (const q of this.L) { if (!q.pose) { q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; for (let i = 0; i < 3; i++) q.r[i] += q.w[i] * dt; const s = this.haut(q.x, q.z) + 0.10; if (q.y < s) { q.y = s; q.vy = -q.vy * 0.22; q.vx *= 0.45; q.vz *= 0.45; q.w = q.w.map((v) => v * 0.3); q.r[0] = 0; q.r[2] = (Math.random() - 0.5) * 0.3; if (q.vy < 0.5) q.pose = 1; } vit = true; }
      const k = q.s; Q.setFromEuler(E.set(...q.r)); M.compose(V.set(q.x, q.y, q.z), Q, UN); for (let i = q.a; i < q.b; i += 3) { V.set(this.P0[i] * k, this.P0[i + 1] * k, this.P0[i + 2] * k).applyMatrix4(M); P.array[i] = V.x; P.array[i + 1] = V.y; P.array[i + 2] = V.z; W.set(this.N0[i], this.N0[i + 1], this.N0[i + 2]).applyQuaternion(Q); N.array[i] = W.x; N.array[i + 1] = W.y; N.array[i + 2] = W.z; } }
    P.needsUpdate = N.needsUpdate = true; this.bouge = vit;
  }
  // à la réparation, les morceaux repartent un par un sur le toit
  reprendre(k) { this.L.forEach((q, i) => { const s = Math.max(0, Math.min(1, 1 - (k * 1.15 - i / this.L.length) * 6)); if (s !== q.s) { q.s = s; this.bouge = true; } }); }
  fermer() { const i = this.m.mobiles.indexOf(this.o); if (i >= 0) this.m.mobiles.splice(i, 1); this.o.removeFromParent(); this.g.dispose(); this.o.material.dispose(); }
}

// Les tas d'un chantier : ce qui vient de la ruine et ce que les habitants apportent. Ils se remplissent pendant qu'on déblaie et se vident à mesure que le bâtiment monte.
const ROCHE = [[0.36, 0.33, 0.275], [0.30, 0.275, 0.235], [0.42, 0.375, 0.30]];
export class Tas {
  // liste : { quoi: "pierre" | "bois" | "paille", x, z, n, cap }
  constructor(m, haut, liste) {
    this.m = m; const f = new Forme(); this.L = []; let g0 = 7; const g = () => (g0 = (g0 * 16807) % 2147483647) / 2147483647;
    for (const q of liste) { const c = Math.cos(q.cap || 0), s = Math.sin(q.cap || 0), W = (u, y, v) => [q.x + u * c + v * s, haut(q.x + u * c + v * s, q.z - u * s + v * c) + y, q.z - u * s + v * c]; for (let i = 0; i < q.n; i++) { const a = f.P.length; let o;
        if (q.quoi === "pierre") { const k = i / q.n, r = (1 - k) * 0.95, w = i * 2.4; o = W(Math.cos(w) * r, 0.13 + k * 0.62, Math.sin(w) * r * 0.8); M.compose(V.set(...o), Q.setFromEuler(E.set(g() * 3, g() * 3, g() * 3)), W2.set(1.1 + g() * 0.5, 0.75 + g() * 0.3, 0.9 + g() * 0.3)); f.pousse(new T.IcosahedronGeometry(0.205, 0), ROCHE[i % 3], M); }
        else if (q.quoi === "bois") { const e = Math.floor(i / 4), v = (i % 4 - 1.5) * 0.25 + (e % 2) * 0.05, p = W(-1.25 + g() * 0.15, 0.09 + e * 0.165, v), r = W(1.25 - g() * 0.15, 0.09 + e * 0.165, v + (g() - 0.5) * 0.06); o = W(0, 0.09 + e * 0.165, v); const l = Math.hypot(r[0] - p[0], r[2] - p[2]); M.compose(V.set(...o), Q.setFromEuler(E.set(0, -Math.atan2(r[2] - p[2], r[0] - p[0]), 0)), UN); f.pousse(new T.BoxGeometry(l, 0.15, 0.2), i % 3 ? BOIS : [0.42, 0.33, 0.23], M); }
        else { const e = i > 2 ? 1 : 0, v = (i - (e ? 3.5 : 1)) * 0.52, p = W(-0.5, 0.2 + e * 0.32, v), r = W(0.5, 0.2 + e * 0.32, v); o = W(0, 0.2 + e * 0.32, v); f.tige(p, r, 0.2, PAILLE, 0.25, 7); const b0 = W(-0.06, 0.2 + e * 0.32, v), b1 = W(0.06, 0.2 + e * 0.32, v); f.tige(b0, b1, 0.245, SOMBRE, 0.245, 7); }
        this.L.push({ a, b: f.P.length, o, t: q.t ?? 0, i: i / q.n, s: 1 }); } }
    this.g = f.geo(); this.P0 = this.g.attributes.position.array.slice(); const o = (this.o = new T.Mesh(this.g, L.peint())); o.frustumCulled = false; o.userData.ombre = L.profondeur.uni(); m.scene.add(o); m.mobiles.push(o); this.montrer(0, 0);
  }
  // plein : ce qui est arrivé (0 à 1) ; pris : ce qui est déjà posé sur le bâtiment (0 à 1). La dernière pièce arrivée part la première.
  montrer(plein, pris) { let vit = false; const A = this.g.attributes.position; for (const q of this.L) { const p = Math.max(0, Math.min(1, (pris - q.t) / (1 - q.t))), s = Math.max(0, Math.min(1, (plein * 1.12 - q.i) * 9)) * Math.max(0, Math.min(1, (1 - q.i - p * 1.06) * 9 + 1)); if (s === q.s) continue; q.s = s; vit = true; for (let i = q.a; i < q.b; i += 3) for (let k = 0; k < 3; k++) A.array[i + k] = q.o[k] + (this.P0[i + k] - q.o[k]) * s; } if (vit) A.needsUpdate = true; }
  fermer() { const i = this.m.mobiles.indexOf(this.o); if (i >= 0) this.m.mobiles.splice(i, 1); this.o.removeFromParent(); this.g.dispose(); this.o.material.dispose(); }
}

// La corde tendue entre deux personnes : elle suit leurs mains et se creuse un peu au milieu.
export class Corde {
  constructor(m, a, b) { this.m = m; this.a = a; this.b = b; const f = new Forme(); this.n = 14; f.tige([0, 0, 0], [1, 0, 0], 0.032, [0.44, 0.33, 0.20], 0.032, 6); this.g = f.geo(); const o = (this.o = new T.InstancedMesh(this.g, L.peintes(), this.n)); o.frustumCulled = false; m.scene.add(o); }
  avance() { const A = this.a.getWorldPosition(V), B = this.b.getWorldPosition(W), P = []; for (let i = 0; i <= this.n; i++) { const k = i / this.n; P.push(new T.Vector3(A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k - 0.16 * 4 * k * (1 - k) + Math.sin(this.m.t * 21 + k * 9) * 0.012, A.z + (B.z - A.z) * k)); } for (let i = 0; i < this.n; i++) { const d = P[i + 1].clone().sub(P[i]), l = d.length(); Q.setFromUnitVectors(W2.set(1, 0, 0), d.normalize()); this.o.setMatrixAt(i, M.compose(P[i], Q, W2.set(l * 1.03, 1, 1))); } this.o.instanceMatrix.needsUpdate = true; }
  fermer() { this.o.removeFromParent(); this.g.dispose(); this.o.material.dispose(); this.o.dispose(); }
}
