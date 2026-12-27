// N7 : le serveur juge un résumé de trace comme le site et l'application. Ce que fait le reste de la migration est essayé dans
// sql/tests/300_performance_lab.sql ; ici, la copie des cas communs et les limites écrites à la main dans le SQL.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), require = createRequire(import.meta.url);
const R = require("../js/core/resume-trace.js"), L = require("../js/core/laboratoire.js");
const commun = JSON.parse(lire("tests/fixtures/resume-trace.json")), migration = lire("supabase/migrations/20270105160100_performance_lab.sql");

test("les cas communs sont jugés de la même façon par le module partagé et par l'essai SQL", () => {
  for (const { nom, r } of commun.valides) assert.equal(R.juste(r), true, nom);
  for (const { nom, r } of commun.refuses) assert.equal(R.juste(r), false, nom);
  const sql = lire("sql/tests/300_performance_lab.sql");
  assert.deepEqual(JSON.parse(sql.split("$cases$")[1]), { valides: commun.valides, refuses: commun.refuses }, "recopier les cas de tests/fixtures/resume-trace.json dans sql/tests/300_performance_lab.sql");
  assert.ok(sql.includes(`n = ${commun.valides.length + commun.refuses.length},`), "l'essai SQL compte tous les cas");
});

test("les limites du serveur sont celles du module partagé", () => {
  assert.ok(migration.includes(`not in (${R.DUREES.map((d) => `'${d}'`).join(", ")})`), "les durées d'effort");
  assert.ok(migration.includes(`p -> 'v' <> '${R.VERSION}'::jsonb`), "la version du résumé");
  for (const [ou, n] of [["p_layout -> 'sports'))", L.MAX.sports], ["p_layout -> 'compositions')", L.MAX.compositions], ["p_layout -> 'oubliees')", L.MAX.oubliees], ["'{bilan,commentaire}', ''))", L.MAX.commentaire]])
    assert.ok(migration.includes(`${ou} > ${n}`), `${ou} : ${n}`);
  const vide = L.disposition.lire(null);
  assert.deepEqual(Object.keys(vide).sort(), ["bilan", "compositions", "oubliees", "sports", "v"], "les clés que le serveur accepte");
});
