// TITAN ONE — « Séances et progression sportive ». What the Signature redesign of this space promises, held on a signed-in,
// established account with the production flags: one of 260 sports is found from the keyboard, the form of a sport says its
// states (draft found, offline, last session), a goal says where it stands and the seven days hold on a phone.
// Les séances, les records et les statistiques ont leurs essais : seances, fiche-seance, records, progres (HD III, L3).
import { FEUILLE, plat } from "./_seance.mjs";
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

async function open(path, { width = 390 } = {}) {
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  const host = new URL(BASE).host;
  await context.route(url => url.host !== host, route => /\/rpc\/titan_feature_flags_v1$/.test(new URL(route.request().url()).pathname)
    ? route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ flags: FLAGS.flags, version: FLAGS.version }) })
    : route.abort("internetdisconnected"));
  const script = connectedScript(buildConnectedData());
  await context.route(url => url.host === host && /\/js\/config\.js$/.test(url.pathname), async route => { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()) + script }); });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.titanFlags?.enabled("screens.activityhub") && (window.state.history || []).length > 20, null, { timeout: 15000 });
  await page.waitForTimeout(600);
  return { page, context, errors };
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("Séance : un sport parmi 260 se trouve au clavier ; rien ne défile de côté, de 320 à 1440 px", async () => {
  for (const width of [320, 390, 1440]) {
    const { page, context, errors } = await open("/training", { width });
    try {
      await page.locator("[data-refaire]").first().waitFor();
      assert.ok(await page.locator("[data-refaire], [data-routine]").count() >= 3, "les séances habituelles passent en premier");
      assert.ok(await sideways(page) <= 1);
      const tous = page.locator("[data-tous]"), q = page.locator("#sport-q"), liens = page.locator("[data-resultats] a[data-sport]");
      await tous.focus();
      await page.keyboard.press("Enter");
      await q.waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.id), "sport-q", "on tape tout de suite");
      const total = await liens.count();
      assert.ok(total >= 260, `${total} sports, de A à Z`);
      assert.ok(await page.locator("[data-resultats] .lettre").count() > 15);
      // La recherche remplace la liste ; un autre nom du sport le trouve, et la ligne dit lequel.
      await q.fill("footing");
      assert.match(await page.locator('[data-resultats] [data-sport="running"]').innerText(), /footing/);
      assert.match(await page.locator("[data-resultats] [role=status]").innerText(), /sport/);
      await q.fill("zzzz");
      assert.match(plat(await page.locator("[data-resultats] [role=status]").innerText()), /^Aucun sport trouvé/);
      // Échap vide d'abord le champ, puis ferme la feuille.
      await q.press("Escape");
      assert.equal(await q.inputValue(), "");
      assert.equal(await liens.count(), total);
      await q.press("Escape");
      await page.locator(FEUILLE).waitFor({ state: "detached" });
      assert.equal(await page.evaluate(() => document.activeElement.matches("[data-tous]")), true, "le clavier revient au bouton");
      // Les flèches, puis Entrée : la saisie du sport choisi. Retour ramène au choix.
      await page.keyboard.press("Enter");
      await q.fill("foot");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      const choisi = await page.evaluate(() => document.activeElement.dataset.sport);
      assert.equal(choisi, await liens.nth(1).getAttribute("data-sport"));
      assert.ok(await sideways(page) <= 1);
      await page.keyboard.press("Enter");
      await page.locator("[data-form-title]").waitFor();
      // La feuille se referme par un retour, que le navigateur fait un instant après : l'adresse suit.
      await page.waitForURL((u) => u.searchParams.get("sport") === choisi);
      assert.equal(await page.evaluate(() => document.activeElement.matches("[data-form-title]")), true);
      await page.goBack();
      await page.locator("[data-pick-title]").waitFor();
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("Séance : la saisie dit ses états — la dernière fois, hors ligne, un brouillon retrouvé", async () => {
  const { page, context, errors } = await open("/training?sport=running");
  try {
    await page.locator("[data-form-title]").waitFor();
    // La dernière séance de ce sport se lit en gris ; elle ne se remplit jamais seule.
    assert.equal(await page.inputValue('[data-k="distance"]'), "");
    assert.match(await page.getAttribute('[data-k="distance"]', "placeholder"), /^\d+([.,]\d+)?$/);
    assert.ok(Number((await page.getAttribute('[data-k="distance"]', "placeholder")).replace(",", ".")) > 0);
    // Hors ligne est un état, pas une erreur : la séance se note quand même.
    await context.setOffline(true);
    await page.getByText(/Hors\s+ligne/).first().waitFor();
    assert.equal(await page.locator('[data-act="save"]').isEnabled(), true);
    assert.equal(await page.locator("[aria-invalid=true]").count(), 0);
    await context.setOffline(false);
    // Un brouillon retrouvé se dit, avec le moyen d'en sortir.
    await page.fill('[data-k="distance"]', "8.4");
    await page.reload();
    await page.locator("[data-resume]").waitFor();
    assert.match(await page.inputValue('[data-k="distance"]'), /^8[.,]4$/);
    await page.locator("[data-resume]").getByRole("button").click();
    await page.locator("[data-resume]").waitFor({ state: "detached" });
    assert.equal(await page.inputValue('[data-k="distance"]'), "");
    assert.ok(await sideways(page) <= 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Objectifs and Prévoir: where a goal stands is said in words, the week holds on a phone without scrolling sideways", async () => {
  const goals = await open("/objectifs", { width: 320 });
  try {
    await goals.page.locator(".ob-card").first().waitFor();
    assert.ok(await goals.page.locator(".ob-card .ob-state").count() >= 1);
    assert.match(await goals.page.locator(".ob-card .ob-state").first().innerText(), /\S/);
    assert.match(await goals.page.locator(".ob-card .ob-scale").first().innerText(), /% fait/);
    assert.ok(await sideways(goals.page) <= 1);
    assert.deepEqual(goals.errors, []);
  } finally { await goals.context.close(); }
  const plan = await open("/prevoir", { width: 320 });
  try {
    await plan.page.locator(".pv-week .pv-day").first().waitFor();
    assert.equal(await plan.page.locator(".pv-week .pv-day").count(), 7);
    const week = await plan.page.locator(".pv-week").evaluate(el => ({ scroll: el.scrollWidth - el.clientWidth, right: el.lastElementChild.getBoundingClientRect().right, view: innerWidth }));
    assert.ok(week.scroll <= 1 && week.right <= week.view, "the seven days are on screen");
    assert.equal(await plan.page.locator('.pv-week .pv-day[data-today="true"]').count(), 1);
    await plan.page.locator(".pv-week .pv-day").first().click();
    await plan.page.locator("dialog[open]").waitFor();
    assert.ok(await sideways(plan.page) <= 1);
    assert.deepEqual(plan.errors, []);
  } finally { await plan.context.close(); }
});

test("A local 5 km says « à confirmer » before confirmation and shows the XP won only after it", async () => {
  const { page, context, errors } = await open("/training?sport=running", { width:320 });
  try {
    await page.evaluate(() => {
      const row = { id:"test-local", user_id:window.state.user.id, sport:"running", date:new Date().toISOString(),
        val:5, unit:"km", details:{duration:30}, syncStatus:"pending", xp:0 };
      window.state.history.unshift(row);
      window.TitanMoment.open(row);
    });
    const panel = page.locator('[data-test="resultat"][open]');
    const attente = panel.locator('[data-xp="attente"]');
    assert.match(await attente.innerText(), /XP\sà\sconfirmer/);
    assert.doesNotMatch(await panel.innerText(), /\+\s*\d+\s*XP/);
    assert.equal(await attente.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), true);
    await page.evaluate(() => {
      const row = window.state.history.find(l => l.id === "test-local");
      Object.assign(row, { syncStatus:"confirmed", xp:300 });
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    await attente.waitFor({state:"detached",timeout:3000});
    assert.match(await panel.locator('[data-xp="confirmee"]').textContent(), /\+300\s*XP/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
