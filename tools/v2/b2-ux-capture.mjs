#!/usr/bin/env node
// B2 — captures of the implemented interface on the real build (dist/), with the SAME data and dimensions as the A3 baseline
// (tools/v2/a3-ux-baseline.mjs): outside network cut, clock fixed at 30/11/2026 09:00 UTC, reduced motion, states « guest » (new visitor)
// and « populated » (400 local sessions over 12 sports). It adds the first view (viewport only) beside the full page, optional flags
// forced on the visitor's cached flags (FLAGS=screens.nav_b1,…) and named set-ups that seed a local state before the page reads it.
// Usage: pnpm run build && node tools/v2/b2-ux-capture.mjs <outDir> [ONLY=qg,seance] [WIDTHS=320,390,1440] [FLAGS=…] [TAG=suffix]
// Writes <outDir>/<page>-<state>[-tag]-<width>[-fold].jpg and <outDir>/report[-tag].json. Measures only; changes nothing.
import { mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const out = process.argv[2];
if (!out) throw new Error("usage: b2-ux-capture.mjs <outDir>");
mkdirSync(out, { recursive: true });
const env = (k, d) => (process.env[k] ? process.env[k].split(",").filter(Boolean) : d);
const PAGES = [
  ["qg", "/aujourdhui"], ["seance", "/training"], ["live", "/seance-live"], ["sortie-gps", "/sortie"], ["prevoir", "/prevoir"],
  ["progres", "/stats"], ["journal", "/journal"], ["records", "/records"], ["objectifs", "/objectifs"], ["carriere", "/stats?periode=tout"],
  ["aventure", "/adventure"], ["profil", "/profile"], ["communaute", "/social"], ["coaching", "/coaching"], ["atelier", "/boutique"],
  ["assistance", "/service"], ["onboarding", "/onboarding"], ["fonctions", "/fonctions"],
];
const ONLY = env("ONLY", []);
const WIDTHS = env("WIDTHS", ["320", "390", "1440"]).map(Number);
const STATES = env("STATES", ["guest", "populated"]);
const FLAGS = env("FLAGS", []);
const TAG = process.env.TAG ? `-${process.env.TAG}` : "";
const SETUP = process.env.SETUP || ""; // draft | outing | empty-draft

const port = await new Promise((r) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => r(n)); }); });
const BASE = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const results = [];

async function shoot(name, path, state, width) {
  const height = width < 768 ? 844 : 900;
  const context = await browser.newContext({ viewport: { width, height }, timezoneId: "Europe/Paris", locale: "fr-FR", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  await context.addInitScript(({ flags, setup }) => {
    try {
      localStorage.setItem("titan_ga4_consent_v1", "denied");
      if (flags.length) localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now() + 864e5, flags: Object.fromEntries(flags.map((f) => [f, true])) }));
      if (setup) localStorage.setItem("titan_b2_capture_setup", setup);
    } catch {}
  }, { flags: FLAGS, setup: SETUP });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  await page.clock.setFixedTime(new Date("2026-11-30T09:00:00Z"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 20000 });
    await page.waitForFunction(() => !window.state || window.state.user || window.state.guest !== undefined, null, { timeout: 10000 }).catch(() => {});
    if (state === "populated") {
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
    if (SETUP) await page.evaluate((setup) => {
      const id = window.state?.user?.id;
      if (!id) return;
      const base = { sport: "running", step: "form", when: "now", date: "2026-11-30", time: "09:30", distance: "", meters: "", value: "", durH: "", durM: "", durS: "", elevation: "", pool: "25", exercises: [], climbing: { discipline: "Bloc", location: "Salle", system: "Fontainebleau bloc", belay: "", attempts: "", successes: "", best: "" }, extras: {}, rpe: null, note: "", gpx: null, updatedAt: new Date("2026-11-30T08:42:00Z").getTime() };
      if (setup === "empty-draft") localStorage.setItem(`titan_seance_draft_v3:${id}`, JSON.stringify(base));
      if (setup === "draft") localStorage.setItem(`titan_seance_draft_v3:${id}`, JSON.stringify({ ...base, distance: "8,4", durM: "47" }));
      if (setup === "outing") localStorage.setItem(`titan.gps.marker.v1:${id}`, JSON.stringify({ owner: id, sport: "cycling", status: "paused", startedAt: new Date("2026-11-30T08:10:00Z").getTime(), at: Date.now() }));
      if (setup === "outing-ended") localStorage.setItem(`titan.gps.marker.v1:${id}`, JSON.stringify({ owner: id, sport: "running", status: "ended", startedAt: new Date("2026-11-30T07:30:00Z").getTime(), at: Date.now() }));
      window.dispatchEvent(new Event("titan:history-updated"));
    }, SETUP);
    await page.waitForTimeout(1200);
  } catch (e) { errors.push(`navigation: ${e.message.slice(0, 160)}`); }
  const dom = await page.evaluate((phone) => {
    const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const nav = [...document.querySelectorAll(".asc-tabbar a, .asc-tabbar button")].filter(visible).map((a) => (a.textContent || "").trim().replace(/\s+/g, " "));
    const rail = [...document.querySelectorAll(".asc-rail a")].filter(visible).map((a) => (a.textContent || "").trim().replace(/\s+/g, " ")).filter(Boolean);
    const interactive = [...document.querySelectorAll("a[href], button, input, select, textarea, summary, [role=button]")].filter(visible);
    const small = interactive.filter((el) => { const r = el.getBoundingClientRect(); return phone && (r.height < 44 && r.width < 44) && !el.closest("p, li, .asc-small") && el.tagName !== "INPUT"; }).map((el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40));
    const hero = document.querySelector("#qg [data-partie=aujourdhui] .bt");
    const steps = document.querySelector("[data-steps-glance]");
    const fold = innerHeight - (document.querySelector(".asc-tabbar")?.getBoundingClientRect().height || 0);
    return {
      title: document.title, overflowX: document.documentElement.scrollWidth > innerWidth + 1, scrollHeight: document.documentElement.scrollHeight,
      tabs: nav, rail, smallTargets: small.slice(0, 12), smallCount: small.length,
      heroInFirstView: hero ? hero.getBoundingClientRect().bottom <= fold : null, heroBottom: hero ? Math.round(hero.getBoundingClientRect().bottom) : null,
      stepsInFirstView: steps ? steps.getBoundingClientRect().bottom <= fold : null,
      heroTitle: (document.querySelector("#ac-titre")?.textContent || "").trim(),
    };
  }, width < 768).catch((e) => ({ error: String(e).slice(0, 120) }));
  let axe = null;
  try {
    await page.addScriptTag({ path: ROOT + "node_modules/axe-core/axe.min.js" });
    axe = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }).then((r) => r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))));
  } catch { axe = null; }
  const file = `${out}/${name}-${state}${TAG}-${width}`;
  await page.screenshot({ path: `${file}-fold.jpg`, type: "jpeg", quality: 60 }).catch(() => {});
  const h = Math.min(dom.scrollHeight || height, width < 768 ? 3200 : 2400);
  await page.screenshot({ path: `${file}.jpg`, type: "jpeg", quality: 55, clip: { x: 0, y: 0, width, height: h }, fullPage: true }).catch(() => {});
  results.push({ page: name, path, state, width, flags: FLAGS, setup: SETUP, ...dom, axe, errors });
  await context.close();
}

for (const [name, path] of PAGES.filter(([n]) => !ONLY.length || ONLY.includes(n)))
  for (const state of STATES) for (const width of WIDTHS) { await shoot(name, path, state, width); process.stdout.write("."); }
await browser.close();
server.kill();
writeFileSync(`${out}/report${TAG}.json`, JSON.stringify({ generated: new Date().toISOString(), note: "dist/ local, outside network cut, clock 30/11/2026, same data as A3; Chromium headless: relative values, not a phone", results }, null, 1));
const bad = results.filter((r) => r.errors.length || r.overflowX);
console.log(`\n${results.length} captures → ${out} · erreurs JS ${results.filter((r) => r.errors.length).length} · débordements ${results.filter((r) => r.overflowX).length} · axe ${results.reduce((n, r) => n + (r.axe?.length || 0), 0)}`);
for (const r of bad) console.log(" !", r.page, r.state, r.width, r.overflowX ? "overflow" : "", r.errors.join(" | "));
