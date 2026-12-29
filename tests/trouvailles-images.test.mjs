// Les images du carnet et du compagnon (F25) : aucun fichier de trop, le bon cadre, et un poids tenu. Elles sont calculées par tools/trouvailles-3d/ ;
// aucune n'est générée par une IA.
import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), C = require("../js/core/trouvailles.js"), K = require("../js/core/compagnon.js");
const OBJETS = new URL("../assets/atlas/trouvailles/", import.meta.url), SCENES = new URL("../assets/atlas/compagnon/", import.meta.url);
const noms = (d) => readdirSync(d).map((n) => n.replace(/\.webp$/, "")).sort(), poids = (d, n) => statSync(new URL(`${n}.webp`, d)).size;
/** Largeur et hauteur lues dans l'en-tête, avec ou sans transparence. */
const taille = (d, n) => { const b = readFileSync(new URL(`${n}.webp`, d)); return b.toString("ascii", 12, 16) === "VP8X" ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; };
const ids = C.PAGES.flatMap((p) => p.trouvailles.map((t) => t.id)), objets = noms(OBJETS), scenes = noms(SCENES);
/** Tout ce que les écrans peuvent demander au compagnon : un renard par âge et par geste, les autres par pose, l'herbe qui attend, et les paysages. */
const voulues = [
  ...K.AGES.flatMap((a) => K.GESTES.map((g) => K.image({ qui: "renard", age: a.id, geste: g.id }))), ...K.AUTRES.flatMap((a) => a.gestes.map((g) => K.image({ qui: a.id, geste: g }))),
  "attend", ...["aube", ...C.PAGES.map((p) => p.id)].map((d) => `paysage-${d}`),
];

test("aucun carré vide : chaque trouvaille, chaque pose et chaque paysage a son image", () => {
  assert.deepEqual(ids.filter((n) => !objets.includes(n)), []);
  assert.deepEqual(voulues.filter((n) => !scenes.includes(n)), []);
});

test("aucun fichier sans emploi ; chaque trouvaille a sa grande et sa petite version, et son ombre", () => {
  assert.deepEqual(objets.filter((n) => !ids.includes(n.replace(/-[op]$/, ""))), []);
  assert.deepEqual(scenes.filter((n) => !voulues.includes(n)), []);
  for (const n of objets) for (const v of ["", "-p", "-o"]) assert.ok(objets.includes(`${n.replace(/-[op]$/, "")}${v}`), `${n}${v}`);
});

test("chaque image a son cadre : les deux couches d'une scène se superposent au point près", () => {
  for (const n of objets) assert.deepEqual(taille(OBJETS, n), /-[op]$/.test(n) ? [240, 240] : [480, 480], n);
  for (const n of scenes) assert.deepEqual(taille(SCENES, n), [640, 824], n);
});

test("le poids : une page du carnet sous 130 Ko, une scène sous 100 Ko, le tout sous 6 Mo", () => {
  for (const p of C.PAGES) assert.ok(p.trouvailles.reduce((s, { id }) => s + (objets.includes(`${id}-p`) ? poids(OBJETS, `${id}-p`) : 0), 0) <= 130_000, p.id);
  for (const n of objets) assert.ok(poids(OBJETS, n) <= (n.endsWith("-o") ? 12_000 : 45_000), n);
  for (const n of scenes) assert.ok(poids(SCENES, n) <= 95_000, n);
  assert.ok([...objets.map((n) => poids(OBJETS, n)), ...scenes.map((n) => poids(SCENES, n))].reduce((s, x) => s + x, 0) <= 6_000_000);
});
