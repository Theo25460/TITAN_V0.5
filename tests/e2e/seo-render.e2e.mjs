// SEO guard, rendered side (docs/seo/SEO_GUARD.md): the built dist/, served with the real netlify.toml rules, rendered in Chromium on a
// phone and a desktop, third parties cut. The clean build passes; scripts that empty the main content, rewrite the canonical from the
// request host or add a noindex after loading are caught (staged on a copy of dist/, never on the repository).
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { chromium } from "playwright";
import { startEmulator } from "../../tools/lib/netlify-emulator.mjs";
import { renderCheck } from "../../tools/seo-render.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const DIST = join(ROOT, "dist");
const TOML = readFileSync(join(ROOT, "netlify.toml"), "utf8");
const MANIFEST = JSON.parse(readFileSync(join(ROOT, "tools/seo/manifest.json"), "utf8"));
const temps = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });

test("the built public pages render with their content, title, canonical and call to action, and the journeys complete", async () => {
  const emu = await startEmulator({ dist: DIST, netlifyToml: TOML });
  try {
    const paths = [...readFileSync(join(DIST, "sitemap.xml"), "utf8").matchAll(/<loc>https:\/\/titan-app\.fr([^<]+)<\/loc>/g)].map(m => m[1]);
    assert.ok(paths.includes("/sports") && paths.includes("/calcul-volume-musculation"));
    const report = await renderCheck({ base: emu.url, manifest: MANIFEST, chromium, paths });
    assert.equal(report.summary.verdict, "PASS", JSON.stringify(report.findings, null, 1));
    assert.equal(Object.keys(report.observations).length, paths.length * 2, "each public page × two screens");
    for (const [label, o] of Object.entries(report.observations)) assert.ok(o.words >= o.rawWords * 0.9, `${label}: ${o.words} rendered words of ${o.rawWords}`);
  } finally { await emu.close(); }
});

test("scripts that empty the content, rewrite the canonical from the host or add noindex are caught", async () => {
  const dir = mkdtempSync(join(tmpdir(), "titan-seo-render-"));
  temps.push(dir);
  for (const name of readdirSync(DIST)) {
    const from = join(DIST, name);
    if (statSync(from).isDirectory()) symlinkSync(from, join(dir, name), "dir"); else copyFileSync(from, join(dir, name));
  }
  // External files (the Content-Security-Policy refuses inline scripts, as in production).
  writeFileSync(join(dir, "sabotage-vide.js"), "addEventListener('DOMContentLoaded',()=>{document.querySelector('main').innerHTML='<p>Chargement…</p>';});");
  writeFileSync(join(dir, "sabotage-meta.js"), "addEventListener('DOMContentLoaded',()=>{document.querySelector('link[rel=canonical]').href=location.origin+location.pathname;const m=document.createElement('meta');m.name='robots';m.content='noindex';document.head.append(m);});");
  const inject = (file, script) => writeFileSync(join(dir, file), readFileSync(join(dir, file), "utf8").replace("</head>", `<script src="/${script}"></script></head>`));
  const deletion = join(dir, "supprimer-mon-compte.html");
  writeFileSync(deletion, readFileSync(deletion, "utf8").replace("store/account/subscriptions", "store/apps/details?id=fr.titanapp.app"));
  inject("suivi-escalade.html", "sabotage-vide.js");
  inject("fonctionnalites.html", "sabotage-meta.js");
  const emu = await startEmulator({ dist: dir, netlifyToml: TOML });
  try {
    const report = await renderCheck({ base: emu.url, manifest: MANIFEST, chromium, paths: ["/suivi-escalade", "/fonctionnalites", "/supprimer-mon-compte"] });
    const got = report.findings.map((f) => `${f.severity} ${f.rule} ${f.url}`);
    for (const expected of ["P1 render-play-management /supprimer-mon-compte @mobile", "P0 render-content-lost /suivi-escalade @mobile", "P0 render-h1-missing /suivi-escalade @desktop", "P0 render-canonical-changed /fonctionnalites @mobile", "P0 render-noindex-added /fonctionnalites @desktop"]) {
      assert.ok(got.includes(expected), `${expected} — got ${JSON.stringify(got)}`);
    }
    assert.equal(report.summary.verdict, "FAIL");
  } finally { await emu.close(); }
});

// R10: every public page ends with a Google Play link that names this page. The cancellation link of the three deletion pages stays the
// only other one, and stays the first.
test("a Play link names its own page and nothing else, and never takes the place of the cancellation link", async () => {
  const dir = mkdtempSync(join(tmpdir(), "titan-seo-render-"));
  temps.push(dir);
  for (const name of readdirSync(DIST)) {
    const from = join(DIST, name);
    if (statSync(from).isDirectory()) symlinkSync(from, join(dir, name), "dir"); else copyFileSync(from, join(dir, name));
  }
  const lien = (campagne) => `https://play.google.com/store/apps/details?id=fr.titanapp.app&referrer=${encodeURIComponent(`utm_source=titan-site&utm_medium=web&utm_campaign=${campagne}`)}`;
  writeFileSync(join(dir, "autre-page.js"), `addEventListener("load",()=>{document.querySelector("footer a[data-play-store]").href=${JSON.stringify(lien("accueil"))};});`);
  writeFileSync(join(dir, "sans-gestion.js"), 'addEventListener("load",()=>{document.querySelector(\'main a[href*="play.google.com"]\').remove();});');
  const inject = (file, script) => writeFileSync(join(dir, file), readFileSync(join(dir, file), "utf8").replace("</head>", `<script src="/${script}"></script></head>`));
  inject("sports.html", "autre-page.js");
  inject("supprimer-mon-compte.html", "sans-gestion.js");
  const emu = await startEmulator({ dist: dir, netlifyToml: TOML });
  try {
    const paths = ["/suivi-escalade", "/en/support", "/en/delete-account", "/sports", "/supprimer-mon-compte"];
    const report = await renderCheck({ base: emu.url, manifest: MANIFEST, chromium, paths });
    const play = report.findings.filter((f) => f.rule.startsWith("render-play")).map((f) => `${f.severity} ${f.rule} ${f.url}`).sort();
    assert.deepEqual(play, ["P1 render-play-link /sports @desktop", "P1 render-play-link /sports @mobile", "P1 render-play-management /supprimer-mon-compte @desktop", "P1 render-play-management /supprimer-mon-compte @mobile"]);
  } finally { await emu.close(); }
});

/* On GitHub's fonts the consent banner sat on the first sport of /sports; a few pixels higher here, the check passed. A person scrolls. */
test("a button under the banner is noted when scrolling frees it, and refused when nothing frees it", async () => {
  const dir = mkdtempSync(join(tmpdir(), "titan-seo-render-"));
  temps.push(dir);
  for (const name of readdirSync(DIST)) {
    const from = join(DIST, name);
    if (statSync(from).isDirectory()) symlinkSync(from, join(dir, name), "dir"); else copyFileSync(from, join(dir, name));
  }
  const band = (top) => `addEventListener("DOMContentLoaded",()=>{const b=document.createElement("div");b.className="essai";b.style.cssText="position:fixed;z-index:2147483647;left:0;right:0;bottom:0;top:${top}";document.body.append(b);});`;
  // L9 (ENT-04): the first button of every page is near the top now; the page is pushed down so that a banner can sit on it again.
  writeFileSync(join(dir, "bandeau-bas.js"), band("60vh") + `addEventListener("DOMContentLoaded",()=>{document.querySelector("main").style.paddingTop="300px";});`);
  writeFileSync(join(dir, "bandeau-plein.js"), band("0"));
  const inject = (file, script) => writeFileSync(join(dir, file), readFileSync(join(dir, file), "utf8").replace("</head>", `<script src="/${script}"></script></head>`));
  const run = async () => {
    const emu = await startEmulator({ dist: dir, netlifyToml: TOML });
    try { return (await renderCheck({ base: emu.url, manifest: MANIFEST, chromium, paths: ["/sports"] })).findings.map((f) => `${f.severity} ${f.rule} ${f.url}`); } finally { await emu.close(); }
  };
  const page = readFileSync(join(dir, "sports.html"), "utf8");
  inject("sports.html", "bandeau-bas.js");
  const low = await run();
  assert.ok(low.includes("P2 render-cta-first-view /sports @mobile"), JSON.stringify(low));
  assert.ok(!low.some((f) => f.includes("render-cta-covered")), JSON.stringify(low));
  writeFileSync(join(dir, "sports.html"), page);
  inject("sports.html", "bandeau-plein.js");
  const full = await run();
  assert.ok(full.includes("P1 render-cta-covered /sports @mobile"), JSON.stringify(full));
});
