#!/usr/bin/env node
// A3 — UX/UI baseline of the consolidated V2.0 candidate, for B1 (measure only, changes nothing in the product).
// Serves dist/ (run `pnpm run build` first), opens every application and public page in Chromium with the network to the outside
// world cut (no Supabase, no analytics: the guest/local mode of the site), at several widths and in two data states
// (new guest, populated account of 400 local sessions), and records per page: time until the page is usable, JS heap,
// requests and bytes, horizontal overflow, axe WCAG A/AA violations, visible navigation entries and interactive elements.
// Usage: node tools/v2/a3-ux-baseline.mjs <outDir> [--shots]
// Writes <outDir>/web-baseline.json and, with --shots, JPEG captures <outDir>/web/<page>-<state>-<width>.jpg.
import { mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const out = process.argv[2];
const SHOTS = process.argv.includes("--shots");
if (!out) throw new Error("usage: a3-ux-baseline.mjs <outDir> [--shots]");
mkdirSync(`${out}/web`, { recursive: true });

const APP = [
  ["qg", "/aujourdhui"], ["seance", "/training"], ["live", "/seance-live"], ["sortie-gps", "/sortie"], ["prevoir", "/prevoir"],
  ["progres", "/stats"], ["journal", "/journal"], ["records", "/records"], ["objectifs", "/objectifs"], ["carriere", "/stats?periode=tout"],
  ["aventure", "/adventure"], ["profil", "/profile"], ["communaute", "/social"], ["defi", "/defi"], ["coaching", "/coaching"],
  ["athlete", "/athlete"], ["atelier-boutique", "/boutique"], ["assistance", "/service"], ["titan-plus", "/titan-plus"],
  ["onboarding", "/onboarding"], ["login", "/login"], ["recours", "/recours"],
];
const PUBLIC = [
  ["accueil", "/"], ["fonctionnalites", "/fonctionnalites"], ["pour-les-coachs", "/pour-les-coachs"], ["sports", "/sports"],
  ["debuter", "/debuter-titan"], ["niveaux-xp", "/niveaux-et-xp"], ["legal-confidentialite", "/legal_privacy"],
  ["supprimer-compte", "/supprimer-mon-compte"], ["changelog", "/changelog"],
];
const WIDTHS = [320, 390, 414, 768, 1440];
const SHOT_WIDTHS = [390, 1440];

const port = await new Promise((r) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => r(n)); }); });
const BASE = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const results = [];

async function measure(name, path, { width, state, kind }) {
  const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 }, timezoneId: "Europe/Paris", locale: "fr-FR", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  // The consent banner is part of the first visit; it is recorded once (accueil, guest) and accepted-as-refused elsewhere
  // so the capture shows the page itself.
  if (!(kind === "public" && name === "accueil" && state === "guest")) {
    await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  }
  const page = await context.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  let requests = 0, bytes = 0;
  page.on("requestfinished", async (req) => { requests++; try { const s = await req.sizes(); bytes += s.responseBodySize + s.responseHeadersSize; } catch {} });
  await page.clock.setFixedTime(new Date("2026-11-30T09:00:00Z"));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const t0 = Date.now();
  let ok = true, readyMs = null;
  try {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 20000 });
    // An application page is usable once its state has an account (guest or signed in); a page without application state
    // (assistance, athlete invitation, login, TITAN+) is usable at « load ».
    if (kind === "app" && (await page.evaluate(() => typeof window.state === "object" && window.state !== null))) {
      await page.waitForFunction(() => window.state && (window.state.user || window.state.guest !== undefined), null, { timeout: 10000 }).catch(() => {});
    }
    readyMs = Date.now() - t0;
    if (state === "populated" && kind === "app") {
      await page.evaluate(() => {
        if (!window.SPORTS_CONFIG || !window.state) return;
        const sports = Object.keys(window.SPORTS_CONFIG).slice(0, 12), day = 86400000, now = new Date("2026-11-30T08:00:00Z").getTime(), n = 400;
        window.state.history = Array.from({ length: n }, (_, i) => {
          const sport = sports[i % sports.length], minutes = 25 + ((i * 7) % 80);
          return { id: `p${i}`, sport, date: new Date(now - Math.floor((i * 365) / n) * day - (i % 5) * 3600000).toISOString(), val: minutes, unit: "min", xp: 20 + (i % 40), details: { duration: minutes, rpe: 3 + (i % 6) } };
        });
        window.dispatchEvent(new Event("titan:history-updated"));
      });
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(1200);
  } catch (e) { ok = false; errors.push(`navigation: ${e.message.slice(0, 160)}`); }
  const metrics = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const dom = await page.evaluate(() => {
    const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const nav = [...document.querySelectorAll(".asc-rail a, .asc-tabbar a, nav a")].filter(visible).map((a) => (a.textContent || "").trim().replace(/\s+/g, " ")).filter(Boolean);
    const interactive = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button], [tabindex]:not([tabindex='-1'])")].filter(visible);
    const small = interactive.filter((el) => { const r = el.getBoundingClientRect(); return (r.width < 24 || r.height < 24) && el.tagName !== "INPUT"; }).length;
    const text = document.body ? document.body.innerText : "";
    return {
      title: document.title,
      h1: (document.querySelector("h1")?.textContent || "").trim().slice(0, 120),
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      scrollHeight: document.documentElement.scrollHeight,
      nav: [...new Set(nav)].slice(0, 20),
      interactive: interactive.length,
      smallTargets: small,
      mentionsSteps: /\bpas\b/i.test(text) && /\d[\d\s ]*\s?pas\b/i.test(text),
      mentionsCoach: /coach/i.test(text),
      mentionsShop: /atelier|boutique/i.test(text),
      mentionsCommunity: /communaut/i.test(text),
    };
  }).catch(() => ({}));
  let axe = null;
  try {
    await page.addScriptTag({ path: ROOT + "node_modules/axe-core/axe.min.js" });
    axe = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }).then((r) => r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))));
  } catch { axe = null; }
  if (SHOTS && SHOT_WIDTHS.includes(width)) {
    const h = Math.min(dom.scrollHeight || 900, width < 768 ? 3200 : 2400);
    await page.screenshot({ path: `${out}/web/${name}-${state}-${width}.jpg`, type: "jpeg", quality: 55, clip: { x: 0, y: 0, width, height: h }, fullPage: true }).catch(() => {});
  }
  results.push({
    page: name, path, kind, state, width, ok, readyMs,
    jsHeapUsedMB: +(metrics.JSHeapUsedSize / 1048576).toFixed(1), nodes: metrics.Nodes, layoutCount: metrics.LayoutCount,
    taskDurationMs: Math.round((metrics.TaskDuration || 0) * 1000), requests, kB: Math.round(bytes / 1024),
    ...dom, axe, errors,
  });
  await context.close();
}

// ONLY=name,name re-measures some pages and merges them into an existing web-baseline.json.
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
const keep = (name) => !ONLY.length || ONLY.includes(name);
for (const [name, path] of APP.filter(([n]) => keep(n))) for (const state of ["guest", "populated"]) for (const width of WIDTHS) {
  if (state === "populated" && ![390, 1440].includes(width)) continue;
  await measure(name, path, { width, state, kind: "app" });
  process.stdout.write(".");
}
for (const [name, path] of PUBLIC.filter(([n]) => keep(n))) for (const width of WIDTHS) { await measure(name, path, { width, state: "guest", kind: "public" }); process.stdout.write("."); }
await browser.close(); server.kill();
let all = results;
if (ONLY.length) {
  const { readFileSync } = await import("node:fs");
  const prev = JSON.parse(readFileSync(`${out}/web-baseline.json`, "utf8")).results.filter((r) => !ONLY.includes(r.page));
  all = [...prev, ...results];
}
writeFileSync(`${out}/web-baseline.json`, JSON.stringify({ generated: new Date().toISOString(), note: "guest/local mode, outside network cut, Chromium headless on a 4-core container: relative values for B1/B3 comparison, not phone measurements", results: all }, null, 1));
console.log(`\n${results.length} measurements → ${out}/web-baseline.json`);
