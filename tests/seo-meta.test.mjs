// SEO04 / SEO05 / SEO06 / SEO07: every public page carries its own title, description, canonical, share metadata and
// structured data, consistent with the sitemap; robots.txt points to the sitemap and blocks nothing public.
import { tools, hub } from "../tools/lib/sports-catalogue.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const sitemap = readFileSync(`${root}sitemap.xml`, "utf8");
const entries = [...sitemap.matchAll(/<loc>(https?:\/\/[^/]+)([^<]*)<\/loc>/g)].map((m) => ({ origin: m[1], path: m[2] || "/" }));
// "/en/" is a language folder served by its index.html (C2, tools/build-public-i18n.mjs).
const file = (path) => (path === "/" ? "index.html" : path.endsWith("/") ? `${path.slice(1)}index.html` : `${path.replace(/^\//, "")}.html`);
const read = (path) => readFileSync(`${root}${file(path)}`, "utf8");
const attr = (html, re) => (html.match(re) || [])[1];
const meta = (html, key) => attr(html, new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']*)["']`, "i"))
  ?? attr(html, new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${key}["']`, "i"));
const structuredData = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap(([, json]) => {
    const data = JSON.parse(json);
    return data["@graph"] || [data];
  });
const plainText = (value) => value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

test("each public page has a distinct title, description and a canonical equal to its sitemap URL", () => {
  const titles = new Map();
  const descriptions = new Map();
  for (const { origin, path } of entries) {
    const html = read(path);
    const title = attr(html, /<title>([^<]*)<\/title>/i);
    const description = meta(html, "description");
    const canonical = attr(html, /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i);
    assert.ok(title && title.length >= 10 && title.length <= 80, `${path}: title (${title?.length})`);
    assert.ok(description && description.length >= 50 && description.length <= 200, `${path}: description (${description?.length})`);
    assert.equal(canonical, `${origin}${path === "/" ? "/" : path}`, `${path}: canonical`);
    assert.ok(!titles.has(title), `${path}: same title as ${titles.get(title)}`);
    assert.ok(!descriptions.has(description), `${path}: same description as ${descriptions.get(description)}`);
    titles.set(title, path);
    descriptions.set(description, path);
  }
});

test("each public page has Open Graph metadata pointing to a real image and to itself", () => {
  for (const { origin, path } of entries) {
    const html = read(path);
    for (const key of ["og:title", "og:description", "og:image", "og:url", "twitter:card"]) {
      assert.ok(meta(html, key), `${path}: ${key}`);
    }
    assert.equal(meta(html, "og:url"), `${origin}${path === "/" ? "/" : path}`, `${path}: og:url`);
    const image = meta(html, "og:image");
    assert.ok(image.startsWith(origin), `${path}: og:image on the product domain`);
    assert.ok(readFileSync(`${root}${image.slice(origin.length).replace(/^\//, "")}`), `${path}: og:image file exists`);
  }
});

test("structured data parses and robots.txt serves the sitemap without blocking public pages", () => {
  for (const { path } of entries) {
    const html = read(path);
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(m[1]);
      assert.ok(data["@context"] || Array.isArray(data) || data["@graph"], `${path}: JSON-LD has a context`);
    }
  }
  const robots = readFileSync(`${root}robots.txt`, "utf8");
  assert.match(robots, /^Sitemap:\s*https?:\/\/[^\s]+\/sitemap\.xml/m);
  for (const { path } of entries) {
    for (const rule of robots.matchAll(/^Disallow:\s*(\S+)/gm)) {
      if (/[*$]/.test(rule[1])) continue; // file-type patterns (/*.sql$) never match a page route
      assert.ok(!(rule[1] === "/" || path.startsWith(rule[1])), `${path} is blocked by robots.txt (${rule[1]})`);
    }
  }
});

test("the homepage declares the organisation, the website and the application", () => {
  const types = new Set();
  for (const m of read("/").matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(m[1]);
    for (const node of data["@graph"] || [data]) types.add(node["@type"]);
  }
  assert.ok(types.has("Organization"), "Organization structured data on the homepage");
  assert.ok(types.has("WebSite") || types.has("WebPage"), "a WebSite or WebPage entity on the homepage");
  assert.ok(types.has("WebApplication") || types.has("SoftwareApplication"), "an application entity on the homepage");
});

test("public pages have unique headings and are reachable from other indexable pages", () => {
  const headings = new Set();
  const links = new Set();
  for (const { origin, path } of entries) {
    const html = read(path).replace(/<!--[\s\S]*?-->/g, "");
    const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map(([, text]) => plainText(text));
    assert.ok(h1.length === 1 && h1[0], `${path}: one main heading`);
    assert.ok(!headings.has(h1[0]), `${path}: duplicate H1 ${h1[0]}`);
    headings.add(h1[0]);
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      const target = new URL(href, `${origin}${path}`);
      if (target.origin === origin && target.pathname !== path) links.add(target.pathname);
    }
  }
  assert.deepEqual(entries.map(({ path }) => path).filter((path) => path !== "/" && !links.has(path)), [], "orphan pages");
});

test("guide breadcrumbs match the visible navigation and only use canonical public URLs", () => {
  const origin = "https://titan-app.fr";
  const publicUrls = new Set(entries.map(({ origin, path }) => origin + path));
  const guides = [hub, ...tools.map(t => t.path),
    "/niveaux-et-xp", "/aventures-sportives", "/comprendre-mes-donnees", "/debuter-titan", "/pour-les-coachs",
    "/journal-course-a-pied", "/carnet-musculation", "/calcul-volume-musculation", "/suivi-escalade", "/suivi-sportif", "/journal-entrainement",
    "/progression-sportive", "/motivation-sport", "/suivi-velo", "/defis-sportifs",
  ];
  for (const path of guides) {
    const html = read(path);
    const trail = structuredData(html).find((node) => node["@type"] === "BreadcrumbList");
    assert.ok(trail, `${path}: BreadcrumbList`);
    const nav = attr(html, /<nav\b[^>]*aria-label="Fil d’Ariane"[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(nav, `${path}: visible breadcrumb navigation`);
    const links = [...nav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(([, href, name]) => [origin + href, plainText(name)]);
    const current = attr(nav, /aria-current="page">([^<]+)</);
    assert.ok(current, `${path}: current page is named`);
    assert.deepEqual(trail.itemListElement.map(({ item, name }) => [item, name]), [...links, [origin + path, plainText(current)]], path);
    assert.deepEqual(trail.itemListElement.map(({ position }) => position), trail.itemListElement.map((_, i) => i + 1), path);
    assert.ok(trail.itemListElement.every(({ item }) => publicUrls.has(item)), `${path}: breadcrumb targets in sitemap`);
  }
});

test("the sports catalog names each family with a section heading and links its discipline guides", () => {
  const html = read("/sports");
  const headings = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map(([, text]) => plainText(text));
  for (const name of ["Endurance", "Force", "Technique", "Jeu & combat", "Mobilité"]) {
    assert.ok(headings.includes(name), `missing heading for ${name}`);
  }
  for (const path of ["/journal-course-a-pied", "/carnet-musculation", "/suivi-escalade", "/suivi-velo"]) {
    assert.ok(html.split("</main>")[0].includes(`href="${path}"`), `${path}: link within the catalog`);
  }
});

test("the homepage serves lighter responsive WebP for its LCP image", () => {
  const html = read("/");
  const hero = attr(html, /(<img class="pub-hero-bg"[^>]*>)/);
  assert.match(hero, /width="1600" height="900" alt="" fetchpriority="high"/);
  const candidates = attr(hero, /srcset="([^"]+)"/).split(", ").map((item) => item.split(" "));
  const originals = ["/assets/renaissance/valley-small.webp", "/assets/renaissance/valley.webp"];
  assert.deepEqual(candidates.map(([, width]) => width), ["800w", "1600w"]);
  for (const [i, [path]] of candidates.entries()) {
    const bytes = readFileSync(`${root}${path.slice(1)}`);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", path);
    assert.ok(bytes.length < readFileSync(`${root}${originals[i].slice(1)}`).length * 0.75, `${path}: at least 25% lighter`);
  }
  assert.equal(attr(hero, /\bsrc="([^"]+)"/), candidates[1][0], "fallback uses the optimized large variant");
});

test("favicon, touch icon and the PWA manifest icons exist at usable resolutions", () => {
  const manifest = JSON.parse(readFileSync(`${root}manifest.json`, "utf8"));
  const sizes = new Set();
  for (const icon of manifest.icons || []) {
    assert.ok(readFileSync(`${root}${String(icon.src).replace(/^\//, "").split("?")[0]}`), `manifest icon ${icon.src} exists`);
    for (const size of String(icon.sizes || "").split(/\s+/)) sizes.add(size);
  }
  assert.ok(sizes.has("192x192") && sizes.has("512x512"), `manifest icons 192 and 512 (${[...sizes]})`);
  assert.ok((manifest.icons || []).some((i) => /maskable/.test(i.purpose || "")), "a maskable icon");
  for (const path of ["favicon.ico", "image/apple-touch-icon.png"]) assert.ok(readFileSync(`${root}${path}`).length > 500, `${path} exists`);
  assert.match(read("/"), /rel="apple-touch-icon"/);
  assert.match(read("/"), /rel="icon"/);
});

test("each calculator renders a verified example without JavaScript and bounds every field", async () => {
  const {default: {parseField, formulas, time}} = await import("../js/public-sports-tools.js");
  const expected = {
    allure:"05:30 /km", passages:"04:59 /km", fractionne:"21:00", piste:"01:48 /tour",
    tapis:"5 km", ftp:"228 W", braquet:"12,24 km/h", pente:"8 %", moyenne:"26,67 km/h",
    vam:"750 m/h", barriere:"09:00 /km", natation:"02:00 /100 m", bassin:"40 longueurs",
    tri:"1:23:00", force:"69,7 kg", record:"05:00 de moins"
  };
  assert.deepEqual(Object.keys(expected).sort(), tools.map(t=>t.id).sort());
  for (const t of tools) {
    const input = t.fields.map(([,raw,kind,min,max]) => {
      for (const bad of ["", "-1", "Infinity", "0e1", String(max+1), kind==="time"?"00:60":"1:00"])
        assert.ok(Number.isNaN(parseField(bad,kind,min,max)), bad);
      return parseField(raw,kind,min,max);
    });
    const [main,...rows]=formulas[t.id](input);
    assert.equal(main,expected[t.id]);
    assert.ok(read(t.path).includes(">"+main+"</output>"));
    assert.doesNotMatch(JSON.stringify(rows),/NaN|Infinity|undefined/);
    assert.ok(read(hub).includes('href="'+t.path+'"'));
  }
  assert.equal(parseField("21,0975","decimal",0,100),21.0975);
  assert.ok(Number.isNaN(parseField("2,2","int",0,10)));
  assert.equal(time(3599.8),"1:00:00");
  assert.equal(formulas.passages([21.0975,6300,5])[1][1],"24:53");
  assert.equal(formulas.passages([42.195,14400,5]).at(-1)[1],"4:00:00");
  assert.equal(formulas.bassin([810,25])[0],"33 longueurs");
  assert.equal(formulas.force([100,1])[0],"100 kg");
  assert.equal(formulas.ftp([240,75])[1][1],"3,04 W/kg");
  assert.equal(formulas.piste([5000,1350,400]).at(-1)[1],"00:54");
  assert.equal(formulas.record([10,3000,2700]).at(-1)[1],"11,11 %");
  assert.throws(()=>formulas.barriere([5,60,60]));
  assert.throws(()=>formulas.piste([100,42,400]));
  assert.throws(()=>formulas.passages([5,1200,5]));
});

test("the sitemap dates follow the text of the pages", async () => {
  const { textHash, fileOf, routesOf } = await import("../tools/update-page-dates.mjs");
  const dates = JSON.parse(readFileSync(new URL("../tools/data/page-dates.json", import.meta.url), "utf8"));
  const sitemap = readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8");
  for (const route of routesOf(sitemap)) {
    const html = readFileSync(new URL(`../${fileOf(route)}`, import.meta.url), "utf8");
    assert.equal(dates[route]?.hash, textHash(html), `${route}: text changed, run node tools/update-page-dates.mjs then node tools/build-public-site.mjs`);
    const entry = sitemap.split("\n").find((line) => line.includes(`<loc>https://titan-app.fr${route}</loc>`));
    assert.equal(entry.match(/<lastmod>([^<]+)</)?.[1] ?? null, dates[route].date, route);
  }
});

test("the spreadsheet template is read by the journal import without a correction", async () => {
  const require = createRequire(import.meta.url);
  for (const file of ["sports-catalog.js", "sports.js"]) require(`../js/core/${file}`);
  const M = require("../js/core/history-migration.js");
  const { CSV_PATH, csv } = await import("../tools/lib/training-templates.mjs");
  const text = readFileSync(new URL(`..${CSV_PATH}`, import.meta.url), "utf8");
  assert.equal(text, csv, "regenerate the template");
  const parsed = M.parse(text, { name: "carnet-entrainement-titan.csv", now: Date.parse("2027-01-15T12:00:00Z") });
  assert.deepEqual(parsed.rows.map((r) => [r.status, r.item?.sport, r.item?.minutes, r.item?.km]), [
    ["ready", "running", 44, 8], ["ready", "muscu_gym", 55, null], ["ready", "swimming", 35, 1.5]]);
});

test("both grade tables stay in order and the printable sheets have a button each", async () => {
  const { grades, routeGrades } = await import("../tools/lib/public-calculators.mjs");
  const order = (list) => list.flatMap(([a]) => a.split(" · "));
  for (const list of [order(grades), order(routeGrades)]) assert.deepEqual([...list].sort((a, b) => a.localeCompare(b, "en", { numeric: true })), list);
  assert.equal(new Set(routeGrades.map((r) => r[1])).size, routeGrades.length);
  const html = readFileSync(new URL("../modele-carnet-entrainement.html", import.meta.url), "utf8");
  assert.equal((html.match(/data-print="/g) || []).length, 3);
  assert.equal((html.match(/class="paper-sheet"/g) || []).length, 3);
});
