// Chaque pratique allume les gardiens : natation, course, musculation, ou les trois. Le moteur réel des personnes sans compte compte les
// séances ; aucune requête vers un vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, refermee } from "./_aventure.mjs";
demarrer();
const PRATIQUES = ["swimming", "running", "muscu_gym", "mixed"];
async function poser(page, practice, duration = 50, days = 3) {
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
  await page.evaluate(async ({ practice, duration, days }) => {
    const id = window.state.user.id, now = Date.now(), start = new Date(now - 4 * 86400000).toISOString();
    const kinds = { swimming: { unit: "m", val: 2000 }, running: { unit: "km", val: 8 }, muscu_gym: { unit: "kg", val: 4000 } };
    localStorage.setItem("titan_adventure_v1:" + id, JSON.stringify({ owner: id, revision: 1, selected_world: "aube", rewards: [], campaigns: window.TitanCodex.worlds.map(w => ({ id: w.id, chapter: 9, route: "rhythm", started_at: start })) }));
    window.state.history = Array.from({ length: days }, (_, n) => { const sport = practice === "mixed" ? Object.keys(kinds)[n % 3] : practice, date = new Date(now - (3 - n) * 86400000).toISOString(); return { id: "multisport-" + n, sport, ...kinds[sport], date, created_at: date, details: { duration, bio: { rpe: 5 }, note: "Une trace de ma pratique" } }; });
    await window.TitanAdventure.refresh({ force: true });
  }, { practice, duration, days });
}
test("multisport journey: swimming, running, strength and optional variety confirm all 4 guardians at 360/1280", async () => {
  for (const width of [360, 1280]) for (const practice of PRATIQUES) {
    const { page, context, erreurs } = await ouvrir(null, "/adventure", { width });
    page.setDefaultTimeout(6000);
    try {
      // Ce que le moteur a compté avant que la carte ne demande : trois jours et 150 minutes, pour chaque monde.
      await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
      await page.evaluate(() => { window.releves = []; window.addEventListener("titan:adventure-updated", () => window.releves.push(structuredClone(window.TitanAdventure.snapshot.campaigns))); });
      await poser(page, practice);
      for (const world of ["aube", "marees", "forge", "aurores"]) {
        if (world !== "aube") {
          await page.locator('[data-ouvrir="mondes"]').click();
          await feuille(page).locator(`[data-monde="${world}"]`).click();
        }
        // La balise du gardien s'allume seule ; son moment se montre une fois, puis la carte dit que le monde est fini.
        await page.waitForFunction(world => window.TitanAdventure.snapshot.campaigns.find(c => c.id === world).chapter === 10, world);
        const c = await page.evaluate(world => window.releves.map(r => r.find(c => c.id === world)).filter(c => c.chapter === 9).at(-1), world);
        assert.deepEqual([c.evidence.days, c.evidence.effort, c.target, c.effort_target], [3, 150, 3, 150], `${practice} ${world}`);
        await page.locator("dialog[open]").getByRole("button", { name: "Continuer", exact: true }).click();
        await refermee(page);
        assert.equal(await page.locator("[data-mission]").getAttribute("data-mission"), "fini", `${practice} ${world}`);
      }
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("titan_adventure_v1:" + window.state.user.id)));
      assert.equal(stored.rewards.length, 4);
      assert.equal(new Set(stored.rewards.map(r => r.world + ":" + r.chapter)).size, 4);
      assert.ok(stored.campaigns.every(c => c.chapter === 10));
      assert.equal(await page.evaluate(() => (window.TitanAdventure.snapshot.quest_rewards || []).length), 0, "discovery never invents server quest souvenirs");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("multisport volume: a long single session leaves the guardian unavailable for every sole practice", async () => {
  for (const practice of PRATIQUES.filter(x => x !== "mixed")) {
    const { page, context, erreurs } = await ouvrir(null, "/adventure", { width: 360 });
    try {
      await poser(page, practice, 120, 1);
      const mission = page.locator("[data-mission]");
      // Il manque deux jours sur trois et 60 minutes sur 150 : la mission dit le plus en retard, la feuille dit les deux.
      await page.waitForFunction(() => /2 jours de sport/.test(document.querySelector("[data-mission]").innerText.replace(/\s+/g, " ")));
      await page.locator('[data-balise="9"]').click();
      assert.match(plat(await feuille(page).locator("[data-conditions]").innerText()), /1 jour sur 3 .*90 min sur 150/, practice);
      assert.equal(await mission.locator("[data-allumer]").count(), 0);
      assert.equal(await page.evaluate(() => window.TitanAdventure.snapshot.rewards.length), 0);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
