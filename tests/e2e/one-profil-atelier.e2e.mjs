// TITAN ONE « Signature », lot « Profil, Atelier 2.0 et abonnements » — what the recomposition must keep true, on the real pages, as a
// signed-in established account under the production flags (the same fixture as real-account.e2e.mjs: it plays the server inside the
// page, nothing is written anywhere). The purchase itself is refused by that fixture (it has no purchase function), which is exactly the
// failure the confirmation must survive; the second attempt is answered by a stand-in that only returns what the server would.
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
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function open(path, { width = 390, connected = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  const host = new URL(BASE).host;
  await context.route(url => url.host !== host, route => /\/rpc\/titan_feature_flags_v1$/.test(new URL(route.request().url()).pathname)
    ? route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ flags: FLAGS.flags, version: FLAGS.version }) })
    : route.abort("internetdisconnected"));
  if (connected) {
    const script = connectedScript(buildConnectedData());
    await context.route(url => url.host === host && /\/js\/config\.js$/.test(url.pathname), async route => { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()) + script }); });
  }
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: "load" });
  if (connected) await page.waitForFunction(() => window.state?.user && window.titanFlags?.enabled("screens.activityhub"), null, { timeout: 10000 });
  return { page, context, errors };
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const look = page => page.evaluate(() => JSON.stringify(window.state.user.appearance || {}));

for (const width of [320, 390, 1440]) {
  test(`TITAN+ at ${width} px: the offers in order, the comparison grouped and readable without sideways scroll`, async () => {
    const { page, context, errors } = await open("/titan-plus", { width, connected: false });
    try {
      await page.locator("#comparer").waitFor();
      for (const [i, expected] of [[0,/260 sports/], [1,/20 routines/]]) {
        const details = page.locator(".tp-plans details").nth(i);
        await details.locator("summary").press("Enter");
        assert.match(await details.locator("ul").innerText(),expected);
        assert.equal(await details.locator("ul").isVisible(),true);
        await details.locator("summary").press("Space");
        assert.equal(await details.locator("ul").isVisible(),false);
      }
      await page.locator('.tp-head-actions a[href="#comparer"]').click();
      await page.waitForFunction(()=>location.hash==="#comparer" && document.querySelector("#comparer h2").getBoundingClientRect().top < innerHeight);
      assert.ok(await page.locator("#comparer h2").evaluate(el=>el.getBoundingClientRect().top >= document.querySelector("header").getBoundingClientRect().bottom-1));
      // The order of the page: for me (Classique, TITAN+), what never changes, for coaches, then what is open today.
      const tops = await page.evaluate(() => [".tp-plans:not(.is-coach)", ".tp-never", ".tp-plans.is-coach", ".tp-avail", "#concret", "#comparer"].map(s => document.querySelector(s).getBoundingClientRect().top));
      assert.deepEqual(tops, [...tops].sort((a, b) => a - b));
      assert.deepEqual(await page.locator(".tp-plans .pub-card .pub-eyebrow").allInnerTexts().then(list => list.map(t => t.trim().toUpperCase())), ["CLASSIQUE", "TITAN+", "COACH", "COACH ULTRA"]);
      assert.match(await page.locator('.tp-avail [data-availability="android"]').innerText(), /compte TITAN utilisé sur Android/);
      assert.match(await page.locator(".tp-never").innerText(), /Pas d’XP en plus, pas de crédits en plus, pas de plafond relevé/);
      // The table: what a subscription adds first, then what stays identical; three offers per line.
      const groups = await page.locator("#comparer tbody").evaluateAll(els => els.map(el => ({ title: el.querySelector(".tp-group").textContent.trim(), rows: el.querySelectorAll("tr:not(.tp-group)").length })));
      assert.deepEqual(groups, [{ title: "Ce qu’un abonnement ajoute", rows: 8 }, { title: "Ce qui reste identique, avec ou sans abonnement", rows: 9 }]);
      assert.equal(await page.locator("#comparer tbody.is-same tr:not(.tp-group)").evaluateAll(rows => rows.every(r => new Set([...r.querySelectorAll("td")].map(td => td.textContent)).size === 1)), true, "« identique » holds on every line of that group");
      const seats = page.locator("#comparer tr", { hasText: "Sportifs suivis dans l’espace coach" }).locator("td");
      assert.deepEqual(await seats.allInnerTexts().then(list => list.map(t => t.trim())), ["3", "20", "5 avec Coach, 15 avec Coach Ultra"]);
      assert.ok(await sideways(page) <= 1, `sideways scroll at ${width} px`);
      if (width < 760) {
        assert.equal(await page.locator("#comparer .pub-table").evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, "the comparison needs no sideways scroll on a phone");
        assert.equal(await seats.first().evaluate(td => getComputedStyle(td, "::before").content), '"Classique"');
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}
