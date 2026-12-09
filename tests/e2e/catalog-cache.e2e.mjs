// IDEA09: a recent copy of the shared catalogues is reused without asking the server again; an old one is refreshed.
// The remote side is synthetic; nothing leaves the machine.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const SPORT = { id: "running", label: "Course à pied", category: "cardio", unit: "km", form_type: "distance", extra_fields: [], is_active: true };
// opts.server: the version titan_catalog_version_v1 answers ("absent" = function not deployed); opts.cachedVersion: the version
// stored with the local copy; opts.noCache: first visit, nothing stored.
async function visit(ageMs, path = "/aujourdhui", opts = {}) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const seen = [];
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    if (!url.pathname.startsWith("/rest/v1/")) return route.abort("internetdisconnected");
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    seen.push(url.pathname.replace("/rest/v1/", ""));
    if (opts.delay) await new Promise((r) => setTimeout(r, opts.delay));
    if (url.pathname.endsWith("/rpc/titan_catalog_version_v1") && opts.server !== undefined) {
      if (opts.server === "absent") return route.fulfill({ status: 404, contentType: "application/json", headers: cors, body: JSON.stringify({ code: "PGRST202", message: "Could not find the function public.titan_catalog_version_v1" }) });
      return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ sports: opts.server }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: url.pathname.endsWith("/sports") ? JSON.stringify([SPORT]) : "[]" });
  });
  await context.addInitScript(({ age, sport, cachedVersion, noCache, readAge, foreign }) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    if (noCache) return;
    localStorage.setItem("titan_data_cache_v2", JSON.stringify({ version: "v2", cachedAt: Date.now() - age, ...(cachedVersion ? { sportsVersion: cachedVersion } : {}), ...(readAge ? { sportsReadAt: Date.now() - readAge } : {}), data: { mobs: [], bosses: [], creatures: [], talents: [], sports: [sport], achievements: [], globalConf: [], funStats: [], shopItems: [], userUnlocks: foreign ? [{ achievement_id: "foreign-trophy" }] : [], shopHistory: [], socialChallenges: [] }, ...(foreign ? { owner: "someone-else" } : {}) }));
  }, { age: ageMs, sport: { ...SPORT, label: opts.cachedLabel || SPORT.label }, cachedVersion: opts.cachedVersion || "", noCache: !!opts.noCache, readAge: opts.readAge || 0, foreign: !!opts.foreign });
  const page = await context.newPage();
  await page.goto(BASE + path);
  await page.waitForFunction(() => window.TITAN_DB_STATUS && window.TITAN_DB_STATUS.cache, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  const state = await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem("titan_data_cache_v2") || "{}");
    return { unlocked: window.state?.user?.unlockedAchievements || [], owner: stored.owner, me: window.state?.user?.id || null, reused: !!window.TITAN_DB_STATUS.catalogReused, sportsReused: !!window.TITAN_DB_STATUS.sportsReused, cachedAt: stored.cachedAt, storedVersion: stored.sportsVersion, sportsReadAt: stored.sportsReadAt, label: window.SPORTS_CONFIG?.running?.label, absentAt: localStorage.getItem("titan_catalog_version_absent_at") };
  });
  await context.close();
  return { seen, ...state };
}

test("catalogue cache: a copy of 2 minutes is reused, the server is not asked for the sports", async () => {
  const r = await visit(2 * 60 * 1000);
  assert.equal(r.reused, true);
  assert.ok(!r.seen.some(p => p.startsWith("sports")), `no sports request: ${r.seen.join(",")}`);
  assert.ok(Date.now() - r.cachedAt > 60 * 1000, "reusing never refreshes the age of the copy");
});

test("catalogue cache: a copy of 30 minutes is refreshed from the server", async () => {
  const r = await visit(30 * 60 * 1000);
  assert.equal(r.reused, false);
  assert.ok(r.seen.some(p => p.startsWith("sports")), `sports requested: ${r.seen.join(",")}`);
});

// D1: past 10 minutes, the ~880 KB sports table is read again only when the server version differs from the one stored with the copy.
const sportsReads = r => r.seen.filter(p => p.startsWith("sports")).length;
const versionReads = r => r.seen.filter(p => p === "rpc/titan_catalog_version_v1").length;

test("sports version: an old copy whose version is unchanged is reused, only the version is asked", async () => {
  const r = await visit(30 * 60 * 1000, "/aujourdhui", { server: "7.1700000000", cachedVersion: "7.1700000000", cachedLabel: "Course (copie)" });
  assert.equal(sportsReads(r), 0, `no sports request: ${r.seen.join(",")}`);
  assert.equal(versionReads(r), 1);
  assert.equal(r.sportsReused, true);
  assert.equal(r.label, "Course (copie)", "the stored copy is the one shown");
  assert.equal(r.storedVersion, "7.1700000000");
  assert.ok(Date.now() - r.sportsReadAt > 20 * 60 * 1000, "reusing the copy keeps the time of the last full read");
});

test("sports version: a copy last read in full eight days ago is read again, even when visited yesterday", async () => {
  const r = await visit(24 * 60 * 60 * 1000, "/aujourdhui", { server: "7.1700000000", cachedVersion: "7.1700000000", readAge: 8 * 24 * 60 * 60 * 1000 });
  assert.equal(sportsReads(r), 1, `sports read: ${r.seen.join(",")}`);
  assert.ok(Date.now() - r.sportsReadAt < 60 * 1000, "the full read is dated now");
});

test("sports version: a changed version reads the table and stores the new version with it", async () => {
  const r = await visit(30 * 60 * 1000, "/aujourdhui", { server: "8.1700000100", cachedVersion: "7.1700000000", cachedLabel: "Course (copie)" });
  assert.equal(sportsReads(r), 1, `sports read: ${r.seen.join(",")}`);
  assert.equal(r.sportsReused, false);
  assert.equal(r.label, SPORT.label, "the server copy replaces the stored one");
  assert.equal(r.storedVersion, "8.1700000100");
});

test("sports version: a copy stored without a version is read again", async () => {
  const r = await visit(30 * 60 * 1000, "/aujourdhui", { server: "7.1700000000" });
  assert.equal(sportsReads(r), 1);
  assert.equal(r.storedVersion, "7.1700000000");
});

test("sports version: a copy older than seven days is read again even with the same version", async () => {
  const r = await visit(8 * 24 * 60 * 60 * 1000, "/aujourdhui", { server: "7.1700000000", cachedVersion: "7.1700000000" });
  assert.equal(sportsReads(r), 1);
});

test("sports version: a first visit reads the version then the table, and keeps both", async () => {
  const r = await visit(0, "/aujourdhui", { server: "7.1700000000", noCache: true });
  assert.equal(sportsReads(r), 1);
  assert.equal(versionReads(r), 1);
  assert.equal(r.storedVersion, "7.1700000000");
});

test("sports version: without the server function the table is read as before and the absence is remembered", async () => {
  const first = await visit(30 * 60 * 1000, "/aujourdhui", { server: "absent", cachedVersion: "7.1700000000" });
  assert.equal(sportsReads(first), 1, `sports read: ${first.seen.join(",")}`);
  assert.equal(first.storedVersion, "", "no version is stored when the server gives none");
  assert.ok(Number(first.absentAt) > 0, "the absence is remembered");
});

test("E4.1 (E1-R-08): a warm cache written by another account lends its catalogues, never its achievements", async () => {
  // The server answers late: what is on screen meanwhile comes from the warm cache alone.
  const r = await visit(2 * 60 * 1000, "/aujourdhui", { foreign: true, delay: 5000 });
  assert.deepEqual(r.unlocked.filter((a) => a === "foreign-trophy"), [], "another account's achievement is not applied");
  assert.equal(r.reused, true, "the catalogues of the copy are still reused");
});

test("E4.1 (E1-R-08): the copy written after a read names its account", async () => {
  const r = await visit(30 * 60 * 1000);
  assert.ok(r.me && r.owner === r.me, `owner ${r.owner} for ${r.me}`);
});
