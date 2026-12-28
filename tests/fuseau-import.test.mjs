/* Mission F27 : le bon jour pour une séance importée. Une course du dimanche 18 octobre 2026 à 20 h 30 en Martinique comptait pour le lundi
   19, donc pour la semaine d'après. Le fuseau s'écrit maintenant à l'import : lu dans le fichier, sinon tiré du lieu du tracé, sinon celui de
   l'appareil, et l'origine est gardée. La table de cas est celle de sql/tests/300_import_zone.sql, que le serveur rejoue en SQL.
   Tous les fichiers sont fabriqués (tests/fixtures/fichiers-montre.cjs) : aucune trace de personne. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.window = globalThis;
for (const f of ["js/core/format.js", "js/training-store.js", "js/core/effort.js", "js/core/sports-catalog.js", "js/core/sports.js", "js/core/sport-contracts.js"]) vm.runInThisContext(lire(f));
const Z = require("../js/core/fuseau.js"), A = require("../js/core/activity-file.js"), M = require("./fixtures/fichiers-montre.cjs");
const chercher = require("../js/vendor/tz-lookup-11.8.0.js");
const T = globalThis.TitanTraining;

const table = JSON.parse(lire("sql/tests/300_import_zone.sql").split("$cases$")[1]);
const LIEUX = { "Europe/Paris": [48.85, 2.35], "America/Martinique": [14.6, -61.0], "Indian/Reunion": [-21.1, 55.5], "Pacific/Tahiti": [-17.6, -149.5] };
const une = (contenu) => { const r = A.lire(contenu); assert.equal(r.ok, true, r.error); assert.equal(r.parties.length, 1); return r.parties[0]; };
/** Ce que l'écran fait d'un fichier : le fuseau choisi, puis le jour où la séance compte. */
const ranger = (partie, appareil) => {
  const choix = Z.choisir({ ms: Date.parse(partie.start), decalage: partie.decalage, depart: Z.depart(partie), chercher, appareil });
  return { ...choix, jour: T.dayOf({ date: partie.start, details: { timezone: choix.zone } }) };
};

test("un fichier sans fuseau se range au lieu de son tracé, dans les trois formats et quel que soit l'appareil", () => {
  assert.ok(table.sessions.length >= 20);
  for (const c of table.sessions.filter((x) => LIEUX[x.zone])) for (const format of ["gpx", "tcx", "fit"]) for (const appareil of ["Europe/Paris", "America/Martinique"]) {
    const r = ranger(une(M.ailleurs[format]({ debut: Date.parse(c.at), ici: LIEUX[c.zone] })), appareil);
    assert.equal(r.jour, c.day, `${c.name}, ${format}, appareil à ${appareil}`);
    assert.equal(r.source, "track");
  }
});

test("le décalage écrit par le fichier passe avant le lieu et avant l'appareil, dans les trois formats", () => {
  for (const c of table.sessions.filter((x) => LIEUX[x.zone] && Z.decalage(x.zone, Date.parse(x.at)))) for (const format of ["gpx", "tcx", "fit"]) {
    const decalage = Z.decalage(c.zone, Date.parse(c.at)), partie = une(M.ailleurs[format]({ debut: Date.parse(c.at), ici: LIEUX["Europe/Paris"], decalage }));
    assert.equal(partie.decalage, decalage, `${c.name}, ${format} : décalage lu`);
    assert.equal(partie.start, new Date(c.at).toISOString(), "l'instant ne change pas");
    const r = ranger(partie, "Pacific/Tahiti");
    assert.equal(r.jour, c.day, `${c.name}, ${format}`);
    assert.equal(r.source, "file");
  }
});

test("sans fuseau ni tracé, celui de l'appareil est supposé, et c'est dit", () => {
  for (const format of ["tcx", "fit"]) {
    const partie = une(M.ailleurs[format]({ debut: Date.parse("2026-10-19T00:30:00Z") }));
    assert.equal(partie.decalage, null);
    assert.deepEqual(ranger(partie, "America/Martinique"), { zone: "America/Martinique", source: "device", jour: "2026-10-18" });
    assert.deepEqual(ranger(partie, "Europe/Paris"), { zone: "Europe/Paris", source: "device", jour: "2026-10-19" });
  }
});

test("une heure UTC, ou un décalage de zéro, ne dit rien du fuseau : le tracé parle", () => {
  for (const format of ["gpx", "tcx", "fit"]) {
    const r = ranger(une(M.ailleurs[format]({ debut: Date.parse("2026-10-19T00:30:00Z"), ici: LIEUX["America/Martinique"], decalage: 0 })), "Europe/Paris");
    assert.deepEqual(r, { zone: "America/Martinique", source: "track", jour: "2026-10-18" }, format);
  }
  // À Londres en hiver, l'appareil dit la même chose que le fichier : c'est su.
  assert.deepEqual(Z.choisir({ ms: Date.parse("2026-12-15T18:00:00Z"), decalage: 0, appareil: "Europe/London" }), { zone: "Europe/London", source: "file" });
});

test("le nom du fuseau : celui de l'appareil s'il donne la même heure, sinon celui du lieu, sinon le décalage seul", () => {
  const ms = Date.parse("2026-10-19T00:30:00Z"), nom = (o) => Z.choisir({ ms, chercher, appareil: "Europe/Paris", ...o });
  assert.deepEqual(nom({ decalage: 120 }), { zone: "Europe/Paris", source: "file" });
  assert.deepEqual(nom({ decalage: 120, depart: [52.5, 13.4] }), { zone: "Europe/Paris", source: "file" }, "Berlin vit à l'heure de Paris");
  assert.deepEqual(nom({ decalage: -240, depart: LIEUX["America/Martinique"] }), { zone: "America/Martinique", source: "file" });
  assert.deepEqual(nom({ decalage: -240 }), { zone: "Etc/GMT+4", source: "file" });
  assert.deepEqual(nom({ decalage: 840 }), { zone: "Etc/GMT-14", source: "file" });
  for (const [decalage, zone] of [[330, "Asia/Kolkata"], [345, "Asia/Kathmandu"], [-150, "America/St_Johns"], [-570, "Pacific/Marquesas"], [570, "Australia/Darwin"], [630, "Australia/Adelaide"]]) assert.deepEqual(nom({ decalage }), { zone, source: "file" });
  for (const decalage of [17, 900, -780, NaN, "60", undefined, null]) assert.deepEqual(nom({ decalage }), { zone: "Europe/Paris", source: "device" }, `un décalage impossible est ignoré : ${decalage}`);
  for (const zone of ["Etc/GMT+4", "Etc/GMT-14", "Asia/Kolkata", "America/St_Johns", "Pacific/Marquesas"]) assert.equal(Z.valide(zone), true, zone);
});

test("près d'une frontière, le lieu ne contredit pas l'appareil ; loin de tout, il parle", () => {
  const ms = Date.parse("2026-10-18T21:30:00Z");
  // Tui, en Espagne, à un kilomètre du Portugal : la table des lieux peut dire Lisbonne, l'appareil espagnol garde son heure.
  assert.equal(Z.choisir({ ms, depart: [42.04, -8.65], chercher, appareil: "Europe/Madrid" }).zone, "Europe/Madrid");
  assert.equal(Z.choisir({ ms, depart: [42.03, -8.64], chercher: () => "Europe/Lisbon", appareil: "Europe/Madrid" }).zone, "Europe/Lisbon", "la table ne connaît que Lisbonne autour : elle parle");
  assert.deepEqual(Z.choisir({ ms, depart: [38.72, -9.14], chercher, appareil: "Europe/Paris" }), { zone: "Europe/Lisbon", source: "track" });
  assert.deepEqual(Z.choisir({ ms, depart: [45.92, 6.87], chercher, appareil: "Europe/Paris" }), { zone: "Europe/Paris", source: "track" });
  for (const depart of [null, [], [NaN, 2], [91, 0], [0, 0]]) assert.equal(Z.choisir({ ms, depart, chercher, appareil: "Europe/Paris" }).source, "device", `un départ inutilisable : ${depart}`);
  assert.equal(Z.choisir({ ms, depart: [38.72, -9.14], chercher: () => { throw new Error("x"); }, appareil: "Europe/Paris" }).source, "device");
  assert.equal(Z.choisir({ ms, depart: [38.72, -9.14], appareil: "Europe/Paris" }).source, "device", "la table n'a pas pu se charger");
});

test("un appareil au fuseau illisible ne donne pas un nom que le serveur refuserait", () => {
  for (const appareil of ["UTC+5", "", undefined, "Mars/Phobos"]) assert.deepEqual(Z.choisir({ ms: 0, appareil }), { zone: "Europe/Paris", source: "device" });
});

test("l'heure d'une horloge et son instant se retrouvent, changements d'heure et minuit compris", () => {
  for (const c of table.sessions) {
    const h = Z.horloge(Date.parse(c.at), c.zone);
    assert.equal(h.date, c.day, c.name);
    if (!c.repeated) assert.equal(new Date(Z.instant(h.date, h.heure, c.zone)).toISOString(), new Date(c.at).toISOString(), c.name);
  }
  assert.deepEqual(Z.horloge(Date.parse("2026-10-19T00:30:00Z"), "America/Martinique"), { date: "2026-10-18", heure: "20:30" });
  assert.equal(Z.instant("2026-13-40", "20:30", "Europe/Paris"), null);
  assert.equal(Z.instant("2026-10-18", "", "Europe/Paris"), Date.parse("2026-10-18T10:00:00Z"), "sans heure : midi, comme le formulaire");
});

test("un fuseau se nomme par son lieu et son décalage du jour", () => {
  assert.equal(Z.libelle("America/Martinique", Date.parse("2026-10-19T00:30:00Z")), "Martinique (UTC−4)");
  assert.equal(Z.libelle("Europe/Paris", Date.parse("2026-07-01T10:00:00Z")), "Paris (UTC+2)");
  assert.equal(Z.libelle("Europe/Paris", Date.parse("2026-12-01T10:00:00Z")), "Paris (UTC+1)");
  assert.equal(Z.libelle("Asia/Kolkata", 0), "Inde (UTC+5:30)");
  assert.equal(Z.libelle("Indian/Reunion", 0), "La Réunion (UTC+4)");
  assert.equal(Z.libelle("Etc/GMT+4", 0), "UTC−4");
  assert.equal(Z.libelle("UTC", 0), "UTC");
  assert.equal(Z.libelle("America/New_York", Date.parse("2026-12-01T10:00:00Z")), "New York (UTC−5)");
  for (const [zone] of Z.LIEUX) assert.equal(Z.valide(zone), true, zone);
});
