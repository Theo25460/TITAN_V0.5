// F1 : l'Accueil avec un long carnet. Le calcul se fait en un seul passage ; ses réponses restent celles de l'ancien calcul, gardé ici tel
// qu'il était pour servir de témoin. Des carnets tirés au sort (mais toujours les mêmes), plusieurs fuseaux, les deux changements d'heure.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const m of ["core/format", "training-store", "sport-insights", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/effort", "core/progress", "core/structure", "core/week-plan"]) require(`../js/${m}.js`);
globalThis.TitanSports.ensure();
const A = require("../js/core/accueil.js");
const root = globalThis, F = root.TitanFormat, P = root.TitanProgress, JOUR = 86400000;

/* ---------- Le témoin : js/core/accueil.js avant F1 ---------- */
const heure = (l) => root.TitanTraining.at(l).getTime();
const carnet = (logs, now) => P.activeLogs(logs || [], now).filter((l) => Number.isFinite(heure(l)) && (!root.SPORTS_CONFIG || root.SPORTS_CONFIG[l.sport])).sort((a, b) => heure(b) - heure(a));
const minutesDe = (liste) => liste.reduce((n, l) => n + (P.minutesOf(l).minutes || 0), 0);
function habituelle(liste) {
  const vus = new Map();
  for (const l of liste) { const v = vus.get(l.sport); if (v) v.n++; else vus.set(l.sport, { log: l, n: 1 }); }
  return [...vus.values()].sort((a, b) => b.n - a.n)[0] || null;
}
const TEMOIN = {
  aujourdhui(logs, { now }) {
    const siennes = carnet(logs, now);
    if (!siennes.length) return { etat: "premiere" };
    const cle = F.dateKey(now);
    if (root.TitanTraining.dayOf(siennes[0]) === cle) return null;
    const recentes = siennes.filter((l) => new Date(now).getTime() - heure(l) <= 56 * JOUR);
    if (F.daysSince(heure(siennes[0]), now) >= 10) return { etat: "retour", sport: (habituelle(recentes) || habituelle(siennes)).log.sport, minutes: 20 };
    const quantieme = new Date(now).getDay(), memeJour = habituelle(recentes.filter((l) => new Date(heure(l)).getDay() === quantieme));
    return { etat: "refaire", log: (memeJour?.n >= 2 ? memeJour : habituelle(recentes)).log };
  },
  tete(logs, { cible = 3, choisie = false, pauses = [], now }) {
    const siennes = carnet(logs, now), debut = F.weekStart(now).getTime(), semaine = siennes.filter((l) => heure(l) >= debut);
    const jours = P.activeDays(semaine).size, minutes = Math.round(minutesDe(semaine));
    if (!siennes.length) return { etat: "vide", jours: 0, cible: null, minutes: 0 };
    const jeune = cible === null || (!choisie && F.daysSince(heure(siennes[siennes.length - 1]), now) < 14), pause = pauses.includes(F.dateKey(F.weekStart(now)));
    if (jours) return { etat: "jours", jours, cible: jeune || pause ? null : cible, minutes };
    return { etat: pause ? "pause" : jeune ? "attente" : "cible", jours: 0, cible: pause || jeune ? null : cible, minutes: 0 };
  },
  comparaison(logs, { now }) {
    const siennes = carnet(logs, now), lundi = F.weekStart(now), premiere = siennes.length ? heure(siennes[siennes.length - 1]) : Infinity;
    const an = premiere <= F.addDays(lundi, -52 * 7).getTime(), n = an ? 52 : 4;
    if (premiere > F.addDays(lundi, -4 * 7 + 6).getTime()) return null;
    const partie = (k) => minutesDe(siennes.filter((l) => heure(l) >= F.addDays(lundi, -k * 7).getTime() && heure(l) <= F.addDays(now, -k * 7).getTime()));
    let somme = 0;
    for (let k = 1; k <= n; k++) somme += partie(k);
    const plus = Math.round(partie(0) - somme / n);
    return plus >= 5 ? { minutes: plus, sur: an ? "an" : "mois" } : null;
  },
  sommets(logs, { now, semaines = 12 }) {
    const lundi = F.weekStart(now), sommes = new Map();
    for (const l of carnet(logs, now)) { const k = F.dateKey(F.weekStart(heure(l))); sommes.set(k, (sommes.get(k) || 0) + (P.minutesOf(l).minutes || 0)); }
    return Array.from({ length: semaines }, (_, i) => { const cle = F.dateKey(F.addDays(lundi, (i - semaines + 1) * 7)); return { lundi: cle, minutes: Math.round(sommes.get(cle) || 0) }; });
  },
};

/** js/sport-insights.js, goalProgress, avant F1. */
function objectifTemoin(goal, logs, now) {
  const T = root.TitanTraining, from = new Date(`${goal.start_date}T00:00:00`), to = new Date(`${goal.end_date}T23:59:59.999`);
  const actives = logs.filter((l) => l && T.counted(l) && T.plausible(l) && Number.isFinite(new Date(l.date).getTime()) && new Date(l.date).getTime() <= now.getTime());
  const sources = (goal.sport && goal.sport !== "all" ? root.TitanStructure.detailler(actives) : actives).filter((l) => T.at(l) >= from && T.at(l) <= to && (!goal.sport || goal.sport === "all" || l.sport === goal.sport));
  return sources.map((l) => l.id);
}

/* ---------- Les carnets ---------- */
const hasard = (graine) => () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; };
const SPORTS = ["running", "yoga", "badminton", "cycling", "climbing", "sport_inconnu"];
const FUSEAUX = ["Europe/Paris", "Europe/Paris", "America/Martinique", "Pacific/Auckland", "Asia/Tokyo", "UTC+5", undefined];
/** `jours` : l'étendue du carnet. Des dates à l'heure pile, en double, archivées, à venir, illisibles, avec ou sans durée. */
function tirer(graine, n, jours, now) {
  const h = hasard(graine), un = (liste) => liste[Math.floor(h() * liste.length)], fin = now.getTime();
  return Array.from({ length: n }, (_, i) => {
    const pas = un([1, 60000, 3600000]), t = Math.floor((fin + 6 * 3600000 - h() * jours * JOUR) / pas) * pas, timezone = un(FUSEAUX);
    return { id: `s${i}`, sport: un(SPORTS), date: h() < 0.01 ? "hier" : new Date(t).toISOString(), val: Math.round(h() * 200) / 10, unit: "km", revision: un([1, 1, 2]), archived_at: h() < 0.05 ? new Date(t).toISOString() : null,
      details: { ...(h() < 0.8 ? { duration: un([5, 12.5, 45, 61.3, 90]) } : {}), ...(timezone ? { timezone } : {}) } };
  });
}
/** Midi, un lundi à minuit, un dimanche soir, et les semaines des deux changements d'heure. */
const INSTANTS = ["2026-12-24T12:00:00", "2026-12-21T00:00:00", "2026-12-27T23:59:59.999", "2026-03-29T02:30:00", "2026-03-30T09:00:00", "2026-10-25T02:30:00", "2026-10-26T08:15:00", "2027-01-01T00:10:00"];

const avant = process.env.TZ;
test.afterEach(() => { if (avant === undefined) delete process.env.TZ; else process.env.TZ = avant; });

for (const fuseau of ["Europe/Paris", "America/New_York", "Australia/Lord_Howe", "UTC"]) test(`mêmes réponses qu'avant, appareil à l'heure de ${fuseau}`, () => {
  process.env.TZ = fuseau;
  const etats = new Set();
  let egales = 0;
  for (const [i, instant] of INSTANTS.entries()) for (const [j, [n, jours]] of [[0, 1], [1, 3], [6, 12], [30, 30], [40, 35], [60, 200], [150, 400], [500, 800]].entries()) {
    if (n === 500 && i % 4) continue; // le plus long carnet, sur deux instants : le témoin est lent
    const now = new Date(instant), logs = tirer(i * 100 + j + 1, n, jours, now), ou = `${fuseau} ${instant} ${n} séances`;
    // Au repos depuis des semaines, et une semaine qui dépasse l'habitude : les deux phrases rares doivent être comparées aussi.
    const repos = logs.filter((l) => !(Date.parse(l.date) > now.getTime() - 15 * JOUR)), forte = [...logs, ...[0, 1, 2].map((h) => ({ id: `f${h}`, sport: "yoga", date: new Date(now.getTime() - h * 1000).toISOString(), details: { duration: 300 } }))];
    for (const carnet of [logs, repos, forte]) {
      const copie = structuredClone(carnet);
      for (const nom of ["comparaison", "sommets"]) assert.deepEqual(A[nom](carnet, { now }), TEMOIN[nom](carnet, { now }), `${nom} · ${ou}`);
      assert.deepEqual(A.sommets(carnet, { now, semaines: 26 }), TEMOIN.sommets(carnet, { now, semaines: 26 }), `26 sommets · ${ou}`);
      for (const o of [{}, { choisie: true }, { cible: null }, { pauses: [F.dateKey(F.weekStart(now))] }]) assert.deepEqual(A.tete(carnet, { now, ...o }), TEMOIN.tete(carnet, { now, ...o }), `tete · ${ou}`);
      const propose = A.aujourdhui({ logs: carnet, now });
      assert.deepEqual(propose, TEMOIN.aujourdhui(carnet, { now }), `aujourdhui · ${ou}`);
      assert.deepEqual(carnet, copie, "le carnet n'est pas touché");
      const c = A.comparaison(carnet, { now });
      etats.add(propose?.etat ?? "faite"); etats.add(c?.sur ?? "rien"); egales++;
    }
  }
  assert.equal(egales, (INSTANTS.length * 7 + 2) * 3);
  for (const e of ["premiere", "faite", "retour", "refaire", "an", "mois", "rien"]) assert.ok(etats.has(e), `le tirage passe par « ${e} »`);
});

test("un objectif garde les mêmes séances, au bord de ses dates comme dans tous les fuseaux", () => {
  let gardees = 0;
  for (const fuseau of ["Europe/Paris", "Pacific/Auckland", "Pacific/Pago_Pago", "UTC"]) {
    process.env.TZ = fuseau;
    for (const [i, instant] of INSTANTS.entries()) {
      const now = new Date(instant), logs = tirer(900 + i, 400, 90, now);
      logs.push({ id: "duo", sport: "duathlon", date: new Date(now.getTime() - 3 * JOUR).toISOString(), details: { duration: 90, structure: { v: 1 } } });
      for (const [d, f] of [[7, 0], [30, -10], [60, 20], [-5, -30], [1, 1]]) for (const sport of [null, "all", "running", "yoga"]) {
        const metric = ["sessions", "days", "minutes", "distance"][d % 4], goal = { start_date: F.dateKey(F.addDays(now, -d)), end_date: F.dateKey(F.addDays(now, -f)), sport, metric, target: 10 };
        const p = root.TitanInsights.goalProgress(goal, logs, now);
        assert.deepEqual(p.sources.map((l) => l.id), objectifTemoin(goal, logs, now), `${fuseau} ${instant} ${JSON.stringify(goal)}`);
        gardees += p.sources.length;
      }
    }
  }
  assert.ok(gardees > 5000, "le tirage remplit les objectifs");
  assert.deepEqual(root.TitanInsights.goalProgress({ metric: "sessions", target: 3 }, [{ id: "a", sport: "yoga", date: "2026-12-01T10:00:00Z", details: { duration: 30 } }], new Date("2026-12-24T12:00:00")).sources, [], "un objectif sans dates ne compte rien");
});

test("la semaine du planning garde les mêmes séances que la règle du jour, et dit toujours où est une séance liée", () => {
  const W = root.TitanWeekPlan, T = root.TitanTraining;
  for (const fuseau of ["Europe/Paris", "Pacific/Auckland", "UTC"]) {
    process.env.TZ = fuseau;
    for (const [i, instant] of INSTANTS.entries()) {
      const now = new Date(instant), logs = tirer(500 + i, 600, 60, now), today = F.dateKey(now);
      for (const recul of [7, 14, 21]) {
        const v = W.week({}, logs, { week: F.dateKey(F.addDays(now, -recul)), today, zone: fuseau }), fin = W.addDays(v.week, 6);
        const attendues = logs.filter((l) => T.counted(l) && Number.isFinite(Date.parse(l.date)) && T.dayOf(l) >= v.week && T.dayOf(l) <= fin).map((l) => l.id).sort();
        assert.deepEqual(v.extra.map((x) => x.id).sort(), attendues, `${fuseau} ${instant} -${recul}`);
        assert.ok(attendues.length > 5);
      }
    }
  }
  process.env.TZ = "Europe/Paris";
  const loin = { id: "loin", sport: "running", date: "2026-10-01T10:00:00Z", details: { duration: 40, timezone: "Europe/Paris" } }, today = "2026-12-24";
  let schedule = { thursday: { sport: "running", minutes: 45, note: "" } };
  const id = W.week(schedule, [loin], { today }).occurrences[0].id;
  schedule = W.decide(schedule, id, { kind: "link", session: "loin" }, { today });
  assert.equal(W.week(schedule, [loin], { today }).occurrences[0].notice, "other-week");
  assert.equal(W.week(schedule, [], { today }).occurrences[0].notice, "removed");
});

test("les quatre questions d'un même dessin lisent le carnet une fois ; un carnet ou une heure qui change se relit", () => {
  const now = new Date("2026-12-24T12:00:00"), logs = tirer(3, 400, 300, now), T = root.TitanTraining, at = T.at;
  let lectures = 0;
  T.at = (l) => { lectures++; return at(l); };
  try { A.tete(logs, { now }); A.comparaison(logs, { now }); A.sommets(logs, { now }); A.aujourdhui({ logs, now }); } finally { T.at = at; }
  assert.ok(lectures <= logs.length, `${lectures} lectures`);
  const plus = { id: "x", sport: "yoga", date: "2026-12-24T09:00:00Z", details: { duration: 200 } }, avant = A.tete(logs, { now }).minutes;
  assert.equal(A.tete([...logs, plus], { now }).minutes, avant + 200);
  logs.push(plus);
  assert.equal(A.tete(logs, { now }).minutes, avant + 200, "ajoutée au même carnet");
  now.setDate(now.getDate() + 7);
  assert.equal(A.tete(logs, { now }).minutes, 0, "la même date, avancée d'une semaine");
});

test("l'heure d'un fuseau se lit par semaines : même jour que l'appareil, heure par heure, autour de chaque changement", () => {
  const T = root.TitanTraining;
  for (const [timezone, annee] of [["Europe/Paris", 2026], ["America/New_York", 2026], ["Pacific/Auckland", 2026], ["Australia/Lord_Howe", 2026], ["Africa/Casablanca", 2025], ["Asia/Kathmandu", 2026]]) {
    const lire = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }), change = new Set();
    for (let t = Date.UTC(annee, 0, 1) + 1800000, fin = Date.UTC(annee + 1, 0, 1); t < fin; t += 3600000) {
      const l = { date: new Date(t).toISOString(), details: { timezone } }, dit = T.dayOf(l);
      if (dit !== lire.format(t)) assert.fail(`${timezone} ${l.date} : ${dit}`);
      change.add(T.at(l).getTime() - t);
    }
    assert.equal(change.size > 1, timezone !== "Asia/Kathmandu", timezone);
  }
  assert.equal(T.dayOf({ date: "2026-07-01T22:30:00Z", details: { timezone: "Nulle/Part" } }), "2026-07-02", "fuseau inconnu : Paris");
});

test("5 000 séances : chaque réponse lit l'heure de chaque séance deux fois au plus, au lieu d'une centaine", () => {
  const logs = tirer(7, 5000, 1825, new Date("2026-12-24T12:00:00")), T = root.TitanTraining, at = T.at;
  let lectures = 0, now;
  T.at = (l) => { lectures++; return at(l); };
  try {
    for (const [nom, faire] of [["comparaison", () => A.comparaison(logs, { now })], ["sommets", () => A.sommets(logs, { now, semaines: 26 })], ["tete", () => A.tete(logs, { now })], ["aujourdhui", () => A.aujourdhui({ logs, now })]]) {
      lectures = 0; now = new Date("2026-12-24T12:00:00"); faire();
      assert.ok(lectures <= 2 * logs.length, `${nom} : ${lectures} lectures`);
    }
  } finally { T.at = at; }
});
