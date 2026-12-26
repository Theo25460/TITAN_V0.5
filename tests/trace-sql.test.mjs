// N3 : le serveur juge une trace comme le site et l'application. La copie des cas communs et les bornes écrites à la main dans le SQL sont
// comparées ici à leur source ; ce qu'elles font est essayé dans sql/tests/300_trace_v2.sql.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), T = createRequire(import.meta.url)("../js/core/trace.js");

test("l'essai SQL relit les mêmes cas que le site et l'application", () => {
  const commun = JSON.parse(lire("tests/fixtures/trace-v2.json")), sql = lire("sql/tests/300_trace_v2.sql");
  assert.deepEqual(JSON.parse(sql.split("$cases$")[1]), { valides: commun.valides, refuses: commun.refuses }, "recopier les cas de tests/fixtures/trace-v2.json dans sql/tests/300_trace_v2.sql");
  assert.ok(sql.includes(`n = ${commun.valides.length + commun.refuses.length},`), "l'essai SQL compte tous les cas");
});

test("les bornes du serveur sont celles du module partagé", () => {
  const migration = lire("supabase/migrations/20270103010100_trace_v2.sql");
  assert.deepEqual(JSON.parse(migration.match(/v_bounds constant jsonb := '([^']+)'/)[1]), Object.fromEntries(Object.entries(T.COLONNES).map(([k, [, min, max]]) => [k, [min, max]])));
  for (const [quoi, n] of [["octets", T.MAX_OCTETS], ["points", T.MAX_POINTS], ["tronçons", T.MAX_TRONCONS], ["tours", T.MAX_TOURS], ["pauses", T.MAX_PAUSES]]) assert.ok(migration.includes(` ${n} `) || migration.includes(` ${n} then`), quoi);
  assert.ok(migration.includes(`in (${T.SOURCES.map((s) => `'${s}'`).join(", ")})`));
});
