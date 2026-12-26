// N3 : la trace en version 2 (js/core/trace.js). Le format d'avant est gardé et reçoit des colonnes facultatives (cardio, puissance, cadence),
// les tours et les pauses. Une ancienne trace se lit sans conversion, et rien ne se décale quand une longue trace est allégée.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const T = require("../js/core/trace.js"), N = require("../js/core/gps-nav.js"), R = require("../js/app/parcours.js");
const cas = JSON.parse(readFileSync(new URL("./fixtures/trace-v2.json", import.meta.url), "utf8"));
const DEBUT = 1790000000000;
/** Une boucle inventée, un point par seconde : le cardio dit le numéro du point, pour voir tout décalage. */
const boucle = (n, plus = (i) => ({})) => Array.from({ length: n }, (_, i) => ({ lat: 45 + Math.sin(i / 180) / 100 + i / 4e5, lon: 6 + Math.cos(i / 140) / 100, ele: 500 + (i % 50), t: DEBUT + i * 1000, hr: 100 + (i % 80), cad: i % 90, power: i % 400, ...plus(i) }));

test("les cas communs : ce que le serveur accepte, le module l'accepte aussi, et rien d'autre", () => {
  for (const { nom, t } of cas.valides) assert.equal(T.defaut(t), "", nom);
  for (const { nom, t } of cas.refuses) assert.equal(T.defaut(t), "BAD_TRACK", nom);
  // Le serveur laisse passer une clé de plus dans une version 1, comme avant ; ici, une colonne n'a de sens que dans une version 2.
  assert.equal(T.defaut({ ...cas.valides[0].t, hr: [120, 121, 122] }), "BAD_TRACK");
  for (const rien of [null, undefined, "x", [], {}, { v: 2 }, { v: 2, segs: [] }]) assert.equal(T.defaut(rien), "BAD_TRACK");
});

test("trop de points ou trop lourd : le mot est celui du serveur", () => {
  const segs = [Array.from({ length: 3001 }, (_, i) => [4500000 + i, 600000, i, null])];
  assert.equal(T.defaut({ v: 2, t0: 0, segs }), "TRACK_TOO_LARGE");
  assert.equal(T.defaut({ v: 2, t0: 0, segs: [segs[0].slice(0, 3000)] }), "");
});

test("un aller-retour garde chaque point, chaque mesure, les tours et les pauses", () => {
  const a = boucle(400), b = boucle(300, (i) => ({ t: DEBUT + (460 + i) * 1000, hr: i === 7 ? null : 90 }));
  const doc = T.encoder({ segs: [a, b], laps: [{ start: DEBUT, end: DEBUT + 200000, src: "manuel" }, { start: DEBUT + 200000, end: DEBUT + 759000, src: "auto" }], pauses: [[DEBUT + 399000, DEBUT + 460000]] });
  assert.equal(doc.v, 2);
  assert.equal(doc.t0, DEBUT);
  assert.equal(T.defaut(doc), "");
  assert.deepEqual(doc.laps, [{ i: 0, j: 200, src: "manuel" }, { i: 200, j: 699, src: "auto" }]);
  assert.deepEqual(doc.pauses, [[399, 460]]);
  const lue = T.lire(doc);
  assert.equal(lue.segs.length, 2);
  lue.segs.flat().forEach((p, i) => {
    const q = [...a, ...b][i];
    assert.ok(Math.abs(p.lat - q.lat) <= 5.1e-6 && Math.abs(p.lon - q.lon) <= 5.1e-6);
    assert.deepEqual([p.t, p.ele, p.hr, p.cad, p.power], [q.t, q.ele, q.hr, q.cad, q.power]);
  });
});

test("une trace sans rien de plus reste en version 1, celle que tous les serveurs connaissent", () => {
  const nue = boucle(50).map(({ lat, lon, ele, t }) => ({ lat, lon, ele, t }));
  const doc = T.encoder({ segs: [nue] });
  assert.equal(doc.v, 1);
  assert.deepEqual(doc, N.encode(N.makeRoute([nue]), DEBUT), "le même document qu'aujourd'hui");
  assert.deepEqual(Object.keys(T.encoder({ segs: [boucle(50, () => ({ hr: null, cad: null, power: null }))], laps: [], pauses: [] })), ["v", "t0", "segs"]);
});

test("les anciennes traces se lisent sans conversion, et les lecteurs d'avant lisent la version 2", () => {
  const v1 = N.encode(N.makeRoute([boucle(30)]), DEBUT), lue = T.lire(v1);
  assert.equal(lue.v, 1);
  assert.deepEqual([lue.laps, lue.pauses, lue.segs[0][3].hr], [[], [], null]);
  const v2 = T.encoder({ segs: [boucle(30)] });
  // La carte du site, le suivi d'un parcours et la bibliothèque ne lisent que les positions : elles sont au même endroit.
  assert.equal(R.decode(v2).flat().length, 30);
  assert.deepEqual(R.decode(v2).flat().map((p) => [p.lat, p.lon, p.t, p.alt]), T.lire(v2).segs.flat().map((p) => [p.lat, p.lon, p.t, p.ele]));
  assert.equal(N.decode(v2).points, 30);
  assert.equal(T.lire({ v: 3, t0: 0, segs: v2.segs }), null, "une version à venir n'est pas devinée");
  // Une trace déjà rangée dont une colonne serait abîmée garde son tracé.
  assert.equal(T.lire({ ...v2, hr: [1] }).segs.flat().length, 30);
  assert.equal(T.lire({ ...v2, hr: [1] }).segs[0][0].hr, null);
});

test("un parcours sans heure se lit sans heure inventée", () => {
  const lue = T.lire(N.encode(N.makeRoute([[{ lat: 45, lon: 6, ele: null }, { lat: 45.01, lon: 6, ele: null }]])));
  assert.equal(lue.timed, false);
  assert.deepEqual(lue.segs[0].map((p) => p.t), [null, null]);
});

test("une trace de six heures est allégée : 3 000 points, les bouts, les tours, et chaque mesure sur son point", () => {
  const n = 21600, points = boucle(n), tours = Array.from({ length: 40 }, (_, k) => ({ start: DEBUT + k * 540000, end: DEBUT + (k + 1) * 540000, src: "auto" }));
  const doc = T.encoder({ segs: [points.slice(0, 9000), points.slice(9000)], laps: tours, pauses: [] });
  assert.equal(T.defaut(doc), "");
  const plats = doc.segs.flat();
  assert.ok(plats.length <= 3000 && plats.length > 2900, String(plats.length));
  plats.forEach((p, i) => { const q = points[p[2]]; assert.equal(p[0], Math.round(q.lat * 1e5)); assert.equal(doc.hr[i], q.hr); assert.equal(doc.pw[i], q.power); assert.equal(doc.cad[i], q.cad); });
  assert.deepEqual([doc.segs[0][0][2], doc.segs[0].at(-1)[2], doc.segs[1][0][2], doc.segs[1].at(-1)[2]], [0, 8999, 9000, n - 1]);
  doc.laps.forEach((l, k) => { assert.equal(plats[l.i][2], k * 540); assert.equal(plats[l.j][2], Math.min(n - 1, (k + 1) * 540)); });
  // Les mesures restent réparties : jamais plus d'une minute sans point.
  assert.ok(Math.max(...plats.slice(1).map((p, i) => p[2] - plats[i][2])) <= 60);
  // La forme aussi : la longueur du tracé ne perd pas un centième.
  const longueur = (segs) => segs.reduce((d, s) => d + N.lengthOf(s), 0);
  const avant = longueur([points.slice(0, 9000), points.slice(9000)]), apres = longueur(T.lire(doc).segs);
  assert.ok(Math.abs(apres - avant) / avant < 0.01, `${avant} ${apres}`);
});

test("les plus grandes traces tiennent sous 256 Ko et se préparent vite", () => {
  const debut = performance.now(), doc = T.encoder({ segs: [boucle(100000)], laps: Array.from({ length: 1000 }, (_, k) => ({ start: DEBUT + k * 100000, end: DEBUT + (k + 1) * 100000, src: "manuel" })) });
  assert.ok(performance.now() - debut < 4000);
  assert.equal(T.defaut(doc), "");
  assert.ok(JSON.stringify(doc).length < 200000);
  assert.equal(doc.laps.length, 1000);
});

test("ce qui n'est pas une mesure n'est pas écrit", () => {
  const p = [{ lat: 45, lon: 6, t: DEBUT, hr: 300, cad: -1, power: 99999 }, { lat: 45.001, lon: 6, t: DEBUT + 1000, hr: 120.4, cad: NaN, power: undefined }, { lat: 95, lon: 6, t: DEBUT + 2000, hr: 120 }, { lat: null, lon: 6, t: DEBUT + 3000, hr: 121 }];
  const doc = T.encoder({ segs: [p] });
  assert.equal(doc.segs[0].length, 2, "un point sans position juste n'entre pas dans la trace");
  assert.deepEqual(doc.hr, [null, 120]);
  assert.equal(doc.cad, undefined);
  assert.equal(doc.pw, undefined);
  assert.equal(T.encoder({ segs: [] }), null);
  assert.equal(T.encoder({ segs: [[p[0]]] }), null);
});

test("les tours et les pauses hors de la trace sont coupés ou laissés", () => {
  const segs = [boucle(100)], doc = T.encoder({ segs, laps: [{ start: DEBUT - 60000, end: DEBUT + 20000, src: "auto" }, { start: DEBUT + 20000, end: DEBUT + 500000, src: "manuel" }, { start: DEBUT + 600000, end: DEBUT + 700000, src: "auto" }],
    pauses: [[DEBUT - 50000, DEBUT - 10000], [DEBUT - 5000, DEBUT + 5000], [DEBUT + 30000, DEBUT + 30200], [DEBUT + 60000, DEBUT + 70000]] });
  assert.deepEqual(doc.laps, [{ i: 0, j: 20, src: "auto" }, { i: 20, j: 99, src: "manuel" }]);
  assert.deepEqual(doc.pauses, [[0, 5], [60, 70]]);
  // Un seul tour qui couvre tout n'apprend rien.
  assert.equal(T.encoder({ segs, laps: [{ start: DEBUT, end: DEBUT + 99000, src: "auto" }] }).laps, undefined);
});

test("le serveur sans la migration reçoit la version 1 ; sans accord santé, le cardio part seul", () => {
  const doc = T.encoder({ segs: [boucle(20)], pauses: [[DEBUT + 3000, DEBUT + 9000]] });
  assert.deepEqual(T.enV1(doc), { v: 1, t0: doc.t0, segs: doc.segs });
  assert.equal(T.defaut(T.enV1(doc)), "");
  assert.equal(T.porteSante(doc), true);
  const sans = T.sansSante(doc);
  assert.equal(T.porteSante(sans), false);
  assert.deepEqual(Object.keys(sans), ["v", "t0", "segs", "pw", "cad", "pauses"]);
  assert.equal(doc.hr.length, 20, "l'original n'est pas changé");
  assert.equal(T.porteSante({ v: 2, t0: 0, segs: doc.segs, hr: [null, null] }), false);
  assert.equal(T.porteSante(null), false);
});

test("la bibliothèque du site envoie la trace préparée telle quelle, sous un nom qui vient de la séance", () => {
  const doc = T.encoder({ segs: [boucle(120)], pauses: [[DEBUT + 10000, DEBUT + 40000]] }), evenement = "7d444840-9dc0-41d1-b245-5ffdce74fad2";
  globalThis.TitanGpsNav = N;
  const o = { origin: "recorded", sport: "running", startedAt: DEBUT, distanceM: 400, durationS: 90, ascentM: 3, eventId: evenement, now: DEBUT + 86400000, track: doc };
  const s = R.saveArgs(R.routeOfTrace(doc), { ...o, clientRouteId: R.traceId(evenement) });
  assert.equal(s.ok, true, s.error);
  assert.equal(s.v2.p_track, doc);
  assert.deepEqual([s.v2.p_client_route_id, s.v2.p_origin, s.v2.p_started_at, s.meta.points, s.eventId], [`fic-${evenement}`, "recorded", new Date(DEBUT).toISOString(), 120, evenement]);
  assert.match(R.traceId("x".repeat(80)), /^fic-[A-Za-z0-9_.:-]{4,60}$/);
  assert.equal(R.saveArgs(R.routeOfTrace(doc), { ...o, track: { ...doc, hr: [1] } }).ok, false, "une trace que le serveur refuserait ne part pas");
  delete globalThis.TitanGpsNav;
});

test("une sortie GPS : ses pauses et ses interruptions sont celles de l'enregistrement", () => {
  const s = (n) => DEBUT + n * 1000;
  assert.deepEqual(T.pausesDe([{ s: s(0), e: s(60), why: "pause" }, { s: s(90), e: s(200), why: "interrupted" }, { s: s(260), e: s(300), why: "finish" }]), [[s(60), s(90)], [s(200), s(260)]]);
  assert.deepEqual(T.pausesDe([{ s: s(0), e: null, why: null }]), []);
  assert.deepEqual(T.pausesDe(undefined), []);
});
