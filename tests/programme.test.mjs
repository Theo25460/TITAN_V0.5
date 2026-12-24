// L4 (PLA-04, PLA-05) : trois réponses — un sport, une date, un nombre de fois par semaine — donnent un programme prêt à créer.
// js/core/programme.js propose ; js/core/training-block.js garde ses règles et l'écrit.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
globalThis.window = globalThis;
for (const f of ["core/sports-catalog", "core/sports", "training-store"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
const W = (globalThis.TitanWeekPlan = require("../js/core/week-plan.js"));
globalThis.TitanPrevision = require("../js/core/prevision.js");
const TB = (globalThis.TitanTrainingBlock = require("../js/core/training-block.js"));
TitanSports.ensure();
const P = require("../js/core/programme.js");

const LUNDI = "2026-12-28", JEUDI = "2026-12-24"; // le lundi 28 décembre 2026 suit le jeudi 24
const il = (jour, sport, minutes) => ({ id: `${sport}${jour}`, sport, unit: "min", val: minutes, date: `${jour}T10:00:00.000Z`, details: { duration: minutes } });
const jours = (s) => s.days.map((d, i) => (d ? i : -1)).filter((i) => i >= 0);
const proposer = (r, o = {}) => P.proposer(r, { schedule: {}, logs: [], today: JEUDI, ...o });

test("trois réponses : le programme va du lundi qui vient à la semaine de la date", () => {
  const p = proposer({ sport: "running", date: "2027-02-07", fois: 3 });
  assert.equal(p.input.start, LUNDI);
  assert.equal(p.input.weeks.length, 6);
  assert.equal(p.fin, "2027-02-07");
  for (const s of p.input.weeks) assert.equal(jours(s).length, 3);
  assert.deepEqual(p.input.sports, ["running"]);
  assert.equal(p.input.goal.date, "2027-02-07", "la date reste celle qui a été choisie");
});

test("créé tel quel par le modèle existant, sans rien changer à la semaine habituelle", () => {
  const p = proposer({ sport: "running", date: "2027-02-10", fois: 2, titre: "Course avant le 10 février" });
  const r = TB.create({ monday: { sport: "yoga", minutes: 30 } }, p.input, { today: JEUDI, at: "2026-12-24T10:00:00.000Z" });
  assert.equal(r.block.title, "Course avant le 10 février");
  assert.deepEqual(r.schedule.monday, { sport: "yoga", minutes: 30 });
  assert.equal(TB.view(r.schedule, [], r.block.id, { today: JEUDI }).weeks.length, 7);
});

test("un lundi encore libre commence le jour même ; un autre jour attend le lundi suivant", () => {
  assert.equal(proposer({ sport: "running", date: "2027-02-07", fois: 3 }, { today: LUNDI }).input.start, LUNDI);
  assert.equal(proposer({ sport: "running", date: "2027-02-07", fois: 3 }, { today: "2026-12-29" }).input.start, "2027-01-04");
  assert.equal(proposer({ sport: "running", date: "2027-02-07", fois: 3 }, { today: LUNDI, schedule: { monday: { sport: "yoga", minutes: 30 } } }).input.start, "2027-01-04", "une semaine déjà prévue garde son programme");
});

test("les autres sports de la semaine habituelle gardent leur jour, et ne sont jamais recouverts", () => {
  const schedule = { tuesday: { sport: "muscu_gym", minutes: 60 }, thursday: { sport: "muscu_gym", minutes: 60 } };
  const p = proposer({ sport: "running", date: "2027-02-07", fois: 4 }, { schedule });
  for (const s of p.input.weeks) {
    assert.equal(s.days[1].sport, "muscu_gym");
    assert.equal(s.days[3].sport, "muscu_gym");
    assert.equal(s.days.filter((d) => d?.sport === "running").length, 4);
  }
  assert.equal(P.foisPossibles(schedule, "running"), 5);
  assert.equal(P.foisPossibles({}, "running"), 7);
  assert.equal(proposer({ sport: "running", date: "2027-02-07", fois: 7 }, { schedule }).fois, 5, "pas plus que les jours libres");
});

test("les jours où la personne fait déjà ce sport passent d'abord, puis des jours espacés", () => {
  const schedule = { wednesday: { sport: "running", minutes: 40 }, sunday: { sport: "running", minutes: 70 } };
  assert.deepEqual(jours(proposer({ sport: "running", date: "2027-02-07", fois: 2 }, { schedule }).input.weeks[0]), [2, 6]);
  const trois = jours(proposer({ sport: "running", date: "2027-02-07", fois: 3 }, { schedule }).input.weeks[0]);
  assert.ok(trois.includes(2) && trois.includes(6));
  assert.deepEqual(trois.filter((j) => j !== 2 && j !== 6), [4], "entre mercredi et dimanche, le vendredi laisse un jour de chaque côté");
  // Sans semaine habituelle, le carnet le dit : six lundis et six jeudis de course.
  const logs = Array.from({ length: 6 }, (_, k) => [il(W.addDays("2026-12-21", -7 * k), "running", 45), il(W.addDays("2026-12-17", -7 * k), "running", 45)]).flat();
  assert.deepEqual(jours(proposer({ sport: "running", date: "2027-02-07", fois: 2 }, { logs }).input.weeks[0]), [0, 3]);
});

test("progresser : la sortie longue part de celles du carnet et monte, avec une semaine allégée", () => {
  const logs = [il("2026-12-20", "running", 80), il("2026-12-16", "running", 45), il("2026-12-13", "running", 45)];
  const p = proposer({ sport: "running", date: "2027-02-07", fois: 3 }, { logs });
  assert.equal(p.input.template, "endurance");
  assert.equal(p.longue, 100, "80 minutes, et un quart de plus au bout du programme");
  const plusLongue = p.input.weeks.map((s) => Math.max(...s.days.map((d) => d?.minutes || 0)));
  assert.equal(Math.max(...plusLongue), 100);
  assert.ok(plusLongue[0] <= 80, `la première ne dépasse pas ce qui a déjà été fait : ${plusLongue[0]}`);
  assert.equal(p.input.weeks[3].light, true);
  assert.ok(plusLongue[3] < plusLongue[2]);
  assert.equal(proposer({ sport: "running", date: "2027-02-07", fois: 3, longue: 150 }, { logs }).longue, 150, "la personne peut la régler");
});

test("un sport qui ne se compte pas en sorties garde un rythme régulier", () => {
  const p = proposer({ sport: "muscu_gym", date: "2027-01-24", fois: 3 }, { logs: [il("2026-12-20", "muscu_gym", 50)] });
  assert.equal(p.input.template, "routine");
  assert.ok(p.input.weeks.every((s) => s.days.filter(Boolean).every((d) => d.minutes === p.input.weeks[0].days.find(Boolean).minutes)));
  assert.deepEqual(P.rythmes("muscu_gym"), ["routine", "reprise"]);
  assert.deepEqual(P.rythmes("running"), ["endurance", "routine", "reprise"]);
  const nage = proposer({ sport: "swimming", date: "2027-01-24", fois: 2 }).input;
  assert.deepEqual([nage.template, nage.weeks[0].days.map((d) => d?.note).filter(Boolean).sort()], ["endurance", ["Séance courte", "Séance longue"]], "on ne fait pas une sortie en piscine");
});

test("reprendre : les durées remontent de 60 % à la durée d'habitude", () => {
  const logs = [il("2026-10-20", "running", 60), il("2026-10-16", "running", 60), il("2026-10-13", "running", 60)];
  const p = proposer({ sport: "running", date: "2027-01-24", fois: 2, rythme: "reprise" }, { logs });
  const premiere = p.input.weeks[0].days.find(Boolean).minutes, derniere = p.input.weeks.at(-1).days.find(Boolean).minutes;
  assert.deepEqual([premiere, derniere], [35, 60]);
});

test("un but chiffré donne l'objectif et deux étapes sur le chemin", () => {
  const p = proposer({ sport: "running", date: "2027-02-07", fois: 3, titre: "Course, 20 km", but: { metric: "distance", target: 20 } });
  assert.deepEqual(p.input.goal, { title: "Course, 20 km", date: "2027-02-07", kind: "measure", sport: "running", metric: "distance", target: 20 });
  assert.deepEqual(p.input.milestones.map((m) => [m.metric, m.target]), [["distance", 12], ["distance", 16]]);
  assert.deepEqual(proposer({ sport: "running", date: "2027-02-07", fois: 3 }).input.milestones, []);
  const sans = proposer({ sport: "running", date: "2027-02-07", fois: 3, titre: "Marathon" }).input.goal;
  assert.deepEqual([sans.title, sans.kind], ["Marathon", "declared"]);
});

test("une date trop proche se refuse ; une date lointaine commence plus tard", () => {
  assert.throws(() => proposer({ sport: "running", date: "2027-01-02", fois: 3 }), /PROGRAMME_DATE_PROCHE/);
  assert.throws(() => proposer({ sport: "running", date: "", fois: 3 }), /PROGRAMME_DATE/);
  assert.throws(() => proposer({ sport: "", date: "2027-02-07", fois: 3 }), /PROGRAMME_SPORT/);
  const p = proposer({ sport: "running", date: "2027-06-06", fois: 3 });
  assert.equal(p.input.weeks.length, 16);
  assert.equal(p.fin, "2027-06-06");
  assert.ok(p.input.start > LUNDI);
});

test("un programme déjà en cours : le nouveau commence à sa suite, ou se refuse s'il n'a plus la place", () => {
  const un = proposer({ sport: "running", date: "2027-01-24", fois: 3, titre: "Un" });
  const { schedule } = TB.create({}, un.input, { today: JEUDI, at: "2026-12-24T10:00:00.000Z" });
  const deux = proposer({ sport: "cycling", date: "2027-02-21", fois: 2 }, { schedule });
  assert.equal(deux.input.start, "2027-01-25");
  assert.equal(deux.apres, "Un");
  assert.doesNotThrow(() => TB.create(schedule, { ...deux.input, title: "Deux" }, { today: JEUDI, at: "2026-12-24T11:00:00.000Z" }));
  assert.throws(() => proposer({ sport: "cycling", date: "2027-01-24", fois: 2 }, { schedule }), /PROGRAMME_OCCUPE/);
});

test("trois programmes prêts à l'emploi, dans les sports de la personne", () => {
  const logs = [il("2026-12-20", "muscu_gym", 50), il("2026-12-18", "muscu_gym", 50), il("2026-12-16", "cycling", 90)];
  assert.deepEqual(P.modeles({ logs, today: JEUDI }).map((m) => [m.rythme, m.sport]), [["endurance", "cycling"], ["routine", "muscu_gym"], ["reprise", "muscu_gym"]]);
  assert.deepEqual(P.modeles({ logs: [], favoris: [], today: JEUDI }).map((m) => m.sport), ["running", "running", "running"]);
  for (const m of P.modeles({ logs, today: JEUDI })) assert.doesNotThrow(() => proposer(m, { logs }), m.rythme);
});
