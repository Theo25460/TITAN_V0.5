// F6 — Les nouveaux champs : la migration écrit la même liste que le catalogue hors ligne, et l'application marche avec et sans elle.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { baseline, champsAjoutes, metricCatalog } from "../tools/data/sport-metrics.mjs";
const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.window = globalThis;
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/repere", "core/progression", "sport-insights"]) require(`../js/${f}.js`);
TitanSports.ensure();
const sql = lire("supabase/migrations/20270105200100_sport_progress_fields.sql");
const enLigne = JSON.parse(lire("supabase/migrations/20261029160655_sport_metrics_260.sql").match(/jsonb_each\('(\{[\s\S]*?\})'(?:::jsonb)?\)/)[1].replaceAll("''", "'"));
const NUL = sql.match(/where s\.id in \(([^)]+)\)/)[1].match(/[a-z_]+/g);

test("la migration porte la liste de l'outil, sport par sport", () => {
  const liste = JSON.parse(`[${sql.match(/jsonb_array_elements\('\[\n([\s\S]*?)\n\]'::jsonb\)/)[1]}]`.replaceAll("''", "'"));
  assert.deepEqual(liste, champsAjoutes());
  const sports = liste.flatMap((g) => g.sports);
  assert.equal(new Set(sports).size, 93);
  assert.equal(sports.length, 93, "un sport n'est écrit qu'une fois");
});
test("avec la migration, le serveur et l'appareil demandent les mêmes champs, dans le même ordre", () => {
  const hors = metricCatalog(), ajouts = new Map(champsAjoutes().flatMap((g) => g.sports.map((id) => [id, g.fields])));
  for (const { id } of baseline) {
    const champs = [...enLigne[id]], place = champs.filter((f) => f.priority < 100).length, dernier = Math.max(0, ...champs.filter((f) => f.priority < 100).map((f) => f.priority));
    champs.splice(place, 0, ...(ajouts.get(id) || []).map((f, i) => ({ ...f, priority: dernier + i + 1, optional: true })));
    const suite = champs.map((f) => (NUL.includes(id) && f.id === "match_result" ? { ...f, options: [...f.options, "Nul"] } : f));
    assert.deepEqual(hors[id].fields, suite, id);
  }
});
test("sans la migration, rien de nouveau n'est demandé, et la réponse ne réclame jamais un champ que l'écran n'a pas", () => {
  const avant = structuredClone(SPORTS_CONFIG), NOW = new Date("2026-12-24T12:00:00Z");
  try {
    for (const id of Object.keys(SPORTS_CONFIG)) if (enLigne[id]) SPORTS_CONFIG[id].extraFields = enLigne[id];
    for (const { sports, fields } of champsAjoutes()) for (const id of sports) for (const f of fields) assert.ok(!SPORTS_CONFIG[id].extraFields.some((x) => x.id === f.id), `${id} ${f.id}`);
    for (const id of Object.keys(SPORTS_CONFIG)) {
      const log = { id: "a", client_event_id: "a", date: "2026-12-23T08:00:00Z", sport: id, val: 60, unit: "min", status: "confirmed", details: { duration: 60, extras: {} } };
      const x = TitanRepere.pour(id, [log], { now: NOW }), connus = new Set(SPORTS_CONFIG[id].extraFields.map((f) => f.id));
      for (const champ of x?.manque?.champs || []) assert.ok(connus.has(champ) || TitanRepere.CALCULES.includes(champ), `${id} : ${champ}`);
    }
  } finally { for (const id of Object.keys(avant)) SPORTS_CONFIG[id] = avant[id]; }
});
