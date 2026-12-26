// F3, « Le coach voit juste » : trente sportifs, un lundi à 8 h, deux séances le même jour, un appareil neuf, un message qui attend.
// Comptes de démonstration, drapeaux de la production, réseau coupé, serveur simulé. Le jour de l'essai est fixé : l'écran en dépend.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir } from "./_progres.mjs";
import { audit, lu, tient, trente } from "./_coaching.mjs";
demarrer();
const JEUDI = new Date("2027-01-14T10:00:00Z"), LUNDI = new Date("2027-01-18T07:00:00Z"); // lundi, 8 h à Paris
const TAILLES = [[390, 844], [1440, 900]];
const lignes = (page) => page.locator("[data-co-tableau] [data-sportif]").evaluateAll((l) => l.map((x) => [x.querySelector(".t-ligne").textContent, x.dataset.action]));
const cinqLus = (page) => page.waitForFunction(() => document.querySelectorAll("[data-co-tableau] [data-sportif]").length === 5 && !document.querySelector("[data-co-tableau] .co-attend"));

for (const [width, height] of TAILLES) test(`trente sportifs à ${width} px : le message, puis les absents, sans avoir lu les trente`, async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width, height, now: JEUDI, changer: (d) => { trente(d, JEUDI); } });
  try {
    await cinqLus(page);
    assert.deepEqual((await lignes(page)).slice(0, 5), [["Inès", "repondre"], ["Omar", "nouvelles"], ["Xavier", "nouvelles"], ["Yanis", "nouvelles"], ["Karim", "proposer"]]);
    assert.equal(await page.evaluate(() => window.__connected.rpcCalls.filter(([, a]) => a?.p_action === "sessions").length), 5, "cinq sportifs lus en détail, pas trente");
    assert.match(await lu(page.locator('[data-sportif]').filter({ hasText: "Karim" })), width < 1100 ? /A refusé « Fractionné 10 × 300 m »/ : /1 refusée/);
    assert.equal(await tient(page), true);
    await audit(page, "main");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans la lecture légère (migration pas encore appliquée), l'ordre d'avant reste, rien ne casse, et le serveur n'est pas redemandé", async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width: 1440, height: 900, now: JEUDI, changer: (d) => { trente(d, JEUDI, { leger: false }); } });
  try {
    await cinqLus(page);
    assert.deepEqual((await lignes(page)).map(([nom]) => nom), ["Inès", "Karim", "Alix", "Bruno", "Camille"]);
    await page.evaluate(() => dispatchEvent(new Event("online")));
    await page.waitForFunction(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_coach_unread_v1").length === 2);
    await cinqLus(page);
    assert.equal(await page.evaluate(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_coach_last_sessions_v1").length), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("lundi à 8 h : la semaine passée se lit, prévu et fait ; mercredi, la semaine en cours revient", async () => {
  for (const [width, height] of TAILLES) {
    const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width, height, now: LUNDI, changer: (d) => { trente(d, LUNDI); } });
    try {
      await cinqLus(page);
      const ines = page.locator("[data-co-tableau] [data-sportif]").filter({ hasText: "Karim" });
      if (width < 1100) await page.locator("[data-suite-sportifs]").click();
      else {
        assert.deepEqual((await page.locator("[data-co-tableau] thead th").allInnerTexts()).slice(2, 4), ["Semaine passée", "Prévu"]);
        assert.match(await lu(ines), /1 h 40\s+2 faites sur 3/);
      }
      if (width < 1100) await page.locator("[data-co-tableau] .t-secondaire").filter({ hasText: /la semaine passée, 2 faites sur 3/ }).first().waitFor();
      // La page d'un sportif dit la même chose.
      await ines.locator("a").first().click();
      await page.locator("[data-semaine] .co-chiffres").waitFor();
      assert.match(await lu(page.locator("[data-semaine] .co-chiffres")), /Semaine passée\s+1 h 40\s+Prévu\s+2 faites sur 3, 1 refusée/);
      assert.equal(await tient(page), true);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  const mercredi = new Date(LUNDI.getTime() + 2 * 86400000), b = await ouvrir("coach", "/coaching?vue=coach", { width: 1440, height: 900, now: mercredi, changer: (d) => { trente(d, mercredi); } });
  try {
    await cinqLus(b.page);
    assert.deepEqual((await b.page.locator("[data-co-tableau] thead th").allInnerTexts()).slice(2, 4), ["Cette semaine", "Prévu"]);
  } finally { await b.context.close(); }
});
