// The public pages are generated (tools/build-public-site.mjs and tools/build-public-docs.mjs). A page edited by hand without its
// source drifts: the next rebuild silently reverts it (this happened to /service, whose help centre the generator no longer knew).
// Both generators run in a scratch copy of their inputs and every page they write must equal the committed one, byte for byte.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = new URL("..", import.meta.url).pathname;

test("regenerating the public pages changes nothing in the repository", () => {
  const dir = mkdtempSync(join(tmpdir(), "titan-public-"));
  try {
    for (const input of ["js", "tools"]) cpSync(join(ROOT, input), join(dir, input), { recursive: true });
    for (const generator of ["tools/build-public-site.mjs", "tools/build-public-docs.mjs", "tools/build-public-i18n.mjs"]) {
      execFileSync(process.execPath, [generator], { cwd: dir, stdio: "pipe" });
    }
    // The English and German pages (C2) are generated in their language folder.
    const pages = [
      ...readdirSync(dir).filter((f) => f.endsWith(".html")),
      ...["en", "de"].flatMap((lang) => readdirSync(join(dir, lang)).filter((f) => f.endsWith(".html")).map((f) => `${lang}/${f}`)),
    ];
    assert.ok(pages.length >= 25, `generators wrote ${pages.length} pages`);
    assert.ok(pages.includes("service.html"), "the help centre is generated");
    assert.equal(pages.filter((f) => /^(en|de)\//.test(f)).length, ["en", "de"].flatMap((lang) => readdirSync(join(ROOT, lang)).filter((f) => f.endsWith(".html"))).length, "every committed translated page is generated");
    for (const page of pages) {
      assert.equal(readFileSync(join(dir, page), "utf8"), readFileSync(join(ROOT, page), "utf8"), `${page} differs from its generator: edit the source, then rebuild`);
    }
    assert.equal(readFileSync(join(dir, "sitemap.xml"), "utf8"), readFileSync(join(ROOT, "sitemap.xml"), "utf8"), "sitemap.xml differs from its generator: rebuild it");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the help centre keeps its support form, ten questions, old anchors and scripts", () => {
  const html = readFileSync(join(ROOT, "service.html"), "utf8");
  assert.match(html, /<script src="\/js\/app\/assistance\.js\?v=[\d.]+" defer><\/script>/);
  assert.match(html, /id="help-categories"/);
  for (const id of ["help-bug", "help-compte", "help-titanplus", "help-donnees", "help-communaute", "help-contact"]) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /id="help-form"/);
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  assert.equal(main.match(/<details\b/g).length, 10);
  assert.equal(main.match(/data-ecrire/g).length, 1, "one way to write to the team");
});
