// La première semaine d'un inscrit (R8, points 2 et 5) : quand se pose chaque question, ce qui est déjà prévu, le fichier de calendrier, et la
// semaine tenue dès la première pour qui choisit deux jours. Module pur, partagé avec l'application : js/core/prochaine.js.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const m of ["core/format", "training-store", "sport-insights", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/effort", "core/progress", "core/week-plan", "core/prevision", "core/accueil"]) require(`../js/${m}.js`);
globalThis.TitanSports.ensure();
const Q = require("../js/core/prochaine.js");

const MAINTENANT = new Date("2026-12-26T18:00:00"), AUJOURDHUI = "2026-12-26", JOUR = 86400000;
/** n : il y a combien de jours, à dix heures. Le 26 décembre 2026 est un samedi. */
const seance = (n, sport = "running", plus = {}) => { const d = new Date(MAINTENANT); d.setDate(d.getDate() - n); d.setHours(10, 0, 0, 0); return { id: `s${n}-${sport}`, client_event_id: `s${n}-${sport}`, sport, date: d.toISOString(), val: 30, unit: "min", details: { duration: 30 }, ...plus }; };
const demander = (ctx) => Q.question({ now: MAINTENANT, ...ctx });
const ilYA = (jours) => MAINTENANT.getTime() - jours * JOUR;

test("aucune séance : aucune question", () => {
  assert.equal(demander({ logs: [] }), null);
  assert.equal(demander({ logs: [], vient: true }), null);
  assert.equal(demander({ logs: [seance(0, "running", { archived_at: "2026-12-26" })] }), null);
});

test("après la première séance : la prochaine, sauf si une séance est déjà prévue", () => {
  assert.equal(demander({ logs: [seance(0)] }), "jour");
  assert.equal(demander({ logs: [seance(0)], prevue: true }), null);
  assert.equal(demander({ logs: [seance(1)] }), null, "le lendemain, l'Accueil propose une séance, pas une question");
  assert.equal(demander({ logs: [seance(1)], vient: true }), "jour", "une séance d'hier notée à l'instant compte aussi");
});

test("« Je ne sais pas » n'est pas redemandé avant trente jours", () => {
  assert.equal(demander({ logs: [seance(0)], refus: { jour: ilYA(0) } }), null);
  const trois = [seance(0), seance(2), seance(4)];
  assert.equal(demander({ logs: trois, cible: 2, refus: { jour: ilYA(29.9) } }), null);
  assert.equal(demander({ logs: trois, cible: 2, refus: { jour: ilYA(30) } }), "jour");
  assert.equal(demander({ logs: trois, cible: 2, prevue: true, refus: { jour: ilYA(30) } }), null);
  assert.equal(demander({ logs: trois, cible: 2 }), null, "qui n'a rien refusé n'est jamais relancé");
  assert.equal(demander({ logs: [seance(0)], refus: { jour: ilYA(-3) } }), "jour", "une horloge changée ne fait pas taire");
  assert.equal(demander({ logs: [seance(0)], refus: { jour: ilYA(0) + 500 } }), null, "une réponse donnée après l'heure lue par l'écran compte déjà");
});

test("après la deuxième séance : les jours visés, une fois, et jamais à qui en a déjà", () => {
  const deux = [seance(0), seance(2)];
  assert.equal(demander({ logs: deux }), "but");
  assert.equal(demander({ logs: deux, cible: 3 }), null, "un objectif existant ne se redemande pas");
  assert.equal(demander({ logs: deux, refus: { but: ilYA(3) } }), null);
  assert.equal(demander({ logs: deux, refus: { but: ilYA(31) } }), "but");
  assert.equal(demander({ logs: deux, refus: { jour: ilYA(31) } }), "but", "une question à la fois");
  assert.equal(demander({ logs: [seance(0)] }), "jour", "pas dès la première séance");
});

test("les jours visés : ce qui est gardé se garde, ce qui manque reste absent", () => {
  assert.deepEqual([3, "4", 9, 0, -2, null, undefined, "", "x"].map(Q.cible), [3, 4, 7, 3, 1, null, null, null, null]);
});

test("choisir deux jours et faire deux séances : la semaine est tenue dès la première", () => {
  const deux = [seance(0), seance(2)], P = globalThis.TitanProgress, A = globalThis.TitanAccueil;
  const c = P.cadence(deux, { target: 2, now: MAINTENANT });
  assert.equal(c.lifetimeHeld, 1);
  assert.deepEqual(A.tete(deux, { cible: 2, choisie: true, now: MAINTENANT }), { etat: "jours", jours: 2, cible: 2, minutes: 60 });
  assert.equal(A.tete(deux, { cible: null, now: MAINTENANT }).cible, null, "sans choix, aucun ratio");
  const vieux = [seance(0), seance(40)];
  assert.equal(A.tete(vieux, { cible: null, now: MAINTENANT }).cible, null, "même après deux semaines");
  assert.deepEqual(A.tete([seance(40)], { cible: null, now: MAINTENANT }), { etat: "attente", jours: 0, cible: null, minutes: 0 }, "ni « Objectif : null »");
  assert.equal(A.tete(deux, { cible: 3, now: MAINTENANT }).cible, null, "un objectif posé d'office attend toujours deux semaines");
});

test("ce qui est prévu se lit sur les semaines qui viennent, demain compris quand il change de semaine", () => {
  const V = globalThis.TitanPrevision, o = { today: AUJOURDHUI, zone: "Europe/Paris" };
  assert.deepEqual(Q.avenir({}, [], o), []);
  const lundi = V.prevoir({}, { jour: "2026-12-28", sport: "cycling", minutes: 45 }, { today: AUJOURDHUI }).schedule;
  assert.deepEqual(Q.avenir(lundi, [seance(0)], o).map((p) => [p.jour, p.sport, p.minutes]), [["2026-12-28", "cycling", 45]]);
  const deux = V.prevoir(lundi, { jour: AUJOURDHUI, sport: "yoga", minutes: 20 }, { today: AUJOURDHUI }).schedule;
  assert.deepEqual(Q.avenir(deux, [], o).map((p) => p.sport), ["yoga", "cycling"]);
  assert.deepEqual(Q.avenir(deux, [], { ...o, apres: true }).map((p) => p.sport), ["cycling"]);
});

test("le fichier de calendrier : une heure locale, une fin, aucune alarme", () => {
  const ics = Q.calendrier({ id: "2026-12-28/0", jour: "2026-12-28", titre: "Vélo, 45 min", minutes: 45, heure: "18:30", adresse: "https://example.test/prevoir", now: "2026-12-26T09:00:00.000Z" });
  assert.deepEqual(ics.split("\r\n"), ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TITAN//Seance prevue//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", "UID:20261228-2026-12-28-0@titan", "DTSTAMP:20261226T090000Z",
    "DTSTART:20261228T183000", "DTEND:20261228T191500", "SUMMARY:Vélo\\, 45 min", "URL:https://example.test/prevoir", "TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR", ""]);
  assert.doesNotMatch(ics, /VALARM/);
});

test("le fichier de calendrier : toute la journée, minuit passé, et un nom qui ne peut rien y ajouter", () => {
  const jour = Q.calendrier({ jour: "2026-12-31", titre: "Repos", now: MAINTENANT });
  assert.match(jour, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/);
  assert.match(Q.calendrier({ jour: "2026-12-31", titre: "Nuit", minutes: 120, heure: "23:00", now: MAINTENANT }), /DTSTART:20261231T230000\r\nDTEND:20270101T010000\r\n/);
  assert.match(Q.calendrier({ jour: "2026-12-28", titre: "x", heure: "25:99", now: MAINTENANT }), /VALUE=DATE:20261228/, "une heure impossible vaut toute la journée");
  const injecte = Q.calendrier({ jour: "2026-12-28", titre: "A\r\nBEGIN:VALARM\nB; C\\", now: MAINTENANT });
  assert.match(injecte, /SUMMARY:A\\nBEGIN:VALARM\\nB\\; C\\\\\r\n/);
  const long = Q.calendrier({ jour: "2026-12-28", titre: "é".repeat(120), now: MAINTENANT });
  for (const l of long.split("\r\n")) assert.ok(Buffer.byteLength(l) <= 75, `${Buffer.byteLength(l)} octets`);
  assert.ok(long.replace(/\r\n /g, "").includes("é".repeat(120)));
});
