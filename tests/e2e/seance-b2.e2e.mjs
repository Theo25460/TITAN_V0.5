// B2 — Séance on the website (SIM-05 to SIM-09, B1 § 6.1, § 10.5, § 10.6), in a discovery account on this device: the outing kept
// by /sortie said at the head of Séance with the one way back, the three ways of a sport (typed, live, GPX import), decimals typed
// with a comma, a faulty field inside a folded section, « Refaire » dated now with its reference apart, the GPX preview before saving,
// and the GPS outing's folded privacy, 64 px start, time breakdown and 72 px actions. No production account; nothing leaves 127.0.0.1.
import { RESULTAT, ajouter, chercherSport, plat } from "./_seance.mjs";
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
const exercice = async (page, nom) => {
  await page.locator('[data-act="add-ex"]').click();
  await page.locator("dialog [data-recherche]").fill(nom);
  await page.locator(`dialog [data-exercice="${nom}"]`).click();
};
const lastLog = (page) => page.evaluate(() => { const h = window.state?.history || []; return h[h.length - 1] || null; });
const mark = (page, status, sport = "running") => page.evaluate(({ status, sport }) => {
  const id = window.TitanData.owner();
  localStorage.setItem(window.TitanData.outingKey(), JSON.stringify({ owner: id, sport, status, startedAt: new Date("2026-11-30T07:12:00+01:00").getTime(), at: Date.now() }));
  window.dispatchEvent(new StorageEvent("storage", { key: window.TitanData.outingKey() }));
}, { status, sport });
const unmark = (page) => page.evaluate(() => { localStorage.removeItem(window.TitanData.outingKey()); window.dispatchEvent(new StorageEvent("storage", { key: window.TitanData.outingKey() })); });
const gpx = (timed) => `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Boucle</name><trkseg>${Array.from({ length: 40 }, (_, i) => `<trkpt lat="${(48.58 + i * 0.0009).toFixed(6)}" lon="7.750000"><ele>${140 + i}</ele>${timed ? `<time>${new Date(Date.UTC(2026, 10, 21, 8, 0, i * 30)).toISOString()}</time>` : ""}</trkpt>`).join("")}</trkseg></trk></gpx>`;

test("B1 § 10.6 : une sortie gardée sur cet appareil se dit en tête de « Nouvelle séance », dans son état exact, à un toucher", async () => {
  const { page, context, errors } = await open("/training", { flags: { "screens.live": true } });
  try {
    await page.locator("[data-pick-title]").waitFor();
    assert.equal(await page.locator("[data-attend]").count(), 0, "rien n'est dit quand rien n'attend");
    for (const [status, titre] of [["paused", "Séance en pause"], ["ended", "Séance à enregistrer"], ["recording", "Séance à reprendre"]]) {
      await mark(page, status);
      const rang = page.locator('[data-attend="sortie"]').filter({ hasText: new RegExp(titre.replace(/ /g, "\\s")) });
      await rang.waitFor();
      assert.equal(plat(await rang.innerText()), `${titre} Course à pied`);
      assert.doesNotMatch(plat(await rang.innerText()), /en cours/i, "loin de sa page, une sortie n'enregistre plus : jamais « en cours »");
      assert.equal(await rang.getAttribute("href"), "/sortie?sport=running");
      const place = await rang.boundingBox();
      assert.ok(place.y + place.height <= 844, "visible sans défiler");
    }
    // Dans la saisie d'un sport, une séance terminée se note toujours ; le direct dit qu'une autre séance attend.
    await chercherSport(page, "course", "running");
    await page.locator('[data-k="distance"]').fill("7,5");
    await page.getByRole("tab", { name: /En\sdirect/ }).click();
    await page.getByText(/Une autre séance n’est\s+pas terminée\./).waitFor();
    assert.equal(await page.locator('[data-direct="demarrer"]').count(), 0, "pas de seconde séance en direct");
    await page.locator('[data-direct="ouvrir"]').waitFor();
    await page.getByRole("tab", { name: /Déjà\sfaite/ }).click();
    assert.equal(await page.inputValue('[data-k="distance"]'), "7,5", "la saisie commencée est intacte");
    await unmark(page);
    assert.equal(await page.inputValue('[data-k="distance"]'), "7,5");
    await page.getByRole("tab", { name: /En\sdirect/ }).click();
    await page.locator('[data-direct="demarrer"]').waitFor();
    // Lue aussi au démarrage.
    await mark(page, "paused", "cycling");
    await page.goto(BASE + "/training", { waitUntil: "load" });
    await page.locator('[data-attend="sortie"]').waitFor();
    assert.equal(await page.locator('[data-attend="sortie"]').getAttribute("href"), "/sortie?sport=cycling");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("B1 § 6.1 : deux façons de noter ; le GPS et le fichier seulement pour un sport qui les accepte, jamais imposés", async () => {
  const { page, context, errors } = await open("/training?sport=running", { flags: { "screens.gps": true, "screens.live": true } });
  try {
    await page.locator("[data-form-title]").waitFor();
    assert.deepEqual((await page.getByRole("tab").allInnerTexts()).map(plat), ["Déjà faite", "En direct"]);
    // Le fichier s'ouvre au premier toucher ; un seul champ pour lui.
    assert.equal(await page.locator("[data-gpx]").count(), 1);
    const [choix] = await Promise.all([page.waitForEvent("filechooser"), page.locator("label:has([data-gpx])").click()]);
    assert.equal(choix.isMultiple(), false);
    await page.locator('[data-k="distance"]').fill("3.2");
    await page.getByRole("tab", { name: /En\sdirect/ }).click();
    const gps = page.locator("[data-gps]");
    await gps.waitFor();
    if (!(await gps.isChecked())) await gps.click();
    await gps.click();
    assert.equal(await gps.isChecked(), false, "le GPS se refuse d'un toucher");
    await page.getByRole("tab", { name: /Déjà\sfaite/ }).click();
    assert.equal(await page.inputValue('[data-k="distance"]'), "3,2");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  const yoga = await open("/training?sport=yoga", { flags: { "screens.gps": true, "screens.live": true } });
  try {
    await yoga.page.locator("[data-form-title]").waitFor();
    assert.equal(await yoga.page.locator("[data-gpx]").count(), 0, "un GPX va avec un sport de distance");
    await yoga.page.getByRole("tab", { name: /En\sdirect/ }).click();
    await yoga.page.locator('[data-direct="demarrer"]').waitFor();
    assert.equal(await yoga.page.locator("[data-gps]").count(), 0, "en salle, pas de GPS");
    assert.deepEqual(yoga.errors, []);
  } finally { await yoga.context.close(); }
  // Drapeaux fermés : la saisie et le fichier restent, sans place vide.
  const ferme = await open("/training?sport=running", { flags: { "screens.gps": false, "screens.live": false } });
  try {
    await ferme.page.locator("[data-form-title]").waitFor();
    assert.equal(await ferme.page.getByRole("tab").count(), 0);
    assert.equal(await ferme.page.locator("[data-gpx]").count(), 1);
    assert.deepEqual(ferme.errors, []);
  } finally { await ferme.context.close(); }
});

test("C2-07 : revenir sur l'onglet du navigateur ne redessine pas une saisie commencée ; le clavier garde sa place", async () => {
  const { page, context, errors } = await open("/training?sport=running", { flags: { "screens.gps": true, "screens.live": true } });
  const retour = () => page.evaluate(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    window.dispatchEvent(new Event("titan:flags-updated"));
    await new Promise((r) => setTimeout(r, 100));
  });
  try {
    await page.locator('[data-k="durM"]').fill("41");
    await page.evaluate(() => { window.b2 = document.querySelector("[data-saisie]"); document.querySelector('[data-k="distance"]').focus(); });
    await retour();
    assert.equal(await page.evaluate(() => document.querySelector("[data-saisie]") === window.b2), true, "le même formulaire, pas une copie");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.k), "distance");
    assert.equal(await page.inputValue('[data-k="durM"]'), "41");
    // Une saisie encore vide peut se redessiner : le clavier revient au même bouton.
    await page.goto(BASE + "/training?sport=yoga", { waitUntil: "load" });
    await page.locator('[data-reponse="non"]').click();
    await page.locator('[data-act="quand"]').focus();
    await retour();
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.act), "quand");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("SEA-06, C2-17 : aucune limite au repos ; une mesure hors limite ou illisible le dit sous son champ, sans jamais être changée en silence", async () => {
  const decrit = (page, k) => page.evaluate((k) => (document.querySelector(`[data-k="${k}"]`)?.getAttribute("aria-describedby") || "").split(" ").filter(Boolean).map((id) => document.getElementById(id)?.textContent || "").join(" | ").replace(/\s+/gu, " "), k);
  const refus = async (page, k, message) => {
    await page.locator('[data-act="save"]').click();
    await page.waitForFunction((k) => document.querySelector(`[data-k="${k}"]`)?.getAttribute("aria-invalid") === "true", k);
    assert.equal(plat(await page.getByRole("alert").innerText()), message);
    assert.ok((await decrit(page, k)).endsWith(message), "lue avec le champ");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.k), k, "le clavier est dans le champ fautif");
    assert.equal(await page.evaluate(() => (window.state.history || []).length), 0, "rien n'est enregistré");
  };
  const { page, context, errors } = await open("/training");
  try {
    await page.evaluate(() => {
      window.SPORTS_CONFIG.golf.extraFields = [
        { id: "cadence", type: "number", label: "Cadence", min: 30, max: 170, step: 1, unit: "rpm", priority: 1 },
        { id: "walk_km", type: "number", label: "Marche", min: 0.5, unit: "km", priority: 2 },
        { id: "strokes", type: "number", label: "Coups", priority: 3 },
      ];
    });
    await chercherSport(page, "golf", "golf");
    for (const id of ["cadence", "walk_km", "strokes"]) await ajouter(page, id);
    assert.doesNotMatch(plat(await page.locator("main").innerText()), /Entre \d|au moins|au plus/, "aucune limite au repos");
    assert.equal(await decrit(page, "extras.cadence"), "rpm", "l'unité seule");
    await page.locator('[data-k="durM"]').fill("90");
    await page.locator('[data-k="extras.cadence"]').fill("9O");
    await refus(page, "extras.cadence", "Écris un nombre, par exemple 5,2.");
    await page.locator('[data-k="extras.cadence"]').fill("200");
    assert.equal(await page.getAttribute('[data-k="extras.cadence"]', "aria-invalid"), null, "taper efface l'erreur");
    await refus(page, "extras.cadence", "Entre 30 et 170 rpm.");
    await page.locator('[data-k="extras.cadence"]').fill("90");
    await page.locator('[data-k="extras.walk_km"]').fill("0,2");
    await refus(page, "extras.walk_km", "0,5 km au moins.");
    await page.locator('[data-k="extras.walk_km"]').fill("6");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    assert.equal(Number((await lastLog(page)).details.extras.cadence), 90);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  const trail = await open("/training?sport=trail");
  try {
    await trail.page.locator('[data-k="durM"]').fill("90");
    await ajouter(trail.page, "elevation");
    await trail.page.locator('[data-k="elevation"]').fill("13000");
    await refus(trail.page, "elevation", "Entre 0 et 12 000 m.");
    assert.deepEqual(trail.errors, []);
  } finally { await trail.context.close(); }
  const gym = await open("/training?sport=muscu_gym");
  try {
    await exercice(gym.page, "Squat");
    await gym.page.locator('[data-k="exercises.0.sets.0.weight"]').fill("1200");
    await gym.page.locator('[data-k="exercises.0.sets.0.reps"]').fill("5");
    await refus(gym.page, "exercises.0.sets.0.weight", "Entre 0 et 1 000 kg.");
    assert.deepEqual(gym.errors, []);
  } finally { await gym.context.close(); }
});

test("SIM-06 : une virgule se lit comme elle est tapée ; une valeur illisible est refusée et sa mesure s'ouvre avec le clavier dedans", async () => {
  const { page, context, errors } = await open("/training?sport=running");
  try {
    await page.locator('[data-k="distance"]').click();
    await page.keyboard.type("5,2");
    assert.equal(await page.inputValue('[data-k="distance"]'), "5,2", "la virgule reste (un champ de nombres lisait 52)");
    assert.match(await page.locator('.champ:has([data-k="distance"])').innerText(), /km/, "l'unité est contre le champ");
    await page.locator('[data-k="durM"]').fill("26");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    const log = await lastLog(page);
    assert.equal(Number(log.val), 5.2);
    assert.equal(log.unit, "km");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  const golf = await open("/training");
  try {
    await golf.page.evaluate(() => {
      window.SPORTS_CONFIG.golf.extraFields = [
        { id: "holes", type: "number", label: "Trous joués", priority: 1 }, { id: "strokes", type: "number", label: "Coups", priority: 2 },
        { id: "putts", type: "number", label: "Putts", priority: 3 }, { id: "walk_km", type: "number", label: "Marche", unit: "km", priority: 4 },
      ];
    });
    await chercherSport(golf.page, "golf", "golf");
    await ajouter(golf.page, "walk_km"); // derrière « Autre »
    await golf.page.locator('[data-k="extras.walk_km"]').fill("6,5,1");
    assert.match(await golf.page.locator('.champ:has([data-k="extras.walk_km"])').innerText(), /km/, "l'unité d'une mesure est contre elle");
    await golf.page.locator('[data-k="durM"]').fill("90");
    await golf.page.locator('[data-act="save"]').click();
    await golf.page.getByRole("alert").waitFor();
    assert.equal(await golf.page.evaluate(() => document.activeElement.dataset.k), "extras.walk_km", "le clavier est dans le champ fautif");
    assert.equal(await golf.page.getAttribute('[data-k="extras.walk_km"]', "aria-invalid"), "true");
    assert.equal(plat(await golf.page.getByRole("alert").innerText()), "Écris un nombre, par exemple 5,2.");
    assert.equal(await golf.page.locator(RESULTAT).count(), 0, "rien n'est enregistré");
    await golf.page.locator('[data-k="extras.walk_km"]').fill("6,5");
    await golf.page.locator('[data-act="save"]').click();
    await golf.page.locator(RESULTAT).waitFor();
    assert.equal(Number((await lastLog(golf.page)).details.extras.walk_km), 6.5);
    assert.deepEqual(golf.errors, []);
  } finally { await golf.context.close(); }
  const gym = await open("/training?sport=muscu_gym");
  try {
    await exercice(gym.page, "Squat");
    await gym.page.locator('[data-k="exercises.0.sets.0.weight"]').fill("62,5");
    await gym.page.locator('[data-k="exercises.0.sets.0.reps"]').fill("5");
    await gym.page.locator('[data-act="save"]').click();
    await gym.page.locator(RESULTAT).waitFor();
    assert.equal((await lastLog(gym.page)).details.exercises[0].setRows[0].weight, 62.5, "une charge à virgule n'est jamais lue 0");
    assert.deepEqual(gym.errors, []);
  } finally { await gym.context.close(); }
});

test("SIM-07 : « Refaire » ne renvoie aucune auto-évaluation d'un autre jour", async () => {
  const { page, context, errors } = await open("/training");
  const JUGEES = { sparring_intensity: 8, pain_before: 2, pain_after: 5, technical_difficulty: 7 };
  try {
    await page.evaluate((extras) => {
      const log = { id: "fixture-boxe", client_event_id: "fixture-boxe", user_id: window.state.user.id, sport: "boxing", val: 60, unit: "min", xp: 200, date: new Date(Date.now() - 2 * 86400000).toISOString(),
        details: { client_event_id: "fixture-boxe", duration: 60, bio: { rpe: 7 }, extras: { rounds: 6, ...extras } } };
      window.state.history = [...(window.state.history || []), log];
      window.dispatchEvent(new Event("titan:history-updated"));
    }, JUGEES);
    await page.locator('[data-refaire="fixture-boxe"]').click();
    await page.locator("[data-form-title]").waitFor();
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    const { extras } = (await lastLog(page)).details;
    assert.equal(Number(extras.rounds), 6, "une mesure se reprend");
    assert.deepEqual(Object.keys(extras).filter((k) => k in JUGEES), [], "ce qui se juge ne se redit pas tout seul");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("SIM-07 : « Refaire » reprend les mesures à la date d'aujourd'hui, sans identifiant, tracé, effort, note ni heure de la séance passée", async () => {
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
    const tuile = page.locator('[data-refaire="fixture-refaire"]');
    assert.match(plat(await tuile.innerText()), /Course 8,4 km/, "la tuile dit ce qu'on refait");
    await tuile.click();
    await page.locator("[data-form-title]").waitFor();
    assert.match(await page.inputValue('[data-k="distance"]'), /^8[.,]4$/, "les mesures sont dans les champs");
    assert.match(plat(await page.locator('[data-act="quand"]').innerText()), /^Maintenant/, "maintenant, pas 06:40 il y a trois jours");
    assert.equal(await page.locator('[data-k="note"]').count(), 0);
    assert.ok(!(await page.locator("main").innerText()).includes("Note privée"));
    assert.equal(await page.locator("[data-rpe]").getAttribute("data-vide"), "", "l'effort de ce jour-là n'est pas celui d'aujourd'hui");
    assert.equal(await page.locator("[data-gpx-summary]").count(), 0, "aucun tracé repris");
    await page.locator('[data-k="distance"]').fill("9");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    const log = await lastLog(page);
    assert.notEqual(log.client_event_id, past.client_event_id);
    assert.equal(Number(log.val), 9);
    assert.ok(Math.abs(new Date(log.date).getTime() - (Date.now() - 45 * 60000)) < 10 * 60000, "faite aujourd'hui, terminée maintenant");
    assert.ok(!log.details.hasGpx && !log.details.gpxStats && !log.details.gps && !log.details.gpxFingerprint, "ni tracé GPS, ni empreinte");
    assert.ok(!log.details.note, "la note n'est pas copiée");
    assert.ok(!log.details.bio?.rpe, "l'effort non plus");
    assert.ok(!("repeatOf" in log.details), "la référence n'est pas envoyée");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("SIM-09 : un GPX se montre avant d'être enregistré ; sans heure, aucune durée n'est inventée ; un mauvais format dit lequel choisir", async () => {
  const choisir = (page, name, buffer, mimeType = "application/gpx+xml") => page.locator("[data-gpx]").setInputFiles({ name, mimeType, buffer: Buffer.from(buffer) });
  const { page, context, errors } = await open("/training?sport=running");
  try {
    await page.locator("[data-form-title]").waitFor();
    await choisir(page, "boucle.gpx", gpx(true));
    const sum = page.locator("[data-gpx-summary]");
    await sum.waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.matches("[data-gpx-summary]")), true, "le clavier va à l'aperçu");
    assert.match(plat(await sum.innerText()), /^Fichier GPX 3,9 km, \d+ min$/);
    assert.match(plat(await page.locator('[data-act="quand"]').innerText()), /samedi 21 novembre/, "la date du fichier");
    assert.notEqual(await page.inputValue('[data-k="durM"]'), "");
    assert.equal(await page.locator(RESULTAT).count(), 0, "importer n'enregistre rien");
    assert.equal(await page.evaluate(() => (window.state.history || []).length), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  const untimed = await open("/training?sport=running");
  try {
    await untimed.page.locator("[data-form-title]").waitFor();
    await choisir(untimed.page, "itineraire.gpx", gpx(false));
    const sum = untimed.page.locator("[data-gpx-summary]");
    await sum.waitFor();
    for (const k of ["durH", "durM", "durS"]) assert.equal(await untimed.page.inputValue(`[data-k="${k}"]`), "", `${k} reste vide`);
    assert.match(plat(await sum.innerText()), /Ce fichier n’a pas de durée\./);
    assert.match(plat(await untimed.page.locator('[data-act="quand"]').innerText()), /^Maintenant/, "aucune date inventée");
    assert.deepEqual(untimed.errors, []);
  } finally { await untimed.context.close(); }
  const wrong = await open("/training?sport=running");
  try {
    await wrong.page.locator("[data-form-title]").waitFor();
    await choisir(wrong.page, "montre.fit", "not a gpx", "application/octet-stream");
    await wrong.page.getByText(/Choisis un fichier GPX\. Les fichiers FIT et TCX ne\s+marchent pas\./).waitFor();
    await choisir(wrong.page, "faux.gpx", "<html>pas un gpx</html>");
    await wrong.page.locator("main [role=status], main [role=alert]").filter({ hasText: /GPX|fichier/ }).filter({ hasNotText: /FIT/ }).first().waitFor();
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

test("séance (E4.1, B3-28) : première visite à 1440 px, huit sports, aucun deux fois, et tous les autres à un toucher", async () => {
  const { page, context, errors } = await open("/training", { width: 1440, height: 900 });
  try {
    await page.locator("[data-tous]").waitFor();
    const ids = await page.locator("main a[data-sport]").evaluateAll((l) => l.filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.dataset.sport));
    assert.equal(ids.length, 8);
    assert.equal(new Set(ids).size, 8, "un sport n'apparaît qu'une fois");
    await page.locator("[data-tous]").click();
    const tous = await page.locator("[data-resultats] a[data-sport]").evaluateAll((l) => l.map((e) => e.dataset.sport));
    assert.ok(tous.length >= 260, `${tous.length} sports`);
    assert.equal(new Set(tous).size, tous.length);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("E4.1 (REPO-B2-09) : une séance en direct déjà ouverte sur cet appareil se reprend ; jamais une seconde", async () => {
  const { page, context, errors } = await open("/training?sport=running", { flags: { "screens.live": true } });
  try {
    await page.getByRole("tab", { name: /En\sdirect/ }).click();
    await page.locator('[data-direct="demarrer"]').waitFor();
    // Une autre page a ouvert une séance de vélo (le même rangement que le direct), puis celle-ci se rouvre.
    await page.evaluate(() => {
      const owner = window.state?.user?.id || "unassigned";
      localStorage.setItem(`titan_live_v1:${owner}`, JSON.stringify({ state: { v: 1, sport: "cycling", status: "running" }, savedAt: Date.now() }));
    });
    await page.goto(BASE + "/training?sport=running", { waitUntil: "load" });
    await page.getByRole("tab", { name: /En\sdirect/ }).click();
    await page.getByText(/Une autre séance est en\s+cours\./).waitFor();
    assert.equal(await page.locator('[data-direct="demarrer"]').count(), 0, "aucune seconde séance en direct");
    await page.locator('[data-direct="ouvrir"]').waitFor();
    await page.goto(BASE + "/training", { waitUntil: "load" });
    const rang = page.locator('[data-attend="direct"]');
    assert.equal(await rang.getAttribute("href"), "/seance-live");
    assert.match(plat(await rang.innerText()), /^Séance en cours Vélo/);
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
