// Les gardiens et les étapes de chaque monde, sur la carte de l'Aventure : ce que le serveur a compté, une seule consigne, aucun gain
// inventé. Aucune requête vers un vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { changerDeCompte, demarrer, feuille, ouvrir, plat, refermee, visiteur } from "./_aventure.mjs";
demarrer();
const gardien = { chapter: 9, target: 3, effort_target: 150, evidence: { days: 3, effort: 40 } };
const mission = (page) => page.locator("[data-mission]");
const barre = (page) => mission(page).getByRole("progressbar");
const texte = async (l) => plat(await l.innerText());

test("guardian phases: the least complete objective drives the mission at both widths", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await visiteur(gardien, { width });
    try {
      // Les trois jours sont faits, il manque 110 minutes : la mission ne parle que des minutes.
      assert.match(await texte(mission(page)), /Le Veilleur de pierre.*Encore 110 min d’effort pour la balise 9\./);
      assert.doesNotMatch(await texte(mission(page)), /jour/);
      assert.deepEqual([await barre(page).getAttribute("aria-valuenow"), await barre(page).getAttribute("aria-valuemax")], ["40", "150"]);
      assert.equal(await page.locator("[data-allumer]").count(), 0);
      // La feuille du gardien dit les deux conditions, chacune sur sa ligne.
      await page.locator('[data-balise="9"]').click();
      assert.match(await texte(feuille(page).locator("[data-conditions]")), /Jours de sport 3 jours sur 3 Minutes d’effort 40 min sur 150/);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("guardian phases: ready is distinct from a confirmed campaign and a rejected claim keeps the guardian", async () => {
  const { page, context, erreurs } = await visiteur({ ...gardien, evidence: { days: 3, effort: 150 } }, { refus: "QUEST_INCOMPLETE" });
  try {
    await mission(page).getByRole("alert").filter({ hasText: /La mission n’est pas encore finie/ }).waitFor();
    assert.equal(await mission(page).getAttribute("data-mission"), "pret");
    assert.match(await texte(mission(page)), /Le Veilleur de pierre.*Tout est réuni pour la balise 9/);
    assert.equal(await page.locator('[data-allumer="9"]').count(), 1, "the person can ask again");
    assert.equal(await page.evaluate(() => window.TitanAdventure.snapshot.campaigns[0].chapter), 9);
    assert.equal(await page.locator("dialog[open]").count(), 0, "a refused claim shows no celebration");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("guardian phases: historical server has no invented effort condition", async () => {
  const { page, context, erreurs } = await visiteur({ chapter: 9, target: 3, evidence: { days: 2 } });
  try {
    assert.match(await texte(mission(page)), /Encore 1 jour de sport pour la balise 9\./);
    assert.equal(await barre(page).count(), 0);
    await page.locator('[data-balise="9"]').click();
    assert.equal(await feuille(page).locator("[data-conditions]").count(), 0);
    assert.doesNotMatch(await texte(feuille(page)), /effort|150|NaN|undefined/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("valley story: the current chapter evidence drives the mission and an account change removes it", async () => {
  const { page, context, erreurs } = await visiteur({ chapter: 2, target: 2, evidence: { days: 1, effort: 20 } });
  try {
    assert.match(await texte(mission(page)), /Le pont des possibles.*Encore 1 jour de sport pour la balise 2\./);
    assert.equal(await mission(page).getByRole("img", { name: /1 jour sur 2/ }).count(), 1);
    await changerDeCompte(page, "00000000-0000-4000-8000-0000000000ff");
    await page.waitForFunction(() => !document.querySelector("[data-balise]"));
    assert.doesNotMatch(await texte(mission(page)), /pont|balise 2/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("stories and guardians exist in every world, not only the first valley", async () => {
  for (const [id, etape, nom] of [["aube", /Le pont des possibles/, /Le Veilleur de pierre/], ["marees", /Le phare des unités/, /La Gardienne des courants/], ["forge", /La balance juste/, /L’Artisan de braise/], ["aurores", /L’atlas personnel/, /La Sentinelle du ciel/]]) {
    let f = await visiteur({ id, chapter: 2, target: 2, evidence: { days: 1, effort: 20 } });
    try {
      assert.match(await texte(mission(f.page)), etape, id);
      await f.page.locator('[data-balise="2"]').click();
      assert.ok((await texte(feuille(f.page).locator(".t-texte").first())).length > 20, `${id}: the chapter tells its story`);
      assert.deepEqual(f.erreurs, []);
    } finally { await f.context.close(); }
    f = await visiteur({ ...gardien, id });
    try {
      assert.match(await texte(mission(f.page)), nom, id);
      assert.equal(await mission(f.page).locator("img").getAttribute("src"), `/assets/renaissance/guardian-${id}-s.webp`);
      assert.deepEqual(f.erreurs, []);
    } finally { await f.context.close(); }
  }
});
test("guardian phases: the real discovery engine confirms the final chapter and stores its unique badge", async () => {
  const { page, context, erreurs } = await ouvrir(null, "/adventure", { width: 360 });
  try {
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
    await page.evaluate(async () => {
      const id = window.state.user.id, jour = (n) => new Date(Date.now() - n * 864e5).toISOString();
      localStorage.setItem("titan_adventure_v1:" + id, JSON.stringify({ owner: id, revision: 1, selected_world: "aube", rewards: [], campaigns: [{ id: "aube", chapter: 9, route: "rhythm", started_at: jour(5) }] }));
      window.state.history = [3, 2, 1].map(n => ({ id: "g" + n, sport: "running", val: 5, unit: "km", date: jour(n), created_at: jour(n), details: { duration: 50, bio: { rpe: 5 } } }));
      await window.TitanAdventure.refresh({ force: true });
    });
    // Trois jours et 150 minutes : la balise s'allume seule, une fois.
    await page.waitForFunction(() => window.TitanAdventure.snapshot.campaigns.find(c => c.id === "aube").chapter === 10);
    const moment = page.locator("dialog[open]");
    await moment.waitFor();
    await moment.getByRole("button", { name: "Continuer", exact: true }).click();
    await refermee(page);
    assert.equal(await mission(page).getAttribute("data-mission"), "fini");
    await page.evaluate(() => window.TitanAdventure.refresh({ force: true }));
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("titan_adventure_v1:" + window.state.user.id)).rewards.filter(r => r.world === "aube" && r.chapter === 9).length), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("the list of worlds shows every started one with its beacons; nothing on the Aventure screen blames or counts down", async () => {
  const { page, context, erreurs } = await visiteur([{ chapter: 3, target: 2, evidence: { days: 1, effort: 10 } }, { id: "forge", chapter: 1, target: 2, evidence: { days: 0 } }]);
  const culpabilise = /(perdu|expire|compte à rebours|série brisée|plus que \d+ ?h)/i;
  try {
    assert.doesNotMatch(await texte(page.locator("main")), culpabilise);
    await page.locator('[data-ouvrir="mondes"]').click();
    const lignes = (await feuille(page).locator("[data-etat]").evaluateAll(l => l.map(x => [x.dataset.monde, x.dataset.etat, x.innerText.replace(/\s+/g, " ").trim()])));
    assert.deepEqual(lignes, [["aube", "encours", "La vallée de l’Aube 2 sur 9"], ["forge", "encours", "Les forges d’Obsidienne 0 sur 9"], ["marees", "avenir", "L’archipel des Marées À découvrir"], ["aurores", "avenir", "La citadelle des Aurores À découvrir"]]);
    await page.keyboard.press("Escape");
    await refermee(page);
    await page.locator('[data-ouvrir="quetes"]').click();
    assert.doesNotMatch(await texte(feuille(page)), culpabilise);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
