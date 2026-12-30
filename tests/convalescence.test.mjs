// « Une blessure ? » (lot K) : ce que l'écran déduit d'une seule date, et ce que cette date ne fait jamais.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.TitanAtlas ||= require("../js/core/atlas-moteur.js");
const R = require("../js/core/convalescence.js"), V = require("../js/core/village-moteur.js");
const LUNDI = "2027-01-04", le = (n) => V.plus(LUNDI, n);

test("les pièces reviennent le jour que disent les règles du village, ni avant ni après", () => {
  const seances = (jusqua) => Array.from({ length: jusqua + 1 }, (_, n) => ({ jour: le(n), minutes: 40, cree: le(n) }));
  for (let depart = 1; depart <= 3; depart++) for (let duree = 1; duree <= 9; duree++) {
    let etat = V.nouvelle({ ouvert: LUNDI, graine: 7, pieces: 200 });
    for (let n = 0; n <= depart; n++) etat = V.avancer(etat, seances(n), le(n)).etat;
    etat = V.agir(etat, { v: "pause" }).etat;
    for (let n = depart + 1; n <= depart + duree; n++) etat = V.avancer(etat, seances(n), le(n)).etat;
    const r = V.agir(etat, { v: "reprendre" }).evenements.find((e) => e.type === "reprendre");
    const dit = r.pieces && r.pieces > le(depart + duree) ? r.pieces : null;
    assert.equal(R.piecesLe(le(depart), le(depart + duree)), dit, `parti le ${depart}, repris après ${duree} jours`);
  }
});
test("« Oui, je reprends » juste après une séance : ce jour-là compte et paie, si cinq jours sont passés", () => {
  const joue = (duree) => {
    const un = { jour: le(0), minutes: 40, cree: le(0) }, jour = le(1 + duree), avec = [un, { jour, minutes: 40, cree: jour }];
    let etat = V.agir(V.avancer(V.nouvelle({ ouvert: LUNDI, graine: 7, pieces: 200 }), [un], le(1)).etat, { v: "pause" }).etat;
    for (let n = 2; n <= duree; n++) etat = V.avancer(etat, [un], le(n)).etat;
    etat = V.avancer(etat, avec, jour).etat;
    assert.equal(V.joursComptes(etat), 1, "au repos, la séance ne compte pas pour le village");
    etat = V.avancer(V.agir(etat, { v: "reprendre" }).etat, avec, jour).etat;
    return [V.joursComptes(etat), V.sansPieces(etat, jour)];
  };
  assert.deepEqual(joue(5), [2, false]);
  assert.deepEqual(joue(4), [1, true]);
});
test("les semaines de la convalescence rejoignent les pauses de la personne, sans rien retirer ni répéter", () => {
  assert.deepEqual(R.pauses([], "2027-01-06", "2027-01-06"), ["2027-01-04"]);
  assert.deepEqual(R.pauses(["2026-11-02"], "2027-01-10", "2027-01-18"), ["2026-11-02", "2027-01-04", "2027-01-11", "2027-01-18"]);
  assert.equal(R.pauses(["2027-01-04"], "2027-01-06", "2027-01-08"), null, "rien à écrire : rien n'est envoyé");
  assert.equal(R.pauses([], "2025-01-01", "2027-01-08").length, 52);
  for (const x of [null, "", "hier", "2027-13-40"]) assert.equal(R.pauses([], x, "2027-01-08"), null);
});
test("des nouvelles après deux semaines, puis une fois par mois au plus", () => {
  assert.deepEqual(R.nouvelles("2027-01-01", "2027-01-01"), ["2027-01-15", "2027-02-14", "2027-03-16"]);
  assert.deepEqual(R.nouvelles("2027-01-01", "2027-01-15", 1), ["2027-02-14"], "jamais deux fois le même jour");
  assert.deepEqual(R.nouvelles(null, "2027-01-15"), []);
});
test("la date reste une affaire entre la personne et son compte", () => {
  const site = lire("js/app/convalescence.js"), app = lire("mobile/src/data/convalescence.tsx");
  for (const [nom, code] of [["site", site], ["application", app]]) {
    assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|writeJSON|setItem|track\(|analytics|posthog/i, nom);
    assert.doesNotMatch(code, /location\.(?:hash|search|href)\s*=/, nom);
  }
  // Ni la mesure d'usage, ni la pub, ni la carte publique, ni ce que voient les autres n'en connaissent le nom.
  for (const f of ["js/core/accords.js", "js/analytics.js", "mobile/src/data/recompense.tsx", "mobile/src/data/ads.tsx"].filter((x) => existsSync(new URL(`../${x}`, import.meta.url)))) assert.doesNotMatch(lire(f), /convalescence/i, f);
  // La notification ne dit rien d'une blessure, dans aucune langue.
  const textes = lire("mobile/src/i18n/messages/convalescence.ts"), nouvelles = [...textes.matchAll(/"convalescence\.nouvelles\.(?:titre|corps)":\s*"([^"]*)"/g)].map((m) => m[1]);
  assert.equal(nouvelles.length, 6);
  for (const t of nouvelles) assert.doesNotMatch(t, /bless|convalesc|injur|verletz|plâtre|cast|gips|repos|rest\b|santé|health|gesund/i, t);
});
