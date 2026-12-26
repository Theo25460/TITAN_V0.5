// Analyse par discipline sur le Web (/stats?mesure=discipline, HUMAN DESIGN III, lot L3) : le jeu d'essai commun au site et à Android
// (tests/fixtures/discipline-analysis-v175.json) donne les valeurs attendues ; l'écran les montre comme l'application : la mesure, sa
// valeur, celle d'avant, puis les séances dont elle vient. Compte découverte, aucun appel au vrai serveur.
import assert from "node:assert/strict";
import { plat } from "./_seance.mjs";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
const FIXTURE = JSON.parse(readFileSync(new URL("../fixtures/discipline-analysis-v175.json", import.meta.url), "utf8"));
const EXPECTED = JSON.parse(readFileSync(new URL("../fixtures/discipline-analysis-v175.expected.json", import.meta.url), "utf8"));
const SHOTS = process.env.DISCIPLINE_ANALYSIS_SHOTS || "";
const expected = (i) => EXPECTED.cases[i];
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
});
after(async () => { await browser?.close(); server?.kill(); });

async function open(adresse = "/stats?mesure=discipline") {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "UTC", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.clock.setFixedTime(new Date(FIXTURE.now));
  await page.goto(BASE + adresse);
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id && window.TitanDiscipline && window.TitanData?.blocks);
  await page.evaluate(({ h, s }) => { window.state.history = h; window.state.user.schedule = s; window.dispatchEvent(new Event("titan:history-updated")); }, { h: FIXTURE.history, s: FIXTURE.schedule });
  await page.locator("[data-analyse] [data-mesure]").first().waitFor();
  return { context, page, errors };
}
/** Le réglage s'ouvre par son étiquette ; la feuille se ferme sur le choix et le focus revient à l'étiquette. */
async function choisir(page, quoi, id) {
  await page.locator(`[data-reglage="${quoi}"]`).click();
  const option = page.locator(`dialog[open] [data-choix="${id}"]`), nom = await option.locator(".t-ligne").innerText();
  await option.click();
  await page.waitForFunction(({ q, n }) => !document.querySelector("dialog[open], dialog.feuille") && document.activeElement?.dataset.reglage === q && document.activeElement.innerText.trim() === n, { q: quoi, n: nom });
}
const ligne = async (page, id) => plat(await page.locator(`[data-mesure="${id}"]`).innerText()).replace(/\s+/g, " ").trim();
const vue = (i) => EXPECTED.cases[i].view;
const attendu = (i, id, cote) => plat(vue(i).rows.find((r) => r.id === id)[cote].display);
/** Aucune règle, aucune source, aucun verdict : des nombres et des séances. */
const SANS_METHODE = /Règle|Source|médiane|verdict|retrait|insuffisant|limites|référence/;

test("endurance : la période d'avant, un bloc, une sortie ; un trou reste « non mesurée » ; une séance s'ouvre", async () => {
  const { context, page, errors } = await open();
  try {
    const s = page.locator("[data-analyse]");
    assert.equal(await s.getAttribute("data-discipline"), "endurance");
    await choisir(page, "semaines", "6");
    assert.equal(await s.getAttribute("data-signature"), vue(0).signature);
    assert.match(plat(await page.locator('[data-reglage="groupe"]').innerText()), /≈ 78 km, Chemin roulant/);
    assert.equal(await ligne(page, "speed"), "Vitesse moyenne avant 19,6 km/h, en progrès, mesuré 3 fois sur 4 20,9 km/h");
    assert.match(plat(await page.locator('[data-seance="g-c4"]').innerText()), /7 novembre\s+non mesurée/);
    assert.equal(await page.locator('[data-seance="g-c1"]').getAttribute("href"), "/journal?session=g-c1");
    // La plus récente d'abord, comme dans toutes les listes de séances.
    const cote = (c) => vue(0).series.filter((p) => (p.side === "reference") === c).map((p) => p.id).reverse();
    assert.deepEqual(await page.locator("[data-seance]").evaluateAll((l) => l.map((x) => x.dataset.seance)), [...cote(false), ...cote(true)]);
    assert.doesNotMatch(plat(await s.innerText()), SANS_METHODE);
    assert.equal(await s.locator("select, details").count(), 0);
    // La feuille montre la valeur de chaque séance à choisir.
    await page.locator('[data-reglage="reference"]').click();
    assert.match(plat(await page.locator('dialog[open] [data-choix="session:g-r2"]').innerText()), /\d+,\d km\/h/);
    await page.locator("dialog[open] [data-fermer]").click();
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
    await choisir(page, "reference", "block:blk-base");
    assert.ok((await ligne(page, "speed")).includes(`avant ${attendu(1, "speed", "reference")}`));
    await choisir(page, "reference", "period");
    await choisir(page, "reference", "session:g-r2");
    assert.ok((await ligne(page, "speed")).includes(`avant ${attendu(2, "speed", "reference")}`));
    // Rien de mesuré avant : on ne dit pas « avant — ».
    await choisir(page, "reference", "period");
    await page.evaluate(() => { for (const l of window.state.history) { delete l.details?.elevation; delete l.details?.gpxStats; } window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForFunction(() => /mesuré 0 fois/.test(document.querySelector('[data-mesure="elevation"]').textContent.replace(/\s+/g, " ")));
    assert.equal(await ligne(page, "elevation"), "Dénivelé positif par km mesuré 0 fois sur 5 —");
    await choisir(page, "reference", "none");
    assert.doesNotMatch(await ligne(page, "speed"), /avant/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("endurance : un historique trop court donne sa seule course, sans comparer ; ce qui n'est pas mesuré le dit", async () => {
  const { context, page, errors } = await open();
  try {
    await choisir(page, "semaines", "6");
    await choisir(page, "sport", "running");
    assert.equal(await ligne(page, "hold"), "Tenue de l’effort mesuré 0 fois sur 1 —");
    const dit = plat(await page.locator("[data-analyse]").innerText());
    assert.doesNotMatch(dit, /en progrès|stable/);
    assert.doesNotMatch(dit, SANS_METHODE);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("force et escalade : variantes et échelles restent à part, niveaux en Fontainebleau, aucun en YDS", async () => {
  const { context, page, errors } = await open();
  try {
    await choisir(page, "discipline", "strength");
    await choisir(page, "semaines", "6");
    assert.ok((await ligne(page, "reference_set")).startsWith("Série de référence"));
    assert.ok((await ligne(page, "reference_set")).endsWith(attendu(6, "reference_set", "current")));
    await page.locator('[data-reglage="groupe"]').click();
    assert.equal(await page.locator('dialog[open] [data-choix="strength:muscu_gym|squat|front|"]').count(), 1, "le squat avant est une autre variante");
    await page.locator("dialog[open] [data-fermer]").click();
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
    await choisir(page, "discipline", "climbing");
    assert.deepEqual(await page.locator("[data-niveau]").evaluateAll((els) => els.map((e) => e.dataset.niveau)), vue(10).levels.current.map((l) => l.grade));
    assert.match(plat(await page.locator('[data-niveau="7A"]').innerText()), /0 réussie, 1 tentée/);
    await choisir(page, "groupe", "climbing:bouldering|YDS|bloc");
    assert.equal(await page.locator("[data-niveau]").count(), 0);
    assert.equal(await page.locator('[data-mesure="best_done"]').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("les anciennes adresses ouvrent la page ; une mise à jour garde les réglages et le focus ; aucun défaut d'accessibilité", async () => {
  const { context, page, errors } = await open("/stats#analyse-discipline");
  try {
    assert.equal(new URL(page.url()).search, "?mesure=discipline");
    await choisir(page, "semaines", "26");
    await page.evaluate(() => { window.dispatchEvent(new Event("titan:history-updated")); return new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(() => fin()))); });
    assert.match(await page.locator('[data-reglage="semaines"]').innerText(), /26\s+semaines/);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.reglage), "semaines");
    await page.evaluate(AXE);
    for (const d of ["endurance", "strength", "climbing"]) {
      if (d !== "endurance") await choisir(page, "discipline", d);
      const defauts = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations.map((v) => `${v.id} : ${v.nodes[0].target}`));
      assert.deepEqual(defauts, [], d);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("sans séance mesurée, une phrase et rien d'inventé", async () => {
  const { context, page, errors } = await open();
  try {
    await page.evaluate(() => { window.state.history = window.state.history.filter((l) => l.sport === "yoga").concat({ id: "y", sport: "yoga", date: "2026-11-18T12:00:00Z", val: 40, unit: "min", details: { duration: 40 } }); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator("[data-analyse-vide]").waitFor();
    assert.equal(await page.locator("[data-mesure]").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
