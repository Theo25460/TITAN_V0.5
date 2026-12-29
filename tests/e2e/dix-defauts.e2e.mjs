// F36 : les défauts trouvés en rejouant le produit le 28/12/2026, dans un vrai navigateur. Rien ne sort de 127.0.0.1.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { gunzipSync } from "node:zlib";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { RESULTAT, plat } from "./_seance.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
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

/** Un compte découverte, l'import ouvert. */
async function decouverte(chemin, { largeur = 360 } = {}) {
  const context = await browser.newContext({ viewport: { width: largeur, height: 780 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await context.addInitScript(() => {
    let vrai;
    Object.defineProperty(window, "titanFlags", { configurable: true, get: () => vrai, set(v) { const avant = v.enabled; v.enabled = (k, f) => (k === "screens.activityhub" ? true : avant(k, f)); vrai = v; } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await page.goto(BASE + chemin, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.TitanData?.owner?.());
  return { page, context, erreurs };
}
const vrai = (nom) => gunzipSync(readFileSync(`${ROOT}tests/fixtures/montres/${nom}.gz`));
const donner = (page, nom, buffer) => page.locator('input[type="file"]').first().setInputFiles({ name: nom, mimeType: "application/octet-stream", buffer });
const rienNeDepasse = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne dépasse");

test("2. une recherche sans réponse mène à « Autre sport » : la séance s'enregistre, avec le mot tapé dans la note", async () => {
  const { page, context, erreurs } = await decouverte("/training");
  try {
    await page.locator("[data-tous]").click();
    const champ = page.locator("[data-recherche]");
    await champ.fill("vélo de route");
    assert.equal(await page.locator("[data-resultats] a[data-sport]").first().getAttribute("data-sport"), "cycling_road");
    await champ.fill("trottinette");
    const autre = page.locator("[data-resultats] a[data-autre]");
    await autre.waitFor();
    await champ.press("Enter");
    assert.ok(await champ.isVisible(), "Entrée ne choisit pas « Autre sport » à la place de la personne");
    await rienNeDepasse(page);
    await autre.click();
    await page.locator('[data-k="durM"]').waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Autre sport/);
    assert.equal(await page.locator('[data-k="note"]').inputValue(), "trottinette");
    await page.locator('[data-k="durM"]').fill("40");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    const log = await page.evaluate(() => window.state.history.at(-1));
    assert.deepEqual([log.sport, Number(log.val), log.details.note], ["autre_sport", 40, "trottinette"]);
    await page.goto(BASE + "/journal", { waitUntil: "load" });
    await page.getByText("Autre sport").first().waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("3 et 7. un fichier FIT coupé : la personne le sait et choisit ; sa date porte l'année", async () => {
  const { page, context, erreurs } = await decouverte("/training");
  try {
    const entier = vrai("fenix2-course.fit"), coupe = entier.subarray(0, Math.round(entier.length * 0.6));
    await donner(page, "sortie.fit", coupe);
    const question = page.locator("dialog[open]").filter({ hasText: "Il manque la fin de ce fichier" });
    await question.waitFor();
    assert.match(plat(await question.innerText()), /6,2 km, 29 min/);
    await rienNeDepasse(page);
    await question.getByRole("button", { name: "Ne pas l’importer" }).click();
    await question.waitFor({ state: "detached" });
    assert.equal(await page.locator("[data-gpx-summary]").count(), 0, "refuser ne crée rien");
    assert.equal(await page.evaluate(() => window.TitanData.sessionDraft()), null);
    await donner(page, "sortie.fit", coupe);
    await question.getByRole("button", { name: "Garder ce début" }).click();
    const fiche = page.locator("[data-gpx-summary]");
    await fiche.waitFor();
    assert.equal(Number((await page.locator('[data-k="distance"]').inputValue()).replace(",", ".")), 6.2);
    assert.match(plat(await page.locator("#main, main").first().innerText()), /La fin du fichier manque : vérifie les valeurs\./);
    // Le tracé de ce fichier public a été déplacé en plein océan, à UTC−8 : midi UTC y est 4 h (F27).
    assert.match(plat(await page.locator("#main, main").first().innerText()), /mercredi 1 janvier 2020, 04:00 \(UTC−8\)/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("7. un fichier entier ne pose pas de question ; la question sur le doublon dit l'année", async () => {
  const { page, context, erreurs } = await decouverte("/training");
  try {
    for (const fois of [1, 2]) {
      await donner(page, "sortie.fit", vrai("edge1000-pause.fit"));
      await page.locator("[data-gpx-summary]").waitFor();
      await page.locator('[data-act="save"]').click();
      const accord = page.locator("dialog[open]").filter({ hasText: "Noter des données de santé" });
      if (fois === 1) {
        await accord.or(page.locator(RESULTAT)).first().waitFor();
        if (await accord.count()) await accord.getByRole("button", { name: "Je refuse" }).click();
        await page.locator(RESULTAT).waitFor();
        await page.goto(BASE + "/training", { waitUntil: "load" });
        await page.waitForFunction(() => window.state?.history?.length);
      }
    }
    const double = page.locator("dialog[open]").filter({ hasText: "2020" });
    await double.waitFor();
    // L'heure du lieu, comme la fiche ci-dessus et comme le journal (F38) : midi UTC, à UTC−8.
    assert.match(plat(await double.innerText()), /mercredi 1 janvier 2020 à 04:00/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("10. un fichier qui ne dit pas son sport : la liste s'ouvre en disant ce qui est lu et pourquoi choisir", async () => {
  const { page, context, erreurs } = await decouverte("/training");
  try {
    await donner(page, "yoga.tcx", vrai("fenix6-yoga.tcx"));
    const phrase = page.locator("#sport-phrase");
    await phrase.waitFor();
    assert.match(plat(await phrase.innerText()), /^Ton fichier est lu : 19 min, mercredi 1 janvier 2020 à 13:00\. Il ne dit pas quel sport c’était\. Choisis-le\.$/);
    await rienNeDepasse(page);
    await page.locator("[data-recherche]").fill("yoga");
    await page.locator('[data-resultats] a[data-sport="yoga"]').click();
    await page.locator("[data-gpx-summary]").waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Yoga/);
    assert.equal(await page.locator('[data-k="durM"]').inputValue(), "19");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
