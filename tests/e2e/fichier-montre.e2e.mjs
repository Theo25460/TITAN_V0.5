// Mission R9 : un fichier de montre (FIT, TCX, GPX) devient une séance sur l'appareil. Le sport se lit dans le fichier, les champs se
// remplissent, et rien de ce que la personne a écrit n'est remplacé. Compte découverte ; rien ne sort de 127.0.0.1.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { gunzipSync } from "node:zlib";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { FEUILLE, RESULTAT, plat } from "./_seance.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const M = createRequire(import.meta.url)("../fixtures/fichiers-montre.cjs");
let server, browser, BASE;
before(async () => {
  const port = await new Promise((resolve) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => resolve(n)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE + "/")).ok; } catch {} if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret, "serveur local démarré");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function ouvrir(chemin, importer = true) {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  // L'import est derrière un drapeau, fermé par défaut : l'essai l'ouvre pour lui seul.
  await context.addInitScript((ouvert) => {
    let vrai;
    Object.defineProperty(window, "titanFlags", { configurable: true, get: () => vrai, set(v) { const avant = v.enabled; v.enabled = (k, f) => (k === "screens.activityhub" ? ouvert : avant(k, f)); vrai = v; } });
  }, importer);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const erreurs = [], demandes = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  context.on("request", (r) => demandes.push(new URL(r.url()).pathname));
  await page.goto(BASE + chemin, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.TitanData?.owner?.());
  return { page, context, erreurs, demandes };
}
const donner = (page, nom, contenu) => page.locator('input[type="file"]').first().setInputFiles({ name: nom, mimeType: "application/octet-stream", buffer: Buffer.from(contenu) });
const resume = (page) => page.locator("[data-gpx-summary]");
const enregistrer = async (page) => {
  await page.locator('[data-act="save"]').click();
  await page.locator(RESULTAT).waitFor();
  return page.evaluate(() => window.state.history.at(-1));
};
/** Mission R7 : le premier fichier qui porte une fréquence cardiaque pose la question de l'accord santé, au moment d'enregistrer. */
const accord = async (page, oui) => {
  await page.locator('[data-act="save"]').click();
  const q = page.locator("dialog[open]").filter({ hasText: "Noter des données de santé" });
  await q.getByRole("button", { name: oui ? "J’accepte" : "Je refuse" }).click();
  await page.locator(RESULTAT).waitFor();
  return page.evaluate(() => window.state.history.at(-1));
};
const valeur = (page, k) => page.locator(`[data-k="${k}"]`).inputValue();

test("une course FIT : le sport, la distance, la durée et le cardio viennent du fichier ; le lecteur ne se charge qu'à ce moment", async () => {
  const { page, context, erreurs, demandes } = await ouvrir("/training");
  try {
    assert.ok(!demandes.some((d) => /fit\.js|activity-file\.js/.test(d)), "rien n'est chargé tant qu'aucun fichier n'est choisi");
    await donner(page, "sortie.fit", M.course());
    await resume(page).waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Course/);
    assert.match(plat(await resume(page).innerText()), /^Fichier FIT 3,6 km, 20 min$/);
    assert.equal(Number((await valeur(page, "distance")).replace(",", ".")), 3.6);
    assert.ok(demandes.includes("/js/core/fit.js"), "le lecteur FIT arrive avec le premier fichier FIT");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne dépasse à 360 px");
    const log = await accord(page, true);
    assert.equal(log.sport, "running");
    assert.equal(Number(log.details.extras.avg_hr), 151);
    assert.match(log.details.gpxFingerprint, /^fit:/);
    assert.ok(!JSON.stringify(log).includes("previewSegments"), "la position exacte n'est pas gardée");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("R7 : refuser l'accord santé garde la séance du fichier, sans sa fréquence cardiaque nulle part", async () => {
  const { page, context, erreurs } = await ouvrir("/training");
  try {
    await donner(page, "sortie.fit", M.course());
    await resume(page).waitFor();
    const log = await accord(page, false);
    assert.equal(log.sport, "running");
    assert.equal(Number(log.val), 3.6, "la distance du fichier reste");
    assert.doesNotMatch(JSON.stringify(log), /avg_hr|"hr"|hrMax|max_hr|heart/i);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une piscine sans GPS, puis une musculation : chacune dans son formulaire", async () => {
  const nage = await ouvrir("/training");
  try {
    await donner(nage.page, "piscine.fit", M.piscine());
    await resume(nage.page).waitFor();
    const metres = Number(await valeur(nage.page, "meters"));
    assert.ok(metres > 0);
    const log = await accord(nage.page, true);
    assert.equal(log.sport, "swimming");
    assert.equal(log.unit, "m");
    assert.equal(Number(log.val), metres);
    assert.ok(log.details.hasGpx && /^fit:/.test(log.details.gpxFingerprint));
    assert.deepEqual(nage.erreurs, []);
  } finally { await nage.context.close(); }
  const force = await ouvrir("/training");
  try {
    await donner(force.page, "force.fit", M.muscu());
    await resume(force.page).waitFor();
    const log = await enregistrer(force.page);
    assert.ok(log.details.exercises.length > 0, "les séries de la montre sont là");
    assert.ok(log.details.exercises.every((e) => e.setRows.length > 0));
    assert.deepEqual(force.erreurs, []);
  } finally { await force.context.close(); }
});

test("un triathlon : la personne choisit l'épreuve entière ou une partie ; fermer ne crée rien", async () => {
  const { page, context, erreurs } = await ouvrir("/training");
  try {
    await donner(page, "epreuve.fit", M.triathlon());
    const feuille = page.locator(FEUILLE);
    await feuille.waitFor();
    assert.match(plat(await feuille.innerText()), /Plusieurs séances dans ce fichier.*Triathlon.*Nage en eau libre.*Vélo.*Course à pied/s);
    await page.keyboard.press("Escape");
    await feuille.waitFor({ state: "detached" });
    assert.equal(await resume(page).count(), 0);
    await donner(page, "epreuve.fit", M.triathlon());
    await feuille.locator('[data-choix="0"]').click();
    await resume(page).waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Triathlon/);
    assert.equal(await page.evaluate(() => (window.state.history || []).length), 0, "rien n'est enregistré avant le bouton");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ce qui est tapé reste ; ce que le fichier a écrit part avec lui", async () => {
  const { page, context, erreurs } = await ouvrir("/training?sport=running", false);
  try {
    await page.locator('[data-k="distance"]').fill("5,2");
    await donner(page, "sortie.tcx", M.tcx());
    await resume(page).waitFor();
    assert.equal(await valeur(page, "distance"), "5,2", "la distance tapée n'est pas remplacée");
    assert.match(plat(await resume(page).innerText()), /^Fichier TCX/);
    assert.match(plat(await resume(page).innerText()), /Ce que tu avais écrit est gardé\./);
    assert.notEqual(await valeur(page, "durM"), "", "la durée vide se remplit");
    await page.locator('[data-act="details-gpx"]').click();
    await page.locator(`${FEUILLE} [data-act="clear-gpx"]`).click();
    await page.locator(FEUILLE).waitFor({ state: "detached" });
    assert.equal(await valeur(page, "distance"), "5,2");
    assert.equal(await valeur(page, "durM"), "", "la durée du fichier est partie");
    assert.match(plat(await page.locator('[data-act="quand"]').innerText()), /^Maintenant/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("F13 : une vraie sortie vélo en TCX remplit la séance ; la distance tapée passe avant celle de la montre", async () => {
  const fichier = gunzipSync(readFileSync(ROOT + "tests/fixtures/montres/edge1000-pause.tcx.gz"));
  const { page, context, erreurs } = await ouvrir("/training");
  try {
    await donner(page, "activity.tcx", fichier);
    await resume(page).waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Vélo/);
    // La montre a compté 93,7 secondes de sport ; ce TCX en annonce 126, pause comprise.
    assert.match(plat(await resume(page).innerText()), /^Fichier TCX 670 m, 2 min/);
    assert.deepEqual([await valeur(page, "durM"), await valeur(page, "durS")], ["1", "34"]);
    const log = await accord(page, true);
    assert.equal(Number(log.val), 0.67);
    assert.equal(Number(log.details.extras.avg_hr), 150);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const tape = await ouvrir("/training?sport=cycling", false);
  try {
    await tape.page.locator('[data-k="distance"]').fill("0,7");
    await donner(tape.page, "activity.tcx", fichier);
    await resume(tape.page).waitFor();
    const log = await accord(tape.page, true);
    assert.equal(Number(log.val), 0.7, "la distance tapée est enregistrée");
    assert.deepEqual(tape.erreurs, []);
  } finally { await tape.context.close(); }
});

test("un parcours, un fichier compressé et un fichier d'un autre genre se refusent en disant pourquoi", async () => {
  const { page, context, erreurs } = await ouvrir("/training");
  try {
    for (const [nom, contenu, phrase] of [
      ["parcours.fit", M.parcours(), /parcours ou un réglage/],
      ["archive.zip", new Uint8Array([0x50, 0x4b, 3, 4, ...new Array(40).fill(0)]), /compressé/],
      ["photo.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(40).fill(1)]), /Choisis un fichier GPX, FIT ou TCX/],
    ]) {
      await donner(page, nom, contenu);
      await page.locator("main [role=status]").filter({ hasText: phrase }).first().waitFor();
      assert.equal(await resume(page).count(), 0);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* Un fichier partagé avec le site installé : le service worker le garde sur l'appareil, la saisie le lit. */
async function partager(nom, contenu, { importer = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (importer) await context.addInitScript(() => {
    let vrai;
    Object.defineProperty(window, "titanFlags", { configurable: true, get: () => vrai, set(v) { const avant = v.enabled; v.enabled = (k, f) => (k === "screens.activityhub" ? true : avant(k, f)); vrai = v; } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(`${BASE}/training`, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.TitanData?.owner?.());
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js?dev=1");
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true }));
  });
  // Ce que fait le téléphone : un formulaire envoyé à l'adresse du manifeste, avec le champ qu'il nomme.
  const cible = await page.evaluate(async () => (await (await fetch("/manifest.json")).json()).share_target);
  await page.evaluate(({ action, champ }) => {
    document.body.insertAdjacentHTML("beforeend", `<form id="partage" action="${action}" method="post" enctype="multipart/form-data"><input type="file" name="${champ}"></form>`);
  }, { action: cible.action, champ: cible.params.files[0].name });
  await page.locator('#partage input[type="file"]').setInputFiles({ name: nom, mimeType: "application/octet-stream", buffer: Buffer.from(contenu) });
  await Promise.all([page.waitForURL(/\/training(\?|$)/), page.evaluate(() => document.getElementById("partage").submit())]);
  return { page, context };
}

test("un fichier partagé avec TITAN s'ouvre dans la saisie, au sport du fichier, même quand la porte d'import est fermée", async () => {
  const { page, context } = await partager("sortie.fit", M.course());
  try {
    await resume(page).waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Course/);
    assert.match(plat(await resume(page).innerText()), /^Fichier FIT 3,6 km, 20 min$/);
    // Il ne sert qu'une fois : rouvrir la page ne le relit pas.
    const reste = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("titan_import_v1", 1); r.onsuccess = () => { const q = r.result.transaction("fichier").objectStore("fichier").get(1); q.onsuccess = () => { r.result.close(); ok(q.result ?? null); }; }; }));
    assert.equal(reste, null);
  } finally { await context.close(); }
});

test("un fichier partagé que TITAN ne lit pas : la raison est dite, et on peut en choisir un autre", async () => {
  const { page, context } = await partager("parcours.fit", M.parcours(), { importer: true });
  try {
    await page.getByText("Ce fichier est un parcours ou un réglage, pas une séance.").first().waitFor();
    assert.equal(await page.locator('input[type="file"]').count() > 0, true);
  } finally { await context.close(); }
});
