// F3 : le dessin de l'offre TITAN+ compare deux périodes que l'historique remplit. Avec six mois, il était à moitié vide.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { deuxPeriodes, SEMAINES } = require("../js/app/profil.js");
/** n semaines d'historique, une séance toutes les « chaque » semaines. */
const an = (n, chaque = 1) => Array.from({ length: SEMAINES }, (_, k) => { const age = SEMAINES - 1 - k; return age < n && age % chaque === 0 ? 60 : 0; });
test("la plus longue période que l'historique remplit : 26, 12 ou 4 semaines, sinon l'exemple", () => {
  for (const [semaines, attendu] of [[52, 26], [40, 26], [38, 12], [26, 12], [18, 12], [17, 4], [6, 4], [5, 0], [1, 0], [0, 0]]) assert.equal(deuxPeriodes(an(semaines)), attendu, `${semaines} semaines`);
});
test("une séance de temps en temps suffit ; une seule séance ancienne ne remplit rien", () => {
  assert.equal(deuxPeriodes(an(52, 3)), 26);
  const seule = an(5); seule[0] = 60; assert.equal(deuxPeriodes(seule), 0);
  const reprise = an(20); reprise[0] = 60; assert.equal(deuxPeriodes(reprise), 12);
});
test("la moitié « d'avant » n'est jamais vide", () => {
  for (let n = 0; n <= SEMAINES; n++) { const m = an(n), p = deuxPeriodes(m); if (p) assert.ok(m.slice(-2 * p, -p).some(Boolean), `${n}`); }
});
