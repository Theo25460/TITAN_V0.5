// F3, puis N10 : l'offre TITAN+ compare deux périodes que l'historique remplit. Avec six mois, le dessin était à moitié vide. Depuis N10, une
// semaine en cours n'est plus comptée (la règle de « Comparer ») : « n semaines » veut dire n semaines finies. Trop peu : rien, pas d'exemple.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/progress"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const { exemple } = require("../js/core/offres.js");
const NOW = new Date("2026-12-24T12:00:00Z"), SEMAINES = 52, LUNDI = Date.parse("2026-12-21T12:00:00Z");
/** Un journal, à partir d'une somme par semaine finie, la plus récente en dernier. */
const journal = (minutes) => minutes.flatMap((m, k) => (m ? [{ id: `s${k}`, client_event_id: `s${k}`, sport: "running", unit: "km", val: 8, status: "valid", date: new Date(LUNDI - (minutes.length - k) * 7 * 86400000 + 86400000).toISOString(), details: { duration: m, timezone: "UTC" } }] : []));
const periodes = (minutes) => exemple(journal(minutes), NOW)?.semaines || 0;
/** n semaines d'historique, une séance toutes les « chaque » semaines. */
const an = (n, chaque = 1) => Array.from({ length: SEMAINES }, (_, k) => { const age = SEMAINES - 1 - k; return age < n && age % chaque === 0 ? 60 : 0; });
test("la plus longue période que l'historique remplit : 26, 12 ou 4 semaines, sinon rien", () => {
  for (const [semaines, attendu] of [[52, 26], [40, 26], [38, 12], [26, 12], [18, 12], [17, 4], [6, 4], [5, 0], [1, 0], [0, 0]]) assert.equal(periodes(an(semaines)), attendu, `${semaines} semaines`);
});
test("une séance de temps en temps suffit ; une seule séance ancienne ne remplit rien", () => {
  assert.equal(periodes(an(52, 3)), 26);
  const seule = an(5); seule[0] = 60; assert.equal(periodes(seule), 0);
  const reprise = an(20); reprise[0] = 60; assert.equal(periodes(reprise), 12);
});
test("la moitié « d'avant » n'est jamais vide", () => {
  for (let n = 0; n <= SEMAINES; n++) { const e = exemple(journal(an(n)), NOW); if (e) assert.ok(e.avant.semaines.some(Boolean) && e.avant.seances > 0, `${n}`); }
});
