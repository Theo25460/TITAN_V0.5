// L4 — Le programme (PLA-04, PLA-05, PLA-08), dans la vraie page : trois questions le créent, sa page a une rangée par semaine et ses
// étapes, et chaque changement dit ce qu'il va faire avant d'être écrit. Reprend les protections de training-block : « Annuler » n'écrit
// rien, les semaines passées et la semaine en cours gardent leur programme, le carnet ne change jamais, deux appareils se rejoignent.
// Les cas viennent du jeu commun au site et à l'application (tests/fixtures/training-block-v174.json).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { carnetLocal, ecranProgramme, feuille, fermee, focus, jusqua, plat, texte } from "./_carnet.mjs";
const require = createRequire(import.meta.url);
for (const m of ["format.js", "../training-store.js", "sports-catalog.js", "sports.js"]) require(`../../js/core/${m}`);
globalThis.TitanSports.ensure();
const W = require("../../js/core/week-plan.js"), B = require("../../js/core/training-block.js"), { replay } = require("../../tools/training-block/replay.cjs");
const lire = (nom) => JSON.parse(readFileSync(new URL(`../fixtures/${nom}`, import.meta.url), "utf8"));
const JEU = lire("training-block-v174.json"), ATTENDU = lire("training-block-v174.expected.json");
const cas = (debut) => JEU.cases.find((c) => c.name.startsWith(debut));
const etat = (debut) => replay(W, B, JEU, cas(debut));
const attendu = (debut, id = "gravel-90") => { const { words, conflict, log, signature, ...reste } = ATTENDU.cases[cas(debut).name].blocks.find((b) => b.id === id); return reste; };
const midi = (jour) => `${jour}T11:00:00.000Z`;
const { ouvrir } = carnetLocal();
const page174 = "/prevoir?programme=gravel-90";
const aller = (page, chemin, r) => ecranProgramme(page, chemin, { logs: r.journal, schedule: r.schedule, pauses: r.pauses });
async function ouvrirCas(chemin, debut, now) { const res = etat(debut), o = await ouvrir("/prevoir", { now }); await aller(o.page, chemin, res); return { ...o, res }; }
const tout = (page) => page.evaluate(() => JSON.stringify({ s: window.state.user.schedule, p: window.state.user.cadencePauses, h: window.state.history }));
/** La semaine telle que les modules de la page la lisent, pour la comparer avant et après. */
const semaineLue = (page, w) => page.evaluate((x) => JSON.stringify(window.TitanWeekPlan.snapshot(window.TitanData.weekPlan(x))), w);
const vueLue = async (page, id = "gravel-90") => { const { log, signature, ...reste } = await page.evaluate((x) => window.TitanTrainingBlock.snapshot(window.TitanData.blocks().find((b) => b.id === x)), id); return reste; };
const semaine = (page, i) => page.locator(`[data-semaine="${i}"]`);
const oui = (page) => feuille(page).locator('[data-reponse="oui"]');
const non = (page) => feuille(page).locator('[data-reponse="non"]');

test("PLA-05 : trois questions, une seule page, et le programme existe ; rien n'est écrit avant le bouton", async () => {
  const { page, context, erreurs } = await ouvrir("/prevoir?programme=nouveau", { now: "2026-11-01T17:00:00.000Z", schedule: JEU.type });
  try {
    await page.locator("[data-creer]").waitFor();
    assert.deepEqual(await page.locator(".pr-question h2").allInnerTexts().then((x) => x.map(plat)), ["Quel sport ?", "Pour quand ?", "Combien de fois par semaine ?"]);
    const avant = await tout(page);
    let touchers = 0;
    const toucher = async (lieu) => { touchers++; await lieu.tap(); };
    await toucher(page.getByRole("radio", { name: "Course", exact: true }));
    await toucher(page.locator("[data-semaines] [data-choix='4']"));
    await toucher(page.locator("[data-fois] [data-choix='2']"));
    assert.match(await jusqua(page.locator("[data-proposition]"), /4 semaines/), /4 semaines, du 2 novembre au 29 novembre|4 semaines, du 2 au 29 novembre/);
    assert.equal(await tout(page), avant, "choisir n'écrit rien");
    await toucher(page.locator("[data-creer]"));
    assert.equal(touchers, 4);
    await page.locator(".pr-tete").waitFor();
    const s = (await page.evaluate(() => window.state.user.schedule)), id = Object.keys(s.blocks)[0], plan = Object.values(s.blocks[id].layouts)[0];
    assert.equal(new URL(page.url()).search, `?programme=${id}`);
    assert.equal(plan.start, "2026-11-02");
    assert.equal(plan.weeks.length, 4);
    // La semaine déjà en place (bloc le mardi, vélo le samedi) reste, la course s'ajoute deux fois.
    assert.ok(plan.weeks.every((w) => w.days[1]?.sport === "bouldering" && w.days.filter((d) => d?.sport === "running").length === 2));
    assert.equal(await focus(page.locator("h1")), true, "le clavier est sur le titre du programme");
    assert.match(await texte(page.locator(".pr-tete")), /Commence le 2 novembre/);
    assert.equal(await page.locator("[data-semaine]").count(), 4);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-05 : une date trop proche se dit et ferme le bouton ; un but chiffré donne des étapes", async () => {
  const { page, context, erreurs } = await ouvrir("/prevoir?programme=nouveau", { now: "2026-11-01T17:00:00.000Z" });
  try {
    await page.locator("#pr-date").fill("2026-11-04");
    assert.match(await jusqua(page.locator("[data-proposition]"), /deux semaines/), /Choisis une date dans deux semaines au moins/);
    assert.equal(await page.locator("[data-creer]").isDisabled(), true);
    await page.locator("#pr-date").fill("2026-12-13");
    await page.waitForFunction(() => !document.querySelector("[data-creer]").disabled);
    assert.equal(await focus(page.locator("#pr-date")), true, "le champ garde sa place pendant la frappe");
    await page.getByRole("radio", { name: "Course", exact: true }).tap();
    await page.locator("[data-regler]").tap();
    await feuille(page).getByRole("radio", { name: "Distance", exact: true }).tap();
    await feuille(page).locator("[data-valider]").tap();
    assert.equal(await feuille(page).locator("#pr-valeur").getAttribute("aria-invalid"), "true", "un but sans nombre se refuse");
    await feuille(page).locator("#pr-valeur").fill("15");
    await feuille(page).locator("#pr-nom").fill("Mes 15 km");
    await feuille(page).locator("[data-valider]").tap();
    await fermee(page);
    await page.locator("[data-creer]").tap();
    await page.locator(".pr-tete").waitFor();
    assert.equal(await texte(page.locator("h1")), "Mes 15 km");
    assert.match(await texte(page.locator(".pr-but")), /15 km, le 13 décembre/);
    assert.ok(await page.locator("[data-etape-id]").count() >= 1, "des étapes mènent au but");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-04 : un programme prêt à l'emploi se crée en deux touchers depuis le Planning vide", async () => {
  const { page, context, erreurs } = await ouvrir("/prevoir", { now: "2026-11-01T17:00:00.000Z" });
  try {
    await page.locator('[data-modele="reprise"]').tap();
    await page.locator("[data-creer]").waitFor();
    await page.locator("[data-creer]").tap();
    await page.locator(".pr-tete").waitFor();
    assert.equal(await page.locator("[data-semaine]").count(), 4);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans aucun programme, la page propose d'en créer un ; sur ordinateur, son bouton ne barre pas l'écran", async () => {
  for (const [width, plein] of [[390, true], [1280, false]]) {
    const { page, context, erreurs } = await ouvrir("/prevoir?programmes", { width, height: 900 });
    try {
      const bouton = page.locator('main .vide a[href="/prevoir?programme=nouveau"]');
      await bouton.waitFor();
      const { width: large } = await bouton.boundingBox();
      assert.equal(large > 300, plein, `${width} px : ${large} px`);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("reporter une semaine : l'aperçu d'abord, « Annuler » n'écrit rien ; ensuite, le passé et la semaine en cours sont intacts", async () => {
  const { page, context, erreurs, res } = await ouvrirCas(page174, "3 bis", midi("2026-11-24"));
  try {
    const closes = {};
    for (const w of ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"]) closes[w] = await semaineLue(page, w);
    const avant = await tout(page);
    // Une semaine commencée ouvre le Planning ; une semaine à venir se change.
    assert.match(await semaine(page, 3).getAttribute("href"), /^\/prevoir\?vue=semaine/);
    assert.equal(await semaine(page, 4).evaluate((e) => e.tagName), "BUTTON");
    const reporter = async () => { await semaine(page, 4).tap(); await feuille(page).locator("[data-reporter]").tap(); await feuille(page).getByRole("heading", { name: "Reporter d’une semaine" }).waitFor(); };
    await reporter();
    const dit = await texte(feuille(page));
    assert.match(dit, /semaines changent à partir du 30 novembre/);
    assert.match(dit, /1 étape change de semaine/);
    assert.match(dit, /Le programme finit après ta date/);
    assert.match(dit, /Tes semaines de pause ne bougent pas/);
    await non(page).tap();
    await fermee(page);
    assert.equal(await tout(page), avant);
    await reporter();
    await oui(page).tap();
    await fermee(page);
    assert.deepEqual(await vueLue(page), attendu("3 —"), "le même programme que le jeu commun");
    for (const [w, v] of Object.entries(closes)) assert.equal(await semaineLue(page, w), v, `la semaine du ${w} n'a pas changé`);
    assert.deepEqual(JSON.parse(await tout(page)).h, res.journal);
    assert.match(await jusqua(semaine(page, 4), /semaine reprise/), /semaine reprise/);
    assert.match(await texte(page.locator(".pr-tete")), /Semaine 4 sur 7/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une semaine se change jour par jour, ou se copie d'une autre ; l'aperçu précède l'écriture", async () => {
  const { page, context, erreurs } = await ouvrirCas(page174, "1 —", "2026-11-01T18:00:00.000Z");
  try {
    const avant = await tout(page);
    await semaine(page, 3).tap();
    assert.equal(await feuille(page).locator("[data-valider]").isDisabled(), true);
    await feuille(page).locator("[data-copier]").tap();
    await page.getByRole("radio", { name: /^Semaine 2/ }).tap();
    assert.match(await jusqua(feuille(page).locator('[data-jour="5"]'), /3 h 25/), /Gravel, 3 h 25/);
    await feuille(page).locator("[data-valider]").tap();
    assert.match(await jusqua(feuille(page), /1 semaine change/), /1 semaine change à partir du 23 novembre/);
    await non(page).tap();
    await fermee(page);
    assert.equal(await tout(page), avant);
    // Le mercredi devient une course de 40 minutes.
    await semaine(page, 3).tap();
    await feuille(page).locator('[data-jour="2"]').tap();
    await feuille(page).getByRole("radio", { name: "Course", exact: true }).tap();
    // Sa durée d'avant, 1 h 30, n'est pas une durée proposée : « Autre » est déjà ouvert.
    await feuille(page).locator("#pv-minutes").fill("40");
    await feuille(page).locator("[data-poser]").tap();
    assert.match(await jusqua(feuille(page).locator('[data-jour="2"]'), /40 min/), /Course, 40 min/);
    await feuille(page).locator("[data-valider]").tap();
    await oui(page).tap();
    await fermee(page);
    const plan = await page.evaluate(() => window.TitanTrainingBlock.latest(window.state.user.schedule.blocks["gravel-90"]).weeks[3].days[2]);
    assert.deepEqual([plan.sport, plan.minutes], ["running", 40]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une étape se change ; une étape atteinte ne se change plus ; une étape à cocher se coche et se décoche", async () => {
  const { page, context, erreurs } = await ouvrirCas(page174, "3 —", midi("2026-11-26"));
  try {
    const j1 = page.locator('[data-etape-id="j1"]'), j2 = page.locator('[data-etape-id="j2"]');
    assert.equal(await j1.locator("button").count(), 0);
    assert.match(await texte(j1), /Atteinte le 21 novembre/);
    await j2.locator("[data-etape]").tap();
    await feuille(page).locator("#pr-etape-nom").fill("Sortie de 75 km");
    await feuille(page).locator("#pr-valeur").fill("75");
    await feuille(page).locator("[data-valider]").tap();
    await fermee(page);
    assert.equal(await page.evaluate(() => window.state.user.schedule.blocks["gravel-90"].milestones.j2.target), 75);
    assert.match(await jusqua(j2, /75 km/), /Sortie de 75 km/);
    await page.locator("[data-etape-nouvelle]").tap();
    await feuille(page).locator("[data-valider]").tap();
    assert.equal(await feuille(page).locator("#pr-etape-nom").getAttribute("aria-invalid"), "true");
    await feuille(page).locator("#pr-etape-nom").fill("Vélo révisé");
    await feuille(page).locator("[data-valider]").tap();
    await fermee(page);
    const nouvelle = page.locator("[data-etape-id]", { hasText: "Vélo révisé" });
    await nouvelle.locator("[data-fait]").tap();
    assert.match(await jusqua(nouvelle, /Fait le/), /Fait le 26 novembre/);
    await nouvelle.locator("[data-pas-fait]").tap();
    await nouvelle.locator("[data-fait]").waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("à la fin, le but est atteint, chaque semaine dit ce qui a été fait, et « Refaire » le relance", async () => {
  const { page, context, erreurs } = await ouvrirCas(page174, "5 —", "2026-12-21T17:00:00.000Z");
  try {
    assert.match(await texte(page.locator(".pr-tete")), /Terminé le 20 décembre.*Atteint le 12 décembre/);
    assert.match(await texte(semaine(page, 0)), /\d sur \d/);
    assert.equal(await page.locator("[data-etape-nouvelle]").count(), 0, "un programme fini ne se change plus");
    await page.locator("[data-refaire]").tap();
    await feuille(page).locator("#pr-debut").fill("2027-01-04");
    await feuille(page).locator("[data-valider]").tap();
    await fermee(page);
    assert.deepEqual(await page.evaluate(() => window.TitanData.blocks().map((b) => [b.title, b.start])), [["Gravel 90 km (copie)", "2027-01-04"], ["Gravel 90 km", "2026-11-02"]]);
    assert.match(await jusqua(page.locator("h1"), /copie/), /Gravel 90 km \(copie\)/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un programme créé après coup ne change pas le passé ; retiré, tout redevient comme avant et il reste dans la liste", async () => {
  const { page, context, erreurs } = await ouvrirCas("/prevoir?programme=nouveau", "8 bis", "2026-11-22T19:00:00.000Z");
  try {
    const semaines = {};
    for (const w of ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"]) semaines[w] = await semaineLue(page, w);
    const carnet = JSON.stringify(JSON.parse(await tout(page)).h);
    await page.getByRole("radio", { name: "Course", exact: true }).tap();
    await page.locator("[data-creer]").tap();
    await page.locator(".pr-tete").waitFor();
    for (const w of ["2026-11-02", "2026-11-09", "2026-11-16"]) assert.equal(await semaineLue(page, w), semaines[w], `créé : ${w}`);
    assert.notEqual(await semaineLue(page, "2026-11-23"), semaines["2026-11-23"]);
    await page.locator("[data-menu]").tap();
    await page.getByRole("radio", { name: "Retirer le programme" }).tap();
    assert.match(await jusqua(feuille(page), /Tes séances faites/), /Tes séances faites restent dans Progrès/);
    await oui(page).tap();
    await fermee(page);
    for (const [w, v] of Object.entries(semaines)) assert.equal(await semaineLue(page, w), v, `retiré : ${w}`);
    assert.equal(JSON.stringify(JSON.parse(await tout(page)).h), carnet);
    assert.match(await jusqua(page.locator(".pr-tete"), /Retiré/), /Retiré le 22 novembre/);
    await page.locator("[data-menu]").tap();
    await page.getByRole("radio", { name: "Tous mes programmes" }).tap();
    assert.match(await jusqua(page.locator("#prevoir"), /Passés/), /Passés.*Retiré le 22 novembre/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("deux appareils : l'état du téléphone montre le même programme et la même semaine sur le site", async () => {
  const r = etat("6 —"), { page, context, erreurs } = await ouvrir("/prevoir", { now: midi("2026-11-24") });
  try {
    await aller(page, page174, { journal: r.journal, schedule: r.other.schedule, pauses: r.pauses });
    assert.deepEqual(await vueLue(page), attendu("6 —"));
    assert.deepEqual(JSON.parse(await semaineLue(page, "2026-11-23")), ATTENDU.cases[cas("6 —").name].weeks.find((w) => w.week === "2026-11-23"));
    assert.ok(await page.locator("button[data-semaine]").count() > 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le jour du programme se lit dans le Planning et sur l'Accueil : samedi 5 décembre, la longue sortie de 2 h 55", async () => {
  const r = etat("5 —"), o = { now: "2026-12-05T07:00:00.000Z", logs: r.journal.filter((l) => l.date < "2026-12-05"), schedule: r.schedule, pauses: r.pauses };
  const { page, context, erreurs } = await ouvrir("/prevoir", o);
  try {
    const t = await page.evaluate(() => window.TitanData.planToday());
    assert.deepEqual([t.sport, t.minutes, t.block.id], ["gravel", 175, "gravel-90"]);
    assert.match(await jusqua(page.locator('.pl-jour[data-jour="2026-12-05"]'), /2 h 55/), /2 h 55/);
    assert.match(await texte(page.locator('[data-programme="gravel-90"]')), /Gravel 90 km, semaine \d sur 7/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const a = await ouvrir("/aujourdhui", o);
  try {
    assert.match(await jusqua(a.page.locator('[data-partie="aujourdhui"]'), /2 h 55/), /2 h 55/);
    assert.deepEqual(a.erreurs, []);
  } finally { await a.context.close(); }
});

test("« Nouveau programme » propose d'abord le sport qu'on fait, et un but de 21,1 km reste 21,1 km", async () => {
  const course = (jour) => ({ id: `s-${jour}`, client_event_id: `s-${jour}`, sport: "running", cat: "endurance", unit: "km", val: 8, xp: 10, date: `${jour}T09:00:00.000Z`, details: { duration: 45 } });
  const logs = ["2026-12-01", "2026-12-08", "2026-12-10", "2026-12-15", "2026-12-22"].map(course);
  const { page, context, erreurs } = await ouvrir("/prevoir", { logs, now: "2026-12-24T08:00:00.000Z" });
  try {
    await ecranProgramme(page, "/prevoir?programme=nouveau", { logs, schedule: {} });
    assert.equal(await page.locator("#prevoir [role=radiogroup] [data-choix][aria-checked=true]").first().getAttribute("data-choix"), "running");
    const regler = async () => { await page.locator("[data-regler]").click(); await feuille(page).waitFor(); }, valeur = () => feuille(page).locator("#pr-valeur");
    await regler();
    await feuille(page).locator('[data-champ="mesure"] [data-choix="distance"]').click();
    await valeur().fill("21,1");
    await feuille(page).locator("[data-valider]").click(); await fermee(page);
    await regler();
    assert.equal(await valeur().inputValue(), "21,1");
    await feuille(page).locator("[data-valider]").click(); await fermee(page);
    await page.locator("[data-creer]").click();
    await page.locator(".pr-tete").waitFor();
    assert.equal(await page.evaluate(() => Object.values(window.state.user.schedule.blocks)[0].goal.target), 21.1);
    // Une étape mesurée se rouvre de la même façon.
    await page.clock.setFixedTime(new Date("2026-12-24T08:01:00.000Z"));
    await page.locator("[data-etape-nouvelle]").first().click(); await feuille(page).waitFor();
    await feuille(page).locator("#pr-etape-nom").fill("Semi");
    await feuille(page).locator('[data-champ="mesure"] [data-choix="distance"]').click();
    await valeur().fill("21,1");
    await feuille(page).locator("[data-valider]").click(); await fermee(page);
    await page.locator("[data-etape]", { hasText: "Semi" }).click(); await feuille(page).waitFor();
    assert.equal(await valeur().inputValue(), "21,1");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
