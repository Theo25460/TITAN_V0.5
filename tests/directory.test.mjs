// B2 SIM-01/02: « Toutes les fonctions » — one directory for both platforms, with synonyms, that hides what a closed flag hides.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const D = require("../js/core/directory.js");

test("every entry has a group, a label, a hint, synonyms and at least one platform", () => {
  const ids = new Set();
  for (const e of D.ENTRIES) {
    assert.ok(!ids.has(e.id), `duplicate ${e.id}`);
    ids.add(e.id);
    assert.ok(D.GROUPS.some((g) => g.id === e.group), e.id);
    assert.ok(e.label && e.hint && e.words.length, e.id);
    assert.ok(e.web || e.app, e.id);
  }
});

test("every website target is a page that exists in the repository", () => {
  for (const e of D.ENTRIES.filter((x) => x.web)) {
    const page = e.web.split(/[?#]/)[0].replace(/^\//, "");
    assert.ok(existsSync(new URL(`../${page}.html`, import.meta.url)), `${e.id}: ${e.web}`);
  }
});

test("the player's own words find the function (accents and case ignored)", () => {
  const first = (q) => D.search(q, "web", () => true)[0]?.id;
  assert.equal(first("boutique"), "atelier");
  assert.equal(first("stats"), "progres");
  assert.equal(first("Export"), "donnees");
  assert.equal(first("règlages"), "reglages");
  assert.equal(first("mot de passe"), "compte");
  assert.equal(first("coach"), "coaching");
  assert.equal(first("live"), "live");
  assert.deepEqual(D.search("xyzzy", "web", () => true), []);
});

test("Atelier and LIVE are spelled out in full in the directory", () => {
  assert.equal(D.ENTRIES.find((e) => e.id === "atelier").label, "Atelier — Personnalisation");
  assert.equal(D.ENTRIES.find((e) => e.id === "live").label, "LIVE — Séance en direct");
});

test("a function behind a closed flag is not listed; the same function appears once its flag is on", () => {
  const closed = D.list("web", () => false).map((e) => e.id);
  assert.ok(!closed.includes("live") && !closed.includes("sortie"));
  const open = D.list("web", (k) => k === "screens.gps").map((e) => e.id);
  assert.ok(open.includes("sortie") && !open.includes("live"));
  // Android records GPS without a flag: the outing is listed there whatever screens.gps says.
  assert.ok(D.list("app", () => false).some((e) => e.id === "sortie"));
});

test("an entry is only listed on the platform that has it", () => {
  assert.ok(!D.list("web", () => true).some((e) => e.id === "parcours"));
  assert.ok(!D.list("app", () => true).some((e) => e.id === "recours"));
});
