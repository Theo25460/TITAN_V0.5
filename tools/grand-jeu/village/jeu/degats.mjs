// Les bâtiments que la finition visuelle a dessinés abîmés, puis ravagés (nom-N-degats.glb, eclats.mjs, « degats » de places.mjs) : au premier coup, des planches partent et le toit s'ouvre ; si l'on s'acharne, il s'effondre. Des morceaux volent jusqu'à leur place par terre. Réparer remet les pièces une à une.
// Un seul dessin de plus pour tout le village (Gravats), et seulement tant qu'il est abîmé.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { degats } from "./places.mjs"; import { ECLATS } from "./eclats.mjs"; import { FICHES } from "./batiments.mjs"; import { modele } from "./charge.mjs"; import { LIEN, LIENS, MAX, auPied, choisir, coucher, decouper, ecart, frappables, relier, tour, tours } from "./choix.mjs";
const SORTE = ["pierre", "bois", "pierre", "bois", "paille", "toile"], LIGNES = 8 + LIENS, ONDES = 5, PAS_ONDE = 0.07, CASE = [0, MAX[0], ...Array.from({ length: LIENS }, (_, i) => MAX[0] + MAX[1] + i * LIEN)], RESERVE = MAX[0] + MAX[1] + LIENS * LIEN, V3 = T.Vector3, G = 13, UN = new V3(1, 1, 1), PAS = 20, ELAN = 0.3;
export const eclats = (n, niveau) => ECLATS[FICHES[n].fichier]?.[niveau];
// de la place, au bout de la forme, pour les deux morceaux que la griffe choisira : ils s'ajoutent sans changer le nombre de dessins
function agrandir(g) {
  const n = g.attributes.position.count, k = RESERVE * 3, I = g.index.array, J = new Uint32Array(I.length + k); J.set(I); for (let i = 0; i < k; i++) J[I.length + i] = n + i; g.setIndex(new T.BufferAttribute(J, 1));
  for (const [nom, a] of Object.entries(g.attributes)) { const t = a.itemSize, B = a.isInterleavedBufferAttribute ? a.data : a, pas = B.stride || t, de = a.offset || 0, A = new B.array.constructor((n + k) * t); for (let i = 0; i < n; i++) for (let q = 0; q < t; q++) A[i * t + q] = B.array[i * pas + de + q]; if (nom === "_piece") for (let i = 0; i < k; i++) A[(n + i) * t] = 6 + CASE.findLastIndex((x) => i >= x * 3); g.setAttribute(nom, new T.BufferAttribute(A, t, a.normalized)); }
  return n;
}
export class Degats {
  // la forme se télécharge pendant qu'on lit la fiche de l'attaque : une douzaine à une quarantaine de Ko
  static async lire(n, niveau) {
    const g = await modele(`${FICHES[n].fichier}-${niveau}-degats`); g.scene.updateMatrixWorld(true); let x = null; g.scene.traverse((o) => { if (o.isMesh) x = o; }); const geo = x.geometry, a = geo.attributes.uv, U = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { U[i * 2] = a.getX(i) * 24; U[i * 2 + 1] = a.getY(i) * 24; }
    geo.setAttribute("uv", new T.BufferAttribute(U, 2)); return { geo, place: x.matrixWorld.clone() };
  }
  constructor(jeu, n, s, { geo, place }) {
    this.jeu = jeu; this.n = n; this.la = s.la; this.repos = s.la.position.clone(); this.place = place; this.E = this.E0 = eclats(n, s.niveau); this.etat = 0; this.vols = []; this.dec = new V3(); this.d = new Float32Array(LIGNES * 12); geo.computeBoundingSphere(); this.libre = agrandir(geo); this.lieux = Array(LIGNES).fill(place); this.o = new T.Mesh(geo); degats(this.o, 0); const q = this.o.userData.degats; q.c.fill(6, q.c.length - RESERVE); q.c0 = q.c.slice(); this.avec = jeu.metiers.ouvrages?.la[n]?.vit?.morceaux || []; this.poser();
    this.matieres(); // de quoi il est fait
    // le milieu de ce qui cède en premier : c'est là qu'ils frappent, et que l'on regarde
    const e1 = Math.min(...this.E.map((q) => q.etat)), P = this.E.filter((q) => q.etat === e1); this.vise = [0, 1, 2].map((k) => P.reduce((a, q) => a + q.de[k], 0) / P.length);
  }
  // les pièces à leur place par terre ; M : le chemin d'un morceau qui vole
  poser(i = -1, M) { const A = this.A ||= new T.Matrix4(); for (let k = i < 0 ? 0 : i; k < (i < 0 ? LIGNES : i + 1); k++) { A.copy(this.lieux[k]); if (M && k === i) A.premultiply(M); const e = A.elements, D = this.dec; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.d[k * 12 + r * 4 + c] = e[c * 4 + r] + (c === 3 ? D.getComponent(r) : 0); } this.tas?.toucher(); }
  // « degats » écrit une nouvelle liste de triangles à chaque fois : on la recopie toujours au même endroit de la mémoire de l'écran
  montrer(etat, refait = 0) {
    this.etat = etat; if (etat !== 2 || refait) this.onde = null; this.tas?.changer(); for (const o of [this.la, this.o, ...this.avec]) { degats(o, etat, refait, this.onde ?? null); o.traverse((x) => { const D = x.userData.degats, g = x.geometry; if (!D?.un || g.index === D.sain || g.index === x.userData.liste) return; const q = g.index, t = (x.userData.liste ||= new T.BufferAttribute(new q.array.constructor(D.sain.array.length), 1)); t.array.set(q.array); t.count = q.count; t.needsUpdate = true; g.setIndex(t); }); }
  }
  // tombe : la part de chaque matière dans ce qui cède ; toit, la plus grande ; mur : ce que l'on frappe, sous 1,60 m
  matieres() {
    degats(this.la, 0); const D = this.la.userData.degats, g = this.la.geometry, A = g.attributes.position, S = g.attributes._m, H = {}, B = {}, p = [new V3(), new V3(), new V3()]; this.tombe = { bois: 1 }; this.toit = this.mur = "bois"; if (!D?.un) return; const I = D.sain.array, M = this.la.matrixWorld, sol = this.jeu.ch.sol(this.jeu.l.sites[this.n].x, this.jeu.l.sites[this.n].z); this.la.updateWorldMatrix(true, false);
    for (let i = 0; i < D.c.length; i++) { p.forEach((v, k) => v.fromBufferAttribute(A, I[i * 3 + k]).applyMatrix4(M)); const m = SORTE[Math.floor((Math.round(S.getX(I[i * 3]) * 255) + 1) / 16)], y = p[0].y - sol; if (!m || !(D.c[i] || y < 1.6)) continue; const a = p[1].sub(p[0]).cross(p[2].sub(p[0])).length(); if (D.c[i]) H[m] = (H[m] || 0) + a; if (y < 1.6) B[m] = (B[m] || 0) + a; }
    const tout = Object.values(H).reduce((a, b) => a + b, 0), grand = (O) => Object.keys(O).sort((a, b) => O[b] - O[a])[0] || "bois"; if (tout) this.tombe = Object.fromEntries(Object.entries(H).map(([k, a]) => [k, a / tout])); this.toit = grand(H); this.mur = grand(B); if (this.mur === "toile") this.mur = "bois";
  }
  // les triangles du bâtiment, dans le village, et s'ils tombent à cet état : pour savoir ce qui n'est plus posé sur rien (ouvrages.mjs)
  tombent(etat) { const D = this.la.userData.degats, g = this.la.geometry, A = g.attributes.position, L_ = []; if (!D?.un) return L_; const I = D.sain.array, v = new V3(); this.la.updateWorldMatrix(true, false); for (let i = 0; i < D.c.length; i++) { const b = new T.Box3(); for (let k = 0; k < 3; k++) b.expandByPoint(v.fromBufferAttribute(A, I[i * 3 + k]).applyMatrix4(this.la.matrixWorld)); b.tombe = D.c[i] > 0 && D.c[i] <= etat; L_.push(b); } return L_; }
  // ce qui peut céder, pièce par pièce, dans le village
  get peut() { return (this.peut_ ||= (() => { const g = this.la.geometry, A = g.attributes.position, D = this.la.userData.degats, v = new V3(); if (!D?.un) return []; this.la.updateWorldMatrix(true, false); const P = Array.from({ length: A.count }, (_, i) => v.fromBufferAttribute(A, i).applyMatrix4(this.la.matrixWorld).toArray()), c = D.c0 || D.c, L_ = decouper(P, D.sain.array, c); return this.places(L_).length ? L_ : [...L_, ...auPied(P, D.sain.array, c, (x, z) => this.jeu.ch.sol(x, z))]; })()); }
  places(L_) { const ch = this.jeu.ch, { x0, z0, pas } = ch.d; return frappables(L_, (x, z) => ch.sol(x, z), (x, z) => ch.libre(Math.floor((x - x0) / pas), Math.floor((z - z0) / pas))); }
  // où une griffe peut frapper : [x, y, z, hauteur au-dessus du sol]
  get frappables() { return (this.fr ||= this.places(this.peut)); }
  // la griffe a touché là : ce morceau cède, puis celui qu'il portait. Le trou prévu d'avance attend l'effondrement, sauf si c'est lui que l'on frappe
  viser(ou) {
    const R = choisir(this.peut, ou); if (!R) return; this.pres = R.pres; const tous = [this.la, ...this.la.children, ...this.avec.flatMap((o) => { const L_ = []; o.traverse((x) => L_.push(x)); return L_; })].filter((x) => x.userData.degats?.un), D0 = this.la.userData.degats; for (const x of tous) { const D = x.userData.degats; D.c0 ||= D.c.slice(); }
    // le trou prévu d'avance est sous la griffe : il est mieux dessiné, on le garde, et la distance est la sienne
    const prevu = this.E0.some((q) => q.etat === 1) ? choisir(this.peut.filter((t) => D0.c0[t.t] === 1), ou) : null; if (prevu && prevu.pres < R.pres + 0.35) { this.pres = prevu.pres; this.trou = prevu.h; return; } this.choix = R; this.trou = R.h; const B = (L_) => { const m = [0, 1, 2].map((k) => L_.reduce((a, t) => a + t.m[k], 0) / L_.length); return { m, r: Math.max(...L_.map((t) => Math.hypot(...t.m.map((v, k) => v - m[k])))) + 0.1, L: new Set(L_.map((t) => t.t)) }; }; R.zones = [R.un, R.deux].map((L_) => L_.length && B(L_));
    for (const x of tous) x.userData.degats.c = x.userData.degats.c0.map((c) => (c === 1 ? 2 : c)); const Q = this.o.userData.degats; Q.c = Q.c0.map((c) => (c === 3 ? 6 : c === 4 ? 5 : c)); this.E = this.E0.map((q) => ({ ...q, etat: 2 })); this.oter(0); this.detacher(0, R.un, R.zones[0].m); if (R.deux.length) this.suite = 0.16;
  }
  // ces triangles-là quittent le bâtiment ; de loin aussi, où il est dessiné plus simplement
  oter(k) { const z = this.choix.zones[k], A = this.la.userData.degats; for (const t of z.L) A.c[t] = 1; for (const x of this.la.children) { const D = x.userData.degats, a = x.geometry?.attributes.position, v = new V3(), m = new V3(); if (!D?.un) continue; for (let i = 0; i < D.c.length; i++) if (D.c[i] === 2) { m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(v.fromBufferAttribute(a, D.sain.array[i * 3 + j])); if (m.divideScalar(3).applyMatrix4(x.matrixWorld).distanceTo(v.set(...z.m)) < z.r) D.c[i] = 1; } } }
  // et deviennent un morceau qui vole, puis reste par terre, à plat, devant le mur
  // k : 0, ce que la griffe a touché ; 1, ce qu'il portait ; à partir de 2, la chaîne qui monte vers le toit (relier)
  detacher(k, L_, milieu) {
    const z = { m: milieu }, g = this.o.geometry, S = this.la.geometry, W = this.la.matrixWorld, G_ = g.attributes, H = S.attributes, Q = this.o.userData.degats, R0 = this.la.userData.degats, I = R0.sain.array, ch = this.jeu.ch, c = new V3(...z.m), v = new V3(), N = new T.Matrix3().getNormalMatrix(W), de = this.libre + CASE[k] * 3, t0 = Q.c.length - RESERVE + CASE[k]; let e = 0.01;
    // vers où il tombe : là d'où l'on frappe, du côté où le sol est libre
    if (!k || this.cap === undefined) { const n = new V3(); for (const t of L_) { n.x += Math.abs(t.n[0]); n.z += Math.abs(t.n[2]); } const { x0, z0, pas } = ch.d, ok = (a) => { let s = 0; for (const r of [0.8, 1.1, 1.4, 1.8]) s += ch.libre(Math.floor((c.x + Math.sin(a) * r - x0) / pas), Math.floor((c.z + Math.cos(a) * r - z0) / pas)) ? 1 : 0; return s + (Math.abs(Math.sin(a)) * n.x + Math.abs(Math.cos(a)) * n.z) / (Math.hypot(n.x, n.z) || 1); }; let m = -1; for (let i = 0; i < 16; i++) { const a = i * 0.3927, s = ok(a) - Math.cos(a) * 0.05; if (s > m) { m = s; this.cap = a; } } }
    const pts = L_.flatMap((t) => t.v.map((p) => p.map((x, i) => x - z.m[i]))); for (const p of pts) e = Math.max(e, Math.hypot(...p));
    const d = new V3(Math.sin(this.cap), 0, Math.cos(this.cap)), [a, b, bas] = coucher(pts, [d.x, d.z]), R = new T.Quaternion().setFromAxisAngle(d, b).multiply(new T.Quaternion().setFromAxisAngle(new V3(d.z, 0, -d.x), a)), tour = 2 * Math.acos(Math.min(1, Math.abs(R.w))), axe = R.w < 0 ? new V3(-R.x, -R.y, -R.z) : new V3(R.x, R.y, R.z); if (tour < 1e-3) axe.set(1, 0, 0); axe.normalize();
    const l = k > 1 ? 1 + (k % 3) * 0.35 : k ? 1.5 : 1.1, w = k > 1 ? [-0.8, 0.9, 0.1, -0.4][k % 4] : k ? 0.5 : 0, X = c.x + d.x * l + d.z * w, Z = c.z + d.z * l - d.x * w, vers = [X, ch.sol(X, Z) - bas + 0.01, Z]; this.lieux[6 + k] = new T.Matrix4().compose(new V3(...vers), R, new V3(e, e, e));
    L_.forEach((t, i) => { Q.c[t0 + i] = k > 1 ? 5 : 4; Q.r[t0 + i] = R0.r[t.t]; for (let j = 0; j < 3; j++) { const q = I[t.t * 3 + j], w = de + i * 3 + j; v.fromBufferAttribute(H.position, q).applyMatrix4(W).sub(c).divideScalar(e); G_.position.setXYZ(w, v.x, v.y, v.z); v.fromBufferAttribute(H.normal, q).applyMatrix3(N).normalize(); G_.normal.setXYZ(w, v.x, v.y, v.z); G_.uv.setXY(w, H.uv.getX(q) * 24, H.uv.getY(q) * 24); for (const n of ["_t", "_m"]) for (let r = 0; r < G_[n].itemSize; r++) G_[n].setComponent(w, r, H[n].getComponent(q, r)); } });
    this.tas?.recopier(this, de, L_.length * 3); this.E.push({ piece: 6 + k, de: z.m, vers, etat: k > 1 ? 2 : 1, axe, a: -tour, rang: k > 1 ? k - 2 : undefined }); this.poser(6 + k); return true;
  }
  // un coup : le bâtiment passe à cet état, et ce qui cède vole jusqu'à terre. vite : on ne regarde pas, tout est déjà par terre
  // ou : le point frappé ; sans lui, c'est l'ordre prévu d'avance
  frapper(etat, vite, ou) {
    const av = this.etat; if (etat <= av) return []; if (ou && !av && !this.choix) this.viser(ou); const B = etat === 2 && !vite && this.trou ? this.partir() : null; this.montrer(etat); const L_ = this.E.filter((q) => q.etat > av && q.etat <= etat); if (B) L_.sort((a, b) => this.part[a.piece] - this.part[b.piece] || ecart(a.de, this.trou) - ecart(b.de, this.trou)); if (vite) { this.vols = []; this.poser(); return L_; }
    for (const q of L_) { const vy = q.pan ? ELAN : q.axe ? 1.0 + Math.random() * 0.5 : 2.6 + Math.random() * 1.6, v = { q, t: B ? -this.part[q.piece] * PAS_ONDE : 0, vy, d: this.chute(q, vy), axe: q.axe || new V3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(), a: q.axe ? q.a : (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 2.6), M: new T.Matrix4(), Q: new T.Quaternion() }; this.vols.push(v); this.voler(v); } return L_;
  }
  // dans combien de secondes ce morceau se détache
  quand(q) { return this.onde === null || this.onde === undefined ? 0 : (this.part?.[q.piece] ?? 0) * PAS_ONDE; }
  // l'effondrement gagne depuis le trou : à chaque triangle son tour, le même pour toute une planche. Rend les distances qui séparent les tours
  partir() {
    const D0 = this.la.userData.degats, v = new V3(), m = new V3(), A0 = this.la.geometry.attributes.position; D0.c0 ||= D0.c.slice(); const P0 = Array.from({ length: A0.count }, (_, i) => v.fromBufferAttribute(A0, i).applyMatrix4(this.la.matrixWorld).toArray()), I0 = D0.sain.array, parti = []; D0.c.forEach((c, t) => { if (c === 1) { const V = [0, 1, 2].map((j) => P0[I0[t * 3 + j]]); parti.push({ t, v: V, m: [0, 1, 2].map((k) => (V[0][k] + V[1][k] + V[2][k]) / 3) }); } });
    // la chaîne d'abord, du trou jusqu'au bord de ce qui s'effondre ; l'effondrement part de son dernier maillon
    const C = relier(P0, I0, D0.c, parti), n0 = (this.n0 = C.length), lien = new Map(); C.forEach((L_, k) => { const M_ = [0, 1, 2].map((j) => L_.reduce((a, t) => a + t.m[j], 0) / L_.length); for (const t of L_) { D0.c[t.t] = 2; lien.set(t.t, k); } if (this.E === this.E0) this.E = [...this.E0]; this.detacher(k + 2, L_, M_); this.trou = M_; if (!k) this.depart = M_; });
    const H = this.trou, U = new Map(), E = new Map(); for (const t of this.peut) { const e = ecart(t.m, H); if (e < (U.get(t.u) ?? Infinity)) U.set(t.u, e); } for (const t of this.peut) E.set(t.t, U.get(t.u));
    const loin = (x, D, i) => { const a = x.geometry.attributes.position, I = D.sain.array; m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(v.fromBufferAttribute(a, I[i * 3 + j])); return ecart(m.divideScalar(3).applyMatrix4(x.matrixWorld).toArray(), H); };
    const d0 = Float32Array.from(D0.c, (c, i) => (c === 2 && !lien.has(i) ? E.get(i) ?? loin(this.la, D0, i) : 0)), B = tours(d0.filter((d) => d > 0), ONDES); D0.w = Uint8Array.from(d0, (d, i) => lien.get(i) ?? n0 + tour(d, B));
    for (const o of [...this.la.children, ...this.avec]) o.traverse((x) => { const D = x.userData.degats; if (D?.un) { x.updateWorldMatrix(true, false); D.w = Uint8Array.from(D.c, (_, i) => n0 + tour(loin(x, D, i), B)); } });
    this.pans = this.pencher(lien);
    // les restes : un morceau qui vole part d'où il était ; les murs brisés, là où ils sont ; ce qui jonche le sol n'y est qu'à la fin
    const Q = this.o.userData.degats, g = this.o.geometry, a = g.attributes, I = Q.sain.array, part = (this.part = Object.fromEntries(this.E.map((q) => [q.piece, q.rang ?? n0 + tour(ecart(q.de, H), B)]))); const P = Array.from({ length: a.position.count }, (_, i) => v.fromBufferAttribute(a.position, i).applyMatrix4(this.place).toArray()), sol = (x, z) => this.jeu.ch.sol(x, z), plat = new Set(decouper(P, I, Q.c.map((c, i) => (c === 5 && !Math.round(a._piece.getX(I[i * 3])) ? 2 : 0))).filter(({ p }) => p.b[1] - sol(p.m[0], p.m[2]) < 0.7).map((t) => t.t)); Q.w = Uint8Array.from(Q.c, (_, i) => { if (plat.has(i)) return n0 + ONDES - 1; const k = Math.round(a._piece.getX(I[i * 3])); if (k) return part[k] ?? 0; m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(v.fromBufferAttribute(a.position, I[i * 3 + j])); return n0 + tour(ecart(m.divideScalar(3).applyMatrix4(this.place).toArray(), H), B); });
    this.onde = 0; this.to = 0; return B;
  }
  // les grands pans que rien ne montrait partir (l'enduit d'une façade, un versant de toit) : tant qu'il reste de la place, ils tombent en avant et se brisent par terre ; les autres partent en poussière
  // pans : [x, y, z, secondes, m², matière, et, pour celui qui tombe, où il touche terre et en combien de secondes]
  pencher(sauf) {
    const g = this.la.geometry, A = g.attributes.position, S = g.attributes._m, D = this.la.userData.degats, I = D.sain.array, M = this.la.matrixWorld, K = new Map(), v = new V3(); for (let t = 0; t < D.c.length; t++) {
      if (D.c[t] !== 2 || sauf.has(t)) continue; const V = [0, 1, 2].map((j) => v.fromBufferAttribute(A, I[t * 3 + j]).applyMatrix4(M).toArray()), m = [0, 1, 2].map((k) => (V[0][k] + V[1][k] + V[2][k]) / 3), [a, b] = [1, 2].map((j) => V[j].map((x, k) => x - V[0][k])), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = Math.hypot(...n) / 2, k = m.map((x) => Math.floor(x / 2.2)).join() + "," + D.w[t], q = K.get(k) || K.set(k, { L: [], m: [0, 0, 0], s: 0, w: D.w[t], S: {} }).get(k), nom = SORTE[Math.floor((Math.round(S.getX(I[t * 3]) * 255) + 1) / 16)] || "pierre";
      q.L.push({ t, v: V, m, n }); m.forEach((x, i) => (q.m[i] += x * s)); q.s += s; q.S[nom] = (q.S[nom] || 0) + s;
    }
    let k = this.n0 + 2; if (this.E === this.E0) this.E = [...this.E0]; return [...K.values()].filter((q) => q.s > 1).sort((a, b) => b.s - a.s).slice(0, 6).map((q) => { const m = q.m.map((x) => x / q.s), p = [...m, q.w * PAS_ONDE, q.s, Object.keys(q.S).sort((a, b) => q.S[b] - q.S[a])[0]]; if (k < 2 + LIENS && q.L.length <= LIEN) { this.detacher(k++, q.L, m); const e = this.E.at(-1); Object.assign(e, { rang: q.w, pan: 1 }); p.push(e.vers, this.chute(e, ELAN)); } return p; });
  }
  // combien de secondes met un morceau pour arriver par terre
  chute(q, vy) { return (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0.1, q.de[1] - q.vers[1]))) / G; }
  // un pan a touché terre : il n'en reste que des éclats (vague.mjs)
  briser(q) { const Q = this.o.userData.degats, t0 = Q.c.length - RESERVE + CASE[q.piece - 6]; Q.c.fill(6, t0, t0 + LIEN); if (this.etat === 2) this.montrer(2); }
  voler(v) { const { de, vers, piece } = v.q, t = Math.max(0, v.t), u = Math.min(1, t / v.d), p = new V3(de[0] + (vers[0] - de[0]) * u, u < 1 ? de[1] + v.vy * t - (G * t * t) / 2 : vers[1], de[2] + (vers[2] - de[2]) * u); v.M.compose(p, v.Q.setFromAxisAngle(v.axe, v.a * (1 - u)), UN).multiply(new T.Matrix4().makeTranslation(-vers[0], -vers[1], -vers[2])); this.poser(piece, v.M); return u >= 1; }
  // k, de 0 à 1 : où en est la réparation. Le toit que les habitants ont seulement bouché est entier : ses vieilles planches sont peintes (toits.mjs)
  refaire(k) { const q = Math.round(k * PAS) / PAS; if (q === this.q && this.etat) return; this.q = q; q >= 1 ? this.montrer(0) : this.montrer(this.etat || 2, q); }
  // le morceau du dessus, un instant après celui qui le portait
  suivre() { this.suite = 0; if (this.etat !== 1) return; this.oter(1); this.detacher(1, this.choix.deux, this.choix.zones[1].m); this.montrer(1); const q = this.E.at(-1), vy = 0.4, h = Math.max(0.1, q.de[1] - q.vers[1]), v = { q, t: 0, vy, d: (vy + Math.sqrt(vy * vy + 2 * G * h)) / G, axe: q.axe, a: q.a, M: new T.Matrix4(), Q: new T.Quaternion() }; this.vols.push(v); this.voler(v); }
  // le bâtiment est refait : le prochain coup choisira de nouveau
  oublier() { this.suite = 0; this.trou = this.depart = this.onde = null; this.cap = undefined; if (!this.choix && !this.n0 && this.E === this.E0) return; this.n0 = 0; this.choix = null; this.E = this.E0; for (const x of [this.o, this.la, ...this.la.children, ...this.avec]) x.traverse((y) => { const D = y.userData.degats; if (D?.c0) D.c = D.c0.slice(); }); }
  guerir() { this.oublier(); this.vols = []; this.poser(); this.q = null; this.montrer(0); }
  avance(dt) {
    if (this.suite && (this.suite -= dt) <= 0) this.suivre(); if (this.onde !== null && this.onde !== undefined) { this.to += dt; const k = Math.floor(this.to / PAS_ONDE); if (k > this.onde) { this.onde = k >= this.n0 + ONDES - 1 ? null : k; this.montrer(2); } } const p = this.la.position, D = this.dec; if (this.etat && (Math.abs(p.x - this.repos.x - D.x) > 1e-4 || Math.abs(p.z - this.repos.z - D.z) > 1e-4)) { D.subVectors(p, this.repos); this.poser(); for (const v of this.vols) this.voler(v); }
    if (this.vols.length) this.vols = this.vols.filter((v) => { v.t += dt; if (!this.voler(v)) return true; const [x, y, z] = v.q.vers; if (v.q.pan) this.briser(v.q); this.jeu.pou.souffler(x, y, z, { n: 3, r: 0.5, t: 0.9, v: 0.8, ton: [0.44, 0.38, 0.30] }); return false; });
  }
  fermer() { this.oublier(); this.montrer(0); this.o.geometry.dispose(); }
}
// Tous les morceaux du village en un seul dessin : une forme pour tous les bâtiments, une liste de triangles que l'on recompose quand un bâtiment change ou sort de l'image.
export class Gravats {
  constructor(jeu) { this.jeu = jeu; this.L = []; this.cone = new T.Frustum(); this.M = new T.Matrix4(); }
  // les bâtiments prêts à céder ont changé : on refait la forme commune
  fondre(L_) {
    if (L_.length === this.L.length && L_.every((c, i) => c === this.L[i])) return; this.vider(); this.L = L_; if (!L_.length) return; const { m, l } = this.jeu, N = L_.reduce((a, c) => a + c.o.geometry.attributes.position.count, 0), nb = L_.reduce((a, c) => a + c.o.userData.degats.sain.count, 0), un = L_[0].o.geometry.attributes, geo = new T.BufferGeometry(), ombre = new T.BufferGeometry(); let de = 0;
    for (const k of ["position", "normal", "uv", "_t", "_m"]) { const a = un[k], pareil = L_.every((c) => { const b = c.o.geometry.attributes[k]; return b.array.constructor === a.array.constructor && b.itemSize === a.itemSize && b.normalized === a.normalized && !b.isInterleavedBufferAttribute; }), A = new (pareil ? a.array.constructor : Float32Array)(N * a.itemSize); let i = 0; for (const c of L_) { const b = c.o.geometry.attributes[k]; if (pareil) { A.set(b.array, i); i += b.array.length; } else for (let j = 0; j < b.count; j++) for (let q = 0; q < a.itemSize; q++) A[i++] = b.getComponent(j, q); } geo.setAttribute(k, new T.BufferAttribute(A, a.itemSize, pareil && a.normalized)); }
    const O = new Float32Array(N), D = new Float32Array(L_.length * LIGNES * 12); L_.forEach((c, r) => { const p = c.o.geometry.attributes._piece; c.de = de; for (let j = 0; j < p.count; j++) O[de + j] = Math.round(p.getX(j)) + r * LIGNES; de += p.count; const d = D.subarray(r * LIGNES * 12, (r + 1) * LIGNES * 12); d.set(c.d); c.d = d; c.tas = this; const g = c.o.geometry; g.boundingSphere || g.computeBoundingSphere(); c.boule = g.boundingSphere.clone().applyMatrix4(c.place); c.boule.radius += 2; });
    geo.setAttribute("_o", new T.BufferAttribute(O, 1)); for (const k in geo.attributes) ombre.setAttribute(k, geo.attributes[k]); for (const g of [geo, ombre]) { g.setIndex(new T.BufferAttribute(new Uint32Array(nb), 1)); g.index.count = 0; } this.tex = new T.DataTexture(D, 3, L_.length * LIGNES, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; const u = { value: this.tex };
    // le dessin, et celui de son ombre : l'ombre du soleil garde tout, même ce qui est hors de l'image
    this.o = new T.Mesh(geo, L.choses(l.im, u)); this.os = new T.Mesh(ombre, this.o.material); this.os.userData.ombre = L.profondeur.choses(u); this.os.layers.set(31); for (const o of [this.o, this.os]) { o.frustumCulled = false; o.visible = false; m.scene.add(o); } m.porteurs.push(this.os); this.cle = ""; this.change = true;
  }
  // une partie de la forme d'un bâtiment a changé
  recopier(c, de, n) { if (!this.o) return; for (const k of ["position", "normal", "uv", "_t", "_m"]) { const a = this.o.geometry.attributes[k], b = c.o.geometry.attributes[k], t = a.itemSize, i = (c.de + de) * t; if (a.array.constructor === b.array.constructor && a.normalized === b.normalized) a.array.set(b.array.subarray(de * t, (de + n) * t), i); else for (let j = 0; j < n; j++) for (let q = 0; q < t; q++) a.array[i + j * t + q] = b.getComponent(de + j, q); a.addUpdateRange(i, n * t); a.needsUpdate = true; } } // pas de clearUpdateRanges : plusieurs morceaux peuvent partir dans la même image, et three.js vide la liste après l'envoi
  toucher() { this.tex.needsUpdate = true; }
  changer() { this.change = true; }
  composer(o, L_) { const I = o.geometry.index; let n = 0; for (const c of L_) { const q = c.o.geometry.index, A = q.array; for (let i = 0; i < q.count; i++) I.array[n++] = A[i] + c.de; } I.count = n; I.clearUpdateRanges(); I.addUpdateRange(0, n); I.needsUpdate = true; o.visible = n > 0; }
  avance() {
    if (!this.o) return; const c = this.jeu.m.camera; this.cone.setFromProjectionMatrix(this.M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const la = this.L.filter((q) => q.etat), vus = la.filter((q) => this.cone.intersectsSphere(q.boule)), cle = vus.map((q) => q.de).join(); if (this.change) this.composer(this.os, la); if (this.change || cle !== this.cle) this.composer(this.o, vus); this.cle = cle; this.change = false;
  }
  vider() { if (!this.o) return; const P = this.jeu.m.porteurs, i = P.indexOf(this.os); if (i >= 0) P.splice(i, 1); for (const o of [this.o, this.os]) { o.removeFromParent(); o.geometry.dispose(); } this.o.material.dispose(); this.os.userData.ombre.dispose(); this.tex.dispose(); this.o = this.os = null; }
}
