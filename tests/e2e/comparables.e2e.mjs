// V1.7.1, HD III L3 (PRO-17, PRO-18) — Comparaisons justes dans la page d'une séance : les séances retenues par la règle commune au Web et
// à Android (tests/fixtures/comparables-v171.json) se lisent dans le menu, dans l'ordre, et chacune s'ouvre. Quand les données manquent, la
// page ne dit rien : ni phrase, ni entrée. Les raisons de chaque choix sont vérifiées par tests/comparables.test.mjs. Rien n'est envoyé.
import { plat } from "./_seance.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
const FIXTURE = JSON.parse(readFileSync(new URL("../fixtures/comparables-v171.json", import.meta.url), "utf8"));
const EXPECTED = JSON.parse(readFileSync(new URL("../fixtures/comparables-v171.expected.json", import.meta.url), "utf8"));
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

async function open() {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: "UTC", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.clock.setFixedTime(new Date(FIXTURE.now));
  await page.goto(BASE + "/journal");
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.evaluate((h) => { window.state.history = h; window.dispatchEvent(new Event("titan:history-updated")); }, FIXTURE.history);
  return { context, page, errors };
}
const montrer = async (page, id) => { await page.goto(`${BASE}/journal?session=${id}`); await page.waitForFunction(() => window.TitanAdventure?.status === "ready"); await page.evaluate((h) => { window.state.history = h; window.dispatchEvent(new Event("titan:history-updated")); }, FIXTURE.history); await page.locator(`[data-fiche="${id}"][data-pret="true"]`).waitFor(); };
const menu = async (page) => { await page.locator('[data-action="menu"]').click(); return page.locator("dialog[open]").last(); };

test("Les séances comparables d'une course, d'une séance de force et d'un bloc sont celles de la règle commune, et s'ouvrent", async () => {
  const { context, page, errors } = await open();
  try {
    for (const id of ["run-today", "lift-today", "boulder-today"]) {
      await montrer(page, id);
      const attendues = EXPECTED.cases[id].selection.retained.map((r) => r.id);
      assert.ok(attendues.length >= 1);
      const feuille = await menu(page);
      assert.match(plat(await feuille.locator('[data-menu="comparables"]').innerText()), new RegExp(`Séances comparables ${attendues.length}$`));
      await feuille.locator('[data-menu="comparables"]').click();
      const rangs = page.locator("dialog[open] [data-open]");
      await rangs.first().waitFor();
      assert.deepEqual(await rangs.evaluateAll((xs) => xs.map((x) => x.dataset.open)), attendues, id);
    }
    await montrer(page, "run-today");
    await (await menu(page)).locator('[data-menu="comparables"]').click();
    await page.locator('dialog[open] [data-open="run-road-3"]').click();
    await page.locator('[data-fiche="run-road-3"][data-pret="true"]').waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.match(plat(await page.locator("[data-fiche]").innerText()), /10,1\s?km/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Une comparaison impossible ne dit rien : échelle inconnue, course sans durée", async () => {
  const { context, page, errors } = await open();
  try {
    for (const id of ["boulder-yds", "run-noduration"]) {
      await montrer(page, id);
      assert.equal(await page.locator("[data-phrase]").count(), 0, id);
      assert.equal(await (await menu(page)).locator('[data-menu="comparables"]').count(), 0, id);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
