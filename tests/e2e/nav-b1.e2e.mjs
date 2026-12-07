// B2 — navigation A (screens.nav_b1, closed by default) and « Toutes les fonctions » (/fonctions), in a real browser.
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

test("flag absent or off: the navigation does not change", async () => {
  for (const flag of [undefined, false]) {
    const { page, context } = await open("/journal", flag);
    assert.deepEqual((await tabs(page)).map(t => t[0]), ["QG", "Progrès", "Séance", "Aventure", "Profil"]);
    assert.equal(await page.$(".asc-find"), null);
    await context.close();
  }
});

test("flag on: Accueil, Journal, Séance, Aventure, Communauté; Profil on the avatar; a Progrès page under Journal", async () => {
  const { page, context } = await open("/stats", true);
  assert.deepEqual(await tabs(page), [["Accueil", false], ["Journal", true], ["Séance", false], ["Aventure", false], ["Communauté", false]]);
  assert.equal(await page.getAttribute(".asc-me", "href"), "/profile");
  assert.equal(await page.getAttribute(".asc-find", "href"), "/fonctions");
  // No label is cut at 320 px.
  await page.setViewportSize({ width: 320, height: 700 });
  const cut = await page.$$eval(".asc-tabbar a span:last-child", ss => ss.filter(s => s.scrollWidth > s.clientWidth + 1).map(s => s.textContent));
  assert.deepEqual(cut, []);
  // « / » opens the directory from any page.
  await page.keyboard.press("/");
  await page.waitForURL(/\/fonctions$/);
  await context.close();
});

test("Toutes les fonctions: synonyms, honest empty state, three pins at most, shown on the QG", async () => {
  const { page, context } = await open("/fonctions", true);
  await page.fill("#fn-q", "boutique");
  assert.deepEqual(await page.$$eval(".fn-link .asc-row-title", e => e.map(x => x.textContent)), ["Atelier — Personnalisation"]);
  await page.fill("#fn-q", "xyzzy");
  assert.match(await page.textContent(".fn-empty"), /Aucune fonction ne répond à « xyzzy »/);
  await page.click("[data-fn-clear]");
  for (const id of ["records", "atelier", "pas"]) await page.click(`[data-pin="${id}"]`);
  // aria-disabled (not disabled): a person still gets the explanation; Playwright refuses to click it, so the click is dispatched.
  await page.$eval('[data-pin="journal"]', b => b.click());
  assert.match(await page.textContent("#fn-count"), /Trois raccourcis au plus/);
  assert.deepEqual(await page.evaluate(() => window.TitanPins.list()), ["records", "atelier", "pas"]);
  await page.goto(BASE + "/aujourdhui");
  await page.waitForSelector(".qg-door");
  const doors = await page.$$eval(".qg-door strong", e => e.map(x => x.textContent));
  assert.deepEqual(doors.slice(-4), ["Records", "Atelier — Personnalisation", "Mes pas", "Toutes les fonctions"]);
  await context.close();
});

test("a function behind a closed flag is not listed in the directory", async () => {
  const { page, context } = await open("/fonctions", true);
  const titles = await page.$$eval(".fn-link .asc-row-title", e => e.map(x => x.textContent));
  assert.ok(titles.includes("Journal") && !titles.includes("LIVE — Séance en direct") && !titles.includes("Sortie GPS"));
  await context.close();
});
