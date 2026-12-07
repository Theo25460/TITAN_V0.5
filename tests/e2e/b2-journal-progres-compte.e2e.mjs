// B2 lot « Journal, Progrès, Compte » (SIM-10, SIM-11, SIM-15, SIM-16, R-16, R-18) on the real built pages. A discovery visitor with a
// synthetic history held in memory, or the connected fixture of tools/visual (it plays the server inside the page); every outside
// request is blocked, nothing is written anywhere.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { buildConnectedData, connectedScript } from "../../tools/visual/fixture-connected.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const FLAGS = JSON.parse(readFileSync(ROOT + "tools/visual/flags-production.json", "utf8"));
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready, "local server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

/* ---------- Profil (R-18, SIM-15) ---------- */
async function connected(path, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  const host = new URL(BASE).host;
  await context.route(url => url.host !== host, route => /\/rpc\/titan_feature_flags_v1$/.test(new URL(route.request().url()).pathname)
    ? route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ flags: FLAGS.flags, version: FLAGS.version }) })
    : route.abort("internetdisconnected"));
  const script = connectedScript(buildConnectedData());
  await context.route(url => url.host === host && /\/js\/config\.js$/.test(url.pathname), async route => { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()) + script }); });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.titanFlags?.enabled("screens.activityhub"), null, { timeout: 10000 });
  return { page, context, errors };
}

test("profil (R-18): the redraws of the loading page keep the nodes that did not change, an open group and the focus", async () => {
  const { page, context, errors } = await connected("/profile");
  try {
    await page.locator(".pf-ways").waitFor();
    // Held by reference (an attribute would itself be a difference the redraw puts back).
    await page.evaluate(() => { window.b2Ways = document.querySelector(".pf-ways"); window.b2Hero = document.querySelector(".pf-hero"); });
    // The page is drawn again on every history, queue and adventure event: a dozen while it loads, more here on purpose.
    for (const ev of ["titan:history-updated", "titan:pending-changed", "titan:adventure-updated", "titan:history-updated"]) {
      await page.evaluate(ev => window.dispatchEvent(new Event(ev)), ev);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => document.querySelector(".pf-ways") === window.b2Ways && window.b2Ways.isConnected), true, "the three ways out are the same nodes, never swapped under a reader");
    assert.equal(await page.evaluate(() => document.querySelector(".pf-hero") === window.b2Hero), true);
    // An open group stays open and its summary keeps the focus through a redraw.
    const summary = page.locator('[data-profile-group="account"] > summary');
    await summary.focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.locator('[data-profile-group="account"]').getAttribute("open"), "");
    await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
    await page.waitForTimeout(120);
    assert.equal(await page.locator('[data-profile-group="account"]').getAttribute("open"), "");
    assert.equal(await page.evaluate(() => document.activeElement?.closest("[data-profile-group]")?.dataset.profileGroup), "account");
    // A switch whose save is refused is still put back by the redraw (its markup wins over the unsaved click).
    const analytics = page.locator("#profil [data-analytics]");
    const was = await analytics.isChecked();
    await page.evaluate(() => { const box = document.querySelector("#profil [data-analytics]"); box.checked = !box.checked; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForTimeout(120);
    assert.equal(await analytics.isChecked(), was);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
