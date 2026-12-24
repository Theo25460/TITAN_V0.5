// Planning : la pause de la cadence. Carnet local, rien n'est envoyé.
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

test("the planner can pause and resume this week's cadence without changing the journal", async () => {
  const context = await browser.newContext({ timezoneId: "UTC", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  try {
    await page.clock.setFixedTime(new Date("2026-10-15T12:00:00Z"));
    await page.goto(BASE + "/prevoir");
    await page.locator(".pv-week").waitFor();
    const history = await page.evaluate(() => JSON.stringify(window.state.history));
    await page.getByRole("button", { name: "Mettre la cadence en pause" }).click({ timeout: 3000 });
    await page.getByRole("heading", { name: "Cadence en pause" }).waitFor({ state: "visible" });
    assert.deepEqual(await page.evaluate(() => window.TitanData.cadenceSettings().pauses), ["2026-10-12"]);
    await page.getByRole("button", { name: "Reprendre la cadence" }).click();
    await page.getByRole("button", { name: "Mettre la cadence en pause" }).waitFor({ state: "visible" });
    assert.deepEqual(await page.evaluate(() => window.TitanData.cadenceSettings().pauses), []);
    assert.equal(await page.evaluate(() => JSON.stringify(window.state.history)), history);
  } finally { await context.close(); }
});
