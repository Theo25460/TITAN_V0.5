// Mission R3 : les calculs que le sportif lit dans l'application. Records, charge de la semaine et petits défauts de dates et de nombres.
// Les pauses d'un fichier GPX sont dans tests/gpx-analysis.test.mjs, le bilan d'un mois dans tests/month-report.test.mjs.
process.env.TZ = "Europe/Paris"; // les changements d'heure du 28/03/2027 et du 31/10/2027
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const charger = (f) => vm.runInThisContext(readFileSync(new URL(`../js/${f}.js`, import.meta.url), "utf8"));
globalThis.window = globalThis;
for (const f of ["sport-insights", "core/sports-catalog", "core/sports"]) charger(f);
const F = (globalThis.TitanFormat = require("../js/core/format.js"));
globalThis.TitanEffort = require("../js/core/effort.js");
const P = (globalThis.TitanProgress = require("../js/core/progress.js"));
globalThis.TitanProgression = require("../js/core/progression.js");
for (const f of ["training-store", "core/questions", "core/career"]) charger(f);
const R = (globalThis.TitanReponses = require("../js/core/reponses.js"));
const M = require("../js/core/month-report.js");
const { formulas, parseField } = require("../js/public-sports-tools.js");
TitanSports.ensure();
const I = globalThis.TitanInsights, Q = globalThis.TitanQuestions, C = globalThis.TitanCareer;

let n = 0;
/** Une séance un jour donné, à 18 h heure de Paris sauf mention contraire. */
const seance = (sport, jour, champs = {}, details = {}, heure = "18:00") => ({ id: `s${++n}`, sport, date: new Date(`${jour}T${heure}:00`).toISOString(), unit: "km", val: 0, ...champs, details });
const course = (jour, km, minutes, heure) => seance("running", jour, { val: km }, { duration: minutes }, heure);
const muscu = (jour, charges, heure) => seance("muscu_gym", jour, { unit: "kg", val: 1000 }, { duration: 60, exercises: Object.entries(charges).map(([name, poids]) => ({ name, setRows: [{ weight: poids, reps: 5 }] })) }, heure);
const le = (jour) => new Date(`${jour}T00:00:00`).getTime();
const MAINTENANT = new Date("2026-12-23T20:00:00").getTime();
const battus = (logs, du, au, now = MAINTENANT) => P.newRecords(logs, le(du), le(au), now).filter((r) => !r.first);
const premiers = (logs, du, au, now = MAINTENANT) => P.newRecords(logs, le(du), le(au), now).filter((r) => r.first);

/* ---------- 1. Records ---------- */
test("refaire la même charge et le même chrono une semaine plus tard ne bat aucun record", () => {
  const logs = [muscu("2026-12-16", { Squat: 100 }), course("2026-12-14", 10, 55), muscu("2026-12-09", { Squat: 100 }), course("2026-12-07", 10, 55)];
  assert.deepEqual(battus(logs, "2026-12-14", "2026-12-21").map((r) => r.id), []);
});

test("à valeur égale, la séance la plus ancienne garde le record, quel que soit l'ordre de la liste", () => {
  const nage = (jour, m) => seance("swimming", jour, { unit: "m", val: m }, { duration: 40 });
  const bloc = (jour, cote) => seance("bouldering", jour, { unit: "min", val: 60 }, { duration: 60, extras: { grade_system: "Fontainebleau bloc", climbing_discipline: "Bloc", max_done: cote } });
  const poids = (jour, reps) => seance("calisthenics", jour, { unit: "reps", val: reps }, { duration: 30, exercises: [{ name: "Tractions", setRows: [{ weight: 0, reps }] }] });
  const premieres = [course("2026-10-05", 10, 55), muscu("2026-10-06", { Squat: 100 }), nage("2026-10-07", 2000), bloc("2026-10-08", "6B"), poids("2026-10-09", 12)];
  const refaites = [course("2026-11-05", 10, 55), muscu("2026-11-06", { Squat: 100 }), nage("2026-11-07", 2000), bloc("2026-11-08", "6B"), poids("2026-11-09", 12)];
  const attendues = new Set(premieres.map((l) => l.id)), lus = [];
  for (const liste of [[...premieres, ...refaites], [...refaites, ...premieres], [...premieres, ...refaites].reverse()]) {
    const records = I.records(liste, "all", MAINTENANT);
    for (const r of records) assert.ok(attendues.has(r.log.id), `${r.id} appartient à la première séance`);
    lus.push(records.map((r) => `${r.id}=${r.value}`).sort());
  }
  assert.ok(lus[0].length >= 9);
  assert.deepEqual(lus[1], lus[0]);
  assert.deepEqual(lus[2], lus[0]);
});

test("un record battu l'est dans le bon sens : plus loin, plus vite, plus lourd, plus haut", () => {
  const avant = [course("2026-11-02", 10, 55), muscu("2026-11-03", { Squat: 100 })];
  assert.deepEqual(battus([...avant, course("2026-12-14", 10, 56), muscu("2026-12-15", { Squat: 95 })], "2026-12-14", "2026-12-21").filter((r) => r.kind !== "duration"), [], "plus lent, plus léger : rien");
  const mieux = battus([...avant, course("2026-12-14", 10, 54), muscu("2026-12-15", { Squat: 102.5 })], "2026-12-14", "2026-12-21");
  assert.deepEqual(mieux.map((r) => [r.id.split(":")[0], r.previous.value, r.value]).sort(), [["time", 55, 54], ["weight", 100, 102.5]]);
});

test("le conseil « Nouveau record » écrit une cotation telle quelle, une nage en mètres et une charge au centième", () => {
  const bloc = (jour, cote) => seance("bouldering", jour, { unit: "min", val: 60 }, { duration: 60, extras: { grade_system: "Fontainebleau bloc", climbing_discipline: "Bloc", max_done: cote } });
  const nage = (jour, m) => seance("swimming", jour, { unit: "m", val: m }, { duration: m / 40 });
  const conseils = (logs) => P.insights({ logs, now: new Date(MAINTENANT) }).filter((i) => i.id.startsWith("record-")).map((i) => i.value.replace(/\s/g, " "));
  assert.ok(conseils([bloc("2026-11-02", "6B"), bloc("2026-12-20", "6C")]).includes("6C"));
  assert.ok(conseils([nage("2026-11-02", 2000), nage("2026-12-20", 3000)]).includes("3 000 m"));
  assert.ok(conseils([muscu("2026-11-02", { Squat: 61 }), muscu("2026-12-20", { Squat: 61.25 })]).includes("61,25 kg"));
});

test("un gain qui ne change pas ce qui s'écrit n'est pas un record battu", () => {
  const logs = [course("2026-11-02", 11.3, 66), course("2026-12-14", 11.31, 66)];
  assert.equal(F.recordValue("km", 11.3), F.recordValue("km", 11.31));
  assert.deepEqual(battus(logs, "2026-12-14", "2026-12-21"), []);
});

test("première séance du compte : cinq exercices sont cinq premières marques et aucun record battu", () => {
  const logs = [muscu("2026-12-01", { Squat: 80, Tirage: 50, "Soulevé de terre": 100, "Développé couché": 60, Rowing: 45 })];
  assert.equal(battus(logs, "2026-12-01", "2027-01-01").length, 0);
  assert.equal(premiers(logs, "2026-12-01", "2027-01-01").length, 5);
});

test("un bilan passé lit le carnet tel qu'il était à la fin de sa période", () => {
  const novembre = [course("2026-10-10", 12, 70), course("2026-11-15", 15, 88)], decembre = course("2026-12-05", 18, 108);
  const lire = (logs) => battus(logs, "2026-11-01", "2026-12-01").filter((r) => r.kind === "distance").map((r) => [r.value, r.previous.value]);
  assert.deepEqual(lire(novembre), [[15, 12]]);
  assert.deepEqual(lire([decembre, ...novembre]), [[15, 12]], "18 km en décembre n'effacent pas les 15 km de novembre");
});

test("la distance d'une séance de natation est un record en mètres", () => {
  const nage = (jour, m) => seance("swimming", jour, { unit: "m", val: m }, { duration: m / 40 });
  const logs = [nage("2026-11-02", 2000), nage("2026-12-14", 3000)];
  const r = I.records(logs, "all", MAINTENANT).find((x) => x.id === "distance:swimming");
  assert.deepEqual([r?.value, r?.unit, r?.kind], [3000, "m", "distance"]);
  assert.deepEqual(battus(logs, "2026-12-14", "2026-12-21").filter((x) => x.kind === "distance").map((x) => [x.previous.value, x.value]), [[2000, 3000]]);
  assert.equal(R.records(logs, { sport: "swimming", now: new Date(MAINTENANT) }).dernier?.gain, 1000);
  // Un sport qui se mesure en mètres sans être une nage n'a pas gagné de record de distance.
  assert.ok(!I.records([seance("farmers_walk", "2026-12-14", { unit: "m", val: 80 }, { duration: 10 })], "all", MAINTENANT).some((x) => x.kind === "distance"));
});

/* ---------- 2. Bilan du mois ---------- */
const minutesOf = (l) => ({ minutes: l.details?.duration ?? 30, estimated: false });
const bilan = (logs, now, options = {}) => M.build(logs, { now: new Date(now), minutesOf, recordsOf: (du, au) => P.newRecords(logs, du, au, new Date(now)).filter((r) => r.kind !== "duration"), ...options });

test("sept charges vraiment battues dans le mois comptent pour sept, cinq sont montrées", () => {
  const noms = ["Squat", "Tirage", "Soulevé de terre", "Développé couché", "Rowing", "Fentes", "Développé militaire"];
  const poids = (kg) => Object.fromEntries(noms.map((nom) => [nom, kg]));
  const logs = [muscu("2026-12-10", { ...poids(62.5), Mollets: 90 }), muscu("2026-11-10", poids(60))];
  const r = bilan(logs, "2026-12-23T20:00:00");
  assert.deepEqual([r.recordCount, r.records.length, r.firstCount, r.firsts.length], [7, 5, 1, 1]);
  const notes = M.describe(r).notes.join(" ");
  assert.match(notes, /7 records battus ce mois-ci\./);
  assert.match(notes, /1 premier repère ce mois-ci\./);
});

test("un mois de premières marques n'annonce aucun record battu", () => {
  const r = bilan([muscu("2026-12-01", { Squat: 80, Tirage: 50, "Soulevé de terre": 100, "Développé couché": 60, Rowing: 45 })], "2026-12-23T20:00:00");
  assert.deepEqual([r.recordCount, r.records.length, r.firstCount], [0, 0, 5]);
  const notes = M.describe(r).notes.join(" ");
  assert.doesNotMatch(notes, /battu/);
  assert.match(notes, /5 premiers repères ce mois-ci\./);
});

test("le 29 février, le bilan de l'année se compare au 28 février de l'année d'avant, pas au 1er mars", () => {
  const logs = [course("2027-02-28", 10, 60), course("2027-03-01", 10, 60), course("2028-02-29", 10, 60)];
  const r = bilan(logs, "2028-02-29T20:00:00", { period: "year" });
  assert.equal(r.previous.sessions, 1);
  assert.equal(bilan([...logs, course("2028-03-01", 10, 60)], "2028-03-01T20:00:00", { period: "year" }).previous.sessions, 2, "le 1er mars, les deux comptent");
});

test("une période en cours autour du 1er janvier se compare aux mêmes jours", () => {
  // La semaine du 28 décembre 2026 finit le 3 janvier 2027.
  const logs = [course("2026-12-21", 10, 60), course("2026-12-22", 10, 60), course("2026-12-26", 10, 60), course("2026-12-28", 10, 60), course("2026-12-29", 10, 60)];
  const mardi = bilan(logs, "2026-12-29T20:00:00", { period: "week" });
  assert.deepEqual([mardi.sessions, mardi.previous.sessions], [2, 2]);
  const vendredi = bilan([...logs, course("2027-01-01", 10, 60)], "2027-01-01T20:00:00", { period: "week" });
  assert.deepEqual([vendredi.sessions, vendredi.previous.sessions], [3, 2]);
});

/* ---------- 3. Charge de la semaine ---------- */
const JOURS = [0, 2, 5]; // lundi, mercredi, samedi
const effort = (jour, minutes = 60, rpe = 6) => seance("running", jour, { val: 10 }, { duration: minutes, bio: { rpe } });
/** `semaines` semaines identiques qui finissent celle du lundi donné. */
const semaines = (lundi, combien, jours = JOURS) => Array.from({ length: combien }, (_, k) => jours.map((j) => effort(F.dateKey(F.addDays(new Date(`${lundi}T12:00:00`), j - 7 * k))))).flat();
const lireCharge = (logs, jour, heure = "21:00") => Q.load(logs, { now: new Date(`${jour}T${heure}:00`) });

test("cinq semaines identiques : 100 % chaque jour de la semaine, matin et soir", () => {
  for (const lundi of ["2026-12-14", "2026-12-28", "2027-03-22", "2027-03-29", "2027-10-25", "2027-11-01"]) {
    const logs = semaines(lundi, 5);
    for (let j = 0; j < 7; j++) for (const heure of ["07:00", "21:00"]) {
      const jour = F.dateKey(F.addDays(new Date(`${lundi}T12:00:00`), j)), l = lireCharge(logs, jour, heure);
      assert.equal(l.enough, true, `${jour} ${heure}`);
      if (j === 0 && heure === "07:00") assert.deepEqual([l.week, l.ratio], [0, null], "lundi matin : rien à comparer encore");
      else assert.deepEqual([l.ratio, l.usual], [1, l.week], `${jour} ${heure} : ${l.week} contre ${l.usual}`);
    }
  }
});

test("mercredi, la semaine se lit jusqu'à mercredi : 720, comme d'habitude", () => {
  const l = lireCharge(semaines("2026-12-14", 5), "2026-12-16");
  assert.deepEqual([l.week, l.usual, l.base, l.weeks, F.dateKey(l.until)], [720, 720, 1080, 4, "2026-12-16"]);
});

test("un jour sans séance, la comparaison s'arrête à la veille", () => {
  const l = lireCharge(semaines("2026-12-14", 5), "2026-12-17");
  assert.deepEqual([l.week, l.usual, F.dateKey(l.until)], [720, 720, "2026-12-16"]);
});

test("une séance sautée se voit : le vendredi, la semaine se compare jusqu'au jeudi", () => {
  const logs = semaines("2026-12-14", 5).filter((l) => !l.date.startsWith("2026-12-16"));
  const l = lireCharge(logs, "2026-12-18");
  assert.deepEqual([l.week, l.usual, l.ratio, F.dateKey(l.until)], [360, 720, 0.5, "2026-12-17"]);
});

test("une séance du jour sans ressenti n'ajoute pas ce jour à la comparaison", () => {
  const logs = semaines("2026-12-14", 5).map((l) => (l.date.startsWith("2026-12-16") ? { ...l, details: { duration: 60 } } : l));
  const l = lireCharge(logs, "2026-12-16");
  assert.deepEqual([l.week, l.usual, l.ratio, F.dateKey(l.until)], [360, 360, 1, "2026-12-15"]);
});

test("sous trois semaines d'historique, la valeur seule : ni pourcentage ni niveau", () => {
  for (const combien of [2, 3]) {
    const l = lireCharge(semaines("2026-12-14", combien), "2026-12-16");
    assert.deepEqual([l.enough, l.week, l.usual, l.ratio, l.level], [true, 720, null, null, null], `${combien - 1} semaine(s) avant celle-ci`);
  }
  assert.equal(lireCharge(semaines("2026-12-14", 4), "2026-12-16").ratio, 1, "trois semaines avant celle-ci : on compare");
});

/* ---------- 4. Petits défauts ---------- */
test("« 7 jours » commence à minuit, même après un changement d'heure", () => {
  for (const [maintenant, premier, veille] of [["2027-03-30", "2027-03-24", "2027-03-23"], ["2027-11-02", "2027-10-27", "2027-10-26"]]) {
    const logs = [course(veille, 5, 30, "23:30"), course(premier, 5, 30, "00:30"), course(maintenant, 5, 30, "08:00")];
    const c = C.build(logs, { now: new Date(`${maintenant}T20:00:00`), range: "7d" });
    assert.equal(new Date(c.from).getTime(), le(premier));
    assert.equal(c.totals.sessions, 2, maintenant);
  }
  assert.equal(new Date(C.build([course("2027-04-10", 5, 30)], { now: new Date("2027-04-15T20:00:00"), range: "30d" }).from).getTime(), le("2027-03-17"));
});

test("une charge garde ses deux décimales", () => {
  assert.equal(F.weight(61.25), "61,25 kg");
  assert.equal(F.recordValue("kg", 61.25), "61,25 kg");
  assert.equal(F.weight(62.5), "62,5 kg");
  assert.equal(F.weight(100), "100 kg");
  // 61,25 kg après 61,2 kg est un record qui se voit.
  assert.equal(battus([muscu("2026-12-01", { Squat: 61.2 }), muscu("2026-12-15", { Squat: 61.25 })], "2026-12-14", "2026-12-21").length, 1);
});

test("un bassin de 33,33 m est un tiers de cent mètres : 3 longueurs pour 100 m, 30 pour 1 000 m", () => {
  const longueurs = (distance, bassin) => formulas.bassin([distance, bassin])[0];
  assert.equal(longueurs(100, 33.33), "3 longueurs");
  assert.equal(longueurs(1000, 33.33), "30 longueurs");
  assert.equal(longueurs(1000, 33.3), "30 longueurs");
  assert.equal(longueurs(100, 16.67), "6 longueurs");
  assert.deepEqual(formulas.bassin([1000, 33.33]).slice(3).map(([, v]) => v.replace(/\s/g, " ")), ["1 000 m", "0 m"]);
  // Les autres bassins ne bougent pas.
  assert.equal(longueurs(1000, 25), "40 longueurs");
  assert.equal(longueurs(1010, 25), "41 longueurs");
  assert.equal(longueurs(100, 33), "4 longueurs");
  assert.equal(longueurs(100, 22.86), "5 longueurs");
  // 18,3 m (vingt yards) et 12,7 m restent ce qui est écrit : seuls les tiers de cent mètres sont reconnus.
  for (const [bassin, mur] of [[18.3, "1 006,5 m"], [12.7, "1 003,3 m"]]) assert.equal(formulas.bassin([1000, bassin])[3][1].replace(/\s/g, " "), mur);
});

test("un calculateur accepte « 1 500 » : l'espace des milliers n'est pas une erreur", () => {
  for (const ecrit of ["1 500", "1\u00a0500", "1\u202f500", " 1500 "]) assert.equal(parseField(ecrit, "number", 0, 10000), 1500, JSON.stringify(ecrit));
  assert.equal(parseField("1 500,5", "number", 0, 10000), 1500.5);
  assert.equal(parseField("12 500", "int", 0, 100000), 12500);
  // Deux nombres ne deviennent pas un seul.
  for (const ecrit of ["15 00", "1 5", "1 5000", "1  500 2", "0 500"]) assert.ok(Number.isNaN(parseField(ecrit, "number", 0, 1000000)), JSON.stringify(ecrit));
  assert.ok(Number.isNaN(parseField("1 500", "time", 0, 100000)));
});
