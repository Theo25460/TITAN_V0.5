// Les trois éclats facultatifs d'une balise : dans sa feuille, jamais sur la mission. Aucune requête vers un vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { changerDeCompte, demarrer, feuille, plat, visiteur } from "./_aventure.mjs";
demarrer();
const partie = { chapter: 2, target: 2, effort_target: 0, started_at: "2026-10-01T12:00:00Z", evidence: { days: 1, effort: 20, source_ids: ["current"] } };
const texte = async (l) => plat(await l.innerText());
const eclats = (page) => feuille(page).locator("[data-eclat]");

test("valley quests: the story and three optional shards appear in the sheet of the beacon, at both widths", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await visiteur(partie, { width });
    try {
      // La mission ne porte qu'une consigne : les éclats restent facultatifs, à un toucher.
      assert.doesNotMatch(await texte(page.locator("[data-mission]")), /éclat/i);
      await page.locator('[data-balise="2"]').click();
      assert.match(await texte(feuille(page)), /Le pont des possibles.*Trois éclats à trouver/);
      assert.equal(await eclats(page).count(), 3);
      assert.deepEqual(await eclats(page).evaluateAll(l => l.map(x => x.dataset.eclat)), ["days", "effort", "note"]);
      assert.doesNotMatch(await texte(feuille(page)), /\bXP\b|crédit/i);
      assert.equal(await page.locator("[data-allumer]").count(), 0);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("valley quests: a note completes a shard and the opened sheet stays open", async () => {
  const { page, context, erreurs } = await visiteur(partie);
  try {
    await page.locator('[data-balise="2"]').click();
    assert.equal(await eclats(page).nth(2).getAttribute("data-complet"), "false");
    await page.evaluate(() => { window.state.history = [{ id: "current", sport: "running", date: "2026-10-02T10:00:00Z", details: { note: "Une bonne séance calme" } }]; dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForFunction(() => document.querySelector('dialog[open] [data-eclat="note"]')?.dataset.complet === "true");
    assert.match(await eclats(page).nth(2).textContent(), /Trouvé/, "the state is said, not only drawn");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("valley quests: a foreign owner snapshot never displays a personal map", async () => {
  const { page, context, erreurs } = await visiteur(partie);
  try {
    await page.locator('[data-balise="2"]').waitFor();
    await page.evaluate(() => { window.TitanAdventure.snapshot = { ...window.TitanAdventure.snapshot, owner: "another-owner" }; dispatchEvent(new Event("titan:adventure-updated")); });
    await page.waitForFunction(() => !document.querySelector("[data-balise]"));
    assert.doesNotMatch(await texte(page.locator("main")), /pont|balise 2/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("valley quests: an account change closes the sheet and withdraws the map at once", async () => {
  const { page, context, erreurs } = await visiteur(partie);
  try {
    await page.locator('[data-balise="2"]').click();
    await eclats(page).first().waitFor();
    await changerDeCompte(page, "00000000-0000-4000-8000-0000000000ff");
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.equal(await page.locator("[data-balise], [data-eclat]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
