// N3 : le crédit OpenStreetMap est toujours visible sur la carte, à toutes les largeurs, et la carte ne parle qu'à son hébergeur.
// Le morceau de carte vient de tests/fixtures/carte : Annecy, zoom 11, © OpenStreetMap (ODbL) ; relief Copernicus, crédité dans le fichier.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { servir } from "../../tools/carte/controles.mjs";
import { style } from "../../tools/carte/style.mjs";

let navigateur, serveur;
before(async () => {
  serveur = await servir({ dossier: new URL("../fixtures/carte", import.meta.url).pathname });
  navigateur = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
});
after(async () => { await navigateur?.close(); await serveur?.fermer(); });

const fichiers = { fond: "fond.pmtiles", courbes: "courbes.pmtiles", relief: "relief.pmtiles" };
for (const [largeur, hauteur] of [[320, 480], [390, 260], [1280, 800]]) {
  test(`à ${largeur} px de large : le crédit se voit, se touche et mène à la licence ; la ville et le lac ont leur nom`, async () => {
    const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } }), dehors = [];
    try {
      await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { dehors.push(r.request().url()); return r.abort("internetdisconnected"); });
      const page = await contexte.newPage();
      await page.goto(serveur.url); await page.waitForFunction(() => window.pret);
      await page.evaluate(([s]) => window.ouvrir(s, [6.16, 45.875], 11.3), [style({ base: serveur.url, fichiers })]);
      const credit = page.getByRole("link", { name: "© OpenStreetMap" });
      assert.equal(await credit.getAttribute("href"), "https://www.openstreetmap.org/copyright");
      const b = await credit.boundingBox();
      assert.ok(b.x >= 0 && b.x + b.width <= largeur && b.y + b.height <= hauteur && b.height >= 12, JSON.stringify(b));
      assert.ok(await page.evaluate(({ x, y, width, height }) => document.elementFromPoint(x + width / 2, y + height / 2)?.textContent === "© OpenStreetMap", b), "rien ne le recouvre");
      const noms = await page.evaluate(() => window.vue.queryRenderedFeatures({ layers: ["villes", "noms-lacs"] }).map((f) => f.properties.name));
      assert.ok(noms.includes("Annecy") && noms.includes("Lac d'Annecy"), noms.join(", "));
      assert.deepEqual(await page.evaluate(() => window.erreurs), []);
      assert.deepEqual(dehors, [], "aucun autre hôte n'est appelé");
    } finally { await contexte.close(); }
  });
}
