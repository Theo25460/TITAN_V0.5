// Prévoir une séance un jour précis (HUMAN DESIGN III, lot L4) : une seule fois ou chaque semaine, une durée ou une distance. Le module
// n'écrit que dans la forme déjà lue par le site et l'application publiés (schedule.weeks[lundi].ref.days et occ, semaine type).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("../js/core/format.js");
require("../js/training-store.js");
require("../js/core/sports-catalog.js");
require("../js/core/sports.js");
globalThis.TitanSports.ensure();
const W = require("../js/core/week-plan.js");
const P = require("../js/core/prevision.js");

const JEUDI = "2026-12-24", LUNDI = "2026-12-21", VENDREDI = "2026-12-25", AT = "2026-12-24T09:00:00.000Z", ZONE = "Europe/Paris";
const TYPE = { monday: { sport: "muscu_gym", minutes: 60, note: "Haut du corps" }, thursday: { sport: "running", minutes: 45, note: "" }, saturday: { sport: "trail", minutes: 120, note: "Sortie longue" } };
const copie = (v) => JSON.parse(JSON.stringify(v));
const opts = (plus = {}) => ({ today: JEUDI, at: AT, ...plus });
const vue = (schedule, logs = [], week = JEUDI) => W.week(schedule, logs, { week, today: JEUDI, zone: ZONE });
const du = (schedule, jour, logs = []) => P.semaine(vue(schedule, logs, jour), logs, { today: JEUDI, zone: ZONE }).jours.find((j) => j.jour === jour);
const seance = (id, sport, jour, plus = {}) => ({ id, client_event_id: id, sport, date: `${jour}T17:00:00.000Z`, val: 45, unit: "min", ...plus });

test("une distance s'écrit au début du repère, et se relit ; un repère libre reste un repère", () => {
  assert.deepEqual(P.ecrireMesure({ km: 8 }), { minutes: null, note: "8 km" });
  assert.deepEqual(P.ecrireMesure({ km: 10.5, note: "Allure facile" }), { minutes: null, note: "10,5 km · Allure facile" });
  assert.deepEqual(P.ecrireMesure({ minutes: 45, note: "  Fractionné " }), { minutes: 45, note: "Fractionné" });
  assert.deepEqual(P.lireMesure({ minutes: null, note: "10,5 km · Allure facile" }), { minutes: null, km: 10.5, note: "Allure facile" });
  assert.deepEqual(P.lireMesure({ minutes: 45, note: "8 km faciles" }), { minutes: 45, km: null, note: "8 km faciles" });
  assert.deepEqual(P.lireMesure({ minutes: null, note: "" }), { minutes: null, km: null, note: "" });
  assert.ok(P.ecrireMesure({ km: 8, note: "x".repeat(200) }).note.length <= 80, "le serveur garde 80 caractères");
});

test("une seule fois : le jour choisi reçoit la séance, la semaine type et les autres semaines ne changent pas", () => {
  const avant = copie(TYPE), r = P.prevoir(TYPE, { jour: VENDREDI, sport: "running", minutes: 45 }, opts());
  assert.deepEqual(TYPE, avant, "l'entrée n'est pas modifiée");
  assert.deepEqual(W.typeDays(r.schedule), W.typeDays(TYPE));
  assert.equal(r.des, null);
  assert.deepEqual(du(r.schedule, VENDREDI).prevues.map((o) => [o.sport, o.minutes, o.etat]), [["running", 45, "avenir"]]);
  assert.deepEqual(du(r.schedule, "2027-01-01").prevues, []);
  // Les séances déjà prévues cette semaine sont toujours là.
  assert.deepEqual(vue(r.schedule).occurrences.map((o) => o.planned.sport), ["muscu_gym", "running", "running", "trail"]);
});

test("les clients publiés la lisent : elle est dans le programme de sa semaine, sous sa forme habituelle", () => {
  const { schedule, id } = P.prevoir({}, { jour: VENDREDI, sport: "running", km: 8 }, opts());
  assert.equal(id, `${LUNDI}/4`);
  const o = vue(schedule).occurrences.find((x) => x.id === id);
  assert.deepEqual(o.planned, { day: VENDREDI, sport: "running", minutes: null, note: "8 km" });
  assert.deepEqual(Object.keys(schedule), ["weeks"], "rien d'autre n'est écrit");
});

test("une séance faite ce jour-là se relie toute seule", () => {
  const { schedule } = P.prevoir({}, { jour: VENDREDI, sport: "running", minutes: 45 }, opts());
  const logs = [seance("a", "running", VENDREDI)];
  const j = du(schedule, VENDREDI, logs);
  assert.deepEqual([j.faites.length, j.prevues.length], [1, 0]);
  assert.equal(j.faites[0].log.id, "a");
});

test("chaque semaine : ce jour-là cette semaine, puis tous les suivants dès lundi", () => {
  const r = P.prevoir(TYPE, { jour: VENDREDI, sport: "swimming", minutes: 30, chaque: true }, opts());
  assert.equal(r.des, "2026-12-28");
  for (const jour of [VENDREDI, "2027-01-01", "2027-01-08"]) assert.equal(du(r.schedule, jour).prevues[0]?.sport, "swimming", jour);
  assert.deepEqual(vue(r.schedule).occurrences.map((o) => o.planned.sport), ["muscu_gym", "running", "swimming", "trail"]);
});

test("chaque semaine, dans une semaine vide : elle s'applique tout de suite, sans écrire deux fois", () => {
  const r = P.prevoir({}, { jour: VENDREDI, sport: "running", minutes: 45, chaque: true }, opts());
  assert.equal(r.des, LUNDI);
  assert.equal(vue(r.schedule).occurrences.length, 1);
  assert.equal(du(r.schedule, "2027-01-01").prevues.length, 1);
});

test("chaque semaine ne laisse pas derrière une semaine à venir où une séance unique était déjà posée", () => {
  const une = P.prevoir(TYPE, { jour: "2027-01-06", sport: "yoga", minutes: 30 }, opts()).schedule;
  const r = P.prevoir(une, { jour: VENDREDI, sport: "running", minutes: 45, chaque: true }, opts());
  assert.equal(du(r.schedule, "2027-01-08").prevues[0]?.sport, "running");
  assert.equal(du(r.schedule, "2027-01-06").prevues[0]?.sport, "yoga", "la séance unique reste");
});

test("un jour déjà occupé reçoit une seconde séance : rien n'est écrasé", () => {
  const r = P.prevoir(TYPE, { jour: "2026-12-26", sport: "yoga", minutes: 30 }, opts());
  assert.deepEqual(du(r.schedule, "2026-12-26").prevues.map((o) => o.sport).sort(), ["trail", "yoga"]);
});

test("un jour libéré par un report accueille une autre séance, et la reportée reste où elle est", () => {
  const reporte = P.reporter(TYPE, `${LUNDI}/3`, VENDREDI, opts()).schedule;
  const r = P.prevoir(reporte, { jour: JEUDI, sport: "yoga", minutes: 30 }, opts());
  assert.deepEqual(du(r.schedule, JEUDI).prevues.map((o) => o.sport), ["yoga"]);
  assert.deepEqual(du(r.schedule, VENDREDI).prevues.map((o) => [o.sport, o.minutes]), [["running", 45]]);
});

test("sept séances par semaine au plus : la huitième est refusée, avec un code", () => {
  let s = {};
  for (let i = 0; i < 7; i++) s = P.prevoir(s, { jour: W.addDays("2026-12-28", i), sport: "running", minutes: 30 }, opts()).schedule;
  assert.throws(() => P.prevoir(s, { jour: "2026-12-30", sport: "yoga", minutes: 30 }, opts()), /PLEINE/);
});

test("un jour passé, un sport inconnu ou une date fausse sont refusés", () => {
  assert.throws(() => P.prevoir({}, { jour: "2026-12-23", sport: "running" }, opts()), /PASSE/);
  assert.throws(() => P.prevoir({}, { jour: VENDREDI, sport: "" }, opts()), /SPORT/);
  assert.throws(() => P.prevoir({}, { jour: "2026-13-40", sport: "running" }, opts()), /JOUR/);
});

test("modifier une séance prévue la remplace, le même jour ou un autre", () => {
  const id = `${LUNDI}/5`;
  const meme = P.prevoir(TYPE, { jour: "2026-12-26", sport: "trail", km: 15, remplace: id }, opts());
  assert.deepEqual(du(meme.schedule, "2026-12-26").prevues.map((o) => [o.id, o.sport, o.minutes, o.km]), [[id, "trail", null, 15]]);
  const autre = P.prevoir(TYPE, { jour: "2026-12-27", sport: "hiking", minutes: 90, remplace: id }, opts());
  assert.deepEqual(du(autre.schedule, "2026-12-26").prevues, []);
  assert.deepEqual(du(autre.schedule, "2026-12-27").prevues.map((o) => [o.sport, o.minutes]), [["hiking", 90]]);
});

test("reporter dans la semaine garde l'identité ; revenir au jour prévu efface le report", () => {
  const id = `${LUNDI}/5`;
  const r = P.reporter(TYPE, id, "2026-12-27", opts());
  assert.equal(r.id, id);
  assert.deepEqual(du(r.schedule, "2026-12-27").prevues.map((o) => [o.id, o.titre, o.minutes]), [[id, "Sortie longue", 120]]);
  const retour = P.reporter(r.schedule, id, "2026-12-26", opts());
  assert.equal(vue(retour.schedule).occurrences.find((o) => o.id === id).decision, null);
});

test("reporter la semaine suivante : retirée d'ici, posée là-bas avec ses mesures", () => {
  const r = P.reporter(TYPE, `${LUNDI}/5`, "2026-12-29", opts());
  assert.deepEqual(du(r.schedule, "2026-12-26").prevues, []);
  assert.deepEqual(du(r.schedule, "2026-12-29").prevues.map((o) => [o.titre, o.sport, o.minutes]), [["Sortie longue", "trail", 120]]);
  assert.equal(du(r.schedule, "2027-01-02").prevues[0].sport, "trail", "celle de la semaine suivante reste");
});

test("un changement de sport reste après un report", () => {
  const change = W.decide(TYPE, `${LUNDI}/5`, { kind: "replace", sport: "cycling" }, opts());
  const r = P.reporter(change, `${LUNDI}/5`, "2026-12-27", opts());
  assert.deepEqual(du(r.schedule, "2026-12-27").prevues.map((o) => o.sport), ["cycling"]);
});

test("retirer : cette fois seulement, ou toutes les suivantes", () => {
  const id = `${LUNDI}/5`;
  const une = P.retirer(TYPE, id, opts());
  assert.deepEqual(du(une.schedule, "2026-12-26").prevues, []);
  assert.equal(du(une.schedule, "2027-01-02").prevues.length, 1);
  const toutes = P.retirer(TYPE, id, opts({ chaque: true }));
  for (const jour of ["2026-12-26", "2027-01-02", "2027-01-09"]) assert.deepEqual(du(toutes.schedule, jour).prevues, [], jour);
  assert.equal(du(toutes.schedule, "2026-12-28").prevues.length, 1, "le lundi reste");
});

test("prévoir là où une séance a été retirée réutilise la place", () => {
  const vide = P.retirer(TYPE, `${LUNDI}/5`, opts()).schedule;
  const r = P.prevoir(vide, { jour: "2026-12-26", sport: "yoga", minutes: 30 }, opts());
  assert.equal(r.id, `${LUNDI}/5`);
  assert.deepEqual(du(r.schedule, "2026-12-26").prevues.map((o) => o.sport), ["yoga"]);
});

test("chaque semaine se lit : la séance vient-elle de la semaine type ?", () => {
  assert.equal(P.chaqueSemaine(TYPE, `${LUNDI}/5`), true);
  const { schedule, id } = P.prevoir(TYPE, { jour: VENDREDI, sport: "running", minutes: 45 }, opts());
  assert.equal(P.chaqueSemaine(schedule, id), false);
});

test("la fusion de deux appareils garde la séance posée une seule fois", () => {
  const serveur = W.decide(TYPE, `${LUNDI}/3`, { kind: "move", day: VENDREDI }, { today: JEUDI, at: "2026-12-22T08:00:00.000Z" });
  const local = P.prevoir(serveur, { jour: "2026-12-27", sport: "yoga", minutes: 30 }, opts()).schedule;
  assert.deepEqual(du(W.merge(local, serveur), "2026-12-27").prevues.map((o) => o.sport), ["yoga"]);
});

test("dans un bloc d'entraînement, la séance posée s'ajoute au programme du bloc", () => {
  require("../js/core/training-block.js");
  const B = globalThis.TitanTrainingBlock;
  const jours = [null, { sport: "running", minutes: 40, note: "" }, null, null, null, null, null];
  const bloc = B.create({}, { title: "10 km", start: LUNDI, weeks: [0, 1, 2, 3].map(() => ({ days: jours })), intent: "" }, { today: "2026-12-21", at: "2026-12-21T08:00:00.000Z", logs: [], pauses: [], zone: ZONE }).schedule;
  const r = P.prevoir(bloc, { jour: "2026-12-30", sport: "yoga", minutes: 30 }, opts());
  const v = vue(r.schedule, [], "2026-12-30");
  assert.deepEqual(v.occurrences.map((o) => o.planned.sport), ["running", "yoga"]);
  assert.ok(v.reference.block, "la semaine sait toujours qu'elle est dans le bloc");
});

test("la semaine : sept jours, ce qui est fait et ce qui reste, sur la même ligne", () => {
  const logs = [seance("a", "muscu_gym", LUNDI), seance("b", "cycling", "2026-12-23")];
  const s = P.semaine(vue(TYPE, logs), logs, { today: JEUDI, zone: ZONE });
  assert.equal(s.jours.length, 7);
  assert.deepEqual(s.jours.map((j) => [j.faites.length, j.prevues.length]), [[1, 0], [0, 0], [1, 0], [0, 1], [0, 0], [0, 1], [0, 0]]);
  assert.equal(s.jours[3].aujourdhui, true);
  assert.equal(s.jours[3].prevues[0].etat, "aujourdhui");
  assert.deepEqual([s.faites, s.restantes, s.prevues, s.enPlus], [2, 2, 3, 1]);
});

test("une séance non faite reste dans la semaine, avec celles qui pourraient la remplacer", () => {
  const logs = [seance("b", "cycling", LUNDI)];
  const s = P.semaine(vue(TYPE, logs), logs, { today: JEUDI, zone: ZONE });
  assert.equal(s.jours[0].prevues[0].etat, "manquee");
  assert.deepEqual(s.jours[0].prevues[0].candidats, ["b"]);
  assert.equal(P.semaine(vue(TYPE), [], { today: JEUDI, zone: ZONE }).jours[0].prevues[0].etat, "manquee");
});

test("le mois : des semaines entières, le passé ne montre que ce qui est fait", () => {
  const logs = [seance("a", "running", "2026-12-01"), seance("b", "running", "2026-12-08"), seance("c", "running", "2026-11-30")];
  const m = P.mois(TYPE, logs, { mois: "2026-12", today: JEUDI, zone: ZONE });
  assert.equal(m.semaines.length, 5);
  assert.equal(m.semaines[0][0].jour, "2026-11-30");
  assert.equal(m.semaines[0][0].dehors, true);
  assert.equal(m.semaines.at(-1).at(-1).jour, "2027-01-03");
  assert.deepEqual([m.faites, m.prevues], [2, 4], "le 24, le 26, le 28 et le 31 décembre");
  assert.deepEqual(m.semaines[1].flatMap((j) => j.prevues), [], "rien n'est dit manqué dans les semaines d'avant");
});
