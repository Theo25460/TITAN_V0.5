// B2 — Séance on the website (SIM-05 to SIM-09, B1 § 6.1, § 10.5, § 10.6), in a discovery account on this device: the outing kept
// by /sortie said at the head of Séance with the one way back, the three ways of a sport (typed, live, GPX import), decimals typed
// with a comma, a faulty field inside a folded section, « Refaire » dated now with its reference apart, the GPX preview before saving,
// and the GPS outing's folded privacy, 64 px start, time breakdown and 72 px actions. No production account; nothing leaves 127.0.0.1.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((resolve) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => resolve(n)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(ready, "local server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

/** Runs before the page's scripts: the flags the test wants, over whatever the page would answer; a geolocation the test drives. */
function prelude(flags) {
  let real;
  Object.defineProperty(window, "titanFlags", { configurable: true, get: () => real, set(v) { const old = v.enabled; v.enabled = (k, f) => (k in flags ? flags[k] : old(k, f)); real = v; } });
  const g = { ok: null, emit(f) { this.ok?.({ timestamp: Date.now(), coords: { latitude: f.lat, longitude: f.lon, accuracy: f.acc ?? 5, altitude: null, altitudeAccuracy: null, speed: f.spd ?? null, heading: null } }); } };
  window.__gps = g;
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { watchPosition(ok) { g.ok = ok; return 1; }, clearWatch() { g.ok = null; }, getCurrentPosition() {} } });
}
async function open(path, { width = 390, height = 844, flags = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await context.addInitScript(prelude, flags);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.TitanData?.owner?.());
  return { page, context, errors };
}
const lastLog = (page) => page.evaluate(() => { const h = window.state?.history || []; return h[h.length - 1] || null; });
const mark = (page, status, sport = "running") => page.evaluate(({ status, sport }) => {
  const id = window.TitanData.owner();
  localStorage.setItem(window.TitanData.outingKey(), JSON.stringify({ owner: id, sport, status, startedAt: new Date("2026-11-30T07:12:00+01:00").getTime(), at: Date.now() }));
  window.dispatchEvent(new StorageEvent("storage", { key: window.TitanData.outingKey() }));
}, { status, sport });
const unmark = (page) => page.evaluate(() => { localStorage.removeItem(window.TitanData.outingKey()); window.dispatchEvent(new StorageEvent("storage", { key: window.TitanData.outingKey() })); });
const gpx = (timed) => `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Boucle</name><trkseg>${Array.from({ length: 40 }, (_, i) => `<trkpt lat="${(48.58 + i * 0.0009).toFixed(6)}" lon="7.750000"><ele>${140 + i}</ele>${timed ? `<time>${new Date(Date.UTC(2026, 10, 21, 8, 0, i * 30)).toISOString()}</time>` : ""}</trkpt>`).join("")}</trkseg></trk></gpx>`;

test("B1 § 10.6: an outing kept on this device is said at the head of Séance, in its exact state, one tap from /sortie", async () => {
  const { page, context, errors } = await open("/training");
  try {
    await page.locator("[data-pick-title]").waitFor();
    assert.equal(await page.locator("[data-outing]").count(), 0, "nothing is said when no outing waits");
    for (const [status, title] of [["paused", "Ta sortie de course à pied est en pause"], ["ended", "Ta sortie de course à pied est arrêtée, pas encore enregistrée"], ["recording", "Ta sortie de course à pied n’est pas terminée"]]) {
      await mark(page, status);
      const banner = page.locator(`[data-outing="${status}"]`);
      await banner.waitFor();
      assert.equal(await banner.locator("strong").innerText(), title);
      assert.doesNotMatch(await banner.innerText(), /en cours/i, "the website never calls an outing « en cours » away from /sortie");
      assert.equal(await banner.getByRole("link", { name: "Revenir à la sortie" }).getAttribute("href"), "/sortie?sport=running");
      const top = await banner.boundingBox();
      assert.ok(top.y + top.height <= 844, "the banner is in the first view");
    }
    // It stays on the form of a sport, and the live way is refused there with the reason.
    await page.locator('[data-tous]').click();
    await page.locator("#sport-q").fill("course");
    await page.locator('[data-resultats] [data-sport="running"]').click();
    await page.locator("[data-form-title]").waitFor();
    assert.equal(await page.locator("[data-outing]").count(), 1);
    const direct = page.locator('[data-intent="direct"]');
    assert.equal(await direct.getAttribute("data-state"), "blocked");
    assert.equal(await direct.getAttribute("aria-disabled"), "true");
    assert.equal(await direct.getAttribute("aria-describedby"), "seance-direct-why");
    assert.match(await page.locator("#seance-direct-why").innerText(), /En direct indisponible : une sortie GPS de course à pied attend déjà sur cet appareil/);
    assert.equal(await page.locator("[data-intent-way]").count(), 0, "no live way while an outing waits");
    // The form being typed is not redrawn when the outing leaves.
    await page.locator('[data-k="distance"]').fill("7,5");
    await unmark(page);
    await page.waitForFunction(() => !document.querySelector("[data-outing]"));
    assert.equal(await page.inputValue('[data-k="distance"]'), "7,5");
    assert.equal(await page.locator('[data-intent="direct"]').getAttribute("data-state"), null, "the live way is offered again");
    // Read at start-up too.
    await mark(page, "paused", "cycling");
    await page.reload({ waitUntil: "load" });
    await page.locator('[data-outing="paused"]').waitFor();
    assert.equal(await page.locator("[data-outing-back]").getAttribute("href"), "/sortie?sport=cycling");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("B1 § 6.1: the sheet of a sport has three ways; GPS only for an outdoor sport with screens.gps, never imposed", async () => {
  const { page, context, errors } = await open("/training?sport=running", { flags: { "screens.gps": true, "screens.live": false } });
  try {
    await page.locator("[data-form-title]").waitFor();
    const ways = page.locator("[data-intents]");
    assert.equal(await ways.locator("nav").getAttribute("aria-label"), "Façons d’enregistrer : Course à pied");
    assert.equal(await ways.locator("nav > .seance-intent").count(), 3);
    assert.match(await ways.locator('[data-intent="manual"]').innerText(), /Saisir\s+une séance terminée/);
    // The three ways hold in one row above the form, in the first view of a phone.
    const row = await ways.locator("nav").boundingBox();
    assert.ok(row.height < 128 && row.y + row.height <= 600, `one compact row, not two stacked 64 px rows (${Math.round(row.height)} px at ${Math.round(row.y)})`);
    // « En direct » unfolds its ways in place.
    assert.equal(await ways.locator("[data-intent-panel]").isHidden(), true);
    await ways.locator('[data-intent="direct"]').click();
    assert.equal(await ways.locator('[data-intent="direct"]').getAttribute("aria-expanded"), "true");
    assert.equal(await ways.locator("[data-intent-panel]").isVisible(), true);
    assert.equal(await ways.locator('[data-intent-way="gps"]').getAttribute("href"), "/sortie?sport=running");
    assert.match(await ways.locator('[data-intent-way="chrono"]').innerText(), /Chrono sans GPS/, "the GPS is never the only way");
    assert.equal(await ways.locator('[data-intent-way="live"]').count(), 0, "LIVE follows its own flag");
    // « Saisir » goes to the first field of the form.
    await ways.locator('[data-intent="manual"]').click();
    assert.equal(await page.evaluate(() => document.activeElement.closest(".seance-form") !== null), true);
    // The import opens the file picker at once.
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), ways.locator('[data-intent="gpx"]').click()]);
    assert.equal(chooser.isMultiple(), false);
    // The chronometer starts from the way « direct » and keeps the form.
    await page.locator('[data-k="distance"]').fill("3.2");
    if (!(await ways.locator("[data-intent-panel]").isVisible())) await ways.locator('[data-intent="direct"]').click();
    await ways.locator('[data-intent-way="chrono"]').click();
    assert.equal(await page.locator(".seance-chrono").getAttribute("data-running"), "true");
    assert.equal(await page.inputValue('[data-k="distance"]'), "3.2");
    // Exactly one file field for the GPX on the form: the one of the ways.
    assert.equal(await page.locator("[data-gpx]").count(), 1);
    await page.locator('[data-act="chrono"]').click();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  // An indoor sport: no GPS, no GPX import; LIVE named in full when its flag is on.
  const yoga = await open("/training?sport=yoga", { flags: { "screens.gps": true, "screens.live": true } });
  try {
    await yoga.page.locator("[data-form-title]").waitFor();
    const ways = yoga.page.locator("[data-intents]");
    await ways.locator('[data-intent="direct"]').click();
    assert.equal(await ways.locator('[data-intent-way="gps"]').count(), 0, "GPS only when isGpsSport");
    assert.equal(await ways.locator('[data-intent="gpx"]').count(), 0, "a GPX belongs to a distance sport");
    const live = ways.locator('[data-intent-way="live"]');
    assert.equal((await live.innerText()).trim(), "LIVE — Séance en direct");
    assert.equal(await live.getAttribute("href"), "/seance-live?sport=yoga");
    assert.equal((await ways.locator('[data-intent-way="chrono"]').innerText()).trim(), "Chrono");
    assert.deepEqual(yoga.errors, []);
  } finally { await yoga.context.close(); }
  // The flags closed (production today): typed, chronometer and import remain.
  const closed = await open("/training?sport=running", { flags: { "screens.gps": false, "screens.live": false } });
  try {
    await closed.page.locator("[data-form-title]").waitFor();
    const ways = closed.page.locator("[data-intents]");
    assert.equal(await ways.locator('[data-intent-way="gps"], [data-intent-way="live"]').count(), 0);
    assert.equal(await ways.locator('[data-intent-way="chrono"]').count(), 1);
    assert.equal(await ways.locator('[data-intent="gpx"]').count(), 1);
    assert.deepEqual(closed.errors, []);
  } finally { await closed.context.close(); }
});

test("C2-07: back on the tab, the row of ways is not redrawn; when it must be, the focus returns to the same way", async () => {
  const { page, context, errors } = await open("/training?sport=running", { flags: { "screens.gps": true, "screens.live": false } });
  try {
    await page.locator("[data-form-title]").waitFor();
    const direct = page.locator('[data-intents] [data-intent="direct"]');
    await direct.click();
    await page.evaluate(() => {
      window.b2Row = document.querySelector("[data-intents]");
      window.b2Row.setAttribute("aria-busy", "true"); // what an import puts on it
      document.querySelector('[data-intent="direct"]').focus();
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
      window.dispatchEvent(new Event("titan:flags-updated"));
    });
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.querySelector("[data-intents]") === window.b2Row), true, "the same row, not a copy");
    assert.equal(await page.evaluate(() => window.b2Row.getAttribute("aria-busy")), "true");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.intent), "direct", "the focus stays where it was");
    assert.equal(await direct.getAttribute("aria-expanded"), "true", "the panel opened by hand is not redrawn shut");
    await page.evaluate(() => window.b2Row.removeAttribute("aria-busy"));
    // An outing appears in another tab: the row changes (live refused), and the focus goes back to « Saisir » in the new row.
    await page.locator('[data-intent="manual"]').focus();
    await mark(page, "paused");
    await page.waitForFunction(() => document.querySelector('[data-intent="direct"]')?.dataset.state === "blocked");
    assert.equal(await page.evaluate(() => document.querySelector("[data-intents]") !== window.b2Row), true, "redrawn: its markup changed");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.intent), "manual");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("C2-17: the range a number field showed is said again in the help of its text field, read with it, and kept beside an error", async () => {
  const hint = (page, k) => page.evaluate((k) => {
    const el = document.querySelector(`[data-k="${k}"]`);
    return { by: el?.getAttribute("aria-describedby") || "", text: (el?.getAttribute("aria-describedby") || "").split(" ").map((id) => document.getElementById(id)?.textContent || "").join(" | ").replace(/\s+/gu, " ") };
  }, k);
  const run = await open("/training?sport=running");
  try {
    await run.page.locator("[data-form-title]").waitFor();
    const d = await hint(run.page, "distance");
    assert.equal(d.by, "seance-distance-hint");
    assert.equal(d.text, "Entre 0 et 1 000 km. Distance inconnue ? Laisse vide et indique la durée.", "the bounds the number field had (0 to 1000 km), then the old help");
    assert.deepEqual(run.errors, []);
  } finally { await run.context.close(); }
  const golf = await open("/training");
  try {
    await golf.page.evaluate(() => {
      window.SPORTS_CONFIG.golf.extraFields = [
        { id: "cadence", type: "number", label: "Cadence", min: 30, max: 170, step: 1, unit: "rpm", priority: 1 },
        { id: "avg_power", type: "number", label: "Puissance moyenne", min: 0, max: 700, unit: "W", priority: 2 },
        { id: "walk_km", type: "number", label: "Marche", min: 0.5, unit: "km", priority: 3 },
        { id: "strokes", type: "number", label: "Coups", priority: 4 },
      ];
    });
    await golf.page.locator('[data-tous]').click();
    await golf.page.locator("#sport-q").fill("golf");
    await golf.page.locator('[data-resultats] [data-sport="golf"]').click();
    await golf.page.locator("details.seance-more summary").click();
    assert.deepEqual(await hint(golf.page, "extras.cadence"), { by: "seance-extra-hint-cadence", text: "Entre 30 et 170 rpm." });
    assert.deepEqual(await hint(golf.page, "extras.avg_power"), { by: "seance-extra-hint-avg_power", text: "Entre 0 et 700 W." });
    assert.deepEqual(await hint(golf.page, "extras.walk_km"), { by: "seance-extra-hint-walk_km", text: "0,5 km au moins." }, "only the bound that exists");
    assert.deepEqual(await hint(golf.page, "extras.strokes"), { by: "", text: "" }, "no bound, no help: nothing is invented");
    // An illegible value: the message comes first, the range stays read; typing again gives the range alone.
    await golf.page.locator('[data-k="extras.cadence"]').fill("9O");
    await golf.page.locator('[data-k="durM"]').fill("90");
    await golf.page.locator('[data-act="save"]').click();
    await golf.page.waitForFunction(() => document.querySelector('[data-k="extras.cadence"]')?.getAttribute("aria-invalid") === "true");
    assert.equal((await hint(golf.page, "extras.cadence")).by, "seance-status seance-extra-hint-cadence");
    assert.match((await hint(golf.page, "extras.cadence")).text, /« Cadence » n’est pas un nombre lisible.* \| Entre 30 et 170 rpm\.$/);
    await golf.page.locator('[data-k="extras.cadence"]').fill("90");
    assert.equal((await hint(golf.page, "extras.cadence")).by, "seance-extra-hint-cadence");
    assert.equal(await golf.page.getAttribute('[data-k="extras.cadence"]', "aria-invalid"), null);
    // The help says the range the save already keeps (the sanitising of the extras, unchanged): 200 is saved as 170, as before.
    await golf.page.locator('[data-k="extras.cadence"]').fill("200");
    await golf.page.locator('[data-act="save"]').click();
    await golf.page.locator("dialog.asc-sheet[open]").waitFor();
    assert.equal(Number((await lastLog(golf.page)).details.extras.cadence), 170);
    assert.deepEqual(golf.errors, []);
  } finally { await golf.context.close(); }
  const lift = await open("/training");
  try {
    const sport = await lift.page.evaluate(() => Object.keys(window.SPORTS_CONFIG).find((s) => window.TitanSports.formOf(s) === "strength"));
    assert.ok(sport, "a sport with the strength form");
    await lift.page.goto(`${BASE}/training?sport=${encodeURIComponent(sport)}`, { waitUntil: "load" });
    await lift.page.locator('[data-k="exercises.0.sets.0.weight"]').waitFor();
    await lift.page.locator('[data-act="add-set"][data-i="0"]').click();
    for (const k of ["exercises.0.sets.0.weight", "exercises.0.sets.1.weight"]) assert.deepEqual(await hint(lift.page, k), { by: "seance-weight-hint", text: "Charge par série : entre 0 et 1 000 kg." }, k);
    assert.equal(await lift.page.locator("#seance-weight-hint").count(), 1, "one help for the section, read by each load");
    assert.deepEqual(lift.errors, []);
  } finally { await lift.context.close(); }
});

test("SIM-06: a decimal typed with a comma is read as typed, an illegible value is refused, a faulty folded field is opened and focused", async () => {
  const { page, context, errors } = await open("/training?sport=running");
  try {
    await page.locator("[data-form-title]").waitFor();
    await page.locator('[data-k="distance"]').click();
    await page.keyboard.type("5,2");
    assert.equal(await page.inputValue('[data-k="distance"]'), "5,2", "the comma is kept (a number field turned « 5,2 » into 52)");
    assert.match(await page.locator('.seance-unit:has([data-k="distance"])').innerText(), /km/, "the unit sits against the field");
    await page.locator('[data-k="durM"]').fill("26");
    await page.locator('[data-act="save"]').click();
    await page.locator("dialog.asc-sheet[open]").waitFor();
    const log = await lastLog(page);
    assert.equal(Number(log.val), 5.2);
    assert.equal(log.unit, "km");
  } finally { await context.close(); }
  const golf = await open("/training");
  try {
    await golf.page.evaluate(() => {
      window.SPORTS_CONFIG.golf.extraFields = [
        { id: "holes", type: "number", label: "Trous joués", priority: 1 }, { id: "strokes", type: "number", label: "Coups", priority: 2 },
        { id: "putts", type: "number", label: "Putts", priority: 3 }, { id: "walk_km", type: "number", label: "Marche", unit: "km", priority: 4 },
      ];
    });
    await golf.page.locator('[data-tous]').click();
    await golf.page.locator("#sport-q").fill("golf");
    await golf.page.locator('[data-resultats] [data-sport="golf"]').click();
    const more = golf.page.locator("details.seance-more");
    await more.locator("summary").click();
    await golf.page.locator('[data-k="extras.walk_km"]').fill("6,5,1");
    assert.match(await more.locator('.seance-unit:has([data-k="extras.walk_km"])').innerText(), /km/, "the unit of a measure sits against it");
    await more.locator("summary").click();
    assert.equal(await more.evaluate((d) => d.open), false, "folded");
    assert.equal(await golf.page.inputValue('[data-k="extras.walk_km"]'), "6,5,1", "folding keeps the value");
    await golf.page.locator('[data-k="durM"]').fill("90");
    await golf.page.locator('[data-act="save"]').click();
    await golf.page.waitForFunction(() => document.querySelector("details.seance-more")?.open === true);
    assert.equal(await golf.page.evaluate(() => document.activeElement.dataset.k), "extras.walk_km", "the faulty field has the focus");
    assert.equal(await golf.page.getAttribute('[data-k="extras.walk_km"]', "aria-invalid"), "true");
    assert.match(await golf.page.locator("#seance-status").innerText(), /« Marche » n’est pas un nombre lisible/);
    assert.equal(await golf.page.locator("dialog.asc-sheet[open]").count(), 0, "nothing was saved");
    // Corrected with a comma: saved with a point, as a number field would have.
    await golf.page.locator('[data-k="extras.walk_km"]').fill("6,5");
    await golf.page.locator('[data-act="save"]').click();
    await golf.page.locator("dialog.asc-sheet[open]").waitFor();
    assert.equal(Number((await lastLog(golf.page)).details.extras.walk_km), 6.5);
    assert.deepEqual(golf.errors, []);
  } finally { await golf.context.close(); }
  const gym = await open("/training?sport=muscu_gym");
  try {
    await gym.page.locator("[data-form-title]").waitFor();
    await gym.page.locator('[data-k="exercises.0.name"]').fill("Squat");
    await gym.page.locator('[data-k="exercises.0.sets.0.weight"]').fill("62,5");
    await gym.page.locator('[data-k="exercises.0.sets.0.reps"]').fill("5");
    await gym.page.locator('[data-act="save"]').click();
    await gym.page.locator("dialog.asc-sheet[open]").waitFor();
    assert.equal((await lastLog(gym.page)).details.exercises[0].setRows[0].weight, 62.5, "a load with a comma is never read as 0");
    assert.deepEqual(gym.errors, []);
  } finally { await gym.context.close(); }
});

test("SIM-07: « Refaire » takes the measures dated now, shows the past session apart, and copies no id, trace, XP, note or time", async () => {
  const { page, context, errors } = await open("/training");
  try {
    const past = await page.evaluate(() => {
      const date = new Date(Date.now() - 3 * 86400000); date.setHours(6, 40, 0, 0);
      const log = { id: "fixture-refaire", client_event_id: "fixture-refaire", user_id: window.state.user.id, sport: "running", val: 8.4, unit: "km", xp: 321, date: date.toISOString(),
        details: { client_event_id: "fixture-refaire", duration: 45, elevation: 120, bio: { rpe: 6 }, note: "Note privée de la séance passée", hasGpx: true, gpxFingerprint: "fp-ancien",
          gpxStats: { distanceKm: 8.4, movingMinutes: 45, source: "gpx_import", kind: "recorded" }, gps: { v: 1, distanceM: 8400 }, extras: {} } };
      window.state.history = [...(window.state.history || []), log];
      window.dispatchEvent(new Event("titan:history-updated"));
      return log;
    });
    await page.locator('[data-repeat="fixture-refaire"]').click();
    await page.locator("[data-form-title]").waitFor();
    const ref = page.locator("[data-repeat-ref]");
    assert.match(await ref.innerText(), /Refaite d’après ta séance du/);
    assert.match(await ref.locator(".seance-repeat-ref").innerText(), /8,4 km · 45 min · D\+ 120 m · ressenti 6\/10/);
    assert.match(await ref.innerText(), /Date et heure : celles d’aujourd’hui/);
    assert.equal(await page.inputValue('[data-k="distance"]'), "8.4", "the measures are in the fields");
    assert.equal(await page.getAttribute('[data-when="now"]', "aria-pressed"), "true", "dated now, not at 06:40 three days ago");
    assert.equal(await page.locator('[data-k="note"]').inputValue(), "");
    assert.equal(await page.locator("[data-gpx-preview], [data-gpx-summary]").count(), 0, "no trace carried over");
    await page.locator('[data-k="distance"]').fill("9");
    assert.match(await ref.locator(".seance-repeat-ref").innerText(), /8,4 km/, "the reference does not follow the fields");
    await page.locator('[data-act="save"]').click();
    await page.locator("dialog.asc-sheet[open]").waitFor();
    const log = await lastLog(page);
    assert.notEqual(log.client_event_id, past.client_event_id);
    assert.equal(Number(log.val), 9);
    assert.ok(Math.abs(new Date(log.date).getTime() - (Date.now() - 45 * 60000)) < 10 * 60000, "performed today, ending now");
    assert.ok(!log.details.hasGpx && !log.details.gpxStats && !log.details.gps && !log.details.gpxFingerprint, "no GPS trace or fingerprint");
    assert.ok(!log.details.note, "the note is not copied");
    assert.ok(!("repeatOf" in log.details), "the reference is not sent");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("SIM-09: the GPX import shows a preview before saving; a file without time gets no invented duration; a wrong format names the right one", async () => {
  const { page, context, errors } = await open("/training?sport=running");
  try {
    await page.locator("[data-form-title]").waitFor();
    await page.locator('[data-intent="gpx"] input').setInputFiles({ name: "boucle.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx(true)) });
    const sum = page.locator("[data-gpx-summary]");
    await sum.waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.matches("[data-gpx-summary]")), true, "the preview takes the focus");
    assert.equal(await sum.locator('[data-gpx-fact="sport"] dd').innerText(), "Course à pied");
    assert.match(await sum.locator('[data-gpx-fact="kind"] dd').innerText(), /horodatée/);
    assert.match(await sum.locator('[data-gpx-fact="date"] dd').innerText(), /samedi 21 novembre 2026/);
    assert.match(await sum.locator('[data-gpx-fact="moving"] dd').innerText(), /min/);
    assert.match(await sum.locator('[data-gpx-fact="distance"] dd').innerText(), /km/);
    assert.equal(await sum.locator("[data-gpx-notime]").count(), 0);
    assert.equal(await page.locator("dialog.asc-sheet[open]").count(), 0, "nothing is saved by the import");
    assert.equal(await page.evaluate(() => (window.state.history || []).length), 0);
  } finally { await context.close(); }
  const untimed = await open("/training?sport=running");
  try {
    await untimed.page.locator("[data-form-title]").waitFor();
    await untimed.page.locator("[data-gpx]").setInputFiles({ name: "itineraire.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx(false)) });
    const sum = untimed.page.locator("[data-gpx-summary]");
    await sum.waitFor();
    for (const k of ["durH", "durM", "durS"]) assert.equal(await untimed.page.inputValue(`[data-k="${k}"]`), "", `${k} stays empty`);
    assert.equal(await sum.locator('[data-gpx-fact="moving"]').getAttribute("data-missing"), "true");
    assert.equal(await sum.locator('[data-gpx-fact="moving"] dd').innerText(), "Non fournie");
    assert.equal(await sum.locator('[data-gpx-fact="date"] dd').innerText(), "Non fournie");
    assert.match(await sum.locator("[data-gpx-notime]").innerText(), /^Ce GPX n’a pas d’horodatage : TITAN n’en tire ni durée ni date et ne remplit pas le champ Durée/);
    assert.match(await untimed.page.locator("#seance-status").innerText(), /aucune durée dans le fichier/);
    assert.deepEqual(untimed.errors, []);
  } finally { await untimed.context.close(); }
  const wrong = await open("/training?sport=running");
  try {
    await wrong.page.locator("[data-form-title]").waitFor();
    await wrong.page.locator("[data-gpx]").setInputFiles({ name: "montre.fit", mimeType: "application/octet-stream", buffer: Buffer.from("not a gpx") });
    await wrong.page.waitForFunction(() => /Format attendu/.test(document.querySelector("#seance-status")?.textContent || ""));
    assert.match(await wrong.page.locator("#seance-status").innerText(), /^Format non pris en charge \(\.fit\)\. Format attendu : un fichier GPX \(\.gpx\)/);
    await wrong.page.locator("[data-gpx]").setInputFiles({ name: "faux.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from("<html>pas un gpx</html>") });
    await wrong.page.waitForFunction(() => /non pris en charge\..*Format attendu/.test(document.querySelector("#seance-status")?.textContent || ""));
    assert.equal(await wrong.page.locator("[data-gpx-summary]").count(), 0);
    assert.deepEqual(wrong.errors, []);
  } finally { await wrong.context.close(); }
});

test("SIM-08 (Web): privacy folded before the start, a 64 px start, the time broken down with the GPS accuracy, 72 px actions", async () => {
  const { page, context, errors } = await open("/sortie?sport=running", { width: 360, height: 780, flags: { "screens.gps": true } });
  try {
    await page.locator('[data-gps-state="prepare"]').waitFor();
    const privacy = page.locator("[data-privacy]");
    assert.equal(await privacy.evaluate((d) => d.open), false, "the privacy text is folded");
    assert.equal(await privacy.locator("summary").innerText(), "Ce que devient ta position");
    assert.ok((await page.locator('[data-act="start"]').boundingBox()).height >= 64, "Démarrer is 64 px high");
    await page.locator('[data-act="start"]').click();
    await page.locator('[data-gps-state="live"]').waitFor();
    const times = page.locator("[data-times]");
    // E4.1 (REPO-B2-10): running already shows the time in movement in big and the total time among the four figures: never twice.
    assert.deepEqual(await times.locator("dt").allInnerTexts(), ["À l’arrêt", "Précision GPS"], "the times already shown above are not repeated");
    assert.equal(await page.locator('.gps-dash [data-key="elapsed"]').count(), 1, "the total time is shown once, among the figures");
    assert.equal(await times.locator('[data-time="accuracy"] dd').innerText(), "—", "no position yet: no accuracy is invented");
    await page.evaluate(() => window.__gps.emit({ lat: 48.58, lon: 7.75, acc: 7 }));
    await page.waitForFunction(() => document.querySelector('[data-time="accuracy"] dd')?.textContent === "± 7 m");
    assert.match(await page.locator('.gps-dash [data-key="elapsed"] .gps-v').innerText(), /^\d+:\d\d$/);
    assert.match(await times.locator('[data-time="stopped"] dd').innerText(), /^\d+:\d\d$/);
    for (const act of ["pause", "finish"]) assert.ok((await page.locator(`.gps-foot [data-act="${act}"]`).boundingBox()).height >= 72, `${act} is 72 px high`);
    await page.locator('.gps-foot [data-act="pause"]').click();
    assert.equal(await times.locator('[data-time="accuracy"] dd').innerText(), "—", "paused: the GPS is off, no accuracy");
    assert.ok((await page.locator('.gps-foot [data-act="resume"]').boundingBox()).height >= 72, "resume is 72 px high");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll at 360 px");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  // A bike shows speed and distance in big; its four figures already hold the time in movement and the total time (E4.1, REPO-B2-10):
  // the strip below only adds what is not shown above.
  const bike = await open("/sortie?sport=cycling", { width: 1440, height: 900, flags: { "screens.gps": true } });
  try {
    await bike.page.locator('[data-gps-state="prepare"]').waitFor();
    await bike.page.locator('[data-act="start"]').click();
    await bike.page.locator('[data-gps-state="live"]').waitFor();
    assert.deepEqual(await bike.page.locator("[data-times] dt").allInnerTexts(), ["À l’arrêt", "Précision GPS"]);
    assert.deepEqual(await bike.page.locator('.gps-dash [data-key="moving"], .gps-dash [data-key="elapsed"]').count(), 2);
    assert.deepEqual(bike.errors, []);
  } finally { await bike.context.close(); }
});

test("séance (E4.1, B3-28): on a first visit at 1440 px, no sport is listed twice; « Les plus pratiqués » says by whom", async () => {
  const { page, context, errors } = await open("/training", { width: 1440, height: 900 });
  try {
    await page.locator(".seance-families").waitFor();
    assert.ok(await page.getByRole("heading", { name: "Les plus pratiqués sur TITAN" }).isVisible());
    const ids = await page.evaluate(() => [...document.querySelectorAll(".sp-mine [data-sport], .seance-families [data-sport]")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.dataset.sport));
    assert.ok(ids.length > 12);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], "a sport appears once");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("E4.1 (REPO-B2-09): « En direct » finds a LIVE session already open on this device and offers to resume it, never a second one", async () => {
  const { page, context, errors } = await open("/training", { flags: { "screens.live": true } });
  try {
    await page.locator("[data-pick-title]").waitFor();
    await page.locator('[data-tous]').click();
    await page.locator("#sport-q").fill("course");
    await page.locator('[data-resultats] [data-sport="running"]').click();
    await page.locator("[data-form-title]").waitFor();
    assert.equal(await page.locator('[data-intent="direct"]').getAttribute("data-state"), null, "no LIVE open: the live way is offered");
    // Another tab opened a LIVE cycling session (the live page's own store), then this page is opened again.
    await page.evaluate(() => {
      const owner = window.state?.user?.id || "unassigned";
      localStorage.setItem(`titan_live_v1:${owner}`, JSON.stringify({ state: { v: 1, sport: "cycling", status: "running" }, savedAt: Date.now() }));
    });
    await page.reload({ waitUntil: "load" });
    await page.locator("[data-form-title], [data-pick-title]").first().waitFor();
    if (await page.locator("[data-pick-title]").count()) {
      await page.locator('[data-tous]').click();
      await page.locator("#sport-q").fill("course");
      await page.locator('[data-resultats] [data-sport="running"]').click();
    }
    await page.locator("[data-form-title]").waitFor();
    const direct = page.locator('[data-intent="direct"]');
    assert.equal(await direct.getAttribute("data-state"), "blocked");
    assert.match(await page.locator("#seance-direct-why").innerText(), /Une séance LIVE de vélo est déjà ouverte sur cet appareil : une seule à la fois\. Reprendre la séance LIVE/);
    assert.equal(await page.locator("[data-live-resume]").getAttribute("href"), "/seance-live");
    assert.equal(await page.locator('[data-intent-way="live"]').count(), 0, "no second LIVE can be started from here");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("E4.1 (REPO-B2-10): the outing view never shows the same time twice, even when a chosen figure is a time", async () => {
  const { page, context, errors } = await open("/sortie?sport=running", { width: 390, height: 844, flags: { "screens.gps": true } });
  try {
    await page.locator('[data-gps-state="prepare"]').waitFor();
    await page.locator('[data-open="settings"]').click();
    const sheet = page.locator("dialog[open]");
    await sheet.locator('[data-set-field="3"]').selectOption("elapsed");
    await sheet.locator('[data-set="ok"]').click();
    await sheet.waitFor({ state: "detached" });
    await page.locator('[data-act="start"]').click();
    await page.locator('[data-gps-state="live"]').waitFor();
    const shown = await page.evaluate(() => [...document.querySelectorAll(".gps-dash [data-key], [data-times] [data-time]")].map((e) => e.dataset.key || e.dataset.time));
    assert.equal(new Set(shown).size, shown.length, `no time twice: ${shown.join(",")}`);
    const labels = await page.locator(".gps-dash dt, [data-times] dt").allInnerTexts();
    assert.equal(new Set(labels).size, labels.length, `no label twice: ${labels.join(" | ")}`);
    assert.ok(!(await page.locator("[data-times] dt").allInnerTexts()).includes("Temps total"), `the total time is a chosen figure, not repeated below: ${shown.join(",")}`);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
