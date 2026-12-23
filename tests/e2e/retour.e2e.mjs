// PLT-01 : le retour ferme d'abord la feuille ouverte, sur la page de démonstration puis dans les écrans connectés. Fermer par la croix
// ne laisse aucune entrée morte : le retour suivant quitte vraiment la page. Chromium par défaut ; TITAN_NAVIGATEUR=webkit rejoue les
// mêmes parcours dans le moteur de Safari (le contrôle « Retour » de la CI le fait).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import * as playwright from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let serveur, navigateur, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  serveur = spawn(process.execPath, ["tools/local-static-server.mjs"], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(`${BASE}/design/demonstration/index.html`)).ok; } catch {} if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  navigateur = await playwright[process.env.TITAN_NAVIGATEUR === "webkit" ? "webkit" : "chromium"].launch();
});
after(async () => { await navigateur?.close(); serveur?.kill(); });

/** Une page de départ, puis la démonstration : quitter la démonstration ramène à la page de départ. */
async function ouvrir() {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", serviceWorkers: "block" });
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await contexte.newPage(), erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(`${BASE}/design/demonstration/index.html?depart`);
  await page.goto(`${BASE}/design/demonstration/index.html#qg/commandes`);
  await page.waitForSelector("html[data-pret]");
  return { page, contexte, erreurs };
}
const feuille = (page) => page.getByRole("dialog", { name: "Choisir un sport" });
const ouvrirFeuille = async (page) => { await page.getByRole("button", { name: "Une feuille" }).click(); await feuille(page).waitFor(); };
const ferme = (page) => page.waitForFunction(() => !document.querySelector("dialog[open]"));
const calme = (page) => page.waitForTimeout(120);
const parti = async (page) => { await page.goBack(); await page.waitForURL(/\?depart$/); };

test("le retour ferme la feuille et reste sur la page ; le retour suivant quitte la page", async () => {
  const { page, contexte, erreurs } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await page.goBack();
    await ferme(page);
    assert.match(page.url(), /#qg\/commandes$/);
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

for (const [nom, fermer] of [
  ["la croix", (page) => feuille(page).getByRole("button", { name: "Fermer" }).click()],
  ["Échap", (page) => page.keyboard.press("Escape")],
  ["un toucher sur le voile", (page) => page.mouse.click(195, 40)],
  ["un choix dans la feuille", (page) => feuille(page).getByRole("button", { name: "Trail" }).click()],
]) test(`fermer par ${nom} : le retour suivant quitte la page, sans retour pour rien`, async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await fermer(page);
    await ferme(page);
    await calme(page);
    assert.equal(await page.evaluate(() => history.state?.titanCouche), undefined);
    await parti(page);
  } finally { await contexte.close(); }
});

test("ouvrir et fermer dix fois ne laisse aucune trace dans l'historique", async () => {
  const { page, contexte } = await ouvrir();
  try {
    const avant = await page.evaluate(() => history.length);
    for (let i = 0; i < 10; i++) { await ouvrirFeuille(page); if (i % 2) await page.goBack(); else await page.keyboard.press("Escape"); await ferme(page); await calme(page); }
    assert.ok(await page.evaluate(() => history.length) <= avant + 1);
    await parti(page);
  } finally { await contexte.close(); }
});

test("deux feuilles l'une sur l'autre : le retour ferme celle du dessus, puis celle du dessous", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const UI = window.TitanUI; UI.feuille({ titre: "Dessous", contenu: "<p>a</p>" }); UI.feuille({ titre: "Dessus", contenu: "<p>b</p>" }); });
    await page.goBack();
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
    assert.equal(await page.getByRole("dialog").getAttribute("aria-labelledby").then((id) => page.locator(`#${id}`).textContent()), "Dessous");
    await page.goBack();
    await ferme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("fermer une feuille puis en ouvrir une autre dans le même geste : un seul retour ferme la seconde", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const UI = window.TitanUI; const a = UI.feuille({ titre: "Première", contenu: "" }); a.close(); UI.feuille({ titre: "Seconde", contenu: "" }); });
    await calme(page);
    await page.goBack();
    await ferme(page);
    await calme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("une feuille occupée ne se ferme pas au retour, et le retour marche dès qu'elle est libre", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await page.evaluate(() => document.querySelector("dialog").setAttribute("aria-busy", "true"));
    await page.goBack();
    await calme(page);
    assert.equal(await feuille(page).isVisible(), true);
    await page.evaluate(() => document.querySelector("dialog").removeAttribute("aria-busy"));
    await page.goBack();
    await ferme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("un écran complet : le retour y met fin et rend la position de défilement", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.getByRole("button", { name: "Un écran complet" }).scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => Math.round(scrollY));
    assert.ok(y > 200, "la page est bien descendue");
    for (const fermer of [() => page.goBack(), () => page.getByRole("button", { name: "Retour" }).click()]) {
      await page.getByRole("button", { name: "Un écran complet" }).click();
      await page.getByRole("heading", { level: 1, name: "Course à pied" }).waitFor();
      assert.equal(await page.evaluate(() => scrollY), 0);
      await fermer();
      await page.getByRole("heading", { level: 1, name: "Composants" }).waitFor({ state: "attached" });
      await calme(page);
      assert.equal(await page.evaluate(() => Math.round(scrollY)), y);
    }
    await parti(page);
  } finally { await contexte.close(); }
});

test("un lien dans une feuille : le retour ramène à la page, feuille fermée, et pas à une étape vide", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => window.TitanUI.feuille({ titre: "Aller", contenu: '<a href="?ailleurs">Ailleurs</a>' }));
    await page.getByRole("link", { name: "Ailleurs" }).click();
    await page.waitForURL(/\?ailleurs$/);
    await page.goBack();
    await page.waitForURL(/#qg\/commandes$/);
    await calme(page);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await parti(page);
  } finally { await contexte.close(); }
});

test("une navigation lancée par un script depuis une feuille : au retour, la feuille fermée ne coûte rien", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const d = window.TitanUI.feuille({ titre: "Partir", contenu: "" }); d.close(); location.href = "?script"; });
    await page.waitForURL(/\?script$/);
    await page.goBack();
    await page.waitForURL(/#qg\/commandes$/);
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => history.state?.titanCouche), undefined);
    await parti(page);
  } finally { await contexte.close(); }
});

test("la page qui a bougé pendant qu'une feuille était ouverte garde sa nouvelle position", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => scrollTo(0, 500));
    await page.evaluate(() => { const d = window.TitanUI.feuille({ titre: "Bouger", contenu: "" }); scrollTo(0, 100); d.close(); });
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => Math.round(scrollY)), 100);
  } finally { await contexte.close(); }
});
