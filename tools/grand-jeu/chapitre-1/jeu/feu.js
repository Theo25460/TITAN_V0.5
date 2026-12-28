// Le feu : la flamme simulée dans Blender, les braises, les étincelles, la fumée. Une seule force, de 0 (une braise) à 1.
import * as T from "../lib/three.js";
import { U, morceaux } from "./lumiere.js";
import { hasard } from "./lieu.js";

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
    // les braises : un petit tas de charbons qui respire
    const n = 26, h = hasard(21), bp = [], bi = [], bk = [], ico = new T.IcosahedronGeometry(1, 0), ip = ico.attributes.position;
    for (let k = 0; k < n; k++) { const a = h() * 6.283, r = Math.sqrt(h()) * 0.30, t = 0.028 + h() * 0.034, X = Math.cos(a) * r + x, Z = Math.sin(a) * r + z, Y = y + 0.02 + (0.3 - r) * 0.22 * h(), e = [1 + h() * 0.7, 0.7, 0.8 + h() * 0.4], ph = h(); const b0 = bp.length / 3; for (let i = 0; i < ip.count; i++) { bp.push(X + ip.getX(i) * t * e[0], Y + ip.getY(i) * t * e[1], Z + ip.getZ(i) * t * e[2]); bk.push(ph, r / 0.3); } for (let i = 0; i < ip.count; i++) bi.push(b0 + i); }
    const gb = new T.BufferGeometry(); gb.setAttribute("position", new T.Float32BufferAttribute(bp, 3)); gb.setAttribute("aB", new T.Float32BufferAttribute(bk, 2)); gb.setIndex(bi);
    this.braises = new T.Mesh(gb, matiere(/* glsl */ `attribute vec2 aB; varying vec2 vB; void main(){ vB = aB; sortie(position); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uBraise, uSouffle; varying vec2 vB; void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); float q = uBraise * (.55 + .45 * sin(uTemps * (1.2 + vB.x * 2.) + vB.x * 40.)) * (1.25 - vB.y) + uSouffle * .9 * (1.1 - vB.y);
        q *= .35 + .65 * max(-n.y + .55, 0.) + .35 * vB.x; vec3 c = vec3(.012, .011, .011) + vec3(1., .22, .035) * q * 2.6 + vec3(1., .7, .3) * max(q - .75, 0.) * 2.; gl_FragColor = vec4(finir(c), 1.); }`, u1)); this.braises.frustumCulled = false; s.add(this.braises);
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
