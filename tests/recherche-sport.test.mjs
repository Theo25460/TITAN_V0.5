// F36 : les mots de tous les jours trouvent un sport, et une recherche sans réponse mène à « Autre sport ».
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = (n) => `<svg data-i="${n}"></svg>`;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
require("../js/core/sports-catalog.js");
require("../js/core/sports.js");
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
const S = globalThis.TitanSports, N = require("../js/app/nouvelle-seance.js");
S.ensure();
const premier = (q) => S.search(q, { limit: 40 })[0];

test("les mots de tous les jours trouvent leur sport, comme un nom exact", () => {
  for (const [mot, attendu] of [
    ["vélo de route", "cycling_road"], ["velo de course", "cycling_road"], ["salle de sport", "muscu_gym"], ["la salle", "muscu_gym"],
    ["cardio", "hiit"], ["cardio training", "hiit"], ["marche rapide", "walking"], ["marche à pied", "walking"], ["marche sportive", "walking"],
    ["renforcement musculaire", "muscu_gym"], ["renfo", "muscu_gym"], ["vélo électrique", "cycling"], ["VAE", "cycling"], ["e-bike", "cycling"],
    ["vtt électrique", "mountain_bike"], ["foot en salle", "futsal"], ["foot à 5", "futsal"], ["five", "futsal"], ["haltères", "muscu_gym"],
    ["stepper", "stair_climbing"], ["step", "fitness_class"], ["circuit training", "hiit"], ["remise en forme", "muscu_gym"],
    ["ski de piste", "alpine_skiing"], ["sport de combat", "boxing"], ["course à pied", "running"], ["vélo d'appartement", "cycling_indoor"],
    ["cours de yoga", "yoga"], ["séance de muscu", "muscu_gym"], ["faire du vélo", "cycling"], ["escalade en salle", "bouldering"],
  ]) {
    const r = premier(mot);
    assert.equal(r?.id, attendu, `${mot} → ${r?.id}`);
    assert.ok(!r.approximate, `${mot} n'est pas une faute de frappe`);
  }
});

test("un mot sans réponse reste sans réponse, et un petit mot seul n'ouvre pas tout", () => {
  for (const q of ["trottinette", "jardinage", "xyzxyz", "de la"]) assert.deepEqual(S.search(q).map((r) => r.id), [], q);
});

test("« Autre sport » existe pour la saisie, sans entrer dans la liste des sports", () => {
  assert.equal(S.OTHER, "autre_sport");
  assert.equal(S.label(S.OTHER), "Autre sport");
  assert.equal(S.formOf(S.OTHER), "practice");
  assert.equal(S.unitOf(S.OTHER), "min");
  assert.ok(globalThis.SPORTS_CONFIG[S.OTHER], "un sport connu : la saisie s'ouvre dessus");
  assert.equal(S.all().length, 260);
  assert.ok(!S.all().some((s) => s.id === S.OTHER));
  // La base remplace la liste au chargement (js/state.js) : « Autre sport » y revient avec les autres.
  const avant = globalThis.SPORTS_CONFIG;
  globalThis.SPORTS_CONFIG = {};
  S.ensure();
  assert.ok(globalThis.SPORTS_CONFIG[S.OTHER]);
  globalThis.SPORTS_CONFIG = avant;
});

test("sans résultat, la recherche propose « Autre sport » avec le mot tapé ; ailleurs qu'à la saisie, elle ne le propose pas", () => {
  const vide = N.resultats("trottinette", { autre: true });
  assert.match(vide, /Aucun sport trouvé/);
  assert.match(vide, /href="\/training\?sport=autre_sport&amp;note=trottinette"/);
  assert.match(vide, />Autre sport</);
  assert.match(vide.replace(/<[^>]+>/g, " "), /«\strottinette\s»/);
  assert.match(N.resultats("natatoin", { autre: true }), /data-autre/, "des noms voisins peuvent ne pas être le bon");
  assert.doesNotMatch(N.resultats("natation", { autre: true }), /data-autre/);
  assert.doesNotMatch(N.resultats("trottinette"), /data-autre/, "un objectif ou une séance prévue demande un sport du catalogue");
  assert.doesNotMatch(N.resultats('"><img src=x>', { autre: true }), /<img/);
});
