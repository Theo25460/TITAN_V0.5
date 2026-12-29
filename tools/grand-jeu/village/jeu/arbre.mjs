// L'arbre à souvenirs : ce que le jeu doit savoir pour le brancher. Aucune dépendance : le jeu donne Three.js, ses matières et ses images.
// Repère de l'arbre : son pied ; x positif à gauche de l'écran, z négatif vers le feu et la caméra ; mètres.
import { SITE, TAILLES } from "./arbre-donnees.mjs";
export { SITE, TAILLES };
export const JOURS = [0, 120, 330, 560];                                          // le jour où l'arbre passe à la taille 1, 2, 3, 4
export const taille = (jour) => JOURS.reduce((n, j, i) => (jour >= j ? i + 1 : n), 1);
// Trois états : combien de lueurs dans le feuillage, combien de lumière dans le creux.
export const ETATS = { 1: { lueurs: 5, creux: 0.8 }, 2: { lueurs: 14, creux: 0.92 }, 3: { lueurs: 30, creux: 1.05 } };
export const etat = (souvenirs) => (souvenirs >= 40 ? 3 : souvenirs >= 10 ? 2 : 1);
const monde = ([x, y, z]) => [SITE.x + x, SITE.base + y, SITE.z + z];
// Où l'on s'assoit : le banc fait le tour, ouvert devant le creux. Dos au tronc, on regarde vers dehors. h : la hauteur du siège. Les tailles 1 et 2 n'ont que les places du fond.
const place = (a, tailles) => ({ x: SITE.x + Math.cos(a) * 1.06, z: SITE.z + Math.sin(a) * 1.06, cap: Math.PI / 2 - a, h: 0.46, tailles });
export const BANC = [place(2.2, [2, 3, 4]), place(0.95, [2, 3, 4]), place(3.05, [3, 4]), place(0.1, [3, 4])];
export const LIEUX = {}, pieces = () => [];                                       // aucun objet de travail ici
// Le chemin de la caméra, à donner à Vue.filmer : devant l'arbre, contre l'écorce, puis dans la lumière. Pendant le dernier plan, regler({ plonge }) va de 0 à 1 : la lumière grandit depuis le creux et couvre toute l'image, l'intérieur peut commencer.
export function entree(n) { const { c, h } = TAILLES[n].creux; return [{ de: monde([c[0] - 0.5, c[1] + 1.5, c[2] - 4.2]), vers: monde([c[0], c[1] + 0.35, c[2]]), f: 38 }, { de: monde([c[0] - 0.08, c[1] + 0.16, c[2] - 1.15]), vers: monde(c), f: 40 }, { de: monde([c[0], c[1] + 0.04, c[2] - h * 1.1]), vers: monde([c[0], c[1], c[2] + 0.4]), f: 44, vif: 2 }]; }
// La lampe à ajouter à celles du soir (Soir.poser) : le creux éclaire le seuil, le banc et les racines.
export function lampe(n, e = 3) { const { c, l } = TAILLES[n].creux; return [...monde([c[0], c[1] - 0.05, c[2] - l - 0.45]), 0.55 * ETATS[e].creux]; }

const LUEUR_V = /* glsl */ `attribute vec4 aOu; attribute vec3 aRole; attribute float aFond; uniform float uCombien, uCreux, uPlonge, uReste; varying vec2 vU; varying float vF, vR, vD;
void main(){ vD = aFond; if (aRole.x > 5.5) { vU = position.xy; vR = 6.; vF = uPlonge; vP = cameraPosition; gl_Position = uPlonge > 0. ? vec4(position.xy, -1., 1.) : vec4(2., 2., 2., 1.); return; } vec3 P = (modelMatrix * vec4(aOu.xyz, 1.)).xyz; float r = aOu.w, t = uTemps, i = aRole.y, f;
  if (aRole.x > 4.5) { float w = sin(t * 1.1 + modelMatrix[3].x * .23 + modelMatrix[3].z * .17) * .6; P += vec3(w, 0., w * .6) * max(aOu.y - 1., 0.) * .018 * uVent + vec3(sin(t * 1.7 + aOu.x * 9.), 0., 0.) * .008; f = uReste; vD = i; }
  else if (aRole.x > 2.5) { f = uReste * clamp((uCombien - i) / 12., 0., 1.) * (.9 + .1 * sin(t * .5 + i)); }
  else if (aRole.x < .5) { float w = sin(t * 1.1 + modelMatrix[3].x * .23 + modelMatrix[3].z * .17) * .6; P += vec3(w, 0., w * .6) * max(aOu.y - 1., 0.) * .018 * uVent + vec3(sin(t * .31 + i * 2.4), sin(t * .43 + i * 1.7), sin(t * .27 + i * 3.1)) * .05;
    f = clamp(uCombien - i, 0., 1.); r *= mix(.4, 1., f); f *= uReste; f *= .74 + .26 * sin(t * (.55 + .05 * mod(i, 5.)) + i * 2.1); }
  else { f = uCreux * (.93 + .05 * sin(t * .8) + .02 * sin(t * 2.3)); }
  vec3 v = normalize(cameraPosition - P), d = normalize(cross(vec3(0., 1., 0.), v)), h = cross(v, d); vec2 e = position.xy; vU = e; vF = f; vR = aRole.x; if (aRole.x < .5 || aRole.x > 1.5) P += (d * e.x + h * e.y) * r + v * (aRole.x < .5 ? .16 : aRole.x > 4.5 ? .05 : min(r * .55, distance(cameraPosition, P) * .4)); vP = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); if (aRole.x > 1.5 && aRole.x < 2.5) gl_Position.z = max(gl_Position.z, -.999 * gl_Position.w); }`;
const LUEUR_F = /* glsl */ `uniform float uEclat; varying vec2 vU; varying float vF, vR, vD;
void main(){
  if (vR > 5.5) { float d = length(vU * vec2(1., 1.25)), k = smoothstep(d * .38, d * .38 + .38, vF); gl_FragColor = vec4(mix(vec3(1., .985, .66), vec3(1., .95, .78), vF) * k, k); return; }
  float d = length(vU); if (d > 1. || vF < .002) discard; vec3 c; float a;
  if (vR > 4.5) {                                                                  // un fruit : une boule ronde, éclairée par le soleil du jeu
    vec3 v = normalize(cameraPosition - vP), x = normalize(cross(vec3(0., 1., 0.), v)), n = normalize(x * vU.x + cross(v, x) * vU.y + v * sqrt(max(0., 1. - d * d))); vec3 b = mix(vec3(.50, .085, .035), vec3(.62, .30, .055), clamp(vD * .75 + vU.y * .3, 0., 1.)); b *= 1. - .75 * smoothstep(.20, .05, length(vU - vec2(0., .78)));
    vec3 L = uSolC * max(dot(n, uSol) * .8 + .2, 0.) * ombre(vP, n, .5) + autour(n) * .8 + lueur(vP, n); a = smoothstep(1., .86, d) * step(.35, vF); gl_FragColor = vec4(finir(b * L) * a, a); return; }
  if (vR < .5) { float n = smoothstep(.15, .03, d), h = pow(1. - d, 2.6); c = vec3(1., .93, .66) * n + vec3(1., .66, .20) * h * .75 * uEclat; a = n; }
  else if (vR < 1.5) { float q = textureLod(uBruit, vP.xy * .11 + vec2(uTemps * .006, -uTemps * .011), 0.).r, k = smoothstep(.10, .85, vD); c = mix(vec3(.92, .46, .09), vec3(1.12, .92, .56), k * (.72 + .56 * q)); a = smoothstep(.0, .42, vD) * .94; c *= a; }      // la lumière du dedans : miel au bord, claire au fond, et qui bouge à peine
  else if (vR < 2.5) { float h = pow(1. - d, 2.); c = vec3(1., .56, .22) * h * (.18 + .22 * uEclat * uEclat); a = 0.; }
  else { float h = pow(1. - d, 1.6); c = vec3(1., .70, .24) * h * .13 * uEclat * uEclat; a = 0.; }                                          // la clarté de tout un nuage de feuilles, quand les souvenirs sont nombreux
  gl_FragColor = vec4(c * vF, a * vF); }`;

// Les cartes du feuillage, au format des arbres du jeu (matière feuilles) : quatre points par carte. loin : la forme légère.
export function cartes(T, octets, loin) {
  const [A, B] = new Int16Array(octets, 0, 2), n = A + B, D = new Int16Array(octets, 4), v = (k, i) => D[k * n + i], N = loin ? B : A, o = loin ? A : 0, P = [], NO = [], UV = [], C = [], F = [], I = [];
  for (let i = o; i < o + N; i++) {
    const c = [0, 1, 2].map((k) => v(k, i) / 2048), X = [3, 4, 5].map((k) => v(k, i) / 8192), Y = [6, 7, 8].map((k) => v(k, i) / 8192), q = [9, 10, 11].map((k) => v(k, i) / 16384), u = v(12, i) * 0.5, b = P.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let k = 0; k < 3; k++) P.push(c[k] + X[k] * s + Y[k] * t); NO.push(...q); UV.push(u + (s + 1) / 4, (t + 1) / 2); C.push(v(13, i) / 16384); F.push(1, v(14, i) / 16384, v(15, i) / 16384, v(16, i) / 16384); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(NO, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(UV, 2)); g.setAttribute("aCreux", new T.Float32BufferAttribute(C, 1)); g.setAttribute("aForme", new T.Float32BufferAttribute(F, 4));
  g.setAttribute("aLieu", new T.InstancedBufferAttribute(new Float32Array([SITE.x, SITE.base, SITE.z, 0]), 4)); g.instanceCount = 1; g.setIndex(I); return g;
}
// Tout ce qui n'est pas du bois. T : Three.js ; L : jeu/lumiere.mjs ; im : les images du jeu ; octets : arbre-N-feuilles.bin, déjà décompressé.
// Rend { feuilles, lueurs, regler } ; feuilles.userData.ombre est l'ombre à donner aux « porteurs ». Le bois est arbre-N.glb, comme un bâtiment.
export function habiller(T, L, im, n, octets) {
  const pres = cartes(T, octets, false), loin = cartes(T, octets, true), feuilles = new T.Mesh(pres, L.feuilles(im.feuillage, 0)); feuilles.frustumCulled = false; feuilles.userData.ombre = L.profondeur.arbre(im.feuillage);
  const { creux, lueurs, dedans, fruits } = TAILLES[n], P = [], O = [], R = [], I = [], Z = [], carte = (c, r, role, i, h = 1) => { const b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); O.push(...c, r); R.push(role, i, h); Z.push(0); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }, [cx, cy, cz] = creux.c;
  for (const [x, y, z, r, k] of fruits) carte([x, y, z], r, 5, k); const b0 = P.length / 3; for (let k = 0; k < dedans.p.length; k += 4) { P.push(0, 0, 0); O.push(dedans.p[k], dedans.p[k + 1], dedans.p[k + 2], 0); R.push(1, 0, 1); Z.push(dedans.p[k + 3]); } for (let k = 0; k < dedans.f.length; k++) I.push(dedans.f[k] + b0); lueurs.forEach((p, i) => carte(p, [0.42, 0.32, 0.37, 0.28][i % 4], 0, i)); carte([cx, cy, cz - creux.l * 0.7], creux.h * 2.1, 2, 0); carte([0, 0, 0], 1, 6, 0); lueurs.slice(0, 7).forEach((p, i) => carte(p, 1.5, 3, 3 + i * 3));
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("aOu", new T.Float32BufferAttribute(O, 4)); g.setAttribute("aRole", new T.Float32BufferAttribute(R, 3)); g.setAttribute("aFond", new T.Float32BufferAttribute(Z, 1)); g.setIndex(I);
  const u = { uCombien: L.u(5), uCreux: L.u(0.6), uEclat: L.u(1), uPlonge: L.u(0), uReste: L.u(1) }, halo = new T.Mesh(g, L.matiere(LUEUR_V, LUEUR_F, u, {}, { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
  halo.position.set(SITE.x, SITE.base, SITE.z); halo.frustumCulled = false; halo.renderOrder = 8;
  const lieu = pres.attributes.aLieu; loin.setAttribute("aLieu", lieu);
  // lueurs : 0 à 30, une valeur qui bouge doucement fait naître la suivante ; creux : 0 à 1 ; soir : 0 le jour, 1 la nuit ; efface : 0 à 1, le feuillage s'en va en trame quand quelqu'un est derrière ; loin : la forme légère ; plonge : voir entree
  const regler = ({ lueurs: q, creux: c, soir, efface, loin: l, plonge } = {}) => { if (q != null) u.uCombien.value = q; if (c != null) u.uCreux.value = c; if (soir != null) u.uEclat.value = 0.75 + 0.75 * soir; if (efface != null) { lieu.array[3] = 8 * Math.floor(Math.min(1, Math.max(0, efface)) * 16); lieu.needsUpdate = true; feuilles.visible = efface < 1; u.uReste.value = 1 - Math.min(1, efface); } if (plonge != null) u.uPlonge.value = plonge; if (l != null) feuilles.geometry = l ? loin : pres; };
  regler({ lueurs: ETATS[1].lueurs, creux: ETATS[1].creux, soir: 0 }); return { feuilles, lueurs: halo, regler };
}
