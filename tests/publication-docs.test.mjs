// One way to publish the site, written the same in the three sheets (audit 05, F8), and an emergency sheet that stands alone (F9).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const read = (path) => readFileSync(root + path, "utf8");
const SHEETS = ["docs/DEPLOYMENT.md", "docs/v2/e-final/e4/RELEASE_RUNBOOK.md", "docs/v2/e-final/e4/ROLLBACK_RESTORE.md"];
const gestures = (text) => /<!-- cinq-gestes -->\n([\s\S]*?)<!-- \/cinq-gestes -->/.exec(text)?.[1];

test("the three sheets describe the same five gestures", () => {
  const [first, ...others] = SHEETS.map((path) => gestures(read(path)));
  assert.ok(first, "docs/DEPLOYMENT.md holds the block");
  assert.deepEqual([...first.matchAll(/^(\d)\. /gm)].map((m) => m[1]), ["1", "2", "3", "4", "5"]);
  for (const word of ["TITAN_APPROVED_RELEASE_SHA", "expect_commit", "Publish deploy", "main"]) assert.ok(first.includes(word), word);
  others.forEach((block, i) => assert.equal(block, first, SHEETS[i + 1]));
});

test("no sheet sends the owner to publish a preview, to the upload workflow, or to something that does not exist", () => {
  for (const path of [...SHEETS, "docs/human-design-iii/PUBLICATION.md", "docs/URGENCE.md"]) {
    const text = read(path);
    assert.doesNotMatch(text, /publier le deploy de l'aperçu|session Opus|sauvegarde de l'étape 2|puis lancer « Mise en ligne \(Netlify\) »/, path);
  }
});

test("the emergency sheet answers the three questions and the ten failures, on one page, with links that lead somewhere", () => {
  const text = read("docs/URGENCE.md");
  assert.ok(text.split("\n").length <= 90, "one page");
  for (const question of ["Le site s'ouvre-t-il", "La connexion marche-t-elle", "Une séance s'enregistre-t-elle"]) assert.ok(text.includes(question), question);
  assert.equal([...text.matchAll(/^\| \d+ \|/gm)].length, 10, "ten failures");
  for (const [, target] of text.matchAll(/\]\((?!https?:)([^)#]+)/g)) assert.ok(existsSync(new URL(target, `file://${root}docs/`)), target);
  for (const host of ["app.netlify.com", "supabase.com/dashboard", "status.supabase.com", "www.netlifystatus.com", "github.com", "play.google.com/console", "resend.com"]) assert.ok(text.includes(host), host);
});
