/* La lumière, en WebGL 2 et sans bibliothèque. Chaque dessin reçoit de vrais sommets, même un plein écran : sans aucun, ou avec seulement des données
   par exemplaire, un pilote peut s'y perdre (l'arbre s'ouvre sur un Android dans mobile/e2e/village-tree.sh). Deux dessins par image : l'intérieur du tronc, à demi-définition, puis toutes les bulles d'un coup.
   Rien n'est téléchargé : le bois et les reflets sont calculés au démarrage (images.mjs). */
import { atlas, bois, COLONNES, RANGS } from "./images.mjs";

const PLEIN = `#version 300 es
layout(location=0) in vec2 coin; void main(){ gl_Position = vec4(coin, 0., 1.); }`;
const TRONC = `#version 300 es
precision highp float; out vec4 o; uniform vec2 taille, fuite; uniform float temps, avance, calme, vif; uniform sampler2D fil;
void main(){
  vec2 p = (gl_FragCoord.xy - fuite) / taille.y; p.x *= 1.22;
  float r = length(p) + .012, a = atan(p.x, p.y) / 6.2831853;
  float z = .17 / r + avance * .16; a += .018 * sin(z * 1.3) + .01 * sin(z * 3.1 + 2.);
  vec3 f1 = texture(fil, vec2(a * 2., z * .30)).rgb, f2 = texture(fil, vec2(a * 5. + .37, z * .52)).rgb, t = texture(fil, vec2(a, z * .11 + .2)).rgb;
  float fibre = f1.r * .6 + f2.r * .4, sillon = mix(.62, smoothstep(.34, .68, fibre + (t.g - .5) * .35), smoothstep(.05, .34, r));
  // la sève : des filets de lumière qui descendent le long du bois, lentement
  float filet = smoothstep(.60, .74, f1.r + (f2.b - .5) * .12) * smoothstep(.48, .85, texture(fil, vec2(a * 2. + .5, z * .09 + temps * .012)).g);
  float pres = exp(-r * 2.35), loin = exp(-r * 6.2), coeur = exp(-r * r * 30.);
  vec3 nuit = vec3(.035, .045, .058), ecorce = vec3(.23, .118, .048), ambre = vec3(.93, .56, .17), creme = vec3(1., .87, .60);
  vec3 c = mix(nuit, ecorce, .16 + .62 * exp(-r * 1.5)) * (.34 + .95 * sillon);
  c += ambre * pres * (.13 + .50 * sillon * sillon) ;
  c += ambre * filet * (.16 + .75 * pres) * (.6 + vif);
  c += mix(ambre, creme, .55) * loin * .74 + creme * coeur * .62;
  c *= mix(1., .40, calme); c = c / (1. + .30 * c);
  float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); o = vec4(c + (g - .5) / 140., 1.);
}`;
const COPIE = `#version 300 es
precision mediump float; out vec4 o; uniform vec2 taille; uniform sampler2D fil; void main(){ o = texture(fil, gl_FragCoord.xy / taille); }`;
const BULLE_V = `#version 300 es
layout(location=0) in vec2 coin; layout(location=1) in vec4 lieu; layout(location=2) in vec4 sorte; uniform vec2 taille; out vec2 u; flat out vec4 s; flat out float px;
const float DEHORS = 2.1;
void main(){ vec2 c = coin; u = c * DEHORS; s = sorte; px = lieu.z;
  vec2 q = lieu.xy + c * lieu.z * DEHORS; gl_Position = vec4(q.x / taille.x * 2. - 1., 1. - q.y / taille.y * 2., 0., 1.); s.w = lieu.w; }`;
const BULLE_F = `#version 300 es
precision highp float; in vec2 u; flat in vec4 s; flat in float px; out vec4 o; uniform sampler2D images; uniform float temps;
vec3 or(float t){ vec3 a = vec3(.20,.085,.015), b = vec3(.74,.38,.055), c = vec3(1.,.735,.27), d = vec3(1.,.95,.80);
  return t < .35 ? mix(a, b, t / .35) : t < .72 ? mix(b, c, (t - .35) / .37) : mix(c, d, (t - .72) / .28); }
void main(){
  float r = length(u), bord = 1.6 / max(px, 1.), force = s.y, vie = .5 + .5 * sin(temps * .7 + s.z * 40.);
  float halo = exp(-max(r - .9, 0.) * 3.4) * (.30 + .08 * vie) * smoothstep(2.1, 1.3, r);
  vec3 lum = vec3(1., .66, .22) * halo * force; float plein = 0.;
  if (s.x < 0.) { float g = exp(-r * r * 3.2); o = vec4(vec3(1., .78, .40) * g * s.w * force, 0.); return; } // une poussière de lumière
  if (r < 1. + bord) {
    float q = min(r, 1.), z = sqrt(max(0., 1. - q * q)); vec2 v = vec2(u.x, u.y);
    // une goutte : au milieu on voit droit, vers le bord l'image se courbe
    vec2 w = v * (.60 + .40 * pow(q, 3.)) + .045 * vec2(sin(temps * .32 + s.z * 30.), cos(temps * .27 + s.z * 21.));
    vec2 cs = clamp(w * .5 + .5, .012, .988); float n = s.x; vec2 uv = (vec2(mod(n, ${COLONNES}.), floor(n / ${COLONNES}.)) + cs) / vec2(${COLONNES}., ${RANGS}.);
    float l = textureLod(images, uv, max(0., log2(150. / max(px, 1.)))).r;
    float bas = smoothstep(-.3, 1., v.y), contour = pow(1. - z, 2.6);
    vec3 c = or(clamp(l * .98 + .10 * bas - .16 * smoothstep(.55, .95, q) + .04 * vie, 0., 1.));
    c += vec3(1., .80, .42) * contour * (.55 + .6 * bas);                     // le bord prend la lumière
    float fin = smoothstep(.90, .965, q) * smoothstep(1.0, .975, q); c += vec3(1., .93, .74) * fin * (.35 + .55 * smoothstep(.1, -.9, v.y + v.x * .5));
    vec2 e = (v - vec2(-.46, -.56)) * mat2(.80, .60, -.60, .80); c += vec3(1., .98, .92) * .55 * exp(-dot(e * vec2(3.4, 9.5), e * vec2(3.4, 9.5))); // un éclat
    c += vec3(1., .85, .5) * .20 * exp(-dot((v - vec2(.40, .66)) * 3.6, (v - vec2(.40, .66)) * 3.6));
    plein = smoothstep(1. + bord, 1. - bord, r); float petit = smoothstep(14., 5., px);
    c = mix(c, vec3(1., .80, .42) * (.75 + .5 * z), petit); lum = mix(lum, c * mix(1., force, .7), plein);
  }
  o = vec4(lum * s.w, plein * s.w);
}`;

function programme(g, v, f) {
  const p = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x) || "nuanceur"); g.attachShader(p, x); }
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) || "liaison");
  const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); }
  return { p, u };
}
let prets = null;
/** Le bois et les images, calculés une fois : à appeler quand le téléphone n'a rien à faire, pour que la plongée parte aussitôt. */
export const preparer = () => (prets ||= { fil: bois(), images: atlas() });
/** @param {() => void} [perdue]  La carte graphique a été reprise : la liste prend le relais.
    @returns {null | { taille: Function, dessiner: Function, fermer: Function }} null : pas de WebGL 2, la liste prend le relais. */
export function scene(canvas, { finesse = 2, perdue = () => {} } = {}) {
  const g = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!g) return null;
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!fermee) perdue(); });
  let tronc, copie, bulle, fermee = false;
  try { tronc = programme(g, PLEIN, TRONC); copie = programme(g, PLEIN, COPIE); bulle = programme(g, BULLE_V, BULLE_F); } catch (e) { console.error(e); return null; }
  const plein = g.createVertexArray(), vao = g.createVertexArray(), tampon = g.createBuffer(), MAX = 400, donnees = new Float32Array(MAX * 8);
  const coins = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, coins); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  for (const v of [plein, vao]) { g.bindVertexArray(v); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); }
  g.bindBuffer(g.ARRAY_BUFFER, tampon); g.bufferData(g.ARRAY_BUFFER, donnees.byteLength, g.DYNAMIC_DRAW);
  for (const i of [0, 1]) { g.enableVertexAttribArray(i + 1); g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, 32, i * 16); g.vertexAttribDivisor(i + 1, 1); }
  const texture = (repete) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); const w = repete ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); return t; };
  const p = preparer(), fil = texture(true), b = p.fil; g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, b.n, b.n, 0, g.RGBA, g.UNSIGNED_BYTE, b.d);
  const images = texture(false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, p.images); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
  const demi = texture(false), cadre = g.createFramebuffer(); let L = 1, H = 1, l = 1, h = 1, k = finesse;
  function taille(W, HH, f = k) {
    k = f; L = canvas.width = Math.round(W * k); H = canvas.height = Math.round(HH * k); l = Math.max(1, Math.round(L / 2)); h = Math.max(1, Math.round(H / 2));
    g.bindTexture(g.TEXTURE_2D, demi); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, l, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.bindFramebuffer(g.FRAMEBUFFER, cadre); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, demi, 0);
  }
  /** liste : [x, y, rayon, présence, image (-1 : poussière), force, graine] en pixels de la page, du fond vers l'avant. */
  function dessiner({ temps, avance, calme = 0, vif = 0, fuite, liste }) {
    g.disable(g.BLEND); g.bindVertexArray(plein); g.bindFramebuffer(g.FRAMEBUFFER, cadre); g.viewport(0, 0, l, h); g.useProgram(tronc.p); g.bindTexture(g.TEXTURE_2D, fil);
    g.uniform2f(tronc.u.taille, l, h); g.uniform2f(tronc.u.fuite, fuite[0] * k / 2, h - fuite[1] * k / 2); g.uniform1f(tronc.u.temps, temps); g.uniform1f(tronc.u.avance, avance); g.uniform1f(tronc.u.calme, calme); g.uniform1f(tronc.u.vif, vif); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, L, H); g.useProgram(copie.p); g.bindTexture(g.TEXTURE_2D, demi); g.uniform2f(copie.u.taille, L, H); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    const n = Math.min(MAX, liste.length); liste.slice(-n).forEach((x, i) => { donnees.set([x[0], x[1], x[2], x[3], x[4], x[5], x[6], 0], i * 8); });
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, tampon); g.bufferSubData(g.ARRAY_BUFFER, 0, donnees, 0, n * 8);
    g.useProgram(bulle.p); g.bindTexture(g.TEXTURE_2D, images); g.uniform2f(bulle.u.taille, L / k, H / k); g.uniform1f(bulle.u.temps, temps); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n);
  }
  return { taille, dessiner, finesse: () => k, fermer: () => { fermee = true; g.getExtension("WEBGL_lose_context")?.loseContext(); } };
}
