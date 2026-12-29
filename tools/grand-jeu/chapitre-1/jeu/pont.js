// L'ouest : le vallon où passe le chemin, la rivière, le vieux pont et les arbres, dans la brume du matin.
// Rien à télécharger : la forme du pont et la silhouette des arbres sont calculées au démarrage.
import * as T from "../lib/three.js";
import * as L from "./lumiere.js";
const doux = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hasard = (s) => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
const { matiere, u } = L.morceaux;

// le col : la colline de l'ouest s'ouvre là où passe le chemin (ce qu'il faut ôter à la hauteur cuite)
export function creux(x, z) { if (x > -20) return 0; const c = 0.075 * Math.pow(-x - 20, 1.6), g = (z - 1.6 - (x + 32) * 0.22) / 8.5; return (c * 0.94 + 0.55 * doux(-x, 26, 32)) * Math.exp(-g * g * g * g); }
// au-delà du terrain cuit : le vallon et la rivière qui descend vers le lac
const COURS = [[-120, -30], [-88, -20], [-66, -10], [-50, -2], [-43, 9], [-40, 26]];
export function loin(x, z, bord) {
  let d = 1e9; for (let i = 1; i < COURS.length; i++) { const [a, b] = COURS[i - 1], [c, e] = COURS[i], vx = c - a, vz = e - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))); d = Math.min(d, Math.hypot(x - a - t * vx, z - b - t * vz)); }
  const bosse = Math.sin(x * 0.21 + z * 0.13) * 0.35 + Math.sin(z * 0.31 - x * 0.09) * 0.3, flanc = 0.030 * Math.pow(Math.max(0, Math.abs(z - 2 - (x + 40) * 0.30) - 14), 1.55) + 0.035 * Math.pow(Math.max(0, -x - 74), 1.4);
  let y = -2.3 + 2.7 * doux(d, 2.6, 13) + (bosse + flanc) * doux(d, 5, 16); y = y + (-3 - y) * doux(z, 13, 22) * doux(-x, 26, 36) * (1 - doux(-x, 62, 80));
  return bord + (y - bord) * doux(-x, 32, 43);
}

// un bruit doux et sans couture, pour les nuages et les nappes de brume
export function nuees() {
  const n = 256, a = new Uint8Array(n * n), g = hasard(41), G = [4, 8, 16, 32, 64].map((k) => [k, Float32Array.from({ length: k * k }, g)]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0, p = 0.5; for (const [k, q] of G) { const x = (i / n) * k, y = (j / n) * k, x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy), x1 = (x0 + 1) % k, y1 = (y0 + 1) % k; v += p * ((q[y0 * k + x0] * (1 - u) + q[y0 * k + x1] * u) * (1 - w) + (q[y1 * k + x0] * (1 - u) + q[y1 * k + x1] * u) * w); p *= 0.52; } a[j * n + i] = Math.min(255, v * 262); }
  const t = new T.DataTexture(a, n, n, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// six silhouettes : quatre arbres nus et deux sapins, une seule teinte
function arbres() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 1024; const q = c.getContext("2d", { willReadFrequently: true }), g = hasard(77); q.lineCap = "round";
  const branche = (x, y, a, l, w, n, ouvert) => {
    const m = 4, b = (g() - 0.5) * 0.55; let X = x, Y = y, A = a; for (let k = 0; k < m; k++) { const x1 = X + Math.cos(A) * (l / m), y1 = Y + Math.sin(A) * (l / m); q.lineWidth = Math.max(0.7, w * (1 - (k / m) * 0.35)); q.beginPath(); q.moveTo(X, Y); q.lineTo(x1, y1); q.stroke(); X = x1; Y = y1; A += b / m + (g() - 0.5) * 0.16; if (n > 1 && k > 0 && g() < 0.5) branche(X, Y, A + (g() < 0.5 ? -1 : 1) * (0.5 + g() * 0.6) * ouvert, l * (0.45 + g() * 0.25), w * 0.45, n - 2, ouvert); }
    if (n <= 0) return; const f = g() < 0.3 ? 3 : 2; for (let k = 0; k < f; k++) branche(X, Y, A + ((k + 0.5) / f - 0.5) * 1.5 * ouvert + (g() - 0.5) * 0.3, l * (0.66 + g() * 0.2), w * 0.64, n - 1, ouvert);
  };
  q.strokeStyle = q.fillStyle = "#fff";
  for (let i = 0; i < 4; i++) { q.save(); q.beginPath(); q.rect((i % 2) * 340, ((i / 2) | 0) * 512, 338, 510); q.clip(); branche((i % 2) * 340 + 170, ((i / 2) | 0) * 512 + 512, -1.57 + (g() - 0.5) * 0.10, 92 + g() * 14, 15 - i * 1.5, 7, 0.62 + (i % 2) * 0.12); q.restore(); }
  for (let i = 0; i < 2; i++) { const x = 852, y0 = i * 512; q.save(); q.beginPath(); q.rect(684, y0, 338, 510); q.clip(); q.fillRect(x - 4, y0 + 40, 8, 472); for (let k = 0; k < 330; k++) { const h = k / 330, l = (16 + h * 118) * (0.65 + g() * 0.5), s = k % 2 ? 1 : -1, y = y0 + 26 + h * 440; q.lineWidth = 1.5 + h * 2.4; q.beginPath(); q.moveTo(x, y - 6); q.quadraticCurveTo(x + s * l * 0.5, y + 2, x + s * l, y + l * (0.22 + g() * 0.2)); q.stroke(); for (let e = 0.35; e < 1; e += 0.16) { q.beginPath(); q.moveTo(x + s * l * e, y + l * 0.12 * e); q.lineTo(x + s * l * (e + 0.06), y + l * 0.12 * e + 6 + h * 11); q.stroke(); } } q.restore(); }
  const p = q.getImageData(0, 0, 1024, 1024).data, a = new Uint8Array(1024 * 1024); for (let i = 0; i < a.length; i++) a[i] = p[i * 4 + 3];
  const t = new T.DataTexture(a, 1024, 1024, T.RedFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const geo = (P, N, uv, I, plus = {}) => { const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(P, 3)); if (N) q.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); if (uv) q.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); for (const n in plus) q.setAttribute(n, new T.Float32BufferAttribute(plus[n][0], plus[n][1])); q.setIndex(I); return q; };

// le pont : trois arches en dos d'âne, des avant-becs, un parapet auquel il manque des pierres
function pont() {
  const P = [], N = [], uv = [], I = [], B = [], g = hasard(9), LARG = 1.7, ARCHES = [[-6.7, 2.7], [0, 4.1], [6.7, 2.7]], NAIS = -0.9, n = 116, S = Array.from({ length: n + 1 }, (_, i) => -15 + (i * 30) / n);
  const haut = (s) => 4.15 - 0.0105 * s * s - 0.00002 * s ** 4, bas = (s) => { for (const [c, r] of ARCHES) { const d = Math.abs(s - c); if (d < r) return NAIS + Math.sqrt(r * r - d * d) * 1.02; } return -4; }, bord = (s, y) => Math.min(...ARCHES.map(([c, r]) => Math.abs(Math.hypot(s - c, y - NAIS) - r - 0.28)));
  const quad = (a, b, c, d, nn, U) => { const k = P.length / 3; for (const [i, q] of [a, b, c, d].entries()) { P.push(...q); N.push(...nn); uv.push(...U[i]); B.push(Math.abs(nn[0]) > 0.5 ? bord(q[2], q[1]) : 1); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (let i = 0; i < n; i++) {
    const s = S[i], e = S[i + 1], bs = bas(s + 1e-4), be = bas(e - 1e-4), hs = haut(s), he = haut(e), m = 5;
    for (const x of [-LARG, LARG]) for (let k = 0; k < m; k++) { const a = k / m, b = (k + 1) / m, y = (l, h, t) => l + (h - l) * t; quad([x, y(bs, hs, a), s], [x, y(be, he, a), e], [x, y(be, he, b), e], [x, y(bs, hs, b), s], [Math.sign(x), 0, 0], [[s / 3, y(bs, hs, a) / 3], [e / 3, y(be, he, a) / 3], [e / 3, y(be, he, b) / 3], [s / 3, y(bs, hs, b) / 3]]); }
    quad([-LARG, hs, s], [LARG, hs, s], [LARG, he, e], [-LARG, he, e], [0, 1, 0], [[0, s / 3], [1.1, s / 3], [1.1, e / 3], [0, e / 3]]);
    if (bs > -3 && be > -3) { const c = ARCHES.find(([q, r]) => Math.abs((s + e) / 2 - q) < r), nn = new T.Vector3(0, NAIS - (bs + be) / 2, c[0] - (s + e) / 2).normalize(); quad([-LARG, bs, s], [LARG, bs, s], [LARG, be, e], [-LARG, be, e], nn.toArray(), [[0, s / 3], [1.1, s / 3], [1.1, e / 3], [0, e / 3]]); }
    const p = s > -7.4 && s < -5.4 ? 0.12 : s > 3.2 && s < 4.4 ? 0.28 : 0.72 + (g() - 0.5) * 0.10; for (const c of [-1, 1]) { const x0 = c * LARG, x1 = c * (LARG - 0.32); for (const [x, q] of [[x0, c], [x1, -c]]) quad([x, hs, s], [x, he, e], [x, he + p, e], [x, hs + p, s], [q, 0, 0], [[s / 3, hs / 3], [e / 3, he / 3], [e / 3, (he + p) / 3], [s / 3, (hs + p) / 3]]); quad([x0, hs + p, s], [x1, hs + p, s], [x1, he + p, e], [x0, he + p, e], [0, 1, 0], [[0, s / 3], [0.1, s / 3], [0.1, e / 3], [0, e / 3]]); }
  }
  for (const s of [-4.05, 4.05]) for (const c of [-1, 1]) { const x = c * LARG, w = 0.75, y = 1.9, pt = [x + c * 1.15, s]; for (const q of [-1, 1]) { const nn = new T.Vector3(c * w, 0, q * 1.15).normalize().toArray(); quad([x, -4, s + q * w], [pt[0], -4, s], [pt[0], y - 0.5, s], [x, y, s + q * w], nn, [[0, -1.3], [0.45, -1.3], [0.45, 0.5], [0, 0.6]]); } quad([x, y, s - w], [pt[0], y - 0.5, s], [x, y + 0.5, s], [x, y, s + w], [0, 1, 0], [[0, 0], [0.3, 0.2], [0.2, 0.3], [0, 0.4]]); }
  return geo(P, N, uv, I, { aBord: [B, 1] });
}

export class Ouest {
  constructor(m, l) {
    this.g = new T.Group(); m.scene.add(this.g); const g = hasard(23), sol = (x, z) => l.sol(x, z);
    // le sol du vallon
    { const X = [-31.9, -33, -34.5, -36.5, -39, -42, -45, -48, -51, -54, -57, -60, -63, -66, -69, -73, -78, -84, -92, -102, -118], Z = Array.from({ length: 29 }, (_, i) => -44 + i * 3.2), P = [], N = [], I = []; for (const x of X) for (const z of Z) { P.push(x, sol(x, z) - (x > -32 ? 0.03 : 0), z); N.push(...new T.Vector3(sol(x - 0.6, z) - sol(x + 0.6, z), 1.2, sol(x, z - 0.6) - sol(x, z + 0.6)).normalize().toArray()); } for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) { const k = i * Z.length + j; I.push(k, k + 1, k + Z.length, k + 1, k + Z.length + 1, k + Z.length); }
      const o = new T.Mesh(geo(P, N, null, I), matiere(`varying vec3 vN; void main(){ vN = normal; sortie(position); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `uniform sampler2D uHc, uGc; varying vec3 vN; void main(){ vec3 n = normalize(vN), a = texture2D(uHc, vP.xz / 3.1).rgb; float ch = 1. - smoothstep(.5, 1.6, abs(vP.z - 3. + (vP.x + 32.) * .11 + sin(vP.x * .3) * .5)); a = mix(a, texture2D(uGc, vP.xz / 2.4).rgb, ch * smoothstep(-52., -48., vP.x)); vec3 c = teinte(a) * (uCielC * (.55 + .45 * n.y) + uAubeC * max(dot(n, uAubeD), 0.) * 1.15 + uLuneC * max(dot(n, uLuneD), 0.)); gl_FragColor = vec4(finir(c), 1.); }`, { uHc: u(l.t.herbeC), uGc: u(l.t.cheminC) })); this.g.add(o); }
    // le pont, en travers du regard, à demi dans la brume
    { const o = (this.pont = new T.Mesh(pont(), matiere(`attribute float aBord; varying float vB; varying vec3 vN; varying vec2 vU; void main(){ vec4 P = modelMatrix * vec4(position, 1.); vB = aBord; vU = uv; vN = normalize(mat3(modelMatrix) * normal); sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P; }`, `uniform sampler2D uC; varying float vB; varying vec3 vN; varying vec2 vU; void main(){ vec3 n = normalize(vN); vec3 a = texture2D(uC, vU).rgb; a *= mix(.62, 1.12, smoothstep(.0, .16, abs(vB - .26))) * mix(.45, 1., smoothstep(-2.2, .6, vP.y)); a = mix(a, a * vec3(.62, .80, .45), smoothstep(1.4, -1., vP.y) * .7); vec3 c = teinte(a * .85) * (uCielC * (.62 + .38 * n.y) + uAubeC * max(dot(n, uAubeD), 0.) * 1.25 + uLuneC * max(dot(n, uLuneD), 0.)); gl_FragColor = vec4(finir(c), 1.); }`, { uC: u(l.t.murC) }, {}, { side: T.DoubleSide }))); o.position.set(-60, 0.35, -8.8); o.rotation.y = -0.42; this.g.add(o); o.updateMatrixWorld(true); }
    // des arbres nus au bord du chemin et sur les flancs, de plus en plus pâles
    { const C = [], ajoute = (x, z, h, i) => C.push([x, z, h, i]); for (const q of [[-27.5, -3.6, 8.2, 0], [-30.5, 12.6, 7.4, 1], [-36, -7.5, 9.5, 2], [-37.5, 14.2, 8.6, 3], [-41, -4.8, 7.4, 1], [-44, -12, 11, 4], [-47, -9.6, 9, 5]]) ajoute(...q);
      for (let i = 0; i < 74; i++) { const x = -40 - g() * 62, c = g() < 0.62 ? -1 : 1, z = 2 + (x + 40) * 0.30 + c * (13 + g() * 24 + Math.max(0, -x - 74) * -0.32); if (z > 9 && x > -60) continue; ajoute(x, z, 6 + g() * 6, g() < 0.55 ? (g() * 4) | 0 : 4 + (g() < 0.5 ? 1 : 0)); }
      C.sort((a, b) => a[0] - b[0]); const P = [], uv = [], I = [], F = []; for (const [x, z, h, i] of C) { const y = sol(x, z) - 0.25, k = P.length / 3, w = (h * 338) / 510 / 2, a = Math.atan2(z - 6, x + 13), cx = -Math.sin(a) * w, cz = Math.cos(a) * w, m = g() < 0.5, U0 = i < 4 ? (i % 2) * 340 : 684, V0 = i < 4 ? (i >> 1) * 512 : (i - 4) * 512, u0 = U0 / 1024, u1 = (U0 + 338) / 1024, v0 = V0 / 1024, v1 = (V0 + 510) / 1024; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x + cx * s, y + h * t, z + cz * s); uv.push((s < 0) !== m ? u0 : u1, v1 + (v0 - v1) * t); F.push(t, i < 4 ? 0 : 1); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      const o = new T.Mesh(geo(P, null, uv, I, { aF: [F, 2] }), matiere(`attribute vec2 aF; varying vec2 vU, vF; void main(){ vU = uv; vF = aF; vec3 P = position; P.x += sin(uTemps * .7 + position.z) * .05 * aF.x * aF.x; sortie(P); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, `uniform sampler2D uA; varying vec2 vU, vF; void main(){ float a = texture2D(uA, vU).r; if (a < .04) discard; float b = texture2D(uA, vU + vec2(.0035, .002)).r; vec3 al = mix(vec3(.050, .040, .032), vec3(.026, .044, .026), vF.y); vec3 c = teinte(al) * (uCielC * .8 + uAubeC * (.16 + .75 * clamp(a - b + .1, 0., 1.)) + uLuneC * .35); gl_FragColor = vec4(finir(c), smoothstep(.04, .5, a)); }`, { uA: u(arbres()) }, {}, { transparent: true, depthWrite: false, side: T.DoubleSide })); o.renderOrder = 3; o.frustumCulled = false; this.g.add(o); }
    // des nappes de brume qui glissent dans le vallon
    { const P = [], uv = [], I = [], S = []; for (const [x, y, z, w, h] of [[-78, 1.6, -9, 80, 9], [-66, 0.7, -5, 66, 6.4], [-52, 0.2, -1, 54, 4.2], [-44, 0.2, 2, 44, 3.4], [-38, 0.5, 3, 34, 3.0]]) { const k = P.length / 3, n = 20, m = 4; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = (i / n) * 2 - 1, t = (j / m) * 2 - 1, Y = y + (t * h) / 2, Q = z + (s * w) / 2; P.push(x + s * s * 3, Y, Q); uv.push(s, t); S.push(w / 60, x * 0.137, Y - Math.max(-1.25, sol(x + s * s * 3, Q))); if (i < n && j < m) { const e = k + i * (m + 1) + j; I.push(e, e + 1, e + m + 1, e + 1, e + m + 2, e + m + 1); } } }
      const o = new T.Mesh(geo(P, null, uv, I, { aS: [S, 3] }), matiere(`attribute vec3 aS; varying vec2 vU; varying vec3 vS; void main(){ vU = uv; vS = aS; sortie(position); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `uniform sampler2D uN; varying vec2 vU; varying vec3 vS; void main(){ vec2 p = vec2(vU.x * vS.x + vS.y, vU.y * .11 + vS.y); float n = texture2D(uN, p + uTemps * vec2(.0040, .0006)).r * .6 + texture2D(uN, p * 2.3 - uTemps * vec2(.0062, 0.)).r * .4; float a = smoothstep(.30, .72, n + .16 * (1. - abs(vU.y))) * (1. - smoothstep(.45, 1., abs(vU.x))) * smoothstep(1., .1, abs(vU.y)) * smoothstep(-.1, 1.5, vS.z); vec3 c = uAirC * 1.30 + uAubeC * .125 + uLuneC * .014; gl_FragColor = vec4(finir(c), a * .74); }`, { uN: u(l.nuees) }, {}, { transparent: true, depthWrite: false, side: T.DoubleSide })); o.renderOrder = 6; o.frustumCulled = false; this.g.add(o); }
    // quelqu'un garde une lampe allumée, là-bas
    { const p = this.pont.localToWorld(new T.Vector3(1.4, 4.9, 6.4)); this.lampe = p; const o = new T.Mesh(new T.PlaneGeometry(1, 1), matiere(`varying vec2 vU; void main(){ vU = uv * 2. - 1.; vec4 v = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); v.xy += position.xy * 4.2; vP = vec3(0.); vVie = 1.; vBrume = vec4(0., 0., 0., 1.); gl_Position = projectionMatrix * v; }`, `varying vec2 vU; void main(){ float r = length(vU), f = .86 + .14 * sin(uTemps * 5.3) * sin(uTemps * 1.9 + 1.); gl_FragColor = vec4(vec3(1., .60, .24) * (smoothstep(.085, .02, r) * 1.5 + .42 * exp(-r * 6.5) * (1. - r)) * f * step(r, 1.), 1.); }`, {}, {}, { transparent: true, depthWrite: false, blending: T.AdditiveBlending })); o.position.copy(p); o.renderOrder = 7; this.g.add(o); }
  }
}
