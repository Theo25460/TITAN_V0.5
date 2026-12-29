// Le feu : la flamme simulée dans Blender, les braises, les étincelles, la fumée. Une seule force, de 0 (une braise) à 1.
import * as T from "../lib/three.mjs";
import { U, morceaux } from "./lumiere.mjs";
import { hasard } from "./lieu.mjs";

const { matiere, u } = morceaux;
const COLS = 9, CASES = 54, LIGNES = 6;

export class Feu {
  constructor(moteur, feuille, x = 0, y = 0.02, z = 0) {
    this.force = 0; this.vise = 0; this.lueur = 0; this.souffle = 0; this.o = new T.Vector3(x, y, z); this.t = 0;
    const s = moteur.scene, u1 = (this.u = { uF: u(feuille), uA: u(new T.Vector2()), uB: u(new T.Vector2()), uM: u(0), uForce: u(0), uBraise: u(0), uSouffle: u(0) });
    // deux flammes qui se croisent, pas la même image : le feu a une épaisseur
    const P = [], V = [], I = []; for (let k = 0; k < 2; k++) for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { P.push(a, b, k); V.push(a + 0.5, 1 - b); }
    for (let k = 0; k < 2; k++) I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(V, 2)); g.setIndex(I);
    const f = matiere(/* glsl */ `varying vec2 vU; varying float vK, vPres; uniform float uForce, uSouffle;
      void main(){ vec3 c = vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}); vec3 v = cameraPosition - c; v.y = 0.; v = normalize(v); vec3 d = vec3(v.z, 0., -v.x); float k = position.z; vK = k; vU = uv;
        float e = mix(1., .72, k) * (.42 + .58 * uForce); vec3 P = c + d * (position.x * 1.0 * e + (k * .10 - .02)) + v * (.05 - k * .12) + vec3(0., position.y * 1.30 * e * (.75 + .35 * uForce) - .03, 0.);
        P.xz += vec2(sin(uTemps * 1.3) * .05, cos(uTemps * 1.1) * .03) * position.y * position.y; sortie(P); vPres = smoothstep(.7, 1.9, distance(cameraPosition, P)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
      /* glsl */ `varying float vPres; uniform sampler2D uF; uniform vec2 uA, uB; uniform float uM, uForce; varying vec2 vU; varying float vK;
      void main(){ vec2 e = vec2(1. / ${COLS}., 1. / ${LIGNES}.), q = clamp(vU, vec2(.01), vec2(.99)); if (vK > .5) q.x = 1. - q.x;
        vec4 a = texture2D(uF, (mix(uA, uA.yx * 0. + mod(uA + vec2(5., 4.), vec2(${COLS}., ${LIGNES}.)), vK) + q) * e), b = texture2D(uF, (mix(uB, mod(uB + vec2(5., 4.), vec2(${COLS}., ${LIGNES}.)), vK) + q) * e);
        vec4 t = mix(a, b, uM); vec3 c = pow(t.rgb, vec3(2.2)) * t.a * uForce; c *= mix(vec3(1.), vec3(1., .9, .75), .5) * 3.4; c = c / (1. + c * .32); c *= vBrume.a;
        gl_FragColor = vec4(pow(c * .8, vec3(1. / 2.2)) * smoothstep(0., .06, 1. - vU.y) * (.12 + .88 * vPres), 1.); }`, u1, {}, { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, transparent: true, depthWrite: false });
    this.flamme = new T.Mesh(g, f); this.flamme.frustumCulled = false; this.flamme.renderOrder = 8; s.add(this.flamme);
    // les braises : des charbons fendus, noirs dessus, rouges dans les fentes, un peu de cendre ; et le lit de cendre où elles couvent
    const h = hasard(21), NB = 128, val = new Float32Array(NB * NB); for (const [m, w] of [[4, 0.34], [9, 0.28], [21, 0.22], [47, 0.16]]) { const q = Array.from({ length: m * m }, () => h()); for (let Y = 0; Y < NB; Y++) for (let X = 0; X < NB; X++) { const a = (X / NB) * m, b = (Y / NB) * m, A = Math.floor(a), B = Math.floor(b), sx = (a - A) ** 2 * (3 - 2 * (a - A)), sy = (b - B) ** 2 * (3 - 2 * (b - B)), g = (i, k) => q[((k + m) % m) * m + ((i + m) % m)]; val[Y * NB + X] += w * ((g(A, B) * (1 - sx) + g(A + 1, B) * sx) * (1 - sy) + (g(A, B + 1) * (1 - sx) + g(A + 1, B + 1) * sx) * sy); } }
    const grain = new T.DataTexture(new Uint8Array(Array.from(val, (v) => { const c = Math.round(255 * Math.min(1, Math.max(0, (v - 0.5) * 2.2 + 0.5))); return [c, c, c, 255]; }).flat()), NB, NB); grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.minFilter = T.LinearMipmapLinearFilter; grain.magFilter = T.LinearFilter; grain.generateMipmaps = true; grain.needsUpdate = true; u1.uGrain = u(grain);
    const n = 38, bp = [], bn = [], bi = [], bk = [], ico = new T.IcosahedronGeometry(1, 1), ip = ico.attributes.position, bos = (a, b, c, p) => 1 + 0.17 * Math.sin(a * 3.1 + p * 9) * Math.sin(b * 2.7 + p * 5) + 0.13 * Math.sin(c * 4.3 + p * 7);
    for (let k = 0; k < n; k++) { const a = h() * 6.283, r = Math.sqrt(h()) * 0.33, t = 0.024 + h() * 0.030, X = Math.cos(a) * r + x, Z = Math.sin(a) * r + z, Y = y + 0.012 + (0.33 - r) * 0.20 * h(), e = [1 + h() * 0.8, 0.72, 0.8 + h() * 0.5], ph = h(), b0 = bp.length / 3; for (let i = 0; i < ip.count; i++) { const a = ip.getX(i), b = ip.getY(i), c = ip.getZ(i), q = bos(a, b, c, ph) * t; bp.push(X + a * q * e[0], Y + b * q * e[1], Z + c * q * e[2]); bn.push(a, b, c); bk.push(ph, r / 0.33); bi.push(b0 + i); } }
    { const b0 = bp.length / 3, K = 28; bp.push(x, y + 0.012, z); bn.push(0, 1, 0); bk.push(2, 0); for (let i = 0; i <= K; i++) { const a = (i / K) * 6.2832, q = 0.44 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7); bp.push(x + Math.cos(a) * q, y + 0.004, z + Math.sin(a) * q); bn.push(0, 1, 0); bk.push(2, 1); if (i) bi.push(b0, b0 + i + 1, b0 + i); } }
    const gb = new T.BufferGeometry(); gb.setAttribute("position", new T.Float32BufferAttribute(bp, 3)); gb.setAttribute("normal", new T.Float32BufferAttribute(bn, 3)); gb.setAttribute("aB", new T.Float32BufferAttribute(bk, 2)); gb.setIndex(bi);
    this.braises = new T.Mesh(gb, matiere(/* glsl */ `attribute vec2 aB; varying vec2 vB; varying vec3 vN; void main(){ vB = aB; vN = normal; sortie(position); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uBraise, uSouffle; uniform sampler2D uGrain; varying vec2 vB; varying vec3 vN; void main(){
        float lit = step(1.5, vB.x), ph = vB.x; vec3 n = normalize(vN); vec2 q = vP.xz * 7. + vP.y * vec2(5., 9.); float a = texture2D(uGrain, q).r, b = texture2D(uGrain, q * 3.1 + ph).r;
        float bat = .72 + .28 * sin(uTemps * (.7 + fract(ph * 7.) * 1.1) + ph * 40. + a * 5.), chaud = (uBraise * bat + uSouffle * .42);
        // la fente : là où le charbon s'ouvre, plus encore dessous et au milieu du tas
        float fente = smoothstep(.44, .74, a * .55 + b * .45), creux = mix(clamp(.62 - n.y * .55, 0., 1.), .55, lit), rouge = chaud * (creux * .75 + fente * .95 + (b - .5) * .6) * (1.2 - .75 * vB.y);
        rouge = max(rouge, 0.); rouge *= mix(1., smoothstep(1., .25, vB.y) * .8, lit);
        vec3 croute = mix(vec3(.014, .012, .012), vec3(.34, .31, .29), smoothstep(.50, .86, b * .6 + a * .35 + n.y * .18) * mix(.55, .85, lit)); vec3 c = croute * (uFeuC * mix(2.2, 3.4, lit) + uCielC * .9 + uLuneC * .25);
        c += vec3(1., .17, .018) * rouge * 1.5 + vec3(1., .42, .07) * pow(rouge, 2.) * .75 + vec3(1., .72, .32) * max(rouge - 1.25, 0.) * 1.3; if (lit > .5 && vB.y > .80 + .2 * a) discard; gl_FragColor = vec4(finir(c), 1.); }`, u1, {}, { side: T.DoubleSide })); this.braises.frustumCulled = false; s.add(this.braises);
    // les étincelles : chacune connaît son trajet, le téléphone ne calcule rien d'autre
    const N = 70, ep = [], ee = []; for (let i = 0; i < N; i++) { ep.push(h(), h(), h()); ee.push(h()); }
    const ge = new T.BufferGeometry(); ge.setAttribute("position", new T.Float32BufferAttribute(ep, 3)); ge.setAttribute("aE", new T.Float32BufferAttribute(ee, 1));
    this.uE = { uForce: u1.uForce, uSouffle: u1.uSouffle, uHaut: u(1), uEtoile: u(0), uPx: u(1.5), uTemps: U.uTemps };
    this.etincelles = new T.Points(ge, new T.ShaderMaterial({ uniforms: this.uE, vertexShader: /* glsl */ `attribute float aE; uniform float uTemps, uForce, uSouffle, uHaut, uPx; varying vec4 vC;
      void main(){ float d = 1.6 + position.y * 2.2, a = fract(uTemps / d + aE), n = floor(uTemps / d + aE); vec3 r = fract(sin(vec3(n * 12.98 + position.x * 78.2, n * 39.3 + position.y * 11.1, n * 73.1 + position.z * 94.6)) * 43758.5);
        float seuil = .22 + .5 * uForce + uSouffle; float vit = step(r.z, seuil) * step(.12, uForce + uSouffle); float an = r.x * 6.283; vec3 P = vec3(${x.toFixed(3)}, ${(y + 0.15).toFixed(3)}, ${z.toFixed(3)});
        P.y += a * (1.1 + r.y * 2.3) * uHaut; P.xz += vec2(cos(an), sin(an)) * (.10 + a * .42) + vec2(sin(a * 9. + an), cos(a * 8. + an * 2.)) * .09 * a + vec2(.35, .18) * a * a;
        vec4 q = viewMatrix * vec4(P, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(uPx * (5.2 - 3. * a) * 1.8 / -q.z, 1., 6. * uPx); vC = vec4(mix(vec3(1., .80, .42), vec3(1., .28, .06), a) * (1. - a) * (1. - a) * vit * 1.5, 1.); if (vit < .5) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `precision mediump float; varying vec4 vC; void main(){ vec2 p = gl_PointCoord - .5; gl_FragColor = vec4(vC.rgb * smoothstep(.5, .05, length(p)), 1.); }`, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); this.etincelles.frustumCulled = false; this.etincelles.renderOrder = 9; s.add(this.etincelles);
    // la fumée : douze voiles qui montent, orangés en bas, bleus de lune en haut
    const M = 12, gq = new T.InstancedBufferGeometry(); gq.setAttribute("position", new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); gq.setIndex([0, 1, 2, 0, 2, 3]); gq.setAttribute("aS", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: M }, (_, i) => [(i + h() * 0.4) / M, h() * 6.283, h(), 0]).flat()), 4)); gq.instanceCount = M;
    this.fumee = new T.Mesh(gq, matiere(/* glsl */ `attribute vec4 aS; varying vec2 vU; varying vec4 vF; uniform float uForce;
      void main(){ float a = fract(uTemps / 8.5 + aS.x), n = floor(uTemps / 8.5 + aS.x); float r = aS.y + n * 2.4; vec3 c = vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}) + vec3(.55 * a * a + sin(a * 5. + r) * .16 * a, .75 + a * 3.9, .35 * a * a + cos(a * 4. + r) * .14 * a); c.x += a * a * a * 1.4;
        float t = .34 + a * 1.55, k = r + a * (aS.z - .5) * 1.6; vec2 q = mat2(cos(k), sin(k), -sin(k), cos(k)) * position.xy * t; vec4 v = viewMatrix * vec4(c, 1.); v.xy += q; vU = position.xy * 2.; sortie(c);
        float al = smoothstep(0., .12, a) * (1. - a) * (1. - a) * (.10 + .30 * uForce); vec3 lf = uFeuC * .035 / (.35 + a * a * 9.); vF = vec4(lf + uLuneC2() * .05 + uAirC * .5, al * smoothstep(.5, 1.6, -v.z)); gl_Position = projectionMatrix * v; }`.replace("uLuneC2()", "vec3(.35, .5, .75)"),
      /* glsl */ `varying vec2 vU; varying vec4 vF; void main(){ float r = dot(vU, vU); if (r > 1.) discard; float k = (1. - r); k *= k * (.72 + .28 * sin(vU.x * 5. + vU.y * 3.) * sin(vU.y * 6. - vU.x * 2.)); vec3 c = vF.rgb; gl_FragColor = vec4(pow(c * 1.6, vec3(1. / 2.2)), vF.a * k); }`, u1, {}, { transparent: true, depthWrite: false })); this.fumee.frustumCulled = false; this.fumee.renderOrder = 7; s.add(this.fumee);
    moteur.surNiveau.push((q) => { this.uE.uPx.value = Math.min(q.points, devicePixelRatio || 1); }); moteur.boucles.push((dt) => this.avance(dt));
  }
  avance(dt) {
    this.t += dt; const t = this.t; this.force += (this.vise - this.force) * Math.min(1, dt * 1.7);
    const i = Math.floor(t * 12) % CASES, j = (i + 1) % CASES, q = this.u; q.uA.value.set(i % COLS, (i / COLS) | 0); q.uB.value.set(j % COLS, (j / COLS) | 0); q.uM.value = (t * 12) % 1;
    q.uForce.value = this.force; q.uSouffle.value = this.souffle; q.uBraise.value = 0.35 + Math.max(this.force * 0.65, this.rouge * 1.1);
    // la lumière bat comme la flamme : lente, rapide, et un petit accroc de temps en temps
    const b = 1 + 0.10 * Math.sin(t * 8.7) * Math.sin(t * 3.1 + 1) + 0.07 * Math.sin(t * 17.3 + Math.sin(t * 5)) - 0.12 * Math.max(0, Math.sin(t * 1.9) * Math.sin(t * 6.1) - 0.55);
    this.rougeV = this.rougeV || 0; this.rouge = (this.rouge || 0) + (this.rougeV - (this.rouge || 0)) * Math.min(1, dt * 2); this.lueur = (0.045 + this.force * 0.955 + this.rouge) * b + this.souffle * 0.16;
    U.uFeuC.value.set(1.0, 0.40, 0.115).multiplyScalar(this.lueur * this.puissance); U.uFeu.value.set(this.o.x + Math.sin(t * 5.3) * 0.025, this.o.y + 0.30 + this.force * 0.20, this.o.z + Math.cos(t * 4.7) * 0.025); U.uOmbreF.value = Math.min(1, this.lueur * 3);
  }
  puissance = 0.62;
}
