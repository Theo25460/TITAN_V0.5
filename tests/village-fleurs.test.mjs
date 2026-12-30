// Le village du grand jeu : une fleur découpée tombe toujours avec son mur (tools/grand-jeu/village/jeu/feuilles.mjs). Le même nombre dit la matière et la part de dégâts : le 30/12, les fleurs de l'auberge restaient en l'air, sans façade.
import test from "node:test"; import assert from "node:assert/strict";
import { ciseler } from "../tools/grand-jeu/village/jeu/feuilles.mjs"; import { classe } from "../tools/grand-jeu/village/jeu/places.mjs";

const attribut = (L, n, octets) => { const A = octets ? Uint8Array.from(L, (v) => Math.round(v * 255)) : Float32Array.from(L), k = octets ? 255 : 1, o = { count: L.length / n, itemSize: n }; ["X", "Y", "Z"].slice(0, n).forEach((c, j) => { o["get" + c] = (i) => A[i * n + j] / k; o["set" + c] = (i, v) => { A[i * n + j] = octets ? Math.round(v * 255) : v; }; }); o.setXY = (i, x, y) => { o.setX(i, x); o.setY(i, y); }; o.setXYZ = (i, x, y, z) => { o.setXY(i, x, y); o.setZ(i, z); }; return o; };
// une corolle : un losange de dix centimètres, deux triangles, matière 6 (sans image), et sa classe de dégâts
const corolle = (c) => ({ isMesh: true, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }, geometry: { index: { array: [0, 1, 2, 0, 1, 3] }, attributes: { position: attribut([-0.05, 0, 0, 0.05, 0, 0, 0, 0.05, 0, 0, -0.05, 0], 3), uv: attribut(Array(8).fill(0), 2), _t: attribut(Array(12).fill(0.4), 3), _m: attribut(Array.from({ length: 4 }, () => [(Math.round((6 * 255) / 16) + c) / 255, 0]).flat(), 2, true) } } });

test("une fleur garde sa part de dégâts quand elle prend sa matière", () => {
  for (const c of [0, 1, 2, 3, 4, 5]) { const o = corolle(c), g = ciseler({ scene: { traverse: (f) => f(o) } }), m = o.geometry.attributes._m; assert.deepEqual(g.cisele, [0, 1, 0], "le losange est reconnu comme une fleur"); for (let i = 0; i < 4; i++) { assert.equal(Math.floor(m.getX(i) * 16 + 0.5), 8, "matière des fleurs"); assert.equal(classe(m.getX(i)), c, "classe " + c); } }
});
