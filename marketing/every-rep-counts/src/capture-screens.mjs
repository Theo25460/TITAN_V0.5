// Captures the REAL TITAN interfaces shown on the 3D phone (12–16 s).
// Serves the repository root with the project's own static server, opens app pages in Chromium as a simulated signed-in
// account (tools/visual/fixture-connected.mjs, the same fixture as the visual bench) and refuses EVERY request that leaves
// 127.0.0.1: no production data is read, no Supabase call is made (CLAUDE.md, D1).
//   node src/capture-screens.mjs            → assets/screens/<name>.webp (390×844 CSS px at 3×)
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { chromium } from "./pw.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "../../..");
const OUT = resolve(HERE, "../assets/screens");
const PORT = 4391;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES = { qg: "/aujourdhui", progres: "/stats", aventure: "/adventure" };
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
  for (const [name, path] of Object.entries(PAGES)) {
    if (only.length && !only.includes(name)) continue;
    const page = await context.newPage();
    await page.goto(BASE + path, { waitUntil: "load", timeout: 45000 });
    await page.waitForFunction(owner => window.state?.user?.id === owner && window.titanCloudHistoryLoadedAt, connected.owner, { timeout: 8000 }).catch(() => {});
    await page.evaluate(installConnected, connected).catch(() => {});
    await page.waitForTimeout(2500);
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const png = join(OUT, `${name}.png`);
    await page.screenshot({ path: png });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-quality", "92", join(OUT, `${name}.webp`)]);
    rmSync(png);
    console.log("captured", name);
    await page.close();
  }
} finally { await browser.close(); server.kill(); }
