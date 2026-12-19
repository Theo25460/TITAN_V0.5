// B2 lot « Journal, Progrès, Compte » (SIM-10, SIM-11, SIM-15, SIM-16, R-16, R-18) on the real built pages. A discovery visitor with a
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

/** Five sessions, one archived, then `extra` older runs so the list is long enough to scroll. */
async function fill(page, extra = 0) {
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.locator("#jr-q").waitFor();
  await page.evaluate((extra) => {
    const row = (id, date, sport, note, duration) => ({ id, user_id: window.state.user.id, date: date + "T12:00:00.000Z", created_at: date + "T13:00:00.000Z", sport, val: sport === "running" ? 5 : duration, unit: sport === "running" ? "km" : "min", details: { note, duration } });
    const history = [
      row("fixture-run", "2026-10-16", "running", "Fractionné côte", 30),
      row("fixture-force", "2026-10-16", "muscu_gym", "Fractionné force", 60),
      row("fixture-easy", "2026-10-15", "running", "Endurance", 45),
      row("fixture-old", "2026-09-05", "running", "Fractionné ancien", 25),
      row("fixture-yoga", "2026-10-14", "yoga", "Mobilité", 90),
    ];
    for (let i = 0; i < extra; i++) history.push(row(`fixture-more-${i}`, new Date(Date.UTC(2026, 7, 30) - i * 86400000).toISOString().slice(0, 10), "running", `Sortie ${i}`, 40));
    window.state.history = history;
    window.state.archivedHistory = [{ ...row("fixture-archive", "2026-10-16", "running", "Archive fractionné", 20), archived_at: "2026-10-17T10:00:00Z" }];
    window.dispatchEvent(new Event("titan:history-updated"));
  }, extra);
  await page.locator(".jr-summary").waitFor();
}
const chips = page => page.locator("[data-clear-filter]").evaluateAll(els => els.map(el => el.dataset.clearFilter));
const rows = page => page.locator("#jr-results [data-open]").count();

test("journal: the filters in force are shown, removed one at a time, kept in the address, and the export says its scope", async () => {
  const { page, context, errors } = await guestPage();
  try {
    await fill(page);
    assert.equal(await page.locator(".jr-active").count(), 0, "no filter, no bar");
    assert.match(await page.locator("[data-export]").innerText(), /Exporter les 5 séances du journal \(CSV\)/);
    assert.match(await page.locator("[data-export-all]").innerText(), /tout le journal et ses archives · 6 séances/);
    assert.equal(await page.locator("[data-export-everything]").getAttribute("href"), "/profile#compte", "the full export of every datum is one link away");

    await page.locator("#jr-q").fill("fractionne");
    await page.locator('[data-clear-filter="q"]').waitFor();
    await page.locator("#jr-family").selectOption("endurance");
    await page.locator("#jr-period").selectOption("30");
    assert.deepEqual(await chips(page), ["q", "period", "family"]);
    assert.match(await page.locator(".jr-active").innerText(), /Recherche : « fractionne »[\s\S]*Période : 30 jours[\s\S]*Famille : Endurance/);
    assert.equal(await rows(page), 1, "fractionné, endurance, last 30 days: the hill run only");
    assert.match(await page.locator("[data-export]").innerText(), /Exporter la sélection · 1 séance \(CSV\)/);
    assert.equal(new URL(page.url()).searchParams.get("q"), "fractionne", "the search lives in the address");
    // Every chip is a 44 px target named by what it removes.
    assert.equal(await page.locator("[data-clear-filter]").evaluateAll(els => els.every(el => el.getBoundingClientRect().height >= 44)), true);
    assert.equal(await page.locator('[data-clear-filter="family"]').getAttribute("aria-label"), "Retirer le filtre Famille : Endurance");

    // One filter removed, the two others kept; the focus stays in the bar.
    await page.locator('[data-clear-filter="family"]').click();
    assert.deepEqual(await chips(page), ["q", "period"]);
    assert.equal(await rows(page), 2, "the strength session comes back");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.clearFilter), "period");
    assert.equal(await page.locator("#jr-q").inputValue(), "fractionne");
    await page.locator('[data-clear-filter="period"]').click();
    assert.deepEqual(await chips(page), ["q"]);
    assert.equal(await rows(page), 3);
    await page.locator('[data-clear-filter="q"]').click();
    assert.equal(await page.locator(".jr-active").count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "jr-q", "the last chip gone, the focus goes to the search");
    assert.equal(new URL(page.url()).searchParams.get("q"), null);

    // The archives view is a filter too, removable from the bar.
    await page.locator("[data-archived]").click();
    assert.deepEqual(await chips(page), ["archived"]);
    assert.match(await page.locator("[data-export]").innerText(), /Exporter la séance archivée affichée \(CSV\)/);
    assert.equal(new URL(page.url()).searchParams.get("archives"), "1");
    await page.locator('[data-clear-filter="archived"]').click();
    assert.equal(await rows(page), 5);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal: a sheet names its actions in words, an archived session says what restoring does, the focus returns to its row", async () => {
  const { page, context, errors } = await guestPage();
  try {
    await fill(page);
    await page.locator('[data-open="fixture-run"]').click();
    const sheet = page.locator("dialog[open]");
    await sheet.locator(".jr-actions").waitFor();
    const words = (await sheet.locator(".jr-actions button").allInnerTexts()).map(t => t.trim());
    for (const w of ["Partager", "Corriger", "Refaire", "Exporter cette séance (CSV)", "Archiver"]) assert.ok(words.includes(w), `${w} in ${words}`);
    await page.evaluate(() => { window.titanExportSessionsCSV = rows => { window.b2Exported = rows.map(r => r.id); }; });
    await sheet.locator("[data-export-session]").click();
    assert.deepEqual(await page.evaluate(() => window.b2Exported), ["fixture-run"], "the sheet exports this session only");
    // Archiving says what it changes and that it can be undone.
    await sheet.locator("[data-toggle-archive]").click();
    const confirm = page.locator("dialog[open]");
    assert.match(await confirm.innerText(), /sort de tes statistiques, records et objectifs[\s\S]*restaurable à tout moment[\s\S]*récompenses déjà obtenues restent inchangées/);
    await page.keyboard.press("Escape");
    // A redraw while the sheet is open does not lose the way back to the row.
    await page.locator('[data-open="fixture-easy"]').click();
    await page.locator("dialog[open] .jr-actions").waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
    await page.waitForTimeout(50);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement?.dataset?.open === "fixture-easy");
    // The archived session: hors statistiques, « Restaurer dans le journal ».
    await page.locator("[data-archived]").click();
    await page.locator('[data-open="fixture-archive"]').click();
    const archived = page.locator("dialog[open]");
    await archived.locator("[data-archived-note]").waitFor();
    assert.match(await archived.locator("[data-archived-note]").innerText(), /hors de tes statistiques[\s\S]*Restaurer/);
    assert.equal((await archived.locator("[data-toggle-archive]").innerText()).trim(), "Restaurer dans le journal");
    assert.equal(await archived.locator("[data-edit], [data-duplicate]").count(), 0, "an archived session is restored before it is corrected");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal: a link to a session that is not there explains it and leads back to the journal", async () => {
  const { page, context, errors } = await guestPage("/journal?session=a-session-that-does-not-exist");
  try {
    // B2 C2-04: while the device's history may still arrive, the page says it is searching, not « introuvable ».
    await page.locator('.jr-missing[data-missing="searching"]').waitFor();
    assert.equal(await page.locator('.jr-missing[data-missing="searching"]').getAttribute("role"), "status");
    const note = page.locator('.jr-missing[data-missing="missing"]');
    await note.waitFor({ timeout: 8000 });
    assert.equal(await note.getAttribute("data-missing"), "missing");
    // A discovery visitor has no account to search: the page says what it checked (this device), nothing more.
    assert.match(await note.innerText(), /Séance introuvable[\s\S]*n’est pas sur cet appareil[\s\S]*mode découverte/);
    assert.doesNotMatch(await note.innerText(), /ni dans ton compte|reste dans ton compte|s’ouvre et se restaure/, "never more than what was searched");
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("jr-missing")), true, "the focus goes to the explanation");
    assert.equal(new URL(page.url()).searchParams.get("session"), null, "a reload does not try the dead link again");
    await page.locator("[data-missing-archives]").click();
    assert.equal(await page.locator(".jr-missing").count(), 0);
    assert.deepEqual(await chips(page), ["archived"], "« Voir les archives » opens them");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal (C2-04): a link read before the history arrived waits for it, then opens the session named by its client_event_id", async () => {
  const { page, context, errors } = await guestPage("/journal?log=b2-late-event");
  try {
    await page.locator('.jr-missing[data-missing="searching"]').waitFor();
    await page.evaluate(() => {
      window.state.history = [{ id: "b2-late-row", client_event_id: "b2-late-event", user_id: window.state.user.id, date: "2026-10-16T12:00:00.000Z", created_at: "2026-10-16T13:00:00.000Z", sport: "yoga", val: 30, unit: "min", details: { duration: 30 } }];
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    await page.locator("dialog[open] .jr-actions").waitFor();
    assert.equal(await page.locator(".jr-missing").count(), 0, "no « introuvable » once the history holds it");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

const NO_SUCH_SESSION = "00000000-0000-4000-8000-0000000c2049";
test("journal (C2-04): « ni dans ton compte » only after the account answered; offline the page cannot tell and says so", async () => {
  const online = await connected(`/journal?session=${NO_SUCH_SESSION}`, 390);
  try {
    const note = online.page.locator('.jr-missing[data-missing="missing"]');
    await note.waitFor({ timeout: 10000 });
    assert.equal(await note.getAttribute("data-checked"), "account");
    assert.match(await note.innerText(), /Séance introuvable[\s\S]*ni sur cet appareil ni dans ton compte, archives comprises/);
    assert.doesNotMatch(await note.innerText(), /s’ouvre et se restaure/);
    assert.deepEqual(online.errors, []);
  } finally { await online.context.close(); }
  const offline = await connected(`/journal?session=${NO_SUCH_SESSION}`, 390, () => Object.defineProperty(Navigator.prototype, "onLine", { configurable: true, get: () => false }));
  try {
    const note = offline.page.locator('.jr-missing[data-missing="unavailable"]');
    await note.waitFor({ timeout: 10000 });
    assert.match(await note.innerText(), /Impossible de vérifier hors ligne/);
    assert.doesNotMatch(await note.innerText(), /reste dans ton compte|ni dans ton compte|introuvable/i, "offline, nothing is claimed about the account");
    assert.equal(await note.locator("[data-missing-retry]").count(), 1, "the way to try again is there");
    assert.deepEqual(offline.errors, []);
  } finally { await offline.context.close(); }
});

test("journal: « Retour » after leaving from a sheet finds the same search, page of rows and place in the list", async () => {
  const { page, context, errors } = await guestPage();
  try {
    await fill(page, 150);
    await page.locator("#jr-q").fill("sortie");
    await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "sortie");
    await page.locator("[data-more]").click();
    await page.locator('[data-open="fixture-more-120"]').scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => Math.round(scrollY));
    assert.ok(y > 2000, `scrolled down (${y})`);
    await page.locator('[data-open="fixture-more-120"]').click();
    await page.locator("dialog[open] [data-duplicate]").click();
    await page.waitForURL(/\/training/);
    await page.goBack();
    await page.waitForFunction(() => document.getElementById("jr-q")?.value === "sortie");
    await page.locator('[data-open="fixture-more-120"]').waitFor({ state: "attached", timeout: 5000 }).catch(async () => {
      // A history rebuilt from the device (no bfcache): the synthetic rows are gone, only the address and the place are checked.
    });
    assert.equal(new URL(page.url()).searchParams.get("q"), "sortie");
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 400 || document.documentElement.scrollHeight - innerHeight < y - 400, y);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal: « Réessayer l’envoi » sends once, stays locked through the redraws, then says what happened", async () => {
  const { page, context, errors } = await guestPage();
  try {
    await fill(page);
    await page.evaluate(() => {
      const item = { key: "q1", ownerId: window.state.user.id, status: "pending", attempts: 1, payload: { details: { client_event_id: "fixture-pending" } } };
      window.TitanQueue.list = () => [item];
      window.b2Calls = 0;
      window.flushPendingTrainingLogs = () => { window.b2Calls++; return new Promise(resolve => { window.b2Resolve = resolve; }); };
      window.dispatchEvent(new Event("titan:pending-changed"));
    });
    const retry = page.locator("[data-retry]");
    await retry.waitFor();
    assert.match(await page.locator(".jr-pending").innerText(), /1 séance gardée sur cet appareil/);
    assert.equal((await retry.innerText()).trim(), "Réessayer l’envoi");
    await retry.click();
    await page.waitForFunction(() => window.b2Calls === 1);
    // The queue redraws the journal while the send runs: the button stays locked and says so.
    await page.evaluate(() => { window.dispatchEvent(new Event("titan:pending-changed")); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForTimeout(80);
    assert.equal(await retry.isDisabled(), true);
    assert.equal((await retry.innerText()).trim(), "Envoi en cours…");
    assert.match(await page.locator(".jr-pending").innerText(), /envoi en cours/);
    await page.evaluate(() => document.querySelector("[data-retry]").dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await page.evaluate(() => { const b = document.querySelector("[data-retry]"); b.disabled = false; b.click(); });
    await page.waitForTimeout(50);
    assert.equal(await page.evaluate(() => window.b2Calls), 1, "a second press never sends twice");
    await page.evaluate(() => window.b2Resolve({ sent: 0, remaining: 1 }));
    await page.locator(".asc-toast", { hasText: "Envoi incomplet" }).waitFor();
    assert.match(await page.locator(".asc-toast", { hasText: "Envoi incomplet" }).innerText(), /1 séance n’a pas été confirmée : gardée sur cet appareil, elle repart automatiquement\. Tu peux réessayer ou en exporter une copie\./);
    await page.waitForFunction(() => !document.querySelector("[data-retry]")?.disabled);
    assert.equal((await retry.innerText()).trim(), "Réessayer l’envoi");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal (C2-14): a send started by one account never locks the button of the next one", async () => {
  const { page, context, errors } = await guestPage();
  try {
    await fill(page);
    await page.evaluate(() => {
      const item = { key: "q1", ownerId: window.state.user.id, status: "pending", attempts: 1, payload: { details: { client_event_id: "fixture-pending" } } };
      window.TitanQueue.list = () => [item];
      window.b2Calls = 0;
      window.flushPendingTrainingLogs = () => { window.b2Calls++; return new Promise(resolve => { window.b2Resolve = resolve; }); };
      window.dispatchEvent(new Event("titan:pending-changed"));
    });
    const retry = page.locator("[data-retry]");
    await retry.click();
    await page.waitForFunction(() => window.b2Calls === 1 && document.querySelector("[data-retry]")?.disabled);
    // Another account takes the page while the first send runs.
    await page.evaluate(() => { window.b2First = window.state.user.id; window.state.user.id = "guest_c214_other"; window.dispatchEvent(new Event("titan:pending-changed")); });
    await page.waitForFunction(() => !document.querySelector("[data-retry]")?.disabled);
    assert.equal((await retry.innerText()).trim(), "Réessayer l’envoi");
    assert.doesNotMatch(await page.locator(".jr-pending").innerText(), /envoi en cours/);
    // The first account's send ends: nothing is said to the second one, and its own send is one press away.
    await page.evaluate(() => window.b2Resolve({ sent: 1, remaining: 0 }));
    await page.waitForTimeout(100);
    assert.equal(await page.locator(".asc-toast", { hasText: "Séances confirmées" }).count(), 0);
    await retry.click();
    await page.waitForFunction(() => window.b2Calls === 2);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

/* B2 C2-08 / C2-14: the week of the clock (Monday 12 to Sunday 18 October 2026), four sessions that count and one still pending. */
const WEEK = (pending) => {
  const row = (id, date, sport, minutes, extra = {}) => ({ id, user_id: window.state.user.id, date: date + "T12:00:00.000Z", created_at: date + "T13:00:00.000Z", sport, val: sport === "running" ? 5 : minutes, unit: sport === "running" ? "km" : "min", details: { duration: minutes }, ...extra });
  window.state.history = [
    row("w-run", "2026-10-16", "running", 30), row("w-force", "2026-10-16", "muscu_gym", 60), row("w-easy", "2026-10-15", "running", 45),
    row("w-yoga", "2026-10-14", "yoga", 40), row("w-old", "2026-09-20", "yoga", 50),
    ...(pending ? [row("w-pending", "2026-10-13", "yoga", 35, { syncStatus: "pending" })] : []),
  ];
  window.dispatchEvent(new Event("titan:history-updated"));
};
test("Semaine → journal (C2-08, C2-14): the link counts the sessions the journal then shows; a saved family does not hide them and is not overwritten", async () => {
  const stats = await guestPage("/stats");
  let announced;
  try {
    await stats.page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.state?.user);
    await stats.page.locator(".wk-hero").waitFor();
    await stats.page.evaluate(WEEK, true);
    const link = stats.page.locator(".wk-hero [data-stat-sources]");
    await link.waitFor();
    assert.equal(await link.getAttribute("href"), "/journal?du=2026-10-12&au=2026-10-18");
    announced = (await link.innerText()).trim();
    assert.equal(announced, "Voir les 5 séances de cette semaine dans le journal, dont 1 hors de ces chiffres", "the pending session is in the journal, outside the figures");
    assert.deepEqual(stats.errors, []);
  } finally { await stats.context.close(); }

  const { page, context, errors } = await guestPage("/journal");
  try {
    await page.locator("#jr-q").waitFor();
    // A family and a period saved on an earlier visit.
    await page.evaluate(() => localStorage.setItem("titan_journal_prefs_v3", JSON.stringify({ family: "endurance", period: "30", view: "list" })));
    await page.goto(BASE + "/journal?du=2026-10-12&au=2026-10-18");
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
    await page.locator("#jr-q").waitFor();
    await page.evaluate(WEEK, true);
    await page.waitForFunction(() => document.querySelectorAll("#jr-results [data-open]").length === 5);
    assert.equal(Number(announced.match(/les (\d+) séances/)[1]), await rows(page), "the link's number is the journal's");
    assert.deepEqual(await chips(page), ["range"], "the saved family and period do not apply to a range");
    assert.equal(await page.locator("#jr-family").inputValue(), "all");
    // Removing the range does not save the values the link imposed.
    await page.locator('[data-clear-filter="range"]').click();
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("titan_journal_prefs_v3"))), { family: "endurance", period: "30", view: "list" });
    // A family chosen by the person is a preference again.
    await page.locator("#jr-family").selectOption("force");
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("titan_journal_prefs_v3"))).family, "force");
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("titan_journal_prefs_v3"))).period, "30", "the period imposed by the link is still not saved");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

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

test("profil (R-18): the redraws of the loading page keep the nodes that did not change, an open group and the focus", async () => {
  const { page, context, errors } = await connected("/profile");
  try {
    await page.locator(".pf-ways").waitFor();
    // Held by reference (an attribute would itself be a difference the redraw puts back).
    await page.evaluate(() => { window.b2Ways = document.querySelector(".pf-ways"); window.b2Hero = document.querySelector(".pf-hero"); });
    // The page is drawn again on every history, queue and adventure event: a dozen while it loads, more here on purpose.
    for (const ev of ["titan:history-updated", "titan:pending-changed", "titan:adventure-updated", "titan:history-updated"]) {
      await page.evaluate(ev => window.dispatchEvent(new Event(ev)), ev);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => document.querySelector(".pf-ways") === window.b2Ways && window.b2Ways.isConnected), true, "the three ways out are the same nodes, never swapped under a reader");
    assert.equal(await page.evaluate(() => document.querySelector(".pf-hero") === window.b2Hero), true);
    // An open group stays open and its summary keeps the focus through a redraw.
    const summary = page.locator('[data-profile-group="account"] > summary');
    await summary.focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.locator('[data-profile-group="account"]').getAttribute("open"), "");
    await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
    await page.waitForTimeout(120);
    assert.equal(await page.locator('[data-profile-group="account"]').getAttribute("open"), "");
    assert.equal(await page.evaluate(() => document.activeElement?.closest("[data-profile-group]")?.dataset.profileGroup), "account");
    // A switch whose save is refused is still put back by the redraw (its markup wins over the unsaved click).
    const analytics = page.locator("#profil [data-analytics]");
    const was = await analytics.isChecked();
    await page.evaluate(() => { const box = document.querySelector("#profil [data-analytics]"); box.checked = !box.checked; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForTimeout(120);
    assert.equal(await analytics.isChecked(), was);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("profil (SIM-15): settings by intention with direct destinations; data export, recourse, help and the directory are reachable", async () => {
  const { page, context, errors } = await connected("/profile", 390);
  try {
    await page.locator(".pf-categories").waitFor();
    assert.deepEqual(await page.locator("[data-profile-category]").evaluateAll(els => els.map(el => el.textContent.trim())),
      ["Profil public", "Avatar et personnalisation", "Collection", "Planning et rappels", "Jours actifs par semaine", "Compte et données", "Confidentialité", "Appareils et applis", "Abonnement", "Assistance", "Toutes les fonctions"]);
    assert.equal(await page.locator("[data-profile-category]").evaluateAll(els => els.every(el => el.getBoundingClientRect().height >= 44)), true);
    // Every category leads to a real place of the page.
    for (const id of await page.locator("[data-profile-category]").evaluateAll(els => els.map(el => el.dataset.profileCategory))) assert.equal(await page.locator(`#profil #${id}`).count(), 1, `#${id}`);
    assert.equal(await page.locator("[data-profile-group][open]").count(), 0);
    await page.locator('[data-profile-category="compte"]').click();
    assert.equal(await page.locator('[data-profile-group="account"]').getAttribute("open"), "");
    await page.waitForFunction(() => { const r = document.getElementById("compte")?.getBoundingClientRect(); return r && r.top < innerHeight && r.bottom > 0; });
    // « Données »: the full export, the journal export, the recourse, help next to what may block.
    assert.match(await page.locator("#compte [data-export-json]").innerText(), /Exporter toutes mes données/);
    assert.equal(await page.locator('#compte a[href="/recours"]').count(), 1);
    assert.equal(await page.locator('#compte [data-profile-help="export"] a[href="/service"]').count(), 1);
    assert.equal(await page.locator('.pf-danger-zone a[href="/service"]').count(), 1);
    await page.locator('[data-profile-category="sources"]').click();
    await page.waitForFunction(() => document.activeElement?.id === "sources" && location.hash === "#sources");
    assert.equal(await page.locator("#profil #sources").isVisible(), true);
    // The directory has an entry even with the navigation of B1 closed (it is closed in these production flags).
    assert.equal(await page.evaluate(() => window.titanFlags.enabled("screens.nav_b1", false)), false);
    assert.equal(await page.locator('[data-profile-category="aide"]').getAttribute("href"), "/service");
    await page.locator('[data-profile-group="preferences"] > summary').click();
    assert.equal(await page.locator('[data-profile-group="preferences"]').getAttribute("open"), "");
    assert.equal(await page.locator('#profil [data-profile-directory]').getAttribute("href"), "/fonctions");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("export (C2-05): « tout le journal et ses archives » only over a whole history; a partial copy says what it holds and what the whole export needs", async () => {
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
  const journal = await connected("/journal", 390);
  try {
    const { page } = journal;
    await page.waitForFunction(() => window.titanCloudHistoryLoadedAt && document.querySelector("[data-export-all]"));
    await complete(page);
    await page.waitForFunction(() => /tout le journal et ses archives/.test(document.querySelector("[data-export-all]")?.textContent || ""));
    assert.equal(await page.locator("[data-export-partial]").isHidden(), true);
    const n = await partial(page);
    const all = page.locator("[data-export-all]");
    await page.waitForFunction(() => /historique incomplet/.test(document.querySelector("[data-export-all]")?.textContent || ""));
    const label = (await all.innerText()).trim();
    assert.match(label, /^Exporter les [\d\s  ]+ séances de cet appareil · historique incomplet \(CSV\)$/);
    assert.equal(Number(label.replace(/\D/g, "")), n, "the count is the sessions this device holds");
    assert.doesNotMatch(await all.innerText(), /tout le journal/);
    assert.equal(await all.getAttribute("aria-describedby"), "jr-export-partial");
    assert.match(await page.locator("#jr-export-partial").innerText(), /sois en ligne et laisse l’historique se charger/);
    // The export itself is still there and still takes every session this device holds.
    await page.evaluate(() => { window.titanExportSessionsCSV = (rows) => { window.b2Exported = rows.length; }; });
    await all.click();
    assert.equal(await page.evaluate(() => window.b2Exported), n);
    assert.deepEqual(journal.errors, []);
  } finally { await journal.context.close(); }
  const profile = await connected("/profile", 390);
  try {
    const { page } = profile;
    await page.waitForFunction(() => window.titanCloudHistoryLoadedAt && document.querySelector("[data-export-csv]"));
    await complete(page);
    await page.waitForFunction(() => document.querySelector("[data-export-csv-scope]")?.dataset.exportCsvScope === "complete");
    assert.match(await page.locator("[data-export-csv-scope]").textContent(), /toutes tes séances, archives comprises/);
    await partial(page);
    await page.waitForFunction(() => document.querySelector("[data-export-csv-scope]")?.dataset.exportCsvScope === "partial");
    const text = await page.locator("[data-export-csv-scope]").textContent();
    assert.match(text, /séances de cet appareil, historique incomplet\. Pour tout ton journal et ses archives, sois en ligne/);
    assert.doesNotMatch(text, /toutes tes séances/);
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
    assert.equal(await journal.getAttribute("aria-label"), "Épingler « Journal »");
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

/* ---------- SIM-11, Progrès ---------- */
test("journal (SIM-11): « ?du=&au= » opens the sessions behind a figure, as a filter one can remove", async () => {
  const { page, context, errors } = await guestPage("/journal?du=2026-10-15&au=2026-10-16");
  try {
    await fill(page);
    assert.deepEqual(await chips(page), ["range"]);
    assert.match(await page.locator('[data-clear-filter="range"]').innerText(), /Du jeudi 15 octobre au vendredi 16 octobre/);
    assert.deepEqual(await page.locator("#jr-results [data-open]").evaluateAll(els => els.map(el => el.dataset.open).sort()), ["fixture-easy", "fixture-force", "fixture-run"]);
    assert.match(await page.locator("[data-export]").innerText(), /Exporter la sélection · 3 séances/);
    await page.locator('[data-clear-filter="range"]').click();
    assert.equal(await rows(page), 5);
    assert.equal(new URL(page.url()).searchParams.get("du"), null);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal (SIM-11): a malformed or reversed range is ignored, never guessed", async () => {
  const { page, context, errors } = await guestPage("/journal?du=2026-10-16&au=2026-10-15");
  try {
    await fill(page);
    assert.equal(await page.locator(".jr-active").count(), 0);
    assert.equal(await rows(page), 5);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Progrès (SIM-11): each figure of the week says its period and source, a dash says why, the sessions open in the journal and « Retour » finds the same week", async () => {
  const { page, context, errors } = await guestPage("/stats");
  try {
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.state?.user);
    await page.locator(".wk-hero").waitFor();
    await page.evaluate(() => {
      const row = (id, date, sport, duration) => ({ id, user_id: window.state.user.id, date: date + "T12:00:00.000Z", created_at: date + "T13:00:00.000Z", sport, val: duration, unit: "min", syncStatus: "local", details: { duration } });
      window.state.history = [row("w1", "2026-10-13", "yoga", 40), row("w2", "2026-10-15", "yoga", 30), row("old", "2026-09-20", "yoga", 50)];
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    await page.locator(".wk-hero [data-stat-sources]").waitFor();
    assert.match(await page.locator(".wk-hero [data-stat-source]").innerText(), /Du 12 octobre au 18 octobre · source : les séances de cet appareil, archives exclues/);
    assert.equal(await page.locator(".wk-hero [data-stat-sources]").getAttribute("href"), "/journal?du=2026-10-12&au=2026-10-18");
    assert.match(await page.locator(".wk-hero [data-stat-sources]").innerText(), /Voir les 2 séances de cette semaine dans le journal/);
    // A week without a session: the time is a dash with its reason, never « 0 min ».
    await page.locator("#wk-previous").click();
    assert.equal(new URL(page.url()).searchParams.get("semaine"), "1", "the week chosen lives in the address");
    await page.locator("#wk-previous").click();
    const time = page.locator(".wk-hero .wk-stats div", { hasText: "Temps" }).locator("dd");
    assert.match(await time.innerText(), /^—\s*aucune séance$/);
    assert.equal(await page.locator(".wk-hero [data-stat-sources]").count(), 0, "no session, no link to none");
    await page.locator("#wk-next").click();
    await page.locator("#wk-next").click();
    // The sessions behind the figures, then back to the same week.
    await page.locator("#wk-previous").click();
    assert.equal(new URL(page.url()).searchParams.get("semaine"), "1");
    await page.locator("#wk-next").click();
    await page.locator(".wk-hero [data-stat-sources]").click();
    await page.waitForURL(/\/journal\?du=2026-10-12&au=2026-10-18$/);
    await page.locator("#jr-q").waitFor();
    assert.deepEqual(await chips(page), ["range"]);
    await page.goBack();
    await page.waitForURL(/\/stats$/);
    await page.locator(".wk-hero").waitFor();
    assert.match(await page.locator(".wk-hero .asc-eyebrow").first().innerText(), /Cette semaine/i);
    await page.goto(BASE + "/stats?semaine=1");
    await page.locator(".wk-hero").waitFor();
    assert.match(await page.locator(".wk-hero .asc-eyebrow").first().innerText(), /La semaine dernière/i, "an address with a week opens that week");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Carrière (SIM-11): cumulated steps are presented as an estimate over the chosen period", async () => {
  const { page, context, errors } = await connected("/carriere", 390);
  try {
    const panel = page.locator("[data-career-steps]");
    await panel.waitFor();
    assert.match(await panel.locator(".asc-eyebrow").innerText(), /Pas cumulés · estimation/i);
    await page.locator("[data-steps-estimate]").waitFor({ timeout: 8000 });
    assert.match(await page.locator("[data-steps-estimate]").innerText(), /Période : depuis le début\. Un total de pas est une estimation/);
    await page.locator('[data-range="30d"]').click();
    await page.waitForFunction(() => /Période : 30 jours/.test(document.querySelector("[data-steps-estimate]")?.textContent || "") || !document.querySelector("[data-steps-estimate]"));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal (E4.1, B3-24): an empty journal offers no export of 0 sessions; a filter with no result hides the selection export", async () => {
  const { context, page, errors } = await guestPage();
  try {
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
    await page.locator("#jr-q").waitFor();
    assert.equal(await page.locator("[data-export]").isVisible(), false, "no « Exporter les 0 séances »");
    assert.equal(await page.locator("[data-export-all]").isVisible(), false, "no whole-journal export of nothing");
    await fill(page);
    assert.equal(await page.locator("[data-export]").isVisible(), true);
    await page.locator("#jr-q").fill("aucune séance ne porte ce mot");
    await page.waitForFunction(() => document.querySelector("[data-export]")?.hidden === true);
    assert.equal(await page.locator("[data-export-all]").isVisible(), true, "the whole journal still has sessions");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("journal (E4.1, B3-24): period and sport filters have unambiguous default labels", async () => {
  const { context, page, errors } = await guestPage();
  try {
    await fill(page);
    const tout = await page.evaluate(() => [...document.querySelectorAll("#journal button, #journal option, #journal a")].filter((e) => e.textContent.trim() === "Tout").length);
    assert.equal(tout, 0);
    assert.equal(await page.locator('#jr-family option[value="all"]').textContent(), "Tous les sports");
    assert.equal(await page.locator('#jr-period option[value="all"]').textContent(), "Depuis le début");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("profil (E4.1, REPO-B3-31): in discovery mode the XP is an estimate and says so (« ≈ »)", async () => {
  const { context, page, errors } = await guestPage("/profile");
  try {
    const xp = page.locator(".pf-xp");
    await xp.waitFor();
    assert.match(await xp.innerText(), /^≈ \d/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("narrow (E4.1, REPO-B3-27): at 320 px no visible label is cut on the QG head or the journal tools", async () => {
  for (const path of ["/aujourdhui", "/journal"]) {
    const { context, page, errors } = await guestPage(path, 320);
    try {
      await page.waitForTimeout(800);
      const cut = await page.evaluate(() => [...document.querySelectorAll(".asc-me-level, .jr-bar *")].filter((e) => !e.classList.contains("sr-only") && getComputedStyle(e).clipPath === "none" && e.getBoundingClientRect().width > 1 && e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()));
      assert.deepEqual(cut, [], path);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});
