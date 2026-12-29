// Les ombres du brouillard, le faisceau de la tour et les lanternes. Une ombre est sombre, floue au bord, avec deux lueurs pour les yeux ; le faisceau lui rend ses couleurs un instant, puis elle se défait en brume.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { brut } from "./charge.mjs";
const { u } = L, PLACES = 16, VOLUTES = 5, HALOS = 24;
const ALLURE = /* glsl */ `attribute vec4 aLieu, aEtat, aTeinte; attribute vec2 aPivot, aMembre; attribute vec3 aPas; varying vec3 vN, vT; varying vec4 vE; varying float vH;
vec2 tourne(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
// la place d'un point dans le pas : pattes, tête, étoffe, rames, queue
vec3 vivre(vec3 p){
  float g = floor(aMembre.x * 10.2 + .5), ph = (aPas.x + aMembre.y * 1.275) * 6.2832, k = aPas.y, sous = max(aPivot.x - p.y, 0.); vec2 v = vec2(p.z - aPivot.y, p.y - aPivot.x);
  if (g > .5 && g < 1.5) { v = tourne(v, sin(ph) * .46 * k * smoothstep(-.05, .35, sous)); v.y += max(cos(ph), 0.) * .16 * k * smoothstep(.1, 1., sous); }
  else if (g > 1.5 && g < 2.5) v = tourne(v, sin(ph * 2.) * .035 * k + sin(uTemps * .8 + aEtat.w * 40.) * .09);
  else if (g > 2.5 && g < 3.5) { float o = sin(uTemps * 2.1 + aMembre.y * 16. + p.y * 3. + aEtat.w * 30.); v.x += (o * .10 - .10 * k) * sous; p.x += cos(uTemps * 1.7 + aMembre.y * 11. + aEtat.w * 20.) * .07 * sous; }
  else if (g > 3.5 && g < 4.5) { v = tourne(v, sin(ph) * .40 * k); v.y += max(cos(ph), 0.) * .30 * k; }
  else if (g > 4.5) p.x += sin(uTemps * 2.4 + aEtat.w * 30.) * .22 * length(v);
  p = vec3(p.x, v.y + aPivot.x, v.x + aPivot.y); p.y += abs(sin(aPas.x * 6.2832)) * .045 * k;
  return p;
}
vec3 poser(vec3 p){ float c = cos(aLieu.w), s = sin(aLieu.w); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
`;
const COMPOSE = { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
const peau = () => L.matiere(ALLURE + /* glsl */ `void main(){ vec3 p = vivre(position); float z = aEtat.z; p += normal * z * .22 + vec3(sin(p.y * 5. + aEtat.w * 9.) * .25, .5 + p.y * .35, .1) * z * z; vH = position.y; vP = poser(p) * aPas.z * mix(.86, 1., aEtat.x) + aLieu.xyz; vN = poser(normal); vT = aTeinte.rgb * aTeinte.rgb; vE = aEtat; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  /* glsl */ `varying vec3 vN, vT; varying vec4 vE; varying float vH; void main(){
  vec3 n = normalize(vN), V = normalize(cameraPosition - vP); float fa = max(dot(n, V), 0.), b = texture2D(uBruit, vP.xy * .21 + vec2(vE.w, -uTemps * .035)).r * .6 + texture2D(uBruit, vP.zy * .47 + vec2(uTemps * .03, vE.w - uTemps * .06)).g * .4;
  float flou = smoothstep(.02, .60, fa + (b - .5) * .55), pied = smoothstep(-.05, .62, vH + (b - .5) * .7), a = flou * mix(.10, .96, pied) * vE.x;
  vec3 sombre = vec3(.007, .010, .020) + uBrumeC * .10 * pow(1. - fa, 2.); vec3 lum = uSolC * max(dot(n, uSol), 0.) + autour(n) + lueur(vP, n), vraie = vT * (lum * .7 + vec3(1., .88, .66) * (.55 + .75 * max(dot(n, V), 0.) * max(n.y + .45, 0.)));
  vec3 c = mix(sombre, vraie, vE.y); a = mix(a, max(a, vE.x * smoothstep(.0, .25, fa + .12)), vE.y);
  if (vE.z > 0.) { float fin = texture2D(uBruit, vec2(vP.x + vP.z, vP.y * .45) * .62 + vec2(vE.w, -uTemps * .10)).b, r = b * .45 + fin * .70 - .05, s = vE.z * 1.45 - .28 + (1. - vH * .4) * .12; a *= (1. - smoothstep(r - .30, r + .08, s)) * (1. - vE.z * .55); c = mix(c, uBrumeC * 2.2 + vec3(.34, .29, .20), smoothstep(r - .45, r, s) * .8); }
  if (a < .012) discard; gPale = 1. - vE.y; gl_FragColor = vec4(finir(c) * a, a); }`, {}, {}, { ...COMPOSE, depthWrite: true, side: T.FrontSide });
// les yeux et les volutes de brume qui traînent derrière
const lueurs = () => L.matiere(ALLURE + /* glsl */ `attribute vec3 aCoin; varying vec3 vC; void main(){
  vec3 dx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), dy = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vC = aCoin; vE = aEtat; float t = 0., r = .15; vec3 p = position;
  if (aCoin.z < .5) { p = poser(vivre(p)) * aPas.z * mix(.86, 1., aEtat.x) + aLieu.xyz; r *= aPas.z; vec3 av = poser(vec3(0., 0., 1.)), V = normalize(cameraPosition - p); vH = smoothstep(-.25, .35, dot(av, V)); p += V * .16; }
  else { t = fract(uTemps * .23 + aMembre.y + aEtat.w); r = .34 + .75 * t; p = poser(vec3(p.x + sin(t * 5. + aMembre.y * 9.) * .22, .25 + p.y * .5 + t * 1.1 + aEtat.z * 1.6, p.z - t * 1.5 * (.3 + aPas.y))) * aPas.z + aLieu.xyz; vH = smoothstep(0., .2, t) * (1. - t); }
  p += (dx * aCoin.x + dy * aCoin.y) * r; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  /* glsl */ `varying vec3 vC; varying vec4 vE; varying float vH; void main(){ float d = dot(vC.xy, vC.xy), v = vE.x * vH; if (d > 1.) discard;
  if (vC.z < .5) { float k = (exp(-d * 26.) * 1.5 + exp(-d * 5.) * .34 - .003) * v * (1. - vE.y) * (.85 + .15 * sin(uTemps * 1.7 + vE.w * 50.)); gl_FragColor = vec4(vec3(.74, .92, 1.) * k, 0.); }
  else { float b = texture2D(uBruit, vP.xy * .16 + vec2(vE.w, -uTemps * .03)).r, a = (1. - d) * smoothstep(.30, .72, b + .2) * v * .55; vec3 c = mix(vec3(.010, .014, .026), uBrumeC * 1.5 + vec3(.10, .08, .05), max(vE.y, vE.z)); gl_FragColor = vec4(finir(c) * a, a); } }`, {}, {}, { ...COMPOSE, depthWrite: false });
export class Ombres {
  constructor(m) { this.m = m; this.L = []; this.formes = {}; }
  async charger() {
    const b = await brut("ombres.bin"), j = new DataView(b).getUint32(0, true), D = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, j))), o = 4 + j;
    for (const f of D.formes) {
      const n = f.points, d = b.slice(o + f.ou, o + f.ou + n * 30 + (n % 2) * 2 + f.triangles * 6), X = new Float32Array(d, 0, n * 5), P = new Float32Array(n * 3), V = new Float32Array(n * 2); for (let i = 0; i < n; i++) { P.set(X.subarray(i * 5, i * 5 + 3), i * 3); V.set(X.subarray(i * 5 + 3, i * 5 + 5), i * 2); }
      const A = (g, nom, a, k, norme = false) => g.setAttribute(nom, new T.BufferAttribute(a, k, norme)), g = new T.InstancedBufferGeometry(); A(g, "position", P, 3); A(g, "aPivot", V, 2); A(g, "normal", new Int8Array(d, n * 20, n * 4), 4, true); A(g, "aTeinte", new Uint8Array(d, n * 24, n * 4), 4, true); A(g, "aMembre", new Uint8Array(d, n * 28, n * 2), 2, true); g.setIndex(new T.BufferAttribute(new Uint16Array(d, n * 30 + (n % 2) * 2, f.triangles * 3), 1));
      const h = new T.InstancedBufferGeometry(), S = { position: [], aPivot: [], aMembre: [], aCoin: [], aTeinte: [], ix: [] }, carte = (p, mb, pv, z) => { const k = S.position.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { S.position.push(...p); S.aPivot.push(...pv); S.aMembre.push(...mb); S.aCoin.push(x, y, z); S.aTeinte.push(0, 0, 0, 0); } S.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      for (const [x, y, z, gr, a, c] of f.yeux) carte([x, y, z], [gr * 25 / 255, 0], [a, c], 0); for (let i = 0; i < VOLUTES; i++) carte([(i % 2 ? 1 : -1) * 0.2, (i * 0.37) % 1, -0.3 - 0.12 * i], [0, i / VOLUTES * 200 / 255], [0, 0], 1);
      for (const [nom, k] of [["position", 3], ["aPivot", 2], ["aMembre", 2], ["aCoin", 3], ["aTeinte", 4]]) A(h, nom, new Float32Array(S[nom]), k); h.setIndex(S.ix);
      const I = {}; for (const [nom, k] of [["aLieu", 4], ["aEtat", 4], ["aPas", 3]]) { I[nom] = new T.InstancedBufferAttribute(new Float32Array(PLACES * k), k); I[nom].setUsage(35048); g.setAttribute(nom, I[nom]); h.setAttribute(nom, I[nom]); }
      const q = { ...f, I, dessins: [new T.Mesh(g, peau()), new T.Mesh(h, lueurs())] }; q.dessins.forEach((o2, i) => { o2.frustumCulled = false; o2.visible = false; o2.renderOrder = 11 + i; this.m.scene.add(o2); }); this.formes[f.nom] = q;
    }
    return this;
  }
  // une ombre de plus : elle vit dans cette liste, et rien d'autre ne la connaît
  naitre(nom, o) { const q = { nom, x: 0, y: 0, z: 0, cap: 0, presence: 0, couleur: 0, brume: 0, graine: Math.random(), pas: Math.random(), ampleur: 1, taille: 1.25, ...o }; this.L.push(q); return q; }
  vider() { this.L.length = 0; this.ranger(); }
  ranger() { for (const f of Object.values(this.formes)) { let n = 0; for (const q of this.L) { if (q.nom !== f.nom || q.presence <= 0 || q.brume >= 1 || n >= PLACES) continue; f.I.aLieu.setXYZW(n, q.x, q.y, q.z, q.cap); f.I.aEtat.setXYZW(n, q.presence, q.couleur, q.brume, q.graine); f.I.aPas.setXYZ(n, q.pas, q.ampleur, q.taille); n++; } for (const a of Object.values(f.I)) a.needsUpdate = true; for (const o of f.dessins) { o.geometry.instanceCount = n; o.visible = n > 0; } } }
}
// Le faisceau : un cône de lumière dans l'air, une tache au sol (dans les matières, lumiere.mjs), et le halo de chaque lampe.
export class Faisceau {
  constructor(m, soir, cones = 2) {
    this.m = m; this.soir = soir; this.tetes = []; this.plus = []; const g = new T.CylinderGeometry(1, 0.03, 1, 20, 6, true); g.translate(0, 0.5, 0); 
    this.cones = Array.from({ length: cones }, () => { const uK = u(0), o = new T.Mesh(g, L.matiere(/* glsl */ `varying vec3 vN; varying float vL; void main(){ vec4 P = modelMatrix * vec4(position, 1.); vP = P.xyz; vL = position.y; vN = normalize(mat3(modelMatrix) * vec3(normal.x, 0., normal.z)); gl_Position = projectionMatrix * viewMatrix * P; }`, /* glsl */ `uniform float uK; varying vec3 vN; varying float vL; void main(){ float fa = abs(dot(normalize(vN), normalize(cameraPosition - vP))), n = texture2D(uBruit, vP.xz * .06 + vec2(uTemps * .02, vP.y * .05)).r; float a = pow(fa, 2.2) * uK * mix(.60, .17, smoothstep(0., .7, vL)) * (.40 + 1.2 * n); gl_FragColor = vec4(vec3(1., .91, .68) * a, 0.); }`, { uK }, {}, { ...COMPOSE, depthWrite: false, side: T.DoubleSide })); o.frustumCulled = false; o.visible = false; o.renderOrder = 14; m.scene.add(o); return { o, uK }; });
    const h = new T.InstancedBufferGeometry(); h.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); this.H = new T.InstancedBufferAttribute(new Float32Array(HALOS * 4), 4); this.H.setUsage(35048); h.setAttribute("aLampe", this.H);
    this.h = new T.Mesh(h, L.matiere(/* glsl */ `attribute vec4 aLampe; varying vec2 vC; varying float vF; void main(){ vec3 dx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), dy = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), V = normalize(cameraPosition - aLampe.xyz); vC = position.xy; vF = abs(aLampe.w); vP = aLampe.w > 4.9 ? aLampe.xyz + V * .12 + (dx * position.x + dy * position.y) * .30 : aLampe.w < 0. ? aLampe.xyz + V * .10 + vec3(position.x * .72, position.y * .13, 0.) : aLampe.xyz + V * .35 + (dx * position.x + dy * position.y) * (vF < .7 ? .22 + .7 * vF : .7 + .5 * vF); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, /* glsl */ `varying vec2 vC; varying float vF; void main(){ float d = dot(vC, vC); if (d > 1.) discard; if (vF > 4.9) { gl_FragColor = vec4(vec3(.74, .92, 1.) * (exp(-d * 26.) * 1.7 + exp(-d * 5.) * .36 - .003) * (vF - 5.) * (.85 + .15 * sin(uTemps * 1.7)), 0.); return; } float k = (exp(-d * 38.) * 1.6 + exp(-d * 5.) * .30 - .002) * min(vF, 1.6) * (.93 + .07 * sin(uTemps * 7. + vP.x * 3.)); gl_FragColor = vec4(mix(vec3(1., .56, .20), vec3(1., .92, .74), smoothstep(.8, 1.6, vF) + exp(-d * 30.) * .6) * k, 0.); }`, {}, {}, { ...COMPOSE, depthWrite: false })); this.h.frustumCulled = false; this.h.visible = false; this.h.renderOrder = 13; m.scene.add(this.h);
  }
  viser(P, C, k, ouverture = 0.06, i = 0) { const { o, uK } = this.cones[i]; const d = new T.Vector3(C.x - P.x, C.y - P.y, C.z - P.z), l = d.length() * 1.45; o.position.set(P.x, P.y, P.z); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); o.scale.set(l * Math.tan(ouverture) * 0.86, l, l * Math.tan(ouverture) * 0.86); uK.value = k; o.visible = k > 0.01; this.soir.phare(P, C, k * 6, ouverture, i); this.tetes[i] = { x: P.x, y: P.y, z: P.z, k }; }
  // les halos : les lampes du village (soir.mjs), la tête du faisceau, et ce que l'on ajoute dans « plus » : [x, y, z, force], une force négative fait un trait de lumière sous une porte, une force de 5 à 6 un œil froid
  ranger(halos = this.soir.lampes.length) { let n = 0; const s = L.U.uLampes.value, met = (x, y, z, w) => { if (n < HALOS) this.H.setXYZW(n++, x, y, z, w); }; for (let i = 0; i < halos; i++) if (s[i].w > 0.01) met(s[i].x, s[i].y, s[i].z, Math.min(1, s[i].w * 0.4)); if (this.tetes[0]?.k > 0.01) met(this.tetes[0].x, this.tetes[0].y, this.tetes[0].z, 1.2 + this.tetes[0].k); for (const q of this.plus) met(...q); this.H.needsUpdate = true; this.h.geometry.instanceCount = n; this.h.visible = n > 0; }
}
