#!/usr/bin/env node
// B3 U5 — journal search on 10 000 local sessions, measure only (changes nothing in the product).
// Serves <root>/dist on a free local port, Chromium headless, outside network cut, guest/local mode, reduced motion, clock fixed
// at 30/11/2026 09:00 UTC. Injects 10 000 sessions over 12 sports into window.state.history exactly as tools/v2/b2-ux-capture.mjs
// injects its 400, then for each query and each of RUNS repetitions measures, in the page:
//   felt   — from the input event in the search field to the first DOM change of the journal after it (debounce of 120 ms included: what a person waits);
//   filter — the cost of TitanHistoryWindow.select on the cached index (the work itself, without the debounce);
//   index  — the first build of the index for the 10 000 sessions (once per history change).
// Usage: pnpm run build && node tools/v2/b3-perf.mjs [--root <repo copy with dist/>] [--label apres] [--out docs/v2/b3/B3_PERF.json]
//        [RUNS=10] [WIDTH=390] [N=10000]. Values are relative (shared container CPU, no throttling): not a phone.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { chromium } from "playwright";

const REPO = new URL("../..", import.meta.url).pathname;
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = resolve(arg("--root", REPO));
const LABEL = arg("--label", "apres");
const OUT = resolve(REPO, arg("--out", "docs/v2/b3/B3_PERF.json"));
const RUNS = Number(process.env.RUNS || 10);
const WIDTH = Number(process.env.WIDTH || 390);
const N = Number(process.env.N || 10000);
const QUERIES = ["course", "vélo", "nat", "escalade", "muscu", "zzz-introuvable"];
let commit = "unknown";
try { commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(); } catch {}

const port = await new Promise((r) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => r(n)); }); });
const BASE = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [resolve(REPO, "tools/serve-public.mjs"), String(port)], { cwd: ROOT, stdio: "ignore" });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const stats = (a) => { const s = [...a].sort((x, y) => x - y); const q = (p) => s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; return { n: s.length, median: q(0.5), p95: q(0.95), max: s[s.length - 1] }; };
const result = { label: LABEL, commit, measuredAt: new Date().toISOString(), runs: RUNS, width: WIDTH, sessions: N, queries: {}, errors: [] };
try {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: WIDTH < 768 ? 844 : 900 }, timezoneId: "Europe/Paris", locale: "fr-FR", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  const page = await context.newPage();
  page.on("pageerror", (e) => result.errors.push(e.message.slice(0, 200)));
  await page.clock.setFixedTime(new Date("2026-11-30T09:00:00Z"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(BASE + "/journal", { waitUntil: "load", timeout: 30000 });
  await page.waitForFunction(() => window.state && window.SPORTS_CONFIG && window.TitanHistoryWindow, null, { timeout: 15000 });
  result.index = await page.evaluate((n) => {
    const sports = Object.keys(window.SPORTS_CONFIG).slice(0, 12), day = 86400000, now = new Date("2026-11-30T08:00:00Z").getTime();
    window.state.history = Array.from({ length: n }, (_, i) => {
      const sport = sports[i % sports.length], minutes = 25 + ((i * 7) % 80);
      return { id: `p${i}`, sport, date: new Date(now - Math.floor((i * 3650) / n) * day - (i % 5) * 3600000).toISOString(), val: minutes, unit: "min", xp: 20 + (i % 40), details: { duration: minutes, rpe: 3 + (i % 6), note: i % 9 === 0 ? "sortie avec le club" : "" } };
    });
    const W = window.TitanHistoryWindow, SP = window.TitanSports;
    const t0 = performance.now();
    const index = W.buildIndex(window.state.history, { familyOf: (s) => SP.familyOf(s), textOf: (l) => [SP.label(l.sport), l.details?.note].join(" ") });
    const ms = performance.now() - t0;
    window.__b3index = index;
    window.dispatchEvent(new Event("titan:history-updated"));
    return { buildMs: Math.round(ms * 10) / 10, size: n };
  }, N);
  await page.locator('[data-outil="chercher"]').click({ timeout: 15000 });
  await page.waitForSelector("[data-champ]", { timeout: 15000 });
  await page.waitForTimeout(800);
  for (const q of QUERIES) {
    const felt = [], filter = [];
    for (let r = 0; r < RUNS; r++) {
      const m = await page.evaluate(async (query) => {
        const input = document.querySelector("[data-champ]");
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((res) => setTimeout(res, 300));
        const target = document.querySelector("main") || document.body;
        const t0 = performance.now();
        const changed = new Promise((res) => {
          const obs = new MutationObserver(() => { obs.disconnect(); res(performance.now()); });
          obs.observe(target, { childList: true, subtree: true, characterData: true });
          setTimeout(() => { obs.disconnect(); res(null); }, 3000);
        });
        input.value = query;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        const t1 = await changed;
        const f0 = performance.now();
        window.TitanHistoryWindow.select(window.__b3index, { since: -Infinity, family: "all", day: null, q: query });
        const f1 = performance.now();
        return { felt: t1 === null ? null : t1 - t0, filter: f1 - f0 };
      }, q);
      if (m.felt !== null) felt.push(Math.round(m.felt * 10) / 10);
      filter.push(Math.round(m.filter * 100) / 100);
    }
    result.queries[q] = { felt: stats(felt), filter: stats(filter), feltMissing: RUNS - felt.length };
  }
  const allFelt = Object.values(result.queries).flatMap((v) => (v.felt.n ? [v.felt.p95] : []));
  const allFilter = Object.values(result.queries).map((v) => v.filter.p95);
  result.summary = { worstFeltP95: Math.max(...allFelt), worstFilterP95: Math.max(...allFilter), threshold: "recherche locale p95 ≤ 300 ms (cible U5)" };
  await context.close();
} catch (e) { result.errors.push(`run: ${e.message.slice(0, 200)}`); }
await browser.close();
server.kill();
const doc = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { note: "Valeurs relatives : Chromium headless, conteneur partagé, sans bridage ; pas un téléphone. Comparer les labels entre eux.", tool: "tools/v2/b3-perf.mjs" };
doc[LABEL] = result;
writeFileSync(OUT, JSON.stringify(doc, null, 1) + "\n");
console.log(JSON.stringify({ label: LABEL, index: result.index, summary: result.summary, errors: result.errors.length }, null, 1));
