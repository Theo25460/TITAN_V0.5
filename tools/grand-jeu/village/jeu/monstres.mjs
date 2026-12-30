// Les monstres du brouillard : le rôdeur (petit, rapide), le griffu (moyen), le massif (lourd) et le colosse (le grand). Un vrai corps qui bouge avec son squelette, une peau de fumée sombre, des cornes pâles, des yeux qui se voient.
// Formes et gestes viennent de tools/atlas-3d/grand-jeu/monstres.py. Trois appels de dessin au plus par sorte présente : ceux qui sont près, ceux qui sont loin, puis les yeux et la fumée.
//   const M = await new Monstres(m).charger();                     m : le moteur du village
//   const q = M.naitre("griffu", { x, y, z, cap });                q.presence monte toute seule de 0 à 1 : il sort du brouillard
//   M.jouer(q, "court"); q.x += … ; M.marche(q, metres);           la course suit la distance : les pieds ne glissent pas
//   M.jouer(q, "frappe", { choc: (ou) => … });                     ou : [x, y, z] du coup, au moment où il porte ; puis il revient au repos
//   M.jouer(q, "encaisse"); M.jouer(q, "fuit"); M.evaporer(q);      moins d'une seconde, puis q.fini est vrai et il quitte la liste
//   M.avance(dt); M.ranger();                                       à chaque image
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { brut } from "./charge.mjs";
const { u } = L, PLACES = 40, SOLIDE = { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }, V = new T.Vector3();
export const MONSTRES = ["rodeur", "griffu", "massif", "colosse"], DISPARAIT = 0.95;
// vu de haut, on ne voit que le dos : celui du petit est couvert de cendre pâle
const DOS = { rodeur: [0.20, 0.215, 0.24] };
// les gestes portent aussi les noms employés par le jeu
const DIT = { debout: "repos", course: "court", touche: "encaisse", fuite: "fuit" };
// un os = trois points de l'image des gestes ; une rangée par image. On lit entre deux images, et entre deux gestes
const SQUELETTE = /* glsl */ `uniform highp sampler2D uOs; uniform vec2 uOsT; attribute vec4 aLieu, aEtat, aImg; varying vec3 vN, vR; varying vec4 vE;
vec4 lu(float x, float r){ return textureLod(uOs, vec2((x + .5) / uOsT.x, (r + .5) / uOsT.y), 0.); }
vec4 lit(float x){ vec4 b = lu(x, aImg.y); return aImg.z >= 1. ? b : mix(lu(x, aImg.x), b, aImg.z); }
mat3x4 os(float i){ i *= 3.; return mat3x4(lit(i), lit(i + 1.), lit(i + 2.)); }
vec3 tourne(vec3 p){ float c = cos(aLieu.w), s = sin(aLieu.w); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
`;
const FROID = "vec3(.42, .86, 1.)";
const peau = (uOs, uOsT, uTaille, uDos) => L.matiere(SQUELETTE + /* glsl */ `attribute vec4 aSorte, aOs; varying vec4 vS; uniform float uTaille;
void main(){ mat3x4 m = os(aOs.x) * aOs.z + os(aOs.y) * (1. - aOs.z); vR = position; vec3 p = vec4(position, 1.) * m, n = vec4(normal, 0.) * m; float z = aEtat.z;
  p += n * uTaille * (.05 * z + .30 * z * z) + vec3(sin(p.y * 4. / uTaille + aEtat.w * 40. + z * 3.) * .26, .45 + p.y * .35 / uTaille, cos(p.y * 5. / uTaille + aEtat.w * 20.) * .14) * uTaille * z * z;                                 // il se défait : la peau enfle et monte
  vS = aSorte; vE = aEtat; vN = tourne(n); vP = tourne(p) * aImg.w + aLieu.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
/* glsl */ `varying vec3 vN, vR; varying vec4 vE, vS; uniform float uTaille; uniform vec3 uDos;
float grain(vec3 p, vec3 w, float k, float flou){ return texture2D(uBruit, p.zy * k, flou).r * w.x + texture2D(uBruit, p.xz * k, flou).r * w.y + texture2D(uBruit, p.xy * k, flou).r * w.z; }
void main(){
  vec3 V = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, V) < 0.) n = normalize(n - V * dot(n, V) * 1.02);
  vec3 r = vR / uTaille, w = abs(normalize(cross(dFdx(vR), dFdy(vR)))); w = w * w; w /= w.x + w.y + w.z; float loin = smoothstep(9., 30., distance(cameraPosition, vP) / uTaille), corne = smoothstep(.35, .65, vS.x), ao = vS.z, ef = max(vS.y, smoothstep(.42, .0, r.y) * .52 * (1. - corne));       // vers le sol, les membres se perdent dans la fumée
  // le relief est tracé dans le repère du corps : il ne glisse pas quand le monstre bouge. Des fibres pour la peau, des stries pour la corne
  float a1 = grain(r * vec3(1.3, .40, 1.1), w, .60, .6), a2 = grain(r * vec3(2., .50, 1.5), w, 1.7, .8), q1 = (a1 - .5) * 4., h = mix(1. - q1 * q1 / (.35 + abs(q1)) * .9 + (a2 - .5) * .8, a2 * .6 + a1 * .4, corne);
  vec3 px = dFdx(vP), py = dFdy(vP), ra = cross(py, n), rb = cross(n, px); float det = dot(px, ra); vec3 pli = sign(det) * (dFdx(h) * ra + dFdy(h) * rb); n = normalize(abs(det) * n - pli * uTaille * mix(.050, .080, corne) * (1. - loin * .8));
  float fa = max(dot(n, V), 0.), bord = 1. - fa, creux = smoothstep(.15, 1.15, h);
  vec3 alb = mix(mix(vec3(.014, .0125, .0135), vec3(.064, .058, .060), creux) * (.75 + .5 * smoothstep(-.4, .9, n.y)) + uDos * smoothstep(.25, .95, n.y) * (.55 + .45 * creux), mix(vec3(.20, .185, .17), vec3(.66, .62, .56), smoothstep(.34, .58, h)) , corne); alb *= mix(.55, 1., ao); alb = mix(alb, alb * vec3(.55, .60, .75), corne * (1. - ao) * .8);
  float s = ombre(vP, n, .06), nl = max(dot(n, uSol), 0.); vec3 H = normalize(uSol + V), jour = uSolC * nl * s + autour(n) * ao * 1.15 + lueur(vP, n) * mix(.75, 1., corne), c = alb * jour;
  c += (autour(reflect(-V, n)) * .5 + uSolC * s * pow(max(dot(n, H), 0.), 18.)) * mix(.045, .03, corne) * (.4 + creux) * ao;
  // le brouillard s'accroche à son contour : c'est lui qui détache la silhouette du sol
  c += (uBrumeC * .75 + vec3(.05)) * pow(bord, 3.) * (.55 + .45 * max(n.y, 0.)) * mix(.75, .35, corne) * (.35 + .65 * ao);
  // une lumière froide dort sous la peau : elle bat à peine, saute quand il est touché, et le mange quand il disparaît
  float ve = grain(r * vec3(1., .55, 1.) + 3.7, w, .34, 0.), fente = smoothstep(.012, .0, abs(ve - .5)) * (1. - corne) * (1. - ef) * smoothstep(.25, .75, a2 + .12), bat = .5 + .5 * sin(uTemps * 1.6 + vE.w * 40.);
  c += ${FROID} * fente * ((.02 + .03 * bat) * (1. - loin) + vE.y * 1.6 + smoothstep(0., .25, vE.z) * (1. - vE.z) * .35); c = mix(c, c + ${FROID} * (.10 + .55 * pow(bord, 1.6)), vE.y);
  // ce qui se défait en fumée : les bouts effilochés toujours, tout le corps à la fin
  float f1 = grain(r + vec3(0., -uTemps * .20, uTemps * .05), w, .55, 0.), f2 = grain(r * 1.7 + vec3(uTemps * .06, -uTemps * .34, 0.), w, .8, 0.), fu = clamp((f1 * .6 + f2 * .4 - .5) * 2.6 + .5, 0., 1.), a = smoothstep(.0, .22, fu + 1.15 - ef * 1.55) * mix(1., smoothstep(.0, .30, fa + fu * .22), (1. - corne) * (.45 + .55 * ef));
  float ne = smoothstep(.0, .35, vE.x * 1.35 - fu * .35); a *= ne;
  // il se consume : la peau noircit, un liseré froid la ronge, et ce qui reste part en mèches
  if (vE.z > 0.) { float f3 = grain(r * vec3(2.6, 1.1, 2.6) + vec3(0., -uTemps * .5, 0.), w, 1.1, 0.), t = vE.z * 2.0 - .17 + (ef - .3) * .12 + corne * vE.z * .25, k = clamp((f1 * .34 + f2 * .36 + f3 * .30 - .5) * 2.9 + .5, 0., 1.) - t; a *= smoothstep(-.30, .24, k) * (1. - smoothstep(.34, .80, vE.z)); c = mix(c, vec3(.004, .005, .008), smoothstep(.60, .12, k) * .95); c += (${FROID} * .055 + vec3(.004, .007, .007)) * exp(-pow((k - .06) / .055, 2.)) * smoothstep(0., .10, vE.z) * (1. - vE.z * vE.z); }
  // en se défaisant, il part grain par grain : jamais de lambeau transparent, qui trouerait la fumée derrière lui
  { float z = smoothstep(0., .12, vE.z), g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (a < mix(.02, .06 + .90 * g, z)) discard; a = mix(a, 1., z); } gPale = mix(1., .55, vE.x); gl_FragColor = vec4(finir(c) * a, a); }`, { uOs, uOsT, uTaille, uDos }, {}, { ...SOLIDE, depthWrite: true, side: T.FrontSide });
// aCoin : le coin de la carte, puis sa sorte : 0 un œil, 1 une bouffée de fumée, 2 l'ombre au sol
const lueurs = (uOs, uOsT, uTaille) => L.matiere(SQUELETTE + /* glsl */ `attribute vec3 aCoin; attribute vec4 aCarte; varying vec3 vC; varying float vK, vI; uniform float uTaille;
void main(){ mat3x4 m = os(aCarte.x); vC = aCoin; vE = aEtat; vI = aCarte.w; vR = position; vec3 dx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), dy = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), p = tourne(vec4(position, 1.) * m) * aImg.w + aLieu.xyz, V = normalize(cameraPosition - p); float r = aCarte.y * aImg.w;
  if (aCoin.z < .5) { vec3 f = tourne(vec4(normalize(vec3(sin(aCarte.z), .30, cos(aCarte.z))), 0.) * m); vK = smoothstep(-.12, .35, dot(f, V)); r *= 3.4; p += V * r * .30 + (dx * aCoin.x + dy * aCoin.y) * r; vN = vec3(dot(tourne(vec4(1., 0., 0., 0.) * m), dx), dot(tourne(vec4(1., 0., 0., 0.) * m), dy), 0.); }
  else if (aCoin.z < 1.5) { float t = fract(uTemps * .30 + vI * .37 + aEtat.w * 7.), z = aEtat.z; r *= (.95 + .75 * t) * (1. + sqrt(z) * 1.45); p += vec3(sin(t * 4. + vI * 9.) * .07, .02 + t * .42 + z * .45, 0.) * uTaille * aImg.w - tourne(vec3(0., 0., 1.)) * t * uTaille * .55 * aImg.w; vK = max(vI > 19.5 ? 0. : smoothstep(0., .25, t) * (1. - t) * .75, smoothstep(.02, .26, z) * smoothstep(1., .62, z) * 1.2); p += V * r * .25 + (dx * aCoin.x * (1. - .22 * z) + dy * aCoin.y * (1. + .75 * z)) * r; vN = vec3(0.); }
  else { vK = 1. - smoothstep(.15, .7, aEtat.z); float sa = floor((aLieu.w + 3.1416) / 6.28319) * .1; vK *= 1. / (1. + sa); p = vec3(p.x, aLieu.y - sa + .03, p.z) + tourne(vec3(aCoin.x * aCarte.y, 0., aCoin.y * aCarte.z)) * aImg.w; p += V * .22 * uTaille; vN = vec3(0.); }
  vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
/* glsl */ `varying vec3 vN, vR, vC; varying vec4 vE; varying float vK, vI; void main(){ float d = dot(vC.xy, vC.xy); if (d > 1.) discard;
  if (vC.z < .5) { vec2 x = normalize(vN.xy + vec2(1e-4, 0.)), q = vec2(dot(vC.xy, x), dot(vC.xy, vec2(-x.y, x.x))); q.y -= abs(vI) > 50. ? 0. : .10 * vI * q.x * 2.; float cil = .85 + .15 * sin(uTemps * 1.9 + vE.w * 50.), am = length(q * vec2(3.9, 8.6)), k = (smoothstep(1.05, .70, am) * 1.25 + exp(-d * 10.) * .20 + exp(-d * 3.5) * .07 - .003) * vE.x * vE.x * vK * cil * (1. - smoothstep(.45, .8, vE.z)) * (1. + vE.y); float os = smoothstep(1.55, .55, length((q + vec2(0., .02)) * vec2(3.0, 4.6)) + (textureLod(uBruit, vC.xy * .3 + vI * .2, 1.).r - .5) * .5) * .90 * vE.x * smoothstep(-.05, .2, vK) * (1. - smoothstep(.1, .5, vE.z)); if (abs(vI) > 50.) k = 0.; if (abs(vI) > 50.) os *= .75; gl_FragColor = vec4(mix(vec3(.30, .74, 1.), vec3(.92, 1., 1.), smoothstep(1., .4, am)) * k + finir(vec3(.004)) * os, os); }
  else if (vC.z < 1.5) { // en s'évaporant, la fumée s'étire en mèches qui montent, et se troue
    float z = vE.z, zz = smoothstep(0., .25, z); vec2 q = vC.xy * mix(vec2(1.), vec2(1.25, .55), zz) + vec2(sin(vC.y * 3. + vI + uTemps * 2.) * .16 * zz, 0.); float b = textureLod(uBruit, q * .16 + vec2(vE.w + vI * .31, vI * .17 - uTemps * mix(.05, .11, zz)), 0.).r * .6 + textureLod(uBruit, q * .37 + vec2(-vI * .2, -uTemps * mix(.09, .20, zz)), 0.).r * .4, a = pow(1. - d, 1.5) * mix(smoothstep(.34, .70, b + .18 - d * .16), smoothstep(.36, .66, b + .15 - d * .20 - z * .10), zz) * vE.x * vK * .95; vec3 c = mix(mix(vec3(.010, .010, .013), uBrumeC * .30, .15 + .55 * (1. - b)), mix(vec3(.010, .011, .016), uBrumeC * .20, smoothstep(.45, .72, b)), smoothstep(.0, .5, vE.z)); c += ${FROID} * .07 * zz * (1. - z) * (1. - z) * smoothstep(.12, .0, abs(b - .50)); if (a < .01) discard; gl_FragColor = vec4(finir(c) * a, a); }
  else { float a = pow(1. - d, 1.4) * .62 * vE.x * vK; gl_FragColor = vec4(finir(vec3(.004)) * a, a); } }`, { uOs, uOsT, uTaille }, {}, { ...SOLIDE, depthWrite: false, side: T.DoubleSide });
const demi = (() => { const f = new Float32Array(1), i = new Int32Array(f.buffer); return (v) => { f[0] = v; const x = i[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = x & 0x7fffff; return e <= 0 ? (e < -10 ? s : s | (((m | 0x800000) >> (1 - e)) + 0x1000) >> 13) : e > 30 ? s | 0x7bff : (s | (e << 10) | (m >> 13)) + ((m >> 12) & 1); }; })();
export class Monstres {
  constructor(m, { pres = 5 } = {}) { this.m = m; this.L = []; this.F = {}; this.pres = pres; }
  async charger(noms = MONSTRES) { await Promise.all(noms.map((n) => this.F[n] || this.lire(n))); return this; }
  async lire(nom) {
    const b = await brut("monstres/" + nom + ".bin"), j = new DataView(b).getUint32(0, true), D = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, j))), o = 4 + j, nb = D.os.length, H = D.rangees;
    // les gestes : écarts d'une image à l'autre → rotation et place → trois lignes de matrice par os
    const X = new Int16Array(b.slice(o + D.ou, o + D.ou + nb * 7 * H * 2)), G = new Uint16Array(nb * 3 * H * 4), q = new Float32Array(7); for (let i = 0; i < nb; i++) { const s = new Int16Array(7), [, px, py, pz] = D.os[i]; for (let r = 0; r < H; r++) { for (let k = 0; k < 7; k++) s[k] += X[(i * 7 + k) * H + r]; const l = Math.hypot(s[0], s[1], s[2], s[3]) || 1; for (let k = 0; k < 7; k++) q[k] = k < 4 ? s[k] / l : (s[k] / 32767) * D.echelle; const [x, y, z, w] = q, R = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; for (let k = 0; k < 3; k++) { const e = (r * nb * 3 + i * 3 + k) * 4; for (let c = 0; c < 3; c++) G[e + c] = demi(R[k * 3 + c]); G[e + 3] = demi(q[4 + k] - R[k * 3] * px - R[k * 3 + 1] * py - R[k * 3 + 2] * pz); } } }
    const t = new T.DataTexture(G, nb * 3, H, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; const uOs = u(t), uOsT = u(new T.Vector2(nb * 3, H)), uTaille = u(D.taille), A = (g, n, a, k, nor) => g.setAttribute(n, new T.BufferAttribute(a, k, nor));
    const inst = () => { const I = {}; for (const n of ["aLieu", "aEtat", "aImg"]) { I[n] = new T.InstancedBufferAttribute(new Float32Array(PLACES * 4), 4); I[n].setUsage(35048); } return I; }, met = (g, I) => { for (const n in I) g.setAttribute(n, I[n]); }, dessin = (g, mat, ordre) => { const d = new T.Mesh(g, mat); d.frustumCulled = false; d.visible = false; d.renderOrder = ordre; this.m.scene.add(d); return d; }, mat = peau(uOs, uOsT, uTaille, u(new T.Vector3(...(DOS[nom] || [0, 0, 0]))));
    const corps = D.corps.map((c) => { const n = c.points, W = new DataView(b, o + c.ou, n * 16), P = new Float32Array(n * 3), N = new Float32Array(n * 3), S = new Uint8Array(n * 4), O = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const e = i * 16; for (let k = 0; k < 3; k++) { P[i * 3 + k] = (W.getInt16(e + k * 2, true) / 32767) * c.echelle + c.milieu[k]; N[i * 3 + k] = W.getInt8(e + 8 + k) / 127; } S[i * 4] = W.getUint8(e + 6); S[i * 4 + 1] = W.getUint8(e + 7); S[i * 4 + 2] = W.getUint8(e + 11); O[i * 4] = W.getUint8(e + 12); O[i * 4 + 1] = W.getUint8(e + 13); O[i * 4 + 2] = W.getUint8(e + 14) / 255; } const g = new T.InstancedBufferGeometry(), I = inst(); A(g, "position", P, 3); A(g, "normal", N, 3); A(g, "aSorte", S, 4, true); A(g, "aOs", O, 4); g.setIndex(new T.BufferAttribute(new Uint16Array(b.slice(o + c.ou + n * 16, o + c.ou + n * 16 + c.triangles * 6)), 1)); met(g, I); return { I, n: 0, o: dessin(g, mat, 11) }; });
    const h = new T.InstancedBufferGeometry(), S = { position: [], aCoin: [], aCarte: [] }, ix = [], carte = (p, c, z) => { const k = S.position.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { S.position.push(...p); S.aCoin.push(x, y, z); S.aCarte.push(...c); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }, E = D.taille, [bx, bz] = { rodeur: [0.36, 0.95], griffu: [0.62, 0.62], massif: [1.15, 1.05], colosse: [1.75, 2.1] }[nom], tronc = D.os.findIndex((q) => q[0] === "dos" || q[0] === "torse");
    carte([0, 0.9, 0.05 * E], [tronc, bx, bz, 0], 2); D.volutes.forEach(([x, y, z, i, r], k) => carte([x, y, z], [i, r, 0, k], 1)); D.os.forEach(([a, x, y, z], i) => { if (/^(tete|cou|torse|dos|bassin|poitrail|queue2|avant|cuisse|main)/.test(a)) carte([x, y, z], [i, E * 0.26, 0, 20 + i], 1); });      /* celles-là n'apparaissent que lorsqu'il s'évapore */
    for (const [x, y, z, r, i, cote, pente] of D.yeux) if (r < 0) carte([x, y, z], [i, -r, cote, 99], 0); else carte([x, y, z], [i, r, cote, Math.sign(x) * pente * 6], 0);
    A(h, "position", new Float32Array(S.position), 3); A(h, "aCoin", new Float32Array(S.aCoin), 3); A(h, "aCarte", new Float32Array(S.aCarte), 4); h.setIndex(ix); const I = inst(); met(h, I);
    this.F[nom] = { ...D, corps, halos: { I, n: 0, o: dessin(h, lueurs(uOs, uOsT, uTaille), 12) }, haut: Math.max(...D.os.map((q) => q[2])) }; return this.F[nom];
  }
  gestes(nom) { return this.F[nom].gestes; }
  naitre(nom, o = {}) { const q = { nom, x: 0, y: 0, z: 0, cap: 0, taille: 1, presence: 0, coup: 0, brume: 0, graine: Math.random(), geste: "repos", t: 0, pas: Math.random(), av: null, k: 1, fondu: 0.2, ...o }; q.t = q.graine * this.F[nom].gestes.repos.d; this.L.push(q); return q; }
  // la rangée de l'image où en est ce geste
  rangee(q, g, t) { const G = this.F[q.nom].gestes[g]; if (g === "court" || g === "fuit") return G.debut + (q.pas - Math.floor(q.pas)) * G.images; const x = G.boucle ? (t / G.d) % 1 : Math.min(1, t / G.d); return G.debut + x * G.images; }
  jouer(q, geste, { fondu = 0.16, vitesse = 1, puis = "repos", choc = null } = {}) { geste = DIT[geste] || geste; if (q.brume > 0 && geste !== "evapore") return q; const G = this.F[q.nom].gestes; if (q.geste === geste && G[geste].boucle) { q.vif = vitesse; return q; } q.av = this.rangee(q, q.geste, q.t); q.k = fondu > 0 ? 0 : 1; q.fondu = fondu; q.geste = geste; q.t = 0; q.vif = vitesse; q.puis = puis; q.choc = choc; if (geste === "encaisse") q.coup = 1; return q; }
  // il a avancé de tant de mètres : ses pattes suivent
  marche(q, metres) { const G = this.F[q.nom].gestes; q.pas += metres / ((G[q.geste]?.l || G.court.l) * q.taille); }
  evaporer(q, fini = null) { if (q.geste === "evapore") return; this.jouer(q, "evapore", { fondu: 0.08 }); q.coup = 0.35; q.adieu = fini; }
  // où porte le coup, en mètres devant lui, et à quel moment du geste
  portee(nom) { const g = this.F[nom].gestes.frappe; return { devant: g.ou[2], biais: Math.atan2(g.ou[0], g.ou[2]), haut: g.ou[1], quand: g.touche, dure: g.d }; }
  avance(dt) {
    for (const q of this.L) {
      const G = this.F[q.nom].gestes, g = G[q.geste], avant = q.t; q.presence = Math.min(1, q.presence + dt / 1.1); q.t += dt * (q.vif || 1); q.k = Math.min(1, q.k + dt / Math.max(q.fondu, 1e-3)); q.coup *= Math.exp(-dt * 7);
      if (q.geste === "frappe" && avant < g.touche && q.t >= g.touche && q.choc) { const c = Math.cos(q.cap), s = Math.sin(q.cap), [x, y, z] = g.ou.map((v) => v * q.taille); q.choc([q.x + c * x + s * z, q.y + y, q.z + c * z - s * x], q); }
      if (q.geste === "evapore") { q.brume = Math.min(1, Math.max(0, (q.t - 0.10) / (DISPARAIT - 0.10))); if (q.brume >= 1 && !q.fini) { q.fini = true; q.adieu?.(q); } } else if (!g.boucle && q.t >= g.d) this.jouer(q, q.puis, { fondu: 0.22 });
    }
    this.L = this.L.filter((q) => !q.fini);
  }
  vider() { this.L.length = 0; this.ranger(); }
  ranger() {
    const c = this.m.camera.position; for (const q of this.L) { const f = this.F[q.nom]; q.d = V.set(q.x, q.y + f.haut * 0.5, q.z).distanceTo(c) / (f.haut * q.taille); } const pres = new Set([...this.L].sort((a, b) => a.d - b.d).filter((q) => q.d < 9).slice(0, this.pres)), O = [...this.L].sort((a, b) => b.d * this.F[b.nom].haut - a.d * this.F[a.nom].haut);
    for (const [nom, f] of Object.entries(this.F)) {
      const T_ = [...f.corps, f.halos]; for (const d of T_) d.n = 0;
      for (const q of O) { if (q.nom !== nom || q.presence <= 0 || q.brume >= 1) continue; const b = this.rangee(q, q.geste, q.t), k = q.k * q.k * (3 - 2 * q.k), a = q.k < 1 ? q.av : b; for (const d of [f.corps[pres.has(q) ? 0 : 1], f.halos]) { if (d.n >= PLACES) continue; d.I.aLieu.setXYZW(d.n, q.x, q.y, q.z, Math.atan2(Math.sin(q.cap), Math.cos(q.cap)) + Math.round((q.saut || 0) * 10) * 2 * Math.PI); d.I.aEtat.setXYZW(d.n, q.presence, q.coup, q.brume, q.graine); d.I.aImg.setXYZW(d.n, a, b, k, q.taille); d.n++; } }
      for (const d of T_) { d.o.geometry.instanceCount = d.n; d.o.visible = d.n > 0; if (d.n) for (const a of Object.values(d.I)) a.needsUpdate = true; }
    }
  }
}
