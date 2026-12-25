// La mission de l'Aventure et la ligne de l'Accueil disent la même chose, avec les chiffres du serveur. Aucune requête vers un vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir, plat, posee, visiteur } from "./_aventure.mjs";
demarrer();
const gardien = { chapter: 9, target: 3, effort_target: 150, evidence: { days: 3, effort: 40 } };
const texte = async (l) => plat(await l.innerText());
const ligneAccueil = (page) => page.locator('#qg [data-aventure="aube"]');

test("L'Accueil dit l'effort qui reste devant le gardien, en minutes, au téléphone et sur ordinateur", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await visiteur(gardien, { chemin: "/aujourdhui", width });
    try {
      const row = ligneAccueil(page);
      await row.waitFor();
      assert.equal(await row.getAttribute("href"), "/adventure");
      assert.match(await texte(row), /110 min/);
      assert.equal(await row.evaluate(el => [...el.querySelectorAll("span")].every(s => s.scrollWidth <= s.clientWidth + 1 || getComputedStyle(s).display === "inline")), true, "rien n'est coupé sur un téléphone");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("RPG progress: the beacon is claimed only when both objectives are met, and then by itself", async () => {
  const { page, context, erreurs } = await visiteur(gardien);
  try {
    assert.match(await texte(page.locator("[data-mission]")), /Encore 110 min d’effort/);
    await page.evaluate(() => {
      const a = window.TitanAdventure;
      window.demandes = [];
      a.action = async (...x) => { window.demandes.push(x); a.snapshot = { ...a.snapshot, campaigns: a.snapshot.campaigns.map(c => ({ ...c, chapter: 10 })) }; dispatchEvent(new Event("titan:adventure-updated")); };
      dispatchEvent(new Event("titan:adventure-updated"));
    });
    await page.waitForTimeout(200);
    assert.deepEqual(await page.evaluate(() => window.demandes), [], "nothing is asked while an objective is missing");
    await page.evaluate(() => { window.TitanAdventure.snapshot.campaigns[0].evidence.effort = 150; dispatchEvent(new Event("titan:adventure-updated")); });
    await page.waitForFunction(() => window.demandes.length);
    await page.waitForTimeout(200);
    assert.deepEqual(await page.evaluate(() => window.demandes), [["claim", { world: "aube", chapter: 9 }]], "asked once");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("RPG departure: one sentence says when a session starts counting, with nothing to do before", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await ouvrir("nouveau", "/adventure", { width });
    try {
      await posee(page);
      await page.locator('[data-mission="depart"]').waitFor();
      const mission = page.locator("[data-mission]");
      assert.match(await texte(mission), /Ta prochaine séance compte pour la première balise\./);
      assert.doesNotMatch(await texte(mission), /\bXP\b|crédit|insigne/i, "no reward promised by the mission");
      assert.equal(await page.locator("[data-depart]").count(), 0, "no question before the first world");
      assert.equal(await mission.getByRole("link", { name: "Faire une séance" }).count(), 1);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("RPG progress: legacy server requires no invented guardian effort", async () => {
  const { page, context, erreurs } = await visiteur({ chapter: 9, target: 3, evidence: { days: 2 }, route: "journal" }, { chemin: "/aujourdhui" });
  try {
    const row = ligneAccueil(page);
    await row.waitFor();
    assert.doesNotMatch(await texte(row), /150|min|NaN|Infinity/);
    assert.match(await texte(row), /encore 1 jour/i);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
