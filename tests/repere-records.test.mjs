// F6 — Un record par sport fête une vraie progression : dans le bon sens, dans les mêmes conditions, et jamais une première fois.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/repere", "core/progression", "sport-insights", "core/progress", "core/questions", "core/structure", "core/week-plan", "core/program-grid", "core/career", "core/reponses", "core/sommets"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const { TitanInsights: I, TitanProgress: P, TitanReponses: R, TitanSommets: A } = globalThis;
const NOW = new Date("2026-12-24T12:00:00Z");
let suite = 0;
const seance = (sport, recul, { val = 60, unit = "min", duree = 60, extras = {}, exercices, montee, ...reste } = {}) => {
  const d = new Date(NOW), id = `s${++suite}`;
  d.setUTCDate(d.getUTCDate() - recul); d.setUTCHours(8, 0, 0, 0);
  return { id, client_event_id: id, date: d.toISOString(), sport, val, unit, status: "confirmed", details: { timezone: "UTC", extras, ...(duree ? { duration: duree } : {}), ...(exercices ? { exercises: exercices } : {}), ...(montee !== undefined ? { elevation: montee } : {}) }, ...reste };
};
const golf = (recul, strokes, holes = 18) => seance("golf", recul, { extras: { holes, strokes } });
const battus = (logs, log) => P.newRecords(logs, new Date(log.date).getTime(), Infinity, NOW).filter((r) => r.log.id === log.id && !r.first && r.kind !== "duration");

test("golf : 93 coups battent 104, un nombre plus grand ne bat rien, et neuf trous ne battent pas dix-huit", () => {
  const logs = [golf(40, 104), golf(30, 99), golf(20, 101), golf(10, 48, 9), golf(3, 93)];
  const r = I.records(logs, "golf", NOW.getTime()).find((x) => x.id === "mesure:golf:coups:holes=18");
  assert.deepEqual([r.kind, r.value, r.unit, r.sens, r.label, r.log.id], ["mesure", 93, "coups", -1, "Meilleur score, 18 trous", logs[4].id]);
  assert.deepEqual(battus(logs, logs[4]).map((x) => [x.id, x.previous.value]), [["mesure:golf:coups:holes=18", 99]]);
  assert.deepEqual(battus(logs.slice(0, 3), logs[2]), []);
  assert.deepEqual(battus(logs, logs[3]), [], "la première partie de neuf trous ne bat rien");
  assert.deepEqual(P.newRecords(logs, new Date(logs[3].date).getTime(), Infinity, NOW).filter((x) => x.kind === "mesure" && x.first), [], "une première fois ne s’annonce pas");
});
test("les records du golf dans Progrès : la suite descend, le gain est positif, les sommets montent", () => {
  const logs = [golf(40, 104), golf(30, 99), golf(20, 101), golf(3, 93)];
  const { liste, dernier } = R.records(logs, { sport: "golf", now: NOW });
  assert.equal(dernier.id, "mesure:golf:coups:holes=18");
  assert.deepEqual([dernier.valeur, dernier.avant.valeur, dernier.gain, dernier.sens], [93, 99, 6, -1]);
  assert.deepEqual(dernier.suite.map((m) => m.valeur), [104, 99, 93]);
  assert.deepEqual(liste.map((r) => r.kind), ["mesure", "duration"]);
  const poids = A.marques(battus(logs, logs[3])[0], logs);
  assert.deepEqual(poids, [-104, -99, -101]);
  assert.deepEqual(R.marques([golf(3, 93)], { sport: "golf", now: NOW }), [], "une première partie n’est pas un record");
});
test("rien ne se fête pour le parachutisme, la plongée et l’apnée, hors de la durée qui existait déjà", () => {
  for (const [sport, extras] of [["skydiving", { max_altitude_m: 4000 }], ["diving", { max_depth_m: 30 }], ["freediving", { best_hold_s: 200, max_depth_m: 20, distance_m: 60 }]]) assert.ok(I.records([seance(sport, 9, { extras }), seance(sport, 2, { extras })], sport, NOW.getTime()).every((r) => r.kind === "duration"), sport);
});
test("la planche : la plus longue tenue est un record, avec un lest ou une aide elle n’en est pas un", () => {
  const planche = (recul, s, weight = 0, extras = {}) => seance("plank", recul, { extras, exercices: [{ name: "Planche", kind: "hold", setRows: [{ weight, seconds: s - 10 }, { weight, seconds: s }] }] });
  const logs = [planche(20, 60), planche(12, 150, 0, { assistance: "Élastique" }), planche(10, 90, 10), planche(5, 75)];
  const r = I.records(logs, "plank", NOW.getTime()).find((x) => x.id.startsWith("hold:"));
  assert.deepEqual([r.kind, r.value, r.unit, r.label], ["strength", 75, "s", "Planche"]);
  assert.deepEqual(battus(logs, logs[3]).map((x) => [x.id.slice(0, 5), x.previous.value]), [["hold:", 60]]);
});
test("rameur : 2 000 m plus vite, et la distance en 30 minutes", () => {
  const rame = (recul, m, min) => seance("rowing_machine", recul, { val: min, duree: min, extras: { distance_m: m } });
  const logs = [rame(20, 2000, 8.05), rame(15, 7000, 30), rame(6, 2000, 7.5), rame(3, 7200, 30)];
  assert.deepEqual(battus(logs, logs[2]).map((x) => [x.id, x.value, x.previous.value]), [["mesure:rowing_machine:rameur:distance_m=2000", 450, 483]]);
  assert.deepEqual(battus(logs, logs[3]).map((x) => [x.id, x.value, x.previous.value]), [["mesure:rowing_machine:demiheure:", 7200, 7000]]);
});

/* ---------- Une distance refaite trois fois ---------- */
const tour = (recul, duree, val = 8.42, o = {}) => seance("running", recul, { val, unit: "km", duree, montee: 60, ...o });
test("une distance refaite trois fois devient un repère personnel, pas avant", () => {
  const logs = [tour(30, 48), tour(20, 47, 8.45), tour(10, 46, 8.4)], temps = (xs) => I.records(xs, "running", NOW.getTime()).filter((r) => r.kind === "time");
  assert.deepEqual(temps(logs.slice(0, 2)), []);
  assert.deepEqual(temps(logs).map((r) => [r.id, r.value, r.perso]), [["time:running:8.42", 46, true]]);
  assert.equal(globalThis.TitanFormat.markDistance(8.42), "8,42 km");
  assert.equal(globalThis.TitanFormat.markDistance(21.1), "21,1 km");
});
test("la troisième fois, plus vite que les deux autres, est une vraie progression ; moins vite, rien ne se fête", () => {
  const logs = [tour(30, 48), tour(20, 47), tour(10, 46)];
  assert.deepEqual(battus(logs, logs[2]).filter((r) => r.kind === "time").map((r) => r.previous.value), [47]);
  const lent = [tour(30, 48), tour(20, 47), tour(10, 49)];
  assert.deepEqual(battus(lent, lent[2]).filter((r) => r.kind === "time"), []);
  // Les trois la même semaine : la marque naît, elle ne bat rien.
  assert.deepEqual(P.newRecords(logs, new Date(logs[0].date).getTime(), Infinity, NOW).filter((r) => r.kind === "time"), []);
});
test("un autre dénivelé, une autre distance, une autre nage : ce n’est pas la même boucle", () => {
  const temps = (xs) => I.records(xs, "all", NOW.getTime()).filter((r) => r.kind === "time");
  assert.deepEqual(temps([tour(30, 48), tour(20, 47), tour(10, 40, 8.42, { montee: 400 })]), []);
  assert.deepEqual(temps([tour(30, 48), tour(20, 47), tour(10, 40, 8.1)]), []);
  const nage = (recul, duree, stroke) => seance("swimming", recul, { val: 1250, unit: "m", duree, extras: { stroke, pool: "25" } });
  assert.deepEqual(temps([nage(30, 30, "Crawl"), nage(20, 29, "Crawl"), nage(10, 25, "Palmes")]), []);
  assert.deepEqual(temps([nage(30, 30, "Crawl"), nage(20, 29, "Crawl"), nage(10, 28, "Crawl")]).map((r) => r.id), ["time:swimming:1.25"]);
});
test("5 km reste 5 km, un trajet et une descente à ski n’ont pas de boucle à battre", () => {
  const temps = (xs) => I.records(xs, "all", NOW.getTime()).filter((r) => r.kind === "time").map((r) => r.id);
  assert.deepEqual(temps([tour(30, 28, 5), tour(20, 27, 5.02), tour(10, 26, 4.98)]), ["time:running:5"]);
  for (const sport of ["velotaf", "alpine_skiing"]) assert.deepEqual(temps([30, 20, 10].map((k, i) => seance(sport, k, { val: 7.3, unit: "km", duree: 25 - i }))), [], sport);
});
// F39 (changé exprès) : une boucle à soi garde sa suite et sa page ; elle ne prend plus une rangée ni la grande place de l'écran Records.
test("un repère personnel garde sa suite sans prendre la place d'une distance connue, et pas plus de cinq par sport", () => {
  const { liste, dernier, connues } = R.records([tour(30, 48), tour(20, 47), tour(10, 46)], { sport: "running", now: NOW });
  const mien = liste.find((r) => r.kind === "time"); assert.equal(dernier, null); assert.ok(!connues.includes(mien));
  assert.deepEqual([mien.id, mien.km, mien.valeur, mien.suite.map((m) => m.valeur)], ["time:running:8.42", 8.42, 46, [48, 47, 46]]);
  assert.ok(liste.every((r) => r.valeur !== null), "aucune ligne vide");
  const beaucoup = Array.from({ length: 8 }, (_, d) => [1, 2, 3].map((k) => tour(k * 9 + d, 50, 6 + d * 0.7))).flat();
  assert.equal(I.records(beaucoup, "running", NOW.getTime()).filter((r) => r.kind === "time" && r.perso).length, 5);
});
test("la règle ne dépend pas de l’ordre du carnet", () => {
  const logs = [tour(30, 48), tour(20, 47), tour(10, 46), golf(40, 104), golf(3, 93)], dire = (xs) => I.records(xs, "all", NOW.getTime()).map((r) => `${r.id}=${r.value}@${r.log.id}`).sort();
  assert.deepEqual(dire(logs), dire(logs.slice().reverse()));
});
test("sans le module du repère, les records d’avant restent les mêmes", () => {
  const garde = globalThis.TitanRepere;
  try { globalThis.TitanRepere = undefined; assert.deepEqual(I.records([golf(40, 104), golf(3, 93)], "golf", NOW.getTime()).map((r) => r.kind), ["duration"]); } finally { globalThis.TitanRepere = garde; }
});
test("cinq ans de carnet se lisent vite", () => {
  const logs = Array.from({ length: 2600 }, (_, k) => tour(k * 0.7, 40 + (k % 9), 5 + ((k * 37) % 1700) / 100));
  const debut = performance.now(); I.records(logs, "running", NOW.getTime());
  assert.ok(performance.now() - debut < 400);
});
