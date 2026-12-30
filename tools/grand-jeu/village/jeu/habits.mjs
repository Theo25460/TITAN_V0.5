// Les habits et la peau, deuxième façon : la même lumière que le reste du village (lumiere.mjs), mais chaque matière lui répond à sa manière.
// Le relief des plis est une vraie image ; la peau laisse passer un peu de jour au bord de l'ombre, le cuir luit, la laine a un duvet, les cheveux brillent en long, l'œil garde un point clair.
// Un liseré de ciel détache chacun du sol, un peu plus fort quand on le regarde de loin et de haut.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs";
export const SORTES = ["peau", "oeil", "poil", "cuir", "laine", "lin"];
// la matière voyage dans un nombre par point : 0 peau, 1 œil, 2 poil, 3 cuir, 4 laine, 5 lin (divisé par 8)
export const HABITS = /* glsl */ `
vec3 habit(vec3 alb, vec3 ng, vec3 n, float sorte){
  float k = floor(sorte * 8. + .5); vec3 V = normalize(cameraPosition - vP), H = normalize(uSol + V); float peau = step(k, .5), oeil = step(abs(k - 1.), .5), poil = step(abs(k - 2.), .5), cuir = step(abs(k - 3.), .5), laine = step(abs(k - 4.), .5);
  float nl = dot(n, uSol), nv = max(dot(n, V), 0.), nh = max(dot(n, H), 0.), s = ombre(vP, ng, .05), lu = dot(alb, vec3(.3, .55, .15)), loin = smoothstep(9., 34., distance(cameraPosition, vP));
  alb = max(mix(vec3(lu), alb, mix(1.14, .98, peau) + .10 * loin), 0.) * mix(1.34, .90, smoothstep(.06, .46, lu)); s *= nuage(vP.xz);
  // vu de haut et de loin, c'est la tête et les épaules qui disent qui est là : elles prennent plus de jour, les étoffes sombres surtout
  float haut = loin * smoothstep(.42, .72, V.y); alb *= 1. + haut * (.16 + .30 * peau + .55 * (1. - smoothstep(.03, .30, lu)) * (1. - oeil)) * (.55 + .45 * smoothstep(-.1, .7, n.y));
  float d = max(nl, 0.), w = clamp((nl + .32) / 1.32, 0., 1.); vec3 jour = vec3(d); jour = mix(jour, vec3(w * w * .55 + d * .45) + vec3(.20, .055, .02) * smoothstep(-.35, .05, nl) * smoothstep(.55, .05, nl), peau); jour = mix(jour, vec3(w * .35 + d * .65), max(laine, poil * .6));
  vec3 ciel = autour(n), c = alb * (uSolC * .92 * jour * s + ciel * (.70 + .22 * nv) + lueur(vP, n));
  // ce qui luit
  c += uSolC * s * (peau * .055 * pow(nh, 22.) + cuir * .17 * pow(nh, 26.) + poil * (.05 + alb * 1.1) * .5 * pow(nh, 14.) + oeil * .9 * pow(nh, 160.)) + ciel * (cuir * .10 + peau * .035 + poil * .05) * pow(1. - nv, 4.) + ciel * oeil * .05;
  // le duvet de la laine, et le liseré
  float b = 1. - nv; c += alb * (uSolC * s * .5 + ciel) * laine * pow(b, 2.4) * .55; c += (ciel * .55 + uSolC * s * .18) * (.25 + alb) * pow(b, 3.2) * mix(.20, .62, loin) * smoothstep(-.35, .35, n.y + .25);
  return c;
}`;
// un tablier (cuir ou lin, sous la ceinture) passe devant la jupe et le pantalon : il est dessiné à sa place, mais compté onze centimètres plus près de l'œil. Quand on se baisse, les plis ne le percent plus
const DEVANT = (sorte, haut) => /* glsl */ `{ float k = floor(${sorte} * 8. + .5), d = .11 * step(.5, float(k == 3. || k == 5.)) * smoothstep(.16, .04, ${haut}); vec4 q = projectionMatrix * viewMatrix * vec4(vP + normalize(cameraPosition - vP) * d, 1.); gl_Position.z = q.z / q.w * gl_Position.w; }`;
const RELIEF = /* glsl */ `vec3 plis(sampler2D uR, vec2 uvr, vec3 ng, float fort){ vec2 r = texture2D(uR, uvr).ra * 2. - 1.; vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(uvr), uy = dFdy(uvr); vec3 a = cross(py, ng), b = cross(ng, px), tg = a * ux.x + b * uy.x, bt = a * ux.y + b * uy.y; float q = inversesqrt(max(dot(tg, tg), dot(bt, bt)) + 1e-12); return normalize(ng + (tg * r.x - bt * r.y) * q * fort); }`;
// l'air du visage, sans un triangle de plus : les coins de la bouche montent, les joues suivent, les sourcils s'ouvrent vers le milieu. Mesuré en demi-écarts des yeux : le même réglage va à tout le monde. uVisage : hauteur et avancée des yeux, demi-écart, hauteur des lèvres ; uMine : de 0 (fermé) à 1 (sourire)
const AIR = /* glsl */ `vRegard = 0.; if (uVisage.z > 0.) { vec3 q = vec3(position.x, position.y - uVisage.x, position.z - uVisage.y) / uVisage.z; if (q.z > -1.6 && abs(q.y) < 4.) { float x = abs(q.x), f = smoothstep(-1.6, -.5, q.z);
  { vec2 e = vec2(x - 1., q.y - .1) / vec2(.95, .75); vRegard = exp(-dot(e, e)) * f; } if (abs(_mat.x * 8. - 1.) > .5) {
  vec2 b = vec2(x - 1., q.y - uVisage.w) / vec2(.55, .60), s = vec2(x - .45, q.y - 1.) / vec2(.55, .50); float m = exp(-dot(b, b)) * f * uMine, o = exp(-dot(s, s)) * f * (.6 + .4 * uMine);
  transformed += vec3(sign(q.x) * .10 * m, .30 * m + .26 * o, -.06 * m) * uVisage.z; } } }`;
export function visage(g) { const P = g.attributes.position, M = g.attributes._mat, L = [], B = []; if (!M) return null; for (let i = 0; i < P.count; i++) if (Math.abs(M.getX(i) * 8 - 1) < 0.5 && P.getX(i) > 0) L.push([P.getX(i), P.getY(i), P.getZ(i)]); if (!L.length) return null;
  const [x, y, z] = [0, 1, 2].map((k) => { const V = L.map((q) => q[k]); return (Math.min(...V) + Math.max(...V)) / 2; }); for (let i = 0; i < P.count; i++) { const a = Math.abs(P.getX(i)) / x, b = (P.getY(i) - y) / x; if (M.getX(i) < 0.06 && a > 0.55 && a < 0.95 && b < -1.7 && b > -2.7 && P.getZ(i) > z - x) B.push(b); } B.sort((a, b) => a - b); return [y, z, x, B.length ? B[B.length >> 1] : -2.2]; }
export function villageois(carte, relief) {
  return L.matiere(L.GENS_V.replace("varying vec2 vU;", "varying vec2 vU; attribute vec4 _mat; varying float vK; varying vec3 vTe;").replace("vU = uv;", "vU = uv; vK = _mat.x; vTe = _mat.yzw;").replace("varying vec2 vU;", "uniform vec4 uVisage; uniform float uMine; varying float vRegard; varying vec2 vU;").replace("  #include <skinbase_vertex>", AIR + "\n  #include <skinbase_vertex>").replace("* P; }", "* P; " + DEVANT("_mat.x", "position.y") + " }"), HABITS + RELIEF + /* glsl */ `uniform sampler2D uC, uR; uniform float uCligne; uniform vec3 uPaupiere; varying vec2 vU; varying vec3 vN, vTe; varying float vK, vRegard;
void main(){ vec3 ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), n = plis(uR, vU, ng, 1.); float k = vK;
  // une étoffe, un cuir, des cheveux : la teinte vient des points, l'image ne donne que la clarté (sa compression fait des carrés de couleur). La peau et l'œil gardent leur image
  vec3 fin = texture2D(uC, vU).rgb, flou = texture2D(uC, vU, 1.7).rgb, te = vTe * vTe, g = vec3(.3, .55, .15), c = k > .19 ? te * dot(fin, g) / max(dot(te, g), .02) : flou * dot(fin, g) / max(dot(flou, g), .003); if (abs(k * 8. - 1.) < .5) { c = fin; if (uCligne > .5) { c = uPaupiere * .82; k = 0.; } }
  // le creux des yeux reçoit la lumière du sol : vu d'en haut, ce n'est plus une tache noire
  if (k < .19) c *= 1. + .75 * vRegard;
  gl_FragColor = vec4(finir(habit(c, ng, n, k)), 1.); }`, { uC: L.u(carte), uR: L.u(relief), uCligne: L.u(0), uMine: L.u(0.5), uVisage: L.u(new T.Vector4(0, 0, 0, 0)), uPaupiere: L.u(new T.Vector3(.4, .22, .15)), uGonfle: L.u(0), uCapuche: L.u(new T.Vector3(8, 9, 0)), uCape: L.u(new T.Vector4(0, 0, 0, 0)) }, {}, { side: T.DoubleSide });
}
// toute la foule vue de loin, en un dessin (foule.mjs) : les mêmes matières et la même lumière que de près. Sans cela, quelqu'un devient gris quand on recule.
// aTeinte.w > .5 : la forme la plus simple n'a pas d'image, sa couleur est dans ses points
export function foule(carte, os) {
  return L.matiere(L.FOULE + "attribute vec4 aMatiere; varying vec4 vT, vM; varying vec3 vN; void main(){ mat4 m = peau(); vec4 P = m * vec4(position, 1.); vP = P.xyz; vN = mat3(m) * normal; vT = aTeinte; vM = aMatiere; gl_Position = projectionMatrix * viewMatrix * P; " + DEVANT("aMatiere.x", "position.y") + " }", HABITS + /* glsl */ `uniform sampler2D uC; varying vec4 vT, vM; varying vec3 vN;
void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), te = vM.yzw * vM.yzw, g = vec3(.3, .55, .15), fin = pow(texture2D(uC, vT.xy).rgb, vec3(2.2)), c = vM.x > .19 ? te * dot(fin, g) / max(dot(te, g), .02) : fin;
  if (vT.w > .5) c = pow(vT.rgb, vec3(2.2)); gl_FragColor = vec4(finir(habit(c, n, n, vM.x)), 1.); }`, { uC: L.u(carte), uSquelettes: L.u(os) }, {}, { side: T.DoubleSide });
}
