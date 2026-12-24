// Planning (/prevoir) : le focus au clavier quand on change de semaine, et quand le carnet se met à jour. Rien n'est envoyé.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => {
    const probe = createServer();
    probe.listen(0, () => { const port = probe.address().port; probe.close(() => resolve(port)); });
  });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    try { if ((await fetch(BASE + "/")).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "local week server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
async function newPage(width = 360, timezoneId = "Europe/Paris") {
  const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  return { context, page };
}

const commande = (page, quoi) => page.locator(`[data-semaine="${quoi}"]`);
const focus = page => page.evaluate(() => document.activeElement.id || document.activeElement.dataset.semaine || document.activeElement.className);
async function redessine(page) {
  const avant = await page.locator("#pv-semaine").elementHandle();
  await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
  await page.waitForFunction(el => !el.isConnected, avant);
  await avant.dispose();
}
async function planning(width = 360, semaine = 0) {
  const fixture = await newPage(width, "UTC"), { page } = fixture;
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2026-10-17T12:00:00Z"));
  await page.goto(BASE + `/prevoir${semaine ? `?semaine=${semaine}` : ""}`);
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.locator("#pv-semaine").waitFor();
  return { ...fixture, errors };
}

test("au clavier, la semaine choisie prend le focus sur son titre, à deux largeurs, et l'on revient d'un geste", async () => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await planning(width);
    try {
      for (const titre of ["5 au 11 octobre", "28 septembre au 4 octobre"]) {
        await commande(page, "avant").focus(); await page.keyboard.press("Enter");
        assert.equal(await focus(page), "pv-semaine");
        assert.equal(await page.locator("#pv-semaine").textContent(), titre);
      }
      await page.keyboard.press("Tab");
      assert.equal(await focus(page), "avant", "les commandes suivent le titre");
      await commande(page, "ici").focus(); await page.keyboard.press("Enter");
      assert.equal(await page.locator("#pv-semaine").textContent(), "Cette semaine");
      assert.equal(await focus(page), "pv-semaine");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("une mise à jour du carnet garde le focus : sur le titre, sur la commande, et jamais pris au lien d'évitement", async () => {
  const { page, context, errors } = await planning(360, 1);
  try {
    for (const cible of ["#pv-semaine", '[data-semaine="avant"]', '[data-semaine="apres"]', ".asc-skip"]) {
      await page.locator(cible).focus();
      const avant = await focus(page);
      await redessine(page);
      assert.equal(await focus(page), avant, cible);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
