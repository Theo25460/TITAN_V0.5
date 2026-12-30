// La lumière du village : un vrai soleil du matin et son ombre, un ciel, un rebond du sol. Rien n'est cuit d'avance pour le soleil : quand on bâtit, l'ombre suit.
import * as T from "../../chapitre-1/lib/three.mjs";
const V3 = (...a) => new T.Vector3(...a), V4 = (...a) => new T.Vector4(...a); export const u = (value) => ({ value });
export const U = {
  uTemps: u(0), uVent: u(1), uSol: u(V3(-0.70, 0.60, -0.40).normalize()), uSolC: u(V3(3.35, 2.72, 1.92)), uCielH: u(V3(0.56, 0.74, 1.06)), uCielB: u(V3(0.47, 0.39, 0.21)), uExpo: u(1),
  uAir: u(V3(0.60, 0.74, 0.92)), uAirF: u(V4(0.0022, 70, 0, 0)), uOS: u(null), uOSM: u(new T.Matrix4()), uOG: u(null), uOGM: u(new T.Matrix4()), uOGF: u(0), uBruit: u(null), uCarte: u(null), uCarteR: u(V4(-40, -44, 80, 88)), uJour: u(V3(1, 1, 1)), uBrume: u(V4(1.6, 0, 2.4, 0)), uBrumeC: u(V3(0.2, 0.26, 0.34)), uLampes: u(Array.from({ length: 12 }, () => V4(0, -60, 0, 0))), uPhare: u([V4(0, 9, 0, 0), V4(0, 9, 0, 0)]), uPhareD: u([V4(0, -1, 0, 0.99), V4(0, -1, 0, 0.99)]), uLeger: u(0), uChoc: u(V4(0, -60, 0, 1)), uChocD: u(V3(0, 0, 0)), uFeu: u(V3(0, 0.9, 0)), uFeuC: u(V3(1.0, 0.42, 0.10)), uEau: u(-1.45), uTable: u(null), uContact: u(null), uSolH: u(null), uSolR: u(V4(-44, -44, 1 / 89, 0.5 / 89)), uEcran: u(new T.Vector2(1 / 390, 1 / 844)),
};
export const COMMUN = /* glsl */ `
uniform float uTemps, uVent, uExpo, uOGF, uEau; uniform vec3 uSol, uSolC, uCielH, uCielB, uAir, uFeu, uFeuC; uniform vec4 uAirF, uCarteR, uSolR; uniform sampler2D uBruit, uCarte, uContact, uSolH; uniform vec2 uEcran;
uniform vec3 uJour, uBrumeC; uniform vec4 uBrume, uPhare[2], uPhareD[2], uLampes[12]; uniform float uLeger;
varying vec3 vP;`;
const FRAG = COMMUN + /* glsl */ `
uniform highp sampler2DShadow uOS, uOG; uniform mat4 uOSM, uOGM; uniform mediump sampler3D uTable;
float nuage(vec2 p){ float n = textureLod(uBruit, p * .0042 + vec2(uTemps * .0011, uTemps * .0006), 2.).r; return mix(.62, 1., smoothstep(.40, .56, n)); }      // l'ombre des nuages glisse sur la vallée
float ombre(vec3 P, vec3 n, float rec){
  vec3 q = (uOSM * vec4(P + n * .05 + uSol * rec, 1.)).xyz; float s = 1.;
  if (abs(q.x - .5) < .498 && abs(q.y - .5) < .498 && q.z < 1.) { float r = 1.25 / TAILLE_S; if (uLeger > .5) s = .5 * texture(uOS, q + vec3(-r, -r * .4, 0.)) + .5 * texture(uOS, q + vec3(r, r * .4, 0.)); else { s = 0.; s += texture(uOS, q + vec3(-r, -r * .4, 0.)); s += texture(uOS, q + vec3(r * .4, -r, 0.)); s += texture(uOS, q + vec3(r, r * .4, 0.)); s += texture(uOS, q + vec3(-r * .4, r, 0.)); s *= .25; } s = mix(s, 1., smoothstep(.455, .497, max(abs(q.x - .5), abs(q.y - .5)))); }      // au bord de la carte, l'ombre fond : pas de ligne droite dans l'herbe
  if (uOGF > .5) { vec3 g = (uOGM * vec4(P + n * .03 + uSol * .02, 1.)).xyz; if (abs(g.x - .5) < .495 && abs(g.y - .5) < .495 && g.z < 1.) { float r = 1. / TAILLE_G; s = min(s, .5 * texture(uOG, g + vec3(-r, r * .3, 0.)) + .5 * texture(uOG, g + vec3(r, -r * .3, 0.))); } }
  return s;
}
// Une ombre jetée de loin a un bord doux ; celle d'un objet posé tout près reste nette. On regarde aussi l'ombre depuis 2,20 m plus haut vers le soleil : ce qui la fait encore est loin
float douce(vec3 P, vec3 n, float rec){
  float s = ombre(P, n, rec); if (uLeger > .5) return s; vec3 q = (uOSM * vec4(P + uSol * 2.2, 1.)).xyz; float b = max(abs(q.x - .5), abs(q.y - .5)); if (b > .45 || q.z > 1.) return s;
  const float R = 3.8 / TAILLE_S, r = 1.25 / TAILLE_S, d = .7 * R;                                // huit points en rond ; les quatre premiers suffisent presque partout
  float c = texture(uOS, q + vec3(R, 0., 0.)) + texture(uOS, q - vec3(R, 0., 0.)) + texture(uOS, q + vec3(0., R, 0.)) + texture(uOS, q - vec3(0., R, 0.)); if (c > 3.99 || c + s < .01) return s;
  float net = .5 * texture(uOS, q + vec3(-r, -r * .4, 0.)) + .5 * texture(uOS, q + vec3(r, r * .4, 0.)); c += texture(uOS, q + vec3(d, d, 0.)) + texture(uOS, q - vec3(d, d, 0.)) + texture(uOS, q + vec3(d, -d, 0.)) + texture(uOS, q - vec3(d, -d, 0.));
  return mix(min(c * .125, 1. - max(net - s, 0.)), s, smoothstep(.40, .45, b));
}
// le soir d'une vague : des lampes chaudes, le faisceau de la tour, et le brouillard (uBrume : hauteur, épaisseur, front, force). Le jour, rien de tout cela n'est calculé.
const vec3 LAMPE = vec3(1., .50, .16), uPhareCouleur = vec3(1., .90, .66);
float phare(vec3 P){ float s = 0.; for (int i = 0; i < 2; i++) { vec3 d = P - uPhare[i].xyz; float l = length(d), c = dot(d, uPhareD[i].xyz) / l; s += smoothstep(uPhareD[i].w, mix(uPhareD[i].w, 1., .45), c) * uPhare[i].w / (1. + l * l * .0016); } return s / (1. + .55 * s); }      // la lumière s'adoucit au lieu de virer au blanc pur
vec3 lampes(vec3 P){ float s = 0.; for (int i = 0; i < 12; i++) { vec3 f = uLampes[i].xyz - P; s += uLampes[i].w / (1.4 + dot(f, f)); } return LAMPE * s; }
float front(vec2 p, float n){ return length((p - vec2(0., 1.)) / vec2(21., 25.)) + (n - .5) * .75 - uBrume.z; }
// uLeger : pour un téléphone qui peine. Moins de lectures d'images : le brouillard, le bord des ombres, le sol et l'eau sont plus simples, dans les mêmes couleurs
float rides(vec2 p){ float a = textureLod(uBruit, p * .017 + uTemps * vec2(.0040, .0022), 0.).r; return uLeger > .5 ? mix(.5, a, .9) : a * .62 + textureLod(uBruit, p * .047 - uTemps * vec2(.0050, .0085), 0.).r * .38; }
float gPale = 1.;                                                                      // ce que le faisceau touche garde ses couleurs dans le brouillard
vec3 brume(vec3 c){
  vec3 d = vP - cameraPosition; float D = length(d); if (D < .1) return c; d /= D; float cote = max(abs(vP.x) - 17., 0.) * .28, h = uBrume.x + cote - vP.y; float t = clamp(h / max(-d.y, .10), 0., min(D, 46.)); vec3 E = vP - d * t * .55; float n = rides(E.xz), f = front(E.xz, n);
  float pale = smoothstep(-.42, .12, front(vP.xz, n)); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.86, .97, 1.14), pale * uBrume.w * .85 * gPale);
  float de = smoothstep(-.10, .42, f) * smoothstep(.12, .62, n + smoothstep(.1, .9, f) * .5), a = 1. - exp(-t * de * uBrume.y);
  float fr = dot(uFeu - E, uFeu - E); vec3 b = uBrumeC * (.34 + 1.35 * n) * mix(1., .72, smoothstep(.5, 2.2, f)) + (uLeger > .5 ? vec3(0.) : lampes(E) * .10) + uFeuC * .22 / (3. + fr * .2); return mix(c, b, a * uBrume.w);
}
vec3 finir(vec3 c){
  if (uBrume.w > .001) c = brume(c);
  float d = distance(cameraPosition, vP), k = 1. - exp(-max(d - uAirF.y, 0.) * uAirF.x); c = mix(c, uAir, k * .85);
  vec2 e = gl_FragCoord.xy * uEcran - .5; c *= uExpo * (1. - .34 * dot(e, e) * smoothstep(.25, .7, length(e)));                          // les coins, à peine plus sombres : le regard reste au milieu
  c = max(c, 0.); c = texture(uTable, sqrt(c / (c + 1.)) * (31. / 32.) + .5 / 32.).rgb; return c + (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 220.;      // la table de couleurs : palette.mjs
}
vec3 autour(vec3 n){ return mix(uCielB, uCielH, .5 + .5 * n.y); }
// près d'une lampe, la nuit ne prend pas les couleurs
vec3 lueur(vec3 P, vec3 n){ vec3 f = uFeu - P, l = vec3(0.); float d2 = dot(f, f); if (uBrume.w > .001) { l = lampes(P + n * .35); gPale = min(gPale, 1. / (1. + 5. * l.r)); } return uFeuC * (.9 + .1 * sin(uTemps * 9.)) * max(dot(n, f * inversesqrt(d2)) * .7 + .3, 0.) * 1.5 / (.5 + d2) + (uBrume.w > .001 ? l * 1.2 + uPhareCouleur * phare(P) * (max(dot(n, normalize(uPhare[0].xyz - P)), 0.) * .8 + .2) : vec3(0.)); }
// la couleur des prés : un vert profond dans les creux, un vert de sauge, et la paille par endroits ; l'herbe haute et le sol disent la même
vec3 pre(vec2 p){ float a = textureLod(uBruit, p * .017, 1.).r, b = textureLod(uBruit, p.yx * .061 + .3, 1.).r, t = a * .62 + b * .38; return mix(mix(vec3(.064, .096, .027), vec3(.140, .144, .036), smoothstep(.26, .52, t)), vec3(.262, .196, .076), smoothstep(.48, .76, t) * .74) * (.86 + .30 * b) * mix(vec3(1.30, 1.24, 1.32), vec3(1.18), uJour.g); }
float auSol(vec2 p){ return texture2D(uSolH, (p - uSolR.xy) * uSolR.z + uSolR.w).r; }
// x : ce qui touche le sol ici ; y : ce qui le couvre de près (creux.mjs)
vec2 creux(vec2 p){ vec2 q = (p - uCarteR.xy) / uCarteR.zw; return max(abs(q.x - .5), abs(q.y - .5)) < .498 ? textureLod(uContact, q, 0.).rg : vec2(0.); }
// la couverture d'une feuille ou d'un brin : un bord net et lisse, qui ne maigrit pas de loin
float bord(float a, vec2 uv, float n){ float l = max(0., .5 * log2(max(dot(dFdx(uv), dFdx(uv)), dot(dFdy(uv), dFdy(uv))) * n * n)); a *= 1. + l * .13; return clamp((a - .5) / max(fwidth(a), .02) + .5, 0., 1.); }
`;
const tailles = { TRAME: "if (vFo > 0. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) < vFo) discard;", TAILLE_S: "2048.", TAILLE_G: "1024." };
export function matiere(vs, fs, uniforms = {}, defines = {}, o = {}) { return new T.ShaderMaterial({ vertexShader: COMMUN + vs, fragmentShader: "precision highp float; precision highp sampler2DShadow;\n" + FRAG + fs, uniforms: { ...U, ...uniforms }, defines: { ...tailles, ...defines }, ...o }); }

// de 0 à 1 : les pièces se posent d'en haut, une à une ; de 2 à 3 : on déblaie, elles s'enfoncent en commençant par le haut
const POSER = /* glsl */ `float poser(vec3 P, vec4 m, float p){ float y = P.y, o = m.y; if (m.z > 0. && p < 1.5) { float h = max(0., (p * 1.12 - .05) / .4) * m.z * 16., r = h / .26; h = (floor(r) + smoothstep(.15, .85, fract(r))) * .26; h += (fract(sin(dot(floor(P.xz * 1.8), vec2(12.9, 78.2))) * 437.5) - .5) * .5 * smoothstep(0., .3, h) * step(p, .5); return p <= .04 ? -60. : min(y, m.w * 4. + h); } float q = p > 1.5 ? 3. - p : p, k = clamp((q * 1.12 - o) * 9., 0., 1.), r = (1. - k) * (1. - k); return k <= 0. ? -60. : p > 1.5 ? y - r * 1.1 : y + r * 1.6; }`;
// ---------------------------------------------------------------- tout ce qui est bâti : une seule matière, six images, un seul appel
// Des pièces qui bougent (une bûche, une planche, un pain) : même matière, un seul appel de dessin pour tout un endroit. La place de chaque pièce est lue dans une petite image, trois points par pièce.
const PIECE = /* glsl */ `attribute float _o; uniform highp sampler2D uPieces; mat4 piece(){ int i = int(_o + .5); return transpose(mat4(texelFetch(uPieces, ivec2(0, i), 0), texelFetch(uPieces, ivec2(1, i), 0), texelFetch(uPieces, ivec2(2, i), 0), vec4(0., 0., 0., 1.))); }`;
const DECOR_V = POSER + /* glsl */ `
#ifdef CHOSES
${PIECE}
#endif
attribute vec4 _t, _m; varying vec2 vU; varying vec3 vN; varying vec4 vT; flat varying int vM; uniform float uPose; uniform vec4 uChoc; uniform vec3 uChocD;      // un coup vient de porter : où, jusqu'où il se sent, et de combien le mur bouge là (fracas.mjs)
void main(){
#ifdef CHOSES
  mat4 mo = piece(); vec4 P = mo * vec4(position, 1.); vP = P.xyz; vN = mat3(mo) * normal; vU = uv;
#else
  vec4 P = modelMatrix * vec4(position, 1.); P.y = poser(P.xyz, _m, uPose); vP = P.xyz; vN = mat3(modelMatrix) * normal; vU = uv * 24.;
#endif
  { vec3 d = P.xyz - uChoc.xyz; P.xyz += uChocD * exp(-dot(d, d) / (uChoc.w * uChoc.w)); vP = P.xyz; }
  vT = vec4(_t.rgb * 2., _t.a); vM = int(_m.x * 16. + .5); gl_Position = projectionMatrix * viewMatrix * P; }`;
const DECOR_F = /* glsl */ `uniform sampler2D uMur, uBois, uRoche, uEcorce, uChaume, uToile, uMurR, uBoisR; uniform float uPose, uFondu; uniform vec2 uVoile; varying vec2 vU; varying vec3 vN; varying vec4 vT; flat varying int vM;   // uVoile : à partir de quelle hauteur il s'efface, et de combien
#ifdef TROU
uniform vec4 uTrou; uniform vec2 uRefait;                                                      // le trou d'un toit : son milieu, sa taille ; ce qui est déjà refait (0 à 1) ; refait avec les moyens du bord (1)
#endif
void main(){
  if (uVoile.y > 0. && vP.y > uVoile.x && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) < uVoile.y) discard;
  if (uFondu != 0.) { float g = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); if (uFondu > 0. ? g < uFondu : g >= -uFondu) discard; }      // la forme entière cède la place à la forme simple, point par point (lieu.mjs, trier)
#ifdef TROU
  float dansTrou = 0.; { vec3 q = (vP - uTrou.xyz) * vec3(1., .85, 1.); if (dot(q, q) < uTrou.w * uTrou.w * 1.96) { float b = textureLod(uBruit, vP.xz * .23 + vP.y * .11, 0.).r * .7 + textureLod(uBruit, vP.xz * .71, 0.).r * .3; dansTrou = 1. - step(uTrou.w * (.62 + .76 * b), length(q)); vec2 c = floor(vP.xz * vec2(2.1, 2.6) + vP.y * .3); if (vM != 0 && vM != 2 && dansTrou > .5 && fract(sin(dot(c, vec2(12.9, 78.2))) * 437.5) * .96 + .02 > uRefait.x) discard; } }
#endif
  vec2 k = vU * (vM == 0 ? .42 : vM == 1 ? .62 : vM == 2 ? .60 : vM == 3 ? .8 : vM == 4 ? .40 : 1.1); vec2 dx = dFdx(k), dy = dFdy(k); vec4 t; vec2 r = vec2(0.);
  if (vM == 0) { t = textureGrad(uMur, k, dx, dy); t.rgb *= vec3(2.45, 2.30, 2.02);
#ifdef RELIEF
    r = textureGrad(uMurR, k, dx, dy).ra * 2. - 1.;
#endif
  } else if (vM == 1) { t = textureGrad(uBois, k, dx, dy); t.rgb *= vec3(2.5, 2.25, 1.95);
#ifdef RELIEF
    r = textureGrad(uBoisR, k, dx, dy).ra * 2. - 1.;
#endif
  // l'écorce (3) : deux tailles mêlées et de longues crevasses, sinon ses taches se répètent
  } else if (vM == 2) { t = textureGrad(uRoche, k, dx, dy); t.rgb *= vec3(2.1, 2.0, 1.85); } else if (vM == 3) { vec2 e = vec2(k.x * .43 + k.y * .06 + .37, k.y * .31); t = textureGrad(uEcorce, k, dx, dy); vec3 t2 = uLeger > .5 ? t.rgb : textureGrad(uEcorce, e, dx * .43, dy * .31).rgb; float f = textureLod(uBruit, vec2(k.x * .95 + k.y * .05, k.y * .10), 0.).r - .5, c = smoothstep(.13, .0, abs(f)), m = textureLod(uBruit, k * vec2(.11, .07) + .6, 0.).g; t.rgb = mix(mix(t.rgb, t2, .52), sqrt(t.rgb * t2), .5) * (1.08 - .46 * c) * (.80 + .42 * m) * vec3(2.3, 2.0, 1.7); } else if (vM == 4) { float f = textureLod(uBruit, k * vec2(.42, .045), 0.).g, g = textureLod(uBruit, k * vec2(.06, .05) + .3, 0.).r; t = textureGrad(uChaume, k + vec2((g - .5) * .30, 0.), dx, dy); { float w = fract((k.y - .0012) * 5.), b = smoothstep(.16, .03, min(w, 1. - w) - 2.5 * (abs(dx.y) + abs(dy.y))); t.rgb *= .186 / mix(.143, .240, w); if (b > 0.) t.rgb = mix(t.rgb, textureGrad(uChaume, k + vec2((g - .5) * .30 + .37, .1), dx, dy).rgb * .186 / mix(.143, .240, fract(w + .5)), b); }      /* l'image a cinq rangs, chacun plus sombre au bout : on rend la même clarté d'un rang à l'autre, et la marche elle-même est couverte par la paille d'à côté */ t.rgb = mix(t.rgb, vec3(dot(t.rgb, vec3(.36, .46, .18))) * vec3(1.18, 1.0, .72), .35) * (.66 + .68 * f) * mix(vec3(1.), vec3(.84, .90, .98), smoothstep(.45, .75, g)); }
  else if (vM == 7) {                                                                        // une feuille de vigne : cinq lobes, un bord denté, des nervures (feuilles.mjs dit où est chaque coin)
    vec2 q = vU - 2. + vec2(.30, 0.); float r = length(q), a = atan(q.y, q.x), l = abs(cos(2.5 * a)), px = length(fwidth(vU)); if (r > (.52 + .52 * pow(l, .7)) * mix(1.34, .72, abs(a) * .3183) * (1. + .07 * sin(a * 31.)) + px * .4) discard;
    float nerf = smoothstep(.055 + px, 0., abs(sin(2.5 * a)) * r * .4) * smoothstep(.35, .12, px); t = vec4(vec3(1.02 - .22 * r + .55 * nerf) * mix(vec3(1.), vec3(1.55, 1.05, .55), smoothstep(.55, 1.2, r) * .55), 1.);
  } else if (vM == 8) { vec2 q = vU - 2.; float r = length(q), a = atan(q.y, q.x); if (r > .52 + .50 * abs(cos(2.5 * a)) + length(fwidth(vU)) * .4) discard; t = vec4(mix(vec3(1.25, .82, .18), vec3(.72 + .42 * r), smoothstep(.20, .30, r)), 1.); }      // une fleur : cinq pétales et un cœur jaune
  else if (vM == 9) { float f = textureLod(uBruit, vec2(vP.x + vP.z * .7, vP.y * 1.2 + vP.z * .3) * .17, 0.).b; t = vec4(vec3(.55 + 1.05 * smoothstep(.30, .72, f)), 1.); }                                                                 // le feuillage sous les fleurs
  else if (vM == 10) { t = textureGrad(uRoche, k * .55, dx * .55, dy * .55); t.rgb = mix(vec3(.62), t.rgb * vec3(2.1, 2.0, 1.85), .55); }                                                                 // la terre du four, entre ses pierres plates
  else if (vM == 6) t = vec4(1.); else { t = textureGrad(uToile, k, dx, dy); t.rgb = mix(textureLod(uToile, k, 9.).rgb, t.rgb, .42); vec2 w = vU * 260., f = fwidth(w); t.rgb = pow(t.rgb, vec3(1.3)) * (1. + .10 * sin(w.x) * sin(w.y) * smoothstep(2.4, .8, max(f.x, f.y))); }   // la toile : son usure, plus discrète que sur la photo, et ses fils de tout près
  vec3 ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), n = ng;
#ifdef RELIEF
  if (vM < 2) { vec3 px = dFdx(vP), py = dFdy(vP); vec3 a = cross(py, ng), b = cross(ng, px); vec3 tg = a * dx.x + b * dy.x, bt = a * dx.y + b * dy.y; float q = inversesqrt(max(dot(tg, tg), dot(bt, bt)) + 1e-12); n = normalize(ng + (tg * r.x + bt * r.y) * q * .95); }
#endif
  float sy = vP.y - auSol(vP.xz), toit = 0.; vec3 te = vM > 4 ? vT.rgb * vT.rgb : vT.rgb;
  // un toit de planchettes : la même famille de couleur, usée par grandes plages (pluie, soleil, mousse), et non une couleur au hasard par planchette
  if (vM == 1) { float k = smoothstep(.20, .34, ng.y) * smoothstep(.999, .99, ng.y); k *= smoothstep(1.3, 1.9, sy); toit = k; if (k > 0.) { float y = dot(te, vec3(.30, .55, .15)), w = textureLod(uBruit, vP.xz * .085 + vP.y * .06, 0.).r - .5, v = uLeger > .5 ? w + .5 : textureLod(uBruit, vP.zx * .19 - vP.y * .11, 0.).g; vec3 q = y * vec3(1.05, .995, .93) + (te - y) * .30; q *= 1. + w * .9; q = mix(q, y * vec3(.86, 1.02, .50), smoothstep(.54, .74, v) * .55); te = mix(te, q, k); } }
  vec3 alb = t.rgb * te; float ao = mix(max(vT.a, .66), vT.a, smoothstep(.5, .95, uPose)); if (vM == 4) ao = mix(ao, .86, .6); else if (vM > 4) ao = max(ao, .62);                    // tant que le toit n'est pas posé, les murs n'ont pas son ombre
#ifdef TROU
  if (vM != 0 && vM != 2) alb *= mix(vec3(1.), vec3(.62, .52, .46), dansTrou * uRefait.y);
#endif
#ifdef CHOSES
  float mousse = 0.;
#else
  float mousse = 0.; if (ng.y > .45 && (vM == 0 || vM == 2 && vT.r > .95)) { mousse = smoothstep(.45, .95, ng.y) * smoothstep(.42, .62, textureLod(uBruit, vP.xz * .31, 0.).r + step(60., vP.z) * .3); if (mousse > .01) alb = mix(alb, pre(vP.xz) * 1.05, mousse * .8); }      // la mousse sur le dessus des vieux murs
#endif
  float pied = 0.; if (sy < .67) { pied = (vM > 4 ? .4 : 1.) * smoothstep(.55, -.02, sy + (textureLod(uBruit, vP.xz * .9 + vP.y * .7, 0.).r - .5) * .22); alb = mix(alb, alb * .45 + pre(vP.xz) * .22 + vec3(.030, .023, .015), pied * pied * .62); ao *= 1. - .48 * pied * step(.05, abs(ng.y - 1.)); }   // le bas prend la terre et l'ombre du sol
  if (vP.z > 60.) alb *= mix(.34, 1., smoothstep(-1.45, .15, vP.y + (textureLod(uBruit, vP.xz * .09, 0.).r - .5) * 1.4)) * vec3(.86, .90, .92);      // les rochers de l'île : mouillés et sombres au ras de l'eau
  if (vM == 2) ao = max(ao, .80 * smoothstep(.12, .05, sy) * (sy < .12 ? 1. - .35 * creux(vP.xz).y : 1.));      // une dalle posée au ras du sol : l'ombre calculée par points la rendait noire dès qu'un coin touchait la terre
  float rasant = dot(ng, uSol), nl = max(dot(n, uSol), 0.) * smoothstep(-.02, .24, rasant), s = nl > 0. ? douce(vP, ng, .03 + .10 * smoothstep(.35, .05, rasant)) : 0.;      // là où le mur tourne le dos au soleil, la lumière s'éteint doucement au lieu de se couper en taches
  vec3 L = uSolC * nl * s * nuage(vP.xz) + autour(n) * (vM == 2 || vM == 4 ? mix(vec3(1.36, 1.12, .82), vec3(1.), max(nl * s, 1. - uJour.x)) : vec3(1.)) * ao * ao + uSolC * vec3(.070, .058, .040) * (1. - abs(ng.y)) * ao * uJour + lueur(vP, n) * ao; if (toit > 0.) L += uSolC * vec3(.105, .094, .078) * toit * (1. - nl * s) * uJour * (.6 + .4 * ao);      // le pan à l'ombre d'un toit voit encore tout le ciel et le pré doré
  if (vM == 5) L += uSolC * vec3(.085, .078, .058) * (1. - nl * s) * uJour * ao;      // une étoffe, une feuille de chou à l'ombre gardent leur couleur
  if (vM == 5 || vM == 7) L += uSolC * max(-dot(n, uSol), 0.) * (vM == 7 ? .55 : .22) * ao;                              // la toile laisse passer un peu de soleil
  float vitre = uBrume.w > .001 ? smoothstep(1.2, 1.4, vT.r) * step(vT.b, .3) : 0.; gPale *= 1. - vitre;      // une vitre allumée, une braise gardent leur couleur dans le brouillard
  gl_FragColor = vec4(finir(alb * L + vT.rgb * vec3(.35, .22, .20) * vitre * mix(.45, 1.25, textureLod(uBruit, vec2(vP.x + vP.z, vP.y) * .11, 0.).r)), 1.);
}`;
export const choses = (im, uPieces) => decor(im, u(1), true, null, { uPieces });
export function decor(im, uPose = u(1), relief = false, trou = null, plus = null) { return matiere(DECOR_V, DECOR_F, { uMur: u(im.mur), uBois: u(im.bois), uRoche: u(im.roche), uEcorce: u(im.ecorce), uChaume: u(im.chaume), uToile: u(im.toile), uMurR: u(im.murR), uBoisR: u(im.boisR), uPose, uFondu: u(0), uVoile: u(new T.Vector2(0, 0)), ...trou, ...plus }, { ...(plus ? { CHOSES: 1 } : {}), ...(relief ? { RELIEF: 1 } : {}), ...(trou ? { TROU: 1 } : {}) }, { side: T.DoubleSide }); }

// ---------------------------------------------------------------- le sol
const SOL_F = /* glsl */ `uniform sampler2D uHerbe, uTerre, uChemin, uTombees; uniform vec4 uTailles; varying vec3 vN;
vec4 lire(sampler2D s, vec2 p, float metres, float fin, float taille){ return textureLod(s, p / metres, max(0., fin + taille - log2(metres))); }      // une finesse calculée une fois pour toutes : lisible dans une branche. uTailles : la taille de chaque image, en puissance de deux (herbe, boue, chemin, tombées), posée dans sol(). Ne pas la demander à la carte graphique : dans une branche, cela a fait tomber l'émulateur Android 12 fois sur 20
void main(){
  vec2 p = vP.xz; vec3 b1 = textureLod(uBruit, p * .29, 0.).rgb, b2 = textureLod(uBruit, p.yx * 1.07, 0.).rgb; vec2 q = (p - uCarteR.xy) / uCarteR.zw, qd = (p + (b1.xy - .5) * .85 + (b2.xy - .5) * .30 - uCarteR.xy) / uCarteR.zw, qc = clamp(qd, .002, .998) * vec2(1., .5);
  float hors = smoothstep(.47, .5, max(abs(q.x - .5), abs(q.y - .5))); vec4 c = mix(vec4(textureLod(uCarte, qc, 0.).rgb, textureLod(uCarte, clamp(q, .002, .998) * vec2(1., .5) + vec2(0., .5), 0.).r), vec4(0., 0., 0., .86), hors);
  // le potager : de la terre retournée, quatre rangs (les mêmes places que dans atelier/village.py)
  float jar = smoothstep(.14, -.10, max(abs(p.x + 4.6) - 3.2, abs(p.y + 18.23) - 2.15) + (b2.z - .5) * .5), rang = (p.y + 16.61) * 5.818; c.g = max(c.g, jar); c.b *= 1. - jar;
  // l'herbe : la même matière à deux échelles, choisie par taches, jamais mélangée en gris
  // sur un flanc raide (la butte du refuge), l'herbe est lue de face, par les deux côtés à la fois : vue du dessus elle s'étirerait en rayures. L'herbe seulement, et seulement là
  vec3 nf = normalize(vN); vec3 aire = cross(dFdx(vP), dFdy(vP)); float flanc = smoothstep(.975, .90, nf.y); vec2 u = p / 3., u2 = vec2(u.y, -u.x) * .74 + .31; vec2 px = dFdx(p), py = dFdy(p); float fin = .5 * log2(abs(px.x * py.y - px.y * py.x) + 1e-9), ch = 0.; vec4 h = lire(uHerbe, u, 1., fin - 1.585, uTailles.x); float gr = textureLod(uBruit, p * .045, 0.).r;
  if (uLeger < .5) { vec4 h2 = lire(uHerbe, u2, 1., fin - 2.02, uTailles.x); ch = smoothstep(-.12, .12, (textureLod(uBruit, p * .083 + .2, 0.).g - .5) * 1.6 + (h2.a - h.a) * .35); h = mix(h, h2, ch); }
  if (flanc > .01) { float ff = .25 * log2(dot(aire, aire) + 1e-12) - 1.585; h = mix(h, mix(lire(uHerbe, vec2(p.x, -vP.y) / 3. + .2, 1., ff, uTailles.x), lire(uHerbe, vec2(p.y, -vP.y) / 3., 1., ff, uTailles.x), smoothstep(-.18, .18, abs(nf.x) - abs(nf.z))), flanc); }
  vec3 n0 = normalize(vN), n = n0; { vec2 w = (p - uSolR.xy) * uSolR.z + uSolR.w; vec3 e = textureLod(uSolH, w, 0.).rgb; n = normalize(mix(n0, normalize(vec3(e.g, 1., e.b)), smoothstep(.16, .06, abs(e.r - vP.y)) * step(max(abs(w.x - .5), abs(w.y - .5)), .49))); }
  // du milieu du chemin vers le pré : gravier tassé, terre, herbe usée, herbe
  float nu = max(c.r, c.g * .95), roc = smoothstep(.80, .62, n.y), v = nu + (.42 - h.a) * .42 + (b1.z - .5) * .34 + (b2.z - .5) * .20, wp = smoothstep(.36, .47, v), use = smoothstep(.02, .46, nu + (b1.z - .5) * .30) * (1. - wp); vec4 b = vec4(.2), g = vec4(.2, .2, .2, .5); if (wp + roc > .004) { b = lire(uTerre, p, 2.7, fin, uTailles.y); g = lire(uChemin, p, 2.3, fin, uTailles.z); }                      // chaque matière n'est lue que là où elle se voit
  float coeur = smoothstep(.52, .95, c.r + (g.a - .5) * .35), ourlet = wp * smoothstep(.66, .38, v);
  // de loin le grain s'efface ; près des chemins, de la place et par grandes taches, l'herbe est rase et calme
  float loin = smoothstep(-6.7, -4.7, fin), calme = clamp(smoothstep(.02, .30, textureLod(uCarte, clamp(q, .02, .98) * vec2(1., .5), 4.6).r) * .8 + smoothstep(.46, .60, textureLod(uBruit, p.yx * .027 + .7, 1.).g) * .7, 0., 1.) * (1. - smoothstep(.10, .5, c.b)), grain = (.86 - .52 * loin) * (1. - .52 * calme); vec3 gz = mix(vec3(.41, .42, .33), h.rgb, grain); float hh = mix(.52, h.a, grain);
  // les mottes : l'herbe n'est jamais plate. Un côté au soleil, un creux plus froid ; c'est ce qui reste quand le brin ne se voit plus
  float mo = b1.y - .5, cote = uLeger > .5 ? mo * .5 : textureLod(uBruit, p * .53, 0.).g - textureLod(uBruit, (p + uSol.xz * .075) * .53, 0.).g, bosse = clamp(cote * 1.9 + mo * .42 + (b2.x - .5) * .5 + (hh - .5) * .3, -.42, .42);
  vec3 her = pre(p) * (1. + bosse * (1. - .45 * calme)) * mix(vec3(1.), vec3(.86, 1.0, 1.12), clamp(-bosse * 1.6, 0., .6)) * (gz * 2.05 + .16) * (.80 + .40 * hh) * mix(vec3(1.), vec3(1.06, 1.02, 1.0), calme); her = mix(her, vec3(.150, .118, .056) * (.42 + 1.35 * dot(h.rgb, vec3(.4))), use * .72);
  float rive = smoothstep(1.15, .28, vP.y - uEau + (b1.x - .5) * .35), caillou = smoothstep(.55, .80, g.a);
  vec3 ter = b.rgb * vec3(1.95, 1.60, 1.18) * (.74 + .5 * gr), che = g.rgb * vec3(1.86, 1.62, 1.31) * (.82 + .36 * gr); vec3 nue = mix(ter, che, max(coeur, caillou * .8)); nue = mix(nue, g.rgb * vec3(1.80, 1.72, 1.55), rive * .9); nue *= mix(vec3(1.), vec3(.60, .53, .48) * (1. + .16 * cos(rang) + .34 * sin(rang)), jar); nue *= 1. - .52 * ourlet;                     // au bord, l'herbe fait de l'ombre à la terre
  vec3 alb = mix(her, nue, wp); float ht = mix(h.a, g.a, wp);
  // les feuilles tombées : en tas sous les arbres, quelques-unes partout ailleurs
  float k = c.b * 1.25 + smoothstep(.60, .80, textureLod(uBruit, p * .11 + .5, 0.).b) * .26; if (k > .15) { vec4 f = lire(uTombees, p, 1.7, fin, uTailles.w), f2 = uLeger > .5 ? vec4(0.) : lire(uTombees, p.yx + 1.04, 2.6, fin, uTailles.w); float af = max(f.a * smoothstep(.15, .5, k), f2.a * smoothstep(.45, .85, k)); vec3 fe = f.a > f2.a * step(.45, k) ? f.rgb : f2.rgb; fe = mix(vec3(dot(fe, vec3(.33))), fe, .78) * vec3(.78, .74, .72); alb = mix(alb, fe, af * .90); }
  float prof = max(uEau - vP.y, 0.), mouille = smoothstep(.30, .0, vP.y - uEau + (b1.y - .5) * .16); alb *= 1. - .50 * mouille; alb *= exp(-prof * vec3(1.05, .26, .30));                                                                   // la rive mouillée, puis le fond qui verdit
  alb = mix(alb, g.rgb * vec3(1.5, 1.45, 1.35), roc);
#ifdef RELIEF
  if (uLeger < .5 && loin < .98) { vec2 e = uSol.xz * -.011; float a = h.a, t = g.a; if (wp < .99) { bool q2 = ch > .5; a = lire(uHerbe, q2 ? u2 - vec2(e.y, -e.x) * .74 : u - e, 1., fin - (q2 ? 2.02 : 1.585), uTailles.x).a; } if (wp > .01) t = lire(uChemin, p - e * 2.76, 2.3, fin, uTailles.z).a; alb *= clamp(1. + mix((h.a - a) * .85 * grain * (1. - flanc), (g.a - t) * 1.5, wp), .55, 1.5); }                          // chaque motte et chaque caillou a son côté au soleil
#endif
  float cendre = 1. - smoothstep(.35, .95, length(p) + ht * .2); alb = mix(alb, vec3(.05, .045, .04) * (.6 + ht), cendre);
  vec2 cr = creux(p); float ao = mix(1., c.a, .55) * (.70 + .30 * smoothstep(.0, .55, mix(hh, g.a, wp))) * (1. - .60 * cr.x) * (1. - .55 * cr.y);
  float som = douce(vP, n0, .02); vec3 L = uSolC * max(dot(n, uSol), 0.) * som * nuage(p) * (1. - .55 * cr.x) + autour(n) * mix(mix(vec3(1.12, 1.06, .94), vec3(1.34, 1.10, .80), wp), vec3(1.), max(som, 1. - uJour.x)) * (1.30 - .30 * som) * ao * mix(ao, 1., .3) + lueur(vP, n) * ao; vec3 col = alb * L; vec3 V = normalize(cameraPosition - vP); col += uCielH * mouille * step(prof, .001) * (.035 + .5 * pow(1. - max(dot(n, V), 0.), 4.)) * (.5 + ht); gl_FragColor = vec4(finir(col), 1.);
}`;
export function sol(im, relief) { return matiere(/* glsl */ `varying vec3 vN; void main(){ vec4 P = modelMatrix * vec4(position, 1.); vP = P.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * P; }`, SOL_F, { uTailles: u(new T.Vector4(...[im.herbe, im.boue, im.chemin, im.tombees].map((q) => Math.log2(q.image.width)))), uHerbe: u(im.herbe), uTerre: u(im.boue), uChemin: u(im.chemin), uTombees: u(im.tombees) }, relief ? { RELIEF: 1 } : {}); }

// ---------------------------------------------------------------- arbres, herbes, lierre : des cartes répétées
const VENT = /* glsl */ `vec3 vent(vec3 P, vec2 o, float h){ float w = sin(uTemps * 1.1 + o.x * .23 + o.y * .17) * .6 + sin(uTemps * 2.7 + o.x * 1.3 + P.y) * .3; return vec3(w, 0., w * .6) * h * uVent + vec3(sin(uTemps * 4.1 + P.x * 5. + P.y * 3.), 0., cos(uTemps * 3.7 + P.z * 5.)) * .018 * uVent * min(h * 12., 1.); }`;
const ARBRE_V = VENT + /* glsl */ `attribute vec4 aLieu, aForme; attribute float aCreux; varying vec2 vU; varying vec3 vN, vTe; varying float vA, vFo;
vec3 placer(){ float c = cos(mod(aLieu.w, 8.)), s = sin(mod(aLieu.w, 8.)); vec3 q = position * aForme.x; return vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + aLieu.xyz; }
void main(){ float c = cos(mod(aLieu.w, 8.)), s = sin(mod(aLieu.w, 8.)); vFo = floor(aLieu.w / 8.) / 16.; vec3 P = placer(); P += vent(P, aLieu.xz, max(P.y - aLieu.y - 1., 0.) * .018); vP = P; vN = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c); vU = uv; vA = aCreux; vTe = aForme.yzw; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const FEUILLE_F = /* glsl */ `uniform sampler2D uC; uniform vec2 uReg; varying vec2 vU; varying vec3 vN, vTe; varying float vA, vFo;
#ifdef TROUEE
uniform vec4 uTrouee[3]; uniform float uRayon[3];                                       // une trouée dans le feuillage, devant ceux qui passent derrière : les feuilles y rétrécissent, l'arbre garde le reste (souvenirs.mjs)
float trouee(){ float h = 0., b = textureLod(uBruit, vP.xz * .31 + vP.y * .23, 0.).r - .5; vec3 a = vP - cameraPosition; for (int i = 0; i < 3; i++) { vec3 D = uTrouee[i].xyz - cameraPosition; float q = dot(a, D) / dot(D, D), e = length(a / max(q, .05) - D); h = max(h, uTrouee[i].w * step(q, 1.) * smoothstep(1.15, .70, e / uRayon[i] + b * .9)); } return h; }
#endif
void main(){ vec4 t = texture2D(uC, vU, -.4); float vB = uReg.x > .5 ? mix(.34, 1., vA) : vA;      // les sapins : même au cœur, il reste un peu de ciel
#ifdef TROUEE
  t.a -= trouee() * .92;
#endif
  vec3 V = normalize(cameraPosition - vP), n = normalize(vN); float a = bord(t.a, vU, 512.); a *= smoothstep(.10, .34, abs(dot(normalize(cross(dFdx(vP), dFdy(vP))), V))); if (vFo > 0.) a = a * (1. - vFo) + (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) * .25 * a; if (a < .06) discard;
  float lum = mix(.56, dot(t.rgb, vec3(.33)), smoothstep(.40, .95, t.a)); lum *= lum; float ta = textureLod(uBruit, vP.xz * .19 + vP.y * .13, 0.).r, nl = dot(n, uSol), s = ombre(vP, n, .42);
  // le haut et le côté du soleil tournent à l'or, le dedans reste plus sombre et plus vert
  float so = smoothstep(-.35, .85, nl) * mix(.55, 1., vB); vec3 te = uReg.x > .5 ? vTe * mix(vec3(.62, .78, .98), vec3(1.42, 1.18, .74), clamp(so + (ta - .5) * .8, 0., 1.)) : mix(vTe * vec3(.56, .70, .72) + vec3(.0, .010, .003), vTe * vec3(1.06, 1.04, .92), clamp(so + (ta - .5) * .9, 0., 1.)); if (uReg.x < .5 && te.g > te.r) te = vec3(max(te.r, te.g * .62), te.g * .90, min(te.b, te.g * .24)); vec3 alb = te * (.12 + 1.45 * lum) * uReg.y; alb *= .84 + .32 * ta;
  float d = max(nl * .80 + .20, 0.), tr = pow(max(dot(-V, uSol), 0.), 3.) * .5 + max(-nl, 0.) * .20; vec3 L = uSolC * (d * mix(.14, 1., s) * mix(.12, 1., vB) + tr * s * vB * vec3(1.15, 1., .55)) * nuage(vP.xz) + autour(n) * vB * vB * .95; if (uBrume.w > .001) L += lueur(vP, n) * vB; gl_FragColor = vec4(finir(alb * L), a); }`;
export function feuilles(carte, brut) { return matiere(ARBRE_V, FEUILLE_F, { uC: u(carte), uReg: u(new T.Vector2(brut || 0, 1.0)) }, {}, { side: T.DoubleSide, alphaToCoverage: true }); }
export function troncs(im) { return matiere(ARBRE_V, /* glsl */ `uniform sampler2D uC; varying vec2 vU; varying vec3 vN, vTe; varying float vA, vFo; void main(){ TRAME vec3 n = normalize(vN); vec3 alb = texture2D(uC, vU).rgb * vec3(2.0, 1.75, 1.5); vec3 L = uSolC * max(dot(n, uSol), 0.) * ombre(vP, n, .1) + autour(n) * vA; gl_FragColor = vec4(finir(alb * L), 1.); }`, { uC: u(im.ecorce) }); }
// sol : 1 pour les touffes du village (matieres_sol.py), qui prennent la teinte du pré sous elles ; 0 pour les plantes du chapitre 1
export function herbes(carte, sol = 0) {
  return matiere(VENT + /* glsl */ `attribute vec4 aLieu, aForme, aCase; varying vec2 vU; varying float vH, vG, vS; varying vec2 vR; void main(){ float c = cos(aLieu.w), s = sin(aLieu.w); vec3 q = position * vec3(aForme.x, aForme.y, aForme.x); q.xz += normal.xz * position.y * aForme.y * .42; vec3 P = vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + aLieu.xyz; P += vent(P, aLieu.xz, position.y * position.y * aForme.y * .16); vP = P; vH = position.y; vG = aForme.z; vS = aForme.w; vR = aLieu.xz; vU = aCase.xy + vec2(uv.x, 1. - uv.y) * aCase.zw; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
    /* glsl */ `uniform sampler2D uC; varying vec2 vU; varying float vH, vG, vS; varying vec2 vR; void main(){ vec4 t = texture2D(uC, vU, -.5); vec2 cr = creux(vR);
#ifdef DU_SOL
      float a = bord(t.a, vU, 512.) * smoothstep(-.02, .16, vH); if (a < .06) discard; vec3 alb = pre(vP.xz) * mix(vec3(1.), vec3(1.16, 1.02, .92), vS); float l = dot(t.rgb, vec3(.333)); vec3 br = mix(alb, vec3(.190, .162, .084), vS * .55 * vH) * (.40 + 4.8 * l * l + (t.rgb - l) * vec3(.9, .7, .1)); alb = mix(mix(alb * .80, br, smoothstep(.02, .38, vH)) * mix(.95, 1.24, vH), alb * (.92 + .5 * l), smoothstep(13., 34., distance(cameraPosition, vP)) * mix(.85, .30, vS));
#else
      float a = smoothstep(.12, .52, t.a); if (a < .06) discard; float l = dot(t.rgb, vec3(.33)) * 12.; vec3 alb = vG < .5 ? pre(vP.xz) * (.45 + .95 * l) * mix(.60, 1.12, vH) : vG < 1.5 ? mix(t.rgb * vec3(3.5, 2.9, 1.7), pre(vP.xz) * vec3(1.10, 1.02, .90) * (.62 + .85 * l), .72) * mix(.74, 1.20, vH) : t.rgb * vec3(2.75, 2.65, 2.5);
#endif
      vec3 n = vec3(0., 1., 0.), V = normalize(cameraPosition - vP); float ao = mix(.62 - .20 * cr.y, 1. - .4 * cr.y, vH), tr = pow(max(dot(-V, uSol), 0.), 2.) * .4 * vH;
      float som = douce(vP, n, .22); vec3 L = uSolC * (.60 + tr) * mix(.80, 1., vH) * som * nuage(vP.xz) + autour(n) * mix(vec3(1.62, 1.34, .92), vec3(1.), max(som, 1. - uJour.x)) * ao * mix(ao, 1.25, vH * .5); if (uBrume.w > .001) L += lueur(vP, n) * mix(.6, 1.1, vH); gl_FragColor = vec4(finir(alb * L), a); }`, { uC: u(carte) }, sol ? { DU_SOL: 1 } : {}, { side: T.DoubleSide, alphaToCoverage: true });
}
export function lierre(carte) { return matiere(/* glsl */ `attribute vec4 _t; varying vec2 vU; varying vec3 vN, vT; void main(){ vP = position.xyz; vP = (modelMatrix * vec4(position, 1.)).xyz; vN = normal; vU = uv * 24.; vT = _t.rgb * 2.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, /* glsl */ `uniform sampler2D uC; varying vec2 vU; varying vec3 vN, vT; void main(){ vec4 t = texture2D(uC, vU, -.5); if (t.a < .4) discard; vec3 n = normalize(vN) * (dot(vN, cameraPosition - vP) < 0. ? -1. : 1.); n = normalize(n + vec3(0., .6, 0.)); vec3 alb = t.rgb * vec3(3.2, 3.0, 2.2) * vT; vec3 L = uSolC * max(dot(n, uSol) * .8 + .2, 0.) * ombre(vP, n, .16) + autour(n) * .85; gl_FragColor = vec4(finir(alb * L), 1.); }`, { uC: u(carte) }, {}, { side: T.DoubleSide }); }

// ---------------------------------------------------------------- le ciel, la Cime, le lac
export const CIEL = /* glsl */ `uniform sampler2D uM1, uM2; uniform vec3 uCime; uniform float uPiedM;
vec3 ciel(vec3 d, float flou){
  float y = max(d.y, 0.); vec3 c = mix(vec3(.74, .84, .93), vec3(.13, .34, .74), 1. - exp(-y * 5.5)); float ms = max(dot(d, uSol), 0.); c += vec3(1., .75, .45) * pow(ms, 6.) * .10;
  { vec2 e = d.xz / (y + .10); float n = textureLod(uBruit, e * vec2(.030, .070) + uTemps * .0005, flou).r * .6 + textureLod(uBruit, e * vec2(.085, .16) - uTemps * .0004, flou).r * .4; n = smoothstep(.47, .66, n) * smoothstep(.012, .10, y); c = mix(c, vec3(1.02, .99, .95), n * .88); }
  // le tour des montagnes du chapitre 1, reculé : la Cime tient tout entière au-dessus du lac
  float az = (atan(d.z, d.x) - uCime.x) * uCime.y, s = az * .3183099; vec2 q = vec2(.5 + 1.2 * s / (1. + 1.4 * abs(s)), 1. - ((d.y + uPiedM) * uCime.z + .036) / .54);
  if (abs(s) < 1. && q.y > 0. && q.y < 1.) { float lod = flou > 0. ? flou : max(0., log2(length(fwidth(d)) * 2300.)); vec4 a = textureLod(uM1, q, lod), b = textureLod(uM2, q, lod); float la = smoothstep(.02, .26, a.a), loin = clamp((1. - a.a) * 1.39, 0., 1.); a.rgb *= a.rgb; b *= b;
    float foret = smoothstep(.55, .30, loin) ; vec3 m = (a.r * uSolC * 1.35 + b.a * uCielH * .95 + b.r * uSolC * .25) * mix(vec3(1.), vec3(1.25, 1.05, .55), foret * .8); m = mix(m, uAir * vec3(.92, .98, 1.04), clamp(loin * .46 + .30 * exp(-max(d.y + uPiedM, 0.) * uCime.z * 13.), 0., .92)); c = mix(c, m, la); }
  return c * uJour;
}`;
export function voute(uC) { return matiere(/* glsl */ `varying vec3 vD; void main(){ vD = position; vP = cameraPosition; vec4 q = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = q.xyww; }`, CIEL + /* glsl */ `varying vec3 vD; void main(){ gl_FragColor = vec4(finir(ciel(normalize(vD), 0.) * 1.08), 1.); }`, uC, {}, { side: T.BackSide, depthWrite: false }); }
// les deux barques amarrées (atelier/village.py) : milieu et sens. L'eau ne passe pas dans leur coque
const BARQUES = /* glsl */ `float coque(vec2 p, vec2 c, float a){ p -= c; vec2 q = vec2(cos(a), sin(a)); float t = abs(dot(p, q)) / 1.75, w = .62 * pow(max(1. - pow(t, 2.6), 0.), .7) * .90; return step(t, .99) * step(abs(dot(p, vec2(-q.y, q.x))), w); }`;
export function eau(uC) {
  return matiere(/* glsl */ `void main(){ vec4 P = modelMatrix * vec4(position, 1.); vP = P.xyz; gl_Position = projectionMatrix * viewMatrix * P; }`, CIEL + BARQUES + /* glsl */ `uniform sampler2D uFond, uOndes; void main(){
    vec2 p = vP.xz; if (p.y < 44. && coque(p, vec2(-4.7, 39.2), 1.45) + coque(p, vec2(0., 41.2), 1.85) > .5) discard;
    float d = distance(cameraPosition, vP), pres = exp(-d * .022); vec2 f = (p + 44.5) / 89.; float bo_ = max(abs(f.x - .5), abs(f.y - .5)), fond = mix(texture2D(uFond, clamp(f, .006, .994)).r, -7.5, smoothstep(.41, .50, bo_)), pf = max(uEau - fond, 0.);
    // trois tailles de vagues (ondes.mjs), plus fortes là où le vent passe, couchées près du bord
    float vt = smoothstep(.30, .70, textureLod(uBruit, p * .011 + uTemps * vec2(.0022, .0012), 0.).g); vec3 w1 = texture2D(uOndes, p * .030 + uTemps * vec2(.0028, .0040)).rgb - .5, w2 = texture2D(uOndes, vec2(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6) * .105 + uTemps * vec2(-.009, .012)).rgb - .5, w3 = uLeger > .5 ? vec3(0.) : texture2D(uOndes, vec2(p.x * .9 - p.y * .44, p.y * .9 + p.x * .44) * .31 + uTemps * vec2(.024, .030)).rgb - .5;
    vec2 r = (w1.xy * .85 + w2.xy * .95 + w3.xy * .75 * pres) * (.16 + .20 * vt) * smoothstep(-.1, .9, pf); vec3 n = normalize(vec3(r.x, 1., r.y)), V = normalize(cameraPosition - vP);
    float so = ombre(vP, vec3(0., 1., 0.), .02) * nuage(p); vec2 cr = creux(p);
    // la couleur de l'eau : le fond clair au bord, le vert, puis le bleu profond ; le creux des vagues est plus sombre que leur dos
    float hv = w1.z * .5 + w2.z * .6 + w3.z * .35 * pres; vec3 c = mix(mix(vec3(.165, .320, .235), vec3(.042, .168, .158), 1. - exp(-pf * .75)), vec3(.013, .066, .084), smoothstep(.6, 5.2, pf)) * (1. + hv * .75) * (uSolC * .30 * (.40 + .60 * so) + uCielH * .30);
    // le filet de lumière qui danse sur le fond, là où l'eau est claire
    if (uLeger < .5 && pf < 3.5) { float x = textureLod(uBruit, p * .21 + r * .5 + uTemps * vec2(.013, .009), 0.).r, y = textureLod(uBruit, p.yx * .27 - r * .5 - uTemps * vec2(.011, .015), 0.).g; c += vec3(.34, .46, .34) * pow(1. - abs(x - y), 16.) * exp(-pf * 1.3) * so * .5 * uJour; }
    // le reflet : le ciel et la Cime, étirés vers nous par les vagues. Un peu plus fort qu'en vrai quand on regarde loin : c'est lui qui fait un lac
    float ri = .10 + .22 * pres; vec3 R = reflect(-V, normalize(vec3(r.x * ri, 1., r.y * ri * 1.4))); R.y = abs(R.y) - uPiedM * 2. * smoothstep(.30, .10, V.y); float fr = .035 + .965 * pow(1. - max(dot(n, V), 0.), 3.3); vec3 re = ciel(normalize(R), 2.2) * vec3(.86, .92, .95); c = mix(c, re, min(fr, .86));
    c += uCielH * uJour * max(r.x * -.45 + r.y * -.90, 0.) * .62 * (.35 + .65 * so) * (1. - fr);                       // la face des vagues tournée vers le ciel
    float et = smoothstep(.30, .46, w2.z * .55 + w3.z * .75) * smoothstep(.35, .9, vt) * pres; c += uSolC * et * .34 * so * uJour;                                                                                      // quelques éclats, là où le vent passe
    c *= (1. - .55 * cr.x) * (1. - .42 * cr.y);
    // le bord : deux lignes d'écume qui vont et viennent, cassées par le bruit
    float q = texture2D(uBruit, p * .33 + uTemps * .012).r, fin = texture2D(uBruit, p * 1.3 - uTemps * vec2(.03, .02)).b, va = .5 + .5 * sin(uTemps * .7 + q * 7.), e1 = smoothstep(.060, .0, abs(pf - .06 - .06 * va)), e2 = smoothstep(.05, .0, abs(pf - .24 - .12 * va)) * .60; float ec = clamp((e1 + e2) * smoothstep(.34, .60, q * .55 + fin * .5), 0., 1.) + cr.x * smoothstep(.52, .70, fin) * .35 * step(.2, pf); ec *= 1. - smoothstep(60., 110., d);
    c = mix(c, vec3(.86, .92, .93) * uJour * (.55 + .95 * so), ec * .85);
    float al = max(1. - exp(-pf * .95), max(ec * .85, fr * .8)); al *= smoothstep(-uPiedM + .0005, -uPiedM - .0015, -V.y);                 // l'autre rive : le lac finit au pied des montagnes
    gl_FragColor = vec4(finir(c), al * smoothstep(0., .03, pf + ec * .02)); }`, uC, {}, { transparent: true, depthWrite: false });
}

// l'eau du puits : sombre et profonde, le ciel au milieu, l'ombre de la margelle au bord, un anneau qui s'élargit de temps en temps
export function eauDuPuits() { return matiere(/* glsl */ `varying vec2 vL; void main(){ vL = position.xz; vec4 P = modelMatrix * vec4(position, 1.); vP = P.xyz; gl_Position = projectionMatrix * viewMatrix * P; }`, /* glsl */ `varying vec2 vL; void main(){
  float r = length(vL) / .72, o = fract(uTemps * .16), an = sin((r - o * 1.3) * 26.) * exp(-abs(r - o * 1.3) * 9.) * (1. - o); vec2 b = textureLod(uBruit, vP.xz * .55 + uTemps * vec2(.012, .008), 0.).gb - .5; vec3 n = normalize(vec3(b.x * .16 + an * vL.x * .14, 1., b.y * .16 + an * vL.y * .14)), V = normalize(cameraPosition - vP), R = reflect(-V, n);
  float bord_ = smoothstep(1.02, .55, r), ciel_ = smoothstep(.95, .25, length(vL + R.xz * .62) / .72), fr = .10 + .90 * pow(1. - max(dot(n, V), 0.), 4.); vec3 fond = mix(vec3(.006, .014, .015), vec3(.022, .044, .036), bord_ * (.5 + b.x * 1.6)) * (uCielH + uSolC * .25);
  vec3 c = fond + uCielH * mix(vec3(.62, .60, .56), vec3(1.0, .98, .92), ciel_) * (.02 + fr) * ciel_ * (.5 + 1.1 * smoothstep(-.12, .16, b.x + b.y + an * .8)) + uSolC * pow(max(dot(R, uSol), 0.), 60.) * .4 * bord_; c *= .35 + .65 * bord_; c += lueur(vP, n) * .05; gl_FragColor = vec4(finir(c), 1.); }`); }

// ---------------------------------------------------------------- les habitants
export const GENS_V = /* glsl */ `
uniform float uGonfle; uniform vec3 uCapuche;
#include <common>
#include <skinning_pars_vertex>
varying vec2 vU; varying vec3 vN; uniform sampler2D uC; uniform vec4 uCape;
void main(){ vec3 objectNormal = normal, transformed = position; if (uGonfle > 0.) { bool drap; if (uCape.a > .5) drap = uv.x < .3335 && uv.y > .5115; else { vec3 r = textureLod(uC, uv, 2.).rgb; drap = r.r > 2.4 * (r.g + .004); } if (drap) transformed += normal * uGonfle * (1. + uCapuche.z * smoothstep(uCapuche.x, uCapuche.y, position.y)); }      // le drap se tient à un doigt du corps : rien ne le perce
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 P = modelMatrix * vec4(transformed, 1.); vP = P.xyz; vN = mat3(modelMatrix) * objectNormal; vU = uv; gl_Position = projectionMatrix * viewMatrix * P; }`;
const GENS_F = /* glsl */ `uniform sampler2D uC, uR; uniform vec4 uCape; uniform vec3 uLinge; uniform float uGenre; varying vec2 vU; varying vec3 vN;
void main(){ vec4 t = texture2D(uC, vU); if (uGenre > .5 && t.a < .42) discard; vec3 alb = t.rgb; bool drap = vU.x < .3335 && vU.y > .5115; if (uCape.a > 1.5 && drap) discard;      // la cape : un seul grand morceau de l'image ; on la teint, ou on l'enlève
  float lu = dot(alb, vec3(.3, .55, .15)), li = smoothstep(.14, .26, lu) * (1. - smoothstep(.45, .62, (alb.r - alb.b) / (alb.r + .01))); if (uCape.a > .5) alb = drap ? uCape.rgb * (.35 + lu * 15.) : mix(alb * 1.55, uLinge * lu * 1.7, li); else alb *= mix(1.55, 1.25, step(.5, uGenre));
  vec3 ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), n = ng;
#ifdef RELIEF
  { vec2 r = texture2D(uR, vU).ra * 2. - 1.; vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 a = cross(py, ng), b = cross(ng, px), tg = a * ux.x + b * uy.x, bt = a * ux.y + b * uy.y; float q = inversesqrt(max(dot(tg, tg), dot(bt, bt)) + 1e-12); n = normalize(ng + (tg * r.x - bt * r.y) * q * .85); }
#endif
  vec3 V = normalize(cameraPosition - vP); float s = ombre(vP, ng, .05); vec3 L = uSolC * max(dot(n, uSol) * .92 + .08, 0.) * s * nuage(vP.xz) + autour(n) * .95 + lueur(vP, n); vec3 c = alb * L + alb * uSolC * pow(1. - max(dot(n, V), 0.), 3.) * .35 * s; gl_FragColor = vec4(finir(c), 1.); }`;
export function gens(carte, relief, { cape = null, nue = false, linge = [1, 1, 1], genre = 0, fin = false, gonfle = 0, capuche = [8, 9, 0] } = {}) { return matiere(GENS_V, GENS_F, { uC: u(carte), uR: u(relief), uCape: u(nue ? V4(0, 0, 0, 2) : cape ? V4(...cape, 1) : V4(0, 0, 0, 0)), uLinge: u(V3(...linge)), uGonfle: u(gonfle), uCapuche: u(V3(...capuche)), uGenre: u(genre) }, fin && relief ? { RELIEF: 1 } : {}, { side: T.DoubleSide }); }

// un villageois : une seule petite image, où les plis sont déjà peints ; ses ombres restent franches, la peau et le lin gardent leur couleur au soleil
const HABIT = (alb) => /* glsl */ `uniform sampler2D uC; varying vec3 vN; void main(){ vec3 alb = ${alb}, n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP); float nl = dot(n, uSol), s = ombre(vP, n, .05), lu = dot(alb, vec3(.3, .55, .15)); alb = max(mix(vec3(lu), alb, 1.18), 0.) * mix(1.22, .86, smoothstep(.10, .42, lu));
  alb *= 1. + smoothstep(9., 34., distance(cameraPosition, vP)) * smoothstep(.42, .72, V.y) * (.24 + .50 * (1. - smoothstep(.03, .30, lu))) * (.55 + .45 * smoothstep(-.1, .7, n.y));                   // vu de haut : comme habits.mjs, la tête et les épaules prennent plus de jour
  vec3 L = uSolC * .92 * max(nl, 0.) * s * nuage(vP.xz) + autour(n) * (.62 + .22 * max(dot(n, V), 0.)) + lueur(vP, n); gl_FragColor = vec4(finir(alb * L), 1.); }`;
export function villageois(carte) { return matiere(GENS_V, "varying vec2 vU; " + HABIT("texture2D(uC, vU).rgb"), { uC: u(carte), uGonfle: u(0), uCapuche: u(V3(8, 9, 0)), uCape: u(V4(0, 0, 0, 0)) }, {}, { side: T.DoubleSide }); }
// les mêmes, vus de loin : toute la foule en un dessin (foule.mjs). aTeinte : la place dans la grande image des habits, ou une couleur quand w vaut 1
export const FOULE = /* glsl */ `attribute vec4 aTeinte, aOs, aPoids; attribute float aQui; uniform highp sampler2D uSquelettes;
mat4 os(float i){ int k = int(i + .5) * 4, r = int(aQui + .5); return mat4(texelFetch(uSquelettes, ivec2(k, r), 0), texelFetch(uSquelettes, ivec2(k + 1, r), 0), texelFetch(uSquelettes, ivec2(k + 2, r), 0), texelFetch(uSquelettes, ivec2(k + 3, r), 0)); }
mat4 peau(){ vec4 p = aPoids / dot(aPoids, vec4(1.)); return os(aOs.x) * p.x + os(aOs.y) * p.y + os(aOs.z) * p.z + os(aOs.w) * p.w; }
`;
export const recopier = (carte) => new T.ShaderMaterial({ uniforms: { uC: u(carte) }, vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "uniform sampler2D uC; varying vec2 vU; void main(){ gl_FragColor = vec4(pow(texture2D(uC, vU).rgb, vec3(1. / 2.2)), 1.); }", depthTest: false, depthWrite: false });
// le héron : gris et pâle, puis les couleurs montent des pattes vers la tête (uVie : jusqu'où, en mètres au-dessus de ses pieds)
export function heron(carte, uVie, uSolY, uOmbre, uPresence, uTaille) {
  return matiere(GENS_V, /* glsl */ `uniform sampler2D uC; uniform float uVie, uSolY, uOmbre, uPresence, uTaille; varying vec2 vU; varying vec3 vN;
void main(){ vec3 alb = texture2D(uC, vU).rgb, n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP); float fa = max(dot(n, V), 0.), nl = dot(n, uSol), s = ombre(vP, n, .06), lu = dot(alb, vec3(.3, .55, .15)), h = (vP.y - uSolY) / uTaille, k = smoothstep(-.35, .35, uVie - h), fr = exp(-abs(uVie - h) * 5.) * step(0., uVie) * step(uVie, 5.5);
  alb = mix(pow(lu / .35, .6) * .19 * vec3(.92, 1., 1.1) + .025, max(mix(vec3(lu), alb, 1.15), 0.) * 1.12, k); vec3 L = uSolC * .92 * max(nl, 0.) * s * nuage(vP.xz) + autour(n) * (.80 + .25 * fa) + lueur(vP, n); L = mix(L, L * .7 + vec3(1., .88, .66) * (.5 + .7 * fa * max(n.y + .45, 0.)), uOmbre * k); float bord = pow(1. - fa, 3.) * max(n.y * .5 + .6, 0.);
  // en ombre : sombre, floue au bord et aux pieds, comme les autres (ombres.mjs)
  float o = uOmbre * (1. - k), b = texture2D(uBruit, vP.xy * .17 + vec2(.3, -uTemps * .035)).r * .6 + texture2D(uBruit, vP.zy * .39 + vec2(uTemps * .03, -uTemps * .06)).g * .4, a = mix(1., smoothstep(.02, .55, fa + (b - .5) * .55) * mix(.25, .97, smoothstep(-.05, .9, h + (b - .5) * .8)), o) * uPresence; if (a < .012) discard;
  vec3 c = mix(alb * L + vec3(.30, .34, .38) * bord * .55 * (1. - uOmbre), vec3(.007, .010, .020) + uBrumeC * .10 * pow(1. - fa, 2.), o) + mix(vec3(.10, .62, .70), vec3(.95, .72, .36), uOmbre) * fr; gPale = max(gPale, o); gl_FragColor = vec4(finir(c) * a, a); }`, { uC: u(carte), uVie, uSolY, uOmbre, uPresence, uTaille, uGonfle: u(0), uCapuche: u(V3(8, 9, 0)), uCape: u(V4(0, 0, 0, 0)) }, {}, { side: T.DoubleSide, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, depthWrite: true });
}
// les outils et les petites pièces qui bougent : une teinte par point
export const peintes = () => peint("modelMatrix * instanceMatrix"), trousse = (uPieces) => peint("piece()", PIECE, { uPieces });
export function peint(place = "modelMatrix", avant = "", uniforms = {}) { return matiere(avant + /* glsl */ `attribute vec3 aTeinte; varying vec3 vN, vT; void main(){ mat4 mo = ${place}; vec4 P = mo * vec4(position, 1.); vP = P.xyz; vN = mat3(mo) * normal; vT = aTeinte; gl_Position = projectionMatrix * viewMatrix * P; }`, /* glsl */ `varying vec3 vN, vT; void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), L = uSolC * max(dot(n, uSol), 0.) * ombre(vP, n, .04) * nuage(vP.xz) + autour(n) * .85 + lueur(vP, n); gl_FragColor = vec4(finir(vT * vT * 1.6 * L), 1.); }`, uniforms, {}, { side: T.DoubleSide }); }

// ---------------------------------------------------------------- les ombres portées
const VIDE = "precision mediump float; void main(){ gl_FragColor = vec4(1.); }";
export const profondeur = {
  decor: (uPose) => new T.ShaderMaterial({ uniforms: { uPose }, vertexShader: POSER + `attribute vec4 _m; uniform float uPose; void main(){ vec4 P = modelMatrix * vec4(position, 1.); P.y = poser(P.xyz, _m, uPose); gl_Position = projectionMatrix * viewMatrix * P; }`, fragmentShader: VIDE, side: T.DoubleSide }),
  arbre: (carte) => new T.ShaderMaterial({ uniforms: { ...U, uC: u(carte) }, vertexShader: COMMUN + ARBRE_V, fragmentShader: "precision mediump float; uniform sampler2D uC; varying vec2 vU; void main(){ if (texture2D(uC, vU).a < .45) discard; gl_FragColor = vec4(1.); }", side: T.DoubleSide }),
  tronc: () => new T.ShaderMaterial({ uniforms: U, vertexShader: COMMUN + ARBRE_V, fragmentShader: VIDE }),
  choses: (uPieces) => new T.ShaderMaterial({ uniforms: { uPieces }, vertexShader: PIECE + `void main(){ gl_Position = projectionMatrix * viewMatrix * piece() * vec4(position, 1.); }`, fragmentShader: VIDE, side: T.DoubleSide }),
  uni: () => new T.ShaderMaterial({ vertexShader: "void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }", fragmentShader: VIDE, side: T.DoubleSide }),
  foule: (uSquelettes) => new T.ShaderMaterial({ uniforms: { uSquelettes }, vertexShader: FOULE + "void main(){ gl_Position = projectionMatrix * viewMatrix * peau() * vec4(position, 1.); }", fragmentShader: VIDE, side: T.DoubleSide }),
  gens: () => new T.ShaderMaterial({ vertexShader: "varying vec3 vP;" + GENS_V, fragmentShader: VIDE, side: T.DoubleSide }),
};

// la poussière d'une pierre qui se pose, l'écume, la fumée : des bouffées qui gonflent et s'effacent
// l'ombre sous les pieds (pieds.mjs) : une tache couchée sur le sol, qui en suit la pente
export function pieds() { return matiere(/* glsl */ `attribute vec4 aOu, aComment; varying vec3 vK; float solV(vec2 p){ return texture2D(uSolH, (p - uSolR.xy) * uSolR.z + uSolR.w).r; }
void main(){ float c = cos(aOu.w), s = sin(aOu.w); vec2 q = position.xy * aComment.xy; vec3 P = vec3(aOu.x + q.x * c + q.y * s, 0., aOu.z - q.x * s + q.y * c); P.y = aOu.y + solV(P.xz) - solV(aOu.xz) + .03; vP = P; vK = vec3(position.xy, aComment.z); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
  `varying vec3 vK; void main(){ float r = dot(vK.xy, vK.xy); if (r > 1.) discard; r = 1. - r; gl_FragColor = vec4(.020, .016, .014, vK.z * r * r * (3. - 2. * r)); }`, {}, {}, { transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); }
export function bouffees() { return matiere(/* glsl */ `attribute vec4 aOu, aVie; attribute vec3 aTon; varying vec2 vU; varying float vK; varying vec3 vT; varying vec4 vQ; void main(){ float k = (uTemps - aVie.x) / aVie.y; vK = k; vU = position.xy * 2.; vT = aTon; if (k < 0. || k > 1.) { gl_Position = vec4(0., 0., 3., 1.); return; } float e = 1. - pow(1. - k, 3.); vec3 c = aOu.xyz + vec3(cos(aVie.z), .55 + .4 * sin(aVie.z * 3.), sin(aVie.z)) * vec3(1., .8, 1.) * e * aVie.w; vP = c; float l = aOu.w * (.45 + e); vec3 d = vec3(position.xy * l, .25); vQ = vec4(c + d * mat3(viewMatrix), l); vec4 q = viewMatrix * vec4(c, 1.); q.xyz += d; gl_Position = projectionMatrix * q; }`,
  /* glsl */ `varying vec2 vU; varying float vK; varying vec3 vT; varying vec4 vQ; void main(){ float r = length(vU), a = smoothstep(1., .25, r + .35 * (textureLod(uBruit, vU * .11 + vP.xz * .3, 1.).r - .5) * 2.); a *= smoothstep(1., .72, r) * smoothstep(0., .4 * vQ.w, vQ.y - auSol(vQ.xz)) * smoothstep(0., .08, vK) * (1. - vK) * .62; /* éteinte avant le bord de son carré, et avant le sol, qui la couperait net */ if (vT.r > 1.5) { float q = atan(vU.y, abs(vU.x)); a = smoothstep(.10, .03, abs(r - .88)) * smoothstep(.95, .7, abs(q)) * (1. - vK) * .95; gl_FragColor = vec4(1., .97, .86, a); if (a < .01) discard; return; } if (a < .01) discard; vec3 L = uSolC * .55 * ombre(vP, vec3(0., 1., 0.), .2) + autour(vec3(0., 1., 0.)) * .8; gl_FragColor = vec4(finir(vT * L), a); }`, {}, {}, { transparent: true, depthWrite: false }); }
