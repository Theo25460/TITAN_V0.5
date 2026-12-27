// N9 : le rapport au nom du coach, le tableau du mois et la liste à inviter. Personnes et séances inventées.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
process.env.TZ = "Europe/Paris";
const require = createRequire(import.meta.url);
require("../js/core/coach-analysis.js"); require("../js/core/pdf.js");
const R = require("../js/core/coach-rapport.js"), Z = require("../js/core/zip.js"), PDF = globalThis.TitanPdf;
const JEUDI = new Date("2027-01-14T10:00:00Z");
const s = (id, date, minutes, sport = "running", plus = {}) => ({ id, date: `${date}T09:00:00Z`, sport, val: 8, unit: "km", details: { ...(minutes ? { duration: minutes } : {}), ...plus } });
const p = (id, planned_date, status) => ({ id, planned_date, status, sport: "running" });
const texte = (octets) => Buffer.from(octets).toString("latin1");

test("les périodes : le mois en cours, celui d'avant, quatre et douze semaines entières", () => {
  assert.deepEqual(R.PERIODES.map((id) => R.bornes(id, JEUDI)).map(({ du, au }) => [du, au]), [["2027-01-01", "2027-01-14"], ["2026-12-01", "2026-12-31"], ["2026-12-21", "2027-01-14"], ["2026-10-26", "2027-01-14"]]);
  assert.deepEqual([R.premiere(new Date(2027, 0, 5)), R.premiere(JEUDI)], ["passe", "mois"]);
  assert.deepEqual(R.mois(JEUDI).slice(0, 2), [{ id: "2027-01", du: "2027-01-01", au: "2027-01-14" }, { id: "2026-12", du: "2026-12-01", au: "2026-12-31" }]);
});

test("le résumé compte ce qui est partagé, semaine par semaine ; une lecture partielle ne rend rien", () => {
  const rows = [s("a", "2027-01-12", 45), s("b", "2027-01-12", 30, "cycling"), s("c", "2027-01-05", null)], propositions = { rows: [p("x", "2027-01-05", "completed"), p("y", "2027-01-08", "accepted"), p("z", "2027-01-09", "declined"), p("w", "2027-01-20", "accepted")], total: 4 };
  const r = R.resume({ seances: { rows, total: 3 }, propositions, du: "2027-01-01", au: "2027-01-14", now: JEUDI });
  assert.deepEqual({ ...r, sports: r.sports.length }, { du: "2027-01-01", au: "2027-01-14", seances: 3, minutes: 75, sansDuree: 1, jours: 2, sur: 2, faites: 1, sports: 2, semaines: [{ lundi: "2026-12-28", minutes: 0, seances: 0 }, { lundi: "2027-01-04", minutes: 0, seances: 1 }, { lundi: "2027-01-11", minutes: 75, seances: 2 }] });
  assert.equal(R.resume({ seances: { rows, total: 9 }, propositions, du: "2027-01-01", au: "2027-01-14", now: JEUDI }), null);
  assert.equal(R.resume({ seances: { rows, total: 3 }, propositions: { ...propositions, total: 50 }, du: "2027-01-01", au: "2027-01-14", now: JEUDI }), null);
});

test("l'effort et les notes, même partagés avec le coach, n'entrent ni dans le résumé ni dans le PDF", () => {
  const rows = [s("a", "2027-01-12", 45, "running", { bio: { rpe: 9 }, note: "mal au genou" })], r = R.resume({ seances: { rows, total: 1 }, propositions: { rows: [], total: 0 }, du: "2027-01-01", au: "2027-01-14", now: JEUDI });
  assert.doesNotMatch(JSON.stringify(r), /rpe|genou|note|effort|9/);
});

const mots = { titre: "Aya, janvier 2027", periode: "Du 1er au 14 janvier 2027", bref: "En bref", semaines: "Temps par semaine", sports: "Par sport", source: "Séances partagées dans TITAN." };
test("le PDF porte le nom et le logo du coach ; le JPEG entre tel quel, et la table des objets tombe juste", () => {
  const octets = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]), o = R.pdf({ coach: "Camille Roy", logo: { octets, l: 400, h: 100 }, mots, bref: [["Séances", "3"]], texte: "Bonjour Aya (bravo)", semaines: [{ nom: "4 janv.", minutes: 60 }, { nom: "11 janv.", minutes: 75 }], duree: (m) => `${m} min`, sports: [["Course à pied", "3 séances"]] }), t = texte(o);
  assert.match(t, /^%PDF-1\.4/);
  for (const dit of ["(Camille Roy)", "(Bonjour Aya \\(bravo\\))", "/Subtype /Image /Width 400 /Height 100", "/I1 8 0 R", "/I1 Do", "/Filter /DCTDecode /Length 9"]) assert.ok(t.includes(dit), dit);
  assert.ok(t.includes(texte(octets)));
  const ou = Number(/startxref\n(\d+)/.exec(t)[1]), n = Number(/xref\n0 (\d+)/.exec(t.slice(ou))[1]);
  [...t.slice(ou).matchAll(/^(\d{10}) 00000 n /gm)].forEach((m, i) => assert.ok(t.startsWith(`${i + 1} 0 obj`, Number(m[1])), `objet ${i + 1}`));
  assert.equal(n, 9);
  assert.doesNotMatch(texte(R.pdf({ coach: "Camille Roy", mots, bref: [], texte: "", duree: String })), /XObject/);
  assert.doesNotMatch(texte(PDF.creer({ titre: "x" }).titre("x").octets()), /XObject/, "un bilan sans image garde la forme d'avant");
});

test("le tableau du mois : une ligne par sportif, et une cellule ne devient jamais une formule", () => {
  const t = R.tableau([{ nom: "Aya", lu: { days: [[1, "running", 2, 90.4, 0], [1, "cycling", 1, 0, 1], [3, "running", 1, 30, 0]], planned: [{ planned_date: "2026-12-03", status: "completed" }, { planned_date: "2026-12-05", status: "accepted" }, { planned_date: "2026-12-06", status: "declined" }, { planned_date: "2027-01-05", status: "accepted" }] } }, { nom: "=HYPERLINK(\"x\")", lu: null }], { du: "2026-12-01", au: "2026-12-31" }, ["Sportif", "Séances", "Minutes", "Sans durée", "Jours", "Prévues", "Faites", "Refusées"]);
  assert.deepEqual(t.replace("\uFEFF", "").trim().split("\r\n").slice(1), ['"Aya";"4";"120";"1";"2";"2";"1";"1"', '"\'=HYPERLINK(""x"")";"0";"0";"0";"0";"0";"0";"0"']);
});

test("la liste à inviter se lit dans un tableur, un texte collé, avec ou sans titres", () => {
  assert.deepEqual(R.personnes("\uFEFFPrénom;Nom;E-mail;Téléphone\r\nAya;Morel;aya@exemple.fr;06 00 00 00 00\r\nBasile;Roy;;\r\nAya;Morel;aya@exemple.fr;\r\n"), [{ nom: "Aya Morel", email: "aya@exemple.fr" }, { nom: "Basile Roy", email: "" }]);
  assert.deepEqual(R.personnes("Aya\n\n  Basile  \nchloe@exemple.fr"), [{ nom: "Aya", email: "" }, { nom: "Basile", email: "" }, { nom: "chloe@exemple.fr", email: "chloe@exemple.fr" }]);
  assert.deepEqual(R.personnes('"Morel, Aya",aya@exemple.fr'), [{ nom: "Morel, Aya", email: "aya@exemple.fr" }]);
  assert.deepEqual(R.personnes("Aya Morel; aya@exemple.fr\nIna Roy, ina@exemple.fr\nLéo Petit <leo@exemple.fr>\nTom"), [{ nom: "Aya Morel", email: "aya@exemple.fr" }, { nom: "Ina Roy", email: "ina@exemple.fr" }, { nom: "Léo Petit", email: "leo@exemple.fr" }, { nom: "Tom", email: "" }]);
  assert.deepEqual(R.personnes(""), []);
});

test("plusieurs PDF en un seul ZIP : chaque fichier se retrouve entier, deux noms pareils se distinguent", () => {
  assert.equal(Z.controle(new TextEncoder().encode("123456789")), 0xcbf43926);
  const octets = Z.creer([{ nom: "Rapport Zoé.pdf", octets: Uint8Array.from([1, 2, 3]) }, { nom: "Rapport Zoé.pdf", octets: Uint8Array.from([4]) }, { nom: "../a:b.pdf", octets: Uint8Array.from([]) }], new Date(2027, 0, 14, 10, 30)), v = new DataView(octets.buffer), lus = [];
  for (let i = 0; v.getUint32(i, true) === 0x04034b50;) { const n = v.getUint16(i + 26, true), t = v.getUint32(i + 18, true); lus.push([new TextDecoder().decode(octets.slice(i + 30, i + 30 + n)), [...octets.slice(i + 30 + n, i + 30 + n + t)]]); i += 30 + n + t; }
  assert.deepEqual(lus, [["Rapport Zoé.pdf", [1, 2, 3]], ["Rapport Zoé (2).pdf", [4]], [" a b.pdf".trim(), []]]);
  const fin = octets.length - 22;
  assert.deepEqual([v.getUint32(fin, true), v.getUint16(fin + 10, true), v.getUint32(v.getUint32(fin + 16, true), true)], [0x06054b50, 3, 0x02014b50]);
});
