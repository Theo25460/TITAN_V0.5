// HD3 L1 — the five tabs, the same with or without the old screens.nav_b1 flag, and the old address of « Toutes les fonctions », in a real browser.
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

async function open(path, flag, width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  if (flag !== undefined) await context.addInitScript(f => localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.nav_b1": f } })), flag);
  const page = await context.newPage();
  await page.goto(BASE + path);
  await page.waitForFunction(() => window.titanFlags && document.querySelector(".asc-tabbar a"));
  await page.waitForTimeout(300);
  return { page, context };
}
const tabs = page => page.$$eval(".asc-tabbar a", as => as.map(a => [a.textContent.trim(), a.getAttribute("aria-current") === "page"]));

const TABS = ["Accueil", "Progrès", "Séance", "Aventure", "Communauté"];

test("the five tabs are the same whatever the old flag says; a page of Progrès lights its tab", async () => {
  for (const flag of [undefined, false, true]) {
    const { page, context } = await open("/stats", flag);
    assert.deepEqual(await tabs(page), TABS.map(name => [name, false]), `flag ${flag}: the exact page is a segment, not a tab`);
    assert.equal(await page.getAttribute('.asc-tabbar a[href="/journal"]', "aria-current"), "true", "Progrès is where we are");
    assert.equal(await page.getAttribute(".asc-topbar .coq-portrait", "href"), "/profile");
    assert.equal(await page.getAttribute(".asc-topbar .coq-cloche", "href"), "/notifications");
    // The directory of functions is no longer a door of the navigation; its page is gone (HD3 L10).
    assert.equal(await page.locator('.asc-topbar a[href="/fonctions"], .asc-rail a[href="/fonctions"], .asc-tabbar a[href="/fonctions"]').count(), 0);
    await context.close();
  }
});

test("no label of the navigation is cut at 320 px, and no single key leaves the page", async () => {
  const { page, context } = await open("/stats", undefined, 320);
  const cut = await page.$$eval(".asc-tabbar a span:last-child", ss => ss.filter(s => s.scrollWidth > s.clientWidth + 1).map(s => s.textContent));
  assert.deepEqual(cut, []);
  for (const path of ["/social", "/stats", "/reglages", "/notifications"]) {
    await page.goto(BASE + path);
    await page.waitForSelector(".asc-page-head h1");
    assert.equal(await page.$eval(".asc-page-head h1", t => t.scrollWidth > t.clientWidth + 1), false, path);
  }
  // Critique C-02 (WCAG 2.1.4): no single-key shortcut; « / » types or does nothing, it never leaves the page.
  await page.goto(BASE + "/stats");
  await page.keyboard.press("/");
  await page.waitForTimeout(300);
  assert.match(page.url(), /\/stats$/);
  await context.close();
});

test("NAV-08 : l'annuaire des fonctions a laissé la place à l'Aide ; ce que la personne avait épinglé n'est pas effacé", async () => {
  const { page, context } = await open("/stats");
  await page.evaluate(() => localStorage.setItem("titan_pins_v1:quelqu-un", JSON.stringify(["records", "atelier"])));
  for (const adresse of ["/fonctions", "/fonctions.html"]) {
    await page.goto(BASE + adresse);
    assert.equal(new URL(page.url()).pathname, "/service", adresse);
    assert.equal(await page.getByRole("heading", { level: 1, name: "Aide" }).count(), 1);
    assert.equal(await page.getByRole("searchbox").count() + await page.getByRole("textbox", { name: /Chercher/ }).count() > 0, true, "l'Aide a sa recherche");
  }
  assert.equal(await page.evaluate(() => localStorage.getItem("titan_pins_v1:quelqu-un")), JSON.stringify(["records", "atelier"]));
  await context.close();
});

