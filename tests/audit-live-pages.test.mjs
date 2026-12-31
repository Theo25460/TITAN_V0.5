// The live audit reads titan-app.fr every morning: the addresses it expects must be the ones netlify.toml serves, or it cries for nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const audit = readFileSync("tools/audit-live.mjs", "utf8");
const redirects = readFileSync("netlify.toml", "utf8").split("[[redirects]]").slice(1).map((b) => Object.fromEntries([...b.matchAll(/^(from|to|status) = "?([^"\n]+)"?$/gm)].map((m) => [m[1], m[2]])));
const rule = (path) => redirects.find((r) => r.from === path);
const list = (name) => JSON.parse(new RegExp(`const ${name} = (\\[[^\\]]*\\]);`).exec(audit)[1]);

test("every page the live audit wants at 200 is a page of the site, never a moved address", () => {
  for (const page of [...list("APP"), ...list("PUBLIC")]) {
    assert.ok(existsSync(`${page || "index"}.html`), `/${page} : aucun fichier`);
    assert.ok(!["301", "302"].includes(rule(`/${page}`)?.status), `/${page} : netlify.toml la renvoie ailleurs`);
  }
});

test("the live audit covers Réglages and Notifications", () => {
  for (const page of ["reglages", "notifications"]) assert.ok(list("APP").includes(page), page);
});

test("the live audit checks the addresses that moved for good, with the target netlify.toml gives", () => {
  const moved = JSON.parse(/const MOVED = (\[\[[\s\S]*?\]\]);/.exec(audit)?.[1] ?? "[]");
  assert.deepEqual(moved.map(([from]) => from).sort(), ["/carriere", "/fonctions"]);
  for (const [from, to] of moved) assert.deepEqual([rule(from)?.to, rule(from)?.status], [to, "301"], from);
});
