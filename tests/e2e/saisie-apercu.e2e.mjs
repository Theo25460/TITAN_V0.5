// F39 : sur un ordinateur, la saisie montre à côté la séance telle qu'elle se lira. Au téléphone, rien de cela n'est chargé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { carnetLocal, plat } from "./_carnet.mjs";
const { ouvrir } = carnetLocal();
const course = { id: "s1", client_event_id: "s1", sport: "running", unit: "km", val: 9, xp: 0, date: "2026-12-20T10:00:00.000Z", syncStatus: "confirmed", details: { duration: 50 } };
const lu = async (page) => plat(await page.locator("aside.apercu").innerText());

test("la dernière séance du même sport, puis la mienne au fil de la saisie ; rien pour un lecteur d'écran, rien d'enregistré", async () => {
  const { page, context, erreurs } = await ouvrir("/training?sport=running", { now: "2026-12-23T18:00:00.000Z", logs: [course], width: 1440, height: 900 });
  try {
    await page.locator("aside.apercu .ap-quoi").waitFor();
    // La séance s'y lit comme dans le Fil (F39) : le nombre et son unité sont deux morceaux, écartés par la mise en page.
    assert.match(await lu(page), /^La dernière fois .*\b9 ?km/);
    // « Dernière fois » a sa ligne ; Distance et Durée sont côte à côte, avec deux traits égaux à la même hauteur.
    const r = await page.evaluate(() => [...document.querySelectorAll(".principales .champ-mesure")].map((e) => { const b = e.getBoundingClientRect(); return { x: b.x, bas: b.bottom, large: b.width }; })), avant = await page.locator('[data-act="derniere-fois"]').boundingBox();
    assert.ok(r[1].x > r[0].x && Math.abs(r[0].bas - r[1].bas) <= 1 && Math.abs(r[0].large - r[1].large) <= 1 && avant.y + avant.height < r[0].bas - 60, JSON.stringify([r, avant]));
    await page.locator('[data-k="distance"], [data-k="val"]').first().fill("12,5");
    await page.waitForFunction(() => /12,5/.test(document.querySelector("aside.apercu")?.innerText || ""));
    assert.match(await lu(page), /^Ta séance/);
    const etat = await page.evaluate(() => { const a = document.querySelector("aside.apercu"); return { inerte: a.inert, cache: a.getAttribute("aria-hidden"), sorties: window.state.history.length, large: document.documentElement.scrollWidth - innerWidth }; });
    assert.deepEqual(etat, { inerte: true, cache: "true", sorties: 1, large: 0 });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("au téléphone, l'aperçu n'existe pas et ses fichiers ne sont pas demandés", async () => {
  const { page, context } = await ouvrir("/training?sport=running", { now: "2026-12-23T18:00:00.000Z", logs: [course], width: 390, height: 844 });
  try {
    await page.locator(".saisie").waitFor();
    await page.locator('[data-k="distance"], [data-k="val"]').first().fill("12,5");
    assert.equal(await page.locator("aside.apercu").count(), 0);
    assert.deepEqual(await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => /saisie-apercu|publication\.(js|css)/.test(n))), []);
  } finally { await context.close(); }
});

test("à 768 et à 1440, Distance et Durée se lisent sur la même ligne : mots, chiffres et traits à la même hauteur, chiffres de la même taille, l'allure avec eux", async () => {
  for (const [width, height] of [[768, 900], [1440, 900]]) {
    const { page, context, erreurs } = await ouvrir("/training?sport=running", { now: "2026-12-23T18:00:00.000Z", logs: [course], width, height });
    try {
      await page.locator('[data-k="durM"]').waitFor();
      const lire = () => page.evaluate(() => [...document.querySelectorAll(".principales .champ-mesure")].map((e) => {
        const y = (q) => Math.round(e.querySelector(q).getBoundingClientRect().y * 10) / 10, champ = e.querySelector("input:not([hidden])"), c = champ.getBoundingClientRect();
        return { mot: y(".t-secondaire"), chiffre: Math.round((c.y + c.height / 2) * 10) / 10, trait: Math.round(e.querySelector(".champ").getBoundingClientRect().bottom * 10) / 10, taille: getComputedStyle(champ).fontSize };
      }));
      const vide = await lire();
      assert.equal(vide.length, 2);
      assert.deepEqual(vide[0], vide[1], `${width}, vide`);
      await page.locator('[data-k="distance"], [data-k="val"]').first().fill("12,5");
      await page.locator('[data-k="durH"]').fill("1");
      await page.locator('[data-k="durM"]').fill("44");
      await page.waitForFunction(() => /\/km/.test(document.querySelector(".allure")?.textContent || ""));
      const rempli = await lire();
      assert.deepEqual(rempli[0], rempli[1], `${width}, rempli`);
      const lignes = await page.evaluate(() => [".duree label", ".allure > .t-chiffre-rangee"].map((q) => {
        const i = document.createElement("i"); i.style.cssText = "display:inline-block;width:0;height:0"; document.querySelector(q).append(i);
        const y = i.getBoundingClientRect().bottom; i.remove(); return Math.round(y);
      }));
      assert.equal(lignes[0], lignes[1], `${width} : l'allure est écrite sur la ligne de la durée`);
      assert.ok(await page.evaluate(() => [...document.querySelectorAll(".principales .champ")].every((e) => [...e.querySelectorAll("input, span")].every((x) => x.getBoundingClientRect().right <= e.getBoundingClientRect().right + 1)) && document.documentElement.scrollWidth <= innerWidth), `${width} : rien ne dépasse`);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
