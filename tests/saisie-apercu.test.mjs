// F39 : l'aperçu de la saisie écrit la séance comme le journal, et n'invente rien.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
const require = createRequire(import.meta.url);
const lues = [];
globalThis.TitanUI = { ecrire: String, texte: (cle) => cle };
globalThis.TitanPublication = { html: (log) => { lues.push(log); return `<b>${log.val}</b>`; }, departHtml: () => "<svg></svg>" };
const A = require("../js/app/saisie-apercu.js");
const at = new Date("2026-12-23T10:00:00Z");

test("rien de mesuré : pas de séance ; une distance ou une durée suffit", () => {
  assert.equal(A.enSeance(null), null);
  assert.equal(A.enSeance({ sport: "running", unit: "km", val: 0, data: {}, at }), null);
  assert.equal(A.enSeance({ sport: "running", unit: "km", val: 8, data: {}, at }).details.duration, null, "la durée absente reste absente");
  assert.equal(A.enSeance({ sport: "yoga", unit: "min", val: 0, data: { duration: 40 }, at }).details.duration, 40);
});

test("la mienne passe avant la dernière ; sans l'une ni l'autre, un départ ; un tracé ne se dessine jamais ici", () => {
  const avant = { sport: "running", unit: "km", val: 9, details: { duration: 50, gpxStats: { km: 9 }, gps: { a: 1 } } };
  assert.match(A.corps({ brouillon: null, avant, qui: null }), /saisie\.apercu\.avant.*<b>9<\/b>/);
  assert.match(A.corps({ brouillon: { sport: "running", unit: "km", val: 12, data: {}, at }, avant, qui: null }), /saisie\.apercu\.maintenant.*<b>12<\/b>/);
  assert.match(A.corps({ brouillon: null, avant: null, qui: null }), /saisie\.apercu\.vide/);
  assert.ok(lues.every((l) => l.details.gpxStats === undefined && l.details.gps === undefined));
  assert.ok(avant.details.gpxStats, "la séance du journal n'est pas touchée");
});
