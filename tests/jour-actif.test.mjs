// Mission R4 : le jour et la semaine d'une séance, et le jour actif. La table de cas est celle de sql/tests/300_session_day.sql : le
// serveur la rejoue en SQL, ce fichier la relit et la rejoue en JavaScript, sous plusieurs fuseaux d'appareil.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.window = globalThis;
for (const f of ["js/training-store.js", "js/sport-insights.js", "js/core/sports-catalog.js", "js/core/sports.js"]) vm.runInThisContext(lire(f));
const F = (globalThis.TitanFormat = require("../js/core/format.js"));
globalThis.TitanEffort = require("../js/core/effort.js");
const P = (globalThis.TitanProgress = require("../js/core/progress.js"));
globalThis.TitanProgression = require("../js/core/progression.js");
for (const f of ["js/core/questions.js", "js/core/career.js"]) vm.runInThisContext(lire(f));
const W = require("../js/core/week-plan.js"), G = require("../js/core/program-grid.js"), M = require("../js/core/month-report.js"), A = require("../js/core/accueil.js");
globalThis.TitanReponses = require("../js/core/reponses.js");
TitanSports.ensure();
const T = globalThis.TitanTraining;

const table = JSON.parse(lire("sql/tests/300_session_day.sql").split("$cases$")[1]);
const APPAREILS = ["Europe/Paris", "America/Martinique", "Indian/Reunion", "Pacific/Auckland", "UTC"];
const sous = (zone, faire) => { const avant = process.env.TZ; process.env.TZ = zone; try { return faire(); } finally { if (avant === undefined) delete process.env.TZ; else process.env.TZ = avant; } };
let n = 0;
const seance = (date, timezone, minutes, champs = {}) => ({ id: `s${++n}`, sport: "yoga", unit: "min", val: minutes, date, details: { duration: minutes, timezone }, ...champs });

test("la même table de cas donne le même jour et la même semaine que le serveur, quel que soit l'appareil", () => {
  assert.ok(table.sessions.length >= 30);
  for (const appareil of APPAREILS) sous(appareil, () => {
    for (const c of table.sessions) {
      const log = { date: c.at, details: { timezone: c.timezone } };
      assert.equal(T.dayOf(log), c.day, `${c.name}, appareil à ${appareil}`);
      assert.equal(F.dateKey(T.at(log)), c.day, `${c.name} : l'heure affichée tombe le même jour, appareil à ${appareil}`);
      assert.equal(F.dateKey(F.weekStart(T.at(log))), c.week, `${c.name} : semaine, appareil à ${appareil}`);
    }
    assert.equal(T.dayOf({ date: "2026-12-20T23:30:00Z" }), "2026-12-21", "sans détails : Paris");
  });
});

test("la même table de cas donne les mêmes jours actifs que le serveur", () => {
  for (const appareil of APPAREILS) sous(appareil, () => {
    for (const c of table.active) {
      const logs = c.sessions.map(([at, timezone, minutes]) => seance(at, timezone, minutes));
      assert.deepEqual([...P.activeDays(logs)].sort(), c.days, `${c.name}, appareil à ${appareil}`);
    }
  });
});

const martinique = (id = "America/Martinique") => [seance("2026-12-16T01:30:00Z", id, 40), seance("2026-12-18T01:30:00Z", id, 40), seance("2026-12-21T01:30:00Z", id, 40)]; // mardi 15, jeudi 17, dimanche 20 à 21 h 30

test("en Martinique, trois soirs de sport tiennent la semaine sur tous les écrans, sur place comme de retour à Paris", () => {
  for (const [appareil, now] of [["America/Martinique", "2026-12-21T02:00:00Z"], ["Europe/Paris", "2026-12-20T12:00:00Z"]]) sous(appareil, () => {
    const logs = martinique(), fin = new Date(appareil === "Europe/Paris" ? "2026-12-22T12:00:00Z" : now);
    const cadence = P.cadence(logs, { target: 3, now: fin });
    const semaine = cadence.weeks.find((w) => w.start === "2026-12-14");
    assert.equal(semaine.activeDays, 3, `cadence, ${appareil}`);
    assert.equal(semaine.state, "held");
    const lundi = new Date(2026, 11, 14);
    assert.equal(P.weekLogs(logs, lundi, fin).length, 3, `la semaine contient les trois séances, ${appareil}`);
    assert.equal(P.summarize(logs).activeDays, 3);
    const grille = G.week(logs, { now: fin, start: lundi, minutesOf: (l) => P.minutesOf(l).minutes });
    assert.deepEqual(grille.totals.cells, [0, 40, 0, 40, 0, 0, 40], `la grille de la semaine, ${appareil}`);
    const bilan = M.build(logs, { now: fin, period: "week", offset: appareil === "Europe/Paris" ? 1 : 0, minutesOf: P.minutesOf });
    assert.equal(bilan.activeDays, 3, `le bilan de la semaine, ${appareil}`);
    assert.equal(globalThis.TitanCareer.build(logs, { now: fin, range: "all" }).totals.activeDays, 3);
    assert.equal(W.sessionDay(logs[2], null), "2026-12-20");
  });
});

test("un jour devient actif à partir de dix minutes de pratique, partout pareil", () => {
  sous("Europe/Paris", () => {
    const now = new Date("2026-12-20T20:00:00Z");
    // Lundi 40 min, mardi 6 + 5 min, mercredi 8 min : deux jours actifs, trois jours avec une séance.
    const logs = [seance("2026-12-14T17:00:00Z", "Europe/Paris", 40), seance("2026-12-15T07:00:00Z", "Europe/Paris", 6), seance("2026-12-15T18:00:00Z", "Europe/Paris", 5), seance("2026-12-16T18:00:00Z", "Europe/Paris", 8)];
    assert.equal(P.cadence(logs, { target: 3, now }).currentDays, 2);
    assert.equal(P.summarize(logs).activeDays, 2);
    assert.equal(P.summarize(logs).sessions, 4, "les séances courtes restent comptées comme séances");
    assert.equal(P.summarize(logs).minutes, 59, "leur temps aussi");
    assert.equal(M.build(logs, { now, period: "week", minutesOf: P.minutesOf }).activeDays, 2);
    assert.equal(G.week(logs, { now, minutesOf: (l) => P.minutesOf(l).minutes }).totals.activeDays, 2);
    assert.equal(globalThis.TitanCareer.build(logs, { now, range: "7d" }).totals.activeDays, 2);
    assert.equal(A.tete(logs, { now }).jours, 2);
    assert.equal(globalThis.TitanProgression.periods(logs, { now, days: 7 }).current.activeDays, 2);
    assert.equal(P.weekChapter(logs, { now, start: now }).activeDays, 2);
  });
});

test("une durée estimée compte pour le jour actif comme une durée tapée", () => {
  sous("Europe/Paris", () => {
    const now = new Date("2026-12-20T20:00:00Z");
    const course = (val) => ({ id: `s${++n}`, sport: "running", unit: "km", val, date: "2026-12-15T17:00:00Z", details: { timezone: "Europe/Paris" } });
    assert.equal(P.cadence([course(5)], { now }).currentDays, 1, "5 km, environ 30 minutes");
    assert.equal(P.cadence([course(1)], { now }).currentDays, 0, "1 km, environ 6 minutes");
  });
});
