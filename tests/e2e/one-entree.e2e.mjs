// « Signature », lot 1 — the entry of the app. The navigation is drawn by shell-nav.js before the content and without shell.js;
// the sub-navigation is in the page; TITAN's own reduced motion applies from the first frame; the QG wears its rank on a plate;
// onboarding and sign-in open on the valley and hold at 320 px.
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

async function open(path, { width = 390, height = 844, storage = {}, block = null, js = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", javaScriptEnabled: js });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  if (block) await context.route(block, route => route.abort());
  await context.addInitScript(entries => { for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v); }, storage);
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
  return { page, context };
}
const REMEMBERED = JSON.stringify({ id: "u-1", guest: false, name: "Camille R.", level: 14, avatar: "ranger", frame: null, rank: "gardien" });
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("the navigation is drawn without shell.js, from what the device remembers, in the current space", async () => {
  const { page, context } = await open("/stats", { storage: { titan_shell_nav_v1: REMEMBERED }, block: /\/js\/app\/shell\.js/ });
  try {
    const tabs = page.locator(".asc-tabbar a");
    await tabs.first().waitFor();
    assert.equal(await tabs.count(), 5);
    assert.equal(await page.locator(".asc-tabbar a[aria-current]").getAttribute("href"), "/journal");
    assert.match(await page.locator(".asc-topbar .coq-portrait img").getAttribute("src"), /\/ranger-s\.webp$/);
    assert.equal(await page.locator(".asc-rail-foot .coq-nom").textContent(), "Camille R.");
    // DES-13: the crest belongs to the Carnet and the Profil, never to the navigation.
    assert.equal(await page.locator('.asc-rail img[src*="/insignes/"], .asc-topbar img[src*="/insignes/"]').count(), 0);
  } finally { await context.close(); }
});

test("a first visit draws the visitor's navigation; the tab bar ends the document once the page is read", async () => {
  const { page, context } = await open("/aujourdhui", { width: 1440, height: 900 });
  try {
    await page.waitForFunction(() => window.titanShell && document.readyState === "complete");
    assert.equal(await page.locator(".asc-rail-foot .coq-nom").textContent(), "Découverte");
    await page.waitForFunction(() => document.querySelector(".asc-tabbar")?.dataset.placed === "1");
    assert.equal(await page.evaluate(() => { const order = [...document.body.children].filter(el => el.matches("main, .asc-tabbar")).map(el => el.tagName); return order.join(">"); }), "MAIN>NAV");
    assert.equal(await page.locator(".asc-rail, .asc-topbar, .asc-tabbar").count(), 3);
  } finally { await context.close(); }
});

test("the three views of Progrès are links in the page itself, the current one marked, scripts or not", async () => {
  for (const [path, count] of [["/journal", 3], ["/stats", 3], ["/records", 3]]) {
    const { page, context } = await open(path, { js: false });
    try {
      const links = page.locator(".asc-page-head nav.asc-subnav a");
      assert.equal(await links.count(), count, path);
      assert.equal(await page.locator('.asc-page-head nav.asc-subnav a[aria-current="page"]').getAttribute("href"), path);
    } finally { await context.close(); }
  }
});

test("TITAN's own « Animations réduites » is on the document before the shell is read", async () => {
  const { page, context } = await open("/journal", { storage: { titan_motion_v1: "reduced" }, block: /\/js\/app\/shell\.js/ });
  try {
    await page.locator(".asc-tabbar a").first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-motion")), "reduced");
  } finally { await context.close(); }
});

test("Accueil : ni grade ni écusson, le portrait mène au Profil ; rien ne sort d'un écran de 320 px", async () => {
  const { page, context } = await open("/aujourdhui", { width: 320, height: 700 });
  try {
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.state?.user && document.querySelector('#qg[aria-busy="false"]'));
    assert.equal(await page.locator('main .crest, main img[src*="/insignes/"]').count(), 0);
    assert.doesNotMatch(await page.locator("main").innerText(), /Niveau|XP/);
    assert.equal(await page.locator('.asc-topbar a[href="/profile"]').isVisible(), true);
    assert.ok(await overflow(page) <= 0);
  } finally { await context.close(); }
});

test("onboarding and sign-in open on the lake view, usable at 320 px and on a wide screen", async () => {
  for (const [width, height] of [[320, 640], [1440, 900]]) {
    const ob = await open("/onboarding", { width, height });
    try {
      // F39 : l'image peinte de la vallée laisse la place au lac calculé depuis un relief ouvert (tools/relief) ; la règle reste la même, une image par
      // taille d'écran, servie par le site, qui ne couvre rien. L9 (ENT-03) : les neuf sports se touchent dessous, ou à côté sur ordinateur.
      await ob.page.locator(".ob-start").waitFor();
      const valley = await ob.page.evaluate(() => getComputedStyle(document.querySelector(".auth-image")).backgroundImage.match(/relief\/([\w-]*\.webp)/)?.[1]);
      assert.equal(valley, width >= 1000 ? "entree-large-jour.webp" : "entree-jour.webp");
      assert.equal(await ob.page.evaluate(async (f) => (await fetch("/image/relief/" + f)).ok, valley), true);
      assert.ok(await overflow(ob.page) <= 0, `onboarding ${width}`);
      const art = await ob.page.locator(".auth-image").boundingBox(), sports = await ob.page.locator(".entree-sports").boundingBox();
      assert.ok(width >= 1000 ? sports.x >= art.x + art.width : sports.y >= art.y + art.height, "the view never covers the sports");
      await Promise.all([ob.page.waitForURL("**/training?sport=*"), ob.page.locator(".entree-sports a").first().click()]);
    } finally { await ob.context.close(); }
    const auth = await open("/login", { width, height });
    try {
      await auth.page.locator("#auth input[type=email]").waitFor();
      assert.ok(await overflow(auth.page) <= 0, `login ${width}`);
      assert.ok(await auth.page.locator("#auth-title").isVisible());
    } finally { await auth.context.close(); }
  }
});
