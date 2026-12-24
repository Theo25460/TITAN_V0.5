// Lot D (sport excellence): progression answers on the stats page and on the page of a session. Local history only, nothing is sent.
import { plat } from "./_seance.mjs";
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

const HISTORY = [
  { id: "r1", client_event_id: "r1", sport: "running", date: "2026-09-08T08:00:00Z", val: 10, unit: "km", details: { duration: 60 } },
  { id: "r2", client_event_id: "r2", sport: "running", date: "2026-09-15T08:00:00Z", val: 10, unit: "km", details: { duration: 59 } },
  { id: "r3", client_event_id: "r3", sport: "running", date: "2026-10-20T08:00:00Z", val: 10, unit: "km", details: { duration: 55 } },
  { id: "r4", client_event_id: "r4", sport: "running", date: "2026-10-27T08:00:00Z", val: 10.3, unit: "km", details: { duration: 54 } },
  { id: "s1", client_event_id: "s1", sport: "swimming", date: "2026-10-22T08:00:00Z", val: 1500, unit: "m", details: { duration: 35 } },
  { id: "y1", client_event_id: "y1", sport: "yoga", date: "2026-10-25T08:00:00Z", val: 45, unit: "min", details: { duration: 45 } },
  { id: "h1", client_event_id: "h1", sport: "running", date: "2026-10-26T08:00:00Z", val: 10, unit: "km", details: { duration: 40 }, is_suspicious: true },
];

async function open(path) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: "UTC", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.clock.setFixedTime(new Date("2026-10-30T12:00:00Z"));
  await page.goto(BASE + path);
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.evaluate((h) => { window.state.history = h; window.dispatchEvent(new Event("titan:history-updated")); }, HISTORY);
  return { context, page, errors };
}

test("Statistiques d'un sport : son allure à distance comparable, une séance en vérification jamais prise pour repère", async () => {
  const { context, page, errors } = await open("/stats?sport=running&periode=1a");
  try {
    await page.locator("[data-reponse-id]").first().waitFor();
    const text = plat(await page.locator(".pg-main").innerText());
    assert.match(text, /5:\d\d/);
    assert.doesNotMatch(text, /4:00/, "the held 40-minute 10 km is not a reference");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("La page d'une séance la compare aux siennes, valeurs mesurées seulement", async () => {
  const { context, page, errors } = await open("/journal");
  try {
    await page.locator('[data-liste] [data-open="r4"]').click();
    await page.locator('[data-fiche="r4"][data-pret="true"]').waitFor();
    assert.equal(plat(await page.locator("[data-phrase]").innerText()), "Ta sortie la plus rapide sur cette distance depuis septembre.", "la course de 40 minutes, en vérification, ne compte pas");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
