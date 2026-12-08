// B2 FF-13: the root _redirects is a stale copy that Netlify never serves; it says so at the top, and nothing publishes it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("the root _redirects says, first, that it is not published and where the routing lives", () => {
  const head = read("_redirects").split("\n").slice(0, 5).join("\n");
  assert.match(head, /^# NON PUBLIÉ\./);
  assert.match(head, /netlify\.toml/);
  // Comments only above the rules: Netlify reads « # » lines as comments, and the compatibility route checked by audit-public stays.
  assert.ok(read("_redirects").includes("/sports.html"));
});

test("the site publishes dist/ and the build never copies the root _redirects there", () => {
  assert.match(read("netlify.toml"), /publish = "dist"/);
  assert.doesNotMatch(read("tools/build-public.mjs"), /['"]_redirects['"]/);
});
