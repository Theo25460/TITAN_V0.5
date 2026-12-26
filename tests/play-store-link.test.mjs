// GP12 to GP15, SEO09: the Google Play link exists only for the real public listing, and never as a broken button.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { playStoreUrl } from "../tools/lib/public-template.mjs";

const LISTING = "https://play.google.com/store/apps/details?id=fr.titanapp.app";
const root = new URL("../", import.meta.url);

test("only the public listing of this application is accepted", () => {
  assert.equal(playStoreUrl(""), "");
  assert.equal(playStoreUrl("   "), "");
  assert.equal(playStoreUrl(LISTING), LISTING);
  for (const bad of ["http://play.google.com/store/apps/details?id=fr.titanapp.app", "https://play.google.com/store/apps/details?id=com.autre.app",
    `${LISTING}&hl=fr`, "https://example.com/store/apps/details?id=fr.titanapp.app", "https://play.google.com/store/apps/details?id=fr.titanapp.app.evil", "javascript:alert(1)", "https://play.google.com/"]) {
    assert.throws(() => playStoreUrl(bad), /not the public listing/, bad);
  }
});

test("with no URL configured, no generated page mentions Google Play links, tags or scripts (GP13)", () => {
  const html = execFileSync(process.execPath, ["--input-type=module", "-e",
    `import { page } from "./tools/lib/public-template.mjs"; process.stdout.write(page({ route: "/", title: "Test", description: "Test", body: "<p>x</p>" }));`],
    { cwd: root.pathname, env: { ...process.env, TITAN_PLAY_STORE_URL: "" } }).toString();
  assert.doesNotMatch(html, /data-play-store|titan-play-store|play-store\.js|MobileApplication/);
});

test("the public site points to the published Android package", () => {
  assert.equal(JSON.parse(readFileSync(new URL("tools/data/play-store.json", root), "utf8")).url, LISTING);
  for (const file of ["index.html", "titan-plus.html"]) {
    const html = readFileSync(new URL(file, root), "utf8");
    assert.ok(html.includes('name="titan-play-store" content="' + LISTING + '"'));
    assert.ok(html.includes('href="' + LISTING + '"'));
  }
});

test("with the listing set, pages get a hidden link, the meta tag and the script; the home page declares the app", () => {
  const html = execFileSync(process.execPath, ["--input-type=module", "-e",
    `import { page } from "./tools/lib/public-template.mjs"; process.stdout.write(page({ route: "/", title: "Titre", description: "Description assez longue pour le test.", body: "<p>x</p>" }));`],
    { cwd: root.pathname, env: { ...process.env, TITAN_PLAY_STORE_URL: LISTING } }).toString();
  assert.match(html, /<a data-play-store hidden href="https:\/\/play\.google\.com\/store\/apps\/details\?id=fr\.titanapp\.app" rel="noopener">/, "the footer link starts hidden");
  assert.match(html, /<meta name="titan-play-store" content="https:\/\/play\.google\.com\/store\/apps\/details\?id=fr\.titanapp\.app">/);
  assert.match(html, /<script src="\/js\/play-store\.js\?v=300\.0" defer><\/script>/);
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"];
  const app = graph.find((n) => n["@type"] === "MobileApplication");
  assert.equal(app.installUrl, LISTING);
  assert.ok(!("aggregateRating" in app) && !("review" in app) && !("offers" in app), "no invented rating, review or price");
  const other = execFileSync(process.execPath, ["--input-type=module", "-e",
    `import { page } from "./tools/lib/public-template.mjs"; process.stdout.write(page({ route: "/titan-plus", title: "Titre", description: "Description assez longue pour le test.", body: "<p>x</p>" }));`],
    { cwd: root.pathname, env: { ...process.env, TITAN_PLAY_STORE_URL: LISTING } }).toString();
  assert.ok(!other.includes("MobileApplication"), "only the home page declares the application");
});

// R10, point 6: a discreet link at the end of every page a search engine can show, in the language of the page. The bar of Android phones stays
// on the two pages that had it.
test("every indexable page ends with one hidden Google Play link; only the home page and the offer may show the Android bar", () => {
  const pages = [...readFileSync(new URL("sitemap.xml", root), "utf8").matchAll(/<loc>https:\/\/titan-app\.fr([^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.ok(pages.length > 40, `${pages.length} pages`);
  for (const route of pages) {
    const file = route.endsWith("/") ? `${route.slice(1)}index.html` : `${route.slice(1)}.html`, html = readFileSync(new URL(file, root), "utf8");
    const footer = html.slice(html.lastIndexOf("<footer")), links = [...footer.matchAll(/<a data-play-store hidden href="([^"]+)" rel="noopener">([^<]+)<\/a>/g)];
    assert.equal(links.length, 1, `${file}: one link in the footer`);
    assert.equal(links[0][1], LISTING, file);
    assert.match(links[0][2], /Google Play/, file);
    assert.equal(html.split('<script src="/js/play-store.js').length, 2, `${file}: the script that shows the link`);
    assert.equal(new RegExp(`<meta name="titan-play-store" content="${LISTING.replace(/[.?]/g, "\\$&")}" data-sans-barre>`).test(html), !["/", "/titan-plus"].includes(route), `${file}: the bar`);
  }
});
