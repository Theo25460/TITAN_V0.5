// Les lueurs du lieu, une seule nuée de points. Des lucioles dorées se rassemblent là où poser le doigt et montrent le geste (elles blanchissent à mesure qu'on avance) ; d'autres, vertes, vivent sur le ponton.
// Le jour venu, ce sont des papillons blancs qui font les mêmes danses.
// Sous l'œil du héron, une lueur qui bouge devient grise, s'éteint et tombe : c'est là qu'on voit ce que l'on risque.
import * as T from "../lib/three.mjs";
import { U } from "./lumiere.mjs";
const M = 17, G = 9, N = 76, doux = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, VERTE = [0.80, 1.0, 0.42], OR = [1.0, 0.70, 0.28], CLAIR = [1.0, 0.92, 0.70], CENDRE = [0.50, 0.55, 0.62];

export class Lueurs {
  constructor(moteur, lieu) {
    this.m = moteur; this.l = lieu; this.t = 0; const g = new T.BufferGeometry(), f = (n, k) => { const a = new T.BufferAttribute(new Float32Array(N * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.P = f("position", 3); this.C = f("aC", 4); this.S = f("aS", 3); this.u = { uPx: { value: 1.5 } }; this.jour = 0;
    // aC : la couleur, et ce que c'est (0 : de la lumière, 1 : de la cendre, 2 : un papillon ; aC est alors l'ouverture des ailes, le penché, la teinte). aS : la taille à l'écran, la force, et où (0 : dans le lieu, 1 : sur l'écran)
    const m = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aC; attribute vec3 aS; uniform float uPx; varying vec4 vC; varying float vI; void main(){ vC = aC; vI = aS.y; vec4 q = aS.z > .5 ? vec4(position.xy, -1., 1.) : projectionMatrix * viewMatrix * vec4(position, 1.); gl_Position = vI < .004 ? vec4(2., 2., 2., 1.) : q; gl_PointSize = aS.x * uPx * (aS.z > .5 ? 1. : clamp(5. / q.w, .5, 1.6)); }`,
      fragmentShader: `precision mediump float; varying vec4 vC; varying float vI;
        vec4 papillon(vec2 q){ float a = vC.y, c = cos(a), s = sin(a); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); float x = abs(q.x) / vC.x, h = length(vec2(x - .44, q.y + .24 + x * .22) / vec2(.44, .40)), b = length(vec2(x - .30, q.y - .30) / vec2(.30, .34)), m = min(h, b), k = smoothstep(1., .82, m), o = smoothstep(.10, .05, abs(q.x)) * smoothstep(.50, .42, abs(q.y - .02)); vec3 t = mix(vec3(.96, .95, .88), vec3(1., .80, .30), vC.z) * (.80 + .20 * vC.x) * (1. - .45 * smoothstep(.62, .98, m)); return vec4(mix(t * k, vec3(.10, .08, .07), o), max(k, o)) * vI; }
        void main(){ vec2 q = gl_PointCoord * 2. - 1.; if (vC.a > 1.5) { gl_FragColor = papillon(q); return; } float d = length(q); if (d > 1.) discard; float l = pow(1. - d, 3.) * .8 + smoothstep(.26, .08, d); float e = smoothstep(1., .5, length(q * vec2(1., 1.9))); gl_FragColor = mix(vec4(mix(vC.rgb, vec3(1.), smoothstep(.22, .0, d) * .55) * l * vI, 0.), vec4(vC.rgb * e * vI, e * vI), vC.a); }` });
    const o = (this.o = new T.Points(g, m)); o.frustumCulled = false; o.renderOrder = 20; o.visible = false; moteur.scene.add(o); moteur.surNiveau.push((q) => (this.u.uPx.value = Math.min(q.points, devicePixelRatio || 1)));
    this.vol = Array.from({ length: M }, (_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, ph: i * 2.399, w: 0.8 + ((i * 7) % 5) * 0.14, k: 26 + ((i * 11) % 7) * 7, la: 0 })); this.tem = []; this.cen = Array.from({ length: N - M - G }, () => ({ t: 9, p: new T.Vector3(), v: new T.Vector3() })); this.nc = 0;
  }
  met(i, x, y, z, c, matiere, taille, force, ecran) { this.P.setXYZ(i, x, y, z); this.C.setXYZW(i, c[0], c[1], c[2], matiere); this.S.setXYZ(i, taille, force, ecran); }
  // là où poser le doigt : x, y sur l'écran en points ; `geste` donne la danse, `tenu` et `k` la resserrent
  repere(r) { this.r = r; }
  // des lucioles posées dans le lieu ; `fixe` : elle ne bouge pas
  peupler(liste) { this.tem = liste.map((q, i) => ({ ...q, p: q.o.clone(), i, vie: 0, mort: 0 })); }
  // une lumière que l'on étouffe : des étincelles qui virent au gris et tombent
  cendre(p, n = 1, force = 1) { for (let i = 0; i < n; i++) { const c = this.cen[(this.nc = (this.nc + 1) % this.cen.length)], a = Math.random() * 6.283; c.t = 0; c.d = 1.5 + Math.random() * 1.1; c.p.copy(p); c.v.set(Math.cos(a) * 0.45, 0.35 + Math.random() * 0.7, Math.sin(a) * 0.45).multiplyScalar(force); c.f = 0.7 + Math.random() * 0.5; } }
  avance(dt) {
    this.t += dt; const t = this.t, r = this.r, L = this.m.toile.clientWidth || innerWidth, H = this.m.toile.clientHeight || innerHeight; let vu = false;
    this.fr = (this.fr || 0) + ((r ? 1 : 0) - (this.fr || 0)) * Math.min(1, dt * (r ? 5 : 9)); if (r) this.r0 = r; const q = r || this.r0;
    if (q && this.fr > 0.01) { vu = true; this.ca = (this.ca || 0) + ((q.cache || 0) - (this.ca || 0)) * Math.min(1, dt * 6); const la = this.fr * (1 - this.ca), pouls = Math.pow(Math.max(0, Math.sin(t * 3.4)), 3), pres = q.pres, n = this.jour > 0.5 ? 8 : M - 1, ge = pres ? q.geste : ""; this.serre = (this.serre || 0) + ((q.tenu ? 1 : 0) - (this.serre || 0)) * Math.min(1, dt * 9); this.lx ??= q.x; this.ly ??= q.y; if (Math.hypot(q.x - this.lx, q.y - this.ly) > 120) for (const f of this.vol) { const a = f.ph * 1.7, R = 46 + (f.k % 40); f.x = q.x + Math.cos(a) * R; f.y = q.y + Math.sin(a) * R; f.vx = f.vy = f.la = 0; } this.lx = q.x; this.ly = q.y;
      for (let i = n + 1; i < M; i++) { const f = this.vol[i]; f.la *= 1 - Math.min(1, dt * 5); this.S.setY(i, f.la > 0.02 ? this.S.getY(i) * 0.9 : 0); }
      for (let i = 1; i <= n; i++) { const f = this.vol[i], aile = this.jour * n > i - 0.5; let x, y, I = 1, s = 8; const a = f.ph + t * f.w, u = (t * 0.75 + i / n) % 1;
        if (q.bord !== null && q.bord !== undefined) { const c = Math.cos(q.bord), d = -Math.sin(q.bord), v = (u - 0.75) * 62; x = c * v - d * Math.sin(f.ph * 3) * 7 * (1 - u); y = d * v + c * Math.sin(f.ph * 3) * 7 * (1 - u); I = Math.sin(Math.PI * Math.min(1, u * 1.15)); }
        else if (!pres) { const R = 7 + (i % 4) * 3; x = Math.cos(a * 1.5) * R; y = Math.sin(a * 1.5) * R * 0.8; I = i < 8 ? 0.85 : 0; s = 6.5; }
        else if (ge === "tourne") { const b = t * 3.1 - i * 0.15; x = Math.cos(b) * 44; y = Math.sin(b) * 44; I = 1 - (i / n) * 0.85; s = 11 - (i / n) * 5; }
        else if (ge === "tire" || ge === "monte") { const c = ge === "tire" ? 1 : -1; x = Math.sin(f.ph * 5) * 9 * (1 - u * 0.6); y = c * (u * 96 - 22); I = Math.sin(Math.PI * u); }
        else if (ge === "ouvre") { x = 26 - u * 96; y = Math.sin(f.ph * 5) * 12 - Math.sin(Math.PI * u) * 16; I = Math.sin(Math.PI * u); }
        else if (ge === "pousse") { const [c, d] = q.dir || [1, 0], v = u * 104 - 30, w = Math.sin(f.ph * 5) * 9 * (1 - u * 0.5); x = c * v - d * w; y = d * v + c * w; I = Math.sin(Math.PI * u); }
        else if (ge === "frotte") { const b = t * 5.2 - i * 0.13; x = Math.sin(b) * 40; y = Math.sin(b * 2) * 9 + ((i % 3) - 1) * 3; I = 1 - (i / n) * 0.8; s = 10.5 - (i / n) * 4.5; }
        else if (ge === "tape") { const b = (t * 1.5) % 1, R = b < 0.35 ? 30 * (1 - b / 0.35) + 4 : 4 + 34 * Math.sqrt((b - 0.35) / 0.65); x = Math.cos(f.ph) * R; y = Math.sin(f.ph) * R * 0.6; I = b < 0.35 ? 0.5 + b * 1.8 : 1.15 * (1 - (b - 0.35) / 0.65); }
        else if (ge === "ecarte") { const c = i % 2 ? 1 : -1; x = c * (6 + u * 66); y = Math.sin(f.ph * 5) * 8; I = Math.sin(Math.PI * Math.min(1, u * 1.1)); }
        else { const R = (22 + (i % 5) * 4.5) * (1 - 0.42 * pouls); x = Math.cos(a) * R; y = Math.sin(a) * R * 0.86; I = 0.75 + 0.35 * pouls; }
        if (this.serre > 0.01 && ge !== "tourne") { const R = 6 + (i % 4) * 4, b = a * 4; x += (Math.cos(b) * R - x) * this.serre * 0.8; y += (Math.sin(b) * R - y) * this.serre * 0.8; I += 0.35 * this.serre; }
        const dx = q.x + x - f.x, dy = q.y + y - f.y, K = f.k * (ge || q.tenu ? 4 : 1.2), D = 2 * Math.sqrt(K) * 0.8, h = Math.min(dt, 0.05); f.vx += (dx * K - f.vx * D) * h; f.vy += (dy * K - f.vy * D) * h; f.x += f.vx * h; f.y += f.vy * h; f.la += ((r ? 1 : 0) - f.la) * Math.min(1, dt * 3.5);
        const gagne = q.k * n > i - 0.5, sc = 0.72 + 0.28 * Math.sin(t * (3 + f.w * 3) + f.ph * 9); if (aile) { const w = Math.sin(t * (13 + f.w * 5) + f.ph * 7), sx = f.x + Math.sin(t * 2.3 + f.ph * 3) * 5, sy = f.y + Math.sin(t * 3.1 + f.ph) * 6 - w * 2; this.met(i, (sx / L) * 2 - 1, 1 - (sy / H) * 2, 0, [0.18 + 0.82 * Math.abs(w), Math.sin(f.ph + t * 0.7) * 0.55 + Math.max(-0.5, Math.min(0.5, f.vx * 0.004)), gagne ? 1 : 0], 2, (pres ? 19 : 15) * (0.85 + 0.3 * ((i * 5) % 7) / 7), Math.min(1, I * 1.4) * f.la * la, 1); }
        else this.met(i, (f.x / L) * 2 - 1, 1 - (f.y / H) * 2, 0, gagne ? CLAIR : OR, 0, s * (gagne ? 1.45 : 1) * 1.5, I * f.la * la * sc, 1); }
      this.met(0, (q.x / L) * 2 - 1, 1 - (q.y / H) * 2, 0, OR, 0, (pres ? 96 : 46) * (1 + 0.25 * this.serre + 0.5 * q.k), (pres ? 0.20 + 0.10 * pouls + 0.22 * this.serre : 0.16) * la * (1 - 0.6 * this.jour), 1); }
    else for (let i = 0; i < M; i++) this.S.setY(i, 0);
    // les lucioles du ponton
    const R = U.uGris.value, w = this.pw ||= new T.Vector3();
    for (let i = 0; i < G; i++) { const f = this.tem[i]; if (f?.fini && R.w < 0.05 && (f.repos = (f.repos || 0) + dt) > 3) { Object.assign(f, { fini: false, mort: 0, vie: 0, repos: 0 }); f.p.copy(f.o); } if (!f || f.fini) { this.S.setY(M + i, 0); continue; } vu = true; f.vie = Math.min(1, f.vie + dt * 0.9); const s = f.i * 1.7;
      if (!f.mort) { if (!f.fixe) w.set(Math.sin(t * 0.9 + s) * 0.62 + Math.sin(t * 2.1 + s * 3) * 0.12, Math.sin(t * 1.3 + s * 2) * 0.24, Math.cos(t * 0.7 + s) * 0.55).add(f.o), f.p.lerp(w, Math.min(1, dt * 3));
        if (!f.fixe && R.w > 0.4 && Math.hypot(f.p.x - R.x, f.p.z - R.y) < R.z * 0.8) { f.mort = 0.001; f.v = 0; this.surMort?.(f.p); } }
      else { f.mort += dt; if (f.mort > 0.35) { f.v = Math.min(0.75, f.v + dt * 1.3); f.p.y -= f.v * dt; f.p.x += Math.sin(f.mort * 5 + s) * 0.28 * dt; } const bas = f.bas ?? U.uAir.value.w + 0.02; if (f.p.y < bas) { f.fini = true; if (bas < -1.1) this.l.rond(f.p.x, f.p.z, 0.4); } }
      const e = f.mort ? doux(f.mort, 0, 0.4) : 0, c = [0, 1, 2].map((k) => VERTE[k] + (CENDRE[k] - VERTE[k]) * e), b = f.fixe ? 1 : 0.62 + 0.38 * Math.sin(t * 2.3 + s * 5); this.met(M + i, f.p.x, f.p.y, f.p.z, c, e, (f.mort ? 15 - 7 * e : 24) * (f.taille || 1), f.vie * (f.mort ? 0.9 : b * 1.15), 0); }
    for (let i = 0; i < this.cen.length; i++) { const c = this.cen[i], j = M + G + i; if (c.t >= (c.d || 0)) { this.S.setY(j, 0); continue; } vu = true; c.t += dt; c.v.y -= dt * 1.5; c.v.multiplyScalar(1 - Math.min(1, dt * 1.6)); c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(c.t * 6 + i) * 0.10 * dt; const e = doux(c.t, 0.10, 0.45), z = doux(c.t, c.d, c.d * 0.6); this.met(j, c.p.x, c.p.y, c.p.z, [0, 1, 2].map((k) => OR[k] + (CENDRE[k] - OR[k]) * e), e, (9 - 3 * e) * c.f, z * (1 - 0.15 * e), 0); }
    this.o.visible = vu; if (vu) this.P.needsUpdate = this.C.needsUpdate = this.S.needsUpdate = true;
  }
}
