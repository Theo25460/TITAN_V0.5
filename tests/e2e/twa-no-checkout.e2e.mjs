// GP01, AND02, L7 : dans l’application Android, l’offre (/profile#titan-plus) n’a aucun autre moyen de payer que Google ; sur le site, le bouton
// mène à Google Play (ABO-03) ; l’ancien achat du site ne paraît que si son interrupteur est forcé.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function offre(url, { webCheckout = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  // The dormant Paddle path can only be exercised by forcing the switch, the way tests stub other config.
  if (webCheckout) await context.addInitScript(() => Object.defineProperty(window, "TITAN_PAYMENTS", { configurable: true, get: () => ({ webCheckout: true }), set() {} }));
  const page = await context.newPage();
  await page.goto(BASE + url);
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
  await page.locator('[data-plus="offre"]').waitFor();
  // Un compte connecté : sans compte, le premier bouton crée le compte.
  await page.evaluate(() => { window.state.user.id = "00000000-0000-4000-8000-0000000000ab"; window.dispatchEvent(new CustomEvent("titan:history-updated")); });
  await page.waitForFunction(() => !document.querySelector('[data-plus] a[href^="/login"]'));
  const compter = (s) => page.locator(`[data-plus] ${s}`).count();
  const result = { achatSite: await compter("[data-checkout]"), play: await compter('a[href^="https://play.google.com/"]'), achatPlay: await compter("[data-play-checkout]"), detail: await compter("[data-offres]") };
  await context.close();
  return result;
}

test("inside the Android app the offer shows no web checkout and no store link, only the offers in detail", async () => {
  assert.deepEqual(await offre("/profile?source=twa#titan-plus"), { achatSite: 0, play: 0, achatPlay: 0, detail: 1 });
});

test("on the web the one button leads to Google Play, without a checkout button", async () => {
  assert.deepEqual(await offre("/profile#titan-plus"), { achatSite: 0, play: 1, achatPlay: 0, detail: 1 });
});

test("the dormant web checkout only appears when the switch is forced on, never inside the Android app", async () => {
  assert.deepEqual(await offre("/profile#titan-plus", { webCheckout: true }), { achatSite: 1, play: 0, achatPlay: 0, detail: 1 });
  assert.deepEqual(await offre("/profile?source=twa#titan-plus", { webCheckout: true }), { achatSite: 0, play: 0, achatPlay: 0, detail: 1 });
});

test("the old address of the offer keeps the provenance of the Android app", async () => {
  assert.deepEqual(await offre("/boutique?source=twa#plus", { webCheckout: true }), { achatSite: 0, play: 0, achatPlay: 0, detail: 1 });
});
