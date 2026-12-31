// Quel morceau d'un bâtiment cède sous la griffe : le plus proche du point frappé, puis celui qu'il porte. Rien que du calcul, sans dessin (essayé par tests/village-choix.test.mjs).
// Un bâtiment, c'est des pièces détachées (planches, bardeaux, pierres) : on ôte des pièces entières, pas des triangles au hasard. Seules celles qui tombent de toute façon quand il s'effondre (classes 1 et 2, places.mjs) peuvent céder.
export const HAUT = 2.6, MAX = [450, 250];                                                     // au-dessus de 2,6 m, aucune griffe n'arrive ; combien de triangles au plus pour le morceau frappé, et pour celui qu'il portait
const loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sur = (a, u, s, v, t) => [a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t, a[2] + u[2] * s + v[2] * t];
// le point d'un triangle le plus proche de p
export function proche(p, a, b, c) {
  const ab = moins(b, a), ac = moins(c, a), ap = moins(p, a), O = [0, 0, 0], d1 = point(ab, ap), d2 = point(ac, ap); if (d1 <= 0 && d2 <= 0) return a; const bp = moins(p, b), d3 = point(ab, bp), d4 = point(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return sur(a, ab, d1 / (d1 - d3), O, 0); const cp = moins(p, c), d5 = point(ab, cp), d6 = point(ac, cp); if (d6 >= 0 && d5 <= d6) return c; const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return sur(a, ac, d2 / (d2 - d6), O, 0);
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return sur(b, moins(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)), O, 0); const n = 1 / (va + vb + vc || 1); return sur(a, ab, vb * n, ac, vc * n);
}
// P : les sommets dans le village ; I : les triangles ; c : leur classe. Rend ce qui peut céder : { t, m : milieu, s : surface, p : sa pièce }
export function decouper(P, I, c) {
  const U = Int32Array.from(P, (_, i) => i), chef = (i) => { while (U[i] !== i) i = U[i] = U[U[i]]; return i; }, K = new Map(); P.forEach((p, i) => { const k = p.map((x) => Math.round(x * 200)).join(); K.has(k) ? (U[chef(i)] = chef(K.get(k))) : K.set(k, i); });
  for (let i = 0; i < I.length; i += 3) { U[chef(I[i])] = chef(I[i + 1]); U[chef(I[i + 2])] = chef(I[i + 1]); }
  const L = [], C = new Map(); for (let t = 0; t < c.length; t++) if (c[t] === 1 || c[t] === 2) {
    const v = [0, 1, 2].map((j) => P[I[t * 3 + j]]), a = moins(v[1], v[0]), b = moins(v[2], v[0]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], r = chef(I[t * 3]), p = C.get(r) || C.set(r, { L: [], a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9] }).get(r), q = { t, v, n, m: [0, 1, 2].map((k) => (v[0][k] + v[1][k] + v[2][k]) / 3), s: Math.hypot(...n) / 2, p };
    p.L.push(q); L.push(q); for (const w of v) for (let k = 0; k < 3; k++) { p.a[k] = Math.min(p.a[k], w[k]); p.b[k] = Math.max(p.b[k], w[k]); }
  }
  const taille = (q) => { q.m = q.a.map((x, k) => (x + q.b[k]) / 2); q.long = Math.max(...q.a.map((x, k) => q.b[k] - x)); return q; }, seul = (t) => taille({ L: [t], a: [0, 1, 2].map((k) => Math.min(...t.v.map((w) => w[k]))), b: [0, 1, 2].map((k) => Math.max(...t.v.map((w) => w[k]))) }), coupe = new Set(); c.forEach((x, t) => { if (!x) coupe.add(chef(I[t * 3])); });
  // u, ce qui part d'un bloc : une planche entière ; d'un grand mur maçonné, ses petits triangles seulement. Une pièce dont une partie doit rester debout ne se coupe pas ; une grande plaque (le fond noir d'une porte, un pan d'enduit) reste en place
  for (const [r, p] of C) { taille(p); const entier = p.long < 1.6 ? true : !coupe.has(r) && p.L.length <= 40 && p.long < 4.6; for (const t of p.L) t.u = entier ? p : seul(t); } return L.filter((t) => (t.u === t.p || t.u.long < 1.3) && !t.u.L.some((q) => q.s > 0.7));
}
// quand rien de ce qui doit tomber n'est à portée de griffe (le moulin, la tour en bois) : ce qui est posé ou cloué au pied, pièce par pièce (une croix de bois, la meule, un sac)
export function auPied(P, I, c, sol) { return decouper(P, I, c.map((x) => (x === 0 ? 2 : 0))).filter(({ u, p }) => u === p && p.long > 0.35 && p.long < 3.4 && p.L.length <= 80 && p.m[1] - sol(p.m[0], p.m[2]) < HAUT); }
const plusPres = (L, p) => { let d = Infinity, h = null, q = null; for (const t of L) { if (loin(t.m, p) - t.p.long > d) continue; const w = proche(p, ...t.v), e = loin(w, p); if (e < d) { d = e; h = w; q = t; } } return { d, h, q }; };
// autour de h : des morceaux entiers, du plus proche au plus loin, jamais une moitié de planche
function autour(L, h, max, r, r1) {
  const D = new Map(); for (const t of L) { const e = t.u.long < 1.2 ? loin(t.u.m, h) : loin(proche(h, ...t.v), h); if (e < (D.get(t.u) ?? Infinity)) D.set(t.u, e); }
  const O = [...D].sort((a, b) => a[1] - b[1]), S = []; let s = 0; for (const [u, e] of O) { if (e > r1 || (e > r && s > 0.5) || S.length + u.L.length > max) { if (S.length) break; continue; } S.push(...u.L); s += u.L.reduce((a, t) => a + t.s, 0); } return S;
}
// ou : le point frappé. pres : à quelle distance est le bord de ce qui cède ; un : le morceau frappé ; deux : celui qu'il portait, au-dessus (vide s'il ne portait rien)
export function choisir(L, ou) {
  if (!L.length) return null; const { d, h } = plusPres(L, ou), un = autour(L, h, MAX[0], 0.85, 1.5), pris = new Set(un), haut = Math.max(...un.map((t) => t.m[1])), D = L.filter((t) => !pris.has(t) && t.m[1] > Math.max(haut - 0.3, h[1] + 0.4) && Math.hypot(t.m[0] - h[0], t.m[2] - h[2]) < 1.4), s = D.length ? plusPres(D, [h[0], haut + 0.2, h[2]]) : null;
  return { pres: d, h, un, deux: s && s.d < 2.2 ? autour(D, s.h, MAX[1], 0.7, 1.2) : [] };
}
// les endroits qu'une griffe peut atteindre : [x, y, z, hauteur au-dessus du sol], les plus larges d'abord. sol(x, z) ; libre(x, z) : on peut se tenir là
export function frappables(L, sol, libre) {
  const V = L.map((t) => ({ t, y: t.m[1] - sol(t.m[0], t.m[2]) })).filter(({ y }) => y > 0.3 && y < HAUT).sort((a, b) => b.t.s - a.t.s), R = [], acces = (m) => { for (let k = 0; k < 16; k++) for (const r of [0.6, 1.0, 1.4]) if (libre(m[0] + Math.sin(k * 0.3927) * r, m[2] + Math.cos(k * 0.3927) * r)) return true; return false; };
  for (const { t, y } of V) { const g = R.find((q) => loin(q.m, t.m) < 0.9); if (g) g.s += t.s; else R.push({ m: t.m, y, s: t.s }); } return R.filter((q) => q.s > 0.25 && acces(q.m)).sort((a, b) => b.s - a.s).slice(0, 12).map((q) => [...q.m, q.y]);
}
// Du trou jusqu'à ce qui s'effondre, quand il y a du mur entre les deux : les pièces qui cèdent l'une après l'autre, de la griffe vers le toit (des croix de bois, des pierres, une plaque d'enduit d'un demi-mètre).
// c : 0 debout, 1 déjà parti, 2 va tomber ; trou : les triangles partis. Rend des listes de triangles, dans l'ordre ; vide si l'effondrement touche déjà le trou, ou si rien ne les relie
export const LIENS = 8, LIEN = 160;
const ecartBoites = (A, B) => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, A.a[k] - B.b[k], B.a[k] - A.b[k])));
// la distance entre deux pièces ; au-delà de max, celle de leurs boîtes suffit
export function espace(A, B, max = 0.5) {
  let d = ecartBoites(A, B); if (d > max) return d; const bas = d; d = Infinity; for (const [X, Y] of [[A, B], [B, A]]) { const Q = Y.L.map((q) => ({ v: q.v, m: q.m, r: Math.max(...q.v.map((v) => loin(v, q.m))) })); for (const v of (X.S ||= [...new Map(X.L.flatMap((t) => t.v.map((v) => [v.map((x) => Math.round(x * 50)).join(), v]))).values()])) { if (Math.hypot(...[0, 1, 2].map((k) => Math.max(0, Y.a[k] - v[k], v[k] - Y.b[k]))) >= d) continue; for (const q of Q) { if (loin(v, q.m) - q.r >= d) continue; d = Math.min(d, loin(proche(v, ...q.v), v)); if (d < bas + 0.03) return d; } } } return d;
}
export function relier(P, I, c, trou) {
  const noeud = (L, fin) => { const V = L.flatMap((t) => t.v), a = [0, 1, 2].map((k) => Math.min(...V.map((v) => v[k]))), b = [0, 1, 2].map((k) => Math.max(...V.map((v) => v[k]))); return { L, fin, a, b, m: a.map((x, k) => (x + b[k]) / 2), d: Infinity }; };
  const cases = (L, r) => { const C = new Map(); for (const t of L) { const k = t.m.map((x) => Math.floor(x / r)).join(); C.has(k) ? C.get(k).push(t) : C.set(k, [t]); } return [...C.values()]; }, tri = (t) => { const v = [0, 1, 2].map((j) => P[I[t * 3 + j]]); return { t, v, m: [0, 1, 2].map((k) => (v[0][k] + v[1][k] + v[2][k]) / 3) }; };
  const FIN = []; c.forEach((x, t) => { if (x === 2) FIN.push(tri(t)); }); if (!FIN.length || !trou.length) return []; const debut = cases(trou, 0.9).map((L) => noeud(L)), N = cases(FIN, 0.9).map((L) => noeud(L, true)); if (debut.some((q) => N.some((f) => espace(q, f, 0.3) < 0.3))) return [];
  const U = new Map(), seuls = []; for (const t of decouper(P, I, c.map((x) => (x === 0 ? 2 : 0)))) if (t.u === t.p) U.has(t.u) || U.set(t.u, t.u.L); else if (t.s < 0.08) seuls.push(t); for (const L of [...U.values(), ...cases(seuls, 0.55)]) if (L.length <= LIEN && L.reduce((s, t) => s + t.s, 0) > 0.02) N.push(noeud(L));
  // de proche en proche : un vide coûte cher, une pièce de plus coûte un peu
  let ici = null; for (const q of N) { q.d = Math.min(...debut.map((o) => espace(o, q))) * 6 + 0.4; } const R = new Set(N); while (R.size) { ici = null; for (const q of R) if (!ici || q.d < ici.d) ici = q; R.delete(ici); if (ici.fin) break; for (const q of R) { if (ecartBoites(ici, q) * 6 + ici.d + 0.4 >= q.d) continue; const d = ici.d + espace(ici, q) * 6 + 0.4; if (d < q.d) { q.d = d; q.av = ici; } } }
  const S = []; for (let q = ici?.fin ? ici.av : null; q; q = q.av) S.unshift(q); if (S.length > LIENS) return [];
  // l'enduit n'a pas de pièces : il s'ouvre le long du chemin, en fissure irrégulière. Ce qui y est fixé (une fenêtre et ses volets, une porte et son cadre, l'autre branche d'une croix) tombe en entier, ou reste en entier
  if (!S.length) return []; const pres = (L, m) => L.reduce((a, t) => { const p = proche(m, ...t.v), d = loin(p, m); return d < a.d ? { d, p } : a; }, { d: Infinity }).p, X = [pres(trou, S[0].m), ...S.map((q) => q.m), pres(ici.L, S.at(-1).m)], R_ = S.map((q) => (U.has(q.L[0].p) ? [...q.L] : [])), pris = new Set(S.map((q) => q.L)), hasard = (t) => (Math.sin(t * 12.9898) * 43758.5453) % 1;
  for (const t of seuls) { let d = Infinity, k = 0; for (let i = 1; i < X.length; i++) { const e = loin(proche(t.m, X[i - 1], X[i], X[i]), t.m); if (e < d) { d = e; k = Math.min(S.length - 1, i - 1); } } if (d < 0.08 + 0.2 * Math.abs(hasard(t.t)) && R_[k].length < LIEN) R_[k].push(t); }
  const reste = N.filter((o) => !o.fin && U.has(o.L[0].p) && !pris.has(o.L)); S.forEach((q, k) => { const G = [], vus = new Set(), base = R_[k].length ? [noeud(R_[k])] : [q]; for (let F_ = base; F_.length;) { const n = reste.filter((o) => !pris.has(o.L) && !vus.has(o) && loin(o.m, q.m) < 1.3 && F_.some((f) => espace(f, o, 0.06) < 0.06)); n.forEach((o) => vus.add(o)); G.push(...n); F_ = n; } if (R_[k].length + G.reduce((s, o) => s + o.L.length, 0) <= LIEN) for (const o of G) { R_[k].push(...o.L); pris.add(o.L); } });
  return R_.filter((L) => L.length);
}
// l'effondrement part du trou h : d'abord ce qui le touche, puis de proche en proche ; monter coûte un peu plus que s'étendre. M : les milieux ; rend un tour, de 0 à n - 1, pour chacun
export const ecart = (m, h) => Math.hypot(m[0] - h[0], (m[1] - h[1]) * 1.25, m[2] - h[2]);
export function tours(D, n) { const S = [...D].sort((a, b) => a - b); return Array.from({ length: n - 1 }, (_, i) => S[Math.floor((S.length * (i + 1)) / n)] ?? 0); }
export const tour = (d, B) => { let k = 0; while (k < B.length && d >= B[k]) k++; return k; };
// la pose la plus couchée d'un morceau tombé vers d (points autour de son milieu) : [bascule vers l'avant, roulis, hauteur du plus bas]
export function coucher(P, d) {
  const S = P.filter((_, i) => i % Math.ceil(P.length / 160) === 0); let R = null; for (let i = 0; i <= 16; i++) for (let j = -4; j <= 4; j++) {
    const a = i * 0.1, b = j * 0.15, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), Y = S.map(([x, y, z]) => { const f = x * d[0] + z * d[1], l = x * d[1] - z * d[0], y1 = y * ca - f * sa; return y1 * cb + l * sb; }).sort((p, q) => p - q), n = Y.length - 1, h = Y[Math.floor(n * 0.95)] - Y[Math.ceil(n * 0.05)] + Math.abs(b) * 0.05; if (!R || h < R[3]) R = [a, b, Y[Math.ceil(n * 0.05)], h]; }
  return R;
}
