// /css and /js are served with a seven-day browser cache (netlify.toml). A page must therefore never address a first-party stylesheet or
// script by a hand-written key alone: nine deployments of the Programme redesign changed css/ascension.css and css/ascension-app.css while
// their ?v= keys stayed the same, so a returning visitor saw the new pages drawn with the old styles. The build stamps each address with a
// digest of the file; this test builds the site and proves it, and proves the digest follows the bytes.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const ROOT = new URL("..", import.meta.url).pathname;
execFileSync(process.execPath, ["tools/build-public.mjs"], { cwd: ROOT, stdio: "ignore" });
const pages = readdirSync(ROOT + "dist").filter(f => f.endsWith(".html"));
const digest = path => createHash("sha256").update(readFileSync(ROOT + "dist/" + path.replace(/^\.?\//, ""))).digest("hex").slice(0, 12);

test("every first-party stylesheet and script of every built page is addressed by a digest of its bytes", () => {
  let checked = 0;
  for (const page of pages) {
    const html = readFileSync(ROOT + "dist/" + page, "utf8");
    const refs = [...html.matchAll(/<link\b[^>]*\shref="(\.?\/css\/[^"#?]+\.css(?:\?[^"#]*)?)"/g), ...html.matchAll(/<script\b[^>]*\ssrc="(\.?\/js\/(?!vendor\/)[^"#]+)"/g)].map(m => m[1]);
    for (const url of refs) {
      const [path, query = ""] = url.split("?");
      const rev = new URLSearchParams(query).get("rev");
      assert.equal(rev, digest(path), `${page}: ${url} must carry rev=<digest of ${path}>`);
      checked++;
    }
  }
  assert.ok(checked > 400, `only ${checked} references were checked`);
});

// Code and stylesheets request first-party files too, and those requests hit the same seven-day cache: a script added at runtime
// (assistance.js loads config.js, moment.js the beacon that lights up, play-store.js its sheet), a worker (seance.js starts the GPX worker, which
// importScripts the parser) and a CSS @import (design-system.css imports fonts.css). Before the build stamped them, each kept a stale copy
// for a week after a deployment, the incident class this file exists for.
const distFiles = (dir, ext) => readdirSync(ROOT + "dist/" + dir, { recursive: true }).map(String).filter(f => f.endsWith(ext)).map(f => `${dir}/${f.split("\\").join("/")}`);
const RUNTIME_LITERAL = /(['"])(\.?\/(?:js\/(?!vendor\/)[^'"#]+\.js|css\/[^'"#]+\.css)(?:\?[^'"#]*)?)\1/g;
const revOf = url => new URLSearchParams(url.split("?")[1] || "").get("rev");

test("every first-party address written in a built script or stylesheet carries the digest of the file it names (vendor excluded)", () => {
  const found = [];
  for (const file of distFiles("js", ".js").filter(f => !f.startsWith("js/vendor/"))) {
    const text = readFileSync(ROOT + "dist/" + file, "utf8");
    for (const [, , url] of text.matchAll(RUNTIME_LITERAL)) {
      const path = url.split("?")[0];
      assert.equal(revOf(url), digest(path), `${file}: ${url} must carry rev=<digest of ${path}>`);
      found.push(`${file} -> ${path}`);
    }
    // The build stamps plain string literals only: an address assembled in a template literal would silently keep the stale cache.
    assert.doesNotMatch(text, /`\.?\/(?:js\/(?!vendor\/)|css\/)/, `${file}: write a first-party script or stylesheet address as a plain string so the build can stamp it`);
  }
  for (const file of distFiles("css", ".css")) {
    const text = readFileSync(ROOT + "dist/" + file, "utf8");
    for (const [, , href] of text.matchAll(/@import\s+(?:url\(\s*)?(['"]?)([^'"()\s]+)\1/g)) {
      const target = new URL(href, `https://titan.invalid/${file}`);
      if (target.origin !== "https://titan.invalid") continue;
      assert.equal(revOf(href), digest(target.pathname), `${file}: @import ${href} must carry rev=<digest of ${target.pathname}>`);
      found.push(`${file} -> ${target.pathname}`);
    }
  }
  for (const expected of ["js/app/seance.js -> /js/core/gpx-worker.js", "js/core/gpx-worker.js -> /js/core/gpx.js", "js/core/gpx-worker.js -> /js/core/activity-file.js", "js/core/gpx-worker.js -> /js/core/fit.js", "js/app/moment.js -> /js/app/balise.js", "js/app/assistance.js -> /js/config.js", "js/play-store.js -> /css/play-store.css", "css/design-system.css -> /css/fonts.css"]) {
    assert.ok(found.includes(expected), `${expected} is no longer found: the scan lost a reference the code still makes`);
  }
  // Vendor files are versioned by their file name and left as written.
  assert.match(readFileSync(ROOT + "dist/js/app/assistance.js", "utf8"), /script\('\/js\/vendor\/supabase-2\.111\.0\.js'\)/);
});

test("the offline shell holds the stamped addresses the code requests, and every entry resolves to a built file with its current digest", () => {
  const sw = readFileSync(ROOT + "dist/sw.js", "utf8");
  const precache = JSON.parse(sw.match(/const ASSETS_TO_CACHE = (\[[\s\S]*?\]);/)[1]);
  const worker = readFileSync(ROOT + "dist/js/app/seance.js", "utf8").match(/new Worker\("([^"]+)"\)/)[1];
  assert.ok(revOf(worker), "seance.js starts the worker by its stamped address");
  assert.ok(precache.includes(worker), "the worker is precached under the address seance.js requests");
  const parser = readFileSync(ROOT + "dist/js/core/gpx-worker.js", "utf8").match(/importScripts\('([^']+)'\)/)[1];
  assert.ok(precache.includes(parser), "what the worker imports is precached under the address it requests");
  // Le lecteur de montre aussi, et le lecteur FIT que le travailleur ne demande qu'à l'ouverture d'un tel fichier : hors ligne, il doit être là.
  for (const [, demande] of readFileSync(ROOT + "dist/js/core/gpx-worker.js", "utf8").matchAll(/importScripts\('([^']+)'\)/g)) assert.ok(precache.includes(demande), `${demande} is precached`);
  for (const url of precache) {
    const path = url.split("?")[0];
    const file = path === "/" ? "index.html" : path.includes(".") ? path.slice(1) : `${path.slice(1)}.html`;
    assert.ok(existsSync(ROOT + "dist/" + file), `precache entry ${url} resolves to dist/${file}`);
    if (revOf(url)) assert.equal(revOf(url), digest(path), `precache entry ${url} names the current bytes of ${path}`);
  }
});

test("the cache policy that makes the digest necessary is the one this test assumes", () => {
  const toml = readFileSync(ROOT + "netlify.toml", "utf8");
  for (const dir of ["css", "js"]) assert.match(toml, new RegExp(`for = "/${dir}/\\*"\\s+\\[headers.values\\]\\s+Cache-Control = "public, max-age=604800`), `/${dir}/* long cache`);
  assert.match(toml, /for = "\/\*\.html"\s+\[headers.values\]\s+Cache-Control = "public, max-age=0, must-revalidate"/, "pages are always revalidated, so they always carry the current digests");
});

test("the review drawer Netlify adds to deploy previews cannot cover the navigation", () => {
  // The public site and the entry have their own sheets since HUMAN DESIGN III (L9): every page loads one sheet that hides the drawer.
  const sheets = ["css/ascension.css", "css/design-system.css", "css/titan/public.css", "css/titan/entree.css"];
  for (const sheet of sheets) assert.match(readFileSync(ROOT + sheet, "utf8"), /\[data-netlify-deploy-id\]\s*\{\s*display:\s*none\s*!important;?\s*\}/, sheet);
  const every = [...pages, ...["en", "de"].flatMap(l => readdirSync(ROOT + "dist/" + l).filter(f => f.endsWith(".html")).map(f => `${l}/${f}`))];
  for (const page of every.filter(p => !/^google/.test(p))) { const html = readFileSync(ROOT + "dist/" + page, "utf8"); assert.ok(sheets.some(sheet => html.includes(sheet + "?")), `${page} loads one of the base sheets`); }
});

// F28: what the build does for the first display (docs/human-design-iii/F28-PREMIER-AFFICHAGE.md), read in the built site itself.
test("a page that loads the database client opens its connection early, once, before the styles; the other pages never name that host", () => {
  let connected = 0;
  for (const page of pages) {
    const html = readFileSync(ROOT + "dist/" + page, "utf8"), hints = html.match(/<link rel="preconnect"[^>]*>/g) || [];
    if (!html.includes('src="/js/vendor/supabase-')) { assert.deepEqual(hints, [], page); continue; }
    connected++;
    assert.deepEqual(hints, ['<link rel="preconnect" href="https://oubmftfufwwzwpgvrcag.supabase.co" crossorigin />'], page);
    assert.ok(html.indexOf(hints[0]) < html.indexOf('<link rel="stylesheet"'), `${page}: before the first stylesheet`);
  }
  assert.ok(connected > 15, `${connected} connected pages`);
});

test("the published scripts and stylesheets leave their comments in the repository", () => {
  for (const file of ["js/app/accueil.js", "js/state.js", "js/app/seance.js", "css/titan/composants.css", "css/ascension.css"]) {
    const source = readFileSync(ROOT + file, "utf8"), published = readFileSync(ROOT + "dist/" + file, "utf8");
    assert.ok(published.length < source.length * 0.95, `${file}: ${published.length} bytes published for ${source.length} written`);
  }
});
