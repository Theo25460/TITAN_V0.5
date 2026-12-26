// F2 : ce que je saisis se voit. De la saisie au résultat, dans la vraie page ; compte de démonstration, aucun hôte externe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { carnetLocal, jusqua, plat, texte } from "./_carnet.mjs";
import { ajouter, RESULTAT } from "./_seance.mjs";
const { ouvrir } = carnetLocal();
const MIDI = "2026-12-23T18:00:00.000Z";
const seance = (id, sport, jour, unit, val, duration, details = {}) => ({ id, client_event_id: id, sport, unit, val, xp: 0, date: `${jour}T10:00:00.000Z`, syncStatus: "confirmed", details: { duration, ...details } });
async function saisir(sport, champs, o = {}) {
  const vue = await ouvrir(`/training?sport=${sport}`, { now: MIDI, ...o }), { page } = vue;
  await page.locator(".saisie").waitFor();
  for (const [k, v] of Object.entries(champs)) {
    const champ = page.locator(`[data-k="${k}"]`);
    if (!(await champ.count())) await ajouter(page, k.replace("extras.", ""));
    await champ.fill(v);
  }
  return vue;
}
const enregistrer = (page) => page.locator('[data-act="save"]').click();
const lire = async (page) => { await page.locator(RESULTAT).waitFor(); return texte(page.locator(RESULTAT)); };
const vus = (page, valeurs) => page.evaluate((v) => v.map((id) => document.querySelectorAll(`[data-k="extras.${id}"], [data-ajouter="${id}"], [data-ajout="${id}"]`).length), valeurs);

test("un tennis gagné 2 sets à 1 le dit dans le résultat, sur téléphone et sur ordinateur, sans défiler", async () => {
  for (const [width, height] of [[360, 740], [1440, 900]]) {
    const { page, context, erreurs } = await saisir("tennis", { durH: "1", durM: "15", "extras.sets_won": "2", "extras.sets_lost": "1" }, { width, height });
    try {
      await page.locator('[data-pick="extras.match_result"][data-v="Victoire"]').click();
      await enregistrer(page);
      const dit = await lire(page);
      assert.match(dit, /1 h 15/);
      assert.match(dit, /Résultat Victoire|Victoire Résultat/);
      assert.match(dit, /Sets 2 à 1|2 à 1 Sets/);
      const depasse = await page.locator(RESULTAT).evaluate((d) => {
        const limite = innerWidth + 0.5, hors = [...d.querySelectorAll("*")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.left < -0.5 || r.right > limite || r.bottom > innerHeight + 0.5); });
        return hors.map((e) => e.className || e.tagName);
      });
      assert.deepEqual(depasse, [], `rien ne dépasse à ${width} px`);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("un triathlon dont les parties ne font pas le total demande quelle distance garder", async () => {
  const { page, context, erreurs } = await saisir("triathlon", { distance: "51,5", durH: "2", durM: "40", "extras.swim_m": "1500", "extras.bike_km": "20", "extras.run_km": "10" });
  try {
    const question = page.locator("dialog[open]").filter({ hasText: "Quelle distance garder" });
    await enregistrer(page);
    await question.waitFor();
    assert.match(await texte(question), /Tes parties font 31,5 km, ta distance 51,5 km\./);
    await question.getByRole("button", { name: "Revoir la séance" }).click();
    await question.waitFor({ state: "detached" });
    assert.equal(await page.locator(RESULTAT).count(), 0, "rien n'est enregistré");
    assert.equal(await page.locator('[data-k="distance"]').inputValue(), "51,5", "la saisie reste comme elle était");
    await enregistrer(page);
    await question.getByRole("button", { name: /Garder 31,5/ }).click();
    const dit = await lire(page);
    assert.match(dit, /31,5\s?km/);
    assert.ok(dit.indexOf("Distance nagée") < dit.indexOf("Distance à vélo") && dit.indexOf("Distance à vélo") < dit.indexOf("Distance courue"), dit);
    assert.deepEqual(await page.evaluate(() => [window.state.history.length, window.state.history[0].val]), [1, 31.5]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("garder le total d'un triathlon l'enregistre tel quel, et la question ne revient pas", async () => {
  const { page, context } = await saisir("triathlon", { distance: "51,5", durH: "2", durM: "40", "extras.swim_m": "1500", "extras.bike_km": "20", "extras.run_km": "10" });
  try {
    await enregistrer(page);
    await page.getByRole("button", { name: /Garder 51,5/ }).click();
    assert.match(await lire(page), /51,5\s?km/);
    assert.deepEqual(await page.evaluate(() => [window.state.history.length, window.state.history[0].val]), [1, 51.5]);
  } finally { await context.close(); }
});

test("chaque sport demande ce qui le mesure : eau libre, course à pied, marche du fermier", async () => {
  const { page, context } = await saisir("open_water_swimming", {});
  try {
    const bassin = () => page.locator('[data-pick="pool"][aria-checked="true"], [data-pick="pool"][aria-pressed="true"]').getAttribute("data-v");
    assert.equal(await bassin(), "open", "en eau libre, aucun bassin n'est coché");
    const aller = async (sport) => { await page.goto(new URL(`/training?sport=${sport}`, page.url()).href); await page.locator(".saisie").waitFor(); };
    await aller("swimming");
    assert.equal(await bassin(), "25");
    await aller("running");
    await page.locator('.puce[data-ajouter="elevation"]').click();
    await page.locator('[data-k="elevation"]').fill("180");
    await page.locator('[data-k="distance"]').fill("12");
    await page.locator('[data-k="durM"]').fill("58");
    await enregistrer(page);
    assert.match(await lire(page), /180\s?m/, "le dénivelé noté à la main se voit");
    await aller("farmers_walk");
    assert.deepEqual(await vus(page, ["distance_m"]), [0]);
    assert.equal(await page.getByLabel(/^Distance/).getAttribute("data-k"), "value", "le grand champ porte le nom que le résultat lui donne");
  } finally { await context.close(); }
});

test("aucun champ « Elite » n'est proposé, même derrière « Autre »", async () => {
  const { page, context } = await saisir("tennis", {});
  try {
    await page.locator('[data-ajouter=""]').click();
    const feuille = page.locator("dialog.feuille[open]");
    await feuille.waitFor();
    assert.doesNotMatch(await texte(feuille), /elite|élite/i);
    assert.ok((await feuille.locator("[data-ajout], [data-ajouter]").count()) > 0, "les autres mesures restent proposées");
  } finally { await context.close(); }
});

test("un 1 500 m plus rapide est un record, dit dans le résultat et dans les records", async () => {
  const avant = [seance("n1", "swimming", "2026-12-10", "m", 1500, 33), seance("n2", "swimming", "2026-12-16", "m", 1500, 34)];
  const { page, context, erreurs } = await saisir("swimming", { meters: "1500", durM: "27", durS: "30" }, { logs: avant });
  try {
    await enregistrer(page);
    assert.match(await lire(page), /Ton record sur 1 500 m : 27 min 30 s, contre 33 min avant\./);
    await page.goto(new URL("/records?sport=swimming", page.url()).href);
    await page.waitForFunction(() => Boolean(window.TitanData?.owner?.()));
    assert.match(await jusqua(page.locator("main"), /1 500 m/), /1 500 m/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("douze séances de 1 500 m font 18 km sur 20 dans l'objectif", async () => {
  const cle = "titan_goals_v1:guest_recette_objectifs", logs = Array.from({ length: 12 }, (_, i) => seance(`n${i}`, "swimming", `2026-12-${String(i + 5).padStart(2, "0")}`, "m", 1500, 33));
  const but = [{ id: "g", user_id: "guest_recette_objectifs", title: "Nager 20 km", metric: "distance", target: 20, sport: "swimming", start_date: "2026-12-01", end_date: "2026-12-31", revision: 1, created_at: "2026-12-01T08:00:00.000Z", updated_at: "2026-12-01T08:00:00.000Z" }];
  const { page, context, erreurs } = await ouvrir("/objectifs", { now: MIDI, logs, avant: (p) => p.addInitScript(({ but, cle }) => {
    localStorage.setItem("titan_guest_device_id_v1", "guest_recette_objectifs");
    localStorage.setItem(cle, JSON.stringify(but));
  }, { but, cle }) });
  try {
    const dit = await jusqua(page.locator("#objectifs"), /18/);
    assert.match(plat(dit), /18 (km )?sur 20|18 ?\/ ?20|18 km/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
