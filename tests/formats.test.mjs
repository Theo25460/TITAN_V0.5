// TXT-04 : 2 h 24, 27,1 km, 5:11 /km. Le même tableau de valeurs est vérifié dans l'application native (mobile/, formats.test.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const RACINE = new URL("..", import.meta.url).pathname;
createRequire(import.meta.url)("../js/core/format.js");
const F = globalThis.TitanFormat;
const cas = JSON.parse(readFileSync(`${RACINE}tests/fixtures/formats.json`, "utf8"));
const net = (t) => t.replace(/[\u00a0\u202f]/g, " ");

test("les nombres du Web suivent la règle commune", () => {
  for (const [v, attendu] of cas.duree) assert.equal(net(F.duration(v)), attendu, `durée ${v}`);
  for (const [v, attendu] of cas.distance) assert.equal(net(F.distance(v)), attendu, `distance ${v}`);
  for (const [km, min, attendu] of cas.allure) assert.equal(net(F.pace(km, min)), attendu, `allure ${km} km en ${min} min`);
  for (const [v, attendu] of cas.poids) assert.equal(net(F.weight(v)), attendu, `poids ${v}`);
  for (const [v, d, attendu] of cas.nombre) assert.equal(net(F.number(v, d)), attendu, `nombre ${v}`);
});

test("l'application native embarque la même copie du format", () => {
  assert.equal(readFileSync(`${RACINE}mobile/src/core/web/format.js`, "utf8"), readFileSync(`${RACINE}js/core/format.js`, "utf8"));
});

// Dans la table, « ~ » note l'espace insécable. Un nombre et son unité ne se séparent jamais en fin de ligne.
test("les textes des composants gardent ensemble un nombre et son unité, sans toucher à ce que la personne a saisi", () => {
  globalThis.titanTexte = (c) => c; globalThis.titanIcon = () => "";
  const UI = createRequire(import.meta.url)("../js/ui/base.js");
  for (const [recu, attendu] of cas.insecables) assert.equal(UI.insecables(recu), attendu.replaceAll("~", "\u00a0"), recu);
  assert.match(UI.rangee({ titre: "Sortie de 14,2 km", detail: "2 h 24" }), /14,2\u00a0km.*2\u00a0h\u00a024/);
  assert.match(UI.bouton({ libelle: "Démarrer 45 min", attrs: { "data-note": "45 min" } }), /data-note="45 min".*45\u00a0min</);
});

test("F36 : un jour d'une autre année dit son année, un jour de cette année non", () => {
  const maintenant = new Date(2026, 11, 28);
  assert.equal(F.fullDay("2020-01-01T12:00:00", maintenant), "mercredi 1 janvier 2020");
  assert.equal(F.fullDay("2026-12-26T12:00:00", maintenant), "samedi 26 décembre");
  assert.equal(F.fullDay("rien", maintenant), "—");
});

test("une date proche ne dit pas l'année, même quand l'année vient de changer", () => {
  const dit = (d, now) => net(F.relativeDay(new Date(d), new Date(now)));
  assert.equal(dit("2026-12-28T18:00:00", "2027-01-04T18:00:00"), "28 déc.");
  assert.equal(dit("2026-12-28T18:00:00", "2027-07-15T18:00:00"), "28 déc. 2026");
  assert.equal(dit("2026-01-05T18:00:00", "2026-12-20T18:00:00"), "5 janv.");
});
