// TITAN · Les pages de calcul et le carnet à imprimer, comme on s'en sert. Site construit, Chromium, réseau coupé.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const PAGES = ["/temps-tour-piste", "/longueurs-piscine", "/allure-natation-100m", "/barriere-horaire-trail", "/distance-tapis-course", "/calcul-braquet-velo", "/temps-passage-course", "/calcul-1rm-musculation", "/modele-carnet-entrainement", "/aventures-sportives"];
let server, browser, BASE;
before(async () => {
  const port = await new Promise((res) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch { /* pas encore */ } if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function ouvrir(t, chemin, [width, height] = [390, 844], options = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", hasTouch: width < 980, isMobile: width < 700, ...options });
  t.after(() => context.close());
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (options.javaScriptEnabled !== false) await context.addInitScript(() => { localStorage.setItem("titan_ga4_consent_v1", "denied"); window.print = () => { window.impressions = (window.impressions || 0) + 1; }; });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(BASE + chemin, { waitUntil: "load" });
  return { page, errors, resultat: () => page.locator("[data-sport-tool]:visible output").innerText() };
}

for (const taille of [[320, 640], [390, 844], [1440, 900]]) test(`rien ne déborde, une seule action pleine par écran, des cibles de 44 px, à ${taille.join(" × ")}`, async (t) => {
  for (const chemin of PAGES) {
    const { page, errors } = await ouvrir(t, chemin, taille);
    for (const grand of [false, true]) {
      if (grand) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      const vu = await page.evaluate((w) => {
        for (const d of document.querySelectorAll("details")) d.open = true;
        const petits = [...document.querySelectorAll("main :is(button, input, select, textarea, summary, .asc-btn, .st-index a, .st-next a)")].filter((e) => e.checkVisibility()).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5).map(([e, r]) => `${e.tagName} ${e.textContent.trim().slice(0, 20)} ${Math.round(r.height)}`);
        const pleins = [...document.querySelectorAll("main .asc-btn-primary")].map((e) => e.getBoundingClientRect().top).sort((a, b) => a - b);
        return { page: document.documentElement.scrollWidth - w, petits, serres: pleins.filter((y, i) => i && y - pleins[i - 1] < innerHeight).length };
      }, taille[0]);
      assert.deepEqual(vu, { page: 0, petits: [], serres: 0 }, `${chemin}${grand ? " en grand texte" : ""}`);
    }
    assert.deepEqual(errors, [], chemin);
  }
});

test("piste : on tape 430, on lit 4:30, le tour, et sa ligne dans le tableau", async (t) => {
  const { page, resultat } = await ouvrir(t, "/temps-tour-piste");
  await page.locator("#value-0").click();
  await page.keyboard.type("430");
  assert.equal(await page.inputValue("#value-0"), "4:30");
  assert.equal(await resultat(), "01:48 /tour");
  const ligne = page.locator("#tableau tr[aria-current]");
  assert.equal(await ligne.locator("th").innerText(), "4:30");
  assert.equal(await ligne.evaluate((e) => { const b = e.closest(".st-table").getBoundingClientRect(), r = e.getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom; }), true, "la ligne est visible dans son tableau");
  await page.getByRole("radio", { name: "Un objectif" }).check();
  await page.locator("#value-1-1").click();
  await page.keyboard.type("120:00");
  assert.equal(await page.inputValue("#value-1-1"), "120:00", "deux heures ne deviennent pas une heure vingt");
  assert.equal(await resultat(), "09:36 /tour");
  assert.equal(await page.locator("[data-sport-tool]:visible").count(), 1);
  await page.locator("#value-1-1").fill("abc");
  assert.equal(await resultat(), "—");
  assert.match(await page.locator("[data-sport-tool]:visible [data-feedback]").innerText(), /Objectif\s: minutes et secondes/);
});

test("barrières : on ajoute un poste, un poste à moitié rempli le dit, la bande s'imprime seule", async (t) => {
  const { page, resultat } = await ouvrir(t, "/barriere-horaire-trail");
  assert.equal(await resultat(), "22 min d’avance");
  await page.getByRole("button", { name: "Ajouter un poste" }).click();
  await page.keyboard.type("50");
  assert.match(await page.locator("[data-sport-tool]:visible [data-feedback]").innerText(), /Complète le poste 5/);
  await page.keyboard.press("Tab"); await page.keyboard.type("2500");
  await page.keyboard.press("Tab"); await page.keyboard.type("1000");
  assert.equal(await resultat(), "17 min d’avance");
  await page.locator("[data-sport-tool]:visible [data-print]").click();
  assert.equal(await page.evaluate(() => window.impressions), 1);
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator("h1").isVisible(), false);
  assert.equal(await page.locator("[data-printing] output").isVisible(), true);
  await page.evaluate(() => dispatchEvent(new Event("afterprint")));
  assert.equal(await page.locator("[data-printing], [data-printing-in]").count(), 0);
});

test("les autres calculs dans les deux sens, et le résultat se copie", async (t) => {
  const piscine = await ouvrir(t, "/longueurs-piscine", [390, 844], { permissions: ["clipboard-read", "clipboard-write"] });
  await piscine.page.getByRole("button", { name: "50 m", exact: true }).click();
  assert.equal(await piscine.resultat(), "20 longueurs");
  await piscine.page.getByRole("button", { name: "Copier" }).click();
  await piscine.page.getByRole("button", { name: "Copié" }).waitFor();
  assert.match(await piscine.page.evaluate(() => navigator.clipboard.readText()), /^Pour atteindre la distance : 20 longueurs\nAllers-retours complets : 10\n[\s\S]*\/longueurs-piscine$/);
  const tapis = await ouvrir(t, "/distance-tapis-course");
  assert.equal(await tapis.resultat(), "06:00 /km");
  await tapis.page.getByRole("radio", { name: "En km/h" }).check();
  assert.equal(await tapis.resultat(), "10,91 km/h");
  const marathon = await ouvrir(t, "/temps-passage-course");
  await marathon.page.getByRole("button", { name: "Marathon" }).first().click();
  assert.equal(await marathon.page.locator("#marathon tr[aria-current] th").innerText(), "4:00:00");
});

test("sans script, la réponse d'exemple et les tableaux entiers sont là", async (t) => {
  const { page } = await ouvrir(t, "/temps-tour-piste", [390, 844], { javaScriptEnabled: false });
  assert.equal(await page.locator("output:visible").innerText(), "02:00 /tour");
  assert.equal(await page.locator("#tableau tbody tr").count(), 49);
  assert.equal(await page.locator("main :is(button, input):visible").count(), 0, "aucun bouton qui ne répond pas");
});

test("carnet : le PDF se télécharge, et la fiche porte les exercices du lecteur", async (t) => {
  const { page, errors } = await ouvrir(t, "/modele-carnet-entrainement");
  const pdf = await page.request.get(`${BASE}/assets/modeles/fiche-musculation.pdf`);
  assert.equal(pdf.status(), 200); assert.match(pdf.headers()["content-type"], /pdf/);
  await page.getByText("Mettre mes exercices dessus").click();
  await page.locator("[data-own-names]").fill("Squat\n<b>Tirage</b>");
  await page.locator("[data-own-sets]").selectOption("5");
  const table = page.locator("#fiche-musculation table");
  assert.deepEqual(await table.locator("tbody tr td:first-child").allInnerTexts().then((l) => l.slice(0, 3)), ["Squat", "<b>Tirage</b>", ""]);
  assert.equal(await table.locator("thead th").count(), 8);
  assert.equal(await table.locator("b").count(), 0);
  assert.deepEqual(errors, []);
});
