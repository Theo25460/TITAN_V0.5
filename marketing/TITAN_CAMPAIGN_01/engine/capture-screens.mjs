// Captures the REAL TITAN interfaces shown in the five films.
// Serves the repository root with the project's own static server, opens app pages in Chromium as the simulated signed-in
// account of the visual bench (tools/visual/fixture-connected.mjs) and refuses EVERY request that leaves 127.0.0.1:
// no production data is read and no Supabase call is made (CLAUDE.md, D1). Feature flags are replayed from the recorded
// production set (tools/visual/flags-production.json), so a screen that production hides is hidden here too.
//   node engine/capture-screens.mjs [name …]   → assets/screens/<name>.webp (390×844 CSS px at 3×)
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { chromium } from "./pw.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "../../..");
const OUT = resolve(HERE, "../assets/screens");
const PORT = 4392;
const BASE = `http://127.0.0.1:${PORT}`;

// A confirmed running session as the server receipt describes it: the session recap ("moment") is opened by the app's own
// code (window.TitanMoment.open), with the reward fields it reads (js/app/moment.js). Demo values of the simulated account.
const MOMENT_LOG = (now) => ({
  id: "00000000-0000-4000-8000-00000000c001", sport: "running", date: now, val: 8.4, unit: "km", xp: 260, syncStatus: "confirmed",
  details: { duration: 46, bio: { rpe: 7 }, serverReward: { xp: 260, requested_xp: 260, leveled_up: 1, level_after: 15, xp_after: 40, credits: 0 } },
});

const PAGES = {
  qg: { path: "/aujourdhui" },
  classement: { path: "/aujourdhui", open: "Classement entre amis", scrollTo: "[data-rk]" },
  progres: { path: "/stats" },
  aventure: { path: "/adventure" },
  quetes: { path: "/adventure#quetes" },
  seance: { path: "/training" },
  defis: { path: "/social#defis" },
  moment: { path: "/journal", moment: true },
};
const only = process.argv.slice(2);

const { buildConnectedData, connectedScript, installConnected } = await import(join(REPO, "tools/visual/fixture-connected.mjs"));
const set = JSON.parse(readFileSync(join(REPO, "tools/visual/flags-production.json"), "utf8"));
const flagBody = JSON.stringify({ flags: set.flags, version: set.version });
const connected = buildConnectedData({ live: false, flags: true });

mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ["tools/local-static-server.mjs"], { cwd: REPO, env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" }, stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch (_) {} });
  // D1: everything outside the local server is cut; only the feature-flag answer is played from the recorded production set.
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => {
    if (/\/rpc\/titan_feature_flags_v1$/.test(new URL(route.request().url()).pathname)) return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: flagBody });
    return route.abort("internetdisconnected");
  });
  await context.route(url => url.host === `127.0.0.1:${PORT}` && /\/js\/config\.js$/.test(url.pathname), async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + connectedScript(connected) });
  });
  for (const [name, spec] of Object.entries(PAGES)) {
    if (only.length && !only.includes(name)) continue;
    const page = await context.newPage();
    await page.goto(BASE + spec.path, { waitUntil: "load", timeout: 45000 });
    await page.waitForFunction(owner => window.state?.user?.id === owner && window.titanCloudHistoryLoadedAt, connected.owner, { timeout: 8000 }).catch(() => {});
    await page.evaluate(installConnected, connected).catch(() => {});
    await page.waitForTimeout(2500);
    if (spec.open) {
      await page.getByText(spec.open, { exact: true }).first().click().catch(() => {});
      await page.waitForTimeout(1500);
    }
    if (spec.scrollTo) {
      await page.evaluate(sel => { const el = document.querySelector(sel); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70); }, spec.scrollTo);
      await page.waitForTimeout(600);
    }
    if (spec.moment) {
      await page.evaluate(log => { window.state.history = [log, ...(window.state.history || [])]; window.TitanMoment.open(log); }, MOMENT_LOG(new Date().toISOString()));
      await page.waitForSelector("dialog[open]", { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(2500);
    }
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const png = join(OUT, `${name}.png`);
    await page.screenshot({ path: png });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-quality", "92", join(OUT, `${name}.webp`)]);
    rmSync(png);
    console.log("captured", name);
    await page.close();
  }
} finally { await browser.close(); server.kill(); }
