// Les trois pièges forgés par Thaïs, et le râtelier où elle les montre. Les formes et l'image viennent de Blender (atelier/pieges.py) ; ici, comment ils bougent et comment ils brillent.
//   lanternes : des lanternes sourdes pendues à une chaîne. Les volets tombent d'un coup, la lumière jaillit.
//   clochettes : une mâchoire de fer à dents. Elle claque, les sonnailles s'affolent.
//   braises : une vasque de braises sous huit lances liées. La corde brûle, les lances s'ouvrent, la pointe rouge.
// Trois états pour chacun : posé, qui agit (autant de fois qu'on veut, même avant la fin du mouvement), usé après l'attaque. Tout tient en un seul appel de dessin, et un pour l'ombre.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Choses } from "./choses.mjs"; import { image, modele } from "./charge.mjs";
const P = Math.PI, V3 = T.Vector3, { u } = L, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), melange = (a, b, k) => a + (b - a) * k, lisse = (k) => k * k * (3 - 2 * k), hasard = (i) => (Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1;
export const NOMS = ["lanternes", "clochettes", "braises"], COPIES = 3;
// un exemplaire : « clochettes » pour le premier, « clochettes.1 » et « clochettes.2 » pour les suivants
const sorteDe = (id) => id.split(".")[0], TOUS = NOMS.flatMap((n) => Array.from({ length: COPIES }, (_, k) => (k ? n + "." + k : n)));
// des pièces de chaque sorte : [nom, combien], pour un piège, puis pour le râtelier
const SORTES = { lanternes: [["lampe_pied", 2], ["lampe_chaine", 4], ["lampe_corps", 3], ["lampe_volet", 12]], clochettes: [["mord_bati", 1], ["mord_palette", 1], ["mord_machoire", 2], ["mord_ressort", 2], ["mord_piquet", 2], ["mord_chaine", 2], ["cloche", 6]], braises: [["feu_vasque", 1], ["feu_braises", 1], ["feu_lance", 8], ["feu_lien", 1]], ratelier: [["ratelier", 1], ["lampe_corps", 1], ["lampe_volet", 4], ["cloche", 2], ["mord_machoire", 2], ["feu_lance", 3], ["mord_chaine", 1]] };
// au niveau 3, le fer est plus épais
const GROS = (n) => new T.Matrix4().makeScale(1, n > 2 ? 1.35 : 1, 1);
const Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, "YXZ"), UN = new V3(1, 1, 1), W = new V3(), mat = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new T.Matrix4().compose(W.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), UN.clone().multiplyScalar(s));
// une pièce couchée le long de x, tendue de a à b ; long : sa longueur dessinée
const tendre = (a, b, long) => { const d = new V3(...b).sub(new V3(...a)), l = d.length(); d.divideScalar(l); const z = new V3(-d.z, 0, d.x); if (z.lengthSq() < 1e-6) z.set(0, 0, 1); z.normalize(); const y = z.clone().cross(d); return new T.Matrix4().makeBasis(d.multiplyScalar(l / long), y, z).setPosition(...a); };

const V_ = /* glsl */ `attribute float _o; attribute vec4 _t; uniform highp sampler2D uPieces; uniform vec4 uE[10]; varying vec2 vU; varying vec3 vN, vR; varying vec4 vT, vE;
void main(){ int i = int(_o + .5); mat4 m = transpose(mat4(texelFetch(uPieces, ivec2(0, i), 0), texelFetch(uPieces, ivec2(1, i), 0), texelFetch(uPieces, ivec2(2, i), 0), vec4(0., 0., 0., 1.))); vec4 p = m * vec4(position, 1.); vP = p.xyz; vR = position; vN = mat3(m) * normal; vU = uv; vT = _t; vE = uE[int(_t.w * 12.75 + .5)]; gl_Position = projectionMatrix * viewMatrix * p; }`;
// vT : chaleur, vitre, braise ; vE : ce qui brille (0 éteint, 1 allumé, plus au moment où il agit), l'usure, l'éclair
const F_ = /* glsl */ `uniform sampler2D uC, uR; varying vec2 vU; varying vec3 vN, vR; varying vec4 vT, vE;
void main(){
  vec4 t = texture2D(uC, vU); vec2 r = texture2D(uR, vU).ra * 2. - 1.; vec3 V = normalize(cameraPosition - vP), ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), n = ng;
  { vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 a = cross(py, ng), b = cross(ng, px), tg = a * ux.x + b * uy.x, bt = a * ux.y + b * uy.y; float q = inversesqrt(max(dot(tg, tg), dot(bt, bt)) + 1e-12); n = normalize(ng + (tg * r.x - bt * r.y) * q * 1.15); }
  float b1 = textureLod(uBruit, vP.xz * .55 + vP.y * .43, 0.).r, suie = vE.y * smoothstep(.22, .62, b1 + .12), eclat = t.a * (1. - .75 * suie); vec3 alb = t.rgb * 1.12;
  alb = mix(alb, alb * .20 + vec3(.006), suie * (1. - vT.y) * .85);
  // forge de niveau 3 : le fer est noirci à l'huile, ses arêtes sont dorées
  float dore = vE.w * (1. - vT.y) * (1. - vT.z) * (1. - .7 * suie); alb = mix(alb, mix(alb * .62, vec3(.95, .52, .12), smoothstep(.50, .74, t.a)), dore); eclat = mix(eclat, max(eclat, .62), dore * smoothstep(.2, .5, t.a));
  float pied = smoothstep(.34, -.03, vP.y - auSol(vP.xz) + (b1 - .5) * .2); alb = mix(alb, alb * .5 + vec3(.035, .026, .016), pied * .6); float ao = 1. - .5 * pied;
  float s = ombre(vP, ng, .035), nl = max(dot(n, uSol), 0.); vec3 H = normalize(uSol + V), R = reflect(-V, n); float fr = pow(1. - max(dot(n, V), 0.), 4.), du = mix(6., 70., eclat * eclat);
  vec3 jour = uSolC * nl * s * nuage(vP.xz) + autour(n) * ao + lueur(vP, n), F0 = mix(vec3(.03), alb * 1.25 + .035, smoothstep(.12, .45, eclat)), c = alb * jour * mix(1., .72, eclat);
  c += (uSolC * s * pow(max(dot(n, H), 0.), du) * (du + 6.) * .055 + autour(R) * (.35 + .65 * smoothstep(-.3, .6, R.y)) * ao * vec3(.62, .52, .42)) * (F0 + (1. - F0) * fr * .35 * eclat) * mix(.25, 1., eclat);
  // les lampes du soir accrochent les arêtes et le poli du fer
  { float q = 0.; for (int i = 0; i < 12; i++) { vec3 f = uLampes[i].xyz - vP; float d = dot(f, f); if (uLampes[i].w > .01 && d < 160.) { f = normalize(f); q += uLampes[i].w * 30. / (30. + d) * (pow(max(dot(n, normalize(f + V)), 0.), 9.) + .30 * max(dot(n, f), 0.)); } } c += vec3(1., .66, .30) * min(q, 1.3) * (.035 + .20 * smoothstep(.36, .60, t.a) + .55 * smoothstep(.60, .85, t.a)) * (1. - .7 * suie) * (1. - vT.y) * (1. - vT.z) * smoothstep(.12, .40, t.a); }
  // le fer rouge : du sombre à l'orange, puis au jaune
  float bat = .86 + .14 * sin(uTemps * 5.3 + vP.x * 2.7) * sin(uTemps * 3.1 + vP.z * 3.9), chaud = vT.x * max(0., vE.x * 1.25 - .40) * (1. - vT.z) * (.72 + .4 * t.a);
  vec3 rouge = vec3(2.9, .52, .07) * smoothstep(.10, .85, chaud) + vec3(.9, 1.0, .28) * smoothstep(.75, 1.7, chaud); c = mix(c, c * .35, smoothstep(.1, .5, chaud) * .8) + rouge * bat;
  // les braises : noires dessus, le feu dans les fentes, des coins déjà éteints, la cendre au bord ; à la fin, il ne reste qu'elle
  if (vT.z > .02) { float fente = smoothstep(.05, .30, dot(t.rgb, vec3(.33))), souffle = textureLod(uBruit, vP.xz * .42 + vec2(uTemps * .021, -uTemps * .013), 0.).r, coin = textureLod(uBruit, vP.xz * .31 + 7.3, 0.).r, froid = max(smoothstep(.50, .74, length(vR.xz) + (b1 - .5) * .42), smoothstep(.50, .40, coin)), f = vE.x * (.35 + 1.5 * smoothstep(.34, .62, souffle)) * (1. - .93 * froid); vec3 br = mix(vec3(.55, .055, .008), vec3(2.7, .72, .09), smoothstep(.2, 2.0, fente * f)) * (fente * 1.1 + .16) * f; vec3 cendre = mix(vec3(.030), vec3(.20, .185, .17), smoothstep(.25, .85, b1 * .75 + fente * .35)) * jour; c = mix(c, mix(mix(vec3(.02), alb, .4) * jour * .6 * (1. - .75 * fente) + br, cendre, max(smoothstep(.1, .8, vE.y), froid * smoothstep(.36, .62, b1 + fente * .12) * .85)), vT.z); }
  // la vitre : la flamme est au milieu, le verre est ambré ; éteinte, elle est noire de suie
  if (vT.y > .02) { float fl = .90 + .10 * sin(uTemps * 11. + vP.x * 9.) * sin(uTemps * 7.3 + vP.z * 5.), y = vR.y + .66, k = exp(-(vR.x * vR.x * step(abs(vR.x), .1499) + vR.z * vR.z * step(abs(vR.z), .1499)) * 60. - y * y * 26.); vec3 lu = mix(vec3(.80, .30, .05), vec3(3.0, 1.9, .75), k) * fl; c = mix(c, mix(alb * .5 * jour + lu * vE.x, vec3(.018, .014, .012) + vec3(.10) * fr, vE.y * .92), vT.y); }
  c += alb * vec3(1., .62, .25) * vE.z * 1.1;                                                // l'éclair, quand il agit
  gPale = min(gPale, 1. - .85 * clamp(max(max(vT.y, vT.z), chaud) * vE.x, 0., 1.)); gl_FragColor = vec4(finir(c), 1.);
}`;

// un moule tout fait, pour Choses (choses.mjs) : les pièces du modèle, recopiées autant de fois qu'il en faut
function moule(G, L_) {
  const m = { P: [], N: [], UV: [], T: [], O: [], I: [], J: [], debut: [], debutJ: [], n: -1 };
  for (const [nom, sorte] of L_) { m.n++; m.debut.push(m.I.length); m.debutJ.push(m.J.length); for (const [pre, ou] of [["p_", "I"], ["l_", "J"]]) { const g = G[pre + nom]; if (!g) continue; const b = m.P.length / 3; for (let i = 0; i < g.P.length; i++) m.P.push(g.P[i]); for (let i = 0; i < g.N.length; i++) m.N.push(g.N[i]); for (let i = 0; i < g.UV.length; i++) m.UV.push(g.UV[i]); for (let i = 0; i < g.P.length / 3; i++) { m.T.push(g.C[i * 4] * 255, g.C[i * 4 + 1] * 255, g.C[i * 4 + 2] * 255, sorte * 20); m.O.push(m.n); } for (const i of g.I) m[ou].push(b + i); } }
  m.geo = () => { const g = new T.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); A("position", m.P, 3); A("normal", m.N, 3); A("uv", m.UV, 2); A("_o", m.O, 1); g.setAttribute("_t", new T.BufferAttribute(Uint8Array.from(m.T, Math.round), 4, true)); g.setIndex(m.I); return g; }; return m;
}
const lire = (g) => { const R = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; let n = o; while (n && !/^[pl]_/.test(n.name)) n = n.parent; if (!n) return; const a = o.geometry.attributes, k = a.position.count, q = { P: new Float32Array(k * 3), N: new Float32Array(k * 3), UV: new Float32Array(k * 2), C: new Float32Array(k * 4), I: o.geometry.index.array }, c = a.color; for (let i = 0; i < k; i++) { W.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld).toArray(q.P, i * 3); W.fromBufferAttribute(a.normal, i).transformDirection(o.matrixWorld).toArray(q.N, i * 3); q.UV[i * 2] = a.uv.getX(i); q.UV[i * 2 + 1] = a.uv.getY(i); if (c) for (let j = 0; j < 3; j++) q.C[i * 4 + j] = c.getComponent(i, j); } R[n.name] = q; }); return R; };

// ------------------------------------------------------------------ les mesures
const PIED = { x: 0.42, y: 2.35 }, CH = { lampe: 0.99, mord: 0.66 }, Y0 = -0.86;                       // la crosse, la longueur des bouts de chaîne, le bas d'une lanterne
const HY = 0.115, SERRE = 1.36, OUVRE = 0.09, PIVOT = [0.85, 0.50], REPOS = -0.50, JETE = 0.95;          // la charnière des mâchoires et leurs deux angles ; le pivot des lances et les leurs
export class PiegesForges {
  // m : le moteur ; sol(x, z) : la hauteur du sol ; lieux : { lanternes: { x, z, l }, clochettes: …, braises: … } ; ratelier : { x, z, a }
  constructor(m, sol, lieux, ratelier = null) { this.m = m; this.sol = sol; this.maisons = lieux; this.lieux = { ...lieux }; this.places = []; this.rat = ratelier; this.la = {}; this.etat = Object.fromEntries(TOUS.map((n) => [n, this.neuf()])); this.uE = u(Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, 0))); this.forge = 1; this.sale = true; }
  // le niveau de la forge : au 1, le râtelier montre les lanternes et les clochettes ; au 2, les braises aussi ; au 3, tout est renforcé et doré
  niveau(n) { if (n === this.forge) return; this.forge = n; this.expose = false; this.sale = true; }
  neuf() { return { arme: 0, o: 0, v: 0, tient: 0, t: 99, choc: 0, use: 0, lie: 1, lum: 0.3 }; }
  async charger() { return (this.promis ||= (async () => {
    const [g, c, r] = await Promise.all([modele("pieges"), image("pieges", { boucle: false }), image("pieges-r", { boucle: false })]), L_ = [], I = (this.I = {}); [...TOUS, "ratelier"].forEach((n, s) => { I[n] = {}; for (const [p, k] of SORTES[sorteDe(n)]) I[n][p] = Array.from({ length: k }, () => L_.push([p, s]) - 1); });
    const ch = (this.c = new Choses(this.m, {}, moule(lire(g), L_))), uPieces = ch.o.material.uniforms.uPieces; ch.o.material.dispose(); ch.o.material = L.matiere(V_, F_, { uC: u(c), uR: u(r), uPieces, uE: this.uE }, {}, { side: T.DoubleSide }); this.sale = true; this.dessiner(true); return this;
  })()); }
  // où va chacun : le premier de chaque sorte à sa place ; un exemplaire de plus prend une place libre parmi les trois. Dans l'ordre de noms : { n, id, x, z }
  placer(noms) {
    const M = this.maisons, premiers = new Set(noms), libres = Object.keys(M).filter((n) => !premiers.has(n)), vus = {}, R = [];
    for (const n of noms) { const k = vus[n] || 0, ou = k ? libres.shift() : n; if (!M[n] || !ou || k >= COPIES) continue; vus[n] = k + 1; R.push({ n, id: k ? n + "." + k : n, x: M[ou].x, z: M[ou].z }); } return R;
  }
  // quels pièges sont au sol : chacun séparément, et plusieurs fois le même si on l'a acheté plusieurs fois. Rien d'autre n'est dessiné
  poser(noms = NOMS) { this.places = this.placer(noms); for (const p of this.places) this.lieux[p.id] = { ...this.maisons[p.n], x: p.x, z: p.z }; for (const n of TOUS) { const oui = this.places.some((p) => p.id === n); if (oui && !this.la[n]) this.etat[n] = this.neuf(); if (!oui && this.la[n] && this.c) this.c.cacher(...Object.values(this.I[n]).flat()); this.la[n] = oui; } this.sale = true; return this.charger(); }
  exposer(oui = true, vite = true) { if (oui && !this.montre) this.pousse = vite ? 1 : 0; this.expose = false; if (!oui && this.montre && this.c) this.c.cacher(...Object.values(this.I.ratelier).flat()); this.montre = oui; this.sale = true; return oui ? this.charger() : null; }
  ranger(n) { for (const q of n ? [n] : TOUS) { this.etat[q] = this.neuf(); } this.sale = true; }
  armer(n) { this.etat[n].arme = 1; this.sale = true; }
  // on peut le rappeler à tout moment : il repart d'où il est
  agir(n) { const e = this.etat[n]; e.arme = 1; e.use = 0; e.but = 1; e.t = 0; e.choc = 1; e.lie = 0; e.fois = (e.fois || 0) + 1; e.v = Math.max(e.v, 9); e.tient = { lanternes: 1.05, clochettes: 0.95, braises: 1.05 }[sorteDe(n)]; this.sale = true; }
  user(n) { const e = this.etat[n]; e.but = 0; e.tient = 0; e.use = Math.max(e.use, 1e-3); e.arme = 0; e.vaUser = 1; this.sale = true; }
  // le temps qui passe
  avance(dt) {
    let vif = this.sale; if (this.montre && this.c && this.pousse < 1) { this.pousse = Math.min(1, this.pousse + dt / 0.9); this.expose = false; vif = true; } for (const n of TOUS) if (this.la[n]) { const e = this.etat[n]; if (this.temps(n, e, dt)) vif = true; } if (!vif) return; this.sale = false; this.dessiner();
  }
  temps(n, e, dt) {
    const lum = e.vaUser ? 0 : e.t < 1.5 ? 1 + 0.9 * Math.exp(-e.t * 2.6) : e.arme ? 0.85 : 0.34, d = Math.abs(lum - e.lum); e.lum += (lum - e.lum) * Math.min(1, dt * (e.t < 0.2 ? 30 : 4)); e.t += dt; e.choc *= Math.exp(-dt * 1.5); if (e.vaUser && e.use < 1) e.use = Math.min(1, e.use + dt / 0.9);
    if (e.tient > 0 && (e.tient -= dt) <= 0) e.but = 0; const vite = e.but ? [2600, 46] : [16, 7.2]; for (let r = dt; r > 0; r -= 1 / 240) { const h = Math.min(r, 1 / 240); e.v += ((e.but || 0) - e.o) * vite[0] * h - e.v * vite[1] * h; e.o += e.v * h; if (e.o > 1 && sorteDe(n) === "clochettes") { e.o = 1; e.v *= -0.32; } if (e.o < 0) { e.o = 0; e.v = 0; } }
    return d > 0.002 || e.choc > 0.004 || Math.abs(e.v) > 0.002 || (e.vaUser && e.use < 1) || e.o > 0.002;
  }
  dessiner(tout) {
    if (!this.c) return; TOUS.forEach((n, i) => { const e = this.etat[n]; this.uE.value[i].set(e.lum, lisse(e.use), Math.max(0, 1 - e.t / 0.22) * (e.fois ? 1 : 0), this.forge > 2 ? 1 : 0); if (this.la[n]) this["d_" + sorteDe(n)](e, this.lieux[n], this.I[n], n); }); if (this.montre && this.rat && (tout || !this.expose)) { this.expose = true; this.uE.value[9].set(0.5, 0, 0, this.forge > 2 ? 1 : 0); this.d_ratelier(this.rat, this.I.ratelier); }
  }
  // une lanterne et ses quatre volets ; M : là où elle pend ; o : ouverts de combien (en radians)
  lanterne(M, corps, volets, o) { this.c.mettre(corps, M); for (let j = 0; j < 4; j++) this.c.mettre(volets[j], M.clone().multiply(mat(0, 0, 0, (j * P) / 2)).multiply(mat(0, Y0 + 0.022, -0.185, 0, -(typeof o === "function" ? o(j) : o)))); }
  d_lanternes(e, q, I, id) {
    const { c } = this, S = (x) => this.sol(x, q.z), use = lisse(e.use), y = (S(q.x - q.l) + S(q.x + q.l)) / 2, X = q.l - PIED.x; c.mettre(I.lampe_pied[0], mat(q.x - q.l, S(q.x - q.l), q.z)); c.mettre(I.lampe_pied[1], mat(q.x + q.l, S(q.x + q.l), q.z, P, 0, 0.05 * use));
    // la chaîne : cinq points. Elle balance quand il agit, un peu de travers une fois usée
    const bal = (i, f) => Math.sin(e.t * f + i * 1.3) * e.choc, N = [[-X, 0, 0], [-X * 0.518, -0.43, 0], [0, -0.585, 0], [X * 0.518, -0.43, 0], [X, 0, 0]].map(([a, b, d], i) => { const lib = i % 4 ? 1 : 0; return [q.x + a + (lib ? 0.05 * bal(i, 5.1) : 0), y + PIED.y + b + (lib ? 0.05 * bal(i + 2, 8.3) + 0.10 * use * (i === 3 ? 1.7 : i === 1 ? -0.6 : 0.2) : 0), q.z + d + (lib ? (0.22 + 0.06 * i) * bal(i, 4.1) : 0)]; });
    for (let i = 0; i < 4; i++) c.mettre(I.lampe_chaine[i], tendre(N[i], N[i + 1], CH.lampe));
    for (let i = 0; i < 3; i++) {
      const p = N[i + 1], a = [0.25, -0.12, 0.38][i], tombe = i === 2 ? use : 0, V = I.lampe_volet.slice(i * 4, i * 4 + 4), M = tombe > 0.02 ? (() => { const k = Math.min(1, tombe * 1.6), sol = this.sol(p[0] + 0.25, q.z - 0.5); return mat(melange(p[0], p[0] + 0.62, k), melange(p[1] - 0.02, sol + 0.20, k * k), melange(p[2], q.z - 0.42, k), a + 0.5 * k, 0.1 * k, 1.47 * k); })() : mat(p[0], p[1] - 0.02, p[2], a, 0.30 * bal(i + 0.8, 4.1) + 0.05 * use, 0.16 * bal(i + 3, 5.1) + 0.10 * use * (i - 0.4));
      ((this.flammes ||= {})[id] ||= [])[i] = new V3(0, -0.64, 0).applyMatrix4(M).toArray(); this.lanterne(M, I.lampe_corps[i], V, (j) => melange(0.05 + 0.12 * e.arme + 2.18 * Math.max(0, e.o - 0.04 * j) + 0.10 * Math.sin(e.t * 17 + j * 2) * e.choc * (e.o > 0.5 ? 1 : 0), [0.10, 1.15, 2.25, 0.5][(j + i) % 4], use));
    }
  }
  d_clochettes(e, q, I) {
    const { c } = this, y = this.sol(q.x, q.z) + 0.03, use = lisse(e.use), o = e.o, B = mat(q.x, y, q.z, 0.10); c.mettre(I.mord_bati[0], B); c.mettre(I.mord_palette[0], B.clone().multiply(mat(0, 0.10 - 0.045 * borne(o * 3), 0, 0.3, 0.12 * use)));
    const f = OUVRE + (SERRE - OUVRE) * o, F = [melange(f, 1.30, use), melange(f, 0.42, use)]; for (const k of [0, 1]) c.mettre(I.mord_machoire[k], B.clone().multiply(mat(0, HY, 0, k * P, -F[k], use * (k ? -0.05 : 0.07))).multiply(GROS(this.forge))); for (const k of [0, 1]) c.mettre(I.mord_ressort[k], B.clone().multiply(mat((k ? 1 : -1) * 1.66, 0.085, 0, k * P, 0, 0.06 + 0.34 * melange(o, 0.8 - k * 0.5, use))));
    for (const k of [0, 1]) {
      const s = k ? 1 : -1, x = q.x + s * 1.95, z = q.z + 0.62, h = this.sol(x, z), pe = (k ? 0.16 : -0.05) * use * -s, A = mat(x, h, z, s * 0.16, -0.05 * e.choc * Math.sin(e.t * 23), pe + 0.03 * e.choc * Math.sin(e.t * 19 + k)); c.mettre(I.mord_piquet[k], A); const p = new V3(0, 0.45, 0).applyMatrix4(A), b = new V3(s * 1.62, 0.10, 0).applyMatrix4(B); c.mettre(I.mord_chaine[k], tendre([p.x, p.y, p.z - 0.05], b.toArray(), CH.mord));
      for (let j = 0; j < 3; j++) { const i = I.cloche[k * 3 + j], g = [0.74, 1, 0.74][j], w = [9.4, 7.6, 10.2][j], t = e.t; if (k && j === 2 && use > 0.02) { const m = Math.min(1, use * 1.6), X = melange(x + 0.44, x + 0.30, m), Z = melange(z, z - 0.72, m); c.mettre(i, mat(X, melange(h + 1.19, this.sol(X, Z) + 0.115, m * m), Z, 0.7 * m, 1.62 * m, 0, g)); continue; } c.mettre(i, A.clone().multiply(mat([-0.44, 0, 0.44][j], [1.19, 1.31, 1.19][j], 0, 0.2 - 0.3 * j, 0.95 * Math.sin(t * w + j) * e.choc, 0.75 * Math.sin(t * w * 0.83 + j * 2 + k) * e.choc, g))); }
    }
  }
  d_braises(e, q, I) {
    const { c } = this, y = this.sol(q.x, q.z) + 0.03, use = lisse(e.use), B = mat(q.x, y, q.z, 0.2, 0, 0.0); c.mettre(I.feu_vasque[0], B); const saute = e.choc * Math.max(0, Math.sin(Math.min(e.t * 9, P))) * 0.06; c.mettre(I.feu_braises[0], B.clone().multiply(mat(0, saute - 0.05 * use, 0)));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * P, h = hasard(k + 1), o = e.o, vib = 0.05 * Math.sin(e.t * 46 + k * 2.1) * Math.exp(-e.t * 7) * (e.fois ? 1 : 0), r = REPOS - (k % 2) * 0.035 + (JETE + 0.10 * h - REPOS) * o + vib, fin = [1.72, 0.55, 1.80, 1.45, 1.76, -0.12, 1.66, 1.83][k]; c.mettre(I.feu_lance[k], B.clone().multiply(mat(Math.cos(a) * PIVOT[0], PIVOT[1], Math.sin(a) * PIVOT[0], P / 2 - a, melange(r, fin, use), use * 0.22 * h))); }
    // la corde qui tient les lances : elle brûle la première fois, et ne revient qu'avec un piège neuf
    if (e.lie && !e.vaUser) c.mettre(I.feu_lien[0], B.clone().multiply(mat(0, 1.29, 0, 0.3, 0.02))); else c.cacher(I.feu_lien[0]);
  }
  // le râtelier : une lanterne à la première place, la mâchoire et ses clochettes au milieu, trois lances à droite, dans l'ordre des prix
  d_ratelier({ x, z, a = 0 }, I) {
    const { c } = this, k = this.pousse, R = mat(x, this.sol(x, z), z, a, 0, 0, 0.05 + 0.95 * k * k * (3 - 2 * k)), la = (...m) => R.clone().multiply(mat(...m)); c.mettre(I.ratelier[0], R); this.lanterne(la(0.68, 1.835, -0.13, 0.2, 0, 0, 0.92), I.lampe_corps[0], I.lampe_volet, (j) => (j ? 0.03 : 1.9)); c.mettre(I.mord_machoire[0], la(-0.02, 0.62, -0.13, 0, -P / 2 + 0.06, 0, 0.56)); c.mettre(I.mord_machoire[1], la(-0.02, 0.60, -0.13, P, P / 2 + 0.06, 0, 0.56)); c.mettre(I.cloche[0], la(-0.02, 1.775, -0.13, 0.1, 0, 0, 0.9)); c.mettre(I.cloche[1], la(-0.36, 1.775, -0.13, -0.2, 0, 0.04, 0.7)); c.mettre(I.mord_chaine[0], tendre(new V3(0.50, 0.17, -0.30).applyMatrix4(R).toArray(), new V3(0.98, 0.17, -0.16).applyMatrix4(R).toArray(), CH.mord)); [-0.62, -0.80, -0.97].forEach((X, i) => (this.forge < 2 ? c.cacher(I.feu_lance[i]) : c.mettre(I.feu_lance[i], la(X, 0.26, -0.26 + 0.02 * i, 0.1 * i, 0.12, 0.02 * (i - 1)))));
  }
  // les halos du soir : un par lanterne, quelques-uns sur les braises
  halos(n, L_, k) { const e = this.etat[n], q = this.lieux[n], f = Math.min(1.6, e.lum) * (1 - lisse(e.use)) * k; if (f < 0.02) return; if (sorteDe(n) === "braises") { const y = this.sol(q.x, q.z) + 0.58; for (let i = 0; i < 4; i++) L_.push([q.x + Math.cos(i * 2.4) * (0.1 + 0.12 * i), y, q.z + Math.sin(i * 2.4) * (0.1 + 0.12 * i), 0.55 * f]); return; } for (const p of this.flammes?.[n] || []) L_.push([...p, (0.25 + 0.55 * borne(e.o)) * f]); }
  // les triangles de chaque piège, de près et de loin (pour les mesures)
  poids() { const { debut, debutJ, moule: M } = this.c, D = [...debut.slice(0, this.c.n), M.I.length], J = [...debutJ.slice(0, this.c.n), M.J.length]; return Object.fromEntries(Object.entries(this.I).map(([n, q]) => [n, Object.values(q).flat().reduce(([a, b], i) => [a + (D[i + 1] - D[i]) / 3, b + (J[i + 1] - J[i]) / 3], [0, 0])])); }
  fermer() { this.c?.fermer(); this.c = null; }
}
