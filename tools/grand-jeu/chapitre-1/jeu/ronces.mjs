// Les ronces du chemin perdu : de vraies tiges qui s'arquent d'un bord à l'autre, avec leurs épines et leurs feuilles. Elles poussent et se retirent le long d'elles-mêmes ; dessous, on devine le chemin.
import * as T from "../lib/three.mjs";
import * as L from "./lumiere.mjs";
const { matiere } = L.morceaux, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const hasard = (s) => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
const doux = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const milieu = (x) => 5.2 + 3 * doux(x, -17, -6);                                          // le chemin du pont
const SOMMET = `attribute vec3 aAxe; attribute vec4 aInfo; attribute vec3 aTe; uniform float uRonce, uVent, uPlie; varying vec3 vN, vTe;
void main(){ float pousse = (1. - smoothstep(uRonce - .8, uRonce + 2.6, aInfo.y)) * 1.18, k = clamp((pousse - aInfo.x) * 7., 0., 1.); vec3 P = aAxe + (position - aAxe) * k;
  P.y -= (1. - smoothstep(0., 1., pousse)) * aInfo.x * .35; float v = sin(uTemps * 1.3 + aInfo.z) * .5 + sin(uTemps * 2.9 + aInfo.z * 2.) * .22; { float f = smoothstep(uRonce - 3.8, uRonce - .4, aInfo.y) * aInfo.x * (1.6 - .6 * aInfo.x), g = uPlie * (.75 + .25 * sin(aInfo.z * 3.)); P.z -= g * f; P.y -= abs(g) * f * .30; P.x -= abs(g) * f * .22; }
  P += vec3(.022, .010, .018) * v * uVent * aInfo.x * (1. + aInfo.w * .8);
  vN = normal; vTe = aTe; sortie(P); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const FRAGMENT = `varying vec3 vN, vTe; void main(){ vec3 n = normalize(vN), V = normalize(cameraPosition - vP); float dos = dot(n, V) < 0. ? -1. : 1.; n *= dos; vec3 a = teinte(vTe); float b = pow(1. - abs(dot(n, V)), 3.), tr = max(-dot(n, uAubeD), 0.) * .45;
  vec3 c = a * (uCielC * (.50 + .50 * n.y) + uAubeC * (max(dot(n, uAubeD), 0.) * 1.3 + tr) + uLuneC * max(dot(n, uLuneD), 0.) + lanterne(vP, n, .4)) + (uCielC * .05 + uLuneC * .05) * b; gl_FragColor = vec4(finir(c), 1.); }`;

export function planterRonces(lieu) {
  const g = hasard(77), P = [], N = [], A = [], Q = [], C = [], I = [], K = []; let n = 0;
  const met = (p, nn, axe, t, bx, ph, f, c) => { P.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); A.push(axe.x, axe.y, axe.z); Q.push(t, bx, ph, f); C.push(c[0], c[1], c[2]); return n++; };
  const tige = (bx, cote, long, haut, R, feuillu, biais = null) => {
    const zc = milieu(bx), z0 = zc + cote * (1.35 + g() * 0.9), cap = biais ?? (g() - 0.5) * 2.1, dx = Math.sin(cap) * long, dz = -cote * Math.cos(cap) * long, ph = g() * 6.28, S = 15, pts = [], serp = 0.12 + g() * 0.20, pic = 0.32 + g() * 0.42, tombe = 0.88 + g() * 0.10;
    for (let i = 0; i <= S; i++) { const t = i / S, x = bx + dx * t + Math.sin(t * 7 + ph) * serp * t, z = z0 + dz * t + Math.cos(t * 5 + ph) * serp * t, arc = haut * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t * tombe + 0.03, Math.log(0.5) / Math.log(pic)))), 0.85), sol = lieu.sol(x, z); pts.push(V(x, sol - 0.10 * (1 - doux(t, 0, 0.12)) - 0.01 + arc * doux(t, -0.02, 0.16) + (0.03 + haut * 0.05) * Math.sin(t * 9 + ph) * doux(t, 0, 0.2), z)); }
    const teinte = 0.8 + g() * 0.5, brun = [0.036 * teinte, 0.024 * teinte, 0.021 * teinte], F = [];
    for (let i = 0; i <= S; i++) { const d = pts[Math.min(S, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), s = V(0, 1, 0).cross(d).normalize(), h = d.clone().cross(s); F.push([d, s, h]); }
    const base = n; for (let i = 0; i <= S; i++) { const t = i / S, r = R * (1 - 0.72 * t), [, s, h] = F[i]; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, q = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(h, Math.sin(a)); met(pts[i].clone().addScaledVector(q, r), q, pts[i], t, bx, ph, 0, brun); } }
    for (let i = 0; i < S; i++) for (let k = 0; k < 5; k++) { const a = base + i * 5 + k, b = base + i * 5 + (k + 1) % 5; I.push(a, a + 5, b, b, a + 5, b + 5); }
    // les épines
    for (let t = 0.05; t < 0.95; t += 0.045 + g() * 0.03) { const u = t * S, i = Math.floor(u), p = pts[i].clone().lerp(pts[i + 1], u - i), [d, s, h] = F[i], a = g() * 6.283, q = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(h, Math.sin(a)), r = R * (1 - 0.72 * t), l = 0.016 + r * 1.3, w = d.clone().multiplyScalar(0.007), e = q.clone().cross(d).multiplyScalar(0.005), b0 = p.clone().addScaledVector(q, r * 0.7), bout = b0.clone().addScaledVector(q, l).addScaledVector(d, -l * 0.5), c = [0.20, 0.10, 0.07]; const x = met(b0.clone().add(w), q, p, t, bx, ph, 0, brun), y = met(b0.clone().sub(w).add(e), q, p, t, bx, ph, 0, brun), z = met(b0.clone().sub(w).sub(e), q, p, t, bx, ph, 0, brun), o = met(bout, q, p, t, bx, ph, 0, c); K.push(x, y, o, y, z, o, z, x, o); }
    // les feuilles, par trois, pliées sur leur nervure
    for (let t = 0.14 + g() * 0.06; t < 1.0; t += (0.075 + g() * 0.06) / feuillu) { const u = Math.min(t, 0.999) * S, i = Math.floor(u), p = pts[i].clone().lerp(pts[i + 1], u - i), [d, s] = F[i], c0 = g() < 0.5 ? 1 : -1, pet = p.clone().addScaledVector(s, c0 * 0.05).add(V(0, 0.02 + g() * 0.03, 0)), T0 = 0.75 + g() * 0.5, mort = g() < 0.28, col = mort ? [0.16 * T0, 0.075 * T0, 0.030 * T0] : [0.050 * T0, 0.092 * T0, 0.026 * T0];
      for (let k = -1; k < 2; k++) { const a = k * 1.05 + (g() - 0.5) * 0.3, av = s.clone().multiplyScalar(c0 * Math.cos(a)).addScaledVector(d, Math.sin(a)).add(V(0, -0.15 - g() * 0.35, 0)).normalize(), lat = V(0, 1, 0).cross(av).normalize(), up = av.clone().cross(lat).normalize(); if (up.y < 0) up.negate(); const l = (k === 0 ? 0.105 : 0.078) * (0.8 + g() * 0.5), w = l * 0.36, pli = w * 0.45, o0 = pet.clone(), pt = (x, y, h) => o0.clone().addScaledVector(av, x * l).addScaledVector(lat, y * w).addScaledVector(up, h), f1 = up.clone().addScaledVector(lat, -0.5).normalize(), f2 = up.clone().addScaledVector(lat, 0.5).normalize(), cl = col.map((v) => v * 1.35);
        for (const [sg, nn] of [[1, f1], [-1, f2]]) { const a0 = met(pt(0, 0, 0), nn, p, t, bx, ph, 1, col), a1 = met(pt(0.55, 0, -pli * 0.4), nn, p, t, bx, ph, 1, col), a2 = met(pt(1.05, 0, -pli * 1.1), nn, p, t, bx, ph, 1, cl), b1 = met(pt(0.30, sg, pli), nn, p, t, bx, ph, 1, cl), b2 = met(pt(0.72, sg * 0.72, pli * 0.4), nn, p, t, bx, ph, 1, cl); K.push(a0, b1, a1, a1, b1, b2, a1, b2, a2); } } }
  };
  // devant : quelques grandes tiges nettes ; derrière, de plus en plus emmêlées
  const D = [[-8.9, 1, 3.1, 0.16, 0.015, 1.3, 0.55], [-9.2, -1, 2.7, 0.62, 0.018, 1.3, -0.35], [-9.5, 1, 2.2, 0.22, 0.013, 1.4, -0.9], [-9.9, 1, 3.5, 1.02, 0.021, 1.2, 0.25], [-10.2, -1, 2.4, 0.34, 0.014, 1.4, 0.8], [-10.6, -1, 3.6, 1.30, 0.021, 1.1, -0.15], [-10.9, 1, 2.5, 0.52, 0.016, 1.3, -0.6]]; for (const q of D) tige(...q);
  for (let i = 0; i < 17; i++) tige(-11.3 - i * 0.50 - g() * 0.5, g() < 0.5 ? 1 : -1, 2.0 + g() * 1.6, 0.25 + g() * g() * 1.25, 0.012 + g() * 0.007, i < 9 ? 1.0 : 0.6);
  // deux endroits où elles barrent vraiment le passage, à hauteur de poitrine : c'est là qu'on les écarte
  for (const x of [-11.0, -14.6]) for (let i = 0; i < 9; i++) tige(x - i * 0.10 - g() * 0.08, i % 2 ? 1 : -1, 2.5 + g() * 0.9, 0.45 + (i % 3) * 0.42 + g() * 0.18, 0.012 + g() * 0.009, 0.95, (g() - 0.5) * 0.7);
  const o = new T.BufferGeometry(), f = (nom, v, k) => o.setAttribute(nom, new T.Float32BufferAttribute(v, k)); f("position", P, 3); f("normal", N, 3); f("aAxe", A, 3); f("aInfo", Q, 4); f("aTe", C, 3); const loin = I.length; o.setIndex(I.concat(K)); o.computeBoundingSphere();
  const m = new T.Mesh(o, matiere(SOMMET, FRAGMENT, { uRonce: L.ronce, uPlie: L.plie, uVent: L.U.uVent }, {}, { side: T.DoubleSide })); m.frustumCulled = true; m.onBeforeRender = (r, s, c) => { const d = Math.hypot(c.position.x + 11, c.position.z - 7); o.setDrawRange(0, d > 21 ? 0 : d > 13.5 ? loin : Infinity); };   /* de loin, les tiges seules */ lieu.m.scene.add(m); return m;
}
