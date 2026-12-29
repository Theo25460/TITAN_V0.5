// Les monstres du brouillard, à l'image : un seul dessin par sorte pour tous les corps, un autre pour les yeux. Sombres, des griffes et des cornes plus claires, deux yeux froids. Battu, un monstre blanchit un instant puis se défait.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { brut } from "./charge.mjs";
const { u } = L, PLACES = 44;
const ALLURE = /* glsl */ `attribute vec4 aLieu, aEtat, aPas; attribute vec4 aTeinte; varying vec3 vN, vT; varying vec4 vE; varying float vH; varying vec4 vO;
#ifdef OS
// un squelette : ses gestes sont dans une image, une ligne par instant, trois points par os
uniform highp sampler2D uPoses; uniform vec3 uGestes[3]; attribute vec4 aOs, aPoids;
mat4 instant(int b, float l){ int a = int(l); float k = l - float(a); vec4 x = mix(texelFetch(uPoses, ivec2(b, a), 0), texelFetch(uPoses, ivec2(b, a + 1), 0), k), y = mix(texelFetch(uPoses, ivec2(b + 1, a), 0), texelFetch(uPoses, ivec2(b + 1, a + 1), 0), k), z = mix(texelFetch(uPoses, ivec2(b + 2, a), 0), texelFetch(uPoses, ivec2(b + 2, a + 1), 0), k); return mat4(x.x, y.x, z.x, 0., x.y, y.y, z.y, 0., x.z, y.z, z.z, 0., x.w, y.w, z.w, 1.); }
// immobile, en course, ou en train de frapper : aPas dit où en est chaque geste
mat4 corps(){
  float m = clamp(aPas.y, 0., 1.), v = smoothstep(0., .06, aPas.w); vec3 l = vec3(uGestes[0].x + fract(uTemps / uGestes[0].z + aEtat.w * 7.) * uGestes[0].y, uGestes[1].x + fract(aPas.x) * uGestes[1].y, uGestes[2].x + clamp(aPas.w, 0., .999) * uGestes[2].y); mat4 r = mat4(0.);
  for (int i = 0; i < 4; i++) { float p = aPoids[i]; if (p < .004) continue; int b = int(aOs[i] + .5) * 3; mat4 q = mat4(0.); if (m < .999) q += instant(b, l.x) * (1. - m); if (m > .001) q += instant(b, l.y) * m; if (v > .001) q = q * (1. - v) + instant(b, l.z) * v; r += q * p; }
  return r;
}
#else
attribute vec2 aPivot, aMembre;
vec2 tourne(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
// la place d'un point : la course (aPas.x où l'on en est, aPas.y combien), le coup (aPas.w, de 0 à 1, le contact est au milieu)
vec3 vivre(vec3 p){
  float g = floor(aMembre.x * 10.2 + .5), ph = (aPas.x + aMembre.y * 1.275) * 6.2832, k = aPas.y, sous = max(aPivot.x - p.y, 0.), c = aPas.w, leve = smoothstep(.0, .30, c) - smoothstep(.36, .50, c), bas = smoothstep(.36, .50, c) - smoothstep(.62, 1., c); vec2 v = vec2(p.z - aPivot.y, p.y - aPivot.x);
  if (g > .5 && g < 1.5) { v = tourne(v, sin(ph) * .85 * k * smoothstep(-.05, .3, sous)); v.y += max(cos(ph), 0.) * .30 * k * smoothstep(.1, .9, sous); }
  else if (g > 1.5 && g < 2.5) v = tourne(v, sin(ph * 2.) * .06 * k + sin(uTemps * 1.3 + aEtat.w * 40.) * .07 * (1. - k) + .35 * leve - .25 * bas);
  else if (g > 2.5 && g < 3.5) { float o = sin(uTemps * 7. + aMembre.y * 16. + p.y * 3. + aEtat.w * 30.); v.x += (o * .12 - .55 * k - .1) * sous; p.x += cos(uTemps * 5. + aMembre.y * 11. + aEtat.w * 20.) * .08 * sous; v.y += .16 * k * sous; }
  else if (g > 3.5 && g < 4.5) { v = tourne(v, sin(ph) * .80 * k + (1.9 + .35 * sin(aEtat.w * 90.)) * leve - .50 * bas); p.x *= 1. + .25 * leve - .18 * bas; }
  p = vec3(p.x, v.y + aPivot.x, v.x + aPivot.y);
  // tout le haut du corps plonge en courant, se cabre, puis s'abat
  float w = smoothstep(.45, 1.05, p.y); v = tourne(vec2(p.z, p.y - .8), (-.34 * k + .34 * leve - .55 * bas) * w); p = vec3(p.x, v.y + .8, v.x); p.z += .30 * bas * w; p.y += abs(sin(aPas.x * 6.2832)) * .17 * k; return p;
}
#endif
vec3 poser(vec3 p){ float c = cos(aLieu.w), s = sin(aLieu.w); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
`;
const COMPOSE = { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
// aEtat : présence, éclat (0 à 1), défait (0 à 1), graine
const peau = (os) => L.matiere(ALLURE + /* glsl */ `
void main(){ float z = aEtat.z; vec3 p, n;
#ifdef OS
  mat4 c = corps(); p = (c * vec4(position, 1.)).xyz; n = normalize(mat3(c) * normal);
#else
  p = vivre(position); n = normalize(vivre(position + normal * .04) - p + normal * .0004);
#endif
  p += n * z * .30 + vec3(sin(p.y * 7. + aEtat.w * 9.) * .35, .7 * p.y, cos(p.y * 6. + aEtat.w * 5.) * .2) * z * z; vH = position.y; vO = vec4(position, 0.);
#ifndef OS
  vO.w = floor(aMembre.x * 10.2 + .5) == 3. ? 1. : 0.;
#endif
  vT = aTeinte.rgb * aTeinte.rgb; vP = poser(p) * aPas.z + aLieu.xyz; vN = poser(n); vE = aEtat; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  /* glsl */ `varying vec3 vN, vT; varying vec4 vE; varying float vH; varying vec4 vO;
void main(){
  // le bas de la cape est en lambeaux ; des plis et des côtes accrochent la lumière
  if (vO.w > .5 && vO.y < .40 + .30 * sin(vO.x * 17. + vE.w * 9.) * sin(vO.x * 7.3 + 1.)) discard;
  float poil = texture2D(uBruit, vec2(vO.x + vO.z * .7, vO.y * .32) * 1.7 + vE.w).r - .5; vec3 lisse = normalize(vN) * (gl_FrontFacing ? 1. : -1.), n = normalize(lisse + vec3(poil, poil * .5, -poil) * 1.1), V = normalize(cameraPosition - vP); float fa = max(dot(lisse, V), 0.), bord = pow(1. - fa, 3.) * (.75 + poil);
  vec3 c = vT * (1. + poil * 1.3) * (uSolC * max(dot(n, uSol), 0.) * .8 + autour(n) * 1.1 + lueur(vP, n)) + (uBrumeC * 1.5 + vec3(.02, .035, .06)) * bord; if (vE.y > 0.) c = mix(c, vec3(1.35, .50, .08) * (.30 + .8 * fa * fa + .5 * max(n.y, 0.) + poil * 2.2) + vec3(2.2, 1.3, .45) * bord * 1.3, min(1., vE.y * 1.15)) + vec3(1.3, 1.1, .75) * max(0., vE.y - .75) * 1.6; float a = smoothstep(0., .25, vE.x + vH * .2 - .2);
  if (vE.z > 0.) { float b = texture2D(uBruit, vec2(vP.x + vP.z, vP.y) * .45 + vE.w).r * .5 + texture2D(uBruit, vec2(vP.x - vP.z, vP.y) * 1.1 + vE.w).g * .5, s = vE.z * 1.3 - .15; if (b < s) discard; c = mix(c, vec3(2.3, 1.35, .45), 1. - smoothstep(.03, .15, b - s)); c = mix(c, vec3(2.4, 2.2, 1.8), 1. - smoothstep(0., .045, b - s)); }
  if (a < .02) discard; gl_FragColor = vec4(finir(c) * a, a); }`, { ...os }, os ? { OS: 1 } : {}, { ...COMPOSE, depthWrite: true, side: T.DoubleSide });
// les yeux : deux lueurs froides, qui laissent une courte traînée quand il court
const lueurs = (os) => L.matiere(ALLURE + /* glsl */ `attribute vec3 aCoin; varying vec3 vC;
void main(){
  vec3 dx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), dy = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vC = aCoin; vE = aEtat; vec3 p = position; float t = aCoin.z;
#ifdef OS
  p = (corps() * vec4(p, 1.)).xyz;
#else
  p = vivre(p);
#endif
  p.z -= t * .55 * aPas.y; p = poser(p) * aPas.z + aLieu.xyz; vec3 av = poser(vec3(0., 0., 1.)), V = normalize(cameraPosition - p); vH = smoothstep(-.45, .2, dot(av, V)) * (1. - t * .75) * (t > 0. ? aPas.y : 1.); p += V * .22 + (dx * aCoin.x + dy * aCoin.y) * (.24 - t * .08) * aPas.z; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  /* glsl */ `varying vec3 vC; varying vec4 vE; varying float vH; void main(){ float d = dot(vC.xy, vC.xy); if (d > 1.) discard; float k = (exp(-d * 22.) * 2.2 + exp(-d * 5.) * .42 - .003) * vE.x * vH * (1. - vE.y) * (1. - min(1., vE.z * 3.)); gl_FragColor = vec4(vec3(.66, .90, 1.) * k, 0.); }`, { ...os }, os ? { OS: 1 } : {}, { ...COMPOSE, depthWrite: false });
export class Monstres {
  constructor(m) { this.m = m; this.L = []; this.formes = {}; }
  async charger() {
    const b = await brut("monstres.bin"), j = new DataView(b).getUint32(0, true), D = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, j))), o = 4 + j;
    for (const f of D.formes) {
      const n = f.points, d = b.slice(o + f.ou, o + f.ou + n * 30 + (n % 2) * 2 + f.triangles * 6), X = new Float32Array(d, 0, n * 5), P = new Float32Array(n * 3), V = new Float32Array(n * 2); for (let i = 0; i < n; i++) { P.set(X.subarray(i * 5, i * 5 + 3), i * 3); V.set(X.subarray(i * 5 + 3, i * 5 + 5), i * 2); }
      const A = (nom, a, k, norme = false) => g.setAttribute(nom, new T.BufferAttribute(a, k, norme)), g = new T.InstancedBufferGeometry(); A("position", P, 3); A("aPivot", V, 2); A("normal", new Int8Array(d, n * 20, n * 4), 4, true); A("aTeinte", new Uint8Array(d, n * 24, n * 4), 4, true); A("aMembre", new Uint8Array(d, n * 28, n * 2), 2, true); g.setIndex(new T.BufferAttribute(new Uint16Array(d, n * 30 + (n % 2) * 2, f.triangles * 3), 1));
      this.ajouter(f, g, this.cartes(f.yeux.map(([x, y, z, gr, a, c]) => [[x, y, z], [gr * 25 / 255, 0], [a, c]])));
    }
    return this;
  }
  // les deux dessins d'une sorte : le corps, puis les yeux. Les places, l'état et le pas de chacun sont les mêmes pour les deux
  ajouter(f, g, S, os) {
    const h = new T.InstancedBufferGeometry(), A = (nom, k) => h.setAttribute(nom, new T.BufferAttribute(new Float32Array(S[nom]), k)); for (const [nom, k] of [["position", 3], ["aCoin", 3], ...(os ? [["aOs", 4], ["aPoids", 4]] : [["aMembre", 2], ["aPivot", 2]])]) A(nom, k); h.setIndex(S.ix);
    const I = {}; for (const nom of ["aLieu", "aEtat", "aPas"]) { I[nom] = new T.InstancedBufferAttribute(new Float32Array(PLACES * 4), 4); I[nom].setUsage(35048); g.setAttribute(nom, I[nom]); h.setAttribute(nom, I[nom]); }
    const q = { ...f, I, dessins: [new T.Mesh(g, peau(os)), new T.Mesh(h, lueurs(os))] }; q.dessins.forEach((o, i) => { o.frustumCulled = false; o.visible = false; o.renderOrder = 11 + i; this.m.scene.add(o); }); this.formes[f.nom] = q;
  }
  // quatre coins pour chaque œil, puis pour sa traînée ; plus : ce qui les attache à la tête
  cartes(yeux) { const S = { position: [], aMembre: [], aCoin: [], aPivot: [], aOs: [], aPoids: [], ix: [] }; for (const z of [0, 1]) for (const [p, mb, pv, os = 0] of yeux) { const k = S.position.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { S.position.push(...p); S.aPivot.push(...pv); S.aMembre.push(...mb); S.aCoin.push(x, y, z); S.aOs.push(os, 0, 0, 0); S.aPoids.push(1, 0, 0, 0); } S.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } return S; }
  // un monstre de plus : il vit dans cette liste, et rien d'autre ne le connaît
  naitre(nom, o) { const q = { nom, x: 0, y: 0, z: 0, cap: 0, presence: 0, eclat: 0, defait: 0, graine: Math.random(), pas: Math.random(), ampleur: 1, taille: 1.35, coup: 0, ...o }; this.L.push(q); return q; }
  vider() { this.L.length = 0; this.ranger(); }
  ranger() { for (const f of Object.values(this.formes)) { let n = 0; for (const q of this.L) { if (q.nom !== f.nom || q.presence <= 0 || q.defait >= 1 || n >= PLACES) continue; f.I.aLieu.setXYZW(n, q.x, q.y, q.z, q.cap); f.I.aEtat.setXYZW(n, q.presence, q.eclat, q.defait, q.graine); f.I.aPas.setXYZW(n, q.pas, q.ampleur, q.taille, q.coup); n++; } for (const a of Object.values(f.I)) a.needsUpdate = true; for (const o of f.dessins) { o.geometry.instanceCount = n; o.visible = n > 0; } } }
}
