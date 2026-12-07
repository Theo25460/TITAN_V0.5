#!/usr/bin/env node
// B2 SIM-17 (R-11) — loading measures of the real build (dist/), measure only: changes nothing in the product.
// Serves <root>/dist on 127.0.0.1 with the production cache rules of netlify.toml (HTML revalidated by ETag, /css /js /assets
// one week, /image thirty days) so a « warm » visit uses the browser cache as it would online. Chromium headless, the outside
// network cut at the resolver (every host but 127.0.0.1 is unknown: no Supabase, no analytics; the guest/local mode of the
// site) — the cut is not done with Playwright routing because routing disables the HTTP cache, which would make « warm » meaningless.
// Per page (/aujourdhui, /training, /journal, /fonctions) and width (390, 1440), RUNS times:
//   cold  — new browser context (empty cache), first visit;
//   warm  — second visit of the same page in the same context (cache filled by the cold visit).
// Records FCP and LCP (PerformanceObserver, buffered), requests sent / served from cache / failed and bytes received
// (CDP Network: encodedDataLength, headers included; dist/ is served without compression, as in the A3 baseline), and
// on /journal the time to render 400 sessions injected exactly as tools/v2/b2-ux-capture.mjs does (after the load).
// Then, on /training, the latency of TitanSports.search over the 42 queries of docs/v2/b1/tools/sport-search-eval.mjs
// (first call, and median of 25 calls). The values are relative (container, shared CPU, no throttling): not a phone.
// Usage: pnpm run build && node tools/v2/b2-perf.mjs [--root <repo copy with dist/>] [--label apres] [--commit <sha>]
//        [--out docs/v2/b2/B2_PERF.json] [RUNS=3] [WIDTHS=390,1440]. Merges the run under its label in the output.
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { extname, join, normalize, resolve } from "node:path";
import { chromium } from "playwright";

const REPO = new URL("../..", import.meta.url).pathname;
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = resolve(arg("--root", REPO));
const LABEL = arg("--label", "apres");
const OUT = resolve(REPO, arg("--out", "docs/v2/b2/B2_PERF.json"));
let COMMIT = arg("--commit", "");
if (!COMMIT) { try { COMMIT = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(); } catch { COMMIT = "unknown"; } }
const RUNS = Number(process.env.RUNS || 3);
const WIDTHS = (process.env.WIDTHS || "390,1440").split(",").map(Number);
const PAGES = [["qg", "/aujourdhui"], ["seance", "/training"], ["journal", "/journal"], ["fonctions", "/fonctions"]];
// The 42 queries of docs/v2/b1/tools/sport-search-eval.mjs (copied: that script runs its evaluation when imported).
const QUERIES = [
  "course", "courir", "vélo", "velo", "VTT", "muscu", "salle", "escalade", "bloc", "natation", "nage", "padel", "paddle", "badminton",
  "badmington", "pétanque", "curling", "kite", "sumo", "hockey", "foot", "football americain", "aviron", "rameur", "zumba", "crossfit",
  "pilate", "marathon", "ski de fond", "roller", "équitation", "cheval", "plongée", "apnée", "jiu jitsu", "bjj", "tir à l'arc",
  "parapente", "orientation", "triathlon", "natatoin", "xyzzy",
];

// Static server: same path resolution as tools/serve-public.mjs, plus the cache rules of netlify.toml.
const DIST = join(ROOT, "dist");
if (!existsSync(join(DIST, "index.html"))) throw new Error(`${DIST} is missing: run pnpm run build first`);
const TYPES = { ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".ico": "image/x-icon", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8", ".webp": "image/webp", ".woff2": "font/woff2", ".xml": "application/xml; charset=utf-8" };
function target(urlPath) {
  const clean = decodeURIComponent((urlPath || "/").split("?")[0]);
  let t = resolve(DIST, `.${normalize(clean).replace(/^(\.\.[/\\])+/, "")}`);
  if (!t.startsWith(DIST)) t = join(DIST, "404.html");
  if (existsSync(t) && statSync(t).isDirectory()) t = join(t, "index.html");
  if (!existsSync(t) && !extname(t)) t = join(DIST, `${clean.replace(/^\/+/, "")}.html`);
  if (!existsSync(t)) t = join(DIST, "index.html");
  return t;
}
function cacheControl(path, file) {
  if (file.endsWith(".html")) return "public, max-age=0, must-revalidate";
  if (/^\/(css|js|assets)\//.test(path)) return "public, max-age=604800, stale-while-revalidate=86400";
  if (path.startsWith("/image/")) return "public, max-age=2592000, stale-while-revalidate=86400";
  if (path === "/sw.js" || path === "/build-info.json") return "no-cache, max-age=0";
  if (path === "/manifest.json") return "public, max-age=3600";
  return null; // no rule in netlify.toml: the browser decides (heuristic)
}
const server = createServer((req, res) => {
  const path = (req.url || "/").split("?")[0];
  const file = target(req.url);
  const st = statSync(file);
  const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const headers = { "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", ETag: etag };
  const cc = cacheControl(path, file);
  if (cc) headers["Cache-Control"] = cc;
  if (req.headers["if-none-match"] === etag) { res.writeHead(304, headers); res.end(); return; }
  res.writeHead(200, headers);
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
  args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
});

const OBSERVE = () => {
  window.__b2perf = { fcp: null, lcp: null };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__b2perf.fcp = e.startTime; }).observe({ type: "paint", buffered: true });
    new PerformanceObserver((l) => { const e = l.getEntries().at(-1); if (e) window.__b2perf.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {}
  try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {}
};

async function visit(context, path, journal) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const net = { sent: 0, fromCache: 0, failed: 0, bytes: 0, external: 0 };
  const cached = new Set();
  cdp.on("Network.requestWillBeSent", (e) => { net.sent++; if (!e.request.url.startsWith(BASE) && !e.request.url.startsWith("data:")) net.external++; });
  cdp.on("Network.requestServedFromCache", (e) => cached.add(e.requestId));
  cdp.on("Network.responseReceived", (e) => { if (e.response.fromDiskCache || e.response.fromPrefetchCache) cached.add(e.requestId); });
  cdp.on("Network.loadingFinished", (e) => { net.bytes += e.encodedDataLength || 0; });
  cdp.on("Network.loadingFailed", () => { net.failed++; });
  await cdp.send("Network.enable");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  const t0 = Date.now();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 30000 });
  const loadMs = Date.now() - t0;
  await page.waitForFunction(() => !window.state || window.state.user || window.state.guest !== undefined, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1500); // late requests, LCP candidates
  let inject = null;
  if (journal) {
    inject = await page.evaluate(async () => {
      if (!window.SPORTS_CONFIG || !window.state) return null;
      const before = (window.state.history || []).length;
      const sports = Object.keys(window.SPORTS_CONFIG).slice(0, 12), day = 86400000, now = new Date("2026-11-30T08:00:00Z").getTime(), n = 400;
      window.state.history = Array.from({ length: n }, (_, i) => {
        const sport = sports[i % sports.length], minutes = 25 + ((i * 7) % 80);
        return { id: `p${i}`, sport, date: new Date(now - Math.floor((i * 365) / n) * day - (i % 5) * 3600000).toISOString(), val: minutes, unit: "min", xp: 20 + (i % 40), details: { duration: minutes, rpe: 3 + (i % 6) } };
      });
      const t = performance.now();
      window.dispatchEvent(new Event("titan:history-updated"));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return { historyBefore: before, renderMs: Math.round(performance.now() - t), nodes: document.getElementsByTagName("*").length };
    });
    await page.waitForTimeout(800);
  }
  cached.forEach(() => net.fromCache++);
  const paint = await page.evaluate(() => window.__b2perf);
  const nodes = await page.evaluate(() => document.getElementsByTagName("*").length);
  await page.close();
  return { loadMs, fcpMs: paint?.fcp == null ? null : Math.round(paint.fcp), lcpMs: paint?.lcp == null ? null : Math.round(paint.lcp),
    requests: net.sent, local: net.sent - net.external, fromCache: net.fromCache, failed: net.failed, external: net.external, kB: Math.round(net.bytes / 102.4) / 10, nodes, inject, errors };
}

const median = (xs) => { const v = xs.filter((x) => typeof x === "number").sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
const summary = (runs) => Object.fromEntries(["loadMs", "fcpMs", "lcpMs", "requests", "local", "external", "fromCache", "failed", "kB"].map((k) => [k, median(runs.map((r) => r[k]))]));

const pages = [];
for (const [name, path] of PAGES) for (const width of WIDTHS) {
  const cold = [], warm = [];
  for (let i = 0; i < RUNS; i++) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 }, timezoneId: "Europe/Paris", locale: "fr-FR", serviceWorkers: "block" });
    await context.addInitScript(OBSERVE);
    cold.push(await visit(context, path, name === "journal"));
    warm.push(await visit(context, path, name === "journal"));
    await context.close();
  }
  const row = { page: name, path, width, cold: summary(cold), warm: summary(warm), runs: { cold, warm } };
  if (name === "journal") row.inject400 = { coldRenderMs: median(cold.map((r) => r.inject?.renderMs)), warmRenderMs: median(warm.map((r) => r.inject?.renderMs)), historyBeforeWarm: warm[0]?.inject?.historyBefore ?? null };
  pages.push(row);
  console.log(`${name} ${width}: cold FCP ${row.cold.fcpMs} LCP ${row.cold.lcpMs} ${row.cold.requests} req ${row.cold.kB} kB | warm FCP ${row.warm.fcpMs} LCP ${row.warm.lcpMs} ${row.warm.requests} req (${row.warm.fromCache} cache) ${row.warm.kB} kB`);
}

// Sport search latency, in the page (/training), on the real catalogue.
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
await ctx.addInitScript(OBSERVE);
const sp = await ctx.newPage();
await sp.goto(BASE + "/training", { waitUntil: "load" });
await sp.waitForFunction(() => window.TitanSports && typeof window.TitanSports.search === "function", null, { timeout: 10000 });
const search = await sp.evaluate((queries) => {
  const S = window.TitanSports;
  S.ensure?.();
  const catalogue = S.all ? S.all().length : null;
  const rows = queries.map((q) => {
    let t = performance.now();
    const first = S.search(q, { limit: 12 });
    const firstMs = performance.now() - t;
    const times = [];
    for (let i = 0; i < 25; i++) { t = performance.now(); S.search(q, { limit: 12 }); times.push(performance.now() - t); }
    times.sort((a, b) => a - b);
    return { q, results: first.length, firstMs: Math.round(firstMs * 1000) / 1000, medianMs: Math.round(times[12] * 1000) / 1000, maxMs: Math.round(times[24] * 1000) / 1000 };
  });
  return { catalogue, rows };
}, QUERIES);
await ctx.close();
const ms = search.rows.map((r) => r.medianMs).sort((a, b) => a - b);
const searchSummary = { queries: search.rows.length, catalogue: search.catalogue, medianMs: ms[Math.floor((ms.length - 1) / 2)], p95Ms: ms[Math.ceil(ms.length * 0.95) - 1],
  maxMedianMs: ms.at(-1), maxFirstCallMs: Math.max(...search.rows.map((r) => r.firstMs)) };
console.log("search:", searchSummary);

await browser.close();
server.close();

// Comparison with the A3 baseline (docs/v2/a3/web-baseline.json): same network cut, guest, uncompressed dist/. Comparable fields:
// requests to 127.0.0.1 (A3 counted finished requests only, the blocked outside ones never finish) and kB of a first (cold) visit. A3 has no FCP/LCP (its readyMs is « page usable », reported beside, not compared).
let a3 = null;
try {
  const base = JSON.parse(readFileSync(join(REPO, "docs/v2/a3/web-baseline.json"), "utf8"));
  a3 = pages.map((p) => {
    const b = base.results.find((r) => r.path === p.path && r.state === "guest" && r.width === p.width);
    return b ? { page: p.page, width: p.width, a3: { requests: b.requests, kB: b.kB, readyMs: b.readyMs }, b2Cold: { requests: p.cold.local, kB: p.cold.kB, loadMs: p.cold.loadMs } } : { page: p.page, width: p.width, a3: null, note: "page absente de la base A3" };
  });
} catch {}

const run = {
  commit: COMMIT, measuredAt: new Date().toISOString(), runs: RUNS, widths: WIDTHS,
  pages: pages.map(({ runs, ...p }) => ({ ...p, runs: { cold: runs.cold.map(({ errors, ...r }) => ({ ...r, errors: errors.length })), warm: runs.warm.map(({ errors, ...r }) => ({ ...r, errors: errors.length })) } })),
  search: { ...searchSummary, rows: search.rows }, compareA3: a3,
};
let doc = {};
try { doc = JSON.parse(readFileSync(OUT, "utf8")); } catch {}
doc.note = "Valeurs relatives, PAS un téléphone : Chromium headless dans un conteneur à 4 cœurs partagés, sans bridage CPU ni réseau, dist/ servi en local sans compression (octets non compressés, en-têtes inclus), réseau extérieur coupé (mode invité/local). « cold » = première visite, cache vide ; « warm » = seconde visite dans le même contexte, avec les règles de cache de netlify.toml (HTML revalidé par ETag). Médiane de RUNS passages. Comparer les labels entre eux, pas à un seuil mobile.";
doc.tool = "tools/v2/b2-perf.mjs";
doc[LABEL] = run;
writeFileSync(OUT, JSON.stringify(doc, null, 2) + "\n");
console.log(`written ${OUT} [${LABEL}]`);
