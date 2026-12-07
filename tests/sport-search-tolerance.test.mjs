// B2 (SIM-05) — the sport search forgives one typing slip and never mixes two disciplines.
// The 42 queries measured in B1 live in docs/v2/b1/recherche-sports.json; this test pins the cases that changed.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require("../js/core/sports-catalog.js");
require("../js/core/sports.js");
const S = globalThis.TitanSports;
const ids = (q, limit = 12) => S.search(q, { limit }).map((r) => r.id);

test("a common slip finds the sport, marked as approximate", () => {
  for (const [q, id] of [["badmington", "badminton"], ["natatoin", "swimming"], ["musculaton", "muscu_gym"], ["escalde", "bouldering"]]) {
    const list = S.search(q, { limit: 12 });
    assert.ok(list.some((r) => r.id === id), `${q} → ${id}`);
    assert.ok(list.every((r) => r.approximate === true), `${q}: every result says it is approximate`);
  }
});

test("a sport found as typed is never joined by a near neighbour", () => {
  assert.deepEqual(ids("padel"), ["padel"]);
  assert.deepEqual(ids("curling"), ["curling"]);
  for (const q of ["padel", "curling", "salle", "velo", "course", "badminton"]) assert.ok(S.search(q).every((r) => !r.approximate), q);
});

test("short words are not stretched: no slip forgiven under five letters", () => {
  assert.deepEqual(ids("tenis").length > 0, true, "tenis (5 letters) may find tennis");
  assert.deepEqual(ids("vlo"), [], "vlo (3 letters) finds nothing rather than a guess");
});

test("an event name opens its sport, and nonsense stays empty", () => {
  assert.equal(ids("marathon")[0], "running");
  assert.equal(ids("semi marathon")[0], "running");
  assert.deepEqual(ids("xyzxyz"), []);
});

test("the earlier ranking is unchanged for exact queries", () => {
  assert.equal(ids("course")[0], "running");
  assert.equal(ids("velo")[0], "cycling");
  assert.equal(ids("muscu")[0], "muscu_gym");
  assert.equal(ids("bloc")[0], "bouldering");
  assert.ok(ids("paddle").includes("padel"));
});

test("B2 SIM-05 fin: « courrir » (a doubled letter) finds running through the everyday word, marked as approximate", () => {
  const list = S.search("courrir", { limit: 40 });
  assert.equal(list[0]?.id, "running");
  assert.ok(list.every((r) => r.approximate === true), "every result says it is approximate");
  assert.equal(new Set(list.map((r) => r.id)).size, list.length, "no sport twice");
  // the exact everyday word is unchanged and not approximate
  assert.deepEqual(ids("courir"), ["running", "trail"]);
  assert.ok(S.search("courir").every((r) => !r.approximate));
});

test("B1 § 10.5: the 42 queries measured in B1 give at least one sport each, except « xyzzy »", () => {
  const rows = require("../docs/v2/b1/recherche-sports.json").rows;
  assert.equal(rows.length, 42);
  const empty = rows.map((r) => r.q).filter((q) => S.search(q, { limit: 40 }).length === 0);
  assert.deepEqual(empty, ["xyzzy"]);
});

test("B1 § 6.3: the search returns up to 40 sports when that many match", () => {
  assert.ok(S.search("e", { limit: 1000 }).length > 40, "more than 40 sports match « e »");
  assert.equal(S.search("e", { limit: 40 }).length, 40, "the 40 places are filled");
});
