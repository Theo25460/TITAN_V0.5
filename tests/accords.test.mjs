// Mission R7 : l'âge déclaré, les conditions acceptées et l'accord santé (js/core/accords.js), une seule règle pour le site et l'application.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const A = require("../js/core/accords.js");
const QUAND = Date.parse("2026-12-26T09:00:00Z");

test("l'âge : deux réponses possibles, jamais une date de naissance, et rien d'inventé", () => {
  assert.equal(A.AGE_MIN, 13);
  assert.equal(A.AGE_PUBLICITE, 13);
  assert.equal(A.AGE_SUIVI, 15);
  assert.deepEqual(A.TRANCHES, ["15+", "13-14"]);
  assert.deepEqual(A.declarerAge("15+", QUAND), { age_band: "15+", age_declared_at: "2026-12-26T09:00:00.000Z" });
  assert.throws(() => A.declarerAge("12", QUAND), /AGE_INVALIDE/, "avant 13 ans, aucune déclaration n'ouvre un compte");
  assert.equal(A.ageDe({ age_band: "13-14", age_declared_at: "2026-12-26T09:00:00Z" }), "13-14");
  for (const rien of [null, undefined, {}, { age_band: "18+" }, { age_band: true }]) assert.equal(A.ageDe(rien), null);
});

test("la question de l'âge passe avant le reste pour un compte neuf, jamais pour un essai sans compte", () => {
  const compte = (plus) => ({ created_at: "2026-12-28T10:00:00Z", user_metadata: {}, ...plus });
  assert.equal(A.ageObligatoire(compte()), true, "un retour de Google interrompu");
  assert.equal(A.ageObligatoire(compte({ user_metadata: { age_band: "13-14" } })), false);
  assert.equal(A.ageObligatoire(compte({ is_anonymous: true })), false);
  assert.equal(A.ageObligatoire(compte({ created_at: "2026-10-01T00:00:00Z" })), false, "un compte plus ancien peut répondre plus tard");
  assert.equal(A.ageManque(compte({ created_at: "2026-10-01T00:00:00Z" })), true);
  assert.equal(A.ageObligatoire(compte({ created_at: undefined })), false);
  assert.equal(A.ageManque(null), false);
});

test("la publicité : un âge déclaré ; à 13 et 14 ans, seulement drapeau ouvert et avec l'accord d'un parent, et jamais la question du suivi", () => {
  for (const [meta, seul] of [[{ age_band: "15+" }, true], [{ age_band: "13-14" }, false], [{}, false], [null, false]]) assert.equal(A.santeSeul(meta), seul, JSON.stringify(meta));
  assert.equal(A.publicitePermise({ age_band: "15+" }), true);
  assert.equal(A.publicitePermise({ age_band: "13-14" }), false);
  assert.equal(A.publicitePermise({}), false, "sans déclaration, aucune publicité");
  assert.equal(A.publicitePermise(null), false);
  const oui = A.repondreParent(true, Date.parse("2026-12-31T09:00:00Z")), non = A.repondreParent(false);
  assert.deepEqual(oui, { parent_ads: { granted: true, at: "2026-12-31T09:00:00.000Z", version: 1 } }, "la réponse, sa date et la version du texte : rien d'autre");
  assert.equal(A.publicitePermise({ age_band: "13-14", ...oui }, true), true);
  assert.equal(A.publicitePermise({ age_band: "13-14", ...oui }), false, "l'accord ne remplace pas le drapeau");
  for (const rien of [{}, non, { parent_ads: true }, { parent_ads: { granted: "oui", at: "2026-12-31", version: 1 } }, { parent_ads: { ...oui.parent_ads, version: 0 } }, { parent_ads: { granted: true, version: 1 } }]) assert.equal(A.publicitePermise({ age_band: "13-14", ...rien }, true), false, JSON.stringify(rien));
  for (const meta of [oui, { age_band: "12", ...oui }]) assert.equal(A.publicitePermise(meta, true), false, "l'accord ne remplace pas l'âge");
  assert.equal(A.publicitePermise({ age_band: "15+", ...non }, true), true, "à 15 ans déclarés, le parcours normal");
  assert.equal(A.suiviPermis({ age_band: "13-14", ...oui }), false, "aucun parent n'ouvre la question du suivi");
  assert.equal(A.santeSeul({ age_band: "13-14", ...oui }), false, "cet accord ne dit rien de la santé");
  assert.equal(A.publicitePermise({ age_band: "15+" }, true), true);
  for (const meta of [{}, null, { age_band: "12" }, { age_band: "10-12" }]) assert.equal(A.publicitePermise(meta, true), false, "le drapeau ne remplace pas l'âge");
  assert.equal(A.publicitePermise({ age_band: "13-14", ...oui }, "oui"), false);
  assert.deepEqual([A.suiviPermis({ age_band: "15+" }), A.suiviPermis({ age_band: "13-14" }), A.suiviPermis({}), A.suiviPermis(null)], [true, false, false, false]);
});

test("les conditions acceptées gardent leur version et leur date", () => {
  assert.deepEqual(A.accepterConditions(QUAND), { terms_version: A.CONDITIONS_VERSION, terms_accepted_at: "2026-12-26T09:00:00.000Z" });
});

test("l'accord santé : séparé, daté, retirable", () => {
  assert.equal(A.santeDe({}), null, "aucune réponse n'est pas un accord");
  assert.equal(A.santeAccordee({}), false);
  const oui = A.repondreSante(true, QUAND), non = A.repondreSante(false, QUAND + 1000);
  assert.deepEqual(oui, { health_consent: { granted: true, at: "2026-12-26T09:00:00.000Z", version: A.SANTE_VERSION } });
  assert.equal(A.santeAccordee(oui), true);
  assert.equal(A.santeAccordee(non), false);
  assert.equal(A.santeDe(non).at, "2026-12-26T09:00:01.000Z", "le refus et le retrait gardent aussi leur date");
  assert.equal(A.santeAccordee({ health_consent: { granted: "oui", at: "2026-12-26T09:00:00Z", version: 1 } }), false, "seul un vrai oui compte");
  assert.equal(A.santeAccordee({ health_consent: { granted: true, version: 1 } }), false, "un accord sans date ne prouve rien");
  assert.equal(A.santeAccordee({ health_consent: { granted: true, at: "2026-12-26T09:00:00Z", version: A.SANTE_VERSION - 1 } }), false, "un accord donné à un autre texte ne vaut pas pour celui-ci");
});

test("la réponse la plus récente gagne entre l'appareil et le compte", () => {
  const compte = A.repondreSante(true, QUAND), appareil = A.repondreSante(false, QUAND + 1000);
  assert.equal(A.santeAccordee(A.plusRecente(compte, appareil)), false);
  assert.equal(A.santeAccordee(A.plusRecente(appareil, compte)), false);
  assert.equal(A.santeAccordee(A.plusRecente(compte, null)), true);
  assert.equal(A.santeAccordee(A.plusRecente(null, null)), false);
});

const seance = () => ({
  duration: 40, extras: { avg_hr: 151, cadence: 170, pain_before: 2, pain_after: "0" },
  live: { v: 1, sport: "mobility", fields: { pain_before: 2, holds: 3 } }, completed: { distance: { value: 5 }, avg_hr: { value: 150 } },
});

test("les valeurs de santé d'une séance sont trouvées puis retirées, et rien d'autre", () => {
  const avant = seance(), copie = JSON.stringify(avant);
  assert.deepEqual(A.CHAMPS_SANTE, ["avg_hr", "pain_before", "pain_after"]);
  assert.equal(A.porteSante(avant), true);
  const apres = A.sansSante(avant);
  assert.equal(JSON.stringify(avant), copie, "la séance de l'appareil n'est pas modifiée");
  assert.equal(A.porteSante(apres), false);
  assert.deepEqual(apres, { duration: 40, extras: { cadence: 170 }, live: { v: 1, sport: "mobility", fields: { holds: 3 } }, completed: { distance: { value: 5 } } });
  assert.equal(A.porteSante({ extras: { cadence: 170 } }), false);
  assert.equal(A.porteSante({ extras: { avg_hr: null, pain_after: "" } }), false, "effacer une valeur ne demande aucun accord");
  assert.equal(A.porteSante(null), false);
});

test("un envoi : la séance part entière avec l'accord, sans ces valeurs sinon", () => {
  const oui = A.repondreSante(true, QUAND);
  assert.deepEqual(A.pourEnvoi(seance(), oui), seance());
  assert.equal(A.porteSante(A.pourEnvoi(seance(), A.repondreSante(false, QUAND))), false);
  assert.equal(A.porteSante(A.pourEnvoi(seance(), {})), false);
  const simple = { extras: { cadence: 170 } };
  assert.equal(A.pourEnvoi(simple, {}), simple, "une séance sans valeur de santé n'est pas touchée");
});

test("une correction : poser une valeur demande l'accord, l'effacer ne le demande jamais", () => {
  assert.deepEqual(A.patchPourEnvoi({ note: "x", extras: { avg_hr: 140, cadence: 168 } }, {}), { note: "x", extras: { cadence: 168 } });
  assert.deepEqual(A.patchPourEnvoi({ extras: { avg_hr: 140 } }, {}), {});
  assert.deepEqual(A.patchPourEnvoi({ extras: { avg_hr: null } }, {}), { extras: { avg_hr: null } });
  assert.deepEqual(A.patchPourEnvoi({ extras: { avg_hr: 140 } }, A.repondreSante(true, QUAND)), { extras: { avg_hr: 140 } });
  assert.deepEqual(A.effacerSante(seance()), { extras: { avg_hr: null, pain_before: null, pain_after: null } });
  assert.equal(A.effacerSante({ extras: { cadence: 170 } }), null);
});

test("« Compléter la séance » : sans accord, tout s'ajoute sauf la santé", () => {
  const valeurs = { distance: { value: 8.2, source: "fit" }, avg_hr: { value: 151, source: "fit" } };
  assert.equal(A.ajoutPourEnvoi(valeurs, A.repondreSante(true, QUAND)), valeurs);
  for (const meta of [null, {}, A.repondreSante(false, QUAND)]) assert.deepEqual(A.ajoutPourEnvoi(valeurs, meta), { distance: valeurs.distance });
  assert.deepEqual(A.ajoutPourEnvoi({ avg_hr: valeurs.avg_hr }, null), {}, "rien d'autre : rien ne part");
  assert.equal(A.porteSante({ extras: valeurs }), true, "la question se pose sur ces valeurs");
  // Une séance déjà complétée garde la source de chaque valeur : la fréquence cardiaque s'y retire aussi.
  assert.equal(A.porteSante(A.sansSante({ extras: { avg_hr: "151" }, completed: { avg_hr: valeurs.avg_hr, distance: valeurs.distance } })), false);
});

test("les champs de santé du module sont ceux du catalogue des sports", () => {
  const ids = [...new Set(require("../js/core/sports-catalog.js").flatMap((ligne) => (ligne[7] || []).map((champ) => champ.id)))];
  assert.ok(ids.length > 50, "le catalogue est bien lu");
  for (const champ of A.CHAMPS_SANTE) assert.ok(ids.includes(champ), `${champ} n'existe plus dans le catalogue`);
  const autres = ids.filter((id) => /(^|_)(heart|hr|hrv|bpm|pain|sleep|spo2|pulse|injury|soreness|weight_kg|bmi|temperature_body|symptoms?)(_|$)/.test(id) && !A.CHAMPS_SANTE.includes(id));
  assert.deepEqual(autres, [], "un nouveau champ de santé s'ajoute à CHAMPS_SANTE");
});

test("le site et l'application lisent le même fichier", () => {
  assert.equal(readFileSync(new URL("../mobile/src/core/web/accords.js", import.meta.url), "utf8"), readFileSync(new URL("../js/core/accords.js", import.meta.url), "utf8"));
});
