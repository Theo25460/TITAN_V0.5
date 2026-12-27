// F6 : « est-ce que je progresse ? », sport par sport. Compte de démonstration, huit sports inventés, réseau coupé, horloge du serveur simulé.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { RESULTAT } from "./_seance.mjs";
import { demarrer, feuille, ouvrir, plat, releve } from "./_progres.mjs";
demarrer();
const { avecReperes, journal } = createRequire(import.meta.url)("../fixtures/reperes.cjs");
const NOW = new Date("2026-12-24T12:00:00+01:00");
const compte = (chemin, { faire = (d) => avecReperes(d, NOW), ...o } = {}) => ouvrir("regulier", chemin, { now: NOW, ...o, changer: faire });
const texteDe = async (loc) => plat(await loc.innerText());
const REPERE = '[data-reponse-id="repere"]';

const DITS = {
  golf: /Tu progresses : 96 coups, contre 103 avant Coups, 18 trous\./,
  plank: /Tu progresses : 80 s, contre 65 avant Planche, plus longue tenue\./,
  tennis: /Tu gagnes plus : 4 victoires sur 5, contre 1 avant/,
  archery: /Stable : 7,6 points Moyenne par flèche, 30 m, arc nu\./,
  rowing_machine: /2:00 \/500 m ces derniers temps, contre 1:55 avant Allure, 2 000 m\./,
  football: /Tes 5 derniers matchs : 1 nul, 4 défaites Les 5 d’avant : 4 victoires, 1 nul\./,
  shooting: /Encore 5 séances comparables pour savoir si tu progresses Score, 60 tirs, 10 m, debout\. Déjà 3 notées ainsi\./,
  disc_golf: /Pas encore de quoi comparer À noter la prochaine fois : coups \/ lancers\./,
};

test("huit sports, huit réponses : la première de l'écran, en mots simples, sans rien qui dépasse de 320 à 1 440 px", async () => {
  const { page, context, erreurs, aller } = await compte("/stats?sport=golf");
  try {
    for (const [sport, dit] of Object.entries(DITS)) {
      await aller(`/stats?sport=${sport}`);
      const premiere = page.locator("[data-reponse-id]").first();
      assert.equal(await premiere.getAttribute("data-reponse-id"), "repere", sport);
      const lu = await texteDe(premiere);
      if (process.env.LISTE) console.log(sport, lu);
      assert.match(lu, dit, sport);
      assert.doesNotMatch(lu, /undefined|NaN|\{\w+\}|repere\.|blessure|médecin|force-toi/i, sport);
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        const r = await releve(page);
        assert.equal(r.large, 0, `${sport}, ${width} px : rien ne déborde`);
        assert.deepEqual(r.petites, [], `${sport}, ${width} px`);
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("golf : les valeurs se lisent, la courbe monte quand les coups baissent, et le record est la meilleure carte", async () => {
  const { page, context, erreurs, aller } = await compte("/stats?sport=golf");
  try {
    await page.locator(`${REPERE} [data-valeurs="repere"]`).click();
    assert.match(await texteDe(feuille(page)), /93 coups/);
    await page.keyboard.press("Escape");
    await aller("/records?sport=golf");
    const records = await texteDe(page.locator("main"));
    assert.match(records, /Moins de coups, 18 trous/);
    assert.match(records, /93 ?coups/);
    assert.match(records, /−2 coups/, "le gain d'un golf porte un moins");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("tennis et football : cinq résultats, chacun a son mot et sa date, jamais la couleur seule", async () => {
  const { page, context, erreurs, aller } = await compte("/stats?sport=tennis");
  try {
    for (const [sport, lettres] of [["tennis", "VVDVV"], ["football", "DDNDD"]]) {
      await aller(`/stats?sport=${sport}`);
      const cases = page.locator(`${REPERE} .bilan li`);
      assert.equal(await cases.count(), 5, sport);
      const lus = (await cases.allInnerTexts()).map(plat);
      assert.equal(lus.map((x) => x.match(/\b[VND]\b/)?.[0] || "?").join(""), lettres, `${sport} : ${lus.join(" | ")}`);
      const dits = await cases.evaluateAll((l) => l.map((e) => e.textContent + " " + (e.getAttribute("aria-label") || "")));
      for (const d of dits) assert.match(d, /Victoire|Nul|Défaite/);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("rien pour le parachutisme ; et neuf trous ne se comparent pas à dix-huit", async () => {
  const autre = (d) => {
    avecReperes(d, NOW);
    const neuf = journal("golf", NOW, { faire: (strokes) => ({ holes: 9, strokes }), valeurs: [45, 44, 46, 45] }).map((l, k) => ({ ...l, id: `10000000-0000-4000-8000-00000000000${k}`, client_event_id: `10000000-0000-4000-8000-00000000000${k}` }));
    const saut = { ...structuredClone(d.history.find((l) => l.sport === "disc_golf")), id: "20000000-0000-4000-8000-000000000001", client_event_id: "20000000-0000-4000-8000-000000000001", sport: "skydiving" };
    saut.details.extras = { flights: 4, max_altitude_m: 4000 };
    const chute = (k) => ({ ...saut, id: `20000000-0000-4000-8000-00000000000${k}`, client_event_id: `20000000-0000-4000-8000-00000000000${k}`, date: new Date(NOW.getTime() - k * 5 * 86400000).toISOString() });
    d.history = [...neuf, ...[1, 2, 3, 4, 5].map(chute), ...d.history].sort((a, b) => (a.date < b.date ? 1 : -1));
  };
  const { page, context, erreurs, aller } = await compte("/stats?sport=skydiving", { faire: autre });
  try {
    assert.equal(await page.locator(REPERE).count(), 0);
    assert.doesNotMatch(await texteDe(page.locator("main")), /progresses|de quoi comparer|séances comparables/i);
    await aller("/stats?sport=golf");
    assert.match(await texteDe(page.locator(REPERE)), /^Tu progresses : 96 coups, contre 103 avant Coups, 18 trous\./, "quatre parties de neuf trous n'y changent rien");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("noter un match nul au football, puis un rameur à la seconde : deux gestes, et la séance garde ce qui se compare", async () => {
  const { page, context, erreurs, aller } = await compte("/training?sport=football");
  const derniere = () => page.evaluate(() => { const l = window.state.history.reduce((a, b) => (new Date(b.date) > new Date(a.date) ? b : a)); return { sport: l.sport, minutes: l.details.duration, extras: l.details.extras }; });
  try {
    await page.locator(".saisie").waitFor();
    await page.locator('[data-k="durH"]').fill("1");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-pick="extras.match_result"][data-v="Nul"]').click();
    await page.locator('[data-k="extras.score_for"]').fill("2");
    await page.locator('[data-k="extras.score_against"]').fill("2");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    assert.deepEqual(await derniere(), { sport: "football", minutes: 90, extras: { match_result: "Nul", score_for: 2, score_against: 2 } });
    await aller("/training?sport=rowing_machine");
    await page.locator(".saisie").waitFor();
    await page.locator('[data-k="durM"]').fill("7");
    await page.locator('[data-k="durS"]').fill("30");
    if (!await page.locator('[data-k="extras.distance_m"]').count()) await page.locator('.puce[data-ajouter="distance_m"]').click();
    await page.locator('[data-k="extras.distance_m"]').fill("2000");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    const rame = await derniere();
    assert.deepEqual([rame.sport, rame.minutes, rame.extras.distance_m], ["rowing_machine", 7.5, 2000]);
    assert.match(await texteDe(page.locator(RESULTAT)), /Meilleur temps, 2.000 m/i, "7 min 30, plus vite que les dix autres : une vraie progression");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
