// B2 SIM-18: links the registry found dead (docs/v2/b2/B2_REGISTRE_FONCTIONS.md § 5) now land where they say.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("FF-10: no link of the shared core points to the missing #maitrises section of the profile", () => {
  assert.doesNotMatch(read("js/core/progress.js"), /#maitrises\b/);
  assert.match(read("js/app/profil.js"), /id="maitrise"|id=\\?"maitrise/);
});

test("FF-10 / FF-03: the journal reads ?sport= (filter by the sport's name) and ?log= (open that session)", () => {
  const j = read("js/app/journal.js");
  assert.match(j, /params\.get\("sport"\)[^\n]*TitanSports\.label/);
  assert.match(j, /params\.get\("session"\) \|\| params\.get\("log"\)/);
});

test("FF-02: /training?mode=hub (the Android doors) opens the same import hub as ?mode=import", () => {
  assert.match(read("js/app/seance.js"), /params\.get\("mode"\) === "import" \|\| params\.get\("mode"\) === "hub"/);
});
