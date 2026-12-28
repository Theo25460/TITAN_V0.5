// F15 : la mesure choisie et le cairn (js/core/cairn.js). Une pierre vient d'une mesure notée, jamais d'un résultat ; le mot que lisent les autres
// ne redescend pas ; chacun se compare à soi. Les réponses attendues sont écrites à la main.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/progression", "sport-insights", "core/repere"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const K = require("../js/core/cairn.js"), R = globalThis.TitanRepere;

const NOW = new Date("2027-02-20T12:00:00Z"), DEPUIS = "2027-02-01";
let suite = 0;
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Une séance faite tel jour, à huit heures. */
const seance = (sport, jour, { val = 60, unit = "min", duree = 60, extras = {}, exercices, rpe, zone = "UTC", heure = "08:00", ...reste } = {}) => {
  const id = uuid(++suite);
  return { id, client_event_id: `c${suite}`, date: `${jour}T${heure}:00Z`, sport, val, unit, status: "confirmed", details: { timezone: zone, extras, ...(duree ? { duration: duree } : {}), ...(exercices ? { exercises: exercices } : {}), ...(rpe ? { bio: { rpe } } : {}) }, ...reste };
};
const nage = (jour, minutes, o = {}) => seance("swimming", jour, { val: 1500, unit: "m", duree: minutes, extras: { stroke: "Crawl", pool: "25" }, ...o });
const voie = (jour, max_done, o = {}) => seance("climbing_route", jour, { extras: { grade_system: "Français voie", climbing_discipline: "Voie", location: "Salle", ...(max_done ? { max_done } : {}) }, ...o });
const couche = (jour, poids, reps = 5, nom = "Développé couché") => seance("muscu_gym", jour, { unit: "kg", exercices: [{ name: nom, setRows: [{ weight: poids, reps }, { weight: poids * 0.9, reps }] }] });
const NAGE = { sport: "swimming", mesure: "nage", depuis: DEPUIS }, VOIE = { sport: "climbing_route", mesure: "cotation", depuis: DEPUIS };
const FENETRE = { debut: DEPUIS, fin: "2027-02-28", now: NOW };
const TROIS_NAGES = () => [nage("2027-01-12", 37.5), nage("2027-01-18", 38.25), nage("2027-01-25", 36.9)];
const bilan = (choix, logs, o = {}) => K.bilan(choix, logs, { ...FENETRE, ...o });
const etats = (b) => b.notes.map((n) => n.etat);

test("une nageuse et un grimpeur : chacun sa mesure, chacun son départ, les mêmes pierres", () => {
  const elle = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-03", 37.6), nage("2027-02-10", 35.4), nage("2027-02-17", 40)]);
  const lui = bilan(VOIE, [voie("2027-01-10", "6a"), voie("2027-01-17", "6a"), voie("2027-01-24", "6a+"), voie("2027-02-02", "5c"), voie("2027-02-09", "6a"), voie("2027-02-16", "6b")]);
  assert.deepEqual(etats(elle), ["egalee", "amelioree", "notee"]);
  assert.deepEqual(etats(lui), ["notee", "egalee", "amelioree"]);
  assert.equal(elle.pierres, 3);
  assert.equal(lui.pierres, 3, "le même nombre de pierres, quel que soit l'ordre des résultats");
  assert.equal(elle.etat, "amelioree");
  assert.equal(lui.etat, "amelioree");
});

test("la pierre vient de la mesure notée, jamais du résultat : toutes les valeurs donnent la même", () => {
  for (const minutes of [20.5, 30.2, 37.5, 38.1, 45.3, 70.4]) {
    const b = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-03", minutes)]);
    assert.deepEqual([b.pierres, b.jours], [1, ["2027-02-03"]], `${minutes} min`);
  }
  for (const max of ["3", "4c", "6a", "7a"]) assert.equal(bilan(VOIE, [voie("2027-02-03", max)]).pierres, 1, max);
});

test("aucun mot ne dit « moins bien » : il n'existe que trois états, et le reste se lit « notée »", () => {
  assert.deepEqual(K.ETATS, ["notee", "egalee", "amelioree"]);
  const b = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-03", 55)]);
  assert.equal(b.notes[0].etat, "notee");
  assert.doesNotMatch(JSON.stringify(b), /baisse|moins|ecart|retard|recul|dernier\b|rang/i, "la réponse ne porte ni écart, ni rang, ni verdict");
});

test("le mot du groupe ne redescend jamais : une mauvaise journée ne se voit pas", () => {
  const avant = [...TROIS_NAGES(), nage("2027-02-03", 35)];
  assert.equal(bilan(NAGE, avant).etat, "amelioree");
  assert.equal(bilan(NAGE, [...avant, nage("2027-02-05", 48)]).etat, "amelioree");
  assert.equal(bilan(NAGE, []).etat, null, "rien de noté : aucun mot, pas un zéro");
});

test("le point de départ : le milieu des trois dernières séances comparables d'avant", () => {
  const b = bilan(NAGE, [nage("2027-01-05", 30), ...TROIS_NAGES(), nage("2027-02-03", 37.5)]);
  assert.deepEqual([b.depart.pret, b.depart.n], [true, 3]);
  assert.equal(b.depart.v, 2.5, "37 min 30 pour 1 500 m : 2 min 30 aux 100 m ; la séance de 30 min, plus ancienne, ne compte pas");
});

test("sans passé, les trois premières séances fixent le départ : notées, elles posent leur pierre", () => {
  const logs = [nage("2027-02-02", 38), nage("2027-02-05", 37), nage("2027-02-08", 39)];
  assert.deepEqual([bilan(NAGE, logs.slice(0, 2)).depart.pret, bilan(NAGE, logs.slice(0, 2)).depart.n], [false, 2]);
  const b = bilan(NAGE, logs);
  assert.deepEqual([b.depart.pret, b.pierres, etats(b)], [true, 3, ["notee", "notee", "notee"]]);
  assert.deepEqual(etats(bilan(NAGE, [...logs, nage("2027-02-11", 35), nage("2027-02-13", 38.1)])), ["notee", "notee", "notee", "amelioree", "egalee"]);
});

test("une séance d'avant et deux d'après suffisent à fixer le départ", () => {
  const b = bilan(NAGE, [nage("2027-01-25", 38), nage("2027-02-02", 37), nage("2027-02-05", 39), nage("2027-02-08", 35)]);
  assert.deepEqual([b.depart.pret, b.pierres, etats(b)], [true, 3, ["notee", "notee", "amelioree"]]);
});

test("après une longue coupure, le passé ne sert pas de départ : on repart d'aujourd'hui", () => {
  const b = bilan(NAGE, [nage("2026-10-01", 30), nage("2026-10-08", 30), nage("2026-10-15", 30), nage("2027-02-03", 40)]);
  assert.deepEqual([b.depart.pret, b.depart.n, etats(b)], [false, 1, ["notee"]]);
});

test("une autre distance, un autre effort : la pierre se pose, rien n'est comparé", () => {
  const b = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-03", 8.25, { val: 400 }), nage("2027-02-04", 30, { extras: { stroke: "Brasse", pool: "25" } })]);
  assert.deepEqual([b.pierres, etats(b)], [2, ["notee", "notee"]]);
  assert.equal(b.etat, "notee");
});

test("mesure manquante : pas de pierre, et TITAN dit quoi noter", () => {
  const b = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-03", 37), seance("swimming", "2027-02-05", { duree: 40 })]);
  assert.equal(b.pierres, 1);
  assert.deepEqual(b.manque, ["metres"]);
  assert.deepEqual(bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-05", 37)]).manque, []);
  assert.deepEqual(bilan(NAGE, [seance("running", "2027-02-05")]).manque, [], "un autre sport ne manque de rien");
  assert.deepEqual(bilan(VOIE, [voie("2027-02-05", null)]).manque, ["max_done"]);
});

test("un exercice choisi : lui seul compte, à répétitions voisines", () => {
  const choix = { sport: "muscu_gym", mesure: "charge", depuis: DEPUIS, exercice: K.mesures("muscu_gym", [couche("2027-01-20", 60)], { now: NOW }).find((m) => m.mesure === "charge").exercice };
  const logs = [couche("2027-01-10", 60), couche("2027-01-17", 60), couche("2027-01-24", 62.5), couche("2027-02-02", 65), couche("2027-02-05", 60, 12), couche("2027-02-07", 100, 5, "Squat")];
  const b = bilan(choix, logs);
  assert.deepEqual([b.pierres, etats(b)], [2, ["amelioree", "notee"]]);
  assert.deepEqual(b.manque, ["exercices"], "la dernière séance n'a pas cet exercice");
});

test("les mesures offertes viennent de la table des sports ; « ma séance » est toujours là", () => {
  const nageuse = K.mesures("swimming", [], { now: NOW });
  assert.deepEqual(nageuse.map((m) => m.mesure), ["nage", "seance"]);
  assert.deepEqual(K.mesures("athletics", [], { now: NOW }).map((m) => m.mesure), ["course", "saut", "lancer", "seance"]);
  assert.deepEqual(K.mesures("rowing_machine", [], { now: NOW }).map((m) => m.mesure), ["rame", "puissance", "seance"], "deux règles d'une même mesure font un seul choix");
  assert.deepEqual(K.mesures("tennis", [], { now: NOW }).map((m) => m.mesure), ["seance"], "un match ne se mesure pas d'une séance à l'autre");
  assert.deepEqual(K.mesures("yoga", [], { now: NOW }).map((m) => m.mesure), ["seance"]);
  assert.deepEqual(K.mesures("muscu_gym", [], { now: NOW }).map((m) => m.mesure), ["seance"], "aucun exercice noté : aucun à proposer");
  const muscu = K.mesures("muscu_gym", [couche("2027-02-01", 60), couche("2027-02-03", 60), couche("2027-02-04", 90, 5, "Squat")], { now: NOW });
  assert.deepEqual(muscu.map((m) => [m.mesure, m.nom || null]), [["charge", "Développé couché"], ["charge", "Squat"], ["seance", null]]);
  assert.ok(muscu.slice(0, -1).every((m) => m.exercice && m.exercice.length <= 120));
});

test("les 260 sports : chacun peut entrer, sans mesure de corps, de poids ni de calories", () => {
  const vues = new Set();
  for (const sport of Object.keys(globalThis.SPORTS_CONFIG)) {
    const m = K.mesures(sport, [], { now: NOW });
    assert.equal(m.at(-1).mesure, "seance", sport);
    for (const x of m) vues.add(x.mesure);
    const b = bilan({ sport, mesure: "seance", depuis: DEPUIS }, [seance(sport, "2027-02-03")]);
    assert.deepEqual([b.pierres, b.etat], [1, "notee"], sport);
  }
  for (const id of vues) assert.doesNotMatch(id, /poids|masse|calorie|kcal|imc|graisse|tour_de/i);
  for (const sport of ["freediving", "diving", "skydiving", "paragliding", "snorkeling"]) assert.deepEqual(K.mesures(sport, [], { now: NOW }).map((m) => m.mesure), ["seance"], `${sport} : aucune mesure, aucune profondeur`);
});

test("« ma séance » : toujours « notée », sans départ", () => {
  const b = bilan({ sport: "tennis", mesure: "seance", depuis: DEPUIS }, [seance("tennis", "2027-02-03"), seance("tennis", "2027-02-05"), seance("tennis", "2027-02-08"), seance("tennis", "2027-02-10")]);
  assert.deepEqual([b.pierres, new Set(etats(b)).size, b.etat, b.depart], [4, 1, "notee", null]);
  assert.equal(b.derniere.v, null);
});

test("une pierre par jour au plus : deux séances le même jour n'en posent pas deux", () => {
  const b = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-03", 40, { heure: "07:00" }), nage("2027-02-03", 35, { heure: "18:00" })]);
  assert.deepEqual([b.pierres, b.jours], [1, ["2027-02-03"]]);
  assert.equal(b.etat, "amelioree", "le meilleur mot du jour reste lisible");
});

test("la fenêtre : quatre semaines, rien avant, rien après, rien dans le futur", () => {
  assert.deepEqual(K.fenetre("2027-02-01"), { debut: "2027-02-01", fin: "2027-02-28" });
  assert.deepEqual(K.fenetre("2027-10-20"), { debut: "2027-10-20", fin: "2027-11-16" }, "le passage à l'heure d'hiver ne perd pas un jour");
  const b = bilan(NAGE, [...TROIS_NAGES(), nage("2027-01-31", 37), nage("2027-02-01", 37), nage("2027-02-28", 37), nage("2027-03-01", 37)], { now: new Date("2027-03-02T12:00:00Z") });
  assert.deepEqual(b.jours, ["2027-02-01", "2027-02-28"]);
  assert.deepEqual(bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-25", 37)]).jours, [], "une séance datée de demain attend demain");
});

test("fuseau et semaine : le jour est celui de la personne, à minuit comme au changement de semaine", () => {
  const tard = nage("2027-02-01", 37, { zone: "America/Los_Angeles", heure: "05:30" });
  assert.deepEqual(bilan(NAGE, [...TROIS_NAGES(), tard]).jours, [], "le 31 janvier au soir à Los Angeles, avant le début");
  const auckland = nage("2027-02-07", 37, { zone: "Pacific/Auckland", heure: "12:30" });
  assert.deepEqual(bilan(NAGE, [...TROIS_NAGES(), auckland]).jours, ["2027-02-08"], "le lundi 8 au petit matin à Auckland");
  const dimanche = nage("2027-02-14", 37, { heure: "23:30" }), lundi = nage("2027-02-15", 37, { heure: "00:30" });
  assert.deepEqual(bilan(NAGE, [...TROIS_NAGES(), dimanche, lundi]).jours, ["2027-02-14", "2027-02-15"]);
});

test("changer de mesure en route : les jours d'avant restent, le départ est refait", () => {
  const choix = { ...NAGE, depuis: "2027-02-10" };
  const b = bilan(choix, [...TROIS_NAGES(), nage("2027-02-03", 35), nage("2027-02-12", 36.9)]);
  assert.deepEqual(b.jours, ["2027-02-12"], "seuls les jours de la mesure en cours sont à envoyer");
});

test("ce qui part au serveur : les jours qu'il n'a pas, le mot, et le chiffre seulement s'il est montré", () => {
  const logs = [...TROIS_NAGES(), nage("2027-02-03", 37.5), nage("2027-02-10", 35.4)], b = bilan(NAGE, logs);
  const premier = K.envoi(b, { jours: [], etat: null, montre: [] });
  assert.deepEqual(premier, { logs: [logs[3].id, logs[4].id], etat: "amelioree" });
  assert.equal(JSON.stringify(premier).includes("2.36"), false);
  assert.equal(K.envoi(b, { jours: b.jours, etat: "amelioree", montre: [] }), null, "rien de neuf : rien ne part");
  assert.deepEqual(K.envoi(b, { jours: ["2027-02-03"], etat: "egalee", montre: [] }), { logs: [logs[4].id], etat: "amelioree" });
  const montre = K.envoi(b, { jours: b.jours, etat: "amelioree", montre: ["amie"], valeur: null });
  assert.deepEqual(montre, { logs: [], etat: "amelioree", valeur: { v: 2.36, log: logs[4].id } });
  assert.equal(K.envoi(b, { jours: b.jours, etat: "amelioree", montre: ["amie"], valeur: { v: 2.36, log: logs[4].id } }), null);
  assert.deepEqual(K.envoi(bilan(VOIE, [voie("2027-02-03", "6a")]), { jours: ["2027-02-03"], etat: "notee", montre: ["ami"] }).valeur.texte, "6a", "une cotation part avec son nom");
  const locale = { ...nage("2027-02-11", 35), id: "local-2", synced: false }, attente = K.envoi(bilan(NAGE, [...logs, locale]), { jours: b.jours, etat: "amelioree", montre: ["amie"], valeur: null });
  assert.equal(attente, null, "le chiffre d'une séance pas encore enregistrée ne part pas");
});

test("hors ligne et double envoi : une séance qui attend n'est pas envoyée, puis part une fois", () => {
  const attend = nage("2027-02-03", 37.5, { syncStatus: "pending" }), b = bilan(NAGE, [...TROIS_NAGES(), attend]);
  assert.equal(b.pierres, 1, "la personne voit déjà sa pierre");
  assert.deepEqual(b.enAttente, ["2027-02-03"]);
  assert.equal(K.envoi(b, { jours: [], etat: null, montre: [] }), null, "rien ne part avant que la séance soit confirmée");
  const deux = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-02", 37.5), nage("2027-02-03", 35, { syncStatus: "pending" })]);
  assert.deepEqual([deux.etat, K.envoi(deux, { jours: [], etat: null, montre: [] }).etat], ["amelioree", "egalee"], "le mot envoyé ne vient que de séances confirmées");
  const sans = nage("2027-02-04", 37.5, { id: "local-7" });
  assert.equal(K.envoi(bilan(NAGE, [...TROIS_NAGES(), sans]), { jours: [], etat: null, montre: [] }), null, "sans numéro du serveur non plus");
});

test("une séance effacée ou refusée ne compte pas ; ce qui est déjà posé reste au serveur", () => {
  const b = bilan(NAGE, [...TROIS_NAGES(), nage("2027-02-03", 35, { status: "rejected" }), nage("2027-02-04", 37.5)]);
  assert.deepEqual([b.jours, b.etat], [["2027-02-04"], "egalee"]);
  assert.deepEqual(K.envoi(b, { jours: ["2027-02-03", "2027-02-04"], etat: "amelioree", montre: [] }), { logs: [], etat: "egalee" }, "le mot est corrigé, aucune pierre n'est reprise");
});

test("journal incomplet : TITAN ne donne aucun mot plutôt qu'un mot faux", () => {
  const logs = [...TROIS_NAGES(), nage("2027-02-03", 35)], b = bilan(NAGE, logs, { entier: false });
  assert.deepEqual([b.pierres, b.etat, b.depart], [1, "notee", null]);
  assert.deepEqual(K.envoi(b, { jours: [], etat: "amelioree", montre: [] }), { logs: [logs[3].id], etat: "amelioree" }, "le mot connu du serveur n'est pas abaissé");
});

test("une petite différence, ou l'écart ordinaire entre ses propres séances, se lit « égalée »", () => {
  const regulier = [nage("2027-01-12", 37.5), nage("2027-01-18", 37.5), nage("2027-01-25", 37.5)];
  assert.deepEqual(etats(bilan(NAGE, [...regulier, nage("2027-02-03", 37.4), nage("2027-02-04", 37.6), nage("2027-02-05", 37)])), ["egalee", "egalee", "amelioree"]);
  const varie = [nage("2027-01-12", 36), nage("2027-01-18", 38), nage("2027-01-25", 40)];
  assert.deepEqual(etats(bilan(NAGE, [...varie, nage("2027-02-03", 36.5), nage("2027-02-05", 35.5)])), ["egalee", "amelioree"]);
});

/** Ce que rend titan_cairn_v1 à la personne (sql/tests/300_shared_cairn.sql en fixe la forme). */
const vue = (mine = {}, c = {}) => ({ crew: { id: uuid(900), name: "Cordée" }, cairn: { id: uuid(901), alone: false, startsOn: DEPUIS, endsOn: "2027-02-28", over: false, stones: 5, people: [],
  mine: { sport: "swimming", measure: "nage", exercise: null, since: DEPUIS, word: null, days: [], shows: [], figure: null, ...mine }, ...c } });

test("la réponse du serveur en face du journal : l'envoi part dans ses mots, puis plus rien", () => {
  const logs = [...TROIS_NAGES(), nage("2027-02-03", 37.5), nage("2027-02-10", 35.4)];
  const s = K.suivi(vue(), logs, { now: NOW });
  assert.deepEqual(s.choix, NAGE);
  assert.deepEqual(s.envoi, { cairn: uuid(901), logs: [logs[3].id, logs[4].id], word: "amelioree" }, "sans personne à qui le montrer, le chiffre reste sur l'appareil");
  assert.equal(K.suivi(vue({ days: s.bilan.jours, word: "amelioree" }), logs, { now: NOW }).envoi, null, "une seconde lecture n'envoie rien");
  const montre = K.suivi(vue({ days: s.bilan.jours, word: "amelioree", shows: [uuid(77)] }), logs, { now: NOW }).envoi;
  assert.deepEqual(montre, { cairn: uuid(901), logs: [], word: "amelioree", figure: { log: logs[4].id, v: 2.36 } });
  assert.equal(K.suivi(vue({ days: s.bilan.jours, word: "amelioree", shows: [uuid(77)], figure: { log: logs[4].id, v: 2.36 } }), logs, { now: NOW }).envoi, null);
  const cotation = [voie("2027-02-03", "6a")];
  assert.equal(K.suivi(vue({ sport: "climbing_route", measure: "cotation", shows: [uuid(77)] }), cotation, { now: NOW }).envoi.figure.text, "6a");
});

test("sans mesure choisie, sans cairn ou sans réponse, rien n'est lu ni envoyé", () => {
  for (const v of [null, undefined, {}, { crew: null, cairn: null }, vue({}, { mine: null })]) assert.equal(K.suivi(v, [nage("2027-02-03", 37)], { now: NOW }), null);
});

test("après les quatre semaines, une séance envoyée en retard compte encore sept jours, puis plus rien ne part", () => {
  const logs = [nage("2027-02-27", 37.5), nage("2027-03-02", 36)];
  const s = K.suivi(vue({}, { over: true }), logs, { now: new Date("2027-03-07T12:00:00Z") });
  assert.deepEqual([s.bilan.jours, s.envoi?.logs], [["2027-02-27"], [logs[0].id]], "la séance d'après la fin ne pose rien");
  assert.equal(K.suivi(vue({}, { over: true }), logs, { now: new Date("2027-03-08T12:00:00Z") }).envoi, null);
});

test("un journal qui ne remonte pas assez loin pose ses pierres sans donner de mot", () => {
  const logs = [...TROIS_NAGES(), nage("2027-02-03", 35)], bornes = [];
  const s = K.suivi(vue({ word: "amelioree" }), logs, { now: NOW, couvre: (t) => { bornes.push(new Date(t).toISOString().slice(0, 10)); return false; } });
  assert.deepEqual(bornes, ["2026-12-18"], "le départ peut tenir à quarante-cinq jours avant le choix");
  assert.deepEqual([s.envoi.logs, s.envoi.word, s.bilan.depart], [[logs[3].id], "amelioree", null]);
});

test("les règles du cairn sont celles de la fiche", () => {
  assert.deepEqual({ ...K.REGLES }, { seances: 3, semaines: 4, jours: 28, membresMax: 10, retardJours: 7 });
  assert.equal(K.ouvert({ debut: "2027-02-01", fin: "2027-02-28" }, "2027-02-28"), true);
  assert.equal(K.ouvert({ debut: "2027-02-01", fin: "2027-02-28" }, "2027-03-01"), false);
  assert.ok(R.lire && R.comparables && R.milieu, "les règles de comparaison restent celles de F6");
});
