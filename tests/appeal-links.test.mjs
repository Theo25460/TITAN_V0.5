// CHEAT19: a player reaches the appeal page from the support page, itself one press away from Réglages (L1).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Réglages leads to the support page, which links to /recours", () => {
  assert.match(read("js/app/reglages.js"), /href: "\/service"/);
  assert.match(read("service.html"), /href="\/recours"/);
});

test("the support page and the appeal page stay linked and the appeal page is not indexed", () => {
  assert.match(read("service.html"), /href="\/recours"/);
  assert.match(read("recours.html"), /<meta name="robots" content="noindex/);
});
