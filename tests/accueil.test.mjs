// L'Accueil (HUMAN DESIGN III, lot L4) : ce qu'il propose aujourd'hui, ce que dit sa semaine, et ce qui manque à un objectif.
// Module pur, partagé avec l'application : js/core/accueil.js. Il ne calcule aucune mesure sportive, il choisit ce qui se montre.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const m of ["core/format", "training-store", "sport-insights", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/effort", "core/progress"]) require(`../js/${m}.js`);
globalThis.TitanSports.ensure();
const W = require("../js/core/week-plan.js");
const V = require("../js/core/prevision.js");
const A = require("../js/core/accueil.js");

const MAINTENANT = new Date("2026-12-24T12:00:00"), AUJOURDHUI = "2026-12-24", ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const jour = (n) => { const d = new Date(MAINTENANT); d.setDate(d.getDate() - n); return d; };
/** n : il y a combien de jours, à dix heures. Le 24 décembre 2026 est un jeudi. */
const seance = (n, sport = "running", plus = {}) => { const d = jour(n); d.setHours(10, 0, 0, 0); return { id: `s${n}-${sport}`, client_event_id: `s${n}-${sport}`, sport, date: d.toISOString(), val: 8, unit: "km", details: { duration: 45 }, ...plus }; };
const semaineDe = (type, logs, schedule = {}) => V.semaine(W.week({ ...schedule, ...type }, logs, { week: AUJOURDHUI, today: AUJOURDHUI, zone: ZONE }), logs, { today: AUJOURDHUI, zone: ZONE });
const COURSE = { thursday: { sport: "running", minutes: 45, note: "" } };
const dire = (ctx) => A.aujourdhui({ now: MAINTENANT, semaine: semaineDe({}, ctx.logs || []), ...ctx });

test("ce qui n'est pas fini passe avant tout : la sortie, puis la séance en direct, puis le brouillon", () => {
  const logs = [seance(2)], semaine = semaineDe(COURSE, logs);
  const sortie = { sport: "trail", status: "paused" }, direct = { sport: "running", statut: "running" }, brouillon = { sport: "cycling", date: AUJOURDHUI };
  assert.deepEqual(dire({ logs, semaine, sortie, direct, brouillon }), { etat: "reprendre", quoi: "sortie", statut: "paused", sport: "trail" });
  assert.deepEqual(dire({ logs, semaine, direct, brouillon }), { etat: "reprendre", quoi: "direct", statut: "running", sport: "running" });
  assert.deepEqual(dire({ logs, semaine, brouillon }), { etat: "reprendre", quoi: "brouillon", statut: "", sport: "cycling" });
  assert.equal(dire({ logs, semaine, sortie: { sport: "trail", status: "saved" } }).etat, "prevue", "une sortie déjà gardée n'attend plus rien");
});

test("la séance prévue aujourd'hui se montre, avec ses mesures", () => {
  const r = dire({ logs: [seance(2)], semaine: semaineDe(COURSE, [seance(2)]) });
  assert.equal(r.etat, "prevue");
  assert.deepEqual([r.prevue.sport, r.prevue.minutes, r.prevue.jour], ["running", 45, AUJOURDHUI]);
});

test("une séance prévue et faite laisse la place vide ; une seconde prévue le même jour se montre encore", () => {
  const faite = seance(0), seule = semaineDe(COURSE, [faite]);
  assert.equal(dire({ logs: [faite], semaine: seule }), null);
  const { schedule } = V.prevoir(COURSE, { jour: AUJOURDHUI, sport: "yoga", minutes: 30 }, { today: AUJOURDHUI, at: MAINTENANT.toISOString() });
  const r = dire({ logs: [faite], semaine: semaineDe(schedule, [faite]) });
  assert.deepEqual([r.etat, r.prevue.sport], ["prevue", "yoga"]);
});

test("une autre séance faite aujourd'hui peut être celle prévue : l'Accueil n'insiste pas", () => {
  const velo = seance(0, "cycling");
  assert.equal(dire({ logs: [velo], semaine: semaineDe(COURSE, [velo]) }), null);
});

test("rien de prévu : la séance du même jour de semaine, sinon la plus fréquente", () => {
  const jeudis = [seance(7, "bouldering"), seance(14, "bouldering")], courses = [2, 4, 9, 11].map((n) => seance(n));
  assert.equal(dire({ logs: [...courses, ...jeudis] }).log.sport, "bouldering", "deux jeudis de suite font une habitude");
  const r = dire({ logs: [...courses, jeudis[0]] });
  assert.deepEqual([r.etat, r.log.id], ["refaire", "s2-running"], "un seul jeudi ne suffit pas : la plus fréquente, sa dernière séance");
});

test("deux habitudes à égalité : la plus récente", () => {
  assert.equal(dire({ logs: [seance(3, "cycling"), seance(5, "running")] }).log.sport, "cycling");
});

test("une séance déjà faite aujourd'hui : rien à proposer", () => {
  assert.equal(dire({ logs: [seance(0), seance(3)] }), null);
});

test("aucune séance : la première ; une seule : la suite est proposée", () => {
  assert.deepEqual(dire({ logs: [] }), { etat: "premiere" });
  const r = dire({ logs: [seance(1)] });
  assert.deepEqual([r.etat, r.log.id], ["refaire", "s1-running"]);
});

test("aucune séance, mais une prévue aujourd'hui : elle se montre", () => {
  assert.equal(dire({ logs: [], semaine: semaineDe(COURSE, []) }).etat, "prevue");
});

test("après dix jours sans séance : une reprise courte, sans dire depuis quand", () => {
  assert.equal(dire({ logs: [seance(9)] }).etat, "refaire");
  const r = dire({ logs: [seance(10), seance(12, "cycling"), seance(13, "cycling")] });
  assert.deepEqual(r, { etat: "retour", sport: "cycling", minutes: 20 });
  assert.equal(dire({ logs: [seance(200)] }).sport, "running", "même après des mois, son dernier sport");
});

test("une séance prévue passe avant la reprise", () => {
  const r = dire({ logs: [seance(30)], semaine: semaineDe(COURSE, [seance(30)]) });
  assert.deepEqual([r.etat, r.absent], ["prevue", true], "le mot d'accueil accompagne la séance prévue");
  assert.equal("absent" in dire({ logs: [seance(3)], semaine: semaineDe(COURSE, [seance(3)]) }), false);
});

test("une séance archivée, future ou d'un sport disparu ne compte pas", () => {
  const futur = new Date(MAINTENANT); futur.setDate(futur.getDate() + 3);
  assert.deepEqual(dire({ logs: [seance(2, "running", { archived_at: "2026-12-23" }), { ...seance(1), date: futur.toISOString() }, seance(1, "sport_disparu")] }), { etat: "premiere" });
});

/* ---------- La semaine ---------- */
const tete = (logs, plus = {}) => A.tete(logs, { cible: 4, pauses: [], now: MAINTENANT, ...plus });

test("la semaine dit ses jours, sa cible et son temps", () => {
  const logs = [seance(0), seance(0, "yoga"), seance(2), seance(20), seance(30)];
  assert.deepEqual(tete(logs), { etat: "jours", jours: 2, cible: 4, minutes: 135 });
});

test("moins de deux semaines de carnet : les jours, sans cible", () => {
  assert.deepEqual(tete([seance(0), seance(3)]), { etat: "jours", jours: 2, cible: null, minutes: 90 });
  assert.equal(tete([seance(0), seance(14)]).cible, 4);
});

test("aucun zéro présenté comme un résultat : la semaine qui commence dit sa cible", () => {
  assert.deepEqual(tete([seance(10), seance(30)]), { etat: "cible", jours: 0, cible: 4, minutes: 0 });
  assert.deepEqual(tete([seance(10)], { now: jour(0) }), { etat: "attente", jours: 0, cible: null, minutes: 0 }, "un carnet trop jeune ne dit rien");
  assert.deepEqual(tete([]), { etat: "vide", jours: 0, cible: null, minutes: 0 });
});

test("une semaine en pause le dit, sauf si elle a déjà des séances", () => {
  const pauses = ["2026-12-21"], logs = [seance(20), seance(30)];
  assert.equal(tete(logs, { pauses }).etat, "pause");
  assert.deepEqual(tete([...logs, seance(1)], { pauses }), { etat: "jours", jours: 1, cible: null, minutes: 45 });
});

test("F36, défaut 1 : la séance acceptée d'un coach est celle du jour ; après une séance faite, l'Accueil n'insiste pas", () => {
  const coach = () => [{ titre: "Footing en côte", sport: "running", coach: "Hélène" }], dit = { etat: "coach", seance: { titre: "Footing en côte", sport: "running", coach: "Hélène" } };
  assert.deepEqual(dire({ logs: [seance(2)], coach: coach() }), dit);
  assert.deepEqual(dire({ logs: [seance(30)], coach: coach() }), { ...dit, absent: true }, "elle passe avant une reprise");
  assert.deepEqual(dire({ logs: [], coach: coach() }), dit, "un compte neuf qui a un coach");
  assert.equal(dire({ logs: [seance(0, "yoga"), seance(2)], coach: coach() }), null, "une séance est déjà faite aujourd'hui : l'Accueil n'insiste pas");
  const logs = [seance(2)];
  assert.equal(dire({ logs, semaine: semaineDe(COURSE, logs), coach: coach() }).etat, "prevue", "la séance du planning garde sa place");
  assert.equal(dire({ logs, coach: coach(), direct: { sport: "running", statut: "running" } }).etat, "reprendre");
});

/* ---------- La comparaison ---------- */
test("la comparaison s'appuie sur douze mois quand ils existent, sinon sur quatre semaines", () => {
  const deux = [seance(0), seance(1), seance(2)];
  const regulier = [...deux, ...[1, 2, 3, 4, 5].map((k) => seance(7 * k + 1))];
  assert.deepEqual(A.comparaison(regulier, { now: MAINTENANT }), { minutes: 90, sur: "mois" });
  const ancien = [...deux, ...Array.from({ length: 60 }, (_, k) => seance(7 * (k + 1) + 1))];
  assert.deepEqual(A.comparaison(ancien, { now: MAINTENANT }), { minutes: 90, sur: "an" });
});

test("moins que d'habitude, presque pareil ou trop peu d'historique : aucune phrase", () => {
  const passe = [1, 2, 3, 4, 5].map((k) => seance(7 * k + 1));
  assert.equal(A.comparaison([...passe], { now: MAINTENANT }), null);
  assert.equal(A.comparaison([...passe, seance(1, "running", { details: { duration: 48 } })], { now: MAINTENANT }), null);
  assert.equal(A.comparaison([seance(0), seance(1), seance(8)], { now: MAINTENANT }), null, "deux semaines ne font pas une habitude");
});

/* ---------- Les sommets ---------- */
test("les sommets : une somme par semaine, la dernière est celle en cours", () => {
  const s = A.sommets([seance(0), seance(2), seance(8), seance(7 * 11)], { now: MAINTENANT, semaines: 12 });
  assert.equal(s.length, 12);
  assert.deepEqual([s[11].lundi, s[11].minutes, s[10].minutes, s[0].minutes], ["2026-12-21", 90, 45, 45]);
});

/* ---------- L'objectif ---------- */
const objectif = (plus = {}) => ({ id: 1, title: "100 km en décembre", metric: "distance", target: 100, sport: "running", start_date: "2026-12-01", end_date: "2026-12-31", ...plus });

test("ce qu'il reste : la mesure, les jours, et combien de séances comme d'habitude", () => {
  const logs = [seance(2, "running", { val: 14 }), seance(5, "running", { val: 14 }), seance(9, "running", { val: 14 }), seance(12, "running", { val: 30 })];
  assert.deepEqual(A.objectif(objectif(), logs, { now: MAINTENANT }), { etat: "encours", mesure: "distance", valeur: 72, cible: 100, part: 0.72, reste: 28, jours: 8, seances: 2, tenable: true });
});

test("le nombre de séances se dit seulement s'il tient dans les jours qui restent", () => {
  const logs = [seance(2, "running", { val: 2 }), seance(5, "running", { val: 2 }), seance(9, "running", { val: 2 })];
  assert.equal(A.objectif(objectif(), logs, { now: MAINTENANT }).seances, null, "quarante-sept sorties en huit jours : ce n'est pas un conseil");
  assert.equal(A.objectif(objectif(), [seance(2)], { now: MAINTENANT }).seances, null, "une seule séance ne fait pas une habitude");
});

test("F20 : ce qu'il reste ne se dit plus le dernier jour, ni quand il faudrait en faire trop", () => {
  const O = (plus, logs) => { const r = A.objectif(objectif(plus), logs, { now: MAINTENANT }); return [r.tenable, r.seances]; };
  const deux = (km) => [seance(2, "running", { val: km }), seance(5, "running", { val: km })];
  assert.deepEqual(O({ target: 50, end_date: AUJOURDHUI }, deux(20)), [false, null], "le dernier jour, même pour une seule séance d'habitude");
  assert.deepEqual(O({ target: 50 }, deux(20)), [true, 1]);
  assert.deepEqual(O({ target: 100 }, deux(2)), [false, null], "plus d'une séance d'habitude par jour");
  assert.deepEqual(O({ target: 30, start_date: "2026-12-20" }, []), [true, null], "sans habitude, tout juste commencé");
  assert.deepEqual(O({ target: 100 }, []), [false, null], "sans habitude, plus de trois fois le rythme prévu");
  assert.deepEqual(O({ metric: "sessions", target: 10, sport: "all" }, deux(5)), [true, null], "huit séances en huit jours");
  assert.deepEqual(O({ metric: "sessions", target: 11, sport: "all" }, deux(5)), [false, null], "neuf séances en huit jours");
});

test("un objectif en séances ou en jours se compte lui-même", () => {
  const r = A.objectif(objectif({ metric: "sessions", target: 6, sport: "all" }), [seance(2), seance(5)], { now: MAINTENANT });
  assert.deepEqual([r.valeur, r.reste, r.seances], [2, 4, null]);
});

test("atteint, à venir, terminé", () => {
  assert.equal(A.objectif(objectif({ target: 5 }), [seance(2)], { now: MAINTENANT }).etat, "atteint");
  assert.equal(A.objectif(objectif({ start_date: "2027-01-01", end_date: "2027-01-31" }), [], { now: MAINTENANT }).etat, "avenir");
  assert.equal(A.objectif(objectif({ start_date: "2026-11-01", end_date: "2026-11-30" }), [], { now: MAINTENANT }).etat, "fini");
  assert.equal(A.objectif(objectif({ end_date: AUJOURDHUI }), [], { now: MAINTENANT }).jours, 1, "le dernier jour compte encore");
});

test("l'Accueil montre un seul objectif : celui dont l'échéance est la plus proche", () => {
  const loin = objectif({ id: 2, end_date: "2027-03-01" }), pres = objectif({ id: 3, end_date: "2026-12-27" });
  const passe = objectif({ id: 4, end_date: "2026-12-20" }), range = objectif({ id: 5, end_date: "2026-12-25", archived_at: "2026-12-10" }), futur = objectif({ id: 6, start_date: "2026-12-25", end_date: "2026-12-26" });
  assert.equal(A.prochainObjectif([loin, passe, pres, range, futur], [], { now: MAINTENANT }).objectif.id, 3);
  const gagne = objectif({ id: 7, end_date: "2026-12-25", target: 1 });
  assert.equal(A.prochainObjectif([loin, gagne], [seance(2)], { now: MAINTENANT }).objectif.id, 2, "un objectif atteint laisse sa place au suivant");
  assert.equal(A.prochainObjectif([], [], { now: MAINTENANT }), null);
});

/* ---------- Un ami ---------- */
test("un ami : le partage le plus récent des 48 dernières heures, jamais le sien ni un déjà félicité", () => {
  const il = (h) => new Date(MAINTENANT.getTime() - h * 3600000).toISOString();
  const fil = [
    { id: "a", mine: true, created_at: il(1) }, { id: "b", created_at: il(50) },
    { id: "c", created_at: il(20), cheered: true }, { id: "e", created_at: il(40) }, { id: "d", created_at: il(30) }, { id: "f", created_at: "?" },
  ];
  assert.equal(A.ami(fil, { now: MAINTENANT }).id, "d");
  assert.equal(A.ami(fil.slice(0, 3), { now: MAINTENANT }), null);
  assert.equal(A.ami(null, { now: MAINTENANT }), null);
});

test("PLA-09 : où mènent les séances déjà prévues avant l'échéance ; rien n'est supposé", () => {
  const goal = { end_date: "2026-12-31", sport: "running" }, e = { etat: "encours", mesure: "distance", valeur: 72 };
  const p = (plus) => ({ etat: "avenir", jour: "2026-12-26", sport: "running", km: 10, minutes: null, ...plus });
  assert.deepEqual(A.avecPrevues(goal, e, [p(), p({ jour: "2026-12-27" })]), { seances: 2, valeur: 92 });
  assert.deepEqual(A.avecPrevues(goal, e, [p(), p({ sport: "cycling" }), p({ jour: "2027-01-02" }), p({ etat: "manquee" }), p({ km: null, minutes: 45 })]), { seances: 1, valeur: 82 });
  assert.equal(A.avecPrevues(goal, e, [p({ km: null, minutes: 45 })]), null);
  assert.deepEqual(A.avecPrevues({ ...goal, sport: null }, { ...e, mesure: "days", valeur: 6 }, [p(), p({ sport: "yoga" }), p({ jour: "2026-12-28" })]), { seances: 3, valeur: 8 });
  assert.equal(A.avecPrevues(goal, { ...e, etat: "atteint" }, [p()]), null);
});

test("un objectif en jours : une séance prévue un jour déjà compté n'ajoute pas un jour", () => {
  const but = { metric: "days", target: 12, start_date: "2026-12-01", end_date: "2026-12-31", sport: null }, p = (plus) => ({ etat: "aujourdhui", jour: "2026-12-24", sport: "running", km: 10, minutes: null, ...plus });
  const logs = [{ id: "a", sport: "yoga", val: 30, unit: "min", date: new Date(2026, 11, 24, 8).toISOString() }], e = A.objectif(but, logs, { now: new Date(2026, 11, 24, 12) });
  assert.equal(e.valeur, 1);
  assert.deepEqual(A.avecPrevues(but, e, [p(), p({ etat: "avenir", jour: "2026-12-26" })], logs), { seances: 1, valeur: 2 });
  assert.equal(A.avecPrevues(but, e, [p()], logs), null);
  // Une séance d'un autre sport que celui de l'objectif n'a rien compté : le jour reste à prendre.
  const course = { ...but, sport: "running" };
  assert.deepEqual(A.avecPrevues(course, A.objectif(course, logs, { now: new Date(2026, 11, 24, 12) }), [p()], logs), { seances: 1, valeur: 1 });
});
