import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, base;

before(async () => {
  const port = await new Promise(resolve => {
    const probe = createServer();
    probe.listen(0, () => { const port = probe.address().port; probe.close(() => resolve(port)); });
  });
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/local-static-server.mjs"], {
    cwd: ROOT, stdio: "ignore", env: { ...process.env, PORT: String(port) },
  });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base + "/profile")).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

// L7 : le Profil n'a plus ni volet ni « trois indicateurs » (ils sont dans Statistiques, Totaux). Restent ici le grade dessiné, les
// anciennes adresses, un nom très long et le texte à 200 %.
for (const width of [320, 360, 1280]) {
  test(`Profil : grade dessiné, ancienne adresse, nom très long et texte à 200 % à ${width} px`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      // The addresses kept in old links and messages still lead to the setting, now in Réglages.
      await page.goto(base + "/profile#cadence");
      await page.waitForURL(url => url.pathname === "/reglages");
      await page.locator('dialog[open] [data-choix="3"]').waitFor();
      await page.goto(base + "/profile");
      await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
      await page.locator("#profil h2, #profil .pf-moi").first().waitFor();
      const longName = "UnNomDeCompteTrèsLongSansEspace";
      await page.evaluate(async name => {
        document.documentElement.style.fontSize = "200%";
        const owner = "00000000-0000-4000-8000-000000000333";
        window.state.user.id = owner;
        window.state.user.name = name;
        const snapshot = { ...window.TitanAdventure.snapshot, owner, local: false };
        window.TitanAdventure = { status: "ready", snapshot, refresh: async () => snapshot };
        window.dispatchEvent(new Event("titan:history-updated"));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, longName);
      await page.getByRole("heading", { name: longName }).waitFor();
      // The rank crest is the approved badge image for the first four ranks and the vector crest above: either must be on screen,
      // and an image must really be loaded from the site (no broken badge).
      const crest = page.locator("[data-niveau] :is(img, svg)").first();
      assert.equal(await crest.isVisible(), true);
      await page.waitForFunction(() => { const c = document.querySelector("[data-niveau] :is(img, svg)"); return c.tagName !== "IMG" || (c.complete && c.naturalWidth > 0); });
      const geometry = await page.evaluate(() => ({
        width: innerWidth,
        content: document.documentElement.scrollWidth,
        // Le dessin de la couverture dépasse de son cadre, qui le coupe : seul ce qui se lit ou se touche est mesuré.
        offenders: [...document.querySelectorAll("#profil *:not(svg *)")]
          .filter(element => element.getBoundingClientRect().right > innerWidth + 1)
          .map(element => element.className?.baseVal || element.className).slice(0, 10),
      }));
      assert.ok(geometry.content <= geometry.width && !geometry.offenders.length, JSON.stringify(geometry));
      const targets = await page.locator("#profil :is(a, button), .asc-page-head :is(a, button)").evaluateAll(elements => elements.filter(e => e.offsetParent).map(element => element.getBoundingClientRect().height));
      assert.ok(targets.length >= 5, String(targets));
      assert.ok(targets.every(height => height >= 44), String(targets));
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
}
