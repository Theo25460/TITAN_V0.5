// TXT-04 : 2 h 24, 27,1 km, 5:11 /km. Le même tableau de valeurs est vérifié dans l'application native (mobile/, formats.test.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const RACINE = new URL("..", import.meta.url).pathname;
createRequire(import.meta.url)("../js/core/format.js");
const F = globalThis.TitanFormat;
const cas = JSON.parse(readFileSync(`${RACINE}tests/fixtures/formats.json`, "utf8"));
const net = (t) => t.replace(/[\u00a0\u202f]/g, " ");

test("les nombres du Web suivent la règle commune", () => {
  for (const [v, attendu] of cas.duree) assert.equal(net(F.duration(v)), attendu, `durée ${v}`);
  for (const [v, attendu] of cas.distance) assert.equal(net(F.distance(v)), attendu, `distance ${v}`);
  for (const [km, min, attendu] of cas.allure) assert.equal(net(F.pace(km, min)), attendu, `allure ${km} km en ${min} min`);
  for (const [v, attendu] of cas.poids) assert.equal(net(F.weight(v)), attendu, `poids ${v}`);
  for (const [v, d, attendu] of cas.nombre) assert.equal(net(F.number(v, d)), attendu, `nombre ${v}`);
});

test("l'application native embarque la même copie du format", () => {
  assert.equal(readFileSync(`${RACINE}mobile/src/core/web/format.js`, "utf8"), readFileSync(`${RACINE}js/core/format.js`, "utf8"));
});
