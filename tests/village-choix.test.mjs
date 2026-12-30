// Le village du grand jeu : sous la griffe, c'est le morceau touché qui cède, puis celui qu'il portait (tools/grand-jeu/village/jeu/choix.mjs).
import test from "node:test"; import assert from "node:assert/strict";
import { HAUT, MAX, auPied, choisir, coucher, decouper, ecart, frappables, proche, relier, tour, tours } from "../tools/grand-jeu/village/jeu/choix.mjs";

// une façade de planches : x de 0 à 6, y de 0 à 3 puis un second rang de 3 à 5 ; chaque planche est une boîte de 12 triangles
function facade({ classe = () => 2 } = {}) {
  const P = [], I = [], c = [], boite = (a, b, k) => {
    const n = P.length; for (let i = 0; i < 8; i++) P.push([i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
    for (const [p, q, r, s] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) { I.push(n + p, n + q, n + r, n + p, n + r, n + s); c.push(k, k); }
  };
  for (let i = 0; i < 20; i++) { const x = i * 0.3; boite([x, 0, 0], [x + 0.28, 2.98, 0.05], classe(i, 0)); boite([x, 3, 0], [x + 0.28, 5, 0.05], classe(i, 1)); } return { P, I, c };
}
const pieces = (L) => { const S = new Set(L.map((t) => t.t)); return { S, planches: new Set(L.map((t) => Math.floor(t.t / 12))) }; };

test("le morceau frappé est le plus proche du coup, et part en planches entières", () => {
  const f = facade(), L = decouper(f.P, f.I, f.c);
  for (const x of [0.5, 3, 5.6]) {
    const ou = [x, 1.4, -0.3], R = choisir(L, ou), { S, planches } = pieces(R.un);
    assert.ok(Math.abs(R.pres - 0.3) < 0.03, `bord à ${R.pres} m`); assert.equal(S.size, planches.size * 12, "aucune planche coupée"); assert.ok(R.un.length <= MAX[0] && R.un.every((t) => Math.abs(t.m[0] - x) < 2));
  }
});
test("le second morceau est au-dessus du premier, et n'en reprend rien", () => {
  const f = facade(), R = choisir(decouper(f.P, f.I, f.c), [3, 1.4, -0.3]), un = pieces(R.un).S;
  assert.ok(R.deux.length > 0 && R.deux.length <= MAX[1]); assert.ok(R.deux.every((t) => !un.has(t.t) && t.m[1] > 2.9 && Math.abs(t.m[0] - 3) < 2));
});
test("ce qui doit rester debout ne cède jamais", () => {
  const f = facade({ classe: (i) => (i < 10 ? 0 : 2) }), R = choisir(decouper(f.P, f.I, f.c), [0.2, 1.4, -0.3]);
  assert.ok([...R.un, ...R.deux].every((t) => t.m[0] >= 3)); assert.ok(R.pres > 2.7, "et la distance rendue est la vraie"); assert.equal(choisir([], [0, 0, 0]), null);
});
test("les endroits à frapper sont à portée de griffe et accessibles", () => {
  const f = facade(), L = decouper(f.P, f.I, f.c), F = frappables(L, () => 0, () => true);
  assert.ok(F.length > 2 && F.every((q) => q.length === 4 && q[3] <= HAUT && Math.abs(q[3] - q[1]) < 1e-9)); for (const q of F) assert.ok(choisir(L, q).pres < 0.01);
  assert.deepEqual(frappables(L, () => 0, () => false), [], "aucune place libre"); assert.deepEqual(frappables(L, () => -10, () => true), [], "tout est trop haut");
});
test("le point le plus proche d'un triangle, et la pose couchée d'une planche", () => {
  const T = [[0, 0, 0], [2, 0, 0], [0, 2, 0]]; assert.deepEqual(proche([0.5, 0.5, 3], ...T).map((x) => +x.toFixed(6)), [0.5, 0.5, 0]); assert.deepEqual(proche([-1, -1, 0], ...T), [0, 0, 0]); assert.deepEqual(proche([2, 2, 0], ...T).map((x) => +x.toFixed(6)), [1, 1, 0]);
  const P = []; for (const x of [-0.5, 0.5]) for (const y of [-1.5, 0, 1.5]) for (const z of [-0.02, 0.02]) P.push([x, y, z]); const [a, , , h] = coucher(P, [0, 1]); assert.ok(a > 1.4 && h < 0.2, `bascule ${a}, épaisseur ${h}`);
});
test("rien à portée : on prend ce qui est au pied, entier, et jamais plus haut que la griffe", () => {
  const f = facade({ classe: (i, k) => (k ? 2 : 0) }), L = auPied(f.P, f.I, f.c, () => 0);
  assert.ok(L.length > 0 && L.length % 12 === 0 && L.every((t) => f.c[t.t] === 0 && t.p.m[1] < HAUT)); assert.ok(choisir(L, [3, 1, -0.3]).pres < 0.35);
});
test("l'effondrement part du trou et s'éloigne", () => {
  const h = [3, 1, 0], D = Array.from({ length: 50 }, (_, i) => ecart([3 + i * 0.1, 1, 0], h)), B = tours(D, 5), R = D.map((d) => tour(d, B));
  assert.equal(R[0], 0); assert.equal(R.at(-1), 4); assert.ok(R.every((r, i) => !i || r >= R[i - 1])); for (let k = 0; k < 5; k++) assert.equal(R.filter((r) => r === k).length, 10); assert.ok(ecart([3, 2, 0], h) > ecart([4, 1, 0], h));
});
test("entre le trou et ce qui s'effondre, des pièces cèdent de proche en proche ; rien si cela se touche déjà", () => {
  // un poteau de six caisses empilées : le trou en bas, l'effondrement en haut
  const P = [], I = [], c = []; for (let k = 0; k < 6; k++) { const n = P.length; for (let i = 0; i < 8; i++) P.push([i & 1 ? 0.5 : 0, k + (i & 2 ? 0.95 : 0), i & 4 ? 0.5 : 0]); for (const [p, q, r, s] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) { I.push(n + p, n + q, n + r, n + p, n + r, n + s); c.push(...[k === 5 ? 2 : 0, k === 5 ? 2 : 0]); } }
  const trou = decouper(P, I, c.map((_, t) => (t < 12 ? 2 : 0))), d = c.map((x, t) => (t < 12 ? 1 : x)), R = relier(P, I, d, trou), Y = R.map((L) => L.reduce((s, t) => s + t.m[1], 0) / L.length);
  assert.ok(R.length >= 2 && Y.every((y, i) => !i || y > Y[i - 1]), `hauteurs ${Y}`); const S = R.flat().map((t) => t.t); assert.equal(new Set(S).size, S.length, "aucune pièce prise deux fois"); assert.ok(S.every((t) => d[t] === 0));
  assert.deepEqual(relier(P, I, d.map((x, t) => (t >= 12 && t < 24 ? 2 : x)), trou), []);
});
