// B2 lot « Journal, Progrès, Compte » (SIM-15, SIM-16, R-16, R-18) on the real built pages. Le journal et Progrès : seances, fiche-seance, progres, records. A discovery visitor with a
// synthetic history held in memory, or the connected fixture of tools/visual (it plays the server inside the page); every outside
// request is blocked, nothing is written anywhere.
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
  assert.ok(ready, "local server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function guestPage(path = "/journal", width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale: "fr-FR", timezoneId: "UTC", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.clock.setFixedTime(new Date("2026-10-17T12:00:00Z"));
  await page.goto(BASE + path);
  return { context, page, errors };
}


/* ---------- Profil (R-18, SIM-15) ---------- */
async function connected(path, width = 1440, init = null) {
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  if (init) await context.addInitScript(init);
  const host = new URL(BASE).host;
  await context.route(url => url.host !== host, route => /\/rpc\/titan_feature_flags_v1$/.test(new URL(route.request().url()).pathname)
    ? route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ flags: FLAGS.flags, version: FLAGS.version }) })
    : route.abort("internetdisconnected"));
  const script = connectedScript(buildConnectedData());
  await context.route(url => url.host === host && /\/js\/config\.js$/.test(url.pathname), async route => { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()) + script }); });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.titanFlags?.enabled("screens.activityhub"), null, { timeout: 10000 });
  return { page, context, errors };
}

test("profil et réglages (R-18): the redraws of the loading page keep the nodes that did not change, the open sheet and the focus", async () => {
  const { page, context, errors } = await connected("/profile");
  try {
    const repeat = async () => {
      for (const ev of ["titan:history-updated", "titan:pending-changed", "titan:adventure-updated", "titan:history-updated"]) {
        await page.evaluate(ev => window.dispatchEvent(new Event(ev)), ev);
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(800);
    };
    await page.locator(".pf-rangees").waitFor();
    // Held by reference (an attribute would itself be a difference the redraw puts back).
    await page.waitForFunction(() => document.querySelector('[data-rangee="titan-plus"]'));
    await page.waitForTimeout(800);
    await page.evaluate(() => { window.b2Rows = document.querySelector(".pf-rangees"); window.b2Hero = document.querySelector(".pf-moi"); });
    // The page is drawn again on every history, queue and adventure event: a dozen while it loads, more here on purpose.
    await repeat();
    assert.equal(await page.evaluate(() => document.querySelector(".pf-rangees") === window.b2Rows && window.b2Rows.isConnected), true, "the rows of the Profil are the same nodes, never swapped under a reader");
    assert.equal(await page.evaluate(() => document.querySelector(".pf-moi") === window.b2Hero), true);
    // An open sheet stays open and its control keeps the focus through a redraw; closed, the focus is back on what opened it.
    await page.locator("[data-vitrine-choisir]").focus();
    await page.keyboard.press("Enter");
    const choice = page.locator("dialog[open] [data-vitrine-cle]").first();
    await choice.focus();
    const key = await choice.getAttribute("data-vitrine-cle");
    await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
    await page.waitForTimeout(120);
    assert.equal(await page.locator("dialog[open]").count(), 1);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.vitrineCle), key);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]") && !history.state?.titanCouche);
    assert.equal(await page.evaluate(() => "vitrineChoisir" in document.activeElement.dataset), true);
    // Réglages: a row under the finger is never replaced.
    await page.goto(BASE + "/reglages#donnees", { waitUntil: "load" });
    await page.locator('[data-reglage="exporter"]').waitFor();
    await page.waitForTimeout(800);
    await page.evaluate(() => { window.b2Row = document.querySelector('[data-reglage="exporter"]'); window.b2Row.focus(); });
    await repeat();
    assert.equal(await page.evaluate(() => document.querySelector('[data-reglage="exporter"]') === window.b2Row && document.activeElement === window.b2Row), true, "the row and its focus stay");
    // A switch whose save is refused is still put back by the redraw (its markup wins over the unsaved click).
    await page.locator('[data-reglage="confidentialite"]').click();
    const analytics = page.locator("dialog[open] [data-analytics]");
    const was = await analytics.isChecked();
    await page.evaluate(() => { const box = document.querySelector("dialog[open] [data-analytics]"); box.checked = !box.checked; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForTimeout(120);
    assert.equal(await analytics.isChecked(), was);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("réglages (SIM-15, PRF-06): four groups one recognises; export, privacy, deletion and help are reachable in at most three presses", async () => {
  const { page, context, errors } = await connected("/reglages", 390);
  try {
    await page.locator("[data-groupe]").first().waitFor();
    assert.deepEqual(await page.locator("[data-groupe] > h2").evaluateAll(els => els.map(el => el.textContent.trim())), ["Sport", "Application", "Mes données", "Compte"]);
    const targets = await page.locator("[data-groupe] .lig").evaluateAll(els => els.map(el => [el.textContent.trim(), Math.round(el.getBoundingClientRect().height)]));
    assert.deepEqual(targets.filter(([, h]) => h < 44), []);
    await page.locator('[data-reglage="exporter"]').click();
    await page.locator("dialog[open] [data-export-json]").waitFor();
    assert.equal(await page.locator("dialog[open] [data-export-csv]").count(), 1);
    await page.locator("dialog[open] [data-fermer]").click();
    await page.locator('[data-reglage="confidentialite"]').click();
    assert.equal(await page.locator("dialog[open] [data-privacy]").count() > 0, true);
    await page.locator("dialog[open] [data-fermer]").click();
    // The deletion is the last row of the last group, and it asks before doing anything.
    assert.equal(await page.locator("[data-groupe] [data-reglage]").last().getAttribute("data-reglage"), "supprimer");
    await page.locator('[data-reglage="supprimer"]').click();
    await page.locator('dialog[open] [name="confirm"]').waitFor();
    await page.keyboard.press("Escape");
    // Help is a page; the recourse is one link away from it.
    assert.equal(await page.locator('[data-reglage="aide"]').getAttribute("href"), "/service");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1);
    await page.goto(BASE + "/service", { waitUntil: "load" });
    assert.ok(await page.locator('main a[href="/recours"]').count() >= 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("export (C2-05): the CSV of the Réglages says when the history is not whole, and is kept", async () => {
  const partial = (page) => page.evaluate(() => {
    const owner = window.state.user.id, rows = [...window.state.history, ...window.state.archivedHistory];
    window.titanSetHistoryCoverage(owner, window.TitanHistoryWindow.coverageOf(rows.slice(0, 50), { complete: false, total: 600, mode: "pages" }));
    window.dispatchEvent(new Event("titan:history-updated"));
    return rows.length;
  });
  const complete = (page) => page.evaluate(() => {
    const rows = [...window.state.history, ...window.state.archivedHistory];
    window.titanSetHistoryCoverage(window.state.user.id, window.TitanHistoryWindow.coverageOf(rows, { complete: true, total: rows.length, checkedAt: new Date().toISOString(), mode: "pages" }));
    window.dispatchEvent(new Event("titan:history-updated"));
  });
  const profile = await connected("/reglages", 390);
  try {
    const { page } = profile;
    await page.waitForFunction(() => window.titanCloudHistoryLoadedAt && document.querySelector('[data-reglage="exporter"]'));
    await page.locator('[data-reglage="exporter"]').click();
    await complete(page);
    await page.waitForFunction(() => document.querySelector("[data-export-csv-scope]")?.dataset.exportCsvScope === "complete");
    assert.equal(await page.locator("dialog[open]").getByText(/historique n’est pas entier/).count(), 0);
    await partial(page);
    await page.waitForFunction(() => document.querySelector("[data-export-csv-scope]")?.dataset.exportCsvScope === "partial");
    assert.equal(await page.locator("dialog[open]").getByText(/historique n’est pas entier sur cet appareil\. Laisse-le se charger d’abord\./).count(), 1);
    assert.equal(await page.locator("[data-export-csv]").count(), 1, "the export is kept");
    assert.deepEqual(profile.errors, []);
  } finally { await profile.context.close(); }
});

/* ---------- R-16, Web minors ---------- */
const STEPS_OWNER = "00000000-0000-4000-8000-000000000561";
test("QG (R-16 a): « Voir le détail des pas » opens the fold that holds the detail and moves the focus to it", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: "UTC", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  try {
    await page.clock.setFixedTime(new Date("2026-10-29T12:00:00Z"));
    await page.goto(BASE + "/aujourdhui");
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.state?.user && window.TitanStepsCard);
    await page.evaluate((owner) => {
      window.titanClient.rpc = (name) => {
        const result = Promise.resolve(name === "titan_daily_activity_v1" ? { data: [{ day: "2026-10-29", steps: 5400, sources: ["health_connect"], updatedAt: "2026-10-29T09:30:00Z" }], error: null } : { data: null, error: { code: "PGRST202", message: "Could not find" } });
        result.setHeader = () => result;
        return result;
      };
      window.state.user.id = owner;
      window.dispatchEvent(new CustomEvent("titan:account-changed"));
    }, STEPS_OWNER);
    const link = page.locator('a[data-steps-glance][href="#qg-more-pas"]');
    await link.waitFor();
    assert.equal(await page.locator("#qg-more-pas").evaluate(d => d.open), false, "the fold starts closed");
    await link.click();
    await page.waitForFunction(() => document.getElementById("qg-more-pas")?.open === true);
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector("#qg-more-pas > summary")), true);
    assert.equal(await page.locator("#qg-more-pas [data-steps-today]").isVisible(), true, "the detail is in view");
    assert.ok(JSON.parse(await page.evaluate(() => localStorage.getItem("titan_qg_open_v1"))).includes("pas"), "remembered open, like a fold opened by hand");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("QG (R-16 b): an outing started or a stopwatch run in another tab updates the Accueil", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: "UTC", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  try {
    await page.goto(BASE + "/aujourdhui");
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.state?.user && window.TitanData?.owner?.());
    const owner = await page.evaluate(() => window.TitanData.owner());
    const other = await context.newPage();
    await other.goto(BASE + "/404.html");
    // The session form of this account in another tab: a sport chosen, nothing entered, then its stopwatch started.
    await other.evaluate((owner) => localStorage.setItem(`titan_seance_draft_v3:${owner}`, JSON.stringify({ sport: "running", updatedAt: Date.now() })), owner);
    await page.waitForTimeout(300);
    assert.equal(await page.getByRole("link", { name: "Reprendre le brouillon" }).count(), 0, "a sport opened and left is not a draft");
    await other.evaluate((owner) => localStorage.setItem(`titan_seance_timer_v3:${owner}`, JSON.stringify({ started: Date.now(), elapsed: 0 })), owner);
    await page.getByRole("link", { name: "Reprendre le brouillon" }).waitFor({ timeout: 5000 });
    // A GPS outing recorded by /sortie in another tab comes first.
    await other.evaluate((owner) => localStorage.setItem(`titan.gps.marker.v1:${owner}`, JSON.stringify({ owner, sport: "running", status: "paused", startedAt: Date.now() - 600000 })), owner);
    await page.getByRole("link", { name: "Reprendre la sortie" }).waitFor({ timeout: 5000 });
    // Another account's keys never wake this page.
    await other.evaluate(() => localStorage.setItem("titan.gps.marker.v1:someone-else", JSON.stringify({ owner: "someone-else", sport: "cycling", status: "ended" })));
    await page.waitForTimeout(300);
    assert.equal(await page.getByRole("link", { name: "Vérifier et enregistrer" }).count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Toutes les fonctions (R-16 c): a pin button keeps one name, its state is aria-pressed; a full set says why", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  try {
    await page.goto(BASE + "/fonctions");
    const records = page.locator('.fn-group:not([aria-labelledby="fn-pins"]) [data-pin="records"]');
    await records.waitFor();
    assert.equal(await records.getAttribute("aria-label"), "Épingler « Records »");
    assert.equal(await records.getAttribute("aria-pressed"), "false");
    await records.click();
    assert.equal(await records.getAttribute("aria-label"), "Épingler « Records »", "the name does not change with the state");
    assert.equal(await records.getAttribute("aria-pressed"), "true");
    for (const id of ["atelier", "pas"]) await page.click(`.fn-group:not([aria-labelledby="fn-pins"]) [data-pin="${id}"]`);
    const journal = page.locator('.fn-group:not([aria-labelledby="fn-pins"]) [data-pin="journal"]');
    assert.equal(await journal.getAttribute("aria-disabled"), "true");
    assert.equal(await journal.getAttribute("aria-label"), "Épingler « Séances »");
    assert.match(await page.locator(`#${await journal.getAttribute("aria-describedby")}`).textContent(), /Trois raccourcis au plus/);
    await records.click();
    assert.equal(await records.getAttribute("aria-pressed"), "false");
    assert.equal(await journal.getAttribute("aria-describedby"), null);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Toutes les fonctions (C2-12 Web): a pin whose flag is closed for now is kept, not erased by the next change, and comes back with the flag", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  try {
    await page.goto(BASE + "/fonctions");
    await page.waitForFunction(() => window.TitanPins && window.TitanData?.owner?.());
    const key = await page.evaluate(() => "titan_pins_v1:" + window.TitanData.owner());
    // « LIVE » pinned while its flag was open, then the flag closed (network cut: every flag closed); another account's pins beside.
    await page.evaluate((key) => {
      localStorage.setItem(key, JSON.stringify(["live", "records", "atelier"]));
      localStorage.setItem("titan_pins_v1:someone-else", JSON.stringify(["journal"]));
    }, key);
    await page.reload();
    await page.waitForFunction(() => window.TitanPins);
    assert.deepEqual(await page.evaluate(() => window.TitanPins.list()), ["records", "atelier"], "only the listed functions are shown");
    // Two pins shown: a third one is allowed (the limit counts what is shown), and the hidden pin survives every change.
    await page.click('.fn-group:not([aria-labelledby="fn-pins"]) [data-pin="pas"]');
    assert.deepEqual(JSON.parse(await page.evaluate((key) => localStorage.getItem(key), key)), ["live", "records", "atelier", "pas"]);
    assert.deepEqual(await page.evaluate(() => window.TitanPins.list()), ["records", "atelier", "pas"]);
    assert.equal(await page.locator('.fn-group:not([aria-labelledby="fn-pins"]) [data-pin="journal"]').getAttribute("aria-disabled"), "true", "three shown: full");
    await page.click('.fn-group:not([aria-labelledby="fn-pins"]) [data-pin="records"]');
    assert.deepEqual(JSON.parse(await page.evaluate((key) => localStorage.getItem(key), key)), ["live", "atelier", "pas"]);
    // The flag opens again: the pin is back, first, three at most shown.
    await page.evaluate((owner) => {
      for (const id of [owner, "anon"]) localStorage.setItem(`titan_flags_v1:${id}`, JSON.stringify({ at: Date.now(), flags: { "screens.live": true } }));
    }, await page.evaluate(() => window.state?.user?.id || "anon"));
    await page.reload();
    await page.waitForFunction(() => window.TitanPins?.list().includes("live"));
    assert.deepEqual(await page.evaluate(() => window.TitanPins.list()), ["live", "atelier", "pas"]);
    assert.equal(await page.locator('[aria-labelledby="fn-pins"] [data-pin]').count(), 3);
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("titan_pins_v1:someone-else"))), ["journal"], "each account keeps its own pins");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("profil (E4.1, REPO-B3-31): in discovery mode the level is an estimate and says so", async () => {
  const { context, page, errors } = await guestPage("/profile");
  try {
    const niveau = page.locator("[data-niveau]");
    await niveau.waitFor();
    assert.match(await niveau.innerText(), /^Niveau \d+, estimé/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("narrow (E4.1, REPO-B3-27): at 320 px no visible label is cut on the QG head or the tools of Séances", async () => {
  for (const path of ["/aujourdhui", "/journal"]) {
    const { context, page, errors } = await guestPage(path, 320);
    try {
      await page.waitForTimeout(800);
      const cut = await page.evaluate(() => [...document.querySelectorAll(".asc-me-level, .pg-main > header *, .pg-main .puces *")].filter((e) => !e.classList.contains("sr-only") && getComputedStyle(e).clipPath === "none" && e.getBoundingClientRect().width > 1 && e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()));
      assert.deepEqual(cut, [], path);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});
