// Ce que l'on voit quand ça cogne : des éclats qui volent et restent par terre, de la fumée, un bâtiment qui tremble, l'image aussi. Un seul dessin pour tous les éclats, un seul pour toute la fumée.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Poussiere } from "./poussiere.mjs";
const N = 84, G = 13, TON = { bois: [[0.46, 0.33, 0.20], [0.36, 0.25, 0.15], [0.58, 0.44, 0.28]], pierre: [[0.36, 0.34, 0.31], [0.27, 0.26, 0.25], [0.42, 0.38, 0.32]], paille: [[0.66, 0.54, 0.30], [0.54, 0.43, 0.24]] }, POUSSIERE = { bois: [0.44, 0.36, 0.26], pierre: [0.50, 0.48, 0.45], paille: [0.58, 0.48, 0.30] }, hz = (a) => (Math.random() - 0.5) * a;
export class Fracas {
  constructor(jeu) {
    this.jeu = jeu; this.fumee = new Poussiere(jeu.m); this.E = []; this.i = 0; this.S = {}; this.eclairs = []; const g = new T.InstancedBufferGeometry(), b = new T.BoxGeometry(1, 1, 1); for (const n of ["position", "normal"]) g.setAttribute(n, b.getAttribute(n)); g.setIndex(b.index);
    this.A = [["aLieu", 4], ["aTour", 4], ["aForme", 3], ["aTon", 3]].map(([n, k]) => { const a = new T.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(35048); g.setAttribute(n, a); return a; }); g.instanceCount = 0;
    this.o = new T.Mesh(g, L.matiere(/* glsl */ `attribute vec4 aLieu, aTour; attribute vec3 aForme, aTon; varying vec3 vN, vT; vec3 tourne(vec3 p, vec4 q){ return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); } void main(){ vP = tourne(position * aForme * aLieu.w, aTour) + aLieu.xyz; vN = tourne(normal, aTour); vT = aTon; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, /* glsl */ `varying vec3 vN, vT; void main(){ vec3 n = normalize(vN), c = vT * vT * 1.6 * (uSolC * max(dot(n, uSol), 0.) + autour(n) + lueur(vP, n)); gl_FragColor = vec4(finir(c), 1.); }`)); this.o.frustumCulled = false; this.o.visible = false; jeu.m.scene.add(this.o); this.q = new T.Quaternion(); this.w = new T.Vector3();
  }
  // n morceaux partent d'un point, dans la direction [dx, dz] ; force : jusqu'où ils volent
  eclater(x, y, z, sorte, n, force = 1, dx = 0, dz = 0) {
    for (let k = 0; k < n; k++) { const long = sorte === "pierre" ? 0.14 + Math.random() * 0.24 : 0.35 + Math.random() * 0.55, e = { x: x + hz(0.5), y: y + hz(0.5), z: z + hz(0.5), vx: (dx * 2.2 + hz(5)) * force, vy: (1.8 + Math.random() * 3.4) * Math.sqrt(force), vz: (dz * 2.2 + hz(5)) * force, axe: new T.Vector3(hz(2), hz(2), hz(2)).normalize(), a: Math.random() * 6, w: hz(22), f: sorte === "pierre" ? [long, long * (0.45 + Math.random() * 0.3), long * (0.6 + Math.random() * 0.4)] : sorte === "paille" ? [long, 0.05, 0.12] : [long, 0.05 + Math.random() * 0.04, 0.10 + Math.random() * 0.08], c: TON[sorte][Math.floor(Math.random() * TON[sorte].length)], t: 1, sol: 0 }; this.E[this.i++ % N] = e; }
  }
  poudrer(x, y, z, sorte, { n = 6, r = 0.6, t = 1.2, v = 1.4, d = 0.9 } = {}) { this.jeu.pou.souffler(x, y, z, { n, r, t, v, d, ton: POUSSIERE[sorte] }); }
  // un bâtiment tremble sous le coup, puis se calme
  secouer(n, force, dx = 0, dz = 0) { const o = this.jeu.l.sites[n].la, s = this.S[n]; if (s && s.o === o) return Object.assign(s, { f: Math.min(1.6, s.f * 0.5 + force), t: 0, dx, dz }); this.S[n] = { o, f: force, t: 0, dx, dz, p: o.position.clone(), r: o.rotation.clone() }; }
  // un éclair bref : chaud pour la tour, froid pour une évaporation
  eclair(x, y, z, force, d = 0.16) { this.eclairs.push({ x, y, z, f: force, t: 0, d }); }
  // les morceaux restent par terre jusqu'à ce que le village soit rangé
  ranger() { for (const e of this.E) e.va = 1; }
  avance(dt, halos) {
    for (const [n, s] of Object.entries(this.S)) { s.t += dt; s.f *= Math.exp(-dt * 7); const k = s.f * Math.sin(s.t * 46), j = s.f * Math.sin(s.t * 39 + 1); if (s.f < 0.02) { s.o.position.copy(s.p); s.o.rotation.copy(s.r); delete this.S[n]; } else { s.o.position.set(s.p.x + (s.dx * k) * 0.10 + j * 0.03, s.p.y + Math.abs(j) * 0.02, s.p.z + (s.dz * k) * 0.10); } s.o.updateMatrix(); s.o.updateMatrixWorld(true); }
    this.eclairs = this.eclairs.filter((e) => (e.t += dt) < e.d); if (halos) for (const e of this.eclairs) halos.push([e.x, e.y, e.z, e.f * (1 - e.t / e.d)]);
    let n = 0; const [a, b, c, d] = this.A, sol = this.jeu.ch; for (const e of this.E) {
      if (!e || e.t <= 0) continue; if (e.va) e.t -= dt / 0.6;
      if (e.sol < 3) { e.vy -= G * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.a += e.w * dt; const h = sol.sol(e.x, e.z) + 0.05; if (e.y < h) { e.y = h; e.vy = Math.abs(e.vy) * 0.32; e.vx *= 0.5; e.vz *= 0.5; e.w *= 0.4; if (++e.sol === 1 && Math.abs(e.vy) < 0.5) e.sol = 3; if (e.sol >= 3) { e.w = 0; e.axe.set(0, 1, 0); } } }
      this.q.setFromAxisAngle(e.axe, e.a); a.setXYZW(n, e.x, e.y, e.z, Math.max(0, Math.min(1, e.t))); b.setXYZW(n, this.q.x, this.q.y, this.q.z, this.q.w); c.setXYZ(n, ...e.f); d.setXYZ(n, ...e.c); n++;
    }
    if (n || this.o.visible) { for (const q of this.A) q.needsUpdate = true; this.o.geometry.instanceCount = n; this.o.visible = n > 0; }
  }
}
