// Les quêtes de la semaine et du mois dans la feuille de l'Aventure : ce que le serveur dit, prises une seule fois, jamais d'un autre
// compte. Serveur simulé, aucune requête vers un vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { changerDeCompte, demarrer, feuille, ouvrir, plat, posee, refermee } from "./_aventure.mjs";
demarrer();
const quetes = (finie) => ({
  version: 1,
  week: { scope: "week", period_start: "2026-11-09", period_end: "2026-11-15", kind: "constancy", target: { days: 3 }, progress: { days: finie ? 3 : 1 }, complete: finie, claimed: false, focus: ["running"] },
  month: { scope: "month", period_start: "2026-11-01", period_end: "2026-11-30", kind: "multisport", target: { sports: 2 }, progress: { sports: 1 }, complete: false, claimed: false },
  souvenirs: { weeks: 1, months: 0 },
});
const page_ = ({ nom = "regulier", finie = false, modes = {}, chemin = "/adventure#quetes" } = {}) => ouvrir(nom, chemin, { modes, changer: (d) => { d.rpc.titan_periodic_quests_v1 = quetes(finie); } });
const appels = (page) => page.evaluate(() => window.srv.appels.filter(a => /^(quetes|prise)/.test(a)));
const texte = async (l) => plat(await l.innerText());

test("the week and month quests appear with their progress, their wording and the badge they give", async () => {
  const { page, context, erreurs } = await page_();
  try {
    const d = feuille(page);
    await d.locator('[data-quete="mois"]').waitFor();
    assert.match(await texte(d.locator('[data-quete="semaine"]')), /Garder ton rythme 1 sur 3 jours Insigne/);
    assert.match(await texte(d.locator('[data-quete="mois"]')), /Varier les sports 1 sur 2 sports, ce mois-ci Insigne/);
    assert.ok(await d.locator("[data-quete]").count() <= 3, "never more than three");
    assert.doesNotMatch(await texte(d), /\bXP\b|crédit/i, "a quest promises a badge, nothing else");
    assert.deepEqual((await appels(page)).filter(a => a.startsWith("prise")), [], "nothing is claimed while nothing is finished");
    // The keepsakes already won are in the Carnet.
    await page.keyboard.press("Escape");
    await refermee(page);
    await page.locator('[data-vers="carnet"]').click();
    await page.locator('[data-ligne="insignes"]').click();
    assert.match(await texte(page.locator('dialog[open][data-feuille="insignes"]')), /Quêtes gagnées 1 semaine gagnée/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("a finished quest is claimed once, by itself, even with two readings, and becomes a keepsake", async () => {
  const { page, context, erreurs } = await page_({ finie: true });
  try {
    await feuille(page).locator('[data-quete="semaine"][data-etat="gagnee"]').waitFor();
    await page.getByText(/Quête gagnée\s: Garder ton rythme/).first().waitFor();
    await page.evaluate(() => Promise.all([window.TitanPeriodicQuests.refresh(true), window.TitanPeriodicQuests.refresh(true)]));
    await page.waitForTimeout(200);
    assert.deepEqual((await appels(page)).filter(a => a.startsWith("prise")), ["prise week"], "one claim request");
    assert.match(await texte(feuille(page).locator('[data-quete="semaine"]')), /Gagnée/);
    assert.equal(await page.evaluate(() => window.srv.etat.quetes.souvenirs.weeks), 2);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("a guest, a server without the function and a failing server never break the Aventure screen", async () => {
  for (const [label, options, etat] of [["guest", { nom: null }, "visiteur"], ["missing", { modes: { quetes: "absente" } }, null], ["error", { modes: { quetes: "REFUS" } }, "erreur"]]) {
    const { page, context, erreurs } = await page_({ ...options, chemin: "/adventure" });
    try {
      await posee(page);
      assert.ok((await texte(page.locator("[data-mission]"))).length > 30, `${label}: the mission is still there`);
      await page.locator('[data-ouvrir="quetes"]').click();
      const d = feuille(page);
      await page.waitForTimeout(300);
      assert.equal(await d.locator('[data-quete="semaine"], [data-quete="mois"]').count(), 0, label);
      if (etat) assert.equal(await d.locator(`[data-quetes-etat="${etat}"]`).count(), 1, label);
      if (label === "error") {
        await page.evaluate(() => window.srv.mode("quetes", ""));
        await d.getByRole("button", { name: "Réessayer" }).click();
        await d.locator('[data-quete="semaine"]').waitFor();
      }
      if (label === "guest") assert.equal(await page.evaluate(() => window.TitanPeriodicQuests.get()), null, "a guest never calls the server");
      assert.deepEqual(erreurs, [], label);
    } finally { await context.close(); }
  }
});

test("an answer for the previous account is never shown to the next one", async () => {
  const { page, context, erreurs } = await page_({ modes: { quetes: 700 }, chemin: "/adventure" });
  try {
    await page.waitForFunction(() => window.srv.appels.includes("quetes"));
    await changerDeCompte(page, "22222222-2222-4222-8222-222222222222");
    await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => window.TitanPeriodicQuests.get()), null, "the late answer of account A is dropped");
    assert.equal(await page.locator('[data-quete="semaine"], [data-quete="mois"]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
