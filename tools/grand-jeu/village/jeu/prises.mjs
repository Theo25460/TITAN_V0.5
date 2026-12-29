// Prendre, porter, frapper, poser. C'est l'objet qui commande : au moment du contact il est exactement à sa place, et les mains vont le chercher là.
// Une étape de la vie peut porter des « touches » : { k : l'instant du geste (0 à 1), avant, tient, apres : comment on s'approche et on s'en va, prend | pose | frappe | va, fait }
import * as T from "../../chapitre-1/lib/three.mjs"; import { tendre, regarder, pencher, flechir } from "./bras.mjs";
const V3 = T.Vector3, A = new V3(), B = new V3(), C = new V3(), X = new V3(), Y = new V3(), Z = new V3(), P = new V3(), P2 = new V3(), S = new V3(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), Q3 = new T.Quaternion(), M = new T.Matrix4(), N = new T.Matrix4(), HAUT = new V3(0, 1, 0), UN = new V3(1, 1, 1), DEMI = new T.Quaternion(0, 1, 0, 0), TOUR = new T.Matrix4().makeRotationY(Math.PI);
export const doux = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), dev = (c, k = 1) => new V3(Math.sin(c) * k, 0, Math.cos(c) * k), gau = (c, k = 1) => new V3(Math.cos(c) * k, 0, -Math.sin(c) * k), haut = (k = 1) => new V3(0, k, 0);
// une place : le point, et où vont les axes x et y de l'objet
export const cadre = (x, y, z, ex = [1, 0, 0], ey = [0, 1, 0]) => { const a = ex.isVector3 ? ex.clone() : new V3(...ex), b = ey.isVector3 ? ey.clone() : new V3(...ey); a.normalize(); const c = a.clone().cross(b).normalize(); b.crossVectors(c, a); return new T.Matrix4().makeBasis(a, b, c).setPosition(x, y, z); };
const melange = (a, b, k, out) => { a.decompose(P, Q, S); b.decompose(P2, Q2, S); return out.compose(P.lerp(P2, k), Q.slerp(Q2, k), UN); };
// tourne l'objet pour que son axe u aille vers U, et v au mieux vers W
const orienter = (u, v, U, W, out) => { const f = (a, b) => { X.copy(a).normalize(); Z.crossVectors(X, b).normalize(); Y.crossVectors(Z, X); return new T.Matrix4().makeBasis(X, Y, Z); }; const m = f(u, v), n = f(U, W); return out.setFromRotationMatrix(n.multiply(m.transpose())); };
// où est l'objet d'après les mains de l'animation. sorte : mains (à deux mains, devant soi), R ou L (dans une main, d'aplomb), noeud (il suit une main ou une épaule), manche (tenu à deux mains le long de y)
export function naturel(p, o, out) {
  const m = p.membres, r = m.R[3].getWorldPosition(A), l = m.L[3].getWorldPosition(B), g = (c) => o[c] || [0, 0, 0]; Q.setFromAxisAngle(HAUT, p.cap); if (o.base) Q.multiply(o.base);
  if (o.sorte === "mains") { C.set((g("R")[0] + g("L")[0]) / 2, (g("R")[1] + g("L")[1]) / 2, (g("R")[2] + g("L")[2]) / 2).applyQuaternion(Q); P.copy(r).add(l).multiplyScalar(0.5); const f = (P.x - p.x) * Math.sin(p.cap) + (P.z - p.z) * Math.cos(p.cap), av = o.devant || 0.34; if (f < av) { P.x += Math.sin(p.cap) * (av - f); P.z += Math.cos(p.cap) * (av - f); } return out.compose(P.sub(C), Q, UN); }
  if (o.sorte === "R" || o.sorte === "L") { C.set(...g(o.sorte)).applyQuaternion(Q); return out.compose(P.copy(o.sorte === "R" ? r : l).sub(C), Q, UN); }
  if (o.sorte === "manche") { const s = o.bout || 1; Y.copy(s > 0 ? r : l).sub(s > 0 ? l : r).normalize(); X.set(Math.sin(p.cap), 0, Math.cos(p.cap)); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); return out.compose(P.copy(s > 0 ? l : r), Q, UN); }
  if (o.sorte === "libre") return out.copy(o.place(p.tg));
  const n = p.noeud(o.noeud || "prise_R"); n.getWorldPosition(P); n.getWorldQuaternion(Q); out.compose(P, Q, UN); return o.local ? out.multiply(o.local) : out;
}
export const poids = (t, u) => { const d = u - t.k, te = t.tient ?? 0; return d < 0 ? doux(1 + d / (t.avant ?? 0.2)) : d <= te ? 1 : doux(1 - (d - te) / (t.apres ?? 0.2)); };
export class Prises {
  constructor(sol) { this.journal = null; this.sol = sol; }
  // o : { c, i, sorte, R, L, base, fondu } ; de : d'où l'objet part, pour qu'il ne saute pas
  prendre(p, o, de = null) { o = { sorte: "mains", ...o, t: 0, de: de ? de.clone() : null, N: new T.Matrix4() }; (p.ports ||= []).push(o); return o; }
  // une chose que l'on prend à deux mains, à l'envers : on ne croise pas les bras, on la tient de l'autre côté (elle est la même des deux côtés)
  croise(p, q, m, cap = p.cap) { if (!q.R || !q.L) return false; A.set(...q.R).applyMatrix4(m); B.set(...q.L).applyMatrix4(m).sub(A); return B.x * Math.cos(cap) - B.z * Math.sin(cap) < -0.02; }
  // là où seront vraiment les mains quand on posera q, tourné vers cap
  mainsPour(p, q, m, cap, pose) { let { R, L } = q; if (pose && q.i !== null) { const o = this.port(p, q.i); if (o) { R = o.R || R; L = o.L || L; } if (R && L && this.croise(p, { R, L }, m, cap)) m = m.clone().multiply(TOUR); } return [["R", R], ["L", L]].filter((x) => x[1]).map(([c, v]) => { A.set(...v).applyMatrix4(m); return [c, A.x, A.z]; }); }
  changer(p, i, plus) { const o = this.port(p, i); if (o) { delete o.local; delete o.base; Object.assign(o, plus, { t: 0, de: o.N.clone() }); } return o; }
  lacher(p, i) { const L = p.ports || [], k = L.findIndex((o) => o.i === i); return k >= 0 ? L.splice(k, 1)[0] : null; }
  port(p, i) { return (p.ports || []).find((o) => o.i === i); }
  // u0, u1 : l'instant du geste au début et à la fin de l'image ; dt : le temps écoulé
  suivre(p, u0, u1, dt) {
    const TT = p.touches || [], O = p.ports || [], vu = p.vu, W = [], main = (c, pos, w, rot) => { const q = W.find((x) => x.c === c); if (!q) W.push({ c, pos: pos.clone(), w, rot: rot?.clone() }); else if (w > q.w) Object.assign(q, { pos: pos.clone(), w, rot: rot?.clone() }); }; if (!TT.length && !O.length && !p.tenus.some((q) => q.vise) && !p.regard) return;
    for (const t of TT) if (t.sens === undefined && u1 > t.k - (t.avant ?? 0.2)) { const q = t.prend || t.pose; t.sens = 0; if (q && q.R && q.L && !q.fixe) { const m = q.ou ? q.ou(p, u1) : q.c.ou[q.i], o = this.port(p, q.i); if (t.prend && this.croise(p, q, m)) { t.q = { ...q, i: q.i, R: q.L, L: q.R, base: DEMI }; } else if (t.pose) { const R = o?.R || q.R, L = o?.L || q.L; t.q = { ...q, i: q.i, R, L, ou: q.ou }; if (this.croise(p, t.q, m)) { const f = q.ou; t.q.ou = (a, b) => f(a, b).clone().multiply(TOUR); } } } }
    p.racine.updateWorldMatrix(true, true); let oeil = null, wo = 0; const mains = { R: p.membres.R[3].getWorldPosition(new V3()), L: p.membres.L[3].getWorldPosition(new V3()) };
    for (const o of O) {
      o.t += dt; naturel(p, o, N); const nat = o.sorte === "mains" || o.sorte === "libre" ? null : N.clone(); if (o.de) { const k = doux(o.t / (o.fondu || 0.45)); if (k < 1) { M.copy(o.de); melange(M, N.clone(), k, N); if (o.arc) N.elements[13] += o.arc * 4 * k * (1 - k); } else o.de = null; }
      if (o.sol) { P.set(...o.sol).applyMatrix4(N); const h = this.sol(P.x, P.z) + 0.012 - P.y; if (h > 0) N.elements[13] += h; }                                    // le balai ne passe pas sous terre
      let touche = o.de || o.sol ? 1 : 0, autre = null, rend = false; for (const t of TT) { const q = (t.pose && t.q) || t.pose || t.va || t.frappe; if (!q || q.i !== o.i) continue; const w = poids(t, u1); if (w <= 0) continue; touche = Math.max(touche, w); rend ||= !!t.pose; if (t.mains) autre = [t.mains, w]; melange(N.clone(), t.frappe ? this.viser(p, q, N, u1 - t.k, new T.Matrix4()) : q.ou(p, u1), w, N); if (t.arc && u1 < t.k) N.elements[13] += t.arc * 4 * w * (1 - w); }
      o.N.copy(N); o.c.mettre(o.i, N); if (o.avec) for (const [j, l] of o.avec) o.c.mettre(j, l ? M.multiplyMatrices(N, l) : N); if (!vu) continue;
      if (nat) { if (touche > 0) { M.copy(nat).invert(); N.decompose(P, Q, S); nat.decompose(P2, Q2, S); Q3.copy(Q).multiply(Q2.invert()); for (const c of o.sorte === "manche" && !rend ? ["R", "L"] : o.sorte === "noeud" && o.noeud && !o.noeud.endsWith("_R") ? [] : [o.sorte === "L" ? "L" : "R"]) { C.copy(mains[c]).applyMatrix4(M).applyMatrix4(N); if (autre?.[0][c]) C.lerp(autre[0][c](p, P2, u1), autre[1]); main(c, C, 1, autre || o.sorte === "R" || o.sorte === "L" ? null : Q3); } } if (o.aussi) for (const c of o.aussi) main(c, P.set(...o[c]).applyMatrix4(N), 1); }
      else for (const c of ["R", "L"]) if (o[c]) main(c, P.set(...o[c]).applyMatrix4(N), 1);
    }
    for (const t of TT) {
      const w = poids(t, u1), q = t.q || t.prend || t.pose || t.frappe || t.va; if (w <= 0) continue; if (q && w > wo) { wo = w; oeil = q; } if (!vu) continue;
      if (q && (t.prend || t.pose) && !this.port(p, q.i) && q.c.vus[q.i]) for (const c of ["R", "L"]) if (q[c]) main(c, P.set(...q[c]).applyMatrix4(q.c.ou[q.i]), w);
      if (t.mains) for (const c of ["R", "L"]) if (t.mains[c]) main(c, t.mains[c](p, new V3(), u1), w);
    }
    if (vu) {
      const m = p.membres; m.penche = 0; p.manque = 0; if (!p.assis && W.length) flechir(m, W, p.cap); if (W.length > 1) for (let k = 0; k < 4; k++) for (const q of k % 2 ? [...W].reverse() : W) pencher(m, q.c, q.pos, q.w * 0.22, q.rot); else for (const q of W) pencher(m, q.c, q.pos, q.w, q.rot); for (const q of W) p.manque = Math.max(p.manque, tendre(m, q.c, q.pos, q.w, q.rot) * q.w);
      if (oeil) { if (oeil.cible) oeil.cible(p, P); else P.setFromMatrixPosition(oeil.ou ? oeil.ou(p, u1) : oeil.c.ou[oeil.i]); regarder(m, P, wo * 0.8, p.cap, 0.9); }
    }
    for (const t of TT) if (!t.vu && u1 >= t.k) { t.vu = 1; this.contact(p, t); }
  }
  // l'outil au moment du coup : sa pointe est sur la cible ; ensuite il s'enfonce un peu
  viser(p, f, nat, d, out) {
    f.cible(p, C); if (d > 0 && f.enfonce) C.y -= f.enfonce * Math.min(1, d / 0.05); if (f.axe) { X.set(...f.axe); const v = f.vers(p).clone(), t = f.tenu(p).clone(), u = new V3(...f.axe), w = new V3(...f.manche); orienter(u, w, v, t, Q); if (f.deux) { orienter(u.negate(), w, v, t, Q2); nat.decompose(P, Q3, S); if (Math.abs(Q3.dot(Q2)) > Math.abs(Q3.dot(Q))) { Q.copy(Q2); P.set(-f.pointe[0], f.pointe[1], -f.pointe[2]); } else P.set(...f.pointe); } else P.set(...f.pointe); } else { nat.decompose(P, Q, S); P.set(...f.pointe); }
    f.la = P.clone(); P.applyQuaternion(Q); return out.compose(P2.copy(C).sub(P), Q, UN);
  }
  contact(p, t) {
    const q = t.q || t.prend || t.pose || t.frappe || t.va; if (this.journal && q && p.vu) {
      const r = { qui: p.nom, quoi: t.nom || p.dit || p.lieu, sorte: t.prend ? "prend" : t.pose ? "pose" : t.frappe ? "frappe" : "va", bras: +p.manque.toFixed(3) }; p.racine.updateWorldMatrix(true, true); r.ecart = 0;
      if (t.frappe) { const o = this.port(p, q.i), [c, i] = q.sur(p); r.ecart = c.distance(i, P.copy(q.la).applyMatrix4(o.N)); } else if (q.mesure) r.ecart = q.mesure(); else for (const c of ["R", "L"]) if (q[c]) r.ecart = Math.max(r.ecart, q.c.distance(q.i, p.membres[c][3].getWorldPosition(P)));
      const m0 = q.cible ? null : q.ou ? q.ou(p, t.k) : q.c.ou[q.i], ou = q.cible ? q.cible(p, P) : q.R || q.L ? P.set(...(q.R && q.L ? [0, 1, 2].map((k) => (q.R[k] + q.L[k]) / 2) : q.R || q.L)).applyMatrix4(m0) : P.setFromMatrixPosition(q.ou ? q.ou(p, t.k) : q.c.ou[q.i]), a = Math.atan2(ou.x - p.x, ou.z - p.z) - p.cap; r.face = +Math.abs(Math.atan2(Math.sin(a), Math.cos(a))).toFixed(2); r.ecart = +r.ecart.toFixed(3); r.ou = []; for (const c of ["R", "L"]) if (q[c]) { const v = new V3(...q[c]).applyMatrix4(q.ou ? q.ou(p, t.k) : q.c.ou[q.i]).sub(C.set(p.x, p.y, p.z)); r.ou.push(c + " " + [-(v.x * Math.cos(p.cap) - v.z * Math.sin(p.cap)), v.y, v.x * Math.sin(p.cap) + v.z * Math.cos(p.cap)].map((x) => x.toFixed(2)).join(" ")); } r.trace = t.preuve?.(); this.journal.push(r);
      if (!t.va && !t.sansSuite) { const [cc, i] = t.frappe ? q.sur(p) : [q.c, q.i], av = cc.ou[i].clone(), vu = cc.vus[i]; r.bouge = () => (t.pose ? true : cc.vus[i] !== vu || cc.ou[i].elements.some((e, k) => Math.abs(e - av.elements[k]) > 0.004)); }
    }
    if (t.prend) this.prendre(p, q, q.c.ou[q.i]); if (t.pose) { this.lacher(p, q.i); q.c.mettre(q.i, q.ou(p)); } t.fait?.(p);
    if (this.journal && t.preuve) { const r = this.journal.at(-1); if (r?.trace !== undefined) { const av = r.trace; r.bouge = () => t.preuve() !== av; delete r.trace; } }
  }
}
