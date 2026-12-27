// F6 — « Est-ce que je progresse ? » : pour chaque famille, un carnet qui progresse, un qui stagne, un qui baisse, et des séances qui ne se
// comparent pas. La réponse attendue est écrite ici à la main, jamais recalculée avec la règle du module.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/progression", "sport-insights", "core/progress", "core/structure"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const R = require("../js/core/repere.js");

const NOW = new Date("2026-12-24T12:00:00Z");
let suite = 0;
/** Une séance il y a `recul` jours. */
const seance = (sport, recul, { val = 60, unit = "min", duree = 60, extras = {}, exercices, rpe, montee, ...reste } = {}) => {
  const d = new Date(NOW), id = `s${++suite}`;
  d.setUTCDate(d.getUTCDate() - recul); d.setUTCHours(8, 0, 0, 0);
  return { id, client_event_id: id, date: d.toISOString(), sport, val, unit, status: "confirmed", details: { timezone: "UTC", extras, ...(duree ? { duration: duree } : {}), ...(exercices ? { exercises: exercices } : {}), ...(rpe ? { bio: { rpe } } : {}), ...(montee !== undefined ? { elevation: montee } : {}) }, ...reste };
};
/** Dix valeurs, la plus ancienne d'abord : cinq autour de a, cinq autour de b, à peu près une demi-variation de part et d'autre. */
const BRUIT = [0, 0.5, -0.5, 0.3, -0.3];
const serie = (a, b, bruit) => [...BRUIT.map((x) => a + x * bruit), ...BRUIT.map((x) => b + x * bruit)];
const carnet = (cas, valeurs) => valeurs.map((v, k) => seance(cas.sport, 7 * (valeurs.length - k), cas.de(v)));

const extras = (id, fixe = {}) => (v) => ({ extras: { ...fixe, [id]: v } });
const tenue = (nom) => (v) => ({ exercices: [{ name: nom, kind: "hold", setRows: [{ weight: 0, seconds: Math.round(v * 0.8) }, { weight: 0, seconds: v }] }] });
const series = (nom, charge, reps) => (v) => ({ unit: "kg", exercices: [{ name: nom, setRows: [{ weight: charge ?? v, reps: reps ?? v }, { weight: charge ?? v * 0.9, reps: reps ?? v - 1 }] }] });
const match = (v) => ({ extras: { match_result: v } });
const V = "Victoire", D = "Defaite", N = "Nul";
const VOIES = ["5a", "5b", "5c", "6a", "6b", "6c"];

/** bas : la valeur la moins bonne ; haut : la meilleure ; bruit : l'écart ordinaire entre deux séances. */
const CAS = [
  { famille: "golf", sport: "golf", mesure: "coups", bas: 104, haut: 93, bruit: 3, de: extras("strokes", { holes: 18 }) },
  { famille: "golf", sport: "disc_golf", mesure: "lancers", bas: 68, haut: 58, bruit: 3, de: extras("strokes", { holes: 18 }) },
  { famille: "tir", sport: "archery", mesure: "fleche", bas: 7.2, haut: 8.4, bruit: 0.4, de: extras("avg_score", { distance_m: 18, bow: "Classique" }) },
  { famille: "tir", sport: "shooting", mesure: "tir", bas: 340, haut: 372, bruit: 10, de: extras("score", { shots: 40, distance_m: 10, position: "Debout" }) },
  { famille: "précision", sport: "bowling", mesure: "partie", bas: 130, haut: 168, bruit: 14, de: extras("best_score", { games: 3 }) },
  { famille: "précision", sport: "darts", mesure: "flechettes", bas: 38, haut: 47, bruit: 4, de: extras("avg_3darts") },
  { famille: "précision", sport: "snooker", mesure: "serie", bas: 18, haut: 31, bruit: 6, de: extras("best_break", { frames: 5 }) },
  { famille: "précision", sport: "petanque", mesure: "matchs", resultats: true, de: match },
  { famille: "poids du corps", sport: "plank", mesure: "tenue", bas: 60, haut: 95, bruit: 10, de: tenue("Planche") },
  { famille: "poids du corps", sport: "tractions", mesure: "repetitions", bas: 6, haut: 10, bruit: 2, de: (v) => ({ unit: "reps", ...series("Tractions", 0)(Math.round(v)), unit: "reps" }) },
  { famille: "musculation", sport: "muscu_gym", mesure: "charge", bas: 80, haut: 95, bruit: 5, de: series("Squat", null, 5) },
  { famille: "musculation", sport: "powerlifting", mesure: "charge", bas: 140, haut: 160, bruit: 5, de: series("Soulevé de terre", null, 3) },
  { famille: "escalade", sport: "climbing_route", mesure: "cotation", bas: 1, haut: 4, bruit: 1, de: (v) => ({ extras: { grade_system: "Français voie", climbing_discipline: "Voie", location: "Salle", max_done: VOIES[Math.round(v)] } }) },
  { famille: "course", sport: "running", mesure: "allure", bas: 55, haut: 50, bruit: 1.5, de: (v) => ({ val: 10, unit: "km", duree: v, rpe: 6 }) },
  { famille: "course", sport: "race_walking", mesure: "allure", bas: 66, haut: 60, bruit: 1.5, de: (v) => ({ val: 10, unit: "km", duree: v, rpe: 6 }) },
  { famille: "montagne", sport: "trail", mesure: "allure", bas: 150, haut: 132, bruit: 5, de: (v) => ({ val: 18, unit: "km", duree: v, montee: 700, rpe: 6 }) },
  { famille: "vélo", sport: "cycling", mesure: "vitesse", bas: 100, haut: 88, bruit: 3, de: (v) => ({ val: 42, unit: "km", duree: v, montee: 300, rpe: 6 }) },
  { famille: "vélo", sport: "spinning", mesure: "puissance", bas: 150, haut: 178, bruit: 9, de: (v) => ({ duree: 45, extras: { avg_power: v }, rpe: 7 }) },
  { famille: "nage", sport: "swimming", mesure: "nage", bas: 40, haut: 35, bruit: 1.2, de: (v) => ({ val: 1500, unit: "m", duree: v, extras: { stroke: "Crawl", pool: "25" }, rpe: 6 }) },
  { famille: "rameur", sport: "rowing_machine", mesure: "rame", bas: 8.4, haut: 7.6, bruit: 0.2, de: (v) => ({ duree: v, extras: { distance_m: 2000 } }) },
  { famille: "rame", sport: "rowing", mesure: "vitesse", bas: 62, haut: 54, bruit: 2, de: (v) => ({ val: 10, unit: "km", duree: v, extras: { water: "Lac" }, rpe: 6 }) },
  { famille: "raquettes", sport: "tennis", mesure: "matchs", resultats: true, de: match },
  { famille: "raquettes", sport: "badminton", mesure: "matchs", resultats: true, de: match },
  { famille: "équipes", sport: "football", mesure: "matchs", resultats: true, de: (r) => ({ extras: { score_for: r === V ? 3 : 1, score_against: r === D ? 2 : 1 } }) },
  { famille: "équipes", sport: "volleyball", mesure: "matchs", resultats: true, de: (r) => ({ extras: { sets_won: r === V ? 3 : 1, sets_lost: r === V ? 1 : 3 } }) },
  { famille: "équipes", sport: "rugby", mesure: "matchs", resultats: true, de: match },
  { famille: "combat", sport: "judo", mesure: "matchs", resultats: true, de: match },
  { famille: "combat", sport: "boxing", mesure: "matchs", resultats: true, de: match },
  { famille: "athlétisme", sport: "athletics", mesure: "saut", bas: 4.6, haut: 5.2, bruit: 0.2, de: extras("best_distance_m", { event: "Saut", jump_type: "Longueur" }) },
  { famille: "athlétisme", sport: "sprint", mesure: "chrono", bas: 13.4, haut: 12.6, bruit: 0.25, de: extras("best_time_s", { rep_distance_m: 100 }) },
  { famille: "chrono", sport: "speed_skating", mesure: "tour", bas: 42, haut: 38, bruit: 1.2, de: extras("best_lap_s", { venue: "Patinoire de Lyon" }) },
  { famille: "chrono", sport: "karting", mesure: "tour", bas: 58, haut: 55, bruit: 0.8, de: extras("best_lap_s", { venue: "Circuit du Lac" }) },
  { famille: "équitation", sport: "dressage", mesure: "reprise", bas: 61, haut: 67, bruit: 2, de: extras("avg_score", { focus: "Reprise complète" }) },
  { famille: "plongeon", sport: "springboard_diving", mesure: "plongeon", bas: 5.5, haut: 7, bruit: 0.5, de: extras("avg_score", { height: "3 m" }) },
  { famille: "force d’épreuve", sport: "strongman", mesure: "epreuve", bas: 160, haut: 200, bruit: 10, de: extras("top_load", { event: "Soulevé" }) },
  { famille: "multisport", sport: "triathlon", mesure: "vitesse", bas: 180, haut: 160, bruit: 5, de: (v) => ({ val: 51.5, unit: "km", duree: v, extras: { swim_m: 1500, bike_km: 40, run_km: 10 } }) },
  { famille: "tir et ski", sport: "biathlon", mesure: "cibles", bas: 12, haut: 17, bruit: 2, de: (v) => ({ val: 10, unit: "km", extras: { shots: 20, targets_hit: Math.round(v) } }) },
  { famille: "cardio", sport: "stair_climbing", mesure: "montee", bas: 300, haut: 360, bruit: 16, de: (v) => ({ duree: 30, extras: { elevation: v } }) },
];
const RESULTATS = {
  monte: [D, D, V, D, D, V, V, V, D, V],
  stagne: [V, D, V, D, V, V, D, D, V, V],
  baisse: [V, V, D, V, V, D, D, V, D, D],
};
const HISTOIRES = {
  monte: (c) => (c.resultats ? RESULTATS.monte : serie(c.bas, c.haut, c.bruit)),
  stagne: (c) => (c.resultats ? RESULTATS.stagne : serie(c.bas, c.bas, c.bruit)),
  baisse: (c) => (c.resultats ? RESULTATS.baisse : serie(c.haut, c.bas, c.bruit)),
};
const pour = (sport, logs) => R.pour(sport, logs, { now: NOW });

test("au moins trente sports, dans au moins quinze familles", () => {
  assert.ok(new Set(CAS.map((c) => c.sport)).size >= 30);
  assert.ok(new Set(CAS.map((c) => c.famille)).size >= 15);
});
for (const c of CAS) test(`${c.famille}, ${c.sport} : progresse, stagne, baisse`, () => {
  for (const [histoire, attendu] of [["monte", "progresse"], ["stagne", "stable"], ["baisse", "baisse"]]) {
    const logs = carnet(c, HISTOIRES[histoire](c)), r = pour(c.sport, logs);
    assert.equal(r.etat, attendu, `${c.sport} ${histoire} : ${JSON.stringify({ etat: r.etat, recent: r.recent, avant: r.avant, manque: r.manque })}`);
    assert.equal(r.mesure, c.mesure);
    // L'ordre du carnet ne change rien.
    assert.deepEqual(pour(c.sport, logs.slice().reverse()), r);
  }
});

/* ---------- Des séances différentes ne se comparent jamais ---------- */
const AUTRES = {
  golf: { holes: 9 }, disc_golf: { holes: 9 }, archery: { distance_m: 70 }, shooting: { distance_m: 50 }, bowling: { games: 1 }, snooker: { frames: 12 }, athletics: { jump_type: "Triple saut" }, sprint: { rep_distance_m: 60 },
  speed_skating: { venue: "Patinoire de Grenoble" }, karting: { venue: "Circuit des Dunes" }, dressage: { focus: "Transitions" }, springboard_diving: { height: "10 m" }, strongman: { event: "Porté" }, biathlon: { shots: 10 }, rowing_machine: { distance_m: 5000 }, swimming: { stroke: "Brasse" },
};
test("aucune comparaison entre séances différentes : cinq d’une sorte puis cinq d’une autre ne donnent aucun verdict", () => {
  for (const c of CAS.filter((x) => !x.resultats && AUTRES[x.sport])) {
    const [a, b] = [serie(c.bas, c.bas, c.bruit).slice(0, 5), serie(c.haut, c.haut, c.bruit).slice(0, 5)];
    const logs = [...a, ...b].map((v, k) => { const o = c.de(v); return seance(c.sport, 7 * (10 - k), k < 5 ? o : { ...o, extras: { ...o.extras, ...AUTRES[c.sport] }, ...(c.sport === "rowing_machine" ? { duree: 21 } : {}) }); });
    const r = pour(c.sport, logs);
    assert.equal(r.etat, "manque", `${c.sport} : ${r.etat}`);
    assert.deepEqual([r.manque.quoi, r.manque.n], ["seances", 3], c.sport);
    assert.equal(r.points.length, 5, c.sport);
  }
});
test("distance, dénivelé, effort, type de séance : un seul qui change suffit à écarter", () => {
  const facile = (k, o = {}) => seance("running", 7 * k, { val: 10, unit: "km", duree: 58, rpe: 4, montee: 50, extras: { session_type: "Endurance" }, ...o });
  const vite = { val: 10, unit: "km", duree: 45, rpe: 4, montee: 50, extras: { session_type: "Endurance" } };
  const base = [10, 9, 8, 7, 6].map((k) => facile(k));
  assert.equal(pour("running", [...base, ...[5, 4, 3, 2, 1].map((k) => facile(k, vite))]).etat, "progresse");
  for (const autre of [{ val: 5, duree: 22 }, { montee: 600 }, { montee: undefined }, { rpe: 8 }, { rpe: undefined }, { extras: { session_type: "Fractionne" } }, { extras: {} }])
    assert.equal(pour("running", [...base, ...[5, 4, 3, 2, 1].map((k) => facile(k, { ...vite, ...autre }))]).etat, "manque", JSON.stringify(autre));
});
test("rameur : même distance, ou même durée, jamais un mélange des deux", () => {
  const rame = (k, duree, distance_m) => seance("rowing_machine", 6 * k, { duree, extras: { distance_m } });
  const demi = pour("rowing_machine", [6800, 6850, 6900, 6880, 6950, 7100, 7150, 7200, 7180, 7250].map((m, k) => rame(10 - k, 30, m)));
  assert.deepEqual([demi.etat, demi.mesure, demi.conditions], ["progresse", "rame", [{ champ: "minutes", de: 30, a: 30 }]], "trente minutes : la durée est la condition, pas la distance du jour");
  const deux = pour("rowing_machine", [8.05, 7.9, 8.1, 8.05, 7.9, 7.5, 7.6, 7.5, 7.4, 7.5].map((t, k) => rame(10 - k, t, k % 2 ? 2000 : 2003)));
  assert.deepEqual([deux.etat, deux.conditions], ["progresse", [{ champ: "distance_m", de: 2000, a: 2003 }]]);
  const melange = pour("rowing_machine", [[8.05, 2000], [7.9, 2000], [8.1, 2000], [8.05, 2000], [7.5, 2100], [7.5, 2110], [7.5, 2120], [7.5, 2130], [7.5, 2000]].map(([t, m], k) => rame(9 - k, t, m)));
  assert.deepEqual([melange.etat, melange.n], ["manque", 5], "la dernière ressemble aux deux groupes : ils ne se rejoignent pas");
});
test("une allure sans les secondes ne se juge pas : TITAN les demande ; au-delà de vingt minutes, la minute suffit", () => {
  const rame = (k, duree, distance_m = 2000) => seance("rowing_machine", 6 * k, { duree, extras: { distance_m } }), dix = (f) => Array.from({ length: 10 }, (_, k) => f(10 - k, k));
  const rondes = pour("rowing_machine", dix((k, n) => rame(k, n < 5 ? 8 : 7)));
  assert.deepEqual([rondes.etat, rondes.n, rondes.manque], ["manque", 0, { quoi: "champs", n: 8, champs: ["temps"] }]);
  const derniere = pour("rowing_machine", dix((k, n) => rame(k, n === 9 ? 7 : 7.6 + n / 100)));
  assert.deepEqual([derniere.etat === "progresse", derniere.n], [false, 9], "la séance sans secondes n'entre pas dans le compte");
  assert.equal(pour("rowing_machine", dix((k, n) => rame(k, n < 5 ? 42 : 39, 10000))).etat, "progresse", "10 000 m : une demi-minute ne change pas la réponse");
  assert.equal(pour("swimming", dix((k, n) => seance("swimming", 6 * k, { val: 400, unit: "m", duree: n < 5 ? 8 : 7, extras: { stroke: "Crawl", pool: "25" }, rpe: 6 }))).manque.champs[0], "temps");
  assert.deepEqual(R.marquesDe(rame(1, 8)), [], "ni record sur une minute ronde");
  assert.equal(R.marquesDe(rame(1, 7.6))[0].valeur, 456);
  assert.deepEqual(["rowing_machine", "hyrox", "stair_climbing", "golf", "football", "plank"].map(R.secondes), [true, true, true, false, false, false]);
});
test("deux scores tapés choisissent le résultat ; le choix de la personne passe toujours avant", () => {
  const suit = (avant, apres, sport = "football") => R.suivre(sport, avant, apres);
  assert.equal(suit({ score_for: 2 }, { score_for: 2, score_against: 1 }), "Victoire");
  assert.equal(suit({ score_for: 2, score_against: 1, match_result: "Victoire" }, { score_for: 2, score_against: 12, match_result: "Victoire" }), "Defaite", "le résultat posé par le score le suit");
  assert.equal(suit({ score_for: 1 }, { score_for: 1, score_against: 1 }), "Nul");
  assert.equal(suit({ score_for: 1, match_result: "Victoire" }, { score_for: 1, score_against: 1, match_result: "Victoire" }), "Victoire", "tirs au but : son choix reste");
  assert.equal(suit({ score_for: 1, score_against: 1, match_result: "Victoire" }, { score_for: 0, score_against: 1, match_result: "Victoire" }), "Victoire", "un choix qui contredit le score reste");
  assert.equal(suit({ score_for: 1, score_against: 2, match_result: "Defaite" }, { score_for: 1, score_against: "", match_result: "Defaite" }), "", "un score effacé retire le résultat qu'il avait posé");
  assert.equal(suit({ sets_won: 2 }, { sets_won: 2, sets_lost: 1 }, "tennis"), "Victoire");
  assert.equal(suit({ sets_won: 2 }, { sets_won: 2, sets_lost: 1, match_result: "Entrainement" }, "tennis"), "Entrainement");
  assert.equal(suit({ sets_won: 1 }, { sets_won: 1, sets_lost: 1 }, "tennis"), "", "à égalité de sets, rien n'est deviné");
  assert.equal(suit({}, { score_for: 2, score_against: 1 }, "golf"), "", "un sport sans résultat n'en reçoit pas");
  // Toucher « Victoire » quand 2 à 1 l'a déjà choisie la confirme ; un choix sans score, ou contraire au score, s'enlève toujours.
  assert.equal(R.confirme("tennis", { sets_won: "2", sets_lost: "1", match_result: "Victoire" }, "Victoire"), true);
  assert.equal(R.confirme("tennis", { match_result: "Victoire" }, "Victoire"), false);
  assert.equal(R.confirme("football", { score_for: 1, score_against: 1, match_result: "Victoire" }, "Victoire"), false);
  assert.equal(R.confirme("football", { score_for: 2, score_against: 1, match_result: "Victoire" }, "Nul"), false);
});
test("l’unité d’un score et le nom d’un compte sont ceux du sport", () => {
  const C = globalThis.TitanSportContracts, champs = (id) => Object.fromEntries(C.entryFields(id, globalThis.SPORTS_CONFIG[id].extraFields).map((f) => [f.id, f]));
  for (const id of ["football", "futsal", "handball", "ice_hockey", "field_hockey", "water_polo", "lacrosse", "korfball", "netball", "goalball", "polo", "cycle_ball"]) assert.deepEqual([champs(id).score_for.unit, champs(id).score_against.unit], ["buts", "buts"], id);
  // Un but y vaut plusieurs points, ou n'existe pas : le score se compte en points.
  for (const id of ["rugby", "basketball", "american_football", "australian_rules_football", "gaelic_football", "hurling", "camogie", "beach_handball", "tchoukball", "ultimate", "petanque", "curling", "kabaddi"]) assert.equal(champs(id).score_for.unit, "points", id);
  for (const id of ["tennis", "padel", "badminton", "table_tennis", "squash", "volleyball"]) assert.deepEqual([champs(id).sets_won.unit, champs(id).score_for], ["", undefined], `${id} : des sets, sans unité`);
  assert.deepEqual([champs("golf").strokes.label, champs("disc_golf").strokes.label], ["Coups", "Lancers"]);
  assert.equal(globalThis.SPORTS_CONFIG.football.extraFields.find((f) => f.id === "score_for").unit, "points", "le catalogue reçu n'est pas touché");
});
test("un exercice n’est jamais comparé à un autre, ni une planche lestée à une planche sans lest", () => {
  const p = (k, s, nom = "Planche", poids = 0) => seance("plank", 7 * k, { exercices: [{ name: nom, kind: "hold", setRows: [{ weight: poids, seconds: s }] }] });
  assert.equal(pour("plank", [...[10, 9, 8, 7, 6].map((k) => p(k, 60)), ...[5, 4, 3, 2, 1].map((k) => p(k, 120, "Planche latérale"))]).etat, "manque");
  assert.equal(pour("plank", [...[10, 9, 8, 7, 6].map((k) => p(k, 120)), ...[5, 4, 3, 2, 1].map((k) => p(k, 60, "Planche", 10))]).etat, "manque");
});
test("une partie d’un enchaînement n’est pas une séance seule", () => {
  const c = CAS.find((x) => x.sport === "running"), logs = carnet(c, serie(c.bas, c.haut, c.bruit));
  assert.equal(pour("running", logs.map((l, k) => (k > 6 ? { ...l, partieDe: "x" } : l))).etat, "manque");
});

/* ---------- Ce qui manque est dit ---------- */
test("trop peu de séances : TITAN dit combien, jamais un verdict", () => {
  for (const c of CAS) for (const n of [1, 4, 7]) {
    const r = pour(c.sport, carnet(c, HISTOIRES.monte(c)).slice(-n));
    assert.equal(r.etat, "manque", `${c.sport} ${n}`);
    assert.deepEqual(r.manque, { quoi: "seances", n: (c.resultats ? 10 : 8) - n, champs: [] }, `${c.sport} ${n}`);
  }
});
test("une mesure absente : TITAN nomme le champ", () => {
  const sans = (sport, extras, o = {}) => pour(sport, Array.from({ length: 10 }, (_, k) => seance(sport, 3 * k + 1, { extras, ...o })));
  assert.deepEqual(sans("golf", { holes: 18 }).manque, { quoi: "champs", n: 8, champs: ["strokes"] });
  assert.deepEqual(sans("golf", { strokes: 95 }).manque, { quoi: "champs", n: 8, champs: ["holes"] });
  assert.deepEqual(sans("archery", { avg_score: 8 }).manque.champs, ["distance_m", "bow"]);
  assert.deepEqual(sans("tennis", {}).manque, { quoi: "champs", n: 10, champs: ["match_result"] });
  assert.deepEqual(sans("rowing_machine", {}).manque.champs, ["distance_m"]);
  assert.deepEqual(sans("athletics", { event: "Saut", best_distance_m: 5 }).manque.champs, ["jump_type"]);
  assert.deepEqual(sans("running", {}, { val: 10, unit: "km", duree: 0 }).manque.champs, ["minutes"]);
});
test("un champ que le catalogue en ligne ne connaît pas encore n’est jamais demandé", () => {
  const S = globalThis.SPORTS_CONFIG, garde = S.karting;
  try {
    S.karting = { ...garde, extraFields: garde.extraFields.filter((f) => f.id !== "venue") };
    assert.equal(pour("karting", Array.from({ length: 10 }, (_, k) => seance("karting", 3 * k + 1, { extras: { best_lap_s: 55 } }))).etat, "sans");
  } finally { S.karting = garde; }
});
test("un entraînement n’est pas un match", () => {
  const e = Array.from({ length: 12 }, (_, k) => seance("tennis", k + 1, { extras: { match_result: "Entrainement", sets_won: 2, sets_lost: 0 } }));
  assert.equal(pour("tennis", e).manque.quoi, "champs");
  const f = Array.from({ length: 12 }, (_, k) => seance("football", k + 1, { extras: { session_type: "Entrainement", score_for: 5, score_against: 2 } }));
  assert.equal(pour("football", f).manque.quoi, "champs");
});
test("les séances de plus d’un an, refusées, archivées ou en vérification ne comptent pas", () => {
  const c = CAS[0], logs = carnet(c, serie(c.bas, c.haut, c.bruit));
  assert.equal(pour("golf", logs.map((l) => ({ ...l, date: new Date(new Date(l.date).getTime() - 400 * 86400000).toISOString() }))).etat, "manque");
  for (const o of [{ status: "rejected" }, { status: "flagged" }, { archived_at: "2026-12-01" }, { syncStatus: "error" }]) assert.equal(pour("golf", logs.map((l, k) => (k < 5 ? { ...l, ...o } : l))).etat, "manque", JSON.stringify(o));
});

/* ---------- Les cinq derniers résultats ---------- */
test("matchs : les cinq derniers résultats, du plus ancien au plus récent, et leur compte", () => {
  const r = pour("tennis", carnet({ sport: "tennis", de: match }, [V, V, D, V, N, D, V]));
  assert.deepEqual(r.derniers, ["perdu", "gagne", "nul", "perdu", "gagne"]);
  assert.deepEqual(r.compte, { gagne: 2, nul: 1, perdu: 2 });
  assert.equal(r.etat, "manque");
});
test("matchs : le résultat noté passe avant les scores ; à égalité de sets, rien n’est deviné", () => {
  assert.equal(R.resultat(seance("tennis", 1, { extras: { match_result: D, sets_won: 2, sets_lost: 1 } })), "perdu");
  assert.equal(R.resultat(seance("football", 1, { extras: { score_for: 2, score_against: 2 } })), "nul");
  assert.equal(R.resultat(seance("volleyball", 1, { extras: { sets_won: 1, sets_lost: 1 } })), null);
  assert.equal(R.resultat(seance("football", 1, { extras: { score_for: 2 } })), null);
  assert.equal(R.resultat(seance("football", 1, { extras: { score_for: 0, score_against: 0 } })), "nul", "zéro à zéro est un vrai score");
  assert.equal(R.resultat(seance("judo", 1, { extras: { bouts: 4, wins: 3 } })), null);
});

/* ---------- La table ---------- */
test("chaque sport du catalogue a une réponse décidée, et rien pour le parachutisme, la plongée et l’apnée", () => {
  const oublies = Object.keys(globalThis.SPORTS_CONFIG).filter((id) => !R.decide(id));
  assert.deepEqual(oublies, []);
  for (const id of ["skydiving", "diving", "freediving", "snorkeling", "paragliding"]) {
    assert.deepEqual(pour(id, Array.from({ length: 12 }, (_, k) => seance(id, k + 1))), { etat: "absent" });
    assert.deepEqual(R.marquesDe(seance(id, 1, { extras: { max_depth_m: 30, best_hold_s: 200, max_altitude_m: 4000 } })), []);
  }
});
test("un sport sans mesure comparable le dit, sans verdict ni demande", () => {
  for (const [id, raison] of [["yoga", "douce"], ["surfing", "conditions"], ["skateboarding", "figures"], ["crossfit", "circuit"], ["velotaf", "trajet"]]) assert.deepEqual(pour(id, [seance(id, 1)]), { etat: "sans", raison }, id);
});
test("chaque champ de la table existe dans le catalogue, et chaque condition aussi", () => {
  const faux = [];
  for (const id of Object.keys(globalThis.SPORTS_CONFIG)) for (const regle of R.regles(id)) for (const champ of R.champsDe(regle)) if (!R.CALCULES.includes(champ) && !globalThis.SPORTS_CONFIG[id].extraFields.some((f) => f.id === champ)) faux.push(`${id}.${champ}`);
  assert.deepEqual(faux, []);
});

/* ---------- Le hasard seul ne fait pas progresser ---------- */
test("sans aucun changement, un verdict sort dans moins d’un cas sur dix", () => {
  let graine = 41; const u = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  const normale = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
  let faux = 0;
  for (let t = 0; t < 1000; t++) if (pour("golf", carnet(CAS[0], Array.from({ length: 8 + (t % 3) }, () => Math.round(95 + 4 * normale())))).etat !== "stable") faux++;
  assert.ok(faux < 100, `${faux} sur 1000`);
});
