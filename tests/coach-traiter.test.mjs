// N9 : « À traiter ». Le serveur donne en une lecture ce que chaque sportif partage ; ces règles disent qui attend le coach, pourquoi, et d'où
// ça vient. Aucune note globale, aucun avis de santé, aucun effort ressenti.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.TitanFormat = require("../js/core/format.js");
require("../js/training-store.js");
globalThis.TitanCoachTableau = require("../js/app/coach-tableau.js");
const R = require("../js/core/coach-traiter.js"), F = globalThis.TitanFormat;
const now = new Date(2027, 0, 14, 11, 0); // jeudi 14 janvier 2027 ; la semaine montrée commence lundi 11
const cle = (j) => F.dateKey(F.addDays(now, -j));
/** Une ligne du serveur. faits : { il y a n jours : minutes } en course ; prevus : [il y a n jours, statut, titre]. */
function ligne({ faits = {}, sans = [], prevus = [], nonLus = null, vus = [], sport = "running" } = {}) {
  const b = R.bornes(now), rang = (n) => b.findIndex((x, i) => Date.parse(x) <= F.addDays(now, -Number(n)).getTime() && F.addDays(now, -Number(n)).getTime() < Date.parse(b[i + 1])) + 1;
  const jours = [...Object.entries(faits).map(([n, m]) => [rang(n), sport, 1, m, 0]), ...sans.map((n) => [rang(n), sport, 1, 0, 1])].filter((x) => x[0] > 0), derniers = [...Object.keys(faits).map(Number), ...sans].sort((x, y) => x - y);
  return { days: jours, last: derniers.length ? { date: F.addDays(now, -derniers[0]).toISOString(), sport, val: 8, unit: "km", duration: 50 } : null,
    planned: prevus.map(([n, status, title = "Footing", s = "running"]) => ({ title, sport: s, planned_date: cle(n), status })), until: prevus.filter(([n, s]) => n <= 0 && ["accepted", "proposed"].includes(s)).map(([n]) => cle(n)).sort().at(-1) || null, unread: nonLus, seen: vus };
}
const lien = (plus = {}) => ({ id: "l1", athlete_name: "Inès", accepted_at: F.addDays(now, -200).toISOString(), since_date: cle(200), sport: null, ...plus });
const lire = (l, plus = {}, k = {}) => R.lire({ lien: lien(k), ligne: ligne(l), now, ...plus });
const quoi = (x) => x.raisons.map((r) => r.quoi);
/** Trois heures par semaine depuis quatre semaines, et une séance avant-hier : rien à dire. */
const REGULIER = { 2: 60, 9: 90, 12: 90, 16: 90, 19: 90, 23: 90, 26: 90, 30: 90, 31: 90 };

test("les bornes : un minuit local par jour, quatre semaines avant celle qui est montrée, jusqu'à demain", () => {
  const b = R.bornes(now);
  assert.equal(new Date(b[0]).getTime(), new Date(2026, 11, 14).getTime(), "quatre semaines avant lundi 11 janvier");
  assert.equal(new Date(b.at(-1)).getTime(), new Date(2027, 0, 15).getTime());
  assert.equal(b.length, 28 + 4 + 1);
  assert.ok(b.every((x, i) => !i || Date.parse(x) > Date.parse(b[i - 1])));
  const lundi = R.bornes(new Date(2027, 0, 18, 8));
  assert.equal(new Date(lundi[0]).getTime(), new Date(2026, 11, 14).getTime(), "lundi matin, la semaine montrée est celle qui vient de finir");
  assert.equal(R.bornes(new Date(2027, 2, 30, 8)).length <= 45, true);
});
test("la semaine montrée : sept jours, le temps, et l'habitude des quatre semaines d'avant", () => {
  const x = lire({ faits: { ...REGULIER, 3: 45 }, prevus: [[3, "completed"], [1, "accepted", "Sortie", "cycling"], [-1, "accepted"], [-2, "proposed"]] });
  assert.deepEqual(x.semaine, { minutes: 105, seances: 2, sansDuree: 0 });
  assert.equal(x.habitude, 180);
  assert.deepEqual(x.jours.map((j) => [j.jour, j.etat]), [["2027-01-11", "fait"], ["2027-01-12", "fait"], ["2027-01-13", "manque"], ["2027-01-14", ""], ["2027-01-15", "prevu"], ["2027-01-16", "prevu"], ["2027-01-17", ""]]);
});
test("pas d'habitude inventée : partage trop récent, une seule semaine active, ou trop de séances sans durée", () => {
  assert.equal(lire({ faits: REGULIER }, {}, { since_date: cle(14) }).habitude, null);
  assert.equal(lire({ faits: { 2: 60, 9: 90 } }).habitude, null);
  assert.equal(lire({ faits: { 2: 60, 9: 90, 16: 90 }, sans: [12, 19, 23] }).habitude, null);
  assert.equal(lire({ faits: REGULIER }, {}, { since_date: cle(27) }).habitude, 150, "trois semaines entières suffisent : la semaine coupée par le début du partage ne compte pas");
});
test("quelqu'un qui va bien n'est pas à traiter", () => {
  assert.deepEqual(quoi(lire({ faits: REGULIER, prevus: [[2, "completed"], [-3, "accepted"]] })), []);
  assert.deepEqual(quoi(lire({ faits: REGULIER })), [], "un coach qui ne propose rien n'est pas sommé de proposer à tout le monde");
});
test("un message non lu : combien, et depuis quand", () => {
  const [r] = lire({ faits: REGULIER, nonLus: { n: 2, at: "2027-01-13T17:42:00Z" } }).raisons;
  assert.deepEqual([r.quoi, r.n, r.at, r.geste], ["message", 2, "2027-01-13T17:42:00Z", "repondre"]);
});
test("une séance refusée que rien ne remplace ; remplacée, elle ne se dit plus", () => {
  const [r] = lire({ faits: REGULIER, prevus: [[-1, "declined", "Fractionné"], [-4, "accepted"]] }).raisons;
  assert.deepEqual([r.quoi, r.seance, r.jour, r.geste], ["refus", "Fractionné", "2027-01-15", "proposer"]);
  assert.deepEqual(quoi(lire({ faits: REGULIER, prevus: [[-1, "declined", "Fractionné"], [-1, "proposed", "Footing"]] })), []);
  assert.deepEqual(quoi(lire({ faits: REGULIER, prevus: [[9, "declined"], [-4, "accepted"]] })), [], "un vieux refus n'appelle plus rien");
});
test("prévu et pas fait : deux jours au moins, et jamais si une séance du même sport est notée ce jour-là ou à côté", () => {
  assert.deepEqual(quoi(lire({ faits: REGULIER, prevus: [[4, "accepted", "Côtes"], [1, "accepted", "Footing"], [-2, "accepted"]] })), [], "la séance d'avant-hier explique « Footing » : il n'en manque qu'une");
  assert.deepEqual(lire({ faits: { ...REGULIER, 2: 0 }, prevus: [[3, "accepted", "Côtes"], [1, "accepted", "Footing"]] }).raisons.map((r) => r.quoi), ["fin"], "une séance n'en explique qu'une : il en manque une, et une seule ne se dit pas");
  const deux = lire({ faits: { 8: 50, 9: 90, 12: 90, 16: 90, 19: 90 }, prevus: [[5, "accepted", "Côtes"], [3, "accepted", "Footing"], [-2, "accepted"]] }).raisons;
  assert.deepEqual([deux[0].quoi, deux[0].jours, deux[0].geste], ["manquees", ["2027-01-09", "2027-01-11"], "nouvelles"]);
  assert.deepEqual(quoi(lire({ faits: { 8: 50 }, prevus: [[5, "accepted"], [3, "accepted"], [-2, "accepted"]] }, {}, { sport: "cycling" })), [], "un sport hors du partage ne se devine pas");
});
test("le silence : dix jours, avec la date de la dernière séance ; un suivi tout neuf n'est pas un silence", () => {
  const [r] = lire({ faits: { 12: 40, 16: 40 }, prevus: [[-1, "accepted"]] }).raisons;
  assert.deepEqual([r.quoi, r.n, F.dateKey(new Date(r.derniere)), r.geste], ["silence", 12, "2027-01-02", "nouvelles"]);
  assert.deepEqual(quoi(lire({ faits: { 9: 40 } })), []);
  const jamais = lire({}).raisons[0];
  assert.deepEqual([jamais.quoi, jamais.derniere], ["silence", null]);
  assert.deepEqual(quoi(lire({}, {}, { accepted_at: F.addDays(now, -1).toISOString(), since_date: cle(1) })), ["nouveau"]);
  assert.deepEqual(quoi(lire({ prevus: [[-1, "proposed"]] }, {}, { accepted_at: F.addDays(now, -1).toISOString(), since_date: cle(1) })), [], "une séance est déjà proposée : rien n'attend");
});
test("bien plus que d'habitude : la moitié en plus et au moins une heure ; le fait et sa comparaison, jamais un avis", () => {
  const [r] = lire({ faits: { ...REGULIER, 3: 120, 0: 100 } }).raisons;
  assert.deepEqual([r.quoi, r.minutes, r.habitude, r.geste], ["charge", 280, 180, "ecrire"]);
  assert.deepEqual(quoi(lire({ faits: { ...REGULIER, 3: 120, 0: 60 } })), [], "un tiers de plus n'est pas un signal");
  assert.deepEqual(quoi(lire({ faits: { 2: 60, 9: 15, 16: 15, 23: 15 } })), [], "de 15 à 60 minutes : trop peu pour alerter");
});
test("la fin de ce qui était prévu : seulement pour qui suivait un plan, avec le dernier jour", () => {
  const [r] = lire({ faits: REGULIER, prevus: [[9, "completed"], [2, "completed"], [0, "accepted"]] }).raisons;
  assert.deepEqual([r.quoi, r.jour, r.geste], ["fin", "2027-01-14", "proposer"]);
  assert.deepEqual(quoi(lire({ faits: REGULIER, prevus: [[2, "completed"], [-3, "proposed"]] })), []);
  assert.deepEqual(quoi(lire({ faits: REGULIER, prevus: [[2, "cancelled"]] })), []);
});
test("« c'est vu » met la raison de côté, pas les autres ; un message ne se met pas de côté", () => {
  const l = { faits: { 12: 40, 16: 40 }, prevus: [[-1, "accepted"]] }, x = lire(l), k = x.raisons[0].cle;
  assert.match(k, /^silence:2027-01-02$/);
  assert.deepEqual(quoi(lire({ ...l, vus: [k] })), []);
  assert.deepEqual(quoi(lire({ ...l, vus: ["silence:2026-12-01"] })), ["silence"], "un nouveau silence se dit");
  assert.equal(lire({ nonLus: { n: 1, at: now.toISOString() } }).raisons[0].cle, "", "seul lire répond à un message");
});
test("qui passe d'abord : une raison par personne, la même liste à 5, 20 et 60 ; la pause n'y est jamais", () => {
  const cas = [["Alix", {}], ["Omar", { faits: { 22: 40 } }], ["Inès", { faits: REGULIER, nonLus: { n: 1, at: "2027-01-13T10:00:00Z" } }], ["Karim", { faits: REGULIER, prevus: [[-1, "declined", "Fractionné"]] }], ["Lina", { faits: { ...REGULIER, 3: 120, 0: 100 } }]].map(([nom, l], i) => ({ nom, l: i ? l : { faits: REGULIER } }));
  for (const n of [5, 20, 60]) {
    const lus = Array.from({ length: n }, (_, i) => { const c = cas[i] || { nom: `Zoé ${String(i).padStart(2, "0")}`, l: { faits: REGULIER } }; return R.lire({ lien: lien({ id: `l${i}`, athlete_name: c.nom }), ligne: ligne(c.l), now }); });
    lus.push(R.lire({ lien: lien({ id: "pause", athlete_name: "Aaa", paused: true }), ligne: null, now }));
    assert.deepEqual(R.traiter(lus).map((x) => [x.lien.athlete_name, x.raison.quoi]), [["Inès", "message"], ["Karim", "refus"], ["Omar", "silence"], ["Lina", "charge"]]);
    assert.deepEqual(R.ranger(lus).slice(0, 5).map((x) => x.lien.athlete_name), ["Inès", "Karim", "Omar", "Lina", "Alix"], "le tableau garde le même début");
    assert.equal(R.ranger(lus).at(-1).lien.id, "pause");
  }
});
test("une réponse illisible ou une ligne absente ne fait rien dire à tort", () => {
  assert.deepEqual(R.lire({ lien: lien(), ligne: undefined, now }).raisons, []);
  assert.equal(R.lire({ lien: lien(), ligne: undefined, now }).lu, false);
  assert.deepEqual(quoi(R.lire({ lien: lien(), ligne: { days: "x", planned: null, last: 4 }, now })), [], "une réponse abîmée n'est pas un silence");
});
test("l'effort ressenti n'entre dans aucune règle, même s'il arrivait", () => {
  const l = ligne({ faits: REGULIER }), a = R.lire({ lien: lien(), ligne: l, now }), b = R.lire({ lien: lien(), ligne: { ...l, last: { ...l.last, details: { bio: { rpe: 10 } }, rpe: 10 } }, now });
  assert.deepEqual(b.raisons, a.raisons);
  assert.equal(JSON.stringify(b).includes("rpe"), false);
});

test("une séance que le sportif déclare faite n'est pas manquée, même si son journal ne la montre pas", () => {
  const l = ligne({ faits: REGULIER, prevus: [[3, "accepted"], [1, "accepted"], [-2, "accepted"]] }), avant = R.lire({ lien: lien(), ligne: structuredClone(l), now });
  for (const t of l.planned) if (t.planned_date < cle(0)) t.declared = true;
  const x = R.lire({ lien: lien(), ligne: l, now });
  assert.equal(avant.jours[0].etat, "manque");
  assert.equal(x.jours[0].etat, "fait");
  assert.deepEqual(quoi(x), []);
});
test("une même absence ne se dit qu'une fois : les séances sans trace, écartées, ne reviennent pas en « pas de séance depuis »", () => {
  const faits = { 14: 60 }, prevus = [[5, "accepted"], [3, "accepted"], [-3, "accepted"]], [r] = lire({ faits, prevus }).raisons;
  assert.equal(r.quoi, "manquees");
  assert.deepEqual(quoi(lire({ faits, prevus })), ["manquees"]);
  assert.deepEqual(quoi(lire({ faits, prevus, vus: [r.cle] })), []);
});
test("la clé d'un signal reste courte et lisible par le serveur, même après beaucoup de refus", () => {
  const prevus = Array.from({ length: 14 }, (_, i) => [6 - i, "declined"]), [r] = lire({ faits: REGULIER, prevus }).raisons;
  assert.equal(r.quoi, "refus");
  assert.equal(r.n, 14);
  assert.match(r.cle, /^[a-z]{2,12}:[0-9A-Za-z,-]{1,110}$/);
});

/* ---------- Retouches du 27/12/2026 ---------- */
test("en milieu de semaine, l'habitude s'arrête au même jour : trois jours ne se comparent pas à sept", () => {
  // Trois heures par semaine : 90 minutes le mardi et 90 le vendredi. Jeudi matin, seul le mardi est derrière lui.
  const faits = { 2: 90, 6: 90, 9: 90, 13: 90, 16: 90, 20: 90, 23: 90, 27: 90, 30: 90 }, x = lire({ faits });
  assert.equal(x.habitude, 180);
  assert.deepEqual(x.repere, { minutes: 90, entiere: false }, "jusqu'à mercredi : sa journée de jeudi n'est pas finie");
  assert.deepEqual(x.semaine.minutes, 90, "il est dans son habitude, pas en retard");
  assert.equal(x.depasse, false);
  // Une séance ce jeudi : le jeudi compte aussi dans l'habitude.
  assert.deepEqual(lire({ faits: { ...faits, 0: 30, 7: 40, 14: 40, 21: 40, 28: 40 } }).repere, { minutes: 130, entiere: false });
  // Du lundi au mardi soir, la semaine montrée est finie : on compare des semaines entières.
  const mardi = new Date(2027, 0, 19, 9), fini = R.lire({ lien: lien(), now: mardi, ligne: { days: [[1, "running", 1, 120, 0], [8, "running", 1, 120, 0], [15, "running", 1, 120, 0], [22, "running", 1, 120, 0], [29, "running", 1, 60, 0]], last: { date: "2027-01-11T10:00:00Z", sport: "running" }, planned: [], until: null, unread: null, seen: [] } });
  assert.deepEqual([fini.habitude, fini.repere], [120, { minutes: 120, entiere: true }]);
  assert.equal(lire({ faits: { 2: 60, 9: 90 } }).repere, null, "pas d'habitude, pas de repère");
});
test("le signal « semaine longue » compare toujours à une semaine entière : il ne part jamais pour un bon début", () => {
  const faits = { 2: 90, 6: 150, 9: 30, 13: 150, 16: 30, 20: 150, 23: 30, 27: 150, 30: 30 }, x = lire({ faits });
  assert.equal(x.repere.minutes, 30);
  assert.deepEqual([x.semaine.minutes, x.habitude], [90, 180]);
  assert.deepEqual(quoi(x), [], "trois fois son repère du mercredi, mais la moitié de sa semaine");
  assert.equal(lire({ faits: { ...REGULIER, 3: 120, 0: 100 } }).depasse, true);
  const cle = lire({ faits: { ...REGULIER, 3: 120, 0: 100 } }).raisons[0].cle;
  assert.equal(lire({ faits: { ...REGULIER, 3: 120, 0: 100 }, vus: [cle] }).depasse, true, "écarté, le fait reste vrai dans le tableau");
});
test("chaque sorte de signal a son compte, et se lit seule : rien n'est caché derrière un message", () => {
  const long = { ...REGULIER, 3: 120, 0: 100 }, deux = lire({ faits: long, nonLus: { n: 1, at: "2027-01-13T10:00:00Z" } }, {}, { id: "b", athlete_name: "Basile" });
  const lus = [deux, lire({ faits: long }, {}, { id: "l", athlete_name: "Lina" }), lire({ faits: REGULIER, prevus: [[-1, "declined", "Côtes"]] }, {}, { id: "k", athlete_name: "Karim" }), lire({ faits: REGULIER, prevus: [[9, "completed"], [2, "completed"], [0, "accepted"]] }, {}, { id: "f", athlete_name: "Fanny" }), lire({}, {}, { id: "n", athlete_name: "Nolan", accepted_at: F.addDays(now, -1).toISOString(), since_date: cle(1) }), lire({ faits: long }, {}, { id: "p", athlete_name: "Pause", paused: true })];
  assert.deepEqual(R.compter(lus), [["message", 1], ["refus", 1], ["charge", 2], ["proposer", 2]], "du plus pressant au moins pressant ; la pause ne compte pas");
  assert.deepEqual(R.traiter(lus).map((x) => [x.lien.athlete_name, x.raison.quoi]), [["Basile", "message"], ["Karim", "refus"], ["Lina", "charge"], ["Fanny", "fin"], ["Nolan", "nouveau"]]);
  assert.deepEqual(R.traiter(lus, "charge").map((x) => [x.lien.athlete_name, x.raison.quoi]), [["Basile", "charge"], ["Lina", "charge"]], "Basile y est, même s'il a aussi écrit");
  assert.deepEqual(R.traiter(lus, "proposer").map((x) => x.lien.athlete_name), ["Fanny", "Nolan"]);
  assert.deepEqual(R.traiter(lus, "silence"), []);
});
test("le prénom seulement quand le nom affiché en est un ; un pseudo n'est pas un prénom", () => {
  for (const [nom, attendu] of [["Elias Weber", "Elias"], ["Chloé Novak", "Chloé"], ["Marie-Claire Dupont", "Marie-Claire"], ["Camille R.", "Camille"], ["Inès Le Goff", "Inès"], ["  Aya   Morel ", "Aya"]]) assert.equal(R.prenom(nom), attendu, nom);
  for (const nom of ["", null, "Elias", "elias weber", "ELIAS WEBER", "Agent", "Agent Zéro", "Team Rocket", "Le Sprinteur", "runner_42", "Titan 67", "Max2 Power", "Coach Paul", "A. Weber", "J R"]) assert.equal(R.prenom(nom), "", String(nom));
});
