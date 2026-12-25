// What a real visitor and a real signed-in account receive. Every other journey cuts the network, so it runs with all the server
// flags off and as a guest; production answers 21 flags on (tools/visual/flags-production.json) and a signed-in account gets the
// server blocks. The Programme redesign was only ever looked at in the first state, and the second one was broken: the Séance page
// opened on the GPX import with its header covered, the QG ran 6 700 px and scrolled sideways, so did the Communauté, and the coach
// tools had no style. These journeys hold the main pages in the state people actually see, at a small phone, a phone and a desktop.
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
    const data = buildConnectedData(), quests = data.rpc.titan_periodic_quests_v1;
    // A finished quest is claimed by itself when the adventure opens (AVE-06): the server answers with the same quests, this one won.
    data.rpc.titan_periodic_quest_claim_v1 = { ...quests, week: { ...quests.week, claimed: true } };
    const script = connectedScript(data);
    await context.route(url => url.host === host && /\/js\/config\.js$/.test(url.pathname), async route => { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()) + script }); });
  }
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.titanFlags?.enabled("screens.activityhub"), null, { timeout: 10000 });
  await page.waitForTimeout(1800);
  return { page, context, errors };
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
// The element under the middle of the bottom of the screen must be the tab bar, not something laid over it.
const tabBarOnTop = page => page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight - 24)?.closest(".asc-tabbar"));

const PAGES = ["/aujourdhui", "/training", "/journal", "/stats", "/records", "/carriere", "/adventure", "/social", "/coaching", "/profile", "/boutique", "/objectifs", "/prevoir"];
for (const width of [320, 390, 1440]) {
  test(`a signed-in account under the production flags, ${width} px: no page scrolls sideways, none throws, the navigation stays reachable`, async () => {
    for (const path of PAGES) {
      const { page, context, errors } = await open(path, { width });
      try {
        assert.ok(await sideways(page) <= 1, `${path} at ${width} px scrolls sideways by ${await sideways(page)} px`);
        if (width < 960) assert.equal(await tabBarOnTop(page), true, `${path} at ${width} px: something covers the tab bar`);
        assert.deepEqual(errors, [], `${path} at ${width} px`);
        assert.deepEqual(await page.evaluate(() => [...(window.__unmockedRpc || [])]), [], `${path}: a server call the fixture does not answer`);
      } finally { await context.close(); }
    }
  });
}

test("Accueil d'un compte réel, drapeaux de production : la semaine, la proposition, les dernières séances ; une page courte, sans volet", async () => {
  const { page, context, errors } = await open("/aujourdhui");
  try {
    await page.locator('#qg[aria-busy="false"]').waitFor();
    assert.equal(await page.locator("main details").count(), 0, "plus aucun volet");
    const m = await page.evaluate(() => ({ ecrans: document.documentElement.scrollHeight / innerHeight, ordre: ["tete", "jours", "aujourdhui", "dernieres"].map(n => document.querySelector(`[data-partie="${n}"]`)).filter(e => e?.firstChild).map(e => Math.round(e.getBoundingClientRect().top + scrollY)) }));
    assert.ok(m.ecrans <= 1.6, `${m.ecrans} écrans`);
    assert.ok(m.ordre.length >= 3, `${m.ordre.length} parties`);
    assert.deepEqual(m.ordre, [...m.ordre].sort((a, b) => a - b), "la semaine, aujourd'hui, puis les dernières séances");
    assert.ok(await sideways(page) <= 1);
    // Ce que la personne avait laissé ouvert sur l'ancien Accueil reste sur l'appareil : rien n'est effacé, rien n'est relu.
    await page.evaluate(() => localStorage.setItem("titan_qg_open_v1", '["ss"]'));
    await page.reload({ waitUntil: "load" });
    await page.locator('#qg[aria-busy="false"]').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_qg_open_v1")), '["ss"]');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Communauté d'un compte réel : trois vues courtes, rien ne s'empile, et un ancien lien ouvre la sienne", async () => {
  const { page, context, errors } = await open("/social");
  try {
    const vues = page.getByRole("navigation", { name: "Vues de la Communauté" });
    await page.locator('#communaute[data-etat="pret"]').waitFor();
    assert.deepEqual(await vues.getByRole("link").allInnerTexts(), ["Fil", "Défis", "Clubs"]);
    for (const nom of ["Fil", "Défis", "Clubs"]) {
      await vues.getByRole("link", { name: nom, exact: true }).click();
      await vues.locator('a[aria-current="page"]').filter({ hasText: nom }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) < 2000, `${nom} : aucune vue n'étale tout`);
      assert.ok(await sideways(page) <= 1);
    }
    await page.evaluate(() => { location.hash = "#defis"; });
    await vues.locator('a[aria-current="page"]').filter({ hasText: "Défis" }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Séance avec les drapeaux de production : le choix du sport d'abord, l'import à un toucher", async () => {
  for (const width of [320, 390, 1440]) {
    const { page, context, errors } = await open("/training", { width, connected: false });
    try {
      await page.locator("[data-tous]").waitFor();
      assert.equal(await page.locator("[data-import-title]").count(), 0, "la page ne s'ouvre pas sur l'import");
      assert.equal(await page.locator("#seance h1").count(), 1);
      assert.equal(await page.locator("#seance a[data-sport]").count(), 8);
      const importer = page.locator("#seance label:has([data-fichier])");
      assert.ok((await importer.boundingBox()).height >= 44);
      const [choix] = await Promise.all([page.waitForEvent("filechooser"), importer.click()]);
      assert.equal(choix.isMultiple(), false);
      assert.ok(await sideways(page) <= 1);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("Mon coach d'un compte réel : une conversation, mes messages de l'autre côté, et rien d'écrit pour les seuls lecteurs d'écran", async () => {
  const { page, context, errors } = await open("/coaching");
  try {
    const fil = page.getByRole("log"), siens = fil.locator("li:not(.moi)").first(), miens = fil.locator("li.moi").first();
    await siens.waitFor(); await miens.waitFor();
    const [zone, a, b] = [await fil.boundingBox(), await siens.locator(".cm-bulle").boundingBox(), await miens.locator(".cm-bulle").boundingBox()];
    assert.ok(zone.x + zone.width - (b.x + b.width) <= 1 && b.x - zone.x > 40, "mes messages sont à droite");
    assert.ok(a.x - zone.x <= 40 && zone.x + zone.width - (a.x + a.width) > 40, "les siens sont à gauche");
    assert.notEqual(await siens.locator(".cm-bulle").evaluate(e => getComputedStyle(e).backgroundColor), "rgba(0, 0, 0, 0)", "un message est une bulle");
    for (const s of ['label[for="co-message"]', '[role="log"] .hors-ecran']) {
      const mot = await page.locator(s).first().boundingBox();
      assert.ok(!mot || (mot.width <= 1 && mot.height <= 1), `${s} ne s'écrit pas à l'écran`);
    }
    // Les points de la semaine d'avant sont une liste, sans puce, dans la feuille du point de la semaine.
    await page.locator("[data-point]").click();
    const feuille = page.locator("dialog[open]"); await feuille.waitFor();
    assert.deepEqual(await feuille.locator("ul, ol").evaluateAll(l => l.map(e => getComputedStyle(e).listStyleType).filter(x => x !== "none")), []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
