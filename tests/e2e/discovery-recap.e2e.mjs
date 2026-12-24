// ACT04: the discovery recap offers the account creation it proposes, as a real action.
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
  assert.ok(ready, "local athlete server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
async function newPage(width = 360) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  return { context, page, errors };
}


test('a discovery session recap offers a concrete signup action next to « Terminer » and keeps the session', async () => {
  const { page, context, errors } = await newPage(390);
  try {
    await page.goto(BASE + '/training', { waitUntil: 'load' });
    await page.locator('[data-tous]').click();
    await page.locator('#sport-q').fill('course');
    await page.locator('[data-resultats] [data-sport="running"]').click();
    await page.locator('[data-k="distance"]').fill('5');
    await page.locator('[data-k="durM"]').fill('30');
    await page.locator('[data-act="save"]').click();
    const dialog = page.locator('[data-test="resultat"][open]');
    await dialog.waitFor();
    assert.match(await dialog.locator('[data-xp="appareil"]').innerText(), /Sur\scet\sappareil/, 'nothing is announced as won without an account');
    assert.doesNotMatch(await dialog.innerText(), /\+\d/);
    const signup = dialog.locator('[data-resultat="compte"]');
    assert.equal(await signup.getAttribute('href'), '/login?mode=signup');
    assert.match(await signup.innerText(), /Créer\smon\scompte/);
    assert.equal(await dialog.locator('[data-resultat="terminer"]').count(), 1);
    assert.equal(await page.evaluate(() => (window.state.history || []).length), 1, 'the session is kept locally');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('the sport journal stays complete for someone who ignores the adventure entirely (RPG19)', async () => {
  const { page, context, errors } = await newPage(390);
  try {
    const adventureRequests = [];
    page.on('request', (r) => { if (/\/adventure|aventure\.js/.test(r.url())) adventureRequests.push(r.url()); });
    await page.goto(BASE + '/training', { waitUntil: 'load' });
    await page.locator('[data-tous]').click();
    await page.locator('#sport-q').fill('course');
    await page.locator('[data-resultats] [data-sport="running"]').click();
    await page.locator('[data-k="distance"]').fill('6');
    await page.locator('[data-act="save"]').click();
    const dialog = page.locator('[data-test="resultat"][open]');
    await dialog.waitFor();
    await dialog.locator('[data-resultat="terminer"]').click();
    await page.goto(BASE + '/journal', { waitUntil: 'load' });
    await page.waitForFunction(() => (window.state?.history || []).length === 1);
    assert.match(await page.locator('main').innerText(), /Course à pied|6 km|6,0? km/i, 'the session is in the journal');
    assert.deepEqual(adventureRequests.filter((u) => /aventure\.js/.test(u)), [], 'the adventure script was never needed');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
