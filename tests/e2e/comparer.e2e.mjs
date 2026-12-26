// L4 — Comparer deux versions d'un programme (PLA-01), dernière étape de l'éditeur. Reprend les protections de block-scenario : une
// comparaison ne change rien au planning avant « Choisir » ; choisir ne touche que les semaines à venir ; annuler rend le planning
// d'avant ; le carnet ne change jamais ; une annulation faite sur le téléphone se lit ici. Cas communs : block-scenario-v176.json.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { carnetLocal, ecranProgramme, feuille, fermee, jusqua, plat, texte } from "./_carnet.mjs";
const require = createRequire(import.meta.url);
for (const m of ["format.js", "../training-store.js", "sports-catalog.js", "sports.js"]) require(`../../js/core/${m}`);
globalThis.TitanSports.ensure();
const W = require("../../js/core/week-plan.js"), B = require("../../js/core/training-block.js"), S = require("../../js/core/block-scenario.js"), { replay } = require("../../tools/block-scenario/replay.cjs");
const lire = (nom) => JSON.parse(readFileSync(new URL(`../fixtures/${nom}`, import.meta.url), "utf8"));
const JEU = lire("block-scenario-v176.json"), ATTENDU = lire("block-scenario-v176.expected.json");
const cas = (debut) => JEU.cases.find((c) => c.name.startsWith(debut));
const etat = (debut) => replay(W, B, S, JEU, cas(debut)), attendu = (debut) => ATTENDU.cases[cas(debut).name];
const midi = (jour) => `${jour}T11:00:00.000Z`, ID = "velo-badminton";
const { ouvrir } = carnetLocal();
async function ouvrirCas(chemin, { schedule, journal, now }) { const o = await ouvrir("/prevoir", { now }); await ecranProgramme(o.page, chemin, { logs: journal, schedule }); return o; }
const tout = (page) => page.evaluate(() => JSON.stringify({ s: window.state.user.schedule, h: window.state.history }));
const calendrier = (page, today) => page.evaluate(({ weeks, today }) => {
  const W = window.TitanWeekPlan, out = {};
  for (const m of weeks) out[m] = W.reference(window.state.user.schedule, m, { current: W.weekOf(today) }).days.map((d) => (d ? `${d.sport}:${d.minutes ?? "?"}` : null));
  return out;
}, { weeks: JEU.weeks, today });
const programme = (page) => page.evaluate(() => { const { scenarios, ...reste } = window.state.user.schedule; return JSON.stringify(reste); });
const lignes = (page) => page.locator(".pr-tableau tr").evaluateAll((l) => l.map((r) => [...r.children].map((c) => c.textContent.replace(/\s+/g, " ").trim())));

test("PLA-01 : deux versions côte à côte, sport par sport, dans la largeur du téléphone ; les mêmes nombres que le jeu commun", async () => {
  const r = etat("1 —"), { page, context, erreurs } = await ouvrirCas(`/prevoir?comparer=${ID}`, { ...r, now: midi("2026-11-24") });
  try {
    const t = await lignes(page), ligne = (nom) => t.find((x) => x[0] === nom);
    assert.deepEqual(t[0], ["", "Actuel", "Deux sorties longues", "Une longue et une courte"]);
    assert.deepEqual(ligne("Vélo"), ["Vélo", "12 h", "24 h", "12 h 30"]);
    assert.equal(ligne("Badminton")[2], "Aucune");
    assert.equal(ligne("Jours libres")[3], "18");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne dépasse en largeur");
    const { words, ...reste } = attendu("1 —").compare[0];
    assert.deepEqual(await page.evaluate((id) => window.TitanBlockScenario.snapshot(window.TitanData.scenarioCompare(id)), ID).then((x) => JSON.parse(JSON.stringify(x))), reste);
    // La semaine en pause et les jours pris se lisent sur leur rangée.
    assert.match(await texte(page.locator('[data-semaine="3"]')), /Semaine du 21 décembre.*pause/i);
    assert.match(await texte(page.locator('[data-semaine="2"]')), /2 jours pris/);
    assert.match(await texte(page.locator('[data-etape="m100"]')), /Sortie de 100 km.*7 décembre/);
    await page.getByRole("tab", { name: "Une longue et une courte" }).tap();
    assert.match(await jusqua(page.locator('[data-etape="m100"]'), /14 décembre/), /14 décembre/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-01 : créer et régler deux versions ne change rien au planning", async () => {
  const r = etat("0 —"), { page, context, erreurs } = await ouvrirCas("/prevoir?comparer=nouveau&de=cyclo-100", { ...r, now: midi("2026-11-24") });
  try {
    const avant = await tout(page), prog = await programme(page), cal = await calendrier(page, "2026-11-24");
    await page.locator("#cp-a").fill("Deux sorties longues");
    await page.locator("#cp-b").fill("Une longue et une courte");
    await page.locator("#cp-debut").fill("2026-11-02");
    await page.locator("[data-commencer]").tap();
    assert.equal(await page.locator("#cp-debut").getAttribute("aria-invalid"), "true", "une date passée se refuse");
    assert.equal(await tout(page), avant);
    await page.locator("#cp-debut").fill("2026-11-30");
    await page.locator('[data-duree] [data-choix="4"]').tap();
    await page.locator("[data-commencer]").tap();
    await page.locator(".pr-tableau").waitFor();
    assert.equal(await page.locator("[data-choisir]").isDisabled(), true, "pareille au planning : rien à choisir");
    const regler = async (jour, { sport = "", minutes = 0, toutes = true, retirer = false }) => {
      if (toutes && !(await feuille(page).locator("[data-toutes]").isChecked())) await feuille(page).locator("[data-toutes]").setChecked(true, { force: true });
      await feuille(page).locator(`[data-jour="${jour}"]`).tap();
      if (retirer) { await feuille(page).locator("[data-retirer]").tap(); return; }
      if (sport) await feuille(page).getByRole("radio", { name: sport, exact: true }).tap();
      if (!(await feuille(page).locator("#pv-minutes").count())) await feuille(page).getByRole("button", { name: "Autre", exact: true }).tap();
      await feuille(page).locator("#pv-minutes").fill(String(minutes));
      await feuille(page).locator("[data-poser]").tap();
      await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
    };
    // A : mercredi 2 h 30 et samedi 3 h 30 de vélo, jeudi libre, chaque semaine.
    await page.locator('[data-semaine="0"]').tap();
    await regler(2, { sport: "Vélo", minutes: 150 });
    await regler(3, { retirer: true });
    await regler(5, { minutes: 210 });
    await feuille(page).locator("[data-fermer]").first().tap();
    await fermee(page);
    await page.locator('[data-etape="m100"]').tap();
    await page.getByRole("radio", { name: "Semaine du 7 décembre" }).tap();
    await fermee(page);
    // B : une courte le mercredi, la longue le samedi.
    await page.getByRole("tab", { name: "Une longue et une courte" }).tap();
    await page.locator('[data-semaine="0"]').tap();
    await regler(2, { sport: "Vélo", minutes: 60 });
    await regler(5, { minutes: 210 });
    await feuille(page).locator("[data-fermer]").first().tap();
    await fermee(page);
    // La semaine du 21 décembre est une pause ; « Adapter » y fait tenir la version B.
    await page.locator('[data-semaine="3"]').tap();
    await feuille(page).locator("[data-pris]").tap();
    await feuille(page).locator("[data-pause]").setChecked(true, { force: true });
    await feuille(page).locator("[data-valider]").tap();
    await fermee(page);
    await page.locator("[data-adapter]").tap();
    const id = await page.evaluate(() => Object.keys(window.state.user.schedule.scenarios)[0]);
    await page.waitForFunction((x) => window.state.user.schedule.scenarios[x].variants.b.weeks[3].days.every((d) => !d), id);
    const sc = await page.evaluate((x) => window.state.user.schedule.scenarios[x], id), jours = (v) => v.weeks.map((w) => w.days.map((x) => (x ? `${x.sport}:${x.minutes}` : null))), veut = etat("1 —").schedule.scenarios[ID];
    assert.deepEqual(jours(sc.variants.a), jours(veut.variants.a));
    assert.deepEqual(jours(sc.variants.b).slice(0, 2), jours(veut.variants.b).slice(0, 2));
    assert.equal(sc.variants.a.place.m100, 1);
    assert.equal(await programme(page), prog, "le programme, la répétition et les choix sont intacts");
    assert.deepEqual(await calendrier(page, "2026-11-24"), cal);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("choisir une version : une semaine à venir, l'aperçu, « Annuler » n'écrit rien ; puis seules ces semaines changent", async () => {
  const r = etat("1 —"), { page, context, erreurs } = await ouvrirCas(`/prevoir?comparer=${ID}`, { ...r, now: midi("2026-11-24") });
  try {
    const avant = await tout(page);
    assert.deepEqual(await calendrier(page, "2026-11-24"), attendu("0 —").calendar);
    await page.getByRole("tab", { name: "Une longue et une courte" }).tap();
    const choisir = async () => {
      await page.locator('[data-choisir="b"]').tap();
      const premier = page.getByRole("radio").filter({ hasText: /30\snovembre/ });
      await premier.waitFor();
      assert.equal(await page.getByRole("radio").filter({ hasText: /23\snovembre/ }).count(), 0, "la semaine en cours ne se choisit pas");
      await premier.tap();
      await feuille(page).locator('[data-reponse="oui"]').waitFor();
    };
    await choisir();
    assert.match(await texte(feuille(page)), /4 semaines changent à partir du 30 novembre/);
    await feuille(page).locator('[data-reponse="non"]').tap();
    await fermee(page);
    assert.equal(await tout(page), avant);
    await choisir();
    await feuille(page).locator('[data-reponse="oui"]').tap();
    await fermee(page);
    assert.deepEqual(await calendrier(page, "2026-11-24"), attendu("3 —").calendar);
    assert.deepEqual(JSON.parse(await tout(page)).h, JSON.parse(avant).h);
    assert.match(await jusqua(page.locator(".cp-choix"), /30 novembre/), /Une longue et une courte.*30 novembre/);
    assert.deepEqual(await page.evaluate(() => window.TitanWeekPlan.snapshot(window.TitanData.weekPlan("2026-11-30")).reference.days), [null, "bouldering", "cycling", "badminton", null, "cycling", null]);
    assert.equal(await page.locator("button[data-semaine]").count(), 0, "choisie, elle ne se règle plus");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("annuler le choix : le planning d'avant revient semaine par semaine, et les séances restent", async () => {
  const r = etat("3 —"), { page, context, erreurs } = await ouvrirCas(`/prevoir?comparer=${ID}`, { ...r, now: midi("2026-11-26") });
  try {
    const avant = JSON.parse(await tout(page));
    await page.locator("[data-annuler]").tap();
    await feuille(page).locator('[data-reponse="oui"]').tap();
    await fermee(page);
    assert.deepEqual(await calendrier(page, "2026-11-26"), attendu("4 bis").calendar);
    assert.deepEqual(JSON.parse(await tout(page)).h, avant.h);
    const lues = await page.evaluate(() => ["2026-11-30", "2026-12-07"].map((w) => { const s = window.TitanWeekPlan.snapshot(window.TitanData.weekPlan(w)); return { days: s.reference.days, occurrences: s.occurrences, summary: s.summary }; }));
    assert.deepEqual(lues, attendu("4 bis").weeks.map((s) => ({ days: s.reference.days, occurrences: s.occurrences, summary: s.summary })));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la semaine remplie par la version choisie le dit dans le Planning, avec ce qui a été fait", async () => {
  const r = etat("6 —"), { page, context, erreurs } = await ouvrir("/prevoir", { now: "2026-12-06T17:00:00.000Z", logs: r.journal, schedule: r.schedule });
  try {
    const suivi = page.locator("[data-suivi]");
    assert.match(await jusqua(suivi, /Une longue et une courte/), /Une longue et une courte/);
    assert.equal(await suivi.getAttribute("href"), `/prevoir?comparer=${ID}`);
    assert.match(await texte(page.locator(".pl-barre")), /4 faites/);
    assert.equal(await page.locator("[data-manquee]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une annulation faite sur le téléphone se lit sur le site", async () => {
  const r = etat("11 —"), { page, context, erreurs } = await ouvrirCas(`/prevoir?comparer=${ID}`, { journal: r.journal, schedule: r.other.schedule, now: midi("2026-11-25") });
  try {
    assert.equal(await page.locator("[data-annuler]").count(), 0);
    assert.equal(plat(await page.locator(".cp-choix .t-ligne").innerText()), "Choix annulé");
    assert.deepEqual(await calendrier(page, "2026-11-25"), attendu("11 —").calendar);
    assert.deepEqual(await calendrier(page, "2026-11-25"), attendu("0 —").calendar);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
