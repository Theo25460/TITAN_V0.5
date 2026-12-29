// Ce que le héron cherche et ce que quelqu'un a laissé : la barque du ponton, son amarre vide, un foyer tout prêt, des pas en ligne droite.
import * as T from "../lib/three.js";
import * as L from "./lumiere.js";
import { fusion, tube, toile } from "./objets.js";
import { hasard, doux } from "./lieu.js";
const { U } = L, { matiere, u } = L.morceaux, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), EAU = -1.25;
const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(s, s, s));

// une barque à clins : cinq planches de chaque bord, larges au milieu, pincées aux deux bouts
const LONG = 3.7, LARGE = 0.80, HAUT = 0.56, NT = 15, NK = 5;
const point = (t, k, dehors = 0) => { const w = LARGE * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.7)), 0.72) + 0.015, h = HAUT * (1 + 0.36 * Math.pow(Math.abs(t), 2.4)), a = Math.min(1, k / NK) * 1.5707, y = h * (1 - Math.pow(Math.max(0, Math.cos(a)), 0.72)) + 0.10 * Math.pow(Math.abs(t), 4) * (1 - k / NK), z = w * Math.pow(Math.sin(a), 0.78); return V((t * LONG) / 2, y, z).add(V(0, -Math.cos(a), Math.sin(a)).multiplyScalar(dehors)); };
function planche(i0, i1, k, c, ep = 0.022, dec = 0) {
  // une planche du bordé, avec son épaisseur : dehors, dedans, chant du bas
  const P = [], N = [], C = [], I = [], face = (a, b, c1, d, n) => { const q = P.length / 3; for (const [p, uv] of [a, b, c1, d]) { P.push(p.x, p.y, p.z * c); C.push(...uv); N.push(n.x, n.y, n.z * c); } const A = V(a[0].x, a[0].y, a[0].z * c), e1 = V(b[0].x, b[0].y, b[0].z * c).sub(A), e2 = V(c1[0].x, c1[0].y, c1[0].z * c).sub(A); if (e1.cross(e2).dot(V(n.x, n.y, n.z * c)) < 0) I.push(q, q + 2, q + 1, q, q + 3, q + 2); else I.push(q, q + 1, q + 2, q, q + 2, q + 3); };
  for (let i = i0; i < i1; i++) { const t0 = (i / (NT - 1)) * 2 - 1, t1 = ((i + 1) / (NT - 1)) * 2 - 1, u0 = (t0 * LONG) / 2 / 1.5, u1 = (t1 * LONG) / 2 / 1.5, v0 = k * 0.21 + (c > 0 ? 0.4 : 0) + dec * 0.3, v1 = v0 + 0.19; const b0 = point(t0, k, ep + 0.016 + dec * 0.014), b1 = point(t1, k, ep + 0.016 + dec * 0.014), h0 = point(t0, k + 1.12, ep + dec * 0.014), h1 = point(t1, k + 1.12, ep + dec * 0.014), n = b1.clone().sub(b0).cross(h0.clone().sub(b0)).normalize(); if (n.dot(V(0, -0.6, 1)) < 0) n.negate(); const m = n.clone().negate(), e = V().copy(n).multiplyScalar(-ep); const q = (p) => p.clone().add(e);
    face([b0, [u0, v0]], [b1, [u1, v0]], [h1, [u1, v1]], [h0, [u0, v1]], n); face([q(b0), [u0, v0]], [q(b1), [u1, v0]], [q(h1), [u1, v1]], [q(h0), [u0, v1]], m); const d = V().copy(b0).sub(h0).normalize(); face([q(b0), [u0, v0]], [q(b1), [u1, v0]], [b1, [u1, v0 + 0.015]], [b0, [u0, v0 + 0.015]], d); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(C, 2)); g.setIndex(I); return g;
}
const TROU = [[1, 7, 10], [2, 6, 10], [3, 7, 9]];                                                // rang, de, à

// les brins tournent autour de la corde
function torsade(g, n, m) { const c = g.attributes.uv; for (let i = 0; i < c.count; i++) c.setXY(i, c.getY(i) * m, c.getX(i) * n); return g; }

// un caillou de foyer : rond, un peu cabossé, sans arêtes de polyèdre
function caillou(R, i) {
  const g = new T.SphereGeometry(R, 14, 10), p = g.attributes.position, c = g.attributes.uv, f = (v) => { const d = v.clone().normalize(), q = 0.90 + 0.13 * Math.sin(d.x * 3.1 + i * 7) * Math.cos(d.z * 2.7 + d.y * 1.9 + i) + 0.05 * Math.sin(d.x * 7 + d.y * 6 + i * 3) * Math.sin(d.z * 8 + i); return d.multiply(V(1.18, 0.76, 1)).multiplyScalar(R * q); }, n = g.attributes.normal;
  for (let k = 0; k < p.count; k++) { const v = V().fromBufferAttribute(p, k), a = f(v), t = V(0.31, 0.9, 0.2).cross(v).normalize().multiplyScalar(R * 0.05), b = v.clone().cross(t).normalize().multiplyScalar(R * 0.05), m = f(v.clone().add(t)).sub(a).cross(f(v.clone().add(b)).sub(a)).normalize(); p.setXYZ(k, a.x, a.y, a.z); if (m.dot(a) < 0) m.negate(); n.setXYZ(k, m.x, m.y, m.z); c.setXY(k, c.getX(k) * 0.30 + i * 0.137, c.getY(k) * 0.13 + i * 0.07); }
  return g;
}

export class Indices {
  constructor(objets) {
    const o = (this.o = objets), l = (this.l = o.l), s = o.s; this.ici = o.pour(-9.2, 13.0); const v = this.ici, bois = L.gens({ carte: l.t.boisC, rude: 0.8, ici: u(v), deux: true, couleur: V(0.92, 0.90, 0.88) }), neuf = L.gens({ carte: l.t.boisC, rude: 0.8, ici: u(v), deux: true, couleur: V(1.55, 1.42, 1.22) }), corde = L.gens({ carte: o.blanc, couleur: V(0.34, 0.27, 0.17), ici: u(v), rude: 0.95 });
    // la coque, son trou au flanc
    const G = []; for (const c of [1, -1]) for (let k = 0; k < NK; k++) { const t = c > 0 && TROU.find((q) => q[0] === k); if (t) { G.push([planche(0, t[1], k, c)], [planche(t[2], NT - 1, k, c)]); } else G.push([planche(0, NT - 1, k, c)]); }
    const lisse = (c) => tube(Array.from({ length: 13 }, (_, i) => { const p = point((i / 12) * 2 - 1, NK, 0.02); return [p.x, p.y + 0.012, p.z * c]; }), 0.030, 26, 6), quille = tube(Array.from({ length: 9 }, (_, i) => { const p = point((i / 8) * 2 - 1, 0, 0.03); return [p.x, p.y, 0]; }), 0.032, 18, 5), etrave = (c) => { const a = point(c, 0), b = point(c, NK); return tube([[a.x, a.y - 0.03, 0], [a.x + c * 0.03, (a.y + b.y) / 2, 0], [b.x + c * 0.06, b.y + 0.09, 0]], 0.036, 6, 6); };
    const banc = (t) => { const p = point(t, 3.3); return [new T.BoxGeometry(0.24, 0.03, p.z * 2), M(p.x, p.y, 0)]; }, membre = (t) => tube(Array.from({ length: 11 }, (_, i) => { const k = ((i / 10) * 2 - 1) * NK * 0.98, p = point(t, Math.abs(k), -0.02); return [p.x, p.y, p.z * Math.sign(k || 1)]; }), 0.018, 16, 5), fond = new T.BoxGeometry(2.3, 0.02, 0.62); { const p = fond.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > 1) p.setZ(i, p.getZ(i) * 0.5); }
    for (const g of [G]) for (const q of g) q[1] ||= new T.Matrix4(); this.g = new T.Group(); this.g.add(new T.Mesh(fusion([...G, [lisse(1)], [lisse(-1)], [quille], [etrave(1)], [etrave(-1)], banc(-0.42), banc(0.30), ...[-0.62, -0.18, 0.12, 0.55].map((t) => [membre(t)]), [fond, M(0, 0.17, 0)]].map(([g, m]) => [this.uvs(g), m])), bois)); s.add(this.g);
    // les morceaux qui manquent, dans l'herbe à côté
    const x0 = -8.15, z0 = 12.35; this.bouts = TROU.map(([k, a, b], i) => { const g = planche(a, b, k, 1, 0.022, 1), m = new T.Mesh(g, neuf), c = point((((a + b) / 2) / (NT - 1)) * 2 - 1, k + 0.5); g.translate(-c.x, -c.y, -c.z); m.userData = { c }; s.add(m); m.position.set(x0 + i * 0.26, l.sol(x0 + i * 0.26, z0 + i * 0.3) + 0.07, z0 + i * 0.3); m.rotation.set(-1.2, 0.5 + i * 0.7, 0.1); m.userData.p0 = m.position.clone(); m.userData.q0 = m.quaternion.clone(); return m; });
    this.p0 = V(-9.35, l.sol(-9.35, 13.2) + 0.08, 13.2); this.cap = 1.22; this.flotte = 0; this.poser(0); this.k = 0; this.repare = 0; this.t = 0;
    // l'amarre, au dernier pieu : elle ne tient plus rien
    const tors = toile(16, 32, (g, l, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, l, h); for (const [w, a] of [[9, 0.35], [5, 0.5], [2.2, 0.8]]) { g.strokeStyle = `rgba(30,22,12,${a})`; g.lineWidth = w; for (const x of [-16, 0, 16]) { g.beginPath(); g.moveTo(x, -2); g.lineTo(x + 16, h + 2); g.stroke(); } } }); tors.wrapS = tors.wrapT = T.RepeatWrapping; tors.needsUpdate = true;
    const pieu = new T.CylinderGeometry(0.075, 0.085, 1.5, 9, 1); this.va = o.pour(-3.9, 29.2); this.va.set(1.1, 0.95, 1, 1.2); const bp = L.gens({ carte: l.t.boisC, rude: 0.8, ici: u(this.va) }), cp = L.gens({ carte: tors, couleur: V(0.46, 0.37, 0.24), ici: u(this.va), rude: 1 }); this.A = V(-3.96, EAU + 0.98, 29.2); const p = new T.Mesh(pieu, bp); p.position.set(-3.96, EAU + 0.42, 29.2); s.add(p);
    const tours = new T.Mesh(fusion([0, 1, 2, 3].map((i) => [torsade(new T.TorusGeometry(0.092, 0.012, 8, 28), 26, 1), M(0, i * 0.023, 0, Math.PI / 2 + 0.06 * (i % 2), 0, 0)])), cp); tours.position.copy(this.A).y -= 0.05; s.add(tours); this.bout = new T.Mesh(new T.BufferGeometry(), cp); this.bout.frustumCulled = false; s.add(this.bout); this.tendre(0); this.oa = [p, tours, this.bout];
    this.foyer(bois); this.traces(); o.m.boucles.push((dt, t) => this.avance(dt, t));
  }
  uvs(g) { return g; }
  // couchée sur le flanc dans l'herbe (0), ou à flot (1)
  poser(f) { const g = this.g; g.position.copy(this.p0); g.rotation.set(0, 0, 0); g.quaternion.setFromEuler(new T.Euler(-0.50 * (1 - f), this.cap, 0.03 * (1 - f), "YXZ")); }
  tendre(k) { const a = this.A, b = k ? this.anneau : null, P = b ? [a.clone().add(V(-0.09, 0, 0)), a.clone().lerp(b, 0.5).add(V(0, -0.22, 0)), b] : [a.clone().add(V(-0.09, 0.0, 0)), a.clone().add(V(-0.13, -0.10, 0.02)), a.clone().add(V(-0.13 + Math.sin(this.t || 0) * 0.02, -0.42, 0.02 + Math.cos((this.t || 0) * 0.8) * 0.02)), a.clone().add(V(-0.12 + Math.sin(this.t || 0) * 0.045, -0.74, 0.03))]; this.bout.geometry.dispose(); this.bout.geometry = b ? torsade(tube(P, 0.011, 18, 7), 44, 1) : fusion([[torsade(tube(P, 0.011, 18, 7), 36, 1)], ...[0, 1, 2, 3].map((i) => [tube([P[3], P[3].clone().add(V(Math.sin(i * 1.6) * 0.02, -0.05, Math.cos(i * 1.6) * 0.02)), P[3].clone().add(V(Math.sin(i * 1.6) * 0.035, -0.10 - (i % 2) * 0.03, Math.cos(i * 1.6) * 0.03))], 0.003, 4, 3)])]); }
  // les planches reviennent, chacune à sa place
  reparer(k) { this.repare = k; const q = new T.Quaternion(), c = V(); this.g.updateMatrixWorld(); this.bouts.forEach((m, i) => { const e = doux(k, i * 0.2, 0.5 + i * 0.2); c.copy(m.userData.c).applyMatrix4(this.g.matrixWorld); q.setFromRotationMatrix(this.g.matrixWorld); m.position.lerpVectors(m.userData.p0, c, e); m.position.y += Math.sin(e * Math.PI) * 0.55; m.quaternion.slerpQuaternions(m.userData.q0, q, e); }); }
  // à flot : la barque glisse vers l'eau, puis rejoint sa place le long du ponton
  glisser(k) { this.k = k; }
  avance(dt, t) {
    this.t = t; if (!this.k) { if (this.g.visible && (this.tb = (this.tb || 0) - dt) < 0 && this.o.m.camera.position.distanceTo(this.A) < 9) { this.tb = 0.05; this.tendre(0); } return; }
    const k = this.k, a = this.p0, b = V(-9.9, EAU - 0.14, 16.4), c = V(-8.2, EAU - 0.14, 24.5), d = V(-4.78, EAU - 0.14, 27.6), p = this.g.position; if (k < 0.3) { const e = k / 0.3; p.lerpVectors(a, b, e * e); } else { const e = doux(k, 0.3, 1); p.copy(b).multiplyScalar((1 - e) * (1 - e)).addScaledVector(c, 2 * e * (1 - e)).addScaledVector(d, e * e); }
    const fl = doux(k, 0.16, 0.34), cap = this.cap + (1.5708 - this.cap) * doux(k, 0.4, 1); p.y += fl * Math.sin(t * 1.5) * 0.014; this.g.quaternion.setFromEuler(new T.Euler(-0.50 * (1 - doux(k, 0, 0.2)) + fl * (Math.sin(t * 1.1) * 0.035 + (k < 1 ? Math.sin(k * 40) * 0.03 : 0)), cap, fl * Math.sin(t * 0.8 + 1) * 0.02, "YXZ")); this.reparer(1); this.o.ici(p.x, p.z, this.ici, Math.min(1, dt * 3));
    if (fl > 0.5 && k < 0.98 && (this.tr = (this.tr || 0) - dt) < 0) { this.tr = 0.5; this.l.rond(p.x, p.z - 1.2, 0.8); } if (k >= 1) { this.g.updateMatrixWorld(); this.anneau = V(-1.80, 0.72, 0).applyMatrix4(this.g.matrixWorld); if ((this.tb = (this.tb || 0) - dt) < 0) { this.tb = 0.06; this.tendre(1); } }
  }
  // un foyer tout prêt : des pierres en rond, le petit bois debout, les bûches rangées par taille. Rien n'a brûlé.
  foyer(bois) {
    const c = (this.F = V(-20.4, 0, 5.75)); c.y = this.l.sol(c.x, c.z); const v = this.o.pour(c.x, c.z), s = this.o.s, r = hasard(21), P = [], B = [], sol = (x, z) => this.l.sol(c.x + x, c.z + z) - c.y; this.vF = v;
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283, g = caillou(0.115 + r() * 0.035, i); const x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.52; P.push([g, M(x, sol(x, z) + 0.05, z, r() * 0.4, r() * 6, 0)]); }
    const buche = (l, R) => { const g = new T.CylinderGeometry(R, R * 1.06, l, 10, 1), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i) * l, q.getX(i) * R * 6); return g; };
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283 + r() * 0.2, l = 0.42 + r() * 0.08; B.push([buche(l, 0.011 + (i % 3) * 0.004), M(Math.cos(a) * 0.125, 0.21, Math.sin(a) * 0.125, 0, 0, 0).multiply(new T.Matrix4().makeRotationAxis(V(-Math.sin(a), 0, Math.cos(a)), 0.60))]); }
    for (let i = 0; i < 10; i++) { const R = 0.082 - i * 0.0072; let z = -0.62; for (let k = 0; k < i; k++) z += (0.082 - k * 0.0072) * 2.12; z += R; const x = 0.98, y = sol(x, z); B.push([buche(0.62 - i * 0.012, R), M(x, y + R, z, 0, 0, Math.PI / 2 + (r() - 0.5) * 0.02)]); }
    const mp = L.gens({ carte: this.l.t.rocheC, rude: 0.8, ici: u(v), couleur: V(0.62, 0.62, 0.64) }), mb = L.gens({ carte: this.l.t.boisC, rude: 0.8, ici: u(v), couleur: V(1.35, 1.22, 1.05) }); for (const [G, m] of [[P, mp], [B, mb]]) { const o = new T.Mesh(fusion(G), m); o.position.copy(c); s.add(o); }
  }
  // des pas en ligne droite, qui partent du foyer sans se retourner
  traces() {
    const t = toile(64, 128, (g, l, h) => { g.clearRect(0, 0, l, h); g.filter = "blur(3px)"; g.fillStyle = "rgba(0,0,0,1)"; g.beginPath(); g.ellipse(l / 2, h * 0.34, l * 0.25, h * 0.22, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(l / 2 - 1, h * 0.74, l * 0.18, h * 0.13, 0, 0, 7); g.fill(); g.fillRect(l * 0.36, h * 0.4, l * 0.26, h * 0.3); }), P = [], C = [], N = [], I = [], a = V(-21.2, 0, 5.62), d = V(-1, 0, 0.09).normalize(), g = V(d.z, 0, -d.x);
    for (let i = 0; i < 16; i++) { const c = a.clone().addScaledVector(d, i * 0.68).addScaledVector(g, (i % 2 ? 1 : -1) * 0.13), b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = c.clone().addScaledVector(g, x * 0.105).addScaledVector(d, y * 0.20); P.push(p.x, this.l.sol(p.x, p.z) + 0.022, p.z); C.push(x * 0.5 + 0.5, 0.5 - y * 0.5); N.push(0, 1, 0); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(P, 3)); q.setAttribute("uv", new T.Float32BufferAttribute(C, 2)); q.setIndex(I); const m = matiere(`varying vec2 vU; void main(){ vU = uv; sortie(position); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `uniform sampler2D uT; varying vec2 vU; void main(){ float a = texture2D(uT, vU).a * .80 * vBrume.a; gl_FragColor = vec4(finir(uAirC * .05), a); }`, { uT: u(t) }, {}, { transparent: true, depthWrite: false, side: T.DoubleSide }); const o = new T.Mesh(q, m); o.renderOrder = 3; this.o.s.add(o); this.pas = o;
  }
}
