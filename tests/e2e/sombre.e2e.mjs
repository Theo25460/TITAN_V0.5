// TITAN est sombre, et seulement sombre (F39, décision du propriétaire du 28/12/2026) : ni le réglage du téléphone, ni un ancien choix « Clair »
// gardé par un essai n'y changent rien, et rien ne casse. Site construit, Chromium, réseau coupé.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ouvrir } from "../../docs/human-design-iii/outils/ecrans.mjs";

let o;
before(async () => { o = await ouvrir(".", "regulier", { instant: "2026-12-24T12:00" }); });
after(async () => { await o?.fermer(); });

test("téléphone en clair, ancien choix « Clair » : les écrans et la page d'entrée restent sombres, le vieux réglage s'efface", async () => {
  const c = await o.contexte(390), page = await c.newPage(), erreurs = [];
  try {
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => { if (!sessionStorage.vu) { localStorage.setItem("titan_theme_v1", "clair"); sessionStorage.vu = "1"; } });
    for (const chemin of ["/aujourdhui", "/reglages", "/privacy"]) {
      await page.goto(o.adresse + chemin);
      await page.locator("h1").first().waitFor({ state: "attached" });
      const vu = await page.evaluate(() => ({ fond: getComputedStyle(document.body).backgroundColor, schema: getComputedStyle(document.documentElement).colorScheme, garde: localStorage.getItem("titan_theme_v1"), force: document.documentElement.dataset.theme || "", barre: document.querySelector('meta[name="theme-color"]')?.content }));
      assert.deepEqual(vu, { fond: "rgb(9, 12, 16)", schema: "dark", garde: null, force: "", barre: "#090c10" }, chemin);
    }
    await page.goto(`${o.adresse}/reglages`);
    await page.getByRole("heading", { level: 1, name: "Réglages" }).waitFor();
    assert.equal(await page.getByText("Apparence", { exact: true }).count(), 0, "plus de réglage du mode");
    assert.deepEqual(erreurs, []);
  } finally { await c.close(); }
});
