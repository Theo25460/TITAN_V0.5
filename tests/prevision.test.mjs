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

/* ---------- Rien ne se perd en silence (relecture du lot L4) ---------- */
const TB = require("../js/core/training-block.js");
const quand = (h, plus = {}) => opts({ at: `2026-12-24T${h}:00.000Z`, ...plus });
const sports = (schedule, jour, logs) => du(schedule, jour, logs).prevues.map((o) => o.sport).sort();
const programme = (schedule, start, jours, at = "10:00") => TB.create(schedule, { title: "Tenir", start, weeks: [0, 1, 2, 3].map(() => ({ days: jours })), intent: "" }, { ...quand(at), logs: [], pauses: [], zone: ZONE });

test("chaque semaine, un jour déjà pris : refusé, la séance habituelle est nommée ; remplacer se demande", () => {
  const choix = { jour: "2026-12-31", sport: "swimming", minutes: 30, chaque: true };
  assert.throws(() => P.prevoir(TYPE, choix, opts()), /OCCUPEE/);
  assert.equal(P.occupante(TYPE, choix)?.sport, "running");
  const r = P.prevoir(TYPE, { ...choix, remplacer: true }, opts()).schedule;
  for (const jour of ["2026-12-31", "2027-01-07"]) assert.deepEqual(sports(r, jour), ["swimming"], jour);
  assert.deepEqual(sports(P.prevoir(TYPE, { ...choix, chaque: false }, opts()).schedule, "2026-12-31"), ["running", "swimming"]);
  // Celle qu'on change n'a pas à se demander pardon.
  assert.equal(P.occupante(TYPE, { ...choix, remplace: "2026-12-28/3" }), null);
  assert.deepEqual(sports(P.prevoir(TYPE, { ...choix, remplace: "2026-12-28/3" }, opts()).schedule, "2027-01-07"), ["swimming"]);
  // Une séance posée une fois ce jour-là, que l'on veut chaque semaine, ne prend pas non plus la place de l'habituelle.
  const une = P.prevoir(TYPE, { jour: "2026-12-31", sport: "yoga", minutes: 30 }, opts());
  assert.throws(() => P.prevoir(une.schedule, { jour: "2026-12-31", sport: "yoga", minutes: 30, chaque: true, remplace: une.id }, opts()), /OCCUPEE/);
});

test("remplacer chaque jeudi, dès cette semaine : la séance de ce jeudi change aussi", () => {
  const r = P.prevoir(TYPE, { jour: JEUDI, sport: "swimming", minutes: 30, chaque: true, remplacer: true }, opts()).schedule;
  for (const jour of [JEUDI, "2026-12-31"]) assert.deepEqual(sports(r, jour), ["swimming"], jour);
});

test("chaque semaine à partir d'un jour choisi : rien avant ce jour", () => {
  const r = P.prevoir({}, { jour: "2027-01-14", sport: "running", minutes: 45, chaque: true }, opts());
  assert.equal(r.des, "2027-01-11");
  for (const jour of [JEUDI, "2026-12-31", "2027-01-07"]) assert.deepEqual(sports(r.schedule, jour), [], jour);
  for (const jour of ["2027-01-14", "2027-01-21"]) assert.deepEqual(sports(r.schedule, jour), ["running"], jour);
  // Une autre, plus tôt, ne ramène pas la première avant son jour, et ne l'efface pas.
  const deux = P.prevoir(r.schedule, { jour: "2026-12-29", sport: "yoga", minutes: 30, chaque: true }, quand("09:30")).schedule;
  assert.deepEqual(["2026-12-31", "2027-01-07", "2027-01-14"].map((j) => sports(deux, j).length), [0, 0, 1]);
  assert.deepEqual(["2026-12-22", "2026-12-29", "2027-01-05", "2027-01-19"].map((j) => sports(deux, j).length), [0, 1, 1, 1]);
  // Retirée « chaque jeudi » depuis la deuxième : la première reste.
  const sans = P.retirer(r.schedule, "2027-01-18/3", quand("09:40", { chaque: true })).schedule;
  assert.deepEqual(["2027-01-14", "2027-01-21", "2027-01-28"].map((j) => sports(sans, j).length), [1, 0, 0]);
});

test("un programme créé garde les séances posées une fois, même un jour qu'il prend", () => {
  const jours = [null, { sport: "running", minutes: 40, note: "" }, { sport: "running", minutes: 30, note: "" }, null, null, null, null];
  const yoga = P.prevoir({}, { jour: "2026-12-30", sport: "yoga", minutes: 30, note: "Avec Léa" }, quand("09:00")).schedule;
  const cree = programme(yoga, "2026-12-28", jours).schedule;
  assert.deepEqual(sports(cree, "2026-12-30"), ["running", "yoga"]);
  assert.deepEqual(sports(cree, "2026-12-29"), ["running"]);
  assert.equal(du(cree, "2026-12-30").prevues.find((p) => p.sport === "yoga").note, "Avec Léa");
  assert.ok(vue(cree, [], "2026-12-30").reference.block, "la semaine reste celle du programme");
  // Changer le programme ensuite, puis le retirer : toujours là, une seule fois.
  const id = Object.keys(cree.blocks)[0], plus = jours.map((d) => (d ? { ...d, minutes: 60 } : null));
  const change = TB.editWeek(cree, id, { index: 0, days: plus }, { ...quand("11:00"), logs: [], pauses: [], zone: ZONE }).schedule;
  assert.deepEqual(sports(change, "2026-12-30"), ["running", "yoga"]);
  assert.equal(du(change, "2026-12-29").prevues[0].minutes, 60);
  const retire = TB.remove(change, id, { ...quand("12:00"), logs: [], pauses: [], zone: ZONE }).schedule;
  assert.deepEqual(sports(retire, "2026-12-30"), ["yoga"]);
  assert.deepEqual(sports(retire, "2026-12-29"), []);
});

test("une séance du programme changée une fois le reste quand une autre semaine du programme change", () => {
  const jours = [null, { sport: "running", minutes: 40, note: "" }, null, null, null, null, null], o = { logs: [], pauses: [], zone: ZONE };
  const cree = programme({}, "2026-12-28", jours).schedule, id = Object.keys(cree.blocks)[0];
  const court = P.prevoir(cree, { jour: "2026-12-29", sport: "running", minutes: 20, remplace: "2026-12-28/1" }, quand("10:30")).schedule;
  assert.equal(du(court, "2026-12-29").prevues[0].minutes, 20);
  const change = TB.editWeek(court, id, { index: 2, days: jours.map((d) => (d ? { ...d, minutes: 60 } : null)) }, { ...quand("11:00"), ...o }).schedule;
  assert.deepEqual([du(change, "2026-12-29").prevues.map((p) => p.minutes), du(change, "2027-01-12").prevues.map((p) => p.minutes)], [[20], [60]]);
  // Le programme a changé ce jour-là : c'est lui qui parle.
  const meme = TB.editWeek(court, id, { index: 0, days: jours.map((d) => (d ? { ...d, minutes: 60 } : null)) }, { ...quand("11:00"), ...o }).schedule;
  assert.deepEqual(du(meme, "2026-12-29").prevues.map((p) => p.minutes), [60]);
});

test("deux appareils posent chacun une séance : les deux restent, dans les deux sens, et le même jour aussi", () => {
  const paire = (a, b) => [P.prevoir(TYPE, a, quand("09:00")).schedule, P.prevoir(TYPE, b, quand("09:05")).schedule];
  for (const [x, y, attendu] of [
    [{ jour: "2026-12-29", sport: "running", minutes: 45 }, { jour: "2027-01-01", sport: "cycling", minutes: 60 }, { "2026-12-29": ["running"], "2027-01-01": ["cycling"] }],
    [{ jour: "2026-12-29", sport: "running", minutes: 45 }, { jour: "2026-12-29", sport: "cycling", minutes: 60 }, { "2026-12-29": ["cycling", "running"] }],
  ]) {
    const [a, b] = paire(x, y);
    for (const reunie of [W.merge(a, b), W.merge(b, a)]) {
      for (const [jour, s] of Object.entries(attendu)) assert.deepEqual(sports(reunie, jour), s, jour);
      assert.deepEqual(vue(reunie, [], "2026-12-29").occurrences.map((o) => o.planned.sport).filter((s) => ["muscu_gym", "trail"].includes(s)).length, 2, "la semaine habituelle est entière");
      // Un client plus ancien lit la même semaine, dans la forme qu'il connaît.
      assert.equal(reunie.weeks["2026-12-28"].ref.days.filter(Boolean).length, vue(reunie, [], "2026-12-29").occurrences.length);
    }
  }
});

test("deux appareils : une séance retirée ou changée ailleurs ne revient pas", () => {
  const base = P.prevoir(TYPE, { jour: "2026-12-29", sport: "running", minutes: 45 }, quand("08:00")).schedule, id = "2026-12-28/1";
  const autre = P.prevoir(base, { jour: "2027-01-01", sport: "cycling", minutes: 60 }, quand("09:05")).schedule;
  const retiree = P.retirer(base, id, quand("09:00")).schedule, changee = P.prevoir(base, { jour: "2026-12-29", sport: "yoga", minutes: 30, remplace: id }, quand("09:00")).schedule;
  const reprise = P.prevoir(retiree, { jour: "2026-12-29", sport: "hiking", minutes: 90 }, quand("09:02")).schedule;
  for (const [ici, attendu] of [[retiree, []], [changee, ["yoga"]], [reprise, ["hiking"]]]) for (const reunie of [W.merge(ici, autre), W.merge(autre, ici)]) {
    assert.deepEqual(sports(reunie, "2026-12-29"), attendu);
    assert.deepEqual(sports(reunie, "2027-01-01"), ["cycling"]);
  }
});

test("dans une semaine de programme, une séance identique à la semaine type n'est pas « chaque semaine »", () => {
  const jours = [null, null, null, { sport: "running", minutes: 45, note: "" }, null, null, null];
  const cree = programme(TYPE, "2026-12-28", jours).schedule;
  assert.equal(P.chaqueSemaine(cree, "2026-12-28/3"), false);
  assert.equal(P.enProgramme(cree, "2026-12-31"), true);
  assert.equal(P.enProgramme(cree, JEUDI), false);
  assert.equal(P.chaqueSemaine(cree, `${LUNDI}/3`), true);
  // Posée une fois, même à l'identique de la semaine type d'un autre moment : une fois.
  const une = P.prevoir({}, { jour: "2026-12-31", sport: "running", minutes: 45 }, opts());
  const plusTard = P.prevoir(une.schedule, { jour: "2027-01-07", sport: "running", minutes: 45, chaque: true }, quand("09:10")).schedule;
  assert.equal(P.chaqueSemaine(plusTard, une.id), false);
});

test("deux séances du même sport le même jour : celle du matin, déjà notée, ne remplace pas celle qu'on prévoit ce soir", () => {
  const matin = { ...seance("m", "running", JEUDI), date: `${JEUDI}T06:00:00.000Z`, created_at: `${JEUDI}T07:00:00.000Z` };
  const soir = { ...seance("s", "running", JEUDI), date: `${JEUDI}T18:00:00.000Z`, created_at: `${JEUDI}T19:00:00.000Z` };
  const { schedule } = P.prevoir({}, { jour: JEUDI, sport: "running", minutes: 30 }, opts());
  assert.deepEqual([du(schedule, JEUDI, [matin]).faites.length, du(schedule, JEUDI, [matin]).prevues.map((p) => p.etat)], [1, ["aujourdhui"]]);
  const j = du(schedule, JEUDI, [matin, soir]);
  assert.deepEqual([j.faites.map((f) => Boolean(f.prevue)), j.prevues.length], [[false, true], 0]);
  // Avec la séance habituelle du jeudi : le matin est la sienne, le soir reste prévu.
  const deux = P.prevoir(TYPE, { jour: JEUDI, sport: "running", minutes: 30 }, opts()).schedule;
  assert.deepEqual([du(deux, JEUDI, [matin]).faites[0].prevue, du(deux, JEUDI, [matin]).prevues.length], [`${LUNDI}/3`, 1]);
  assert.equal(du(deux, JEUDI, [matin, soir]).prevues.length, 0);
});

test("un programme neuf ne perd pas une séance à cause d'une autre, retirée ce jour-là avant lui", () => {
  const sans = P.retirer(TYPE, "2026-12-28/0", quand("09:00")).schedule;
  assert.deepEqual(sports(sans, "2026-12-28"), []);
  const jours = [{ sport: "cycling", minutes: 40, note: "" }, null, null, null, null, null, null];
  assert.deepEqual(sports(programme(sans, "2026-12-28", jours).schedule, "2026-12-28"), ["cycling"]);
  // Le même sport : « pas cette fois » vaut toujours.
  const meme = jours.map((d) => (d ? { ...d, sport: "muscu_gym" } : null));
  assert.deepEqual(sports(programme(sans, "2026-12-28", meme).schedule, "2026-12-28"), []);
});

test("« Annuler » rend à la séance ce qu'elle avait avant : rien, un autre jour, ou une séance reliée", () => {
  const id = `${LUNDI}/3`;
  const retiree = P.retirer(TYPE, id, quand("09:00")).schedule;
  assert.deepEqual(sports(P.retablir(retiree, id, TYPE, quand("09:01")).schedule, JEUDI), ["running"]);
  const bougee = P.reporter(TYPE, id, VENDREDI, quand("09:00")).schedule, puis = P.retirer(bougee, id, quand("09:05")).schedule;
  const rendue = P.retablir(puis, id, bougee, quand("09:06")).schedule;
  assert.deepEqual([sports(rendue, JEUDI), sports(rendue, VENDREDI)], [[], ["running"]]);
  const mardi = { ...seance("m", "cycling", "2026-12-22") }, liee = W.decide(TYPE, id, { kind: "link", session: "m" }, quand("09:10"));
  assert.equal(du(liee, JEUDI, [mardi]).prevues.length, 0);
  assert.equal(du(P.retablir(liee, id, TYPE, quand("09:11")).schedule, JEUDI, [mardi]).prevues.length, 1);
});

test("l'horloge d'un appareil avance : la décision prise ailleurs sur la séance posée compte quand même", () => {
  const pose = P.prevoir({}, { jour: "2026-12-29", sport: "running", minutes: 45 }, quand("10:30")), sans = P.retirer(pose.schedule, pose.id, quand("10:00")).schedule;
  assert.deepEqual(sports(sans, "2026-12-29"), []);
  assert.deepEqual(sports(W.merge(pose.schedule, sans), "2026-12-29"), []);
});

test("deux appareils posent au même endroit, l'un retire ou déplace la sienne ensuite : l'autre n'est pas touchée", () => {
  const a = P.prevoir({}, { jour: "2026-12-29", sport: "running", minutes: 45 }, quand("10:00")), b = P.prevoir({}, { jour: "2026-12-29", sport: "yoga", minutes: 30 }, quand("10:05"));
  const retiree = P.retirer(a.schedule, a.id, quand("10:10")).schedule, bougee = P.reporter(a.schedule, a.id, "2027-01-01", quand("10:10")).schedule;
  for (const m of [W.merge(retiree, b.schedule), W.merge(b.schedule, retiree)]) assert.deepEqual(sports(m, "2026-12-29"), ["yoga"]);
  for (const m of [W.merge(bougee, b.schedule), W.merge(b.schedule, bougee)]) assert.deepEqual([sports(m, "2026-12-29"), sports(m, "2027-01-01")], [["yoga"], ["running"]]);
});

test("une version publiée qui réécrit la semaine n'y ramène pas une séance retirée", () => {
  const pose = P.prevoir({}, { jour: "2026-12-29", sport: "running", minutes: 45 }, quand("10:00")), sans = P.retirer(pose.schedule, pose.id, quand("10:05")).schedule;
  const ancienne = { ...sans, weeks: Object.fromEntries(Object.entries(sans.weeks).map(([k, { v, ref, occ }]) => [k, { v, ref, occ }])) };
  assert.deepEqual(sports(ancienne, "2026-12-29"), []);
});
