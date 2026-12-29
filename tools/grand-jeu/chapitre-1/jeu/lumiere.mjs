// La lumière du chapitre. Tout le décor porte sa lumière cuite dans Blender, un canal par source : lune, ciel, feu, aube.
// Ici on leur donne leur couleur, on fait vivre le feu, on ajoute la lanterne, l'ombre des personnages, la brume et la règle du monde : la couleur s'en va, la couleur revient.
import * as T from "../lib/three.mjs";

const V2 = (...a) => new T.Vector2(...a), V3 = (...a) => new T.Vector3(...a), V4 = (...a) => new T.Vector4(...a);
export const MAXI = { lune: 1.2, ciel: 1.2, feu: 9, aube: 1.2 };

// une seule copie de chaque réglage, partagée par toutes les matières
export const U = {
  uPres: { value: new T.Vector2(1, 1) }, uTeteP: { value: new T.Vector3(0, -50, 0) },            // plans rapprochés : part du feu et de la lune sur les visages ; centre de la tête d'Isaure pour ses cheveux
  uTemps: { value: 0 },
  uFeu: { value: V3(0, 0.52, 0) }, uFeuC: { value: V3() },
  uLuneC: { value: V3() }, uLuneD: { value: V3(-0.72, 0.62, 0.42).normalize() },
  uCielC: { value: V3() }, uAubeC: { value: V3() }, uAubeD: { value: V3(0.62, 0.3, 0.62).normalize() },
  uLantB: { value: 1 }, uLant: { value: V3(0, -50, 0) }, uLantC: { value: V3() },
  uVie: { value: [V4(), V4(), V4(), V4(), V4(), V4()] }, uVieG: { value: 0.1 }, uGris: { value: V4(0, 0, 1, 0) },
  uAirC: { value: V3() }, uAir: { value: V4(0.012, 0.6, 1.6, -1.25) },
  uExpo: { value: 1 },
  uOmbre: { value: null }, uOmbreM: { value: new T.Matrix4() }, uOmbreF: { value: 0 },
  uPied: { value: V3(0, -50, 0) }, uDebout: { value: [V4(0, -50, 0, 0), V4(0, -50, 0, 0)] },      // les deux personnages debout : leur ombre au sol, le matin
  uSol1: { value: null }, uSol2: { value: null },
  uCouleur: { value: V3(1, 1, 1) },
};

const SOMMET = /* glsl */ `
uniform float uTemps, uVieG, uLantB; uniform vec4 uVie[6]; uniform vec4 uGris, uAir; uniform vec3 uAirC, uFeu, uFeuC, uLant, uLantC, uAubeC, uAubeD;
varying vec3 vP; varying float vVie; varying vec4 vBrume;
float vieEn(vec2 q){
  float s = uVieG;
  for (int i = 0; i < 6; i++) { vec4 v = uVie[i]; s = max(s, v.w * (1. - smoothstep(v.z * .55, v.z, distance(q, v.xy)))); }
  return s * (1. - uGris.w * (1. - smoothstep(uGris.z * .6, uGris.z, distance(q, uGris.xy))));
}
// la lueur d'une lampe dans l'air, le long du regard : intégrale exacte, pas un halo collé
float lueur(vec3 o, vec3 d, float L, vec3 c){
  vec3 q = o - c; float b = dot(d, q); float k = 1. / sqrt(max(dot(q, q) - b * b, .02));
  return (atan((L + b) * k) - atan(b * k)) * k;
}
vec4 brume(vec3 P){
  vec3 d = P - cameraPosition; float L = length(d); d /= L;
  float h = .5 * (P.y + min(cameraPosition.y, uAir.w + 6.)) - uAir.w;
  float lac = smoothstep(9., 24., P.z) * uAir.y;
  float ouest = smoothstep(-25., -50., P.x) * .85 * exp(-max(P.y - .4, 0.) / 3.4);
  float t = exp(-L * uAir.x - (1. - exp(-L * .045)) * lac * exp(-max(P.y - uAir.w, 0.) / uAir.z) - (1. - exp(-L * .030)) * ouest);
  vec3 c = uAirC + uAubeC * .22 * pow(max(dot(d, uAubeD), 0.), 6.);
  float pres = 1. - smoothstep(16., 44., L);   // la lueur du feu ne teinte pas les lointains : les montagnes, derrière, ne la reçoivent pas non plus
  return vec4(c * (1. - t) + pres * uFeuC * .0105 * lueur(cameraPosition, d, L, uFeu) + pres * uLantC * .010 * uLantB * lueur(cameraPosition, d, L, uLant), t);
}
void sortie(vec3 P){ vP = P; vVie = vieEn(P.xz); vBrume = brume(P); }
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTemps, uExpo, uOmbreF; uniform vec3 uFeu, uFeuC, uLuneC, uLuneD, uCielC, uAubeC, uAubeD, uLant, uLantC, uAirC; uniform sampler2D uOmbre; uniform mat4 uOmbreM; uniform vec4 uGris;
varying vec3 vP; varying float vVie; varying vec4 vBrume;
const vec3 GRIS = vec3(.30, .56, .14);
vec3 teinte(vec3 a){ return mix(vec3(dot(a, GRIS)) * vec3(.90, .97, 1.08), a * 1.06, vVie); }
vec4 lire(vec4 a){ return a * a; }
float doux(float f){ return f / (1. + f * .20) * 1.12; }  // tout près du feu, l'œil s'habitue : on ne brûle pas l'image
float ombreFeu(vec3 P, float biais){
#ifdef OMBRES
  if (uOmbreF < .01) return 1.;
  vec4 q = uOmbreM * vec4(P, 1.); if (q.w <= 0.) return 1.;
  vec3 p = q.xyz / q.w; if (abs(p.x - .5) > .49 || abs(p.y - .5) > .49) return 1.;
  float z = p.z - biais / max(q.w * q.w, .05); float r = (1.6 + q.w * .5) / 512.; float s = 0.;
  float a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283; vec2 e = vec2(cos(a), sin(a)) * r;
  s += step(z, texture2D(uOmbre, p.xy + e).r) + step(z, texture2D(uOmbre, p.xy - e).r) + step(z, texture2D(uOmbre, p.xy + vec2(-e.y, e.x)).r) + step(z, texture2D(uOmbre, p.xy + vec2(e.y, -e.x)).r);
  return mix(1., s * .25, uOmbreF);
#else
  return 1.;
#endif
}
vec3 finir(vec3 c){
  c = c * vBrume.a + vBrume.rgb;
  c *= uExpo;
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 200.;
  return c;
}
vec3 lanterne(vec3 P, vec3 n, float enveloppe){
  vec3 l = uLant - P; float d2 = dot(l, l); l *= inversesqrt(d2);
  float g = uGris.w * (1. - smoothstep(uGris.z * .80, uGris.z, distance(P.xz, uGris.xy)));               // l'œil de la bête : un rond de jour froid
  return uLantC * max((dot(n, l) + enveloppe) / (1. + enveloppe), 0.) / (.25 + d2) + vec3(.50, .60, .66) * g * (.45 + .55 * max(n.y, 0.));
}
`;

const DECOR_F = /* glsl */ `
uniform sampler2D uC, uR, uL1, uL2; uniform float uPas, uLuisant; uniform vec3 uCouleur;
varying vec2 vU; varying vec2 vL; varying vec3 vN; varying vec4 vA, vB;
void main(){
  vec4 t = texture2D(uC, vU * uPas); vec3 alb = teinte(t.rgb * uCouleur);
  float suie = smoothstep(.20, .82, length(vP.xz)) + step(.55, vP.y); alb *= mix(vec3(.16, .13, .12), vec3(1.), min(suie, 1.));
  vec3 ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), n = ng;
#ifdef RELIEF
  vec2 r = texture2D(uR, vU * uPas).ra * 2. - 1.;
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU);
  vec3 a = cross(dy, ng), b = cross(ng, dx); vec3 tg = a * ux.x + b * uy.x, bt = a * ux.y + b * uy.y;
  float k = inversesqrt(max(dot(tg, tg), dot(bt, bt)) + 1e-12);
  n = normalize(ng + (tg * r.x + bt * r.y) * k * 1.15);
#endif
#ifdef SOMMETS
  vec4 A = vec4(lire(vA).rgb * vec3(1.2, 1.2, 9.), lire(vB).r * 1.2);
  float lune = A.r, ciel = A.g, feu = doux(A.b), aube = A.a;
#else
  vec2 x = lire(texture2D(uL1, vL)).ra, y = lire(texture2D(uL2, vL)).ra;
  float lune = x.x * 1.2, feu = doux(x.y * 9.), ciel = y.x * 1.2, aube = y.y * 1.2;
#endif
  vec3 lf = normalize(uFeu + vec3(sin(uTemps * 9.1) * .05, sin(uTemps * 7.3) * .06, cos(uTemps * 8.3) * .05) - vP), V = normalize(cameraPosition - vP);
#ifdef RELIEF
  #define DET(l, m) ((max(dot(n, l), 0.) + m) / (max(dot(ng, l), 0.) + m))
  feu *= DET(lf, .22); lune *= DET(uLuneD, .22); aube *= DET(uAubeD, .25); ciel *= .72 + .28 * n.y + .25 * (n.y - ng.y);
  float creux = .55 + .45 * smoothstep(.05, .55, t.a); ciel *= creux; feu *= mix(creux, 1., .5);
#endif
  feu *= ombreFeu(vP, .012);
  vec3 L = uFeuC * feu + uLuneC * lune + uCielC * ciel + uAubeC * aube + lanterne(vP, n, .12);
  vec3 c = alb * L;
#ifdef RELIEF
  float br = uLuisant * smoothstep(.75, .1, t.a) + uLuisant * .25;
  c += br * (uFeuC * feu * .42 * pow(max(dot(n, normalize(lf + V)), 0.), 15.) + uLuneC * lune * pow(max(dot(n, normalize(uLuneD + V)), 0.), 24.) * .55 + uAubeC * aube * pow(max(dot(n, normalize(uAubeD + V)), 0.), 40.));
#endif
  gl_FragColor = vec4(finir(c), 1.);
}`;

const DECOR_V = /* glsl */ `
#ifdef SOMMETS
attribute vec4 _cuit_a, _cuit_b;
#else
attribute vec2 uv1;
#endif
varying vec2 vU; varying vec2 vL; varying vec3 vN; varying vec4 vA, vB;
void main(){
  vec4 P = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vU = uv * 48.;
#ifdef SOMMETS
  vA = _cuit_a; vB = _cuit_b;
#else
  vL = uv1;
#endif
  sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P;
}`;

const SOL_V = /* glsl */ `
attribute vec4 _couches; varying vec4 vC; varying vec3 vN; varying vec2 vL;
void main(){ vec4 P = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vC = _couches; vL = (P.xz - vec2(-32., -26.)) / 64.; sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P; }`;

const SOL_F = /* glsl */ `
uniform sampler2D uHc, uBc, uGc, uHr, uBr, uGr, uSol1, uSol2; uniform vec4 uDebout[2];
varying vec4 vC; varying vec3 vN; varying vec2 vL;
void main(){
#ifdef PUITS
  if (distance(vP.xz, vec2(9.4, 3.4)) < .71) discard;                                              // le trou du puits, sur le seul carré de sol qui le porte
#endif
  vec2 u = vP.xz / 2.4, u2 = vec2(u.y, -u.x) * .37 + .31;
  vec4 h = texture2D(uHc, u), b = texture2D(uBc, u), g = texture2D(uGc, u);
  float grand = texture2D(uBc, u2 * .5).a;
  // chaque couche passe par-dessus l'autre selon sa hauteur : les graviers percent l'herbe
  float wb = vC.g * 1.5 + b.a * .5 - .45, wg = vC.r * 1.4 + g.a * .7 - .50, wh = .62 + h.a * .35 - max(vC.r, vC.g) * .55;
  float m = max(wh, max(wb, wg)) - .16; vec3 w = max(vec3(wh, wb, wg) - m, 0.); w /= w.x + w.y + w.z;
  vec3 alb = h.rgb * w.x + b.rgb * w.y + g.rgb * w.z; alb *= .72 + .56 * grand;
  float ht = h.a * w.x + b.a * w.y + g.a * w.z;
#ifdef RELIEF
  // les pentes au-dessus du village : fougères rousses, bruyère sombre, pierre qui affleure
  { float k = smoothstep(.5, 2.2, vP.y) * smoothstep(9., 15., length(vP.xz)), a = texture2D(uBc, vP.xz * .037 + .2).a, e = texture2D(uGc, vP.zx * .083).a, f = texture2D(uHc, vP.xz * .19).a;
    alb = mix(alb, vec3(.120, .062, .026) * (.5 + f), k * .75 * smoothstep(.46, .60, a + (f - .5) * .35)); alb = mix(alb, vec3(.020, .026, .015) * (.5 + f), k * .85 * smoothstep(.50, .62, e + (f - .5) * .30)); alb = mix(alb, vec3(.16, .15, .14) * (.45 + g.a), k * smoothstep(.10, .26, 1. - normalize(vN).y) * smoothstep(.60, .42, e) * .55); }
#endif
  float jour = clamp(dot(uAubeC, vec3(.35)), 0., 1.);
#ifdef RELIEF
  // au matin, on voit le sol : de la mousse par plaques, des coins plus secs, des graviers clairs par traînées
  { float a = texture2D(uBc, vP.xz * .13 + .37).a, e = texture2D(uGc, vP.zx * .061 + .11).a, k = jour * smoothstep(-1.15, -.55, vP.y);
    alb = mix(alb, vec3(.075, .098, .030) * (.45 + 1.1 * h.a), k * .62 * smoothstep(.52, .66, a + (h.a - .5) * .28) * (1. - w.z * .6));
    alb = mix(alb, alb * vec3(1.55, 1.46, 1.30) + .012, k * .60 * smoothstep(.50, .36, e + (b.a - .5) * .30));
    alb = mix(alb, vec3(.33, .30, .26) * (.35 + g.a), k * .55 * smoothstep(.60, .78, g.a) * smoothstep(.46, .58, e)); }
#endif
  float cendre = 1. - smoothstep(.28, .75, length(vP.xz) + ht * .15); alb = mix(alb, vec3(.030, .028, .027) * (.6 + ht), cendre);
  float mouille = clamp(smoothstep(-.75, -1.2, vP.y) + w.y * .45, 0., 1.);
  alb *= 1. - .45 * mouille;
  alb = teinte(alb);
  vec3 ng = normalize(vN), n = ng;
#ifdef RELIEF
  vec2 r = (texture2D(uHr, u).ra * w.x + texture2D(uBr, u).ra * w.y + texture2D(uGr, u).ra * w.z) * 2. - 1.;
  n = normalize(ng + vec3(r.x, 0., -r.y) * .95 * (1. - .4 * mouille));
#endif
  vec2 x = lire(texture2D(uSol1, vL)).ra, y = lire(texture2D(uSol2, vL)).ra;
  float lune = x.x * 1.2, feu = doux(x.y * 9.), ciel = y.x * 1.2, aube = y.y * 1.2;
  vec3 lf = normalize(uFeu + vec3(sin(uTemps * 9.1) * .05, .05 + sin(uTemps * 7.3) * .06, cos(uTemps * 8.3) * .05) - vP), V = normalize(cameraPosition - vP);
#ifdef RELIEF
  feu *= DET(lf, .20); lune *= DET(uLuneD, .22); aube *= DET(uAubeD, .22);
#endif
  ciel *= .6 + .4 * smoothstep(0., .6, ht); feu *= ombreFeu(vP, .02); ciel = mix(ciel, .62, .42 * jour); aube = mix(aube, .32, .16 * jour);       // de jour, une ombre n'est jamais noire : le ciel entier la remplit
  // l'ombre de quelqu'un debout : un corps simple entre le sol et le soleil, net aux pieds, flou au loin
  for (int i = 0; i < 2; i++) { vec4 q = uDebout[i]; vec2 e = q.xz - vP.xz, s = normalize(uAubeD.xz); float L = dot(e, s), W = abs(dot(e, vec2(s.y, -s.x))), H = L * uAubeD.y / length(uAubeD.xz), larg = mix(.34, .15, smoothstep(.64, .90, H / q.w)), mou = .07 + .07 * max(L, 0.);
    float o = (1. - smoothstep(larg - mou, larg + mou, W)) * smoothstep(-.22, .05, L) * (1. - smoothstep(.90, 1.04, H / q.w)) * step(.5, q.w); aube *= 1. - .82 * o; ciel *= 1. - .45 * step(.5, q.w) * (1. - smoothstep(.10, .52, length(e))) - .12 * o; }
  vec3 c = alb * (uFeuC * feu + uLuneC * lune + uCielC * ciel + uAubeC * aube + lanterne(vP, n, .15));
#ifdef RELIEF
  float br = .05 + .55 * mouille; vec3 nm = normalize(mix(n, vec3(0., 1., 0.), .55 * mouille));
  vec3 ll = normalize(uLant - vP); float dl = dot(uLant - vP, uLant - vP);
  c += br * (uFeuC * feu * pow(max(dot(nm, normalize(lf + V)), 0.), 60.) * 1.2 + uLuneC * lune * min(pow(max(dot(nm, normalize(uLuneD + V)), 0.), 70.) * 1.5, .22) + uAubeC * aube * pow(max(dot(nm, normalize(uAubeD + V)), 0.), 60.) * 2. + uLantC * pow(max(dot(nm, normalize(ll + V)), 0.), 60.) / (.3 + dl)) + mouille * uCielC * pow(clamp(1. - dot(V, nm), 0., 1.), 4.) * .5;
#endif
  gl_FragColor = vec4(finir(c), 1.);
}`.replace("void main(){", "#define DET(l, m) ((max(dot(n, l), 0.) + m) / (max(dot(ng, l), 0.) + m))\nvoid main(){");

// feuilles et rameaux des arbres, lierre : lumière par sommet, vent, alpha franc
const FEUILLE_V = /* glsl */ `
attribute vec4 _cuit_a, _cuit_b; varying vec2 vU; varying vec4 vA, vB; varying vec3 vN; uniform float uVent;
void main(){
  vec4 P = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal);
  float k = smoothstep(2.2, 7., P.y) * uVent; float w = sin(uTemps * .9 + P.x * .35 + P.z * .22) * .6 + sin(uTemps * 2.3 + P.x * 1.7 + P.y) * .25;
  P.xyz += vec3(w, w * .12, w * .5) * .16 * k + vec3(sin(uTemps * 5. + P.y * 6. + P.x * 3.), 0., cos(uTemps * 4.4 + P.x * 5.)) * .012 * uVent;
  vU = uv; vA = _cuit_a; vB = _cuit_b; sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P; }`;
const FEUILLE_F = /* glsl */ `
uniform sampler2D uC; varying vec2 vU; varying vec4 vA, vB; varying vec3 vN;
void main(){
  vec4 t = texture2D(uC, vU); if (t.a < .42) discard;
  vec3 alb = teinte(t.rgb), n = normalize(vN); vec3 A = lire(vA).rgb * vec3(1.2, 1.2, 9.); float aube = lire(vB).r * 1.2;
  vec3 V = normalize(cameraPosition - vP); float tr = pow(max(dot(-V, uLuneD), 0.), 3.), ta = pow(max(dot(-V, uAubeD), 0.), 3.);
  vec3 c = alb * (uFeuC * A.b + uLuneC * A.r * (1. + tr * 2.5) + uCielC * A.g + uAubeC * aube * (1. + ta * 4.) + lanterne(vP, n, 1.));
  gl_FragColor = vec4(finir(c), 1.);
}`;

// l'herbe : des touffes répétées, éclairées par la lumière cuite du sol sous leur pied
const HERBE_V = /* glsl */ `
attribute vec4 aLieu; attribute vec4 aForme; attribute vec4 aCase; uniform float uRonce, uPlie; uniform sampler2D uSol1, uSol2; uniform vec3 uPied; uniform float uVent;
varying vec2 vU; varying vec4 vI; varying float vH; varying float vT;
void main(){
  float a = aLieu.w, c = cos(a), s = sin(a); vec3 q = position; float h = q.y;
  q.xz *= aForme.x; q.y *= aForme.y; vec3 P = vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c);
  vec2 x0 = aLieu.xz; float raf = sin(uTemps * .7 - x0.x * .16 + x0.y * .10); raf = raf * raf;
  float w = (sin(uTemps * 1.6 + x0.x * .5 + x0.y * .3) * .5 + raf * 1.3 + sin(uTemps * 4.7 + x0.x * 3.1) * .13) * uVent;
  P.xz += vec2(.80, .42) * w * h * h * aForme.y * .30;
  if (aForme.w > .5) { float ou = smoothstep(uRonce - .8, uRonce + 2.6, x0.x), zc = 5.2 + 3. * smoothstep(-17., -6., x0.x); P.y *= mix(1., .16, ou); P.z += sign(x0.y - zc + .01) * ou * 1.25; P.z -= uPlie * .8 * h * aForme.y * smoothstep(uRonce - 3.6, uRonce - .4, x0.x); }
  vec2 e = x0 - uPied.xz; float d = length(e); P.xz += e / max(d, .1) * (1. - smoothstep(.15, .75, d)) * h * .35; P.y *= 1. - .45 * (1. - smoothstep(.1, .6, d));
  P += aLieu.xyz; vec2 l = (x0 - vec2(-32., -26.)) / 64.;
  vec2 A = textureLod(uSol1, l, 1.).ra, B = textureLod(uSol2, l, 1.).ra; A *= A; B *= B; vI = vec4(A.x * 1.2, B.x * 1.2, A.y * 9., B.y * 1.2);
  vU = aCase.xy + vec2(uv.x, 1. - uv.y) * aCase.zw; vH = h; vT = aForme.z; sortie(P); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const HERBE_F = /* glsl */ `
uniform sampler2D uC; varying vec2 vU; varying vec4 vI; varying float vH; varying float vT;
void main(){
  vec4 t = texture2D(uC, vU); if (t.a < .38) discard;
  vec3 alb = teinte(t.rgb * vT * mix(vec3(1.), vec3(1.10, 1.32, .92), vVie)) * mix(.42, 1.25, vH); vec3 V = normalize(cameraPosition - vP), n = vec3(0., 1., 0.);
  float tr = pow(max(dot(-V, uLuneD), 0.), 4.), ta = pow(max(dot(-V, uAubeD), 0.), 4.), tf = pow(max(dot(-V, normalize(uFeu - vP)), 0.), 4.);
  vec3 c = alb * (uFeuC * vI.z * (.9 + tf * 2.5) + uLuneC * vI.x * (.85 + tr * 5. * vH) + uCielC * vI.y + uAubeC * vI.w * (.85 + ta * 6. * vH) + lanterne(vP, n, 1.) * .9);
  gl_FragColor = vec4(finir(c), 1.);
}`;

// les personnages : le feu avec son ombre, la lune de côté, la peau qui laisse passer un peu de rouge
const GENS_V = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec2 vU; varying vec3 vN;
#ifdef USE_COLOR
varying vec3 vTe;
#endif
#ifdef COU
uniform vec3 uCou[4];
#endif
#ifdef BRAS
attribute float aBras; uniform vec2 uFace;
#endif
#ifdef CAPE
uniform sampler2D uCape; uniform float uSouffle;
#endif
#if defined(TETE) || defined(POIL)
uniform vec3 uFront; uniform float uFerme; varying vec3 vRe;
#endif
void main(){
#ifdef USE_COLOR
  vTe = color.rgb;
#endif
  vec3 objectNormal = normal, transformed = position;
#ifdef COU
  { float t = position.y, s = 1. - t; vec3 c = uCou[0] * s * s * s + uCou[1] * 3. * s * s * t + uCou[2] * 3. * s * t * t + uCou[3] * t * t * t;
    vec3 d = normalize((uCou[1] - uCou[0]) * s * s + (uCou[2] - uCou[1]) * 2. * s * t + (uCou[3] - uCou[2]) * t * t + vec3(0., 1e-4, 0.)); vec3 a = normalize(cross(d, vec3(1., .01, .02))), b = cross(a, d);
    float r = 1.45 * mix(.26, .085, smoothstep(0., .55, t)) + .04 * smoothstep(.85, 1., t); transformed = c + (a * position.x + b * position.z) * r; objectNormal = a * normal.x + b * normal.z; }
#endif
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <morphtarget_vertex>
#ifdef TETE
  { float o = step(.835, uv.x) * step(uv.y, .16); vec3 c = uFront + vec3(sign(position.x - uFront.x) * .0275, 0., -.004); transformed = mix(transformed, c, o * uFerme * .16); }   // sous une paupière fermée, l'œil recule : il ne la traverse plus
#endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 P = modelMatrix * vec4(transformed, 1.); vN = normalize(mat3(modelMatrix) * objectNormal); vU = uv;
#ifdef CAPE
  { vec3 r = textureLod(uCape, uv, 2.).rgb; float k = smoothstep(1.30, .35, position.y) * uSouffle * step(2.4, r.r / (r.g + .004));   // le drap rouge : le vent le gonfle, toujours vers le dehors
    vec2 d = position.xz / max(length(position.xz), .05); float w = .42 + .38 * sin(uTemps * 1.7 - position.y * 3.2 + position.x * 5.) + .20 * sin(uTemps * 3.9 + position.x * 11. - position.y * 5.); P.xyz += mat3(modelMatrix) * vec3(d.x, .12, d.y) * w * k * .060; }
#endif
#if defined(TETE) || defined(POIL)
  vRe = position - uFront;                                                                       // où l'on est sur le visage, sans la pose
#endif
  sortie(P.xyz); vec4 q = viewMatrix * P; gl_Position = projectionMatrix * q;
#ifdef BRAS
  float b = aBras;
#ifdef CAPE
  { vec3 r = textureLod(uCape, uv, 2.).rgb; b = 1. - step(2.4, r.r / (r.g + .004)); }              // de dos, tout ce qui n'est pas le drap rouge reste dessous
#endif
  { float dos = b * smoothstep(-.20, .20, -dot(normalize(cameraPosition.xz - P.xz), uFace)); vec4 r = projectionMatrix * (q - vec4(0., 0., dos * .34, 0.)); gl_Position.z = r.z / r.w * gl_Position.w; }   // vus de dos, les bras restent sous la cape
#endif
}`;
const GENS_F = /* glsl */ `
#ifdef VOILE
uniform vec3 uVoile; uniform float uNoir, uPele;
#endif
uniform vec2 uPres; uniform vec3 uTeteP; uniform sampler2D uC, uR; uniform vec4 uIci; uniform float uPeau, uRude, uSeuil, uVraie; uniform vec3 uCouleur;
varying vec2 vU; varying vec3 vN;
#ifdef USE_COLOR
varying vec3 vTe;
#endif
#if defined(TETE) || defined(POIL)
varying vec3 vRe;
#endif
void main(){
#ifdef VOILE
  vec4 t = texture2D(uC, vU, -.8);                                                                // les barbes des plumes tiennent de loin
#else
  vec4 t = texture2D(uC, vU);
#endif
#if defined(VOILE) && defined(USE_COLOR)
  if (vTe.r > 1.3) { vec4 m = texture2D(uC, vU, 4.); t.rgb = mix(m.rgb / max(m.a, .25), t.rgb, smoothstep(.6, .98, t.a)); t.a = 1.; }   // le plumage rendu : plus un trou, plus un accroc
#endif
#ifdef DECOUPE
  float couv = clamp((t.a - uSeuil) / max(fwidth(t.a), 1e-3) + .5, 0., 1.); if (couv < .02) discard;   // le bord des mèches est fondu par l'anticrénelage, pas taillé
#endif
  float peau = uPeau, rude = uRude, oeil = 0.;
#ifdef TETE
  // une seule image pour la tête : l'œil est en haut à droite, les cils en haut à gauche
  oeil = step(.835, vU.x) * step(vU.y, .16); float cil = step(vU.x, .61) * step(vU.y, .085), bouche = step(.62, vU.x) * step(vU.x, .838) * step(vU.y, .075); peau *= 1. - max(oeil, cil); rude = mix(rude, .06, oeil);
#endif
  vec3 a = t.rgb * uCouleur; float lin = 0.;
#ifdef LIN
  { float mx = max(a.r, max(a.g, a.b)), mn = min(a.r, min(a.g, a.b)); lin = smoothstep(.20, .42, mx) * smoothstep(.62, .38, (mx - mn) / max(mx, .01)); a = mix(a, dot(a, vec3(.30, .50, .20)) * vec3(1.02, 1.03, 1.06), lin * .85); }   // le lin reste du lin : clair et froid, jamais la couleur de la peau
#endif
  a = mix(a, dot(a, vec3(.30, .50, .20)) * vec3(1.44, .92, .70), peau * .55);   // un teint égal : le sang se devine, il ne tache pas
#ifdef USE_COLOR
  a *= vTe;                                                                                      // chaque plume a sa teinte
#endif
  vec3 alb = mix(teinte(a), a, max(uVraie, uPeau * .30)); vec3 ng = normalize(vN); float dos = gl_FrontFacing ? 0. : mix(1., smoothstep(.10, .35, -dot(ng, normalize(cameraPosition - vP))), uPeau); ng *= dos > .5 ? -1. : 1.; vec3 n = ng;   // au bord d'une paupière, un triangle vu de dos ne fait plus un point noir
#ifdef CARTE_N
#ifdef CARTE_NA
  vec2 r = texture2D(uR, vU).ra * 2. - 1.;
#else
  vec2 r = texture2D(uR, vU).xy * 2. - 1.;
#endif
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU);
  vec3 A = cross(dy, ng), B = cross(ng, dx); vec3 tg = A * ux.x + B * uy.x, bt = A * ux.y + B * uy.y; float k = inversesqrt(max(dot(tg, tg), dot(bt, bt)) + 1e-12);
  n = normalize(ng + (tg * r.x - bt * r.y) * k * .9);
#endif
  vec3 V = normalize(cameraPosition - vP), f = uFeu - vP; float d2 = dot(f, f); vec3 lf = f * inversesqrt(d2);
  float o = ombreFeu(vP + ng * .012, .006); vec3 Ef = uFeuC * mix(vec3(1.), vec3(.80, 1.08, 1.75), step(1.01, uPres.x)) * uPres.x / (.10 + d2), lune = mix(uLuneC, dot(uLuneC, vec3(.30, .50, .20)) * vec3(.88, .99, 1.12), .62) * uPres.y, cie = mix(uCielC, dot(uCielC, vec3(.30, .50, .20)) * vec3(.90, 1., 1.12), .55) * uPres.y; float creux = 1., soleil = 1.;   // la lune éclaire les gens sans les peindre en bleu
#ifdef TETE
  Ef *= 1.30; lune *= vec3(.72, .56, .45); cie *= vec3(1.05, .82, .66);
#elif defined(LIN)
  Ef *= mix(1., mix(.58, 1., smoothstep(.10, .62, uTeteP.y - vP.y)), step(distance(vP.xz, uTeteP.xz), .55));   // sous le menton, l'ombre : c'est le visage qu'on regarde
#endif
  Ef = mix(Ef, dot(Ef, vec3(.40, .50, .10)) * vec3(1.27, .97, .70), max(max(peau * .88, lin * .72), oeil * .90));                 // le feu réchauffe la peau, il ne la peint pas en orange
  vec3 Au = mix(uAubeC, dot(uAubeC, vec3(.35, .50, .15)) * vec3(1.12, .97, .80), peau * .5);
#ifdef TETE
  { float le = dot(alb, vec3(.33)); alb = mix(alb, mix(alb, vec3(le) * vec3(1.05, .96, .86), .62) * mix(.16, .60, smoothstep(.10, .34, le)), oeil); } creux = max(oeil * .14, smoothstep(.015, .10, dot(t.rgb, vec3(.33)))) * (1. - .85 * dos); alb *= mix(.4, 1., creux) * mix(1., .80, bouche); creux *= 1. - bouche;
  alb *= 1. - .9 * cil; creux *= 1. - cil;
  { float h = vRe.y, s = abs(vRe.x), z = smoothstep(.004, .010, h) * smoothstep(.046, .036, h) * smoothstep(.006, .012, s) * smoothstep(.068, .058, s) * step(-.05, vRe.z) * (1. - oeil), q = dot(t.rgb, vec3(.33)); alb = mix(alb, vec3(.036, .022, .014), z * smoothstep(.150, .095, q) * .80); }   // des sourcils nets
  { float h = vRe.y, s = abs(vRe.x), f = smoothstep(.016, .044, h + s * .22) * .80, tp = smoothstep(.040, .064, s) * smoothstep(-.075, .005, h) * .72, ar = smoothstep(-.012, -.045, vRe.z) * smoothstep(-.09, -.03, h) * .7, om = (1. - f) * (1. - tp) * (1. - ar); float ob = 1. - smoothstep(.010, .023, length(vec2(s - .0275, h * 1.25 - .002))); om *= 1. - .36 * ob; om = mix(om, 1. - .25 * smoothstep(-.002, .007, h), oeil); alb *= mix(vec3(1.), vec3(om, om * om * .5 + om * .5, om * om * .6 + om * .4), step(-.12, h)); creux *= om; }   // la capuche et les cheveux font de l'ombre sur le front et les tempes                         // les dents restent dans l'ombre de la bouche
#endif
#ifdef POIL
  { float y = vRe.y, r = length(vec2(vRe.x - .014, .17 - y)), x = atan(vRe.x - .014, .17 - y) + .5 * r * sin(r * 40.), m = sin(x * 61. + 2.6 * sin(x * 23. + r * 30.)) * .5 + sin(x * 173. + 4. * sin(x * 31. - r * 22.)) * .34 + sin(x * 311. + r * 60.) * .22, w = 1. - smoothstep(.006, .022, fwidth(x)); alb *= mix(1., clamp(.88 + .46 * m, .2, 1.7), w); alb *= mix(.35, 1., smoothstep(.115, .045, y)); }   // des mèches, et le fond de la capuche dans le noir
  n = normalize(mix(n, normalize(vP - uTeteP), .72)); creux = .04 + .5 * smoothstep(.03, .16, t.g); soleil = .42; cie *= .35; lune *= .6; Ef *= mix(vec3(.30, .34, .40), vec3(.62, .66, .74), smoothstep(.10, .02, vRe.y));   // sous la capuche, le feu n'atteint que les mèches du bas
#endif
#ifdef LIN
  soleil *= smoothstep(.02, .34, dot(ng, V)); creux *= smoothstep(-.02, .12, dot(ng, V));                          // l'arête d'un pli n'attrape pas le soleil d'en face
#endif
  float nl = dot(n, lf); vec3 dif = vec3(max(nl, 0.)); 
  dif = mix(dif, max((nl + vec3(.15, .08, .05)) / vec3(1.15, 1.08, 1.05), 0.), peau);
  vec3 c = alb * Ef * dif * o;
  float bord = pow(clamp(1. - dot(n, V), 0., 1.), 3.);
  // rebond du sol éclairé par le feu, ciel, lune, aube
  c += alb * (Ef * .10 * (.6 - .4 * n.y) + cie * uIci.y * (.55 + .45 * n.y) + lune * uIci.x * max(dot(n, uLuneD), 0.) + Au * uIci.w * soleil * mix(.62, .52, peau) * max(mix(dot(n, uAubeD), dot(n, uAubeD) * .92 + .08, peau), 0.) + lanterne(vP, n, .25) * uIci.z);
#ifdef TETE
  c += alb * Au * uIci.w * .20 * (.7 + .3 * n.y) * (1. - oeil * .6);                             // au matin, l'herbe et le ciel éclairent aussi le visage
#endif
  float g = mix(18., 46., 1. - rude), sp = mix(.34, .10, rude);
  c += creux * sp * (Ef * o * max(nl, 0.) * pow(max(dot(n, normalize(lf + V)), 0.), g) + lune * uIci.x * pow(max(dot(n, normalize(uLuneD + V)), 0.), g));
  c += creux * (lune * .55 + min(cie, vec3(.16)) * .8) * bord * (.35 + .65 * max(dot(n, normalize(vec3(uLuneD.x, .3, uLuneD.z))), 0.)) * (.25 + .75 * uIci.x) * mix(.55, .50, peau) * .7 * (1. - oeil);
#ifdef TETE
  // l'œil est mouillé : la flamme et le ciel s'y voient
  { vec3 Re = reflect(-V, ng); c += oeil * (Ef * o * (pow(max(dot(Re, lf), 0.), 2600.) * 1.6) + uCielC * smoothstep(-.1, .9, Re.y) * .16 + uLuneC * uIci.x * pow(max(dot(Re, uLuneD), 0.), 260.) * 1.2); }
#endif
  c += uAubeC * bord * uIci.w * mix(.10, .06, peau) * creux * max(dot(n, uAubeD) + .3, 0.);
#ifdef VOILE
  { float h = vP.y + .055 * sin(vU.x * 61. + vU.y * 23.) + .05 * sin(vU.y * 83. - vU.x * 17.) + .035 * sin(vU.x * 190. + vU.y * 140.); c = mix(c, vec3(.0035, .0040, .0055) + c * .05 - vBrume.rgb * .42 / max(vBrume.a, .15), 1. - smoothstep(uPele - .012, uPele + .012, h)); }   // le noir qui lâche, de la tête aux pattes
#ifdef USE_COLOR
  c = mix(c, dot(c, vec3(.36, .44, .20)) * vec3(.92, 1., 1.13), .82 * step(vTe.r * 1.05, vTe.b) * step(vTe.r, .6));   // les ailes d'un héron cendré restent grises au soleil levant
#endif
  c /= 1. + .9 * max(c.r, max(c.g, c.b)); c = c * uNoir - vBrume.rgb * .72 * (1. - uNoir) / max(vBrume.a, .15);   // de loin, une découpe noire dans la brume claire
#endif
  gl_FragColor = vec4(finir(c), 1.);
#ifdef DECOUPE
  gl_FragColor.a = couv;
#endif
#ifdef VOILE
  gl_FragColor.a = 1. - uVoile.z * smoothstep(uVoile.x, uVoile.y, vP.y + .22 * sin(vP.x * 1.7 + uTemps * .35) + .15 * sin(vP.z * 2.3 - uTemps * .27)); if (gl_FragColor.a < .03) discard;
#endif
}`;
const OEIL_F = GENS_F.replace("gl_FragColor = vec4(finir(c), 1.);", "c += (Ef * o * pow(max(dot(reflect(-lf, n), V), 0.), 90.) * 2.2 + uLuneC * pow(max(dot(reflect(-uLuneD, n), V), 0.), 120.) * 2.) * 1.; gl_FragColor = vec4(finir(c), 1.);");

const PROF_V = GENS_V.replace("varying vec2 vU; varying vec3 vN;", "").replace(/vN = .*?; vU = uv;/, "").replace("sortie(P.xyz);", "");

export const reglages = { relief: true, ombres: true };
const toutes = [];
function matiere(vertexShader, fragmentShader, uniforms, defines = {}, opt = {}) {
  const m = new T.ShaderMaterial({ vertexShader: SOMMET + vertexShader, fragmentShader: FRAGMENT + fragmentShader, uniforms: { ...U, ...uniforms }, defines: { ...defines }, ...opt });
  m.userData.relief = !!opt.userData?.relief; toutes.push(m); return m;
}
export function qualiteMatieres(q) {
  for (const m of toutes) {
    const avant = JSON.stringify(m.defines); if (m.userData.relief) { if (q.relief) m.defines.RELIEF = 1; else delete m.defines.RELIEF; }
    if (q.ombres) m.defines.OMBRES = 1; else delete m.defines.OMBRES;
    if (JSON.stringify(m.defines) !== avant) m.needsUpdate = true;
  }
}
const u = (value) => ({ value });
export const decor = (c, r, pas, luisant, l1, l2) => matiere(DECOR_V, DECOR_F, { uC: u(c), uR: u(r), uPas: u(pas), uLuisant: u(luisant), uL1: u(l1), uL2: u(l2), uCouleur: u(V3(1, 1, 1)) }, {}, { userData: { relief: true } });
export const parSommet = (c, r, pas, luisant, opt = {}) => matiere(DECOR_V, DECOR_F, { uC: u(c), uR: u(r), uPas: u(pas), uLuisant: u(luisant), uL1: u(null), uL2: u(null), uCouleur: u(V3(1, 1, 1)) }, { SOMMETS: 1 }, { userData: { relief: true }, ...opt });
export const sol = (t) => matiere(SOL_V, SOL_F, { uHc: u(t.herbeC), uBc: u(t.boueC), uGc: u(t.cheminC), uHr: u(t.herbeR), uBr: u(t.boueR), uGr: u(t.cheminR) }, {}, { userData: { relief: true } });
export const feuilles = (c) => matiere(FEUILLE_V, FEUILLE_F, { uC: u(c), uVent: U.uVent }, {}, { side: T.DoubleSide });
export const ronce = u(-8.2), plie = u(0);                                    // jusqu'où les ronces sont ouvertes ; de combien le doigt les écarte (de côté, en mètres)
export const herbe = (c) => matiere(HERBE_V, HERBE_F, { uC: u(c), uVent: U.uVent, uRonce: ronce, uPlie: plie }, {}, { side: T.DoubleSide });
U.uVent = u(1);
// objets mobiles éclairés par le lieu où ils sont (uIci : lune, ciel, lanterne, aube)
export function gens({ carte, normale = null, deux2 = false, tete = false, poil = false, peau = 0, rude = 0.8, decoupe = false, seuil = 0.5, couleur = null, vraie = 0, oeil = false, lin = false, ici, deux = false, cou = null, voile = null, noir = null, teintes = false, face = null, front = null, souffle = null }) {
  const d = {}; if (normale) d.CARTE_N = 1; if (deux2) d.CARTE_NA = 1; if (tete) d.TETE = 1; if (poil) d.POIL = 1; if (lin) d.LIN = 1; if (decoupe) d.DECOUPE = 1; if (cou) d.COU = 1; if (voile) d.VOILE = 1; if (face) d.BRAS = 1; if (souffle) d.CAPE = 1;
  return matiere(GENS_V, oeil ? OEIL_F : GENS_F, { uC: u(carte), uR: u(normale), uIci: ici || u(V4(1, 1, 1, 1)), uPeau: u(peau), uRude: u(rude), uSeuil: u(seuil), uVraie: u(vraie), uCouleur: u(couleur || V3(1, 1, 1)), ...(cou ? { uCou: u(cou) } : {}), ...(face ? { uFace: face } : {}), ...(souffle ? { uCape: u(carte), uSouffle: souffle } : {}), ...(tete || poil ? { uFront: u(front || V3(0, 0, 0)), uFerme: front?.ferme || u(0) } : {}), ...(voile ? { uVoile: u(voile), uNoir: noir || u(1), uPele: noir?.pele || u(-99) } : {}) }, d, { transparent: !!voile, alphaToCoverage: decoupe && !voile, vertexColors: teintes, side: deux || decoupe ? T.DoubleSide : T.FrontSide });
}
export const profondeur = new T.ShaderMaterial({ vertexShader: PROF_V, fragmentShader: "void main(){ gl_FragColor = vec4(1.); }", side: T.DoubleSide, colorWrite: false });
export const morceaux = { SOMMET, FRAGMENT, matiere, u };
