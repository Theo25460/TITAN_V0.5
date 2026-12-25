// L4 (PLA-01) : comparer deux versions d'un programme, sans rien changer au planning tant que la personne n'a pas choisi.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
globalThis.TitanFormat = require("../js/core/format.js");
require("../js/ui/graphiques.js");
for (const f of ["core/sports-catalog", "core/sports", "training-store"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
globalThis.TitanWeekPlan = require("../js/core/week-plan.js");
globalThis.TitanPrevision = require("../js/core/prevision.js");
const TB = (globalThis.TitanTrainingBlock = require("../js/core/training-block.js"));
const BS = (globalThis.TitanBlockScenario = require("../js/core/block-scenario.js"));
globalThis.TitanProgrammes = require("../js/core/programme.js");
TitanSports.ensure();
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanMoment = require("../js/app/moment.js");
globalThis.TitanFiche = require("../js/app/fiche.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
globalThis.TitanProgramme = require("../js/app/programme.js");
const V = require("../js/app/comparer.js");

const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const TODAY = "2026-12-24", LUNDI = "2026-12-28", o = { today: TODAY, at: `${TODAY}T10:00:00.000Z` };
const { input } = TitanProgrammes.proposer({ sport: "running", date: "2027-02-07", fois: 3, titre: "Course, 20 km", but: { metric: "distance", target: 20 } }, { schedule: { tuesday: { sport: "muscu_gym", minutes: 60, note: "" } }, logs: [], today: TODAY });
const base = TB.create({}, input, o).schedule;
const { schedule, scenario } = BS.create(base, { title: "Course, 20 km", count: 4, start: LUNDI, names: { a: "Version A", b: "Version B" } }, o);
const comparer = (s) => BS.compare(s, [], scenario.id, { today: TODAY });
const page = (s, plus = {}) => V.pageHtml(comparer(s), { version: "a", nouvelle: false, ...plus });

test("le tableau met le planning actuel à côté des deux versions, sans mot du modèle", () => {
  const change = BS.setDay(schedule, scenario.id, { variant: "b", week: "all", day: 4, value: { sport: "cycling", minutes: 60, note: "" } }, o).schedule;
  const h = page(change), t = plat(h);
  assert.match(h, /<table[^>]*class="pr-tableau"/);
  assert.deepEqual([...h.matchAll(/<th scope="col">(.*?)<\/th>/gs)].map((m) => plat(m[1])), ["Actuel", "Version A", "Version B"]);
  assert.match(t, /Vélo Aucune Aucune 4 h/);
  assert.match(t, /Total/);
  assert.match(t, /Jours libres/);
  assert.doesNotMatch(t, /scénario|variante|jalon|bloc|créneau|chevauchement| · /i);
});

test("chaque semaine de la version ouverte est une rangée, et un seul bouton la choisit", () => {
  const h = page(schedule);
  assert.equal([...h.matchAll(/data-semaine="\d"/g)].length, 4);
  assert.match(plat(h), /Semaine du 28 décembre/);
  assert.equal([...h.matchAll(/data-choisir/g)].length, 1);
  assert.match(plat(h), /Choisir « Version A »/);
  assert.match(plat(page(schedule, { version: "b" })), /Choisir « Version B »/);
});

test("une version pareille au planning le dit et ne se choisit pas", () => {
  assert.match(plat(page(schedule)), /Pareille à ton planning/);
  assert.match(page(schedule), /<button[^>]*disabled[^>]*data-choisir|<button[^>]*data-choisir[^>]*disabled/);
});

test("une étape déplacée se voit, et ouvre le choix de sa semaine", () => {
  const id = Object.keys(scenario.milestones)[0], bouge = BS.placeMilestone(schedule, scenario.id, { variant: "a", milestone: id, week: 3 }, o).schedule, h = page(bouge);
  assert.match(h, new RegExp(`data-etape="${id}"`));
  assert.match(plat(h), /Semaine du 18 janvier/);
  assert.match(plat(h), /Étapes déplacées 0 1 0/);
});

test("un jour pris compte les séances qui tombent dessus, et propose de les retirer", () => {
  const pris = BS.setAvailability(schedule, scenario.id, { week: 0, days: [false, true, true, true, true, true, true] }, o).schedule, c = comparer(pris);
  const n = c.conflicts.a, h = V.pageHtml(c, { version: "a" });
  assert.ok(n > 0);
  assert.match(plat(h), new RegExp(`Séances un jour pris ${c.conflicts.active} ${n} ${c.conflicts.b}`));
  assert.match(h, /data-adapter/);
  const adapte = BS.fit(pris, scenario.id, { variant: "a", week: "all" }, o).schedule;
  assert.doesNotMatch(V.pageHtml(comparer(adapte), { version: "a" }), /data-adapter/);
});

test("la version choisie se dit en une ligne, avec de quoi annuler", () => {
  const change = BS.setDay(schedule, scenario.id, { variant: "a", week: "all", day: 4, value: { sport: "cycling", minutes: 60, note: "" } }, o).schedule;
  const r = BS.apply(change, [], scenario.id, { variant: "a", from: LUNDI }, o), c = comparer(r.schedule), h = V.pageHtml(c, { version: "a" });
  assert.match(plat(h), /« Version A » est choisie À partir du 28 décembre/);
  assert.match(h, /data-annuler/);
  assert.doesNotMatch(h, /data-choisir|<button[^>]*data-semaine/);
  const dit = V.apercu(r.preview).map(plat);
  assert.match(dit[0], /^4 semaines changent à partir du 28 décembre\.$/);
  const annule = BS.undo(r.schedule, [], scenario.id, o);
  assert.match(plat(V.pageHtml(comparer(annule.schedule), { version: "a" })), /Choix annulé/);
});

test("commencer : une durée, une date, deux noms", () => {
  const h = V.nouvelleHtml({ count: 4, start: LUNDI, a: "", b: "" }, { faute: "", max: 6 }), t = plat(h);
  assert.match(t, /Ton planning ne change pas/);
  assert.equal([...h.matchAll(/role="radio"/g)].length, 5);
  assert.equal([...h.matchAll(/data-commencer/g)].length, 1);
});

test("le Planning rappelle la version choisie sur ses semaines", () => {
  const change = BS.setDay(schedule, scenario.id, { variant: "a", week: "all", day: 4, value: { sport: "cycling", minutes: 60, note: "" } }, o).schedule;
  const r = BS.apply(change, [], scenario.id, { variant: "a", from: LUNDI }, o), f = BS.followUp(r.schedule, [], { week: LUNDI, today: LUNDI });
  assert.match(plat(V.suiviHtml(f)), /« Version A »/);
  assert.match(V.suiviHtml(f), /href="\/prevoir\?comparer=/);
  assert.equal(V.suiviHtml(null), "");
});

test("une semaine sans séance dit « Repos », jamais zéro", () => {
  const c = comparer(schedule), vide = { ...c, plans: { ...c.plans, a: { ...c.plans.a, weeks: c.plans.a.weeks.map((w, i) => (i ? w : { ...w, sessions: 0, minutes: 0 })) } } };
  const h = plat(V.pageHtml(vide, { version: "a" }));
  assert.match(h, /Repos/);
  assert.doesNotMatch(h, /\b0 séance/);
});
